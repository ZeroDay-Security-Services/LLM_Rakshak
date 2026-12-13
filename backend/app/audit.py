"""Append-only, hash-chained audit log. No update/delete code path exists in the application; any tampering with a
stored row breaks the chain and is detected by verify_chain(). For defence in depth, run the app with a MongoDB
user whose role on `audit_logs` is insert/find only (see docs/DEPLOYMENT.md)."""
import hashlib, json, logging
from datetime import timezone
from pymongo.errors import DuplicateKeyError
from .db import db
from .util import now

log = logging.getLogger("llmguard.audit")
GENESIS = "0" * 64


def _h(rec: dict, version: int = 2) -> str:
    """Hash a record. Version 2 uses UTC; version 1 hashed local time.

    Keeping the old function lets verify_chain validate records written before
    the upgrade without rewriting the chain.
    """
    body = {k: rec[k] for k in ("seq", "ts", "actor_id", "actor_email", "action", "target", "ip", "meta", "prev")}
    if hasattr(body["ts"], "strftime"):
        tz = timezone.utc if version >= 2 else None
        body["ts"] = body["ts"].astimezone(tz).strftime("%Y-%m-%dT%H:%M:%S.%f")[:-3]
    return hashlib.sha256(json.dumps(body, sort_keys=True, default=str, separators=(",", ":")).encode()).hexdigest()


async def audit(action: str, *, actor_id=None, actor_email: str | None = None, target: str | None = None,
                ip: str | None = None, meta: dict | None = None) -> None:
    for _ in range(25):
        last = await db().audit_logs.find_one({}, {"seq": 1, "hash": 1}, sort=[("seq", -1)])
        seq = (last["seq"] + 1) if last else 1
        ts = now().replace(microsecond=(now().microsecond // 1000) * 1000)
        rec = {"seq": seq, "ts": ts, "actor_id": str(actor_id) if actor_id else None, "actor_email": actor_email,
               "action": action, "target": target, "ip": ip, "meta": meta or {}, "prev": last["hash"] if last else GENESIS,
               "chain_version": 2}
        rec["hash"] = _h(rec)
        try:
            await db().audit_logs.insert_one(rec)
            return
        except DuplicateKeyError:
            continue
    log.error("audit write failed for %s", action)


async def verify_chain(limit: int = 100000) -> dict:
    prev, n = GENESIS, 0
    async for r in db().audit_logs.find({}).sort("seq", 1).limit(limit):
        n += 1
        version = int(r.get("chain_version") or 1)
        digest = _h(r, version)
        if digest != r["hash"] and version == 1:
            digest = _h(r, 1)  # legacy local-time hash
        if r["prev"] != prev or digest != r["hash"] or r["seq"] != n:
            return {"ok": False, "checked": n, "broken_at_seq": r["seq"]}
        prev = r["hash"]
    return {"ok": True, "checked": n, "broken_at_seq": None}
