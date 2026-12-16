"""Tests for planning sessions and measured time-saved reporting."""


def test_time_saved_missing_and_aggregated_sessions(client, sample_founder):
    fid = sample_founder["id"]

    # Missing both -> no fabricated savings
    initial = client.get(f"/api/founders/{fid}/time-saved").json()
    assert initial["manual_sessions_count"] == 0
    assert initial["assisted_sessions_count"] == 0
    assert initial["estimated_time_saved_seconds"] is None
    assert "No fabricated savings" in initial["note"]

    # Only manual recorded -> still pending
    client.post(
        f"/api/founders/{fid}/planning-sessions",
        json={"mode": "manual_baseline", "duration_seconds": 1200, "is_measured": True},
    )
    partial = client.get(f"/api/founders/{fid}/time-saved").json()
    assert partial["manual_sessions_count"] == 1
    assert partial["estimated_time_saved_seconds"] is None

    # Record another manual (600s -> avg 900s) and two assisted (200s, 160s -> avg 180s)
    client.post(
        f"/api/founders/{fid}/planning-sessions",
        json={"mode": "manual_baseline", "duration_seconds": 600, "is_measured": True},
    )
    client.post(
        f"/api/founders/{fid}/planning-sessions",
        json={"mode": "nextstep_assisted", "duration_seconds": 200, "is_measured": True},
    )
    client.post(
        f"/api/founders/{fid}/planning-sessions",
        json={"mode": "nextstep_assisted", "duration_seconds": 160, "is_measured": True},
    )

    summary = client.get(f"/api/founders/{fid}/time-saved").json()
    assert summary["manual_sessions_count"] == 2
    assert summary["assisted_sessions_count"] == 2
    assert summary["avg_manual_seconds"] == 900.0
    assert summary["avg_assisted_seconds"] == 180.0
    assert summary["estimated_time_saved_seconds"] == 720.0
    assert summary["estimated_time_saved_percent"] == 80.0


def test_time_saved_rejects_negative_duration_and_missing_founder(client, sample_founder):
    fid = sample_founder["id"]
    assert (
        client.post(
            f"/api/founders/{fid}/planning-sessions",
            json={"mode": "manual_baseline", "duration_seconds": -10},
        ).status_code
        == 422
    )
    assert client.get("/api/founders/9999/time-saved").status_code == 404
