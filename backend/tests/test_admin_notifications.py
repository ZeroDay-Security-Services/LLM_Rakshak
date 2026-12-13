from app.db import db
from app.seed import ensure_platform_admin
from tests.conftest import PW, Client, _create_admin_noclose, make_admin, make_user

FOUNDER = "founder.zeroday@gmail.com"


async def test_platform_owner_is_provisioned_and_protected(app):
    # The owner address is provisioned by the CLI/operator, never by public
    # self-registration (see test_owner_email_cannot_be_self_registered).
    await _create_admin_noclose(FOUNDER, "super_admin")
    founder = Client(app)
    assert (await founder.post("/api/auth/login", json={"email": FOUNDER, "password": PW})).status_code == 200
    me = await founder.get("/api/auth/me")
    assert me.status_code == 200, me.text
    assert me.json()["user"]["role"] == "super_admin"
    assert "admin:access" in me.json()["permissions"]

    await db().users.update_one({"email": FOUNDER}, {"$set": {"role": "user", "is_active": False}})
    repaired = await ensure_platform_admin()
    assert repaired["provisioned"] is True and repaired["updated"] is True
    me = await founder.get("/api/auth/me")
    assert me.status_code == 200, me.text
    assert me.json()["user"]["role"] == "super_admin"

    admin = await make_admin(app)
    owner = await db().users.find_one({"email": FOUNDER})
    uid = str(owner["_id"])
    r = await admin.patch(f"/api/admin/users/{uid}", json={"role": "user"})
    assert r.status_code == 409, r.text
    r = await admin.patch(f"/api/admin/users/{uid}", json={"is_active": False})
    assert r.status_code == 409, r.text

    listed = await admin.get("/api/admin/users", params={"q": "founder.zeroday"})
    assert listed.status_code == 200, listed.text
    owner_row = next(u for u in listed.json()["items"] if u["email"] == FOUNDER)
    assert owner_row["platform_owner"] is True


async def test_admin_can_send_targeted_notifications(app):
    admin = await make_admin(app)
    alice = await make_user(app, "alice.notify@example.com", name="Alice Notify")

    sent = await admin.post("/api/admin/notifications", json={
        "title": "Maintenance window",
        "body": "Assessments pause at 22:00 UTC for planned maintenance.",
        "link": "/assessments",
        "level": "warning",
        "audience": "all",
        "expires_days": 7,
    })
    assert sent.status_code == 200, sent.text
    assert sent.json()["recipients"] >= 2

    inbox = await alice.get("/api/notifications", params={"size": 50})
    assert inbox.status_code == 200, inbox.text
    notice = next(n for n in inbox.json()["items"] if n["title"] == "Maintenance window")
    assert notice["level"] == "warning" and notice["link"] == "/assessments" and notice["read"] is False

    before = (await alice.get("/api/notifications/unread-count")).json()["count"]
    assert before >= 1
    read = await alice.post(f"/api/notifications/{notice['id']}/read")
    assert read.status_code == 200, read.text
    assert (await alice.get("/api/notifications/unread-count")).json()["count"] == before - 1

    role_sent = await admin.post("/api/admin/notifications", json={
        "title": "Researcher update",
        "body": "A new attack import workflow is available.",
        "audience": "role",
        "role": "user",
    })
    assert role_sent.status_code == 200, role_sent.text

    alice_row = await db().users.find_one({"email": "alice.notify@example.com"})
    direct = await admin.post("/api/admin/notifications", json={
        "title": "Direct message",
        "body": "This message is only for one account.",
        "audience": "user",
        "user_id": str(alice_row["_id"]),
    })
    assert direct.status_code == 200, direct.text
    assert direct.json()["recipients"] == 1

    bad_link = await admin.post("/api/admin/notifications", json={
        "title": "Unsafe link",
        "body": "This should be rejected.",
        "audience": "all",
        "link": "https://evil.example/",
    })
    assert bad_link.status_code == 422, bad_link.text

    assert (await alice.get("/api/admin/notifications")).status_code == 403
    assert (await alice.post("/api/admin/notifications", json={
        "title": "Not allowed", "body": "No permission.", "audience": "all",
    })).status_code == 403

    history = await admin.get("/api/admin/notifications")
    assert history.status_code == 200, history.text
    assert history.json()["total"] >= 3
    maintenance = next(b for b in history.json()["items"] if b["title"] == "Maintenance window")
    assert maintenance["recipients"] >= 2
    assert maintenance["read_count"] >= 1
