"""Shared pytest fixtures for NextStep backend tests."""

import json
from pathlib import Path
import sys
import tempfile

from fastapi.testclient import TestClient
import pytest

BACKEND_ROOT = Path(__file__).resolve().parent.parent
if str(BACKEND_ROOT) not in sys.path:
    sys.path.insert(0, str(BACKEND_ROOT))

from app.ai.provider import AIPlannerProvider
from app.config import Settings
from app.main import create_app


class StaticAIProvider(AIPlannerProvider):
    """Deterministic mock AI provider returning configured responses in sequence."""

    def __init__(self, responses: list[str], model_name: str = "qwen2.5:3b"):
        self.provider_name = "mock-ollama"
        self.model_name = model_name
        self._responses = list(responses)
        self.calls: list[tuple[str, str]] = []

    def generate_json(self, system_prompt: str, user_prompt: str) -> str:
        self.calls.append((system_prompt, user_prompt))
        if not self._responses:
            raise RuntimeError("No more mocked AI responses configured.")
        if len(self._responses) == 1:
            return self._responses[0]
        return self._responses.pop(0)


@pytest.fixture()
def test_settings():
    with tempfile.TemporaryDirectory() as tmpdir:
        db_file = str(Path(tmpdir) / "test_nextstep.db")
        yield Settings(
            db_path=db_file,
            ai_provider="ollama",
            ollama_base_url="http://localhost:11434",
            ollama_model="qwen2.5:3b",
            ai_timeout_seconds=10.0,
            cors_origins=["http://localhost:5173"],
            n8n_webhook_url="",
            n8n_timeout_seconds=5.0,
        )


@pytest.fixture()
def app(test_settings):
    return create_app(test_settings)


@pytest.fixture()
def client(app):
    with TestClient(app, base_url="https://testserver") as test_client:
        response = test_client.post("/api/auth/register", headers={"X-NextStep": "1"},
                                    json={"email": "owner@example.org", "password": "test-only-password"})
        assert response.status_code == 201
        test_client.headers["X-CSRF-Token"] = response.json()["csrf"]
        yield test_client


@pytest.fixture()
def sample_founder(client):
    resp = client.post(
        "/api/founders",
        json={
            "business_name": "Atelier Nord",
            "business_description": "Online minimalist clothing studio.",
            "business_stage": "validation",
            "main_goal": "Validate supplier pricing and unit economics.",
            "available_minutes_per_day": 120,
        },
    )
    assert resp.status_code == 201
    return resp.json()


@pytest.fixture()
def second_founder(client):
    resp = client.post(
        "/api/founders",
        json={
            "business_name": "VeloCraft",
            "business_description": "Urban commuter accessories.",
            "business_stage": "mvp",
            "main_goal": "Ship first 50 preorders.",
            "available_minutes_per_day": 90,
        },
    )
    assert resp.status_code == 201
    return resp.json()


@pytest.fixture()
def sample_tasks(client, sample_founder):
    fid = sample_founder["id"]
    payloads = [
        {
            "title": "Research potential suppliers",
            "description": "Shortlist 3 ethical manufacturers.",
            "deadline": "2026-12-20",
            "estimated_minutes": 45,
            "importance": "critical",
            "urgency": "high",
            "dependencies": "",
            "status": "todo",
        },
        {
            "title": "Estimate inventory costs",
            "description": "Build batch unit cost model.",
            "deadline": "2026-12-21",
            "estimated_minutes": 40,
            "importance": "critical",
            "urgency": "high",
            "dependencies": "Depends on supplier quotes.",
            "status": "todo",
        },
        {
            "title": "Plan social media content",
            "description": "Draft 5 teaser posts.",
            "deadline": None,
            "estimated_minutes": 30,
            "importance": "low",
            "urgency": "low",
            "dependencies": "",
            "status": "todo",
        },
    ]
    created = []
    for p in payloads:
        r = client.post(f"/api/founders/{fid}/tasks", json=p)
        assert r.status_code == 201
        created.append(r.json())
    return created


@pytest.fixture()
def sample_goals(client, sample_founder):
    fid = sample_founder["id"]
    r = client.post(
        f"/api/founders/{fid}/goals",
        json={
            "title": "Finalize 3 supplier quotes",
            "description": "Compare MOQ and unit pricing.",
            "target_date": "2026-12-24",
            "progress_percent": 20,
            "status": "active",
        },
    )
    assert r.status_code == 201
    return [r.json()]


@pytest.fixture()
def sample_knowledge_docs(client, sample_founder):
    fid = sample_founder["id"]
    r = client.post(
        f"/api/founders/{fid}/knowledge",
        json={
            "title": "Customer Discovery Summary",
            "doc_type": "customer_discovery",
            "content": "Buyers prefer heavyweight organic cotton tees.",
            "source_url": None,
            "retrieved_at": None,
            "tags": "discovery,fabric",
        },
    )
    assert r.status_code == 201
    return [r.json()]


@pytest.fixture()
def mock_ai_provider_factory():
    def _make(payload_or_raw):
        if isinstance(payload_or_raw, list):
            raw_list = [
                json.dumps(item) if isinstance(item, dict) else str(item)
                for item in payload_or_raw
            ]
        elif isinstance(payload_or_raw, dict):
            raw_list = [json.dumps(payload_or_raw)]
        else:
            raw_list = [str(payload_or_raw)]
        return StaticAIProvider(raw_list)

    return _make
