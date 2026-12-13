import time

from .core.config import get_settings
from .db import db

DEFAULTS = {"registration_open": True, "max_concurrent_jobs": 20, "enabled_providers": ["anthropic", "openai", "gemini", "huggingface", "groq", "openai_compatible", "custom"],
            "features": {"ai_analysis": True, "organizations": True},
            "maintenance_mode": False, "announcement": {"active": False, "text": "", "level": "info"}}

# A short TTL cache removes one platform_settings read from every API request.
# Writes call invalidate() so an admin change is visible immediately.
_cache: tuple[float, dict] | None = None


def invalidate() -> None:
    global _cache
    _cache = None


async def get_config() -> dict:
    global _cache
    now = time.monotonic()
    if _cache and now < _cache[0]:
        return _cache[1]
    d = await db().platform_settings.find_one({"_id": "config"}) or {}
    out = {**DEFAULTS, **{k: v for k, v in d.items() if k != "_id"}}
    out["features"] = {**DEFAULTS["features"], **d.get("features", {})}
    _cache = (now + max(0.0, get_settings().settings_cache_seconds), out)
    return out
