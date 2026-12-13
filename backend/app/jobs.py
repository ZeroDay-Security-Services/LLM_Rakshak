import asyncio, logging
from datetime import timedelta
from bson import ObjectId
from fastapi import HTTPException
from .core.config import get_settings
from .db import db
from .util import now

log = logging.getLogger("llmguard.jobs")
_inline: set = set()


async def _run_inline(aid, job_id):
    from .engine import runner
    try:
        await runner.run_assessment(aid, job_id)
    except Exception:  # noqa
        log.exception("inline job crashed")


async def dispatch(aid: ObjectId) -> ObjectId:
    a = await db().assessments.find_one({"_id": aid}, {"org_id": 1})
    r = await db().assessment_jobs.insert_one({"assessment_id": aid, "org_id": a["org_id"], "status": "queued", "created_at": now()})
    job_id = r.inserted_id
    if get_settings().task_backend == "inline":
        t = asyncio.create_task(_run_inline(aid, job_id))
        _inline.add(t)
        t.add_done_callback(_inline.discard)
        return job_id
    try:
        from .worker import run_assessment_task
        res = await asyncio.to_thread(run_assessment_task.apply_async, args=[str(aid), str(job_id)])
        await db().assessment_jobs.update_one({"_id": job_id}, {"$set": {"celery_id": res.id}})
    except Exception as e:  # noqa
        await db().assessment_jobs.update_one({"_id": job_id}, {"$set": {"status": "failed", "error": "queue unavailable"}})
        await db().assessments.update_one({"_id": aid}, {"$set": {"status": "failed", "error": "background queue unavailable"}})
        log.error("enqueue failed: %s", e)
        raise HTTPException(503, "Background worker queue is unavailable")
    return job_id


async def wait_inline() -> None:
    if _inline:
        await asyncio.gather(*list(_inline), return_exceptions=True)


async def recover() -> dict:
    """Reap stuck scans and re-dispatch queued jobs after an API restart.

    The queue set lives in MongoDB, not only in this process, so a deploy or a
    crash does not lose queued work. A running scan with no heartbeat for
    ``stuck_scan_minutes`` is marked failed instead of staying stuck forever.
    """
    s = get_settings()
    cutoff = now() - timedelta(minutes=max(1, s.stuck_scan_minutes))
    stale = [a async for a in db().assessments.find(
        {"status": {"$in": ["running", "pausing", "cancelling"]}, "heartbeat_at": {"$lt": cutoff}},
        {"_id": 1, "owner_id": 1, "name": 1})]
    for a in stale:
        msg = "Scan stopped updating and was marked failed by the stuck-scan reaper. Start it again."
        await db().assessments.update_one({"_id": a["_id"]}, {"$set": {"status": "failed", "error": msg, "finished_at": now(), "control": None}})
        await db().assessment_jobs.update_many({"assessment_id": a["_id"], "status": {"$in": ["queued", "running"]}},
                                               {"$set": {"status": "failed", "error": msg, "finished_at": now()}})
        await db().notifications.insert_one({"user_id": a["owner_id"], "type": "assessment_failed", "title": "Scan stopped",
                                             "body": f"Assessment failed: {a.get('name') or a['_id']}", "link": f"/assessments/{a['_id']}",
                                             "read": False, "created_at": now()})
        log.warning("reaped stuck assessment %s", a["_id"])
    queued = [a async for a in db().assessments.find({"status": "queued"}, {"_id": 1, "org_id": 1})]
    requeued = 0
    for a in queued:
        await db().assessment_jobs.update_many({"assessment_id": a["_id"], "status": "queued"},
                                               {"$set": {"status": "superseded", "finished_at": now()}})
        try:
            await dispatch(a["_id"])
            requeued += 1
        except Exception as e:  # noqa
            log.error("could not re-dispatch %s: %s", a["_id"], e)
    return {"stale": len(stale), "requeued": requeued}
