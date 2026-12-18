"""Demo scenario seeding, reset, and time-saved measurement endpoints."""

from fastapi import APIRouter, HTTPException, Request

from ..database import db_session
from ..models import (
    AIPlanItemSchema,
    AIPlanResponseSchema,
    FounderCreate,
    FounderOut,
    GoalCreate,
    KnowledgeDocCreate,
    PlanningSessionCreate,
    TaskCreate,
    TimeSavedSummaryOut,
)
from .. import repository

router = APIRouter(tags=["demo-and-metrics"])

DEMO_BUSINESS_NAME = "Atelier Nord (Demo)"


def _find_demo_founder(conn, account_id: int) -> FounderOut | None:
    conn.execute("BEGIN IMMEDIATE")
    row = conn.execute("SELECT founder_id FROM ownership WHERE account_id=? AND is_demo=1",
                       (account_id,)).fetchone()
    return repository.get_founder(conn, row[0]) if row else None


def _seed_tasks(conn, founder_id: int) -> dict[str, int]:
    """Create the minimal demo task list; return title -> task id map."""
    specs = [
        TaskCreate(
            title="Confirm launch date and sales channels",
            description="Pick a realistic first-drop date and decide between the existing storefront and a marketplace test.",
            deadline="2026-12-15",
            estimated_minutes=20,
            importance="high",
            urgency="medium",
            dependencies="",
            status="completed",
        ),
        TaskCreate(
            title="Collect quotes from three suppliers",
            description="Request MOQ, unit pricing, and lead times from the three shortlisted manufacturers.",
            deadline="2026-12-20",
            estimated_minutes=45,
            importance="critical",
            urgency="high",
            dependencies="",
            status="in_progress",
        ),
        TaskCreate(
            title="Draft launch announcement",
            description="First-draft announcement email and storefront banner copy for founder review.",
            deadline="2026-12-27",
            estimated_minutes=25,
            importance="medium",
            urgency="medium",
            dependencies="Needs supplier quotes and confirmed launch date.",
            status="todo",
        ),
    ]
    id_map: dict[str, int] = {}
    for spec in specs:
        created = repository.create_task(conn, founder_id, spec)
        id_map[created.title] = created.id
    return id_map


def _seed_goals(conn, founder_id: int) -> None:
    goals = [
        GoalCreate(
            title="Validate the target customer",
            description="Confirm who buys the capsule and why through early interviews.",
            target_date="2026-12-20",
            progress_percent=60,
            status="active",
        ),
        GoalCreate(
            title="Secure first supplier quotes",
            description="Collect comparable MOQ and unit-price quotes from three manufacturers.",
            target_date="2026-12-22",
            progress_percent=30,
            status="active",
        ),
    ]
    for goal in goals:
        repository.create_goal(conn, founder_id, goal)


def _seed_knowledge(conn, founder_id: int) -> None:
    docs = [
        KnowledgeDocCreate(
            title="Customer Discovery Notes",
            doc_type="customer_discovery",
            content=(
                "Founder-provided notes from 5 early interviews (ages 24-34).\n\n"
                "Confirmed (founder-reported): buyers want heavyweight organic cotton that "
                "holds shape after repeated washes, transparent fabric origin, and simple "
                "returns.\n\n"
                "Unverified assumption: willingness to pay a small premium for traceable "
                "sourcing is assumed, not yet confirmed."
            ),
            tags="discovery,icp",
        ),
        KnowledgeDocCreate(
            title="Brand Positioning Decision",
            doc_type="decision",
            content=(
                "Decision (founder): launch with a focused 3-SKU capsule — heavyweight tee, "
                "crewneck, and overshirt — instead of a large catalog, to keep initial "
                "inventory risk manageable for a solo operator."
            ),
            tags="strategy,positioning",
        ),
    ]
    for doc in docs:
        repository.create_knowledge_doc(conn, founder_id, doc)


def _plan_items(task_ids: dict[str, int]) -> list[AIPlanItemSchema]:
    """Build plan items referencing seeded task ids."""

    def item(title: str, order: int, minutes: int, explanation: str, deferred: bool = False):
        return AIPlanItemSchema(
            task_id=task_ids[title],
            suggested_order=order,
            allocated_minutes=minutes,
            explanation=explanation,
            is_deferred=deferred,
        )

    return [
        item(
            "Collect quotes from three suppliers",
            1,
            45,
            "Supplier quotes unblock the launch cost estimate, so they come first — "
            "this ordering is an assumption pending founder confirmation.",
        ),
        item(
            "Draft launch announcement",
            2,
            25,
            "Deferred: pricing and date placeholders cannot be finalized until supplier "
            "quotes arrive.",
            deferred=True,
        ),
    ]


def _seed_plans(conn, founder_id: int, task_ids: dict[str, int]) -> None:
    """Create one approved plan so priorities, /plan, and replan work immediately."""
    plan = repository.create_proposed_plan(
        conn,
        founder_id,
        available_minutes=120,
        ai_plan=AIPlanResponseSchema(
            summary=(
                "Proposed 120-minute day: prioritize supplier quotes so launch cost "
                "estimates can start; the announcement draft is deferred until quotes land."
            ),
            assumptions=[
                "At least one supplier reply is expected within 48 hours.",
            ],
            clarifications=[
                "Confirm whether the overshirt stays in the first capsule or moves to a second drop.",
            ],
            blockers=[
                "Launch announcement cannot finalize pricing or launch-date placeholders.",
            ],
            items=_plan_items(task_ids),
        ),
        ai_provider="demo-seed",
        ai_model="manual-curated",
        generation_duration_ms=0,
    )
    repository.approve_plan(conn, plan.id)


def _seed_workflows(conn, founder_id: int) -> None:
    """Seed one assistant proposal awaiting human approval."""
    repository.create_workflow_execution(
        conn,
        founder_id,
        workflow_key="writing_draft",
        assistant_role="writing",
        input_data={
            "document_type": "email",
            "topic": "Launch announcement email for Atelier Nord",
            "instructions": "Short, honest first-drop announcement for early subscribers.",
            "knowledge_doc_ids": [],
        },
        proposed_action=(
            "Save first draft 'Launch Announcement — Atelier Nord' (email) to Drafts"
        ),
        ai_output={
            "title": "Launch Announcement — Atelier Nord",
            "document_type": "email",
            "draft_content": (
                "DRAFT — requires founder review before use.\n\n"
                "Subject: The first drop is almost here\n\n"
                "Hi — quick note from Atelier Nord. Our first capsule (three pieces, "
                "heavyweight organic cotton) is in final preparation. You'll hear from "
                "us on [LAUNCH DATE] with early access details.\n\n"
                "[PLACEHOLDER] sections to fill before sending."
            ),
            "key_points": [
                "Announces the first drop without revealing unconfirmed pricing or dates.",
            ],
            "assumptions": [
                "Launch date and price points are not yet final; placeholders used.",
            ],
            "review_notes": [
                "Replace all [PLACEHOLDER] fields before sending.",
            ],
        },
        assumptions=["Launch date and pricing are unconfirmed placeholders."],
        expected_consequences=(
            "Saves the first draft to your Approved Drafts library after your review and approval."
        ),
        status="PROPOSED",
    )


def _seed_sessions(conn, founder_id: int) -> None:
    """Seed measured planning sessions so Time Saved reflects recorded demo data."""
    repository.record_planning_session(
        conn,
        founder_id,
        PlanningSessionCreate(
            mode="manual_baseline",
            duration_seconds=1500,
            is_measured=True,
            notes="Demo: manual prioritization of the week's tasks with a notebook.",
        ),
    )
    repository.record_planning_session(
        conn,
        founder_id,
        PlanningSessionCreate(
            mode="nextstep_assisted",
            duration_seconds=480,
            is_measured=True,
            notes="Demo: generated plan reviewed and adjusted in NextStep.",
        ),
    )


def _seed_demo_workspace(conn) -> FounderOut:
    founder = repository.create_founder(
        conn,
        FounderCreate(
            business_name=DEMO_BUSINESS_NAME,
            business_description=(
                "Fictional demo workspace — Alex Morgan's early-stage online clothing "
                "brand preparing a small first product launch. All data is fictional demo data."
            ),
            business_stage="validation",
            main_goal="Prepare for a controlled first product launch.",
            available_minutes_per_day=120,
        ),
    )
    task_ids = _seed_tasks(conn, founder.id)
    _seed_goals(conn, founder.id)
    _seed_knowledge(conn, founder.id)
    _seed_plans(conn, founder.id, task_ids)
    _seed_workflows(conn, founder.id)
    _seed_sessions(conn, founder.id)
    return founder


@router.post("/api/demo/seed", response_model=FounderOut, status_code=201)
def seed_demo_founder(request: Request) -> FounderOut:
    """
    Idempotently seed the fictional Atelier Nord demo workspace.
    Returns the existing demo founder if it has already been seeded.
    """
    with db_session(request.app.state.settings.db_path) as conn:
        existing = _find_demo_founder(conn, request.state.account_id)
        if existing:
            return existing
        founder = _seed_demo_workspace(conn)
        conn.execute("INSERT INTO ownership(founder_id, account_id, is_demo) VALUES (?,?,1)",
                     (founder.id, request.state.account_id))
        return founder.model_copy(update={"is_demo": True})


@router.post("/api/demo/reset")
def reset_demo_workspace(request: Request) -> dict[str, str]:
    """
    Delete ONLY the demo workspace (founder + all cascaded demo data).
    Never touches real founder profiles.
    """
    with db_session(request.app.state.settings.db_path) as conn:
        existing = _find_demo_founder(conn, request.state.account_id)
        if not existing:
            raise HTTPException(status_code=404, detail="No demo workspace found.")
        conn.execute("DELETE FROM founders WHERE id = ?", (existing.id,))
        return {"status": "reset", "deleted_founder": DEMO_BUSINESS_NAME}


@router.post("/api/founders/{founder_id}/planning-sessions", status_code=201)
def log_planning_session(
    founder_id: int, payload: PlanningSessionCreate, request: Request
) -> dict[str, str]:
    with db_session(request.app.state.settings.db_path) as conn:
        if not repository.get_founder(conn, founder_id):
            raise HTTPException(status_code=404, detail="Founder not found.")
        if payload.plan_id is not None and not conn.execute(
            "SELECT 1 FROM plans WHERE id=? AND founder_id=?", (payload.plan_id, founder_id)
        ).fetchone():
            raise HTTPException(404, "Plan not found.")
        repository.record_planning_session(conn, founder_id, payload)
        return {"status": "recorded"}


@router.get("/api/founders/{founder_id}/time-saved", response_model=TimeSavedSummaryOut)
def get_time_saved(founder_id: int, request: Request) -> TimeSavedSummaryOut:
    with db_session(request.app.state.settings.db_path) as conn:
        if not repository.get_founder(conn, founder_id):
            raise HTTPException(status_code=404, detail="Founder not found.")
        return repository.get_time_saved_summary(conn, founder_id)
