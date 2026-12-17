"""Tests for API input validation, unsupported methods, and safe error responses."""


def test_invalid_json_and_unsupported_methods(client):
    bad_json = client.post(
        "/api/founders",
        content="{not-json",
        headers={"Content-Type": "application/json"},
    )
    assert bad_json.status_code == 422

    method_not_allowed = client.delete("/api/health")
    assert method_not_allowed.status_code == 405


def test_error_responses_do_not_leak_secrets_or_db_paths(client):
    resp = client.get("/api/founders/999999")
    assert resp.status_code == 404
    body_text = resp.text.lower()
    assert "sqlite" not in body_text
    assert "traceback" not in body_text
    assert "test_nextstep.db" not in body_text


def test_provider_failures_are_redacted(client, sample_founder, monkeypatch):
    from dataclasses import replace
    import httpx

    base = f"/api/founders/{sample_founder['id']}/assistants/research"
    body = {"topic": "Pilot", "supplied_material": "Testing a pilot project."}
    settings = client.app.state.settings
    for provider in ("openai_compatible", "ollama"):
        client.app.state.settings = replace(settings, ai_provider=provider, openai_model="example")
        for status in (200, 500):
            monkeypatch.setattr(httpx.HTTPTransport, "handle_request",
                                lambda self, req: httpx.Response(status, text="private provider diagnostic"))
            response = client.post(base, json=body)
            assert response.status_code == (502 if status == 200 else 503)
            assert "private provider diagnostic" not in response.text
    client.app.state.settings = replace(settings, ai_provider="openai_compatible", openai_model="")
    assert client.post(base, json=body).status_code == 503
    assert client.post(base.replace("assistants/research", "plans/generate"), json={}).status_code == 503
