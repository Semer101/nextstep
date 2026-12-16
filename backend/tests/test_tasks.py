"""Tests for Task Management API, validation, and founder isolation."""

import pytest


def test_task_crud_and_status_updates(client, sample_founder):
    founder_id = sample_founder["id"]

    create_resp = client.post(
        f"/api/founders/{founder_id}/tasks",
        json={
            "title": "Research potential suppliers",
            "description": "Contact 3 manufacturers.",
            "deadline": "2026-12-20",
            "estimated_minutes": 45,
            "importance": "critical",
            "urgency": "high",
            "dependencies": "",
            "status": "todo",
        },
    )
    assert create_resp.status_code == 201
    task = create_resp.json()
    assert task["status"] == "todo"
    assert task["deadline"] == "2026-12-20"

    # Optional deadline omitted
    no_deadline_resp = client.post(
        f"/api/founders/{founder_id}/tasks",
        json={
            "title": "Brainstorm brand voice",
            "estimated_minutes": 20,
        },
    )
    assert no_deadline_resp.status_code == 201
    assert no_deadline_resp.json()["deadline"] is None

    start_resp = client.patch(f"/api/tasks/{task['id']}", json={"status": "in_progress"})
    assert start_resp.status_code == 200
    assert start_resp.json()["status"] == "in_progress"

    done_resp = client.patch(f"/api/tasks/{task['id']}", json={"status": "completed"})
    assert done_resp.status_code == 200
    assert done_resp.json()["status"] == "completed"

    del_resp = client.delete(f"/api/tasks/{task['id']}")
    assert del_resp.status_code == 204
    assert client.delete(f"/api/tasks/{task['id']}").status_code == 404


@pytest.mark.parametrize(
    "bad_payload",
    [
        {"title": "", "estimated_minutes": 30},
        {"title": "Too short", "estimated_minutes": 2},
        {"title": "Too long", "estimated_minutes": 1500},
        {"title": "Bad importance", "estimated_minutes": 30, "importance": "extreme"},
        {"title": "Bad urgency", "estimated_minutes": 30, "urgency": "immediate"},
        {"title": "Bad status", "estimated_minutes": 30, "status": "done"},
    ],
)
def test_task_validation_rejects_invalid_inputs(client, sample_founder, bad_payload):
    resp = client.post(f"/api/founders/{sample_founder['id']}/tasks", json=bad_payload)
    assert resp.status_code == 422


def test_task_nonexistent_founder_and_task_ids(client):
    assert (
        client.post(
            "/api/founders/9999/tasks",
            json={"title": "Orphan", "estimated_minutes": 30},
        ).status_code
        == 404
    )
    assert client.get("/api/founders/9999/tasks").status_code == 404
    assert client.patch("/api/tasks/9999", json={"status": "completed"}).status_code == 404
    assert client.delete("/api/tasks/9999").status_code == 404


def test_task_founder_isolation(client, sample_founder, second_founder, sample_tasks):
    second_tasks = client.get(f"/api/founders/{second_founder['id']}/tasks").json()
    assert second_tasks == []
    first_tasks = client.get(f"/api/founders/{sample_founder['id']}/tasks").json()
    assert len(first_tasks) == len(sample_tasks)
