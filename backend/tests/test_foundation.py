"""Tests for foundation: health check, founder CRUD, and demo seeding."""


def test_health_endpoint(client):
    resp = client.get("/api/health")
    assert resp.status_code == 200
    body = resp.json()
    assert body["status"] == "ok"
    assert body["ai_provider"] == "ollama"


def test_founder_lifecycle(client):
    create_resp = client.post(
        "/api/founders",
        json={
            "business_name": "KnitCraft",
            "business_description": "Sustainable knitwear brand.",
            "business_stage": "mvp",
            "main_goal": "Launch first 3 SKUs",
            "available_minutes_per_day": 150,
        },
    )
    assert create_resp.status_code == 201
    founder = create_resp.json()
    assert founder["business_name"] == "KnitCraft"
    assert founder["available_minutes_per_day"] == 150

    list_resp = client.get("/api/founders")
    assert list_resp.status_code == 200
    assert len(list_resp.json()) == 1

    patch_resp = client.patch(
        f"/api/founders/{founder['id']}",
        json={"available_minutes_per_day": 120},
    )
    assert patch_resp.status_code == 200
    assert patch_resp.json()["available_minutes_per_day"] == 120


def test_demo_seed_creates_clothing_founder_and_tasks(client):
    seed_resp = client.post("/api/demo/seed")
    assert seed_resp.status_code == 201
    founder = seed_resp.json()
    assert founder["available_minutes_per_day"] == 120

    tasks_resp = client.get(f"/api/founders/{founder['id']}/tasks")
    assert tasks_resp.status_code == 200
    tasks = tasks_resp.json()
    assert len(tasks) == 12
    statuses = {t["status"] for t in tasks}
    assert {"completed", "in_progress", "todo", "blocked"} <= statuses
