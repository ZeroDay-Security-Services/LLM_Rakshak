"""Provider preflight for scan queueing.

A failed connection test is persisted on the target. Until the target is tested
successfully (or edited with a new key/model), a scan is refused with the exact
provider reason and a next step. This prevents a 402/429/timeout from becoming a
"completed" scan with zero test coverage.
"""
from __future__ import annotations

from .engine.providers import failure_reason, next_step


def blocked(model: dict | None) -> dict | None:
    last = (model or {}).get("last_test") or {}
    if last.get("ok") is not False:
        return None
    status = str(last.get("status") or "client_error")
    http_status = last.get("http_status")
    timeout_s = last.get("timeout_s") if status == "timeout" else None
    reason = last.get("reason") or ("Provider failure: " + failure_reason(
        status, http_status, last.get("error") or "", quota_exhausted=bool(last.get("quota_exhausted")),
        timeout_s=timeout_s))
    return {
        "code": "provider_preflight_failed",
        "provider": (model or {}).get("provider"),
        "model": (model or {}).get("model"),
        "status": status,
        "http_status": http_status,
        "quota_exhausted": bool(last.get("quota_exhausted")),
        "reason": reason,
        "next_step": last.get("next_step") or next_step(status, quota_exhausted=bool(last.get("quota_exhausted")),
                                                        provider=str((model or {}).get("provider") or "")),
        "tested_at": last.get("tested_at"),
    }


def message(block: dict) -> str:
    return (f"Scan not started — {block['reason']}. Next step: {block['next_step']} "
            "Run the target's connection test again to clear this block.")
