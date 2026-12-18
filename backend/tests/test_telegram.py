"""All outbound requests stop at a local fake HTTPX transport."""
from dataclasses import replace
from datetime import datetime, timezone
import json
import secrets

from fastapi.testclient import TestClient
import httpx
import pytest

from app import telegram as tg
from app.database import db_session

HOOK = "/api/telegram/webhook"
TICK = "/api/telegram/schedule"
PREFS = {"daily": "08:00", "reminder": "09:00", "timezone": "Africa/Addis_Ababa"}


@pytest.fixture
def bot(app, client, sample_founder, monkeypatch):
    cfg = replace(app.state.settings, telegram_bot_token=secrets.token_urlsafe(),
                  telegram_webhook_secret=secrets.token_urlsafe(), scheduler_secret=secrets.token_urlsafe())
    app.state.settings = cfg
    path = f"/api/founders/{sample_founder['id']}/telegram"
    sent = []

    def fake(self, req):
        assert req.url.host == "api.telegram.org" and req.url.path.endswith("/sendMessage")
        sent.append(json.loads(req.content))
        return httpx.Response(200, json={"ok": True})

    monkeypatch.setattr(httpx.HTTPTransport, "handle_request", fake)

    def update(uid, text, chat=71, kind="private", sender=None):
        return client.post(HOOK, headers={"X-Telegram-Bot-Api-Secret-Token": cfg.telegram_webhook_secret},
                           json={"update_id": uid, "message": {"text": text,
                                 "from": {"id": sender or chat, "is_bot": False},
                                 "chat": {"id": chat, "type": kind}}}).json()

    return path, sent, update, cfg


def connect(client, bot, path=None):
    code = client.post((path or bot[0]) + "/link").json()["code"]
    assert bot[2](1, "/start " + code) == {"delivery": "sent"}
    assert client.get(path or bot[0]).json()["preferences"]
    return code


def test_disabled(client, sample_founder):
    path = f"/api/founders/{sample_founder['id']}/telegram"
    assert not client.get(path).json()["enabled"]
    assert client.post(path + "/link").status_code == 503
    assert client.post(HOOK).status_code == client.post(TICK).status_code == 503
    assert client.get("/api/founders").status_code == 200


def test_link_requires_session_csrf_and_ownership(app, bot, client):
    path, _, _, cfg = bot
    with TestClient(app, base_url="https://testserver") as other:
        assert other.post(path + "/link").status_code == 401
        reg = other.post("/api/auth/register", headers={"X-NextStep": "1"},
                         json={"email": "different@example.org", "password": secrets.token_urlsafe()})
        other.headers["X-CSRF-Token"] = reg.json()["csrf"]
        assert other.get(path).status_code == other.post(path + "/link").status_code == 404
        assert other.delete(path).status_code == other.put(path, json=PREFS).status_code == 404
    assert client.post(path + "/link", headers={"X-CSRF-Token": "wrong"}).status_code == 403
    assert client.post(HOOK, headers={"X-Telegram-Bot-Api-Secret-Token": "bad"}).status_code == 403
    assert client.post(TICK, headers={"Authorization": "Bearer " + cfg.telegram_webhook_secret}).status_code == 403


def test_expiry_replacement_replay_and_unlink(bot, client):
    path, sent, update, cfg = bot
    expired = client.post(path + "/link").json()["code"]
    with db_session(cfg.db_path) as db:
        assert db.execute("SELECT token_hash FROM telegram_tokens").fetchone()[0] == tg.digest(expired)
        db.execute("UPDATE telegram_tokens SET expires_at=0")
    update(9, "/start " + expired)
    stale = client.post(path + "/link").json()["code"]
    code = client.post(path + "/link").json()["code"]
    update(10, "/start " + stale)
    update(11, "/start " + code, kind="group")
    update(12, "/start " + code, sender=99)
    assert client.get(path).json()["preferences"] is None
    update(13, "/start " + code)
    assert client.post(path + "/link").status_code == 409
    update(14, "/start " + code, chat=99)
    update(15, "/tasks", chat=99)
    assert "Connect a workspace" in sent[-1]["text"]
    update(16, "/unlink")
    update(17, "/start " + code)
    assert not client.get(path).json()["preferences"]
    connect(client, bot)
    assert client.delete(path).status_code == 204
    update(18, "/tasks")
    assert "Connect a workspace" in sent[-1]["text"]


def test_commands_and_duplicate_updates(bot, client, sample_tasks, second_founder):
    path, sent, update, _ = bot
    connect(client, bot)
    foreign = client.post(f"/api/founders/{second_founder['id']}/tasks",
                          json={"title": "PRIVATE TASK", "estimated_minutes": 45}).json()
    for uid, cmd in enumerate(("/tasks", "/today", "/help", "/plan"), 2):
        update(uid, cmd)
        assert "PRIVATE TASK" not in sent[-1]["text"]
    assert "due 2026" in sent[1]["text"] and "No approved" in sent[-1]["text"]
    update(6, f"/done {foreign['id']}")
    assert "not found" in sent[-1]["text"]
    assert client.get(f"/api/founders/{second_founder['id']}/tasks").json()[0]["status"] == "todo"
    tid = sample_tasks[0]["id"]
    for uid, cmd, expected in [(7, "/blocked", "blocked"), (8, "/done", "completed")]:
        update(uid, f"{cmd} {tid}")
        rows = client.get(path.replace("/telegram", "/tasks")).json()
        assert next(t["status"] for t in rows if t["id"] == tid) == expected
    count = len(sent)
    assert update(8, f"/blocked {tid}") == {"duplicate": True}
    assert len(sent) == count


def test_approved_only_and_scheduling(bot, client, monkeypatch):
    _, sent, update, cfg = bot
    fid = client.post("/api/demo/seed").json()["id"]
    base = f"/api/founders/{fid}"
    path = base + "/telegram"
    connect(client, bot, path)
    plans = client.get(base + "/plans").json()
    approved = next(p for p in plans if p["status"] == "approved")
    update(2, "/plan")
    assert approved["summary"] in sent[-1]["text"]
    update(3, "/approve 1")
    update(4, "/execute 1")
    assert client.get(base + "/plans").json() == plans
    assert client.put(path, json=PREFS | {"timezone": "../bad"}).status_code == 422
    assert client.put(path, json=PREFS).status_code == 200

    def tick(hour):
        monkeypatch.setattr(tg, "utc_now", lambda: datetime(2026, 12, 17, hour, tzinfo=timezone.utc))
        return client.post(TICK, headers={"Authorization": "Bearer " + cfg.scheduler_secret}).json()["sent"]

    assert [tick(h) for h in [4, 5, 5, 6, 8]] == [0, 1, 0, 1, 0]
    assert "priorities" in sent[-2]["text"] and approved["summary"] in sent[-1]["text"]


def test_failure_retry_and_no_unapproved_reminder(bot, client, monkeypatch, caplog):
    path, sent, update, cfg = bot
    connect(client, bot)
    assert client.put(path, json=PREFS | {"daily": "00:00", "reminder": "00:00"}).status_code == 200
    headers = {"Authorization": "Bearer " + cfg.scheduler_secret}
    with monkeypatch.context() as patch:
        def offline(self, req):
            raise httpx.ConnectTimeout(str(req.url))
        patch.setattr(httpx.HTTPTransport, "handle_request", offline)
        assert update(2, "/help") == {"delivery": "retry"}
        assert client.post(TICK, headers=headers).json()["retry"] == 1
    assert cfg.telegram_bot_token not in caplog.text
    assert client.post(TICK, headers=headers).json()["sent"] == 1
    assert client.post(TICK, headers=headers).json()["sent"] == 0
    assert len(sent) == 2


def test_chat_cannot_switch_without_disconnect(bot, client, second_founder):
    path, sent, update, cfg = bot
    connect(client, bot)
    other = f"/api/founders/{second_founder['id']}/telegram"
    code = client.post(other + "/link").json()["code"]
    update(2, "/start " + code)
    assert "Already connected" in sent[-1]["text"]
    assert client.get(other).json()["preferences"] is None
    assert client.get(path).json()["preferences"]
    update(3, "/unlink")
    update(4, "/start " + code)
    assert client.get(other).json()["preferences"]
    assert client.get(path).json()["preferences"] is None


def test_ambiguous_timeout_no_repeat(bot, client, monkeypatch):
    path, sent, update, cfg = bot
    connect(client, bot)
    client.put(path, json=PREFS | {"daily": "00:00", "reminder": None})

    def timeout(self, req):
        raise httpx.ReadTimeout("timeout")

    monkeypatch.setattr(httpx.HTTPTransport, "handle_request", timeout)
    headers = {"Authorization": "Bearer " + cfg.scheduler_secret}
    assert client.post(TICK, headers=headers).json()["failed"] == 1
    assert client.post(TICK, headers=headers).json() == {"failed": 0, "sent": 0, "retry": 0}


def test_command_write_committed_once_despite_api_rejection(bot, client, sample_tasks, monkeypatch):
    path, sent, update, cfg = bot
    connect(client, bot)
    monkeypatch.setattr(httpx.HTTPTransport, "handle_request",
                        lambda self, req: httpx.Response(403, json={"ok": False}))
    tid = sample_tasks[0]["id"]
    assert update(2, f"/done {tid}") == {"delivery": "failed"}
    assert update(2, f"/blocked {tid}") == {"duplicate": True}
    tasks = client.get(path.replace("/telegram", "/tasks")).json()
    assert next(t for t in tasks if t["id"] == tid)["status"] == "completed"


def test_telegram_progress_to_revision(client, bot, sample_tasks, sample_founder, mock_ai_provider_factory):
    from test_adaptive_planning import _generate_initial, _plan_payload

    _, sent, update, _ = bot
    connect(client, bot)
    fid = sample_founder["id"]
    plan = _generate_initial(client, fid, sample_tasks, mock_ai_provider_factory)
    assert client.post(f"/api/plans/{plan['id']}/approve").status_code == 200
    tid = sample_tasks[0]["id"]
    url = f"/api/tasks/{tid}"
    before = client.patch(url, json={"is_delayed": True}).json()
    update(2, "/tasks")
    assert "delayed" in sent[-1]["text"]
    update(3, f"/done {tid}")
    tasks = client.get(f"/api/founders/{fid}/tasks").json()
    done = next(t for t in tasks if t["id"] == tid)
    assert done["status"] == "completed" and not done["is_delayed"]
    stale = client.patch(url, json={"expected_updated_at": before["updated_at"], "status": "todo"})
    assert stale.status_code == 409
    assert not client.patch(url, json={"is_delayed": True}).json()["is_delayed"]
    payload = _plan_payload([t["id"] for t in tasks if t["id"] != tid])
    payload["summary"] = "Revised work after Telegram completion."
    client.app.state.ai_provider_override = mock_ai_provider_factory(payload)
    revision = client.post(f"/api/founders/{fid}/plans/replan", json={}).json()
    assert next(i for i in revision["items"] if i["task_id"] == tid)["allocated_minutes"] == 0
    update(4, "/plan")
    assert plan["summary"] in sent[-1]["text"]
    assert client.post(f"/api/plans/{revision['id']}/approve").status_code == 200
    update(5, "/plan")
    assert payload["summary"] in sent[-1]["text"]
