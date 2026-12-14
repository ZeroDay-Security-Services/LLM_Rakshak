import logging
from fastapi import Depends, HTTPException, Request
import redis.asyncio as aioredis
from .config import get_settings

log = logging.getLogger("llmguard.ratelimit")
# Set the expiry whenever the key has none, not just on the first increment.
# A counter that loses its TTL (an old key, a restored/failed-over cache) would
# otherwise stay above the limit forever: every login or model test would return
# 429 even after days of idle time.
_LUA = """local c=redis.call('INCR',KEYS[1])
local t=redis.call('TTL',KEYS[1])
if t < 0 then redis.call('EXPIRE',KEYS[1],ARGV[1]); t=ARGV[1] end
return {c,t}"""
_redis: aioredis.Redis | None = None


def get_redis() -> aioredis.Redis:
    global _redis
    if _redis is None:
        _redis = aioredis.from_url(get_settings().redis_url, decode_responses=True)
    return _redis


def reset_redis() -> None:
    global _redis
    _redis = None


async def check(key: str, limit: int, window: int) -> tuple[bool, int, bool]:
    """Return ``(allowed, retry_after_seconds, limiter_available)``.

    ``limiter_available`` is false only when the store itself failed. Callers use
    it to distinguish an infrastructure outage (503) from a real rate limit (429)
    so a missing Redis can never masquerade as "all models limit reached".
    """
    try:
        c, ttl = await get_redis().eval(_LUA, 1, f"rl:{key}", window)
        return c <= limit, max(int(ttl), 1), True
    except Exception as e:  # noqa
        log.error("rate limiter unavailable: %s", e)
        if get_settings().rate_limit_fail_closed:
            return False, window, False
        return True, 0, False


async def hit(key: str, limit: int, window: int) -> tuple[bool, int]:
    """Compatibility wrapper used by tests and guest limiter code."""
    allowed, retry, _ = await check(key, limit, window)
    return allowed, retry


def client_ip(request: Request) -> str:
    if get_settings().trust_proxy:
        xff = request.headers.get("x-forwarded-for", "")
        if xff:
            return xff.split(",")[0].strip()
    return request.client.host if request.client else "unknown"


def limit(name: str, count: int, window: int):
    async def dep(request: Request):
        ok, retry, available = await check(f"{name}:{client_ip(request)}", count, window)
        if not available and get_settings().rate_limit_fail_closed:
            raise HTTPException(
                503,
                "Rate-limit storage is unavailable. Requests are paused to protect accounts; "
                "check LLMGUARD_REDIS_URL and the Redis/Key Value service, then retry.",
                headers={"Retry-After": "30"},
            )
        if not ok:
            raise HTTPException(429, "Too many requests", headers={"Retry-After": str(retry)})
    return Depends(dep)
