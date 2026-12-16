"""Tests for idempotent demo seeding and scoped demo reset."""

from fastapi.testclient import TestClient


def _seed(client: TestClient):
    resp = client.post("/api/demo/seed")
    assert resp.status_code == 201
    return resp.json()


def test_demo_seed_is_idempotent(client):
    first = _seed(client)
    second = _seed(client)
    assert first["id"] == second["id"]
    assert client.get("/api/founders").json() == [first] or len(
        [f for f in client.get("/api/founders").json() if "Atelier Nord" in f["business_name"]]
    ) == 1


def test_demo_seed_populates_full_workspace(client):
    founder = _seed(client)
    fid = founder["id"]
    assert len(client.get(f"/api/founders/{fid}/goals").json()) == 5
    assert len(client.get(f"/api/founders/{fid}/tasks").json()) == 12
    assert len(client.get(f"/api/founders/{fid}/knowledge").json()) >= 5
    assert len(client.get(f"/api/founders/{fid}/plans").json()) == 3
    assert len(client.get(f"/api/founders/{fid}/drafts").json()) == 1

    statuses = {p["status"] for p in client.get(f"/api/founders/{fid}/plans").json()}
    assert {"proposed", "approved", "superseded"} <= statuses

    execs = client.get(f"/api/founders/{fid}/workflows/executions").json()
    assert any(e["status"] == "PROPOSED" for e in execs)
    # Executed workflows must have gone through approval first.
    for ex in execs:
        if ex["status"] == "EXECUTED":
            assert ex["approved_version"] == ex["proposal_version"]
            assert ex["human_decision"] == "approved"

    summary = client.get(f"/api/founders/{fid}/time-saved").json()
    assert summary["manual_sessions_count"] >= 1
    assert summary["assisted_sessions_count"] >= 1
    assert summary["estimated_time_saved_seconds"] is not None


def test_demo_seed_does_not_duplicate_on_repeat(client):
    _seed(client)
    _seed(client)
    founders = client.get("/api/founders").json()
    demo = [f for f in founders if f["business_name"] == "Atelier Nord (Demo)"]
    assert len(demo) == 1


def test_demo_reset_only_removes_demo_workspace(client, sample_founder):
    founder = _seed(client)
    resp = client.post("/api/demo/reset")
    assert resp.status_code == 200
    founders = client.get("/api/founders").json()
    assert all(f["id"] != founder["id"] for f in founders)
    # Real founder data is untouched.
    assert any(f["id"] == sample_founder["id"] for f in founders)
    # Resetting again returns 404.
    assert client.post("/api/demo/reset").status_code == 404
