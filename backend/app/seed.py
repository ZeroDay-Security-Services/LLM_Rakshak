from .attacks.builtin import ATTACKS
from .attacks.schema import AttackDef
from .core.config import get_settings
from .db import db
from .engine.providers import PROVIDER_CATALOG
from .util import now


async def ensure_platform_admin() -> dict:
    """Guarantee that the configured owner account is an active super admin.

    The account itself is created through the CLI, never by public
    registration; this only repairs the role after a restore, an accidental edit
    or a fresh deployment.
    """
    email = get_settings().admin_email
    u = await db().users.find_one({"email": email}, {"role": 1, "is_active": 1, "email_verified": 1})
    if not u:
        return {"email": email, "provisioned": False}
    # Only a verified owner account may be promoted. Self-registration cannot
    # create this account any more, and an unverified row must not become admin.
    if u.get("email_verified") is not True:
        return {"email": email, "provisioned": False, "reason": "owner account is not verified"}
    upd = {}
    if u.get("role") != "super_admin":
        upd["role"] = "super_admin"
    if u.get("is_active") is not True:
        upd["is_active"] = True
    if upd:
        await db().users.update_one({"_id": u["_id"]}, {"$set": upd})
    return {"email": email, "provisioned": True, "updated": bool(upd)}


async def seed() -> dict:
    n = 0
    for a in ATTACKS:
        d = AttackDef(**a).model_dump()
        d.update(builtin=True, org_id=None, owner_id=None, updated_at=now())
        await db().attack_modules.update_one({"attack_id": d["attack_id"]}, {"$set": d, "$setOnInsert": {"created_at": now()}}, upsert=True)
        n += 1
    for p in PROVIDER_CATALOG:
        await db().llm_providers.update_one({"key": p["key"]}, {"$set": p, "$setOnInsert": {"enabled": True}}, upsert=True)
    await db().platform_settings.update_one({"_id": "config"}, {"$setOnInsert": {"registration_open": True}}, upsert=True)
    return {"attacks": n, "providers": len(PROVIDER_CATALOG), "admin": await ensure_platform_admin()}
