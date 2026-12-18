"""Adaptive planning must preserve founder facts and remain behind approval."""

from app.ai.provider import AIPlannerProvider, AIProviderUnavailableError


def _plan_payload(task_ids, *, minutes=None, order=None):
    order = order or task_ids
    minutes = minutes or {}
    return {
        "summary": "Rebalance work using the founder's latest recorded progress.",
        "assumptions": ["The founder can work in the available time window."],
        "clarifications": [],
        "blockers": [],
        "items": [
            {
                "task_id": task_id,
                "suggested_order": index + 1,
                "allocated_minutes": minutes.get(task_id, 25),
                "explanation": "Prioritized against the current progress and time budget.",
                "is_deferred": False,
            }
            for index, task_id in enumerate(order)
        ],
    }


def _generate_initial(client, founder_id, tasks, mock_ai_provider_factory):
    client.app.state.ai_provider_override = mock_ai_provider_factory(
        _plan_payload([task["id"] for task in tasks])
    )
    response = client.post(f"/api/founders/{founder_id}/plans/generate", json={})
    assert response.status_code == 201
    return response.json()


def test_replan_records_real_progress_and_waits_for_explicit_approval(
    client, sample_founder, sample_tasks, sample_goals, mock_ai_provider_factory
):
    founder_id = sample_founder["id"]
    tasks = sample_tasks
    original = _generate_initial(client, founder_id, tasks, mock_ai_provider_factory)
    approved = client.post(f"/api/plans/{original['id']}/approve").json()
    assert approved["status"] == "approved"

    completed_id, blocked_id, deadline_id = [task["id"] for task in tasks]
    assert client.patch(f"/api/tasks/{completed_id}", json={"status": "completed"}).status_code == 200
    assert client.patch(
        f"/api/tasks/{blocked_id}", json={"status": "blocked", "is_delayed": True}
    ).status_code == 200
    assert client.patch(
        f"/api/tasks/{deadline_id}", json={"deadline": "2026-12-18", "status": "in_progress"}
    ).status_code == 200

    provider = mock_ai_provider_factory(_plan_payload([blocked_id, deadline_id]))
    client.app.state.ai_provider_override = provider
    response = client.post(
        f"/api/founders/{founder_id}/plans/replan",
        json={"available_minutes_override": 30},
    )
    assert response.status_code == 201, response.text
    revision = response.json()

    assert revision["status"] == "proposed"
    assert revision["revision_number"] == 2
    assert revision["revision_of_plan_id"] == original["id"]
    assert revision["available_minutes_snapshot"] == 30
    assert revision["total_estimated_minutes"] <= 30
    assert {item["task_id"] for item in revision["items"]} == {t["id"] for t in tasks}
    completed_item = next(item for item in revision["items"] if item["task_id"] == completed_id)
    assert completed_item["task_status"] == "completed"
    assert completed_item["allocated_minutes"] == 0
    blocked_item = next(item for item in revision["items"] if item["task_id"] == blocked_id)
    assert blocked_item["is_deferred"] is True
    assert blocked_item["allocated_minutes"] == 0
    assert any("completed" in change.lower() for change in revision["change_summary"])
    assert any("delayed" in change.lower() for change in revision["change_summary"])
    assert any("Deadline changed" in change for change in revision["change_summary"])
    assert any("was started" in change for change in revision["change_summary"])
    assert any("Available working time changed" in change for change in revision["change_summary"])
    assert "goals" in provider.calls[0][1]
    assert "previously_approved_plan" in provider.calls[0][1]

    # Proposal does not silently supersede or activate the approved plan.
    assert client.get(f"/api/plans/{original['id']}").json()["status"] == "approved"
    assert client.post(f"/api/plans/{revision['id']}/approve").json()["status"] == "approved"
    assert client.get(f"/api/plans/{original['id']}").json()["status"] == "superseded"


def test_dependencies_are_ordered_and_time_cap_defers_dependent_work(
    client, sample_founder, sample_tasks, mock_ai_provider_factory
):
    founder_id = sample_founder["id"]
    task_a, task_b = sample_tasks[:2]
    client.patch(f"/api/tasks/{task_b['id']}", json={"dependencies": f"Task #{task_a['id']}"})
    initial = _generate_initial(client, founder_id, sample_tasks, mock_ai_provider_factory)
    client.post(f"/api/plans/{initial['id']}/approve")

    active_ids = [task["id"] for task in sample_tasks]
    client.app.state.ai_provider_override = mock_ai_provider_factory(
        _plan_payload(active_ids, minutes={task_a["id"]: 25, task_b["id"]: 25}, order=list(reversed(active_ids)))
    )
    response = client.post(
        f"/api/founders/{founder_id}/plans/replan", json={"available_minutes_override": 55}
    )
    assert response.status_code == 201, response.text
    items = response.json()["items"]
    ordered = [item["task_id"] for item in items]
    assert ordered.index(task_a["id"]) < ordered.index(task_b["id"])
    by_id = {item["task_id"]: item for item in items}
    assert by_id[task_a["id"]]["allocated_minutes"] == 25
    assert by_id[task_b["id"]]["is_deferred"] is True
    assert response.json()["total_estimated_minutes"] <= 55


def test_adaptive_edit_must_preserve_completed_tasks_and_approval_rejects_stale_progress(
    client, sample_founder, sample_tasks, mock_ai_provider_factory
):
    founder_id = sample_founder["id"]
    original = _generate_initial(client, founder_id, sample_tasks, mock_ai_provider_factory)
    client.post(f"/api/plans/{original['id']}/approve")
    complete_id = sample_tasks[0]["id"]
    client.patch(f"/api/tasks/{complete_id}", json={"status": "completed"})
    active = [task["id"] for task in sample_tasks[1:]]
    client.app.state.ai_provider_override = mock_ai_provider_factory(_plan_payload(active))
    revision = client.post(f"/api/founders/{founder_id}/plans/replan", json={}).json()

    without_completed = [item for item in revision["items"] if item["task_id"] != complete_id]
    payload = [{
        "task_id": item["task_id"], "suggested_order": idx + 1,
        "allocated_minutes": item["allocated_minutes"], "explanation": item["explanation"],
        "is_deferred": item["is_deferred"],
    } for idx, item in enumerate(without_completed)]
    edit = client.put(f"/api/plans/{revision['id']}/items", json={"items": payload})
    assert edit.status_code == 400
    assert "Completed tasks must remain" in edit.json()["detail"]

    # A task change after proposal creation makes the snapshot stale and blocks activation.
    client.patch(f"/api/tasks/{sample_tasks[1]['id']}", json={"status": "in_progress"})
    approval = client.post(f"/api/plans/{revision['id']}/approve")
    assert approval.status_code == 400
    assert "progress changed" in approval.json()["detail"]
    assert client.get(f"/api/plans/{original['id']}").json()["status"] == "approved"


def test_replan_requires_approved_base_and_no_pending_proposal(
    client, sample_founder, sample_tasks, mock_ai_provider_factory
):
    founder_id = sample_founder["id"]
    no_base = client.post(f"/api/founders/{founder_id}/plans/replan", json={})
    assert no_base.status_code == 409

    initial = _generate_initial(client, founder_id, sample_tasks, mock_ai_provider_factory)
    client.post(f"/api/plans/{initial['id']}/approve")
    pending = _generate_initial(client, founder_id, sample_tasks, mock_ai_provider_factory)
    response = client.post(f"/api/founders/{founder_id}/plans/replan", json={})
    assert pending["status"] == "proposed"
    assert response.status_code == 409


def test_replan_handles_malformed_output_and_unavailable_provider(
    client, sample_founder, sample_tasks, mock_ai_provider_factory
):
    founder_id = sample_founder["id"]
    initial = _generate_initial(client, founder_id, sample_tasks, mock_ai_provider_factory)
    client.post(f"/api/plans/{initial['id']}/approve")

    client.app.state.ai_provider_override = mock_ai_provider_factory("not json")
    malformed = client.post(f"/api/founders/{founder_id}/plans/replan", json={})
    assert malformed.status_code == 502
    assert "Invalid AI response" in malformed.json()["detail"]

    class UnavailableProvider(AIPlannerProvider):
        provider_name = "unavailable"
        model_name = "offline"

        def generate_json(self, system_prompt, user_prompt):
            raise AIProviderUnavailableError("Provider is offline")

    client.app.state.ai_provider_override = UnavailableProvider()
    unavailable = client.post(f"/api/founders/{founder_id}/plans/replan", json={})
    assert unavailable.status_code == 503
    assert "offline" in unavailable.json()["detail"]



def test_revision_bounds_and_stale_base(client, sample_founder, sample_tasks, mock_ai_provider_factory):
    from app.database import db_session

    fid = sample_founder["id"]
    ids = [t["id"] for t in sample_tasks]
    client.patch(f"/api/tasks/{ids[1]}", json={"dependencies": f"Task #{ids[0]}"})
    original = _generate_initial(client, fid, sample_tasks, mock_ai_provider_factory)
    client.post(f"/api/plans/{original['id']}/approve")
    revision = client.post(f"/api/founders/{fid}/plans/replan", json={"available_minutes_override": 80}).json()
    path = f"/api/plans/{revision['id']}"
    for payload in [_plan_payload(ids[::-1]), _plan_payload(ids, minutes={ids[0]: 60})]:
        assert client.put(path + "/items", json={"items": payload["items"]}).status_code == 400
    assert client.put(path + "/items", json={"items": _plan_payload(ids)["items"]}).status_code == 200
    with db_session(client.app.state.settings.db_path) as db:
        db.execute("UPDATE plans SET status='superseded' WHERE id=?", (original["id"],))
    assert client.post(path + "/approve").status_code == 400


def test_competing_approvals(client, sample_founder, sample_tasks, mock_ai_provider_factory):
    from concurrent.futures import ThreadPoolExecutor
    from threading import Barrier

    fid = sample_founder["id"]
    plans = [_generate_initial(client, fid, sample_tasks, mock_ai_provider_factory) for _ in range(2)]
    ready = Barrier(2)

    def approve(plan):
        ready.wait(timeout=5)
        return client.post(f"/api/plans/{plan['id']}/approve").status_code

    with ThreadPoolExecutor(2) as pool:
        assert sorted(pool.map(approve, plans)) == [200, 400]
    history = client.get(f"/api/founders/{fid}/plans").json()
    assert sum(p["status"] == "approved" for p in history) == 1


def test_legacy_database_upgrade_twice(tmp_path):
    from app.database import SCHEMA_SQL, db_session, init_db

    path = str(tmp_path / "legacy.sqlite")
    columns = ("is_delayed ", "revision_number ", "revision_of_plan_id ", "progress_snapshot_json ", "change_summary_json ")
    with db_session(path) as db:
        db.executescript(chr(10).join(line for line in SCHEMA_SQL.splitlines() if not line.strip().startswith(columns)))
        db.execute("INSERT INTO accounts(email, password_hash) VALUES ('legacy@example.org','disabled')")
        db.execute("INSERT INTO founders VALUES (1,'Test','Test','idea','Goal',90,'2026-01-01')")
        db.execute("INSERT INTO ownership VALUES (1,1,0)")
        db.execute("""INSERT INTO tasks(founder_id,title,estimated_minutes,importance,urgency,created_at,updated_at)
                      VALUES(1,'Test',25,'high','high','2026-01-01','2026-01-01')""")
        db.execute("""INSERT INTO plans(founder_id,created_at,status,available_minutes_snapshot)
                      VALUES (1,'2026-01-01','approved',90)""")
    init_db(path)
    init_db(path)
    with db_session(path) as db:
        assert db.execute("SELECT email FROM accounts").fetchone()[0] == "legacy@example.org"
        names = {row["name"] for table in ("plans", "tasks") for row in db.execute(f"PRAGMA table_info({table})")}
        assert all(c.strip() in names for c in columns)
        assert db.execute("SELECT is_delayed FROM tasks").fetchone()[0] == 0
        assert tuple(db.execute("SELECT status, revision_number FROM plans").fetchone()) == ("approved", 1)
        assert db.execute("SELECT account_id FROM ownership WHERE founder_id=1").fetchone()[0] == 1
        assert not db.execute("PRAGMA foreign_key_check").fetchall()
