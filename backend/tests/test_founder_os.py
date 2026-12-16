"""Tests for Founder OS evolution: goals, knowledge base, 3 assistants, and versioned human approval."""

import json
from app.ai.provider import AIPlannerProvider


class FakeResearchProvider(AIPlannerProvider):
    provider_name = "fake-ollama"
    model_name = "qwen2.5:3b"

    def generate_json(self, system_prompt: str, user_prompt: str) -> str:
        return json.dumps(
            {
                "summary": "Buyers prioritize heavyweight organic cotton and simple exchanges.",
                "founder_provided_facts": [
                    "5 potential buyers aged 24-34 were interviewed."
                ],
                "external_source_facts": [
                    {
                        "fact": "Supplier quote sheet lists 240gsm organic jersey.",
                        "source_url": "https://example.com/supplier-sheet",
                        "retrieved_at": "2026-12-16",
                    }
                ],
                "ai_interpretations": [
                    "Quality and return clarity may matter more than low price."
                ],
                "unverified_assumptions": [
                    "Assumes target buyers will pay a premium for 240gsm fabric."
                ],
                "suggested_next_steps": [
                    "Test price sensitivity with 5 more discovery calls."
                ],
            }
        )


class FakeWritingProvider(AIPlannerProvider):
    provider_name = "fake-ollama"
    model_name = "qwen2.5:3b"

    def generate_json(self, system_prompt: str, user_prompt: str) -> str:
        return json.dumps(
            {
                "title": "Capsule Drop Launch Checklist",
                "document_type": "launch_checklist",
                "draft_content": "# Launch Checklist\n- Confirm supplier MOQ\n- Finalize unit budget",
                "key_points": ["Confirm supplier MOQ before ad spend"],
                "assumptions": ["Assumes 3-SKU capsule launch scope"],
                "review_notes": ["Verify target launch date before sharing"],
            }
        )


def test_goals_and_knowledge_base_crud_and_search(client):
    founder = client.post("/api/demo/seed").json()
    fid = founder["id"]

    # Demo seeded 5 goals and multiple knowledge docs
    goals = client.get(f"/api/founders/{fid}/goals").json()
    assert len(goals) == 5

    new_goal = client.post(
        f"/api/founders/{fid}/goals",
        json={"title": "Secure 2 fabric samples", "progress_percent": 25},
    ).json()
    assert new_goal["progress_percent"] == 25

    updated_goal = client.patch(
        f"/api/goals/{new_goal['id']}",
        json={"progress_percent": 100, "status": "completed"},
    ).json()
    assert updated_goal["status"] == "completed"

    # Knowledge Base search
    docs = client.get(f"/api/founders/{fid}/knowledge", params={"q": "organic"}).json()
    assert len(docs) >= 1
    assert any(d["doc_type"] == "customer_discovery" for d in docs)

    created_doc = client.post(
        f"/api/founders/{fid}/knowledge",
        json={
            "title": "Supplier Note",
            "doc_type": "note",
            "content": "Minimum order quantity is 100 units per color.",
            "tags": "suppliers",
        },
    ).json()
    assert created_doc["title"] == "Supplier Note"


def test_research_and_writing_assistants_require_versioned_approval(client):
    founder = client.post("/api/demo/seed").json()
    fid = founder["id"]

    # 1. Research Assistant -> creates PROPOSED workflow execution
    client.app.state.ai_provider_override = FakeResearchProvider()
    res_exec = client.post(
        f"/api/founders/{fid}/assistants/research",
        json={
            "topic": "Customer fabric preferences",
            "supplied_material": "Interviewed 5 buyers aged 24-34 who want heavyweight cotton.",
            "source_url": "https://example.com/supplier-sheet",
            "retrieved_at": "2026-12-16",
        },
    ).json()
    assert res_exec["status"] == "PROPOSED"
    assert res_exec["proposal_version"] == 1
    assert res_exec["approved_version"] is None

    # Cannot execute before approval
    blocked_exec = client.post(f"/api/workflows/executions/{res_exec['id']}/execute")
    assert blocked_exec.status_code == 400

    # Approve v1
    approved_v1 = client.post(
        f"/api/workflows/executions/{res_exec['id']}/approve",
        json={"notes": "Looks accurate."},
    ).json()
    assert approved_v1["status"] == "APPROVED"
    assert approved_v1["approved_version"] == 1

    # Edit after approval -> increments version to 2 and forces re-approval!
    edited_v2 = client.patch(
        f"/api/workflows/executions/{res_exec['id']}",
        json={"proposed_action": "Save edited research synthesis to Knowledge Base"},
    ).json()
    assert edited_v2["proposal_version"] == 2
    assert edited_v2["status"] == "PROPOSED"
    assert edited_v2["approved_version"] is None

    # Re-approve v2 and execute -> saves to Knowledge Base
    approved_v2 = client.post(
        f"/api/workflows/executions/{res_exec['id']}/approve",
        json={"notes": "Approved edited version."},
    ).json()
    assert approved_v2["approved_version"] == 2

    executed = client.post(f"/api/workflows/executions/{res_exec['id']}/execute").json()
    assert executed["status"] == "EXECUTED"
    assert "Knowledge Base" in executed["execution_result"]

    # 2. Writing Assistant -> approve -> execute -> saves to Drafts
    client.app.state.ai_provider_override = FakeWritingProvider()
    write_exec = client.post(
        f"/api/founders/{fid}/assistants/writing",
        json={
            "document_type": "launch_checklist",
            "topic": "First capsule drop",
            "instructions": "Keep it concise.",
        },
    ).json()
    assert write_exec["status"] == "PROPOSED"

    client.post(f"/api/workflows/executions/{write_exec['id']}/approve", json={})
    write_done = client.post(f"/api/workflows/executions/{write_exec['id']}/execute").json()
    assert write_done["status"] == "EXECUTED"

    drafts = client.get(f"/api/founders/{fid}/drafts").json()
    titles = [d["title"] for d in drafts]
    assert "Capsule Drop Launch Checklist" in titles
