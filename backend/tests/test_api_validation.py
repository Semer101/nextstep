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
