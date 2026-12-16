"""Tests for Founder Profile API endpoints and validation."""

import pytest


def test_create_retrieve_update_and_list_founders(client):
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
    created = create_resp.json()
    assert created["id"] >= 1
    assert created["business_name"] == "KnitCraft"
    assert created["available_minutes_per_day"] == 150

    get_resp = client.get(f"/api/founders/{created['id']}")
    assert get_resp.status_code == 200
    assert get_resp.json()["main_goal"] == "Launch first 3 SKUs"

    patch_resp = client.patch(
        f"/api/founders/{created['id']}",
        json={"available_minutes_per_day": 120, "business_stage": "early_traction"},
    )
    assert patch_resp.status_code == 200
    assert patch_resp.json()["available_minutes_per_day"] == 120
    assert patch_resp.json()["business_stage"] == "early_traction"

    list_resp = client.get("/api/founders")
    assert list_resp.status_code == 200
    assert len(list_resp.json()) == 1


def test_get_and_update_nonexistent_founder_return_404(client):
    assert client.get("/api/founders/9999").status_code == 404
    assert (
        client.patch("/api/founders/9999", json={"business_name": "Ghost"}).status_code == 404
    )


@pytest.mark.parametrize(
    "invalid_payload",
    [
        {},
        {"business_name": "", "business_description": "Desc", "main_goal": "Goal", "available_minutes_per_day": 60},
        {"business_name": "Acme", "business_description": "Desc", "main_goal": "Goal", "available_minutes_per_day": 5},
        {"business_name": "Acme", "business_description": "Desc", "main_goal": "Goal", "available_minutes_per_day": 2000},
        {"business_name": "Acme", "business_description": "Desc", "business_stage": "unicorn", "main_goal": "Goal", "available_minutes_per_day": 60},
    ],
)
def test_create_founder_rejects_invalid_or_missing_fields(client, invalid_payload):
    resp = client.post("/api/founders", json=invalid_payload)
    assert resp.status_code == 422
