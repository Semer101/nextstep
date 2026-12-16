"""Tests for Plan Lifecycle and Backend-Enforced Human Approval Rules."""


def _generate_plan_for(client, founder_id, task_ids, mock_ai_provider_factory):
    payload = {
        "summary": "Prioritize supplier research before inventory budgeting.",
        "assumptions": ["Supplier quotes will inform unit costs."],
        "clarifications": ["Confirm target batch size."],
        "blockers": ["Inventory budget depends on supplier MOQ."],
        "items": [
            {
                "task_id": tid,
                "suggested_order": idx + 1,
                "allocated_minutes": 45 if idx == 0 else (40 if idx == 1 else 0),
                "explanation": "Ordered by dependency and 120-minute budget.",
                "is_deferred": idx >= 2,
            }
            for idx, tid in enumerate(task_ids)
        ],
    }
    client.app.state.ai_provider_override = mock_ai_provider_factory(payload)
    resp = client.post(f"/api/founders/{founder_id}/plans/generate", json={})
    assert resp.status_code == 201
    return resp.json()


def test_plan_proposed_edit_approve_and_supersede_lifecycle(
    client, sample_founder, sample_tasks, mock_ai_provider_factory
):
    fid = sample_founder["id"]
    task_ids = [t["id"] for t in sample_tasks]

    plan1 = _generate_plan_for(client, fid, task_ids, mock_ai_provider_factory)
    assert plan1["status"] == "proposed"
    assert plan1["reviewed_at"] is None

    # Edit proposed plan -> still proposed
    edited = client.put(
        f"/api/plans/{plan1['id']}/items",
        json={
            "items": [
                {
                    "task_id": task_ids[0],
                    "suggested_order": 1,
                    "allocated_minutes": 60,
                    "explanation": "Founder increased supplier outreach block.",
                    "is_deferred": False,
                }
            ]
        },
    )
    assert edited.status_code == 200
    assert edited.json()["status"] == "proposed"
    assert edited.json()["total_estimated_minutes"] == 60

    # Approve plan1
    approved1 = client.post(f"/api/plans/{plan1['id']}/approve")
    assert approved1.status_code == 200
    assert approved1.json()["status"] == "approved"
    assert approved1.json()["reviewed_at"] is not None

    # Approved plan cannot be edited, rejected, or re-approved
    assert (
        client.put(
            f"/api/plans/{plan1['id']}/items",
            json={
                "items": [
                    {
                        "task_id": task_ids[0],
                        "suggested_order": 1,
                        "allocated_minutes": 30,
                        "explanation": "Must fail.",
                        "is_deferred": False,
                    }
                ]
            },
        ).status_code
        == 400
    )
    assert client.post(f"/api/plans/{plan1['id']}/reject", json={}).status_code == 400
    assert client.post(f"/api/plans/{plan1['id']}/approve").status_code == 400

    # Generate plan2 -> approve -> plan1 becomes superseded
    plan2 = _generate_plan_for(client, fid, task_ids, mock_ai_provider_factory)
    assert plan2["status"] == "proposed"
    approved2 = client.post(f"/api/plans/{plan2['id']}/approve")
    assert approved2.status_code == 200
    assert approved2.json()["status"] == "approved"

    plan1_after = client.get(f"/api/plans/{plan1['id']}").json()
    assert plan1_after["status"] == "superseded"
    # Superseded plan cannot be approved or edited
    assert client.post(f"/api/plans/{plan1['id']}/approve").status_code == 400


def test_rejected_plan_cannot_be_approved_or_edited(
    client, sample_founder, sample_tasks, mock_ai_provider_factory
):
    fid = sample_founder["id"]
    task_ids = [t["id"] for t in sample_tasks]
    plan = _generate_plan_for(client, fid, task_ids, mock_ai_provider_factory)

    rejected = client.post(
        f"/api/plans/{plan['id']}/reject", json={"reason": "Not realistic today."}
    )
    assert rejected.status_code == 200
    assert rejected.json()["status"] == "rejected"
    assert rejected.json()["rejection_reason"] == "Not realistic today."

    assert client.post(f"/api/plans/{plan['id']}/approve").status_code == 400
    assert (
        client.put(
            f"/api/plans/{plan['id']}/items",
            json={
                "items": [
                    {
                        "task_id": task_ids[0],
                        "suggested_order": 1,
                        "allocated_minutes": 30,
                        "explanation": "Should fail.",
                        "is_deferred": False,
                    }
                ]
            },
        ).status_code
        == 400
    )


def test_nonexistent_plan_and_cross_founder_task_injection(
    client, sample_founder, second_founder, sample_tasks, mock_ai_provider_factory
):
    assert client.get("/api/plans/9999").status_code == 404
    assert client.post("/api/plans/9999/approve").status_code == 404
    assert client.post("/api/plans/9999/reject", json={}).status_code == 404

    # Create a task for second_founder and a plan for sample_founder
    other_task = client.post(
        f"/api/founders/{second_founder['id']}/tasks",
        json={"title": "Other founder task", "estimated_minutes": 30},
    ).json()
    plan = _generate_plan_for(
        client, sample_founder["id"], [t["id"] for t in sample_tasks], mock_ai_provider_factory
    )

    # Attempt to inject second_founder's task into sample_founder's plan
    bad_edit = client.put(
        f"/api/plans/{plan['id']}/items",
        json={
            "items": [
                {
                    "task_id": other_task["id"],
                    "suggested_order": 1,
                    "allocated_minutes": 30,
                    "explanation": "Cross-founder injection.",
                    "is_deferred": False,
                }
            ]
        },
    )
    assert bad_edit.status_code == 400
