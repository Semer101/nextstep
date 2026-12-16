"""Tests for Goal Management API, validation, and founder isolation."""

import pytest


def test_goal_crud_and_persistence(client, sample_founder):
    fid = sample_founder["id"]

    create_resp = client.post(
        f"/api/founders/{fid}/goals",
        json={
            "title": "Close 10 preorders",
            "description": "Validate demand before bulk fabric order.",
            "target_date": "2026-12-30",
            "progress_percent": 30,
            "status": "active",
        },
    )
    assert create_resp.status_code == 201
    goal = create_resp.json()
    assert goal["progress_percent"] == 30

    list_resp = client.get(f"/api/founders/{fid}/goals")
    assert list_resp.status_code == 200
    assert len(list_resp.json()) == 1

    patch_resp = client.patch(
        f"/api/goals/{goal['id']}",
        json={"progress_percent": 100, "status": "completed"},
    )
    assert patch_resp.status_code == 200
    assert patch_resp.json()["status"] == "completed"

    del_resp = client.delete(f"/api/goals/{goal['id']}")
    assert del_resp.status_code == 204
    assert client.get(f"/api/founders/{fid}/goals").json() == []


def test_goal_nonexistent_and_invalid_data(client, sample_founder):
    fid = sample_founder["id"]
    assert client.get("/api/founders/9999/goals").status_code == 404
    assert client.patch("/api/goals/9999", json={"progress_percent": 50}).status_code == 404
    assert client.delete("/api/goals/9999").status_code == 404

    for bad_payload in [
        {"title": ""},
        {"title": "Valid", "progress_percent": 101},
        {"title": "Valid", "progress_percent": -5},
        {"title": "Valid", "status": "archived"},
    ]:
        resp = client.post(f"/api/founders/{fid}/goals", json=bad_payload)
        assert resp.status_code == 422


def test_goal_founder_isolation_on_list_and_delete(client, sample_founder, second_founder, sample_goals):
    other_goals = client.get(f"/api/founders/{second_founder['id']}/goals").json()
    assert other_goals == []

    # Deleting sample_founder's goal does not affect second_founder's newly created goal
    g2 = client.post(
        f"/api/founders/{second_founder['id']}/goals",
        json={"title": "Second founder goal"},
    ).json()
    assert client.delete(f"/api/goals/{sample_goals[0]['id']}").status_code == 204
    remaining = client.get(f"/api/founders/{second_founder['id']}/goals").json()
    assert len(remaining) == 1
    assert remaining[0]["id"] == g2["id"]
