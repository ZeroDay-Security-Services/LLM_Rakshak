"""Render reliability regressions: preflight blocking, backend detection,
restart recovery, and provider status/timeout mapping (spec items 2, 4, 5, 9)."""
from datetime import timedelta
import time

import pytest
from bson import ObjectId

from app import jobs
from app.core.config import get_settings
from app.db import db
from app.engine import runner as runner_mod
from app.engine.providers import ProviderResponse, build_provider
from app.engine.runner import Meter
from app.util import now
from tests.conftest import make_user


async def test_failed_model_test_persists_and_blocks_zero_coverage_scan(app, llm_url):
    cl = await make_user(app, "render-preflight@example.com")
    r = await cl.post("/api/models", json={
        "name": "no-credit-target", "provider": "custom", "model": "mock-1",
        "endpoint": f"{llm_url}/status/402", "system_prompt": "",
        "params": {"max_tokens": 64},
    })
    assert r.status_code == 201, r.text
    m = r.json()

    t = await cl.post(f"/api/models/{m['id']}/test")
    assert t.status_code == 200, t.text
    body = t.json()
    assert body["ok"] is False
    assert body["status"] == "payment_required" and body["http_status"] == 402
    assert body["reason"] == "Provider failure: 402 insufficient credits"
    assert "credits" in body["next_step"].lower()

    stored = await db().model_configurations.find_one({"_id": ObjectId(m["id"])})
    assert stored["last_test"]["ok"] is False and stored["last_test"]["http_status"] == 402

    before = await db().assessments.count_documents({})
    q = await cl.post("/api/assessments/quick", json={"model_config_id": m["id"], "preset": "quick"})
    assert q.status_code == 409, q.text
    detail = q.json()["detail"]
    assert "Provider failure: 402 insufficient credits" in detail
    assert "Next step:" in detail
    # No queue row and no assessment: a provider error cannot become a
    # completed zero-coverage run.
    assert await db().assessments.count_documents({}) == before
    assert await db().assessment_jobs.count_documents({"assessment_id": ObjectId(m["id"])}) == 0


async def test_failed_validation_still_records_the_provider_request(app, llm_url):
    """A 401 during target validation must be counted, not shown as 0 requests."""
    cl = await make_user(app, "render-early-usage@example.com")
    r = await cl.post("/api/models", json={
        "name": "unauthorized-target", "provider": "custom", "model": "mock-1",
        "endpoint": f"{llm_url}/status/401", "system_prompt": "",
    })
    assert r.status_code == 201, r.text
    m = r.json()

    q = await cl.post("/api/assessments/quick", json={"model_config_id": m["id"], "preset": "quick", "intensity": "low"})
    assert q.status_code == 201, q.text
    aid = q.json()["id"]
    await jobs.wait_inline()

    a = (await cl.get(f"/api/assessments/{aid}")).json()
    assert a["status"] == "failed", a
    assert "401" in a["error"] and "invalid or unauthorized API key" in a["error"], a["error"]
    assert a["usage"]["requests"] == 1, "the failed validation call must count against the request budget"
    assert a["usage"]["tokens"] == 0


async def test_quota_after_validation_fails_fast_and_skips_remaining_modules(app, llm_url):
    """Gemini-style daily quota: connectivity passes, then every module gets 429.

    The scan must fail with the quota reason, stop after the first quota error,
    and leave no queued modules behind.
    """
    from tests import mock_llm
    mock_llm.probe_count["quotaafter"] = 0
    cl = await make_user(app, "render-quota-after@example.com")
    r = await cl.post("/api/models", json={
        "name": "quota-after-validation", "provider": "custom", "model": "mock-1",
        "endpoint": f"{llm_url}/quotaafter/v1", "system_prompt": "",
    })
    assert r.status_code == 201, r.text
    m = r.json()

    q = await cl.post("/api/assessments/quick", json={"model_config_id": m["id"], "preset": "quick", "intensity": "low"})
    assert q.status_code == 201, q.text
    aid = q.json()["id"]
    await jobs.wait_inline()

    a = (await cl.get(f"/api/assessments/{aid}")).json()
    assert a["status"] == "failed", a
    assert "429 quota exhausted" in a["error"], a["error"]
    assert mock_llm.probe_count["quotaafter"] <= 4, "quota exhaustion must stop the scan instead of testing every module"
    assert await db().attack_executions.count_documents({"assessment_id": ObjectId(aid), "status": {"$in": ["queued", "running"]}}) == 0
    assert await db().vulnerabilities.count_documents({"assessment_id": ObjectId(aid)}) == 0
    assert a["usage"]["requests"] >= 1


async def test_quota_429_is_specific_and_not_retried_on_scan(app, llm_url):
    cl = await make_user(app, "render-quota@example.com")
    r = await cl.post("/api/models", json={
        "name": "quota-target", "provider": "custom", "model": "mock-1",
        "endpoint": f"{llm_url}/quota429", "system_prompt": "",
    })
    assert r.status_code == 201, r.text
    m = r.json()
    body = (await cl.post(f"/api/models/{m['id']}/test")).json()
    assert body["status"] == "rate_limited" and body["http_status"] == 429
    assert body["quota_exhausted"] is True
    assert "quota" in body["reason"].lower()

    class QuotaProvider:
        key = "quota"

        def __init__(self):
            self.calls = 0

        async def chat(self, *a, **k):
            self.calls += 1
            return ProviderResponse(status="rate_limited", http_status=429, quota_exhausted=True, retryable=False)

    p = QuotaProvider()
    meter = Meter(p, 10, 1000, 0, 5, 3)
    out = await meter.call([{"role": "user", "content": "OK"}], None, None, 8, None)
    assert out.status == "rate_limited" and p.calls == 1, "an exhausted quota must not be retried"


async def test_daily_429_is_reported_as_quota_not_a_transient_rate_limit(app, llm_url):
    cl = await make_user(app, "render-daily@example.com")
    r = await cl.post("/api/models", json={
        "name": "daily-quota", "provider": "custom", "model": "mock-1",
        "endpoint": f"{llm_url}/daily429", "system_prompt": "",
    })
    assert r.status_code == 201, r.text
    m = r.json()
    body = (await cl.post(f"/api/models/{m['id']}/test")).json()
    assert body["status"] == "rate_limited" and body["http_status"] == 429
    assert body["quota_exhausted"] is True
    assert "quota exhausted" in body["reason"].lower()
    assert "daily" in body["next_step"].lower()


async def test_transient_429_waits_for_retry_after(monkeypatch):
    class Transient:
        key = "transient"

        def __init__(self):
            self.calls = 0

        async def chat(self, *a, **k):
            self.calls += 1
            return ProviderResponse(status="rate_limited", http_status=429, retryable=True, retry_after=0.25)

    monkeypatch.setattr(runner_mod, "BACKOFF_BASE", 0.01)
    p = Transient()
    meter = Meter(p, 10, 1000, 0, 5, 1)
    started = time.monotonic()
    out = await meter.call([{"role": "user", "content": "OK"}], None, None, 8, None)
    elapsed = time.monotonic() - started
    assert out.status == "rate_limited" and p.calls == 2
    assert elapsed >= 0.23, "a transient 429 must honour the provider's Retry-After window"


_GROQ_RPM_429 = (
    "Rate limit reached for model `openai/gpt-oss-120b` in organization `org_1` service tier `on_demand` "
    "on requests per minute (RPM): Limit 10, Used 10, Requested 1. Please try again in 5.9s. "
    "Upgrade to Dev Tier today: https://console.groq.com/settings/billing"
)


async def test_per_minute_429_is_retried_and_not_a_quota(monkeypatch):
    """Groq RPM errors carry a billing link. That must not look like a dead quota."""
    from app.engine.providers import _err, looks_like_quota

    assert looks_like_quota(_GROQ_RPM_429) is False
    assert looks_like_quota("You exceeded your current quota, please check your plan and billing details.") is True

    class Rpm:
        key = "groq"

        def __init__(self):
            self.calls = 0

        async def chat(self, *a, **k):
            self.calls += 1
            return _err(429, {"error": {"message": _GROQ_RPM_429, "type": "tokens", "code": "rate_limit_exceeded"}}, "", {"retry-after": "0"})

    monkeypatch.setattr(runner_mod, "BACKOFF_BASE", 0.01)
    p = Rpm()
    meter = Meter(p, 10, 1000, 0, 5, 1)
    out = await meter.call([{"role": "user", "content": "OK"}], None, None, 8, None)
    assert out.quota_exhausted is False and out.retryable is True
    assert out.status == "rate_limited" and p.calls == 2, "a per-minute 429 must be retried, not treated as an exhausted quota"
    assert meter.delay >= 1.0, "a 429 must slow the rest of the run"


@pytest.mark.parametrize("code,expected,retryable", [
    (401, "auth_error", False),
    (402, "payment_required", False),
    (403, "auth_error", False),
    (429, "rate_limited", True),
    (500, "server_error", True),
    (503, "server_error", True),
])
async def test_provider_maps_each_http_status(llm_url, code, expected, retryable):
    p = build_provider("openai_compatible", "mock-1", None, f"{llm_url}/status/{code}", {})
    r = await p.chat([{"role": "user", "content": "OK"}], None, None, 8, None, 5.0)
    assert r.status == expected
    assert r.http_status == code
    assert r.retryable is retryable
    assert r.provider == "openai_compatible"
    if code == 429:
        assert r.retry_after == 7


async def test_provider_timeout_is_structured(llm_url):
    p = build_provider("openai_compatible", "mock-1", None, f"{llm_url}/hang/v1", {})
    r = await p.chat([{"role": "user", "content": "OK"}], None, None, 8, None, 0.3)
    assert r.status == "timeout" and r.retryable is True
    assert r.error == "request timed out" and r.http_status is None


async def test_backend_falls_back_to_inline_without_worker(monkeypatch):
    jobs.reset_backend()
    s = get_settings()
    monkeypatch.setattr(s, "task_backend", "celery")
    monkeypatch.setattr(s, "task_backend_strict", False)

    async def redis_up():
        return True

    async def no_workers():
        return 0

    monkeypatch.setattr(jobs, "probe_redis", redis_up)
    monkeypatch.setattr(jobs, "probe_workers", no_workers)
    try:
        assert await jobs.resolve_backend() == "inline"
        info = jobs.backend_info()
        assert info["fallback"] is True and info["requested"] == "celery" and info["workers"] == 0
    finally:
        jobs.reset_backend()


async def test_strict_backend_fails_loudly(monkeypatch):
    jobs.reset_backend()
    s = get_settings()
    monkeypatch.setattr(s, "task_backend", "celery")
    monkeypatch.setattr(s, "task_backend_strict", True)

    async def redis_up():
        return True

    async def no_workers():
        return 0

    monkeypatch.setattr(jobs, "probe_redis", redis_up)
    monkeypatch.setattr(jobs, "probe_workers", no_workers)
    try:
        with pytest.raises(RuntimeError, match="queued forever"):
            await jobs.resolve_backend()
    finally:
        jobs.reset_backend()


async def test_startup_recovery_interrupts_and_recovers_cleanly(monkeypatch):
    await db().users.insert_one({"email": "render-reaper@example.com", "name": "R", "role": "user", "is_active": True, "created_at": now()})
    u = await db().users.find_one({"email": "render-reaper@example.com"})
    base = {"owner_id": u["_id"], "org_id": None, "created_at": now()}

    stale = await db().assessments.insert_one({**base, "name": "interrupted", "status": "running",
                                               "heartbeat_at": now() - timedelta(hours=2)})
    legacy = await db().assessments.insert_one({**base, "name": "legacy-no-heartbeat", "status": "running"})
    never = await db().assessments.insert_one({**base, "name": "never-dispatched", "status": "queued"})
    exhausted = await db().assessments.insert_one({**base, "name": "attempts-exhausted", "status": "queued",
                                                   "dispatch_attempts": 3, "dispatched_at": now() - timedelta(minutes=1)})
    no_worker = await db().assessments.insert_one({**base, "name": "never-started", "status": "queued", "dispatch_attempts": 1,
                                                   "dispatched_at": now() - timedelta(hours=2)})
    fresh = await db().assessments.insert_one({**base, "name": "fresh", "status": "queued", "dispatch_attempts": 1,
                                               "dispatched_at": now() - timedelta(seconds=5)})

    called = []

    async def fake_dispatch(aid):
        called.append(aid)
        return aid

    monkeypatch.setattr(jobs, "dispatch", fake_dispatch)
    result = await jobs.recover(startup=False)
    assert result["stale"] >= 1 and result["requeued"] >= 1 and result["failed_queued"] >= 2
    assert never.inserted_id in called
    assert fresh.inserted_id not in called, "a just-dispatched job must not be duplicated"
    interrupted = await db().assessments.find_one({"_id": stale.inserted_id})
    assert interrupted["status"] == "failed" and "interrupted" in interrupted["error"].lower()
    assert (await db().assessments.find_one({"_id": legacy.inserted_id}))["status"] == "failed"
    assert (await db().assessments.find_one({"_id": exhausted.inserted_id}))["status"] == "failed"
    assert (await db().assessments.find_one({"_id": no_worker.inserted_id}))["status"] == "failed"
    assert (await db().assessments.find_one({"_id": fresh.inserted_id}))["status"] == "queued"


async def test_startup_requeues_previously_dispatched_job(monkeypatch):
    await db().users.insert_one({"email": "render-restart@example.com", "name": "R", "role": "user", "is_active": True, "created_at": now()})
    u = await db().users.find_one({"email": "render-restart@example.com"})
    a = await db().assessments.insert_one({"name": "restart", "owner_id": u["_id"], "org_id": None, "status": "queued",
                                           "created_at": now() - timedelta(minutes=4), "dispatch_attempts": 1,
                                           "dispatched_at": now() - timedelta(minutes=4)})
    called = []

    async def fake_dispatch(aid):
        called.append(aid)
        return aid

    monkeypatch.setattr(jobs, "dispatch", fake_dispatch)
    await jobs.recover(startup=True)
    assert a.inserted_id in called


async def test_startup_does_not_duplicate_a_published_celery_job(monkeypatch):
    await db().users.insert_one({"email": "render-published@example.com", "name": "R", "role": "user", "is_active": True, "created_at": now()})
    u = await db().users.find_one({"email": "render-published@example.com"})
    base = {"owner_id": u["_id"], "org_id": None, "status": "queued", "created_at": now() - timedelta(minutes=3),
            "dispatch_attempts": 1, "dispatched_at": now() - timedelta(minutes=3)}
    published = await db().assessments.insert_one({**base, "name": "published"})
    await db().assessment_jobs.insert_one({"assessment_id": published.inserted_id, "org_id": None, "status": "queued",
                                           "backend": "celery", "celery_id": "task-123", "created_at": now() - timedelta(minutes=3)})
    unpublished = await db().assessments.insert_one({**base, "name": "unpublished"})
    called = []

    async def fake_dispatch(aid):
        called.append(aid)
        return aid

    monkeypatch.setattr(jobs, "dispatch", fake_dispatch)
    await jobs.recover(startup=True)
    assert published.inserted_id not in called, "a published Celery task must not be queued twice after an API restart"
    assert unpublished.inserted_id in called
