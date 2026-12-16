"""Tests for SQLite schema initialization, foreign keys, and transaction rollback."""

import pytest

from app.database import db_session, get_connection, init_db
from app.models import FounderCreate, TaskCreate
from app import repository


def test_database_schema_foreign_keys_and_rollback(test_settings):
    init_db(test_settings.db_path)

    with db_session(test_settings.db_path) as conn:
        tables = {
            r["name"]
            for r in conn.execute(
                "SELECT name FROM sqlite_master WHERE type='table'"
            ).fetchall()
        }
        assert {
            "founders",
            "tasks",
            "plans",
            "plan_items",
            "planning_sessions",
            "goals",
            "knowledge_documents",
            "workflow_definitions",
            "workflow_executions",
            "assistant_drafts",
        }.issubset(tables)

        founder = repository.create_founder(
            conn,
            FounderCreate(
                business_name="RollbackTest",
                business_description="Testing DB transactions.",
                business_stage="mvp",
                main_goal="Verify rollback",
                available_minutes_per_day=90,
            ),
        )
        repository.create_task(
            conn,
            founder.id,
            TaskCreate(title="Committed task", estimated_minutes=30),
        )

    # Verify transaction rollback on exception
    with pytest.raises(RuntimeError):
        with db_session(test_settings.db_path) as conn:
            repository.create_task(
                conn,
                founder.id,
                TaskCreate(title="Rolled back task", estimated_minutes=30),
            )
            raise RuntimeError("Force rollback")

    conn = get_connection(test_settings.db_path)
    try:
        tasks = repository.list_tasks(conn, founder.id)
        assert len(tasks) == 1
        assert tasks[0].title == "Committed task"

        # Cascade delete removes founder's tasks
        conn.execute("DELETE FROM founders WHERE id = ?", (founder.id,))
        conn.commit()
        assert repository.list_tasks(conn, founder.id) == []
    finally:
        conn.close()
