"""Job dispatch with an explicit, verified task backend.

The backend is resolved once at startup. Celery is used only when both Redis
and at least one live worker answer. Otherwise the API either fails startup
(``TASK_BACKEND_STRICT=true``) or falls back to inline execution with a loud
warning. A job is written to MongoDB before it is dispatched, so a restart or a
free-tier spin-down can recover it instead of losing it silently.
"""
import asyncio, logging, os
from datetime import timedelta
from bson import ObjectId
from fastapi import HTTPException
from .core.config import get_settings
from .db import db
from .util import now

log = logging.getLogger("llmguard.jobs")
_inline: set = set()
_backend: str | None = None
_backend_info: dict = {}

MAX_DISPATCH_ATTEMPTS = 3
QUEUE_GRACE_SECONDS = 60


def reset_backend() -> None:
    """Test/deploy helper: force backend detection to run again."""
    global _backend, _backend_info
    _backend = None
    _backend_info = {}


def backend_info() -> dict:
    return dict(_backend_info)


def _redis_host() -> str:
    """Redacted Redis location for startup logs (never log credentials)."""
    try:
        from urllib.parse import urlsplit
        p = urlsplit(get_settings().redis_url)
        return f"{p.hostname or '?'}:{p.port or 6379}/{p.path.lstrip('/') or '0'}"
    except Exception:  # noqa
        return "unparseable"


async def probe_redis() -> bool:
    from .core.ratelimit import get_redis
    try:
        return bool(await asyncio.wait_for(get_redis().ping(), timeout=2.0))
    except Exception as e:  # noqa
        log.warning("redis probe failed", extra={"event": "redis_probe_failed", "error": type(e).__name__, "redis": _redis_host()})
        return False


async def probe_workers() -> int:
    """Return the number of Celery workers that answered a ping."""
    def _ping() -> int:
        from .worker import celery_app
        replies = celery_app.control.ping(timeout=1.5)
        return len(replies or [])

    try:
        return int(await asyncio.wait_for(asyncio.to_thread(_ping), timeout=4.0))
    except Exception as e:  # noqa
        log.warning("celery worker probe failed", extra={"event": "worker_probe_failed", "error": type(e).__name__})
        return 0


async def resolve_backend(force: bool = False) -> str:
    """Resolve and log the effective task backend exactly once (or on force)."""
    global _backend, _backend_info
    if _backend and not force:
        return _backend
    s = get_settings()
    requested = (s.task_backend or "inline").strip().lower()
    if requested not in ("celery", "inline"):
        log.warning("unknown task backend %r; using inline", requested)
        requested = "inline"
    redis_ok = await probe_redis()
    workers = await probe_workers() if requested == "celery" and redis_ok else 0
    if requested == "celery" and not redis_ok:
        # No point pinging Celery when its broker is down; the fallback reason is
        # already known and this shaves the worker-probe wait off cold start.
        workers = 0
    fallback = False
    if requested == "celery" and redis_ok and workers > 0:
        _backend = "celery"
    elif requested == "celery":
        reason = ("Redis is unreachable" if not redis_ok else "no Celery worker answered a ping")
        detail = (f"TASK_BACKEND=celery but {reason}. Scans would be queued forever, so the API "
                  f"{'refused to start' if s.task_backend_strict else 'fell back to inline execution'}.")
        _backend_info = {"requested": requested, "resolved": ("failed" if s.task_backend_strict else "inline"),
                         "redis": redis_ok, "workers": workers, "fallback": not s.task_backend_strict}
        log.error("task backend unavailable", extra={"event": "task_backend_unavailable", "requested": requested,
                                                     "redis_status": "up" if redis_ok else "down", "workers": workers,
                                                     "strict": s.task_backend_strict, "detail": detail})
        if s.task_backend_strict:
            raise RuntimeError(detail)
        fallback = True
        _backend = "inline"
    else:
        _backend = "inline"
    _backend_info = {"requested": requested, "resolved": _backend, "redis": redis_ok, "workers": workers, "fallback": fallback}
    log.info("task backend resolved", extra={"event": "task_backend", "task_backend": _backend, "requested": requested,
                                             "redis_status": "up" if redis_ok else "down", "redis": _redis_host(),
                                             "workers": workers, "fallback": fallback,
                                             "web_concurrency": os.environ.get("WEB_CONCURRENCY", "1")})
    return _backend


async def backend() -> str:
    return await resolve_backend()


async def _run_inline(aid, job_id):
    from .engine import runner
    try:
        status = await runner.run_assessment(aid, job_id)
        log.info("inline job finished", extra={"event": "job_finished", "assessment_id": str(aid), "job_id": str(job_id), "status": status})
    except Exception as e:  # noqa
        log.exception("inline job crashed", extra={"event": "job_failed", "assessment_id": str(aid), "job_id": str(job_id),
                                                   "error": type(e).__name__})


async def dispatch(aid: ObjectId) -> ObjectId:
    a = await db().assessments.find_one({"_id": aid}, {"org_id": 1})
    if not a:
        raise HTTPException(404, "Assessment not found")
    mode = await resolve_backend()
    r = await db().assessment_jobs.insert_one({"assessment_id": aid, "org_id": a["org_id"], "status": "queued",
                                               "backend": mode, "created_at": now()})
    job_id = r.inserted_id
    await db().assessments.update_one({"_id": aid}, {"$set": {"status": "queued", "queued_at": now(), "dispatched_at": now()},
                                                     "$inc": {"dispatch_attempts": 1}})
    log.info("scan enqueued", extra={"event": "scan_enqueued", "assessment_id": str(aid), "job_id": str(job_id),
                                     "task_backend": mode})
    if mode == "inline":
        t = asyncio.create_task(_run_inline(aid, job_id))
        _inline.add(t)
        t.add_done_callback(_inline.discard)
        return job_id
    try:
        from .worker import run_assessment_task
        res = await asyncio.wait_for(asyncio.to_thread(run_assessment_task.apply_async, args=[str(aid), str(job_id)]), timeout=15)
        await db().assessment_jobs.update_one({"_id": job_id}, {"$set": {"celery_id": res.id}})
    except Exception as e:  # noqa
        await db().assessment_jobs.update_one({"_id": job_id}, {"$set": {"status": "failed", "error": "queue unavailable", "finished_at": now()}})
        await db().assessments.update_one({"_id": aid}, {"$set": {"status": "failed", "error": "background queue unavailable", "finished_at": now()}})
        log.error("enqueue failed", extra={"event": "scan_enqueue_failed", "assessment_id": str(aid), "job_id": str(job_id),
                                           "task_backend": mode, "error": type(e).__name__})
        raise HTTPException(503, "Background worker queue is unavailable. Check TASK_BACKEND and the worker logs, then start the scan again.")
    return job_id


async def wait_inline() -> None:
    if _inline:
        await asyncio.gather(*list(_inline), return_exceptions=True)


async def _fail_queued(a: dict, msg: str) -> None:
    await db().assessments.update_one({"_id": a["_id"]}, {"$set": {"status": "failed", "error": msg, "finished_at": now(), "control": None}})
    await db().assessment_jobs.update_many({"assessment_id": a["_id"], "status": "queued"},
                                           {"$set": {"status": "failed", "error": msg, "finished_at": now()}})
    if a.get("owner_id"):
        await db().notifications.insert_one({"user_id": a["owner_id"], "type": "assessment_failed", "title": "Scan could not start",
                                             "body": f"Assessment failed: {a.get('name') or a['_id']}", "link": f"/assessments/{a['_id']}",
                                             "read": False, "created_at": now()})
    log.warning("queued scan failed", extra={"event": "scan_queue_failed", "assessment_id": str(a["_id"]), "reason": msg})


async def recover(startup: bool = False) -> dict:
    """Reap interrupted scans and recover or fail queued jobs after a restart.

    * A running scan with no heartbeat is marked failed with an explicit
      ``interrupted`` reason (spin-down, deploy, crash).
    * A queued job that was never dispatched is dispatched now.
    * A queued job that was dispatched but never started is retried at most
      ``MAX_DISPATCH_ATTEMPTS`` times, then failed. It can never sit in the
      queue forever while no worker exists.
    """
    s = get_settings()
    cutoff = now() - timedelta(minutes=max(1, s.stuck_scan_minutes))
    # Rows created before heartbeat tracking have no heartbeat_at. Treat them as
    # stale instead of leaving an old "running" scan stuck forever in the UI.
    stale = [a async for a in db().assessments.find(
        {"status": {"$in": ["running", "pausing", "cancelling"]},
         "$or": [{"heartbeat_at": {"$lt": cutoff}}, {"heartbeat_at": {"$exists": False}}, {"heartbeat_at": None}]},
        {"_id": 1, "owner_id": 1, "name": 1})]
    for a in stale:
        msg = ("Scan interrupted: the API restarted, the host spun down, or the worker stopped heartbeating. "
               "Start it again to resume from the queued modules.")
        await db().assessments.update_one({"_id": a["_id"]}, {"$set": {"status": "failed", "error": msg, "finished_at": now(), "control": None}})
        await db().assessment_jobs.update_many({"assessment_id": a["_id"], "status": {"$in": ["queued", "running"]}},
                                               {"$set": {"status": "failed", "error": msg, "finished_at": now()}})
        if a.get("owner_id"):
            await db().notifications.insert_one({"user_id": a["owner_id"], "type": "assessment_failed", "title": "Scan interrupted",
                                                 "body": f"Assessment failed: {a.get('name') or a['_id']}", "link": f"/assessments/{a['_id']}",
                                                 "read": False, "created_at": now()})
        log.warning("reaped interrupted scan", extra={"event": "scan_reaped", "assessment_id": str(a["_id"]), "reason": "no heartbeat"})
    queued = [a async for a in db().assessments.find(
        {"status": "queued"},
        {"_id": 1, "org_id": 1, "owner_id": 1, "name": 1, "created_at": 1, "queued_at": 1, "dispatched_at": 1, "dispatch_attempts": 1})]
    requeued = failed_queued = 0
    for a in queued:
        attempts = int(a.get("dispatch_attempts") or 0)
        dispatched_at = a.get("dispatched_at")
        if attempts >= MAX_DISPATCH_ATTEMPTS:
            await _fail_queued(a, ("Scan could not be started by the task backend after "
                                   f"{attempts} attempts. Check TASK_BACKEND, Redis and the worker logs, then start it again."))
            failed_queued += 1
            continue
        if dispatched_at and (now() - dispatched_at) > timedelta(minutes=max(1, s.stuck_scan_minutes)):
            await _fail_queued(a, ("Scan was queued but never started by the background worker. "
                                   "Start it again once a worker is available."))
            failed_queued += 1
            continue
        if not startup and dispatched_at and (now() - dispatched_at) < timedelta(seconds=QUEUE_GRACE_SECONDS):
            continue
        # A job that already has a Celery id was published successfully. The
        # broker (task_acks_late) or the worker will run/retry it; re-dispatching
        # here would run the same scan twice after an API-only restart.
        job = await db().assessment_jobs.find_one({"assessment_id": a["_id"], "status": "queued"},
                                                  sort=[("created_at", -1)])
        if job and job.get("celery_id"):
            continue
        await db().assessment_jobs.update_many({"assessment_id": a["_id"], "status": "queued"},
                                               {"$set": {"status": "superseded", "finished_at": now()}})
        try:
            await dispatch(a["_id"])
            requeued += 1
        except Exception as e:  # noqa
            log.error("could not re-dispatch %s: %s", a["_id"], e)
    if stale or requeued or failed_queued:
        log.info("recovery pass complete", extra={"event": "recovery", "startup": startup, "interrupted": len(stale),
                                                   "requeued": requeued, "failed_queued": failed_queued})
    return {"stale": len(stale), "requeued": requeued, "failed_queued": failed_queued}
