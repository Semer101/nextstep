"""Tests for AI planning validation, retry handling, and provider failure modes."""

import json
import pytest
from app.ai.provider import AIPlannerProvider, AIProviderUnavailableError, OllamaProvider
import httpx


class FakeValidProvider(AIPlannerProvider):
    def __init__(self, task_ids: list[int], fail_first: bool = False):
        self.provider_name = "fake-ollama"
        self.model_name = "qwen2.5:3b"
        self.task_ids = task_ids
        self.fail_first = fail_first
        self.calls = 0

    def generate_json(self, system_prompt: str, user_prompt: str) -> str:
        self.calls += 1
        if self.fail_first and self.calls == 1:
            return "not valid json at all"
        payload = {
            "summary": "Focus on supplier research first so inventory cost estimates are grounded.",
            "assumptions": [
                "Assumes supplier research will yield unit pricing needed for inventory budgeting."
            ],
            "clarifications": [
                "Confirm whether you have a maximum budget for the first inventory batch."
            ],
            "blockers": [
                "Inventory cost estimation depends on supplier MOQ and unit quotes."
            ],
            "items": [
                {
                    "task_id": tid,
                    "suggested_order": idx + 1,
                    "allocated_minutes": 45 if idx == 0 else (40 if idx == 1 else 0),
                    "explanation": "Prioritized by dependency and available 120-minute budget.",
                    "is_deferred": idx >= 2,
                }
                for idx, tid in enumerate(self.task_ids)
            ],
        }
        return json.dumps(payload)


class FakeUnavailableProvider(AIPlannerProvider):
    provider_name = "ollama"
    model_name = "qwen2.5:3b"

    def generate_json(self, system_prompt: str, user_prompt: str) -> str:
        raise AIProviderUnavailableError("Ollama is not running locally.")


def test_ai_plan_generation_always_starts_as_proposed_and_retries(client):
    founder = client.post("/api/demo/seed").json()
    tasks = client.get(f"/api/founders/{founder['id']}/tasks").json()
    task_ids = [t["id"] for t in tasks if t["status"] != "completed"]

    provider = FakeValidProvider(task_ids, fail_first=True)
    client.app.state.ai_provider_override = provider

    resp = client.post(
        f"/api/founders/{founder['id']}/plans/generate",
        json={"context_note": "Prioritize launch readiness."},
    )
    assert resp.status_code == 201
    plan = resp.json()
    assert provider.calls == 2
    assert plan["status"] == "proposed"
    assert plan["reviewed_at"] is None
    assert len(plan["items"]) == len(task_ids)
    assert plan["total_estimated_minutes"] == 85


def test_unavailable_ai_provider_returns_503_and_never_fakes_plan(client):
    founder = client.post("/api/demo/seed").json()
    client.app.state.ai_provider_override = FakeUnavailableProvider()

    plans_url = f"/api/founders/{founder['id']}/plans"
    plans_before = client.get(plans_url).json()
    resp = client.post(f"/api/founders/{founder['id']}/plans/generate", json={})
    assert resp.status_code == 503
    assert "Ollama is not running" in resp.json()["detail"]
    # No new plan may be persisted when the provider is unavailable.
    assert client.get(plans_url).json() == plans_before


@pytest.mark.parametrize(
    "bad_ai_output",
    [
        "{bad json",
        "",
        json.dumps({"summary": "Missing items field"}),
        json.dumps(
            {
                "summary": "Unknown task reference in items.",
                "items": [
                    {
                        "task_id": 99999,
                        "suggested_order": 1,
                        "allocated_minutes": 30,
                        "explanation": "Invalid task id.",
                        "is_deferred": False,
                    }
                ],
            }
        ),
        json.dumps(
            {
                "summary": "Negative duration in items.",
                "items": [
                    {
                        "task_id": 1,
                        "suggested_order": 1,
                        "allocated_minutes": -10,
                        "explanation": "Negative duration should fail.",
                        "is_deferred": False,
                    }
                ],
            }
        ),
    ],
)
def test_invalid_ai_outputs_return_502_and_never_persist(
    client, sample_founder, sample_tasks, mock_ai_provider_factory, bad_ai_output
):
    client.app.state.ai_provider_override = mock_ai_provider_factory(bad_ai_output)
    resp = client.post(f"/api/founders/{sample_founder['id']}/plans/generate", json={})
    assert resp.status_code == 502
    assert client.get(f"/api/founders/{sample_founder['id']}/plans").json() == []


def test_duplicate_task_id_in_ai_output_rejected(
    client, sample_founder, sample_tasks, mock_ai_provider_factory
):
    tid = sample_tasks[0]["id"]
    dup_payload = {
        "summary": "Duplicate task_id should be rejected by semantic validator.",
        "items": [
            {
                "task_id": tid,
                "suggested_order": 1,
                "allocated_minutes": 30,
                "explanation": "First occurrence.",
                "is_deferred": False,
            },
            {
                "task_id": tid,
                "suggested_order": 2,
                "allocated_minutes": 30,
                "explanation": "Duplicate occurrence.",
                "is_deferred": False,
            },
        ],
    }
    client.app.state.ai_provider_override = mock_ai_provider_factory(dup_payload)
    resp = client.post(f"/api/founders/{sample_founder['id']}/plans/generate", json={})
    assert resp.status_code == 502
    assert client.get(f"/api/founders/{sample_founder['id']}/plans").json() == []


def test_generate_plan_with_no_active_tasks_returns_400(client, sample_founder):
    resp = client.post(f"/api/founders/{sample_founder['id']}/plans/generate", json={})
    assert resp.status_code == 400


def test_ollama_provider_handles_connect_error_and_timeout(monkeypatch):
    provider = OllamaProvider("http://localhost:11434", "qwen2.5:3b", timeout_seconds=1.0)

    def raise_connect(*args, **kwargs):
        raise httpx.ConnectError("Connection refused")

    monkeypatch.setattr(httpx.Client, "post", raise_connect)
    with pytest.raises(AIProviderUnavailableError, match="Cannot connect to local Ollama"):
        provider.generate_json("sys", "usr")

    def raise_timeout(*args, **kwargs):
        raise httpx.TimeoutException("Timed out")

    monkeypatch.setattr(httpx.Client, "post", raise_timeout)
    with pytest.raises(AIProviderUnavailableError, match="timed out"):
        provider.generate_json("sys", "usr")
