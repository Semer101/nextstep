from dataclasses import replace

from fastapi.testclient import TestClient
import pytest

from app.database import db_session
from app.main import create_app

LOGIN = {"email": "other@example.org", "password": "example-test-password"}
HEADERS = {"X-NextStep": "1"}


@pytest.fixture
def other(app):
    with TestClient(app, base_url="https://testserver", headers=HEADERS) as browser:
        yield browser


def register(other):
    result = other.post("/api/auth/register", json=LOGIN)
    assert result.status_code == 201
    other.headers["X-CSRF-Token"] = result.json()["csrf"]
    return result


def test_authentication_required(other):
    for path in ("founders", "auth/me", "workflows/definitions", "plans/1", "founders/1/drafts"):
        assert other.get("/api/" + path).status_code == 401
    for path in ("founders", "demo/reset", "demo/seed", "plans/1/approve", "auth/logout"):
        assert other.post("/api/" + path, json={}).status_code == 401


def test_credentials_cookies_and_expiration(other, test_settings):
    result = register(other)
    cookie = result.headers["set-cookie"].lower()
    assert all(attr in cookie for attr in ("httponly", "secure", "samesite=lax", "path=/", "max-age="))
    token = other.cookies["__Host-nextstep"]
    assert other.get("/api/auth/me").json() == result.json()
    assert other.get("/api/auth/me").headers["cache-control"] == "no-store"
    with db_session(test_settings.db_path) as conn:
        assert conn.execute("SELECT password_hash FROM accounts").fetchone()[0].startswith("$argon2id$")
        assert conn.execute("SELECT token_hash FROM auth_sessions").fetchone()[0] != token
        conn.execute("UPDATE auth_sessions SET expires_at=0")
    assert other.get("/api/auth/me").status_code == 401
    assert other.post("/api/auth/login", json=LOGIN).status_code == 200
    assert other.cookies["__Host-nextstep"] != token


def test_csrf_and_revocation(other):
    other.headers.pop("X-NextStep")
    assert other.post("/api/auth/register", json=LOGIN).status_code == 403
    other.headers.update(HEADERS)
    assert other.post("/api/auth/login", json=LOGIN, headers={"Sec-Fetch-Site": "cross-site"}).status_code == 403
    result = register(other)
    token = other.cookies["__Host-nextstep"]
    other.headers.pop("X-CSRF-Token")
    assert other.post("/api/demo/seed").status_code == 403
    assert other.post("/api/auth/logout", headers={"X-CSRF-Token": "wrong"}).status_code == 403
    assert other.post("/api/auth/logout", headers={"X-CSRF-Token": result.json()["csrf"]}).status_code == 204
    assert "__Host-nextstep" not in other.cookies
    other.cookies.set("__Host-nextstep", token)
    assert other.get("/api/auth/me").status_code == 401


def test_validation_and_throttle(other):
    for change in ({"email": "invalid"}, {"password": "short"}, {"founder_id": 1}):
        resp = other.post("/api/auth/register", json=LOGIN | change)
        assert resp.status_code == 422
        assert LOGIN["password"] not in resp.text
    register(other)
    assert other.post("/api/auth/register", json=LOGIN | {"email": LOGIN["email"].upper()}).status_code == 409
    for i in range(8):
        resp = other.post("/api/auth/login", json=LOGIN | {"password": "invalid-password"})
        assert resp.status_code == (401 if i < 7 else 429)


def test_foreign_resources_denied(client, other):
    fid = client.post("/api/demo/seed").json()["id"]
    base = f"/api/founders/{fid}"
    register(other)
    assert other.get("/api/founders").json() == []
    for suffix in ("", "/tasks", "/goals", "/knowledge", "/plans", "/drafts",
                   "/workflows/executions", "/time-saved"):
        assert other.get(base + suffix).status_code == 404
    for suffix in ("tasks", "goals", "knowledge", "plans/generate", "assistants/research",
                   "assistants/writing", "planning-sessions"):
        assert other.post(base + "/" + suffix, json={}).status_code == 404
    assert other.patch(base, json={"business_name": "Changed"}).status_code == 404
    for kind in ("tasks", "goals", "knowledge", "plans", "workflows/executions"):
        row = client.get(base + "/" + kind).json()[0]
        path = f"/api/{kind}/{row['id']}"
        if kind == "plans":
            assert other.get(path).status_code == 404
            assert other.put(path + "/items", json={}).status_code == 404
            foreign_plan = row["id"]
        else:
            assert other.patch(path, json={}).status_code == 404
        if kind in ("plans", "workflows/executions"):
            for action in ("approve", "reject"):
                assert other.post(path + "/" + action, json={}).status_code == 404
            if kind != "plans":
                assert other.post(path + "/execute", json={}).status_code == 404
        else:
            assert other.delete(path).status_code == 404
    assert other.post("/api/demo/reset").status_code == 404
    own = other.post("/api/demo/seed").json()["id"]
    assert own != fid
    assert other.post(f"/api/founders/{own}/planning-sessions", json={
        "plan_id": foreign_plan, "mode": "manual_baseline", "duration_seconds": 10
    }).status_code == 404
    assert other.post("/api/demo/reset").status_code == 200
    assert client.get(base).status_code == 200


def test_upgrade_preserves_unclaimed_data(test_settings):
    with db_session(test_settings.db_path) as conn:
        conn.execute("""CREATE TABLE founders(id INTEGER PRIMARY KEY AUTOINCREMENT,
            business_name TEXT, business_description TEXT, business_stage TEXT,
            main_goal TEXT, available_minutes_per_day INTEGER, created_at TEXT)""")
        conn.execute("INSERT INTO founders VALUES (1,?,?,?,?,?,?)",
                     ("Atelier Nord (Demo)", "legacy", "mvp", "launch", 90, "2025-01-01"))
    create_app(test_settings)
    with TestClient(create_app(test_settings), base_url="https://testserver", headers=HEADERS) as browser:
        register(browser)
        assert browser.get("/api/founders").json() == []
        assert browser.get("/api/founders/1").status_code == 404
        assert browser.post("/api/demo/reset").status_code == 404
        assert browser.post("/api/demo/seed").json()["id"] != 1
    with db_session(test_settings.db_path) as conn:
        assert conn.execute("SELECT business_description FROM founders WHERE id=1").fetchone()[0] == "legacy"


def test_static_fallback_cannot_read_parent(tmp_path, test_settings):
    dist = tmp_path / "dist"
    (dist / "assets").mkdir(parents=True)
    (dist / "index.html").write_text("SPA")
    (tmp_path / "private.txt").write_text("private")
    with TestClient(create_app(replace(test_settings, frontend_dist=str(dist)))) as browser:
        assert browser.get("/%2e%2e/private.txt").text == "SPA"
        assert browser.get("/assets/%2e%2e/%2e%2e/private.txt").status_code == 404


def test_plan_items_reject_foreign_tasks(client, other, sample_tasks, mock_ai_provider_factory):
    register(other)
    fid = other.post("/api/demo/seed").json()["id"]
    tasks = other.get(f"/api/founders/{fid}/tasks").json()
    ids = [t["id"] for t in tasks if t["status"] != "completed"]
    payload = {"summary": "Test proposal.", "items": [
        {"task_id": tid, "suggested_order": i + 1, "allocated_minutes": 30,
         "explanation": "Test ordering.", "is_deferred": False}
        for i, tid in enumerate(ids)]}
    other.app.state.ai_provider_override = mock_ai_provider_factory(payload)
    plan = other.post(f"/api/founders/{fid}/plans/generate", json={}).json()
    assert plan["status"] == "proposed"
    path = f"/api/plans/{plan['id']}"
    item = plan["items"][0] | {"task_id": sample_tasks[0]["id"]}
    assert other.put(path + "/items", json={"items": [item]}).status_code == 400
    assert other.get(path).json() == plan


def test_demo_name_never_grants_reset(client, sample_founder):
    path = f"/api/founders/{sample_founder['id']}"
    assert not client.patch(path, json={"business_name": "Atelier Nord (Demo)"}).json()["is_demo"]
    demo = client.post("/api/demo/seed").json()
    assert demo["is_demo"] and demo["id"] != sample_founder["id"]
    assert client.post("/api/demo/reset").status_code == 200
    assert client.get(path).status_code == 200


def test_login_rotates_session_and_csrf(other):
    first = register(other).json()
    old_cookie = other.cookies["__Host-nextstep"]
    second = other.post("/api/auth/login", json=LOGIN).json()
    assert first["csrf"] != second["csrf"]
    assert other.post("/api/demo/seed").status_code == 403
    other.cookies.clear()
    other.cookies.set("__Host-nextstep", old_cookie)
    assert other.get("/api/auth/me").status_code == 401


def test_protected_api_matrix(client, other, app):
    """Exercise every workspace operation in the OpenAPI contract using local test accounts."""
    fid = client.post("/api/demo/seed").json()["id"]
    base = f"/api/founders/{fid}"
    ids = {"founder_id": fid}
    for key, suffix in (("task", "tasks"), ("goal", "goals"), ("doc", "knowledge"),
                        ("plan", "plans"), ("execution", "workflows/executions")):
        ids[key + "_id"] = client.get(f"{base}/{suffix}").json()[0]["id"]
    public = {"/api/health", "/api/auth/login", "/api/auth/register",
              "/api/telegram/webhook", "/api/telegram/schedule"}
    operations = []
    for path, methods in app.openapi()["paths"].items():
        if path in public:
            continue
        for method in methods:
            url = path.format(**ids)
            assert other.request(method, url, json={}).status_code == 401, (method, path)
            operations.append((method, path, url))
    register(other)
    for method, path, url in operations:
        if method != "get":
            assert other.request(method, url, json={}, headers={"X-CSRF-Token": "bad"}).status_code == 403, path
        if "{" in path:
            assert other.request(method, url, json={}).status_code == 404, (method, path)
    assert other.get("/api/founders").json() == []
    assert other.post("/api/demo/reset").status_code == 404
