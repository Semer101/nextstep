"""SQLite repository layer with server-side business rule enforcement."""

from datetime import datetime, timezone
import json
import sqlite3
from typing import Optional

from .ai.adaptive import _explicit_dependency_ids
from .models import (
    AIPlanResponseSchema,
    AssistantDraftOut,
    FounderCreate,
    FounderOut,
    FounderUpdate,
    GoalCreate,
    GoalOut,
    GoalUpdate,
    KnowledgeDocCreate,
    KnowledgeDocOut,
    KnowledgeDocUpdate,
    PlanItemOut,
    PlanItemUpdate,
    PlanOut,
    PlanningSessionCreate,
    TaskCreate,
    TaskOut,
    TaskUpdate,
    TimeSavedSummaryOut,
    WorkflowDefinitionOut,
    WorkflowExecutionOut,
)


def utc_now_iso() -> str:
    """Return current UTC timestamp in ISO-8601 format."""
    return datetime.now(timezone.utc).isoformat()


def _row_to_founder(row: sqlite3.Row) -> FounderOut:
    return FounderOut(**dict(row))


def _row_to_task(row: sqlite3.Row) -> TaskOut:
    return TaskOut(**dict(row))


def create_founder(conn: sqlite3.Connection, data: FounderCreate) -> FounderOut:
    now = utc_now_iso()
    cursor = conn.execute(
        """
        INSERT INTO founders (
            business_name, business_description, business_stage,
            main_goal, available_minutes_per_day, created_at
        ) VALUES (?, ?, ?, ?, ?, ?)
        """,
        (
            data.business_name.strip(),
            data.business_description.strip(),
            data.business_stage,
            data.main_goal.strip(),
            data.available_minutes_per_day,
            now,
        ),
    )
    row = conn.execute("SELECT * FROM founders WHERE id = ?", (cursor.lastrowid,)).fetchone()
    return _row_to_founder(row)


def list_founders(conn: sqlite3.Connection, account_id: int) -> list[FounderOut]:
    rows = conn.execute(
        """SELECT f.*, o.is_demo FROM founders f JOIN ownership o ON o.founder_id=f.id
           WHERE o.account_id=? ORDER BY f.id DESC""", (account_id,)
    ).fetchall()
    return [_row_to_founder(r) for r in rows]


def get_founder(conn: sqlite3.Connection, founder_id: int) -> Optional[FounderOut]:
    row = conn.execute(
        """SELECT f.*, COALESCE(o.is_demo,0) AS is_demo FROM founders f
           LEFT JOIN ownership o ON o.founder_id=f.id WHERE f.id=?""", (founder_id,)
    ).fetchone()
    return _row_to_founder(row) if row else None


def update_founder(
    conn: sqlite3.Connection, founder_id: int, data: FounderUpdate
) -> Optional[FounderOut]:
    existing = get_founder(conn, founder_id)
    if not existing:
        return None
    fields = data.model_dump(exclude_unset=True)
    if not fields:
        return existing
    assignments = ", ".join(f"{k} = ?" for k in fields)
    values = [v.strip() if isinstance(v, str) else v for v in fields.values()]
    values.append(founder_id)
    conn.execute(f"UPDATE founders SET {assignments} WHERE id = ?", values)
    return get_founder(conn, founder_id)


def create_task(conn: sqlite3.Connection, founder_id: int, data: TaskCreate) -> TaskOut:
    now = utc_now_iso()
    cursor = conn.execute(
        """
        INSERT INTO tasks (
            founder_id, title, description, deadline, estimated_minutes,
            importance, urgency, dependencies, status, is_delayed, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        """,
        (
            founder_id,
            data.title.strip(),
            data.description.strip(),
            data.deadline.strip() if data.deadline else None,
            data.estimated_minutes,
            data.importance,
            data.urgency,
            data.dependencies.strip(),
            data.status,
            int(data.is_delayed and data.status != "completed"),
            now,
            now,
        ),
    )
    row = conn.execute("SELECT * FROM tasks WHERE id = ?", (cursor.lastrowid,)).fetchone()
    return _row_to_task(row)


def list_tasks(conn: sqlite3.Connection, founder_id: int) -> list[TaskOut]:
    rows = conn.execute(
        "SELECT * FROM tasks WHERE founder_id = ? ORDER BY id ASC", (founder_id,)
    ).fetchall()
    return [_row_to_task(r) for r in rows]


def get_task(conn: sqlite3.Connection, task_id: int) -> Optional[TaskOut]:
    row = conn.execute("SELECT * FROM tasks WHERE id = ?", (task_id,)).fetchone()
    return _row_to_task(row) if row else None


class TaskConflict(Exception):
    """The task changed since the edit form was opened."""


def update_task(conn: sqlite3.Connection, task_id: int, data: TaskUpdate) -> Optional[TaskOut]:
    _lock_write(conn)
    existing = get_task(conn, task_id)
    if not existing:
        return None
    fields = data.model_dump(exclude_unset=True)
    expected = fields.pop("expected_updated_at", None)
    if expected is not None and expected != existing.updated_at:
        raise TaskConflict
    if not fields:
        return existing
    if fields.get("status", existing.status) == "completed":
        fields["is_delayed"] = False
    elif "is_delayed" in fields and fields["is_delayed"] is None:
        fields["is_delayed"] = existing.is_delayed
    fields["updated_at"] = utc_now_iso()
    assignments = ", ".join(f"{k} = ?" for k in fields)
    values = [v.strip() if isinstance(v, str) else v for v in fields.values()]
    values.append(task_id)
    conn.execute(f"UPDATE tasks SET {assignments} WHERE id = ?", values)
    return get_task(conn, task_id)


def delete_task(conn: sqlite3.Connection, task_id: int) -> bool:
    cursor = conn.execute("DELETE FROM tasks WHERE id = ?", (task_id,))
    return cursor.rowcount > 0


def _load_plan_items(conn: sqlite3.Connection, plan_id: int) -> list[PlanItemOut]:
    rows = conn.execute(
        """
        SELECT
            pi.id,
            pi.plan_id,
            pi.task_id,
            t.title AS task_title,
            t.status AS task_status,
            t.is_delayed AS task_is_delayed,
            t.estimated_minutes AS task_estimated_minutes,
            pi.suggested_order,
            pi.allocated_minutes,
            pi.explanation,
            pi.is_deferred
        FROM plan_items pi
        JOIN tasks t ON t.id = pi.task_id
        WHERE pi.plan_id = ?
        ORDER BY pi.suggested_order ASC, pi.id ASC
        """,
        (plan_id,),
    ).fetchall()
    return [
        PlanItemOut(
            id=r["id"],
            plan_id=r["plan_id"],
            task_id=r["task_id"],
            task_title=r["task_title"],
            task_status=r["task_status"],
            task_is_delayed=bool(r["task_is_delayed"]),
            task_estimated_minutes=r["task_estimated_minutes"],
            suggested_order=r["suggested_order"],
            allocated_minutes=r["allocated_minutes"],
            explanation=r["explanation"],
            is_deferred=bool(r["is_deferred"]),
        )
        for r in rows
    ]


def _row_to_plan(conn: sqlite3.Connection, row: sqlite3.Row) -> PlanOut:
    return PlanOut(
        id=row["id"],
        founder_id=row["founder_id"],
        created_at=row["created_at"],
        reviewed_at=row["reviewed_at"],
        status=row["status"],
        total_estimated_minutes=row["total_estimated_minutes"],
        available_minutes_snapshot=row["available_minutes_snapshot"],
        assumptions=json.loads(row["assumptions_json"] or "[]"),
        clarifications=json.loads(row["clarifications_json"] or "[]"),
        blockers=json.loads(row["blockers_json"] or "[]"),
        summary=row["summary"],
        rejection_reason=row["rejection_reason"],
        ai_provider=row["ai_provider"],
        ai_model=row["ai_model"],
        generation_duration_ms=row["generation_duration_ms"],
        revision_number=row["revision_number"],
        revision_of_plan_id=row["revision_of_plan_id"],
        change_summary=json.loads(row["change_summary_json"] or "[]"),
        progress_snapshot=json.loads(row["progress_snapshot_json"] or "[]"),
        items=_load_plan_items(conn, row["id"]),
    )


def snapshot_task_progress(conn: sqlite3.Connection, founder_id: int) -> list[dict[str, object]]:
    """Capture task state as factual input for a plan revision."""
    rows = conn.execute(
        """SELECT id AS task_id, title, status, is_delayed, deadline, dependencies,
                  estimated_minutes, updated_at
           FROM tasks WHERE founder_id = ? ORDER BY id""",
        (founder_id,),
    ).fetchall()
    return [
        {**dict(row), "is_delayed": bool(row["is_delayed"])}
        for row in rows
    ]


def create_proposed_plan(
    conn: sqlite3.Connection,
    founder_id: int,
    available_minutes: int,
    ai_plan: AIPlanResponseSchema,
    ai_provider: str,
    ai_model: str,
    generation_duration_ms: int,
    revision_number: int = 1,
    revision_of_plan_id: Optional[int] = None,
    change_summary: Optional[list[str]] = None,
    progress_snapshot: Optional[list[dict[str, object]]] = None,
) -> PlanOut:
    """Persist a newly generated plan strictly in 'proposed' status."""
    now = utc_now_iso()
    total_minutes = sum(item.allocated_minutes for item in ai_plan.items if not item.is_deferred)

    snapshot = progress_snapshot if progress_snapshot is not None else snapshot_task_progress(conn, founder_id)
    cursor = conn.execute(
        """
        INSERT INTO plans (
            founder_id, created_at, status, total_estimated_minutes,
            available_minutes_snapshot, assumptions_json, clarifications_json,
            blockers_json, summary, ai_provider, ai_model, generation_duration_ms,
            revision_number, revision_of_plan_id, change_summary_json, progress_snapshot_json
        ) VALUES (?, ?, 'proposed', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        """,
        (
            founder_id,
            now,
            total_minutes,
            available_minutes,
            json.dumps(ai_plan.assumptions),
            json.dumps(ai_plan.clarifications),
            json.dumps(ai_plan.blockers),
            ai_plan.summary,
            ai_provider,
            ai_model,
            generation_duration_ms,
            revision_number,
            revision_of_plan_id,
            json.dumps(change_summary or []),
            json.dumps(snapshot),
        ),
    )
    plan_id = cursor.lastrowid
    for item in ai_plan.items:
        conn.execute(
            """
            INSERT INTO plan_items (
                plan_id, task_id, suggested_order, allocated_minutes, explanation, is_deferred
            ) VALUES (?, ?, ?, ?, ?, ?)
            """,
            (
                plan_id,
                item.task_id,
                item.suggested_order,
                item.allocated_minutes,
                item.explanation,
                1 if item.is_deferred else 0,
            ),
        )
    return get_plan(conn, plan_id)


def get_plan(conn: sqlite3.Connection, plan_id: int) -> Optional[PlanOut]:
    row = conn.execute("SELECT * FROM plans WHERE id = ?", (plan_id,)).fetchone()
    return _row_to_plan(conn, row) if row else None


def list_plans(conn: sqlite3.Connection, founder_id: int) -> list[PlanOut]:
    rows = conn.execute(
        "SELECT * FROM plans WHERE founder_id = ? ORDER BY id DESC", (founder_id,)
    ).fetchall()
    return [_row_to_plan(conn, r) for r in rows]


def get_latest_plan_by_status(
    conn: sqlite3.Connection, founder_id: int, status: str
) -> Optional[PlanOut]:
    row = conn.execute(
        "SELECT * FROM plans WHERE founder_id = ? AND status = ? ORDER BY id DESC LIMIT 1",
        (founder_id, status),
    ).fetchone()
    return _row_to_plan(conn, row) if row else None


def _lock_write(conn: sqlite3.Connection) -> None:
    # Acquire SQLite's writer lock before reading state used to authorize a transition.
    if not conn.in_transaction:
        conn.execute("BEGIN IMMEDIATE")


def _validate_revision(conn, plan, items):
    base = get_latest_plan_by_status(conn, plan.founder_id, "approved")
    if not base or base.id != plan.revision_of_plan_id:
        raise ValueError("The approved plan changed. Request a fresh revision.")
    if snapshot_task_progress(conn, plan.founder_id) != plan.progress_snapshot:
        raise ValueError("Task progress changed after this revision was proposed. Replan before approval.")

    tasks = {task.id: task for task in list_tasks(conn, plan.founder_id)}
    completed = {key for key, task in tasks.items() if task.status == "completed"}
    submitted = {item.task_id for item in items}
    if completed - submitted:
        raise ValueError("Completed tasks must remain in an adaptive revision.")
    if len(submitted) != len(items) or not submitted.issubset(tasks):
        raise ValueError("Duplicate or unknown task in revision.")

    minutes = 0
    scheduled = set()
    for item in sorted(items, key=lambda x: x.suggested_order):
        task = tasks[item.task_id]
        if task.id in completed:
            if item.allocated_minutes or item.is_deferred:
                raise ValueError("Completed tasks must retain zero minutes and cannot be deferred.")
            continue
        if item.is_deferred:
            if item.allocated_minutes:
                raise ValueError("Deferred work must have zero minutes.")
            continue
        if task.status == "blocked" or item.allocated_minutes <= 0:
            raise ValueError("Defer blocked work and assign positive minutes to scheduled tasks.")
        required, unknown = _explicit_dependency_ids(task, tasks)
        if unknown or required - completed - scheduled:
            raise ValueError(f"Schedule prerequisites before task #{task.id} or defer it.")
        scheduled.add(task.id)
        minutes += item.allocated_minutes
    if minutes > plan.available_minutes_snapshot:
        raise ValueError("This revision exceeds its available work time.")


def update_proposed_plan_items(
    conn: sqlite3.Connection, plan_id: int, items: list[PlanItemUpdate]
) -> PlanOut:
    """Allow founder to edit, reorder, remove, or adjust time on a PROPOSED plan only."""
    _lock_write(conn)
    plan = get_plan(conn, plan_id)
    if not plan:
        raise LookupError("Plan not found.")
    if plan.status != "proposed":
        raise ValueError(
            f"Cannot edit plan with status '{plan.status}'. Only 'proposed' plans can be modified."
        )

    valid_task_ids = {
        r["id"]
        for r in conn.execute(
            "SELECT id FROM tasks WHERE founder_id = ?", (plan.founder_id,)
        ).fetchall()
    }
    for item in items:
        if item.task_id not in valid_task_ids:
            raise ValueError(f"Task {item.task_id} does not belong to founder {plan.founder_id}.")

    if plan.revision_of_plan_id is not None:
        _validate_revision(conn, plan, items)

    conn.execute("DELETE FROM plan_items WHERE plan_id = ?", (plan_id,))
    sorted_items = sorted(items, key=lambda x: x.suggested_order)
    for idx, item in enumerate(sorted_items, start=1):
        conn.execute(
            """
            INSERT INTO plan_items (
                plan_id, task_id, suggested_order, allocated_minutes, explanation, is_deferred
            ) VALUES (?, ?, ?, ?, ?, ?)
            """,
            (
                plan_id,
                item.task_id,
                idx,
                item.allocated_minutes,
                item.explanation.strip(),
                1 if item.is_deferred else 0,
            ),
        )

    total_minutes = sum(i.allocated_minutes for i in sorted_items if not i.is_deferred)
    conn.execute(
        "UPDATE plans SET total_estimated_minutes = ? WHERE id = ?",
        (total_minutes, plan_id),
    )
    return get_plan(conn, plan_id)


def approve_plan(conn: sqlite3.Connection, plan_id: int) -> PlanOut:
    """Explicitly approve a proposed plan. Supersedes any previously approved plan."""
    _lock_write(conn)
    plan = get_plan(conn, plan_id)
    if not plan:
        raise LookupError("Plan not found.")
    if plan.status != "proposed":
        raise ValueError(
            f"Cannot approve plan with status '{plan.status}'. Only 'proposed' plans can be approved."
        )
    if not plan.items:
        raise ValueError("Cannot approve an empty plan with no tasks.")
    if plan.revision_of_plan_id is not None:
        _validate_revision(conn, plan, plan.items)

    now = utc_now_iso()
    conn.execute(
        """
        UPDATE plans
        SET status = 'superseded'
        WHERE founder_id = ? AND status IN ('approved', 'proposed') AND id != ?
        """,
        (plan.founder_id, plan_id),
    )
    conn.execute(
        """
        UPDATE plans
        SET status = 'approved', reviewed_at = ?
        WHERE id = ?
        """,
        (now, plan_id),
    )
    return get_plan(conn, plan_id)


def reject_plan(
    conn: sqlite3.Connection, plan_id: int, reason: Optional[str] = None
) -> PlanOut:
    """Explicitly reject a proposed plan."""
    _lock_write(conn)
    plan = get_plan(conn, plan_id)
    if not plan:
        raise LookupError("Plan not found.")
    if plan.status != "proposed":
        raise ValueError(
            f"Cannot reject plan with status '{plan.status}'. Only 'proposed' plans can be rejected."
        )
    now = utc_now_iso()
    conn.execute(
        """
        UPDATE plans
        SET status = 'rejected', reviewed_at = ?, rejection_reason = ?
        WHERE id = ?
        """,
        (now, reason.strip() if reason else None, plan_id),
    )
    return get_plan(conn, plan_id)


def record_planning_session(
    conn: sqlite3.Connection, founder_id: int, data: PlanningSessionCreate
) -> None:
    conn.execute(
        """
        INSERT INTO planning_sessions (
            founder_id, plan_id, mode, duration_seconds, is_measured, notes, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?)
        """,
        (
            founder_id,
            data.plan_id,
            data.mode,
            data.duration_seconds,
            1 if data.is_measured else 0,
            data.notes.strip(),
            utc_now_iso(),
        ),
    )


def get_time_saved_summary(conn: sqlite3.Connection, founder_id: int) -> TimeSavedSummaryOut:
    manual_rows = conn.execute(
        """
        SELECT duration_seconds FROM planning_sessions
        WHERE founder_id = ? AND mode = 'manual_baseline'
        """,
        (founder_id,),
    ).fetchall()
    assisted_rows = conn.execute(
        """
        SELECT duration_seconds FROM planning_sessions
        WHERE founder_id = ? AND mode = 'nextstep_assisted'
        """,
        (founder_id,),
    ).fetchall()

    avg_manual = (
        sum(r["duration_seconds"] for r in manual_rows) / len(manual_rows)
        if manual_rows
        else None
    )
    avg_assisted = (
        sum(r["duration_seconds"] for r in assisted_rows) / len(assisted_rows)
        if assisted_rows
        else None
    )

    saved_seconds = None
    saved_percent = None
    if avg_manual is not None and avg_assisted is not None and avg_manual > 0:
        saved_seconds = round(avg_manual - avg_assisted, 2)
        saved_percent = round(((avg_manual - avg_assisted) / avg_manual) * 100.0, 1)

    if not manual_rows or not assisted_rows:
        note = (
            "Measured comparison requires at least one manual baseline session and one "
            "NextStep-assisted session. No fabricated savings are shown."
        )
    else:
        note = (
            "Computed strictly from recorded session durations for this founder "
            "(manual baseline vs. NextStep-assisted planning + human review)."
        )

    return TimeSavedSummaryOut(
        founder_id=founder_id,
        manual_sessions_count=len(manual_rows),
        assisted_sessions_count=len(assisted_rows),
        avg_manual_seconds=round(avg_manual, 2) if avg_manual is not None else None,
        avg_assisted_seconds=round(avg_assisted, 2) if avg_assisted is not None else None,
        estimated_time_saved_seconds=saved_seconds,
        estimated_time_saved_percent=saved_percent,
        note=note,
    )


# --- Goals ---


def create_goal(conn: sqlite3.Connection, founder_id: int, data: GoalCreate) -> GoalOut:
    now = utc_now_iso()
    cursor = conn.execute(
        """
        INSERT INTO goals (
            founder_id, title, description, target_date, progress_percent, status, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
        """,
        (
            founder_id,
            data.title.strip(),
            data.description.strip(),
            data.target_date.strip() if data.target_date else None,
            data.progress_percent,
            data.status,
            now,
            now,
        ),
    )
    row = conn.execute("SELECT * FROM goals WHERE id = ?", (cursor.lastrowid,)).fetchone()
    return GoalOut(**dict(row))


def list_goals(conn: sqlite3.Connection, founder_id: int) -> list[GoalOut]:
    rows = conn.execute(
        "SELECT * FROM goals WHERE founder_id = ? ORDER BY id DESC", (founder_id,)
    ).fetchall()
    return [GoalOut(**dict(r)) for r in rows]


def get_goal(conn: sqlite3.Connection, goal_id: int) -> Optional[GoalOut]:
    row = conn.execute("SELECT * FROM goals WHERE id = ?", (goal_id,)).fetchone()
    return GoalOut(**dict(row)) if row else None


def update_goal(conn: sqlite3.Connection, goal_id: int, data: GoalUpdate) -> Optional[GoalOut]:
    existing = get_goal(conn, goal_id)
    if not existing:
        return None
    fields = data.model_dump(exclude_unset=True)
    if not fields:
        return existing
    fields["updated_at"] = utc_now_iso()
    assignments = ", ".join(f"{k} = ?" for k in fields)
    values = [v.strip() if isinstance(v, str) else v for v in fields.values()]
    values.append(goal_id)
    conn.execute(f"UPDATE goals SET {assignments} WHERE id = ?", values)
    return get_goal(conn, goal_id)


def delete_goal(conn: sqlite3.Connection, goal_id: int) -> bool:
    cursor = conn.execute("DELETE FROM goals WHERE id = ?", (goal_id,))
    return cursor.rowcount > 0


# --- Knowledge Base ---


def create_knowledge_doc(
    conn: sqlite3.Connection, founder_id: int, data: KnowledgeDocCreate
) -> KnowledgeDocOut:
    now = utc_now_iso()
    cursor = conn.execute(
        """
        INSERT INTO knowledge_documents (
            founder_id, title, doc_type, content, source_url, retrieved_at, tags, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
        """,
        (
            founder_id,
            data.title.strip(),
            data.doc_type,
            data.content.strip(),
            data.source_url.strip() if data.source_url else None,
            data.retrieved_at.strip() if data.retrieved_at else None,
            data.tags.strip(),
            now,
            now,
        ),
    )
    row = conn.execute(
        "SELECT * FROM knowledge_documents WHERE id = ?", (cursor.lastrowid,)
    ).fetchone()
    return KnowledgeDocOut(**dict(row))


def list_knowledge_docs(
    conn: sqlite3.Connection,
    founder_id: int,
    doc_type: Optional[str] = None,
    query: Optional[str] = None,
) -> list[KnowledgeDocOut]:
    sql = "SELECT * FROM knowledge_documents WHERE founder_id = ?"
    params: list = [founder_id]
    if doc_type:
        sql += " AND doc_type = ?"
        params.append(doc_type)
    if query and query.strip():
        like = f"%{query.strip()}%"
        sql += " AND (title LIKE ? OR content LIKE ? OR tags LIKE ?)"
        params.extend([like, like, like])
    sql += " ORDER BY id DESC"
    rows = conn.execute(sql, params).fetchall()
    return [KnowledgeDocOut(**dict(r)) for r in rows]


def get_knowledge_doc(conn: sqlite3.Connection, doc_id: int) -> Optional[KnowledgeDocOut]:
    row = conn.execute("SELECT * FROM knowledge_documents WHERE id = ?", (doc_id,)).fetchone()
    return KnowledgeDocOut(**dict(row)) if row else None


def update_knowledge_doc(
    conn: sqlite3.Connection, doc_id: int, data: KnowledgeDocUpdate
) -> Optional[KnowledgeDocOut]:
    existing = get_knowledge_doc(conn, doc_id)
    if not existing:
        return None
    fields = data.model_dump(exclude_unset=True)
    if not fields:
        return existing
    fields["updated_at"] = utc_now_iso()
    assignments = ", ".join(f"{k} = ?" for k in fields)
    values = [v.strip() if isinstance(v, str) else v for v in fields.values()]
    values.append(doc_id)
    conn.execute(f"UPDATE knowledge_documents SET {assignments} WHERE id = ?", values)
    return get_knowledge_doc(conn, doc_id)


def delete_knowledge_doc(conn: sqlite3.Connection, doc_id: int) -> bool:
    cursor = conn.execute("DELETE FROM knowledge_documents WHERE id = ?", (doc_id,))
    return cursor.rowcount > 0


# --- Workflows & Versioned Human Approval ---


def list_workflow_definitions(conn: sqlite3.Connection) -> list[WorkflowDefinitionOut]:
    rows = conn.execute("SELECT * FROM workflow_definitions ORDER BY id ASC").fetchall()
    return [
        WorkflowDefinitionOut(
            id=r["id"],
            key=r["key"],
            name=r["name"],
            assistant_role=r["assistant_role"],
            description=r["description"],
            requires_approval=bool(r["requires_approval"]),
            is_active=bool(r["is_active"]),
        )
        for r in rows
    ]


def get_workflow_by_key(conn: sqlite3.Connection, key: str) -> Optional[WorkflowDefinitionOut]:
    r = conn.execute("SELECT * FROM workflow_definitions WHERE key = ?", (key,)).fetchone()
    if not r:
        return None
    return WorkflowDefinitionOut(
        id=r["id"],
        key=r["key"],
        name=r["name"],
        assistant_role=r["assistant_role"],
        description=r["description"],
        requires_approval=bool(r["requires_approval"]),
        is_active=bool(r["is_active"]),
    )


def _row_to_execution(r: sqlite3.Row) -> WorkflowExecutionOut:
    return WorkflowExecutionOut(
        id=r["id"],
        founder_id=r["founder_id"],
        workflow_id=r["workflow_id"],
        workflow_key=r["workflow_key"],
        workflow_name=r["workflow_name"],
        assistant_role=r["assistant_role"],
        status=r["status"],
        proposal_version=r["proposal_version"],
        approved_version=r["approved_version"],
        input_data=json.loads(r["input_json"] or "{}"),
        proposed_action=r["proposed_action"],
        ai_output=json.loads(r["ai_output_json"] or "{}"),
        assumptions=json.loads(r["assumptions_json"] or "[]"),
        expected_consequences=r["expected_consequences"],
        human_decision=r["human_decision"],
        decision_notes=r["decision_notes"],
        execution_result=r["execution_result"],
        external_execution_id=r["external_execution_id"],
        created_at=r["created_at"],
        reviewed_at=r["reviewed_at"],
        executed_at=r["executed_at"],
    )


def create_workflow_execution(
    conn: sqlite3.Connection,
    founder_id: int,
    workflow_key: str,
    assistant_role: str,
    input_data: dict,
    proposed_action: str,
    ai_output: dict,
    assumptions: list[str],
    expected_consequences: str,
    status: str = "PROPOSED",
) -> WorkflowExecutionOut:
    wf = get_workflow_by_key(conn, workflow_key)
    if not wf:
        raise LookupError(f"Workflow definition '{workflow_key}' not found.")
    now = utc_now_iso()
    cursor = conn.execute(
        """
        INSERT INTO workflow_executions (
            founder_id, workflow_id, assistant_role, status, proposal_version,
            input_json, proposed_action, ai_output_json, assumptions_json,
            expected_consequences, created_at
        ) VALUES (?, ?, ?, ?, 1, ?, ?, ?, ?, ?, ?)
        """,
        (
            founder_id,
            wf.id,
            assistant_role,
            status,
            json.dumps(input_data),
            proposed_action.strip(),
            json.dumps(ai_output),
            json.dumps(assumptions),
            expected_consequences.strip(),
            now,
        ),
    )
    return get_workflow_execution(conn, cursor.lastrowid)


def get_workflow_execution(
    conn: sqlite3.Connection, execution_id: int
) -> Optional[WorkflowExecutionOut]:
    row = conn.execute(
        """
        SELECT we.*, wd.key AS workflow_key, wd.name AS workflow_name
        FROM workflow_executions we
        JOIN workflow_definitions wd ON wd.id = we.workflow_id
        WHERE we.id = ?
        """,
        (execution_id,),
    ).fetchone()
    return _row_to_execution(row) if row else None


def list_workflow_executions(
    conn: sqlite3.Connection, founder_id: int
) -> list[WorkflowExecutionOut]:
    rows = conn.execute(
        """
        SELECT we.*, wd.key AS workflow_key, wd.name AS workflow_name
        FROM workflow_executions we
        JOIN workflow_definitions wd ON wd.id = we.workflow_id
        WHERE we.founder_id = ?
        ORDER BY we.id DESC
        """,
        (founder_id,),
    ).fetchall()
    return [_row_to_execution(r) for r in rows]


def edit_workflow_execution(
    conn: sqlite3.Connection,
    execution_id: int,
    proposed_action: Optional[str] = None,
    ai_output: Optional[dict] = None,
    expected_consequences: Optional[str] = None,
) -> WorkflowExecutionOut:
    """
    Edit a proposed/approved workflow execution.
    CRITICAL RULE: Editing increments proposal_version, resets status to PROPOSED,
    and clears approved_version so the founder MUST re-approve the modified version.
    """
    ex = get_workflow_execution(conn, execution_id)
    if not ex:
        raise LookupError("Workflow execution not found.")
    if ex.status in ("EXECUTED", "REJECTED"):
        raise ValueError(f"Cannot edit workflow execution in '{ex.status}' status.")

    if ex.workflow_key in ("market_report", "market_action"):
        raise ValueError("Evidence and derived actions are read-only. Reject and propose again.")
    new_version = ex.proposal_version + 1
    conn.execute(
        """
        UPDATE workflow_executions
        SET proposed_action = ?,
            ai_output_json = ?,
            expected_consequences = ?,
            proposal_version = ?,
            approved_version = NULL,
            status = 'PROPOSED',
            human_decision = NULL,
            reviewed_at = NULL
        WHERE id = ?
        """,
        (
            proposed_action.strip() if proposed_action is not None else ex.proposed_action,
            json.dumps(ai_output) if ai_output is not None else json.dumps(ex.ai_output),
            (
                expected_consequences.strip()
                if expected_consequences is not None
                else ex.expected_consequences
            ),
            new_version,
            execution_id,
        ),
    )
    return get_workflow_execution(conn, execution_id)


def approve_workflow_execution(
    conn: sqlite3.Connection, execution_id: int, notes: Optional[str] = None
) -> WorkflowExecutionOut:
    ex = get_workflow_execution(conn, execution_id)
    if not ex:
        raise LookupError("Workflow execution not found.")
    if ex.status != "PROPOSED":
        raise ValueError(
            f"Cannot approve workflow execution in '{ex.status}' status. Must be 'PROPOSED'."
        )
    now = utc_now_iso()
    updated = conn.execute(
        """
        UPDATE workflow_executions
        SET status = 'APPROVED',
            approved_version = proposal_version,
            human_decision = 'approved',
            decision_notes = ?,
            reviewed_at = ?
        WHERE id = ? AND status = ? AND proposal_version = ?
        """,
        (notes.strip() if notes else None, now, execution_id, ex.status, ex.proposal_version),
    )
    if not updated.rowcount:
        raise ValueError("The workflow changed. Refresh and review it again.")
    return get_workflow_execution(conn, execution_id)


def reject_workflow_execution(
    conn: sqlite3.Connection, execution_id: int, notes: Optional[str] = None
) -> WorkflowExecutionOut:
    ex = get_workflow_execution(conn, execution_id)
    if not ex:
        raise LookupError("Workflow execution not found.")
    if ex.status not in ("PROPOSED", "PENDING", "APPROVED"):
        raise ValueError(f"Cannot reject workflow execution in '{ex.status}' status.")
    now = utc_now_iso()
    updated = conn.execute(
        """
        UPDATE workflow_executions
        SET status = 'REJECTED',
            approved_version = NULL,
            human_decision = 'rejected',
            decision_notes = ?,
            reviewed_at = ?
        WHERE id = ? AND status = ? AND proposal_version = ?
        """,
        (notes.strip() if notes else None, now, execution_id, ex.status, ex.proposal_version),
    )
    if not updated.rowcount:
        raise ValueError("The workflow changed. Refresh and review it again.")
    return get_workflow_execution(conn, execution_id)


def mark_workflow_executed(
    conn: sqlite3.Connection,
    execution_id: int,
    execution_result: str,
    external_execution_id: Optional[str] = None,
) -> WorkflowExecutionOut:
    ex = get_workflow_execution(conn, execution_id)
    if not ex:
        raise LookupError("Workflow execution not found.")
    if ex.status != "APPROVED":
        raise ValueError(
            f"Blocked: workflow execution #{execution_id} has status '{ex.status}'. "
            "Explicit human approval is required before execution."
        )
    if ex.approved_version != ex.proposal_version:
        raise ValueError(
            "Blocked: proposal changed after approval. Re-approval is required before execution."
        )
    now = utc_now_iso()
    conn.execute(
        """
        UPDATE workflow_executions
        SET status = 'EXECUTED',
            execution_result = ?,
            external_execution_id = ?,
            executed_at = ?
        WHERE id = ?
        """,
        (execution_result, external_execution_id, now, execution_id),
    )
    return get_workflow_execution(conn, execution_id)


def mark_workflow_failed(
    conn: sqlite3.Connection, execution_id: int, error_message: str
) -> WorkflowExecutionOut:
    now = utc_now_iso()
    conn.execute(
        """
        UPDATE workflow_executions
        SET status = 'FAILED',
            execution_result = ?,
            executed_at = ?
        WHERE id = ?
        """,
        (error_message, now, execution_id),
    )
    return get_workflow_execution(conn, execution_id)


# --- Assistant Drafts ---


def create_assistant_draft(
    conn: sqlite3.Connection,
    founder_id: int,
    execution_id: Optional[int],
    assistant_role: str,
    title: str,
    content: str,
    metadata: dict,
    status: str = "approved",
) -> AssistantDraftOut:
    now = utc_now_iso()
    cursor = conn.execute(
        """
        INSERT INTO assistant_drafts (
            founder_id, execution_id, assistant_role, title, content, metadata_json, status, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
        """,
        (
            founder_id,
            execution_id,
            assistant_role,
            title.strip(),
            content,
            json.dumps(metadata),
            status,
            now,
        ),
    )
    r = conn.execute("SELECT * FROM assistant_drafts WHERE id = ?", (cursor.lastrowid,)).fetchone()
    return AssistantDraftOut(
        id=r["id"],
        founder_id=r["founder_id"],
        execution_id=r["execution_id"],
        assistant_role=r["assistant_role"],
        title=r["title"],
        content=r["content"],
        metadata=json.loads(r["metadata_json"] or "{}"),
        status=r["status"],
        created_at=r["created_at"],
    )


def list_assistant_drafts(conn: sqlite3.Connection, founder_id: int) -> list[AssistantDraftOut]:
    rows = conn.execute(
        "SELECT * FROM assistant_drafts WHERE founder_id = ? ORDER BY id DESC",
        (founder_id,),
    ).fetchall()
    return [
        AssistantDraftOut(
            id=r["id"],
            founder_id=r["founder_id"],
            execution_id=r["execution_id"],
            assistant_role=r["assistant_role"],
            title=r["title"],
            content=r["content"],
            metadata=json.loads(r["metadata_json"] or "{}"),
            status=r["status"],
            created_at=r["created_at"],
        )
        for r in rows
    ]
