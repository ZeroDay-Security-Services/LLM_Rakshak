"""Workspace plans and usage.

Scanning is intentionally not metered per account. This is an open-source
security tool: every authenticated workspace can run every assessment tier and
export every report format. Safety comes from per-run request/token budgets,
target-authorisation records and platform-wide capacity limits, not from a
monthly scan quota.

The plan table still controls organisation membership seats and supplies the
labels used by the administrator plan tool, so paid deployments can change
those without touching the scanner.
"""
from datetime import timezone
from .db import db
from .util import now

# The scanner's hard per-run ceiling. Enforced by the API schema and the
# runtime Meter; it is a safety budget, not an account entitlement.
SCAN_REQUEST_CAP = 5000

PLANS = {
    "free": {"label": "Free", "price_month_usd": 0, "assessments_per_month": None, "max_requests_per_assessment": SCAN_REQUEST_CAP,
             "tiers": ["basic", "advanced"], "report_formats": ["html", "json", "csv", "pdf"], "members": 1,
             "concurrent_assessments": None, "ai_analysis": True, "custom_attacks": True, "analytics": "extended"},
    "researcher": {"label": "Researcher", "price_month_usd": 29, "assessments_per_month": None,
                   "max_requests_per_assessment": SCAN_REQUEST_CAP, "tiers": ["basic", "advanced"],
                   "report_formats": ["html", "json", "csv", "pdf"], "members": 3, "concurrent_assessments": None,
                   "ai_analysis": True, "custom_attacks": True, "analytics": "extended"},
    "enterprise": {"label": "Enterprise", "price_month_usd": None, "assessments_per_month": None,
                   "max_requests_per_assessment": SCAN_REQUEST_CAP, "tiers": ["basic", "advanced"],
                   "report_formats": ["html", "json", "csv", "pdf"], "members": 200, "concurrent_assessments": None,
                   "ai_analysis": True, "custom_attacks": True, "analytics": "extended"},
}


async def effective_plan(org_id) -> tuple[str, dict]:
    sub = await db().subscriptions.find_one({"org_id": org_id})
    name = "free"
    if sub and sub.get("status") == "active":
        end = sub.get("current_period_end")
        if end is None or (end if end.tzinfo else end.replace(tzinfo=timezone.utc)) > now():
            name = sub.get("plan", "free") if sub.get("plan") in PLANS else "free"
    return name, PLANS[name]


def month_start():
    n = now()
    return n.replace(day=1, hour=0, minute=0, second=0, microsecond=0)


async def usage_this_month(org_id) -> dict:
    n = await db().assessments.count_documents({"org_id": org_id, "created_at": {"$gte": month_start()},
                                                 "status": {"$ne": "draft"}})
    running = await db().assessments.count_documents({"org_id": org_id, "status": {"$in": ["queued", "running", "pausing"]}})
    members = await db().organization_members.count_documents({"org_id": org_id})
    return {"assessments": n, "running": running, "members": members}
