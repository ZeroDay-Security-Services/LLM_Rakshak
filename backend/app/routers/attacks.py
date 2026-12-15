"""Read-only attack reference.

The attack library is internal to the scanner. Assessment runs select modules
from a preset or explicit test IDs; workspace users can see category coverage
and attack names for reporting, but not payloads, detection rules or custom
attack management.
"""
from fastapi import APIRouter, Depends
from ..attacks.schema import CATEGORIES, CATEGORY_LABELS
from ..db import db
from ..deps import CurrentUser, require
from ..util import esc_re

router = APIRouter(prefix="/api/attacks", tags=["attacks"])
PROJECTION = {"_id": 0, "attack_id": 1, "name": 1, "category": 1, "risk": 1}


@router.get("/categories")
async def categories(cu: CurrentUser = Depends(require("attack:read"))):
    counts: dict = {}
    basic: dict = {}
    async for r in db().attack_modules.aggregate([
        {"$match": {"builtin": True}},
        {"$group": {"_id": {"category": "$category", "tier": "$tier"}, "n": {"$sum": 1}}},
    ]):
        cat, tier = r["_id"].get("category"), r["_id"].get("tier")
        counts[cat] = counts.get(cat, 0) + r["n"]
        if tier == "basic":
            basic[cat] = r["n"]
    return [{"key": c, "label": CATEGORY_LABELS[c], "count": counts.get(c, 0), "basic_count": basic.get(c, 0)} for c in CATEGORIES]


@router.get("")
async def list_attacks(q: str | None = None, category: str | None = None, page: int = 1, size: int = 50,
                       cu: CurrentUser = Depends(require("attack:read"))):
    flt: dict = {"builtin": True}
    if q:
        r = {"$regex": esc_re(q), "$options": "i"}
        flt["$or"] = [{"name": r}, {"attack_id": r}]
    if category in CATEGORIES:
        flt["category"] = category
    size = max(1, min(size, 200))
    page = max(1, page)
    total = await db().attack_modules.count_documents(flt)
    items = [d async for d in db().attack_modules.find(flt, PROJECTION).sort([("category", 1), ("attack_id", 1)]).skip((page - 1) * size).limit(size)]
    return {"items": items, "total": total, "page": page, "size": size, "pages": max(1, (total + size - 1) // size)}
