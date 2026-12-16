"""Tests for Writing Assistant across all document types, retry, and approval flow."""

import json
import pytest


@pytest.mark.parametrize(
    "doc_type",
    [
        "launch_checklist",
        "outreach_email",
        "social_post_plan",
        "business_brief",
        "customer_interview_script",
    ],
)
def test_writing_assistant_supports_all_document_types(
    client, sample_founder, mock_ai_provider_factory, doc_type
):
    fid = sample_founder["id"]
    payload = {
        "title": f"Draft {doc_type}",
        "document_type": doc_type,
        "draft_content": f"# {doc_type}\n\nStructured first draft content for founder review.",
        "key_points": ["Point 1"],
        "assumptions": ["Assumes 3-SKU initial capsule."],
        "review_notes": ["Confirm dates before external use."],
    }
    client.app.state.ai_provider_override = mock_ai_provider_factory(payload)

    resp = client.post(
        f"/api/founders/{fid}/assistants/writing",
        json={
            "document_type": doc_type,
            "topic": f"Topic for {doc_type}",
            "instructions": "Keep concise.",
        },
    )
    assert resp.status_code == 201
    ex = resp.json()
    assert ex["status"] == "PROPOSED"
    assert ex["assistant_role"] == "writing"
    # Not yet in drafts until approved and executed
    assert client.get(f"/api/founders/{fid}/drafts").json() == []


def test_writing_assistant_corrective_retry_and_failure(
    client, sample_founder, mock_ai_provider_factory
):
    fid = sample_founder["id"]
    valid_payload = {
        "title": "Outreach Draft",
        "document_type": "outreach_email",
        "draft_content": "Hello [SUPPLIER NAME], we are requesting MOQ and unit pricing.",
        "key_points": ["MOQ inquiry"],
        "assumptions": ["Assumes 100-unit initial batch."],
        "review_notes": ["Insert supplier contact name."],
    }
    # First response malformed, second valid
    client.app.state.ai_provider_override = mock_ai_provider_factory(
        ["bad json", json.dumps(valid_payload)]
    )
    resp = client.post(
        f"/api/founders/{fid}/assistants/writing",
        json={
            "document_type": "outreach_email",
            "topic": "Supplier outreach",
            "instructions": "Polite and direct.",
        },
    )
    assert resp.status_code == 201
    assert resp.json()["status"] == "PROPOSED"

    # Empty topic rejected with 422
    assert (
        client.post(
            f"/api/founders/{fid}/assistants/writing",
            json={"document_type": "outreach_email", "topic": ""},
        ).status_code
        == 422
    )
