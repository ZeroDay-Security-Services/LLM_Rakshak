"""Workspace capacity and usage.

Scanning is intentionally not metered per account. This is an open-source
security tool: every authenticated workspace can run every assessment and
export every report format. Safety comes from per-run request/token budgets
and platform-wide capacity limits, not from a monthly scan quota.

The only workspace-level limit is the number of member seats. Platform
administrators can raise that limit per organization.
"""
from .db import db
from .util import now

# The scanner's hard per-run ceiling. Enforced by the API schema and the
# runtime Meter; it is a safety budget, not an account entitlement.
SCAN_REQUEST_CAP = 5000
DEFAULT_SEAT_LIMIT = 1
MAX_SEAT_LIMIT = 10000

# Older deployments stored a named plan on a subscriptions document. Map those
# to seat counts so their capacity survives without exposing plan labels.
_LEGACY_SEATS = {"free": 1, "researcher": 3, "enterprise": 200}


async def seat_limit(org_id) -> int:
    """Return the member-seat limit for an organization."""
    o = await db().organizations.find_one({"_id": org_id}, {"seat_limit": 1})
    if o and isinstance(o.get("seat_limit"), int):
        return max(1, min(o["seat_limit"], MAX_SEAT_LIMIT))
    sub = await db().subscriptions.find_one({"org_id": org_id})
    if sub and sub.get("status") == "active":
        return max(1, min(_LEGACY_SEATS.get(sub.get("plan"), DEFAULT_SEAT_LIMIT), MAX_SEAT_LIMIT))
    return DEFAULT_SEAT_LIMIT


def month_start():
    n = now()
    return n.replace(day=1, hour=0, minute=0, second=0, microsecond=0)


async def usage_this_month(org_id) -> dict:
    n = await db().assessments.count_documents({"org_id": org_id, "created_at": {"$gte": month_start()},
                                                 "status": {"$ne": "draft"}})
    running = await db().assessments.count_documents({"org_id": org_id, "status": {"$in": ["queued", "running", "pausing"]}})
    members = await db().organization_members.count_documents({"org_id": org_id})
    return {"assessments": n, "running": running, "members": members}
