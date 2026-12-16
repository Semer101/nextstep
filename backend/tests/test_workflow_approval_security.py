"""Security tests for versioned human approval enforcement and bypass prevention."""

from app.database import db_session
from app import repository


def _create_proposed_writing(client, founder_id, mock_ai_provider_factory):
    client.app.state.ai_provider_override = mock_ai_provider_factory(
        {
            "title": "Security Test Draft",
            "document_type": "launch_checklist",
            "draft_content": "# Checklist\n- Step 1\n- Step 2",
            "key_points": ["Step 1"],
            "assumptions": ["Assumption 1"],
            "review_notes": ["Verify before sending"],
        }
    )
    resp = client.post(
        f"/api/founders/{founder_id}/assistants/writing",
        json={
            "document_type": "launch_checklist",
            "topic": "Security Test",
            "instructions": "Concise.",
        },
    )
    assert resp.status_code == 201
    return resp.json()


def test_cannot_execute_proposed_or_rejected_workflow(
    client, sample_founder, mock_ai_provider_factory, monkeypatch
):
    fid = sample_founder["id"]
    called = {"count": 0}
    monkeypatch.setattr(
        "app.workflows.service.LocalWorkflowExecutor.dispatch",
        lambda self, ex: (called.__setitem__("count", called["count"] + 1) or ("ok", None)),
    )

    ex = _create_proposed_writing(client, fid, mock_ai_provider_factory)
    # 1. Execute PROPOSED without approval -> 400, executor never called
    assert client.post(f"/api/workflows/executions/{ex['id']}/execute").status_code == 400
    assert called["count"] == 0

    # 2. Reject and attempt execute -> 400, executor never called
    rej = client.post(
        f"/api/workflows/executions/{ex['id']}/reject", json={"notes": "Do not run"}
    )
    assert rej.status_code == 200
    assert rej.json()["status"] == "REJECTED"
    assert client.post(f"/api/workflows/executions/{ex['id']}/execute").status_code == 400
    assert called["count"] == 0


def test_editing_after_approval_invalidates_approval_and_blocks_execution(
    client, sample_founder, mock_ai_provider_factory
):
    fid = sample_founder["id"]
    ex = _create_proposed_writing(client, fid, mock_ai_provider_factory)

    # Approve v1
    app1 = client.post(f"/api/workflows/executions/{ex['id']}/approve", json={}).json()
    assert app1["status"] == "APPROVED"
    assert app1["approved_version"] == 1

    # Edit proposal -> bumps to v2, resets to PROPOSED, clears approved_version
    edited = client.patch(
        f"/api/workflows/executions/{ex['id']}",
        json={"proposed_action": "Tampered action after approval"},
    ).json()
    assert edited["proposal_version"] == 2
    assert edited["status"] == "PROPOSED"
    assert edited["approved_version"] is None

    # Execution is blocked until v2 is explicitly approved
    assert client.post(f"/api/workflows/executions/{ex['id']}/execute").status_code == 400


def test_mismatched_approved_version_in_db_blocks_execution(
    client, test_settings, sample_founder, mock_ai_provider_factory
):
    fid = sample_founder["id"]
    ex = _create_proposed_writing(client, fid, mock_ai_provider_factory)
    client.post(f"/api/workflows/executions/{ex['id']}/approve", json={})

    # Simulate direct proposal_version bump in DB without re-approval
    with db_session(test_settings.db_path) as conn:
        conn.execute(
            "UPDATE workflow_executions SET proposal_version = 99 WHERE id = ?",
            (ex["id"],),
        )

    blocked = client.post(f"/api/workflows/executions/{ex['id']}/execute")
    assert blocked.status_code == 400
    assert "re-approved" in blocked.json()["detail"].lower()


def test_repeated_execution_and_replay_approval_blocked(
    client, sample_founder, mock_ai_provider_factory
):
    fid = sample_founder["id"]
    ex = _create_proposed_writing(client, fid, mock_ai_provider_factory)

    assert client.post(f"/api/workflows/executions/{ex['id']}/approve", json={}).status_code == 200
    # Replay approval on already APPROVED -> 400
    assert client.post(f"/api/workflows/executions/{ex['id']}/approve", json={}).status_code == 400

    # Execute once -> 200
    assert client.post(f"/api/workflows/executions/{ex['id']}/execute").status_code == 200
    # Replay execute -> 400 (prevents duplicate draft creation)
    assert client.post(f"/api/workflows/executions/{ex['id']}/execute").status_code == 400
    assert len(client.get(f"/api/founders/{fid}/drafts").json()) == 1
