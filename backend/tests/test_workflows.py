"""Tests for workflow definitions, local executor, and mocked n8n webhook provider."""

from pathlib import Path
import tempfile
from fastapi.testclient import TestClient
import httpx
import pytest

from app.config import Settings
from app.database import db_session
from app.main import create_app
from app import repository


def test_workflow_definitions_seeded_and_listable(client):
    resp = client.get("/api/workflows/definitions")
    assert resp.status_code == 200
    keys = {d["key"] for d in resp.json()}
    assert {
        "planning_proposal",
        "research_synthesis",
        "writing_draft",
        "external_webhook_action",
    }.issubset(keys)


def test_n8n_webhook_dispatch_success_and_failure_modes(monkeypatch):
    with tempfile.TemporaryDirectory() as tmpdir:
        settings = Settings(
            db_path=str(Path(tmpdir) / "n8n_test.db"),
            ai_provider="ollama",
            ollama_base_url="http://localhost:11434",
            ollama_model="qwen2.5:3b",
            ai_timeout_seconds=10.0,
            cors_origins=["http://localhost:5173"],
            n8n_webhook_url="https://n8n.local.test/webhook/nextstep",
            n8n_timeout_seconds=5.0,
        )
        app = create_app(settings)
        with TestClient(app, base_url="https://testserver") as client:
            session = client.post("/api/auth/register", headers={"X-NextStep": "1"},
                                  json={"email": "owner@example.org", "password": "test-only-password"})
            client.headers["X-CSRF-Token"] = session.json()["csrf"]
            founder = client.post(
                "/api/founders",
                json={
                    "business_name": "N8nTest",
                    "business_description": "Test",
                    "business_stage": "mvp",
                    "main_goal": "Test webhook",
                    "available_minutes_per_day": 60,
                },
            ).json()

            with db_session(settings.db_path) as conn:
                ex = repository.create_workflow_execution(
                    conn,
                    founder["id"],
                    "external_webhook_action",
                    "automation",
                    {"event": "launch_ready"},
                    "Notify n8n webhook",
                    {"ok": True},
                    [],
                    "Triggers external n8n workflow",
                )
            assert client.post(
                f"/api/workflows/executions/{ex.id}/approve", json={}
            ).status_code == 200

            # 1. Timeout -> marks FAILED and returns 502
            orig_post = httpx.Client.post

            def selective_timeout(self, url, *args, **kwargs):
                if "n8n.local.test" in str(url):
                    raise httpx.TimeoutException("n8n timed out")
                return orig_post(self, url, *args, **kwargs)

            monkeypatch.setattr(httpx.Client, "post", selective_timeout)
            fail_resp = client.post(f"/api/workflows/executions/{ex.id}/execute")
            assert fail_resp.status_code == 502
            history = client.get(f"/api/founders/{founder['id']}/workflows/executions").json()
            assert history[0]["status"] == "FAILED"

            # 2. Create another approved execution and mock HTTP 200 from n8n
            with db_session(settings.db_path) as conn:
                ex2 = repository.create_workflow_execution(
                    conn,
                    founder["id"],
                    "external_webhook_action",
                    "automation",
                    {"event": "launch_ready"},
                    "Notify n8n webhook v2",
                    {"ok": True},
                    [],
                    "Triggers external n8n workflow",
                )
            client.post(f"/api/workflows/executions/{ex2.id}/approve", json={})

            class FakeResponse:
                status_code = 200
                text = '{"executionId": "n8n-exec-42"}'

                def json(self):
                    return {"executionId": "n8n-exec-42"}

            def selective_ok(self, url, *args, **kwargs):
                if "n8n.local.test" in str(url):
                    return FakeResponse()
                return orig_post(self, url, *args, **kwargs)

            monkeypatch.setattr(httpx.Client, "post", selective_ok)
            ok_resp = client.post(f"/api/workflows/executions/{ex2.id}/execute")
            assert ok_resp.status_code == 200
            body = ok_resp.json()
            assert body["status"] == "EXECUTED"
            assert body["external_execution_id"] == "n8n-exec-42"

            # 3. Repeated execution is blocked (already EXECUTED)
            repeat_resp = client.post(f"/api/workflows/executions/{ex2.id}/execute")
            assert repeat_resp.status_code == 400
