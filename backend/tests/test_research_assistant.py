"""Tests for Research Assistant endpoint, fact separation, and error handling."""

import json
from app.ai.provider import AIProviderUnavailableError


def test_research_assistant_preserves_fact_distinction_and_sources(
    client, sample_founder, sample_knowledge_docs, mock_ai_provider_factory
):
    fid = sample_founder["id"]
    payload = {
        "summary": "Interviews show demand for heavyweight organic cotton tees.",
        "founder_provided_facts": ["5 buyers aged 24-34 interviewed."],
        "external_source_facts": [
            {
                "fact": "240gsm organic jersey listed in supplier catalog.",
                "source_url": "https://example.com/catalog",
                "retrieved_at": "2026-12-16",
            }
        ],
        "ai_interpretations": ["Durability appears more important than lowest price."],
        "unverified_assumptions": ["Buyers will accept a 15% price premium."],
        "suggested_next_steps": ["Run pricing poll with 10 more prospects."],
    }
    client.app.state.ai_provider_override = mock_ai_provider_factory(payload)

    resp = client.post(
        f"/api/founders/{fid}/assistants/research",
        json={
            "topic": "Fabric and buyer preferences",
            "supplied_material": "Interviewed 5 buyers aged 24-34; catalog shows 240gsm jersey.",
            "source_url": "https://example.com/catalog",
            "retrieved_at": "2026-12-16",
            "knowledge_doc_ids": [sample_knowledge_docs[0]["id"]],
        },
    )
    assert resp.status_code == 201
    ex = resp.json()
    assert ex["status"] == "PROPOSED"
    assert ex["assistant_role"] == "research"
    assert ex["ai_output"]["founder_provided_facts"] == ["5 buyers aged 24-34 interviewed."]
    assert ex["ai_output"]["external_source_facts"][0]["source_url"] == "https://example.com/catalog"
    assert ex["assumptions"] == ["Buyers will accept a 15% price premium."]


def test_research_assistant_validation_and_malformed_ai(
    client, sample_founder, mock_ai_provider_factory
):
    fid = sample_founder["id"]
    # Empty / too short material rejected with 422
    assert (
        client.post(
            f"/api/founders/{fid}/assistants/research",
            json={"topic": "T", "supplied_material": "short"},
        ).status_code
        == 422
    )

    # Malformed AI output -> 502
    client.app.state.ai_provider_override = mock_ai_provider_factory("not json")
    resp = client.post(
        f"/api/founders/{fid}/assistants/research",
        json={
            "topic": "Valid topic",
            "supplied_material": "Sufficiently long founder-supplied research material.",
        },
    )
    assert resp.status_code == 502


def test_research_assistant_provider_unavailable_returns_503(client, sample_founder):
    class DownProvider:
        provider_name = "ollama"
        model_name = "qwen2.5:3b"

        def generate_json(self, s, u):
            raise AIProviderUnavailableError("Ollama offline")

    client.app.state.ai_provider_override = DownProvider()
    resp = client.post(
        f"/api/founders/{sample_founder['id']}/assistants/research",
        json={
            "topic": "Valid topic",
            "supplied_material": "Sufficiently long founder-supplied research material.",
        },
    )
    assert resp.status_code == 503
