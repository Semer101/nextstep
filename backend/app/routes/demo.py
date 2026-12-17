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
from ..workflows.service import execute_approved_workflow

router = APIRouter(tags=["demo-and-metrics"])

DEMO_BUSINESS_NAME = "Atelier Nord (Demo)"


def _find_demo_founder(conn, account_id: int) -> FounderOut | None:
    conn.execute("BEGIN IMMEDIATE")
    row = conn.execute("SELECT founder_id FROM ownership WHERE account_id=? AND is_demo=1",
                       (account_id,)).fetchone()
    return repository.get_founder(conn, row[0]) if row else None


def _seed_tasks(conn, founder_id: int) -> dict[str, int]:
    """Create the interconnected demo task list; return title -> task id map."""
    specs = [
        TaskCreate(
            title="Define target customer profile",
            description="Write a 1-page ICP: age range, style preferences, price sensitivity, and discovery channels.",
            deadline="2026-12-18",
            estimated_minutes=30,
            importance="high",
            urgency="high",
            dependencies="",
            status="completed",
        ),
        TaskCreate(
            title="Prepare customer interview questions",
            description="Draft 8-10 open-ended questions covering fit, fabric expectations, and purchase triggers.",
            deadline="2026-12-17",
            estimated_minutes=25,
            importance="medium",
            urgency="medium",
            dependencies="",
            status="completed",
        ),
        TaskCreate(
            title="Review customer discovery notes",
            description="Synthesize the 5 early interviews into confirmed needs vs. open questions.",
            deadline="2026-12-19",
            estimated_minutes=20,
            importance="high",
            urgency="medium",
            dependencies="",
            status="in_progress",
        ),
        TaskCreate(
            title="Research potential suppliers",
            description="Shortlist 3-5 manufacturers for the capsule tees; request MOQ, unit pricing, and lead times.",
            deadline="2026-12-21",
            estimated_minutes=45,
            importance="critical",
            urgency="high",
            dependencies="",
            status="in_progress",
        ),
        TaskCreate(
            title="Compare supplier pricing",
            description="Normalize quotes to landed unit cost including shipping and duties estimates.",
            deadline="2026-12-22",
            estimated_minutes=40,
            importance="high",
            urgency="high",
            dependencies="Requires supplier responses from research task.",
            status="todo",
        ),
        TaskCreate(
            title="Estimate initial inventory costs",
            description="Build a batch budget: unit cost x first-run quantity plus packaging and photography.",
            deadline="2026-12-23",
            estimated_minutes=40,
            importance="critical",
            urgency="high",
            dependencies="Depends on supplier pricing comparison.",
            status="todo",
        ),
        TaskCreate(
            title="Review competitor positioning",
            description="Compare 3-4 brands on positioning, pricing bands, and return policies — notes only, no copied claims.",
            deadline=None,
            estimated_minutes=35,
            importance="medium",
            urgency="low",
            dependencies="Clearer once the target customer profile is finalized.",
            status="todo",
        ),
        TaskCreate(
            title="Finalize initial product selection",
            description="Lock the 3-SKU capsule (tee, crewneck, overshirt) based on cost and positioning.",
            deadline="2026-12-24",
            estimated_minutes=30,
            importance="high",
            urgency="medium",
            dependencies="Needs inventory cost estimate and competitor review.",
            status="todo",
        ),
        TaskCreate(
            title="Prepare launch checklist",
            description="Storefront, payments, shipping, sizing chart, and legal prerequisites for the first drop.",
            deadline="2026-12-26",
            estimated_minutes=30,
            importance="high",
            urgency="medium",
            dependencies="Needs final product selection and budget approval.",
            status="todo",
        ),
        TaskCreate(
            title="Draft launch announcement",
            description="First-draft announcement email and storefront banner copy for founder review.",
            deadline="2026-12-27",
            estimated_minutes=25,
            importance="medium",
            urgency="low",
            dependencies="Aligned with launch checklist scope.",
            status="todo",
        ),
        TaskCreate(
            title="Create social media content calendar",
            description="Plan 10 pre-launch posts: behind-the-scenes, fabric education, and early-access signup.",
            deadline=None,
            estimated_minutes=30,
            importance="low",
            urgency="low",
            dependencies="Best started after target customer profile is confirmed.",
            status="todo",
        ),
        TaskCreate(
            title="Review pre-launch readiness",
            description="Final go/no-go pass across supplier, budget, storefront, and content readiness.",
            deadline="2026-12-30",
            estimated_minutes=35,
            importance="critical",
            urgency="high",
            dependencies="Blocked until checklist, announcement, and calendar are drafted.",
            status="blocked",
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
            description="Confirm who buys the capsule and why through interviews and discovery notes.",
            target_date="2026-12-20",
            progress_percent=60,
            status="active",
        ),
        GoalCreate(
            title="Identify potential suppliers",
            description="Shortlist manufacturers and collect comparable MOQ and unit-price quotes.",
            target_date="2026-12-22",
            progress_percent=30,
            status="active",
        ),
        GoalCreate(
            title="Estimate initial inventory costs",
            description="Produce a first-batch budget the founder can approve before ordering.",
            target_date="2026-12-24",
            progress_percent=10,
            status="active",
        ),
        GoalCreate(
            title="Prepare the launch checklist",
            description="Cover storefront, payments, shipping, and legal prerequisites.",
            target_date="2026-12-27",
            progress_percent=40,
            status="active",
        ),
        GoalCreate(
            title="Build an initial social media content plan",
            description="Draft a 10-post pre-launch calendar with captions and formats.",
            target_date=None,
            progress_percent=0,
            status="active",
        ),
    ]
    for goal in goals:
        repository.create_goal(conn, founder_id, goal)


def _seed_knowledge(conn, founder_id: int) -> None:
    docs = [
        KnowledgeDocCreate(
            title="Customer Discovery Notes — Early Interviews",
            doc_type="customer_discovery",
            content=(
                "Founder-provided notes from 5 interviews (ages 24-34).\n\n"
                "Confirmed (founder-reported): buyers want heavyweight organic cotton that "
                "holds shape after 20+ washes, transparent fabric origin, and simple "
                "30-day exchanges.\n\n"
                "Research observations: price sensitivity clustered around the mid-range "
                "everyday-apparel band; fit expectations leaned toward relaxed cuts.\n\n"
                "Unverified assumptions: willingness to pay a small premium for "
                "traceable sourcing is assumed, not yet confirmed."
            ),
            tags="discovery,icp,product",
        ),
        KnowledgeDocCreate(
            title="Brand Positioning Decision",
            doc_type="decision",
            content=(
                "Decision (founder): launch with a focused 3-SKU capsule — heavyweight tee, "
                "crewneck, and overshirt — instead of a 12-SKU catalog, to keep initial "
                "inventory risk manageable.\n\n"
                "Rationale recorded by founder: easier to validate demand, simpler "
                "photography and sizing QA for a solo operator."
            ),
            tags="strategy,inventory,positioning",
        ),
        KnowledgeDocCreate(
            title="Initial Product Ideas",
            doc_type="note",
            content=(
                "Founder notes (unverified ideas, not commitments):\n"
                "- 240gsm organic cotton heavyweight tee in 3 colors\n"
                "- Boxy-fit crewneck in undyed/ecru palette\n"
                "- Utility overshirt with corozo buttons (alternative: recycled polyester "
                "thread pending supplier capability)\n\n"
                "Open questions: fabric hand-feel versus cost, and whether the overshirt "
                "is realistic for a first run."
            ),
            tags="product,ideas",
        ),
        KnowledgeDocCreate(
            title="Competitor Research Notes",
            doc_type="research",
            content=(
                "Research observations (compiled from founder-supplied notes; no external "
                "sources verified):\n"
                "- Several direct-to-consumer basics brands compete on fabric weight and "
                "transparent pricing.\n"
                "- Common weaknesses noted by interviewees: confusing size charts and slow "
                "support replies.\n\n"
                "AI interpretation (unverified): a 'fewer, better' capsule with clear "
                "sizing guidance could differentiate.\n\n"
                "Assumption: competitors' fabric claims are taken at face value and were "
                "not independently verified."
            ),
            tags="competitors,positioning",
        ),
        KnowledgeDocCreate(
            title="Supplier Research Checklist",
            doc_type="business_info",
            content=(
                "Checklist the founder is working through for each candidate supplier:\n"
                "- MOQ and price breaks at 100 / 300 / 500 units\n"
                "- Fabric composition and weight verification\n"
                "- Lead time from PO to shipment\n"
                "- Sampling policy and costs\n"
                "- Payment terms (deposit vs. net)\n"
                "- Communication responsiveness\n\n"
                "Status: 3 candidates shortlisted; quotes pending for 2 of them."
            ),
            tags="suppliers,procurement",
        ),
    ]
    for doc in docs:
        repository.create_knowledge_doc(conn, founder_id, doc)


def _plan_items(task_ids: dict[str, int]) -> list[AIPlanItemSchema]:
    """Build realistic plan items referencing seeded task ids."""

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
            "Research potential suppliers",
            1,
            45,
            "Supplier research is prioritized first because pricing may change the "
            "inventory budget and product selection — this ordering is an assumption "
            "pending founder confirmation.",
        ),
        item(
            "Review customer discovery notes",
            2,
            20,
            "Quick synthesis pass while supplier emails are pending; keeps discovery "
            "momentum without blocking on external replies.",
        ),
        item(
            "Compare supplier pricing",
            3,
            40,
            "Only scheduled if supplier quotes arrive today; otherwise deferred to "
            "tomorrow's plan.",
            deferred=True,
        ),
        item(
            "Estimate initial inventory costs",
            4,
            40,
            "Depends on the pricing comparison above; kept in the plan as a stretch "
            "item with reduced scope if quotes are incomplete.",
            deferred=True,
        ),
        item(
            "Create social media content calendar",
            5,
            30,
            "Low-risk filler task that uses confirmed discovery notes and can be "
            "revisited if the day runs long.",
            deferred=True,
        ),
    ]


def _seed_plans(conn, founder_id: int, task_ids: dict[str, int]) -> None:
    """Create plan history: superseded -> approved -> proposed, all realistic."""
    # Historical plan 1: generated, approved, then superseded by plan 2.
    old_plan = repository.create_proposed_plan(
        conn,
        founder_id,
        available_minutes=120,
        ai_plan=AIPlanResponseSchema(
            summary="Early draft focused on discovery synthesis before supplier quotes arrived.",
            assumptions=["Supplier quotes would arrive within 48 hours."],
            clarifications=[],
            blockers=[],
            items=_plan_items(task_ids)[:3],
        ),
        ai_provider="demo-seed",
        ai_model="manual-curated",
        generation_duration_ms=0,
    )
    repository.approve_plan(conn, old_plan.id)

    # Historical plan 2: approved and still the active approved plan.
    approved = repository.create_proposed_plan(
        conn,
        founder_id,
        available_minutes=120,
        ai_plan=AIPlanResponseSchema(
            summary=(
                "Balanced 120-minute day: push supplier research first, fold in "
                "discovery synthesis, and defer cost modeling until quotes land."
            ),
            assumptions=[
                "Supplier pricing affects the initial budget, so research precedes cost estimation.",
                "At least one supplier reply is expected today; if not, deferred items roll forward.",
            ],
            clarifications=["Confirm whether the overshirt is in scope for the first run."],
            blockers=["Inventory cost estimate cannot be finalized without supplier quotes."],
            items=_plan_items(task_ids),
        ),
        ai_provider="demo-seed",
        ai_model="manual-curated",
        generation_duration_ms=0,
    )
    repository.approve_plan(conn, approved.id)

    # Current proposal awaiting human review.
    repository.create_proposed_plan(
        conn,
        founder_id,
        available_minutes=120,
        ai_plan=AIPlanResponseSchema(
            summary=(
                "Proposed 120-minute day prioritizing supplier research and pricing "
                "comparison, with discovery synthesis as a parallel low-cost task. "
                "Cost estimation and downstream launch tasks are deferred until quotes "
                "are confirmed."
            ),
            assumptions=[
                "Supplier research is sequenced before cost estimation because pricing may change the budget — an assumption, not a confirmed fact.",
                "Two supplier replies are expected within 24 hours based on the founder's outreach log.",
            ],
            clarifications=[
                "Should the overshirt remain in the first capsule, or be deferred to a second drop?",
                "Is the 500-unit MOQ tier acceptable for the initial budget?",
            ],
            blockers=[
                "Inventory cost estimate is blocked on at least one concrete supplier quote.",
                "Pre-launch readiness review cannot start until the launch checklist exists.",
            ],
            items=_plan_items(task_ids),
        ),
        ai_provider="demo-seed",
        ai_model="manual-curated",
        generation_duration_ms=0,
    )


def _seed_workflows(conn, founder_id: int, settings) -> None:
    """Seed assistant executions: two genuinely executed, one pending approval."""
    # 1. Research assistant example — approved and executed through the real path.
    research = repository.create_workflow_execution(
        conn,
        founder_id,
        workflow_key="research_synthesis",
        assistant_role="research",
        input_data={
            "topic": "Target customer knowledge and pre-launch validation gaps",
            "supplied_material": (
                "Help me organize what we know about our target customers and identify "
                "the questions we still need to validate before launch."
            ),
            "knowledge_doc_ids": [],
        },
        proposed_action=(
            "Save structured research synthesis on 'Target customer knowledge and "
            "pre-launch validation gaps' to Knowledge Base"
        ),
        ai_output={
            "summary": (
                "Discovery notes confirm interest in heavyweight organic basics, but "
                "pricing tolerance and fit preference still need validation before the "
                "first drop."
            ),
            "founder_provided_facts": [
                "5 interviews completed with buyers aged 24-34.",
                "Buyers asked about fabric weight, wash durability, and return simplicity.",
            ],
            "external_source_facts": [],
            "ai_interpretations": [
                "A 3-SKU capsule reduces inventory risk while still feeling like a real collection.",
            ],
            "unverified_assumptions": [
                "Interviewees' stated price tolerance may not match real checkout behavior.",
            ],
            "suggested_next_steps": [
                "Validate price points with a small prepaid-interest test.",
                "Confirm size-chart assumptions with 2-3 additional interviews.",
            ],
        },
        assumptions=["No external web research was performed; based only on founder-supplied notes."],
        expected_consequences=(
            "Creates a new searchable 'research' document in your Knowledge Base once approved and executed."
        ),
        status="PROPOSED",
    )
    repository.approve_workflow_execution(conn, research.id, notes="Demo: reviewed synthesis.")
    execute_approved_workflow(conn, settings, research.id)

    # 2. Writing assistant example — approved and executed, producing a draft.
    writing = repository.create_workflow_execution(
        conn,
        founder_id,
        workflow_key="writing_draft",
        assistant_role="writing",
        input_data={
            "document_type": "social_post_plan",
            "topic": "First-week social media content plan for Atelier Nord",
            "instructions": "Focus on behind-the-scenes fabric education and early-access signup.",
            "knowledge_doc_ids": [],
        },
        proposed_action=(
            "Save first draft 'First-Week Social Content Plan — Atelier Nord' "
            "(social_post_plan) to Drafts"
        ),
        ai_output={
            "title": "First-Week Social Content Plan — Atelier Nord",
            "document_type": "social_post_plan",
            "draft_content": (
                "DRAFT — requires founder review before use.\n\n"
                "Week 1 goal: introduce the capsule story and collect early-access signups.\n\n"
                "Post 1 (Mon): Fabric education — why 240gsm organic cotton.\n"
                "Format: single image + short caption. Audience: warm, values-driven buyers.\n\n"
                "Post 2 (Wed): Behind-the-scenes — capsule selection process.\n"
                "Format: carousel of 3-4 work-in-progress shots.\n\n"
                "Post 3 (Fri): Early-access signup prompt with waitlist link placeholder.\n"
                "Format: static graphic.\n\n"
                "Captions use placeholders for pricing and launch date pending confirmation."
            ),
            "key_points": [
                "Three posts across one week, escalating from education to conversion.",
                "All claims limited to founder-confirmed product details.",
            ],
            "assumptions": [
                "Launch date and price points are not yet final; captions use placeholders.",
            ],
            "review_notes": [
                "Replace all [PLACEHOLDER] fields before publishing.",
                "Confirm fabric weight claim matches final supplier spec sheet.",
            ],
        },
        assumptions=["Launch date and pricing are unconfirmed placeholders."],
        expected_consequences=(
            "Saves the first draft to your Approved Drafts library after your review and approval."
        ),
        status="PROPOSED",
    )
    repository.approve_workflow_execution(conn, writing.id, notes="Demo: draft reviewed.")
    execute_approved_workflow(conn, settings, writing.id)

    # 3. Pending workflow awaiting human approval.
    repository.create_workflow_execution(
        conn,
        founder_id,
        workflow_key="planning_proposal",
        assistant_role="planning",
        input_data={
            "event": "weekly_planning_summary",
            "note": "Prepare a weekly founder planning summary for Atelier Nord.",
        },
        proposed_action=(
            "Prepare a weekly founder planning summary covering completed tasks, "
            "blocked items, and next-week priorities for review."
        ),
        ai_output={
            "summary": (
                "This week: 2 discovery tasks completed, supplier research in progress. "
                "Blocked: inventory costing awaits quotes. Next week focus: pricing "
                "comparison and launch checklist draft."
            )
        },
        assumptions=["Summary reflects only data currently in NextStep."],
        expected_consequences=(
            "Records the summary in workflow history; no external action is taken."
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


def _seed_demo_workspace(conn, settings) -> FounderOut:
    founder = repository.create_founder(
        conn,
        FounderCreate(
            business_name=DEMO_BUSINESS_NAME,
            business_description=(
                "Fictional demo workspace — Alex Morgan's early-stage online clothing "
                "brand focused on thoughtfully designed everyday clothing and a small "
                "curated collection of essentials. All data is fictional demo data."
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
    _seed_workflows(conn, founder.id, settings)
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
        founder = _seed_demo_workspace(conn, request.app.state.settings)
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
