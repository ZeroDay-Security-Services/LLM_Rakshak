"""Group 2 regression tests: fail-closed limits, CIDR allow-list, UTC audit, recovery, cache."""
import ipaddress
from datetime import timedelta

import pytest
from fastapi import HTTPException
from starlette.requests import Request

from app import config_store, jobs
from app.audit import _h, audit, verify_chain
from app.core import ratelimit, ssrf
from app.core.config import get_settings
from app.db import db
from app.util import now


async def test_rate_limit_repairs_a_counter_that_lost_its_ttl():
    """A stale counter without expiry must not block tests forever."""
    r = ratelimit.get_redis()
    key = "stuck-ttl"
    await r.delete(f"rl:{key}")
    await r.set(f"rl:{key}", 1)
    assert await r.ttl(f"rl:{key}") == -1
    ok, retry = await ratelimit.hit(key, 10, 60)
    assert ok is True and retry > 0
    ttl = await r.ttl(f"rl:{key}")
    assert 0 < ttl <= 60, "the counter must gain an expiry instead of staying forever"


async def test_rate_limit_store_outage_is_503_not_a_fake_429(monkeypatch):
    class Down:
        async def eval(self, *a, **k):
            raise ConnectionError("redis down")

    monkeypatch.setattr(ratelimit, "get_redis", lambda: Down())
    monkeypatch.setattr(get_settings(), "rate_limit_fail_closed", True)
    dep = ratelimit.limit("modeltest", 20, 600).dependency
    req = Request({"type": "http", "method": "POST", "path": "/", "headers": [], "client": ("127.0.0.1", 1234)})
    with pytest.raises(HTTPException) as exc:
        await dep(req)
    assert exc.value.status_code == 503
    assert "Rate-limit storage is unavailable" in exc.value.detail


async def test_rate_limit_fails_closed_when_redis_is_down(monkeypatch):
    class Down:
        async def eval(self, *a, **k):
            raise ConnectionError("redis down")

    monkeypatch.setattr(ratelimit, "get_redis", lambda: Down())
    monkeypatch.setattr(get_settings(), "rate_limit_fail_closed", True)
    ok, retry = await ratelimit.hit("login:test", 10, 60)
    assert ok is False and retry == 60
    monkeypatch.setattr(get_settings(), "rate_limit_fail_closed", False)
    ok, _ = await ratelimit.hit("login:test", 10, 60)
    assert ok is True


def test_private_target_cidr_allow_list():
    ssrf.check_ip(ipaddress.ip_address("10.1.2.3"), allow_private=True, cidrs="10.0.0.0/8")
    with pytest.raises(ssrf.SSRFError):
        ssrf.check_ip(ipaddress.ip_address("10.1.2.3"), allow_private=True, cidrs="192.168.0.0/16")
    with pytest.raises(ssrf.SSRFError):
        ssrf.check_ip(ipaddress.ip_address("10.1.2.3"), allow_private=False)
    with pytest.raises(ssrf.SSRFError):
        ssrf.check_ip(ipaddress.ip_address("169.254.169.254"), allow_private=True, cidrs="169.254.0.0/16")


async def test_audit_hash_uses_utc_and_chain_verifies():
    await audit("test.utc", actor_email="u@example.com", meta={"k": "v"})
    row = await db().audit_logs.find_one({}, sort=[("seq", -1)])
    assert row["chain_version"] == 2
    assert row["ts"].utcoffset() == timedelta(0)
    assert _h(row) == row["hash"]
    assert (await verify_chain())["ok"] is True


async def test_recover_reaps_stale_and_requeues_queued(monkeypatch):
    await db().users.insert_one({"email": "reaper@example.com", "name": "R", "role": "user", "is_active": True, "created_at": now()})
    u = await db().users.find_one({"email": "reaper@example.com"})
    stale = await db().assessments.insert_one({"name": "stale", "owner_id": u["_id"], "org_id": None, "status": "running",
                                               "heartbeat_at": now() - timedelta(hours=2), "created_at": now()})
    queued = await db().assessments.insert_one({"name": "queued", "owner_id": u["_id"], "org_id": None, "status": "queued",
                                                "heartbeat_at": now(), "created_at": now()})
    called = []

    async def fake_dispatch(aid):
        called.append(aid)
        return aid

    monkeypatch.setattr(jobs, "dispatch", fake_dispatch)
    result = await jobs.recover()
    assert result["stale"] >= 1 and result["requeued"] >= 1
    assert (await db().assessments.find_one({"_id": stale.inserted_id}))["status"] == "failed"
    assert queued.inserted_id in called
    assert await db().notifications.find_one({"user_id": u["_id"], "type": "assessment_failed"}) is not None


async def test_platform_settings_cache_invalidates():
    config_store.invalidate()
    await db().platform_settings.update_one({"_id": "config"}, {"$set": {"max_concurrent_jobs": 7}}, upsert=True)
    config_store.invalidate()
    assert (await config_store.get_config())["max_concurrent_jobs"] == 7
    await db().platform_settings.update_one({"_id": "config"}, {"$set": {"max_concurrent_jobs": 9}})
    assert (await config_store.get_config())["max_concurrent_jobs"] == 7  # cached
    config_store.invalidate()
    assert (await config_store.get_config())["max_concurrent_jobs"] == 9
    await db().platform_settings.update_one({"_id": "config"}, {"$set": {"max_concurrent_jobs": 20}})
    config_store.invalidate()
