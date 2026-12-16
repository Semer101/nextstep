"""Demo scenario seeding and time-saved measurement endpoints."""

from fastapi import APIRouter, HTTPException, Request

from ..database import db_session
from ..models import (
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


@router.post("/api/demo/seed", response_model=FounderOut, status_code=201)
def seed_demo_founder(request: Request) -> FounderOut:
    """
    Create the fictional early-stage online clothing business demo scenario
    with 120 minutes available today and 6 realistic founder tasks.
    """
    with db_session(request.app.state.settings.db_path) as conn:
        founder = repository.create_founder(
            conn,
            FounderCreate(
                business_name="Atelier Nord (Demo)",
                business_description=(
                    "Fictional early-stage online clothing brand focused on minimalist, "
                    "durable everyday essentials sold direct-to-consumer."
                ),
                business_stage="validation",
                main_goal="Prepare supplier quotes, unit economics, and launch readiness for first capsule drop.",
                available_minutes_per_day=120,
            ),
        )
        demo_tasks = [
            TaskCreate(
                title="Research potential suppliers",
                description="Shortlist 3-5 ethical textile/garment manufacturers and request MOQ and unit pricing.",
                deadline="2026-12-20",
                estimated_minutes=45,
                importance="critical",
                urgency="high",
                dependencies="",
                status="todo",
            ),
            TaskCreate(
                title="Estimate inventory costs",
                description="Build a simple unit-cost and initial batch budget spreadsheet.",
                deadline="2026-12-21",
                estimated_minutes=40,
                importance="critical",
                urgency="high",
                dependencies="Depends on supplier unit pricing and MOQ estimates.",
                status="todo",
            ),
            TaskCreate(
                title="Define the target customer",
                description="Write a 1-page ICP covering age, style preferences, price sensitivity, and channels.",
                deadline="2026-12-22",
                estimated_minutes=30,
                importance="high",
                urgency="medium",
                dependencies="",
                status="todo",
            ),
            TaskCreate(
                title="Research competitors",
                description="Compare 3-4 positioning, pricing, and return-policy benchmarks in the niche.",
                deadline=None,
                estimated_minutes=35,
                importance="medium",
                urgency="low",
                dependencies="Clearer once target customer is defined.",
                status="todo",
            ),
            TaskCreate(
                title="Prepare a launch checklist",
                description="List storefront, payment, shipping, and legal prerequisites for first drop.",
                deadline="2026-12-28",
                estimated_minutes=30,
                importance="high",
                urgency="low",
                dependencies="Needs inventory budget and target launch window.",
                status="todo",
            ),
            TaskCreate(
                title="Plan social media content",
                description="Draft 5 behind-the-scenes and product teaser post ideas.",
                deadline=None,
                estimated_minutes=25,
                importance="low",
                urgency="low",
                dependencies="Best aligned after target customer is defined.",
                status="todo",
            ),
        ]
        for task in demo_tasks:
            repository.create_task(conn, founder.id, task)

        repository.create_goal(
            conn,
            founder.id,
            GoalCreate(
                title="Finalize supplier shortlist & unit economics",
                description="Obtain 3 comparable quotes and validate target gross margin before first batch.",
                target_date="2026-12-24",
                progress_percent=20,
                status="active",
            ),
        )
        repository.create_goal(
            conn,
            founder.id,
            GoalCreate(
                title="Launch readiness for first capsule drop",
                description="Define ICP, launch checklist, and initial teaser content.",
                target_date="2026-12-30",
                progress_percent=10,
                status="active",
            ),
        )

        repository.create_knowledge_doc(
            conn,
            founder.id,
            KnowledgeDocCreate(
                title="Customer Discovery Notes — Early Interviews",
                doc_type="customer_discovery",
                content=(
                    "Spoke with 5 potential buyers aged 24-34. Key feedback: they want heavyweight "
                    "organic cotton tees that hold shape after 20+ washes, transparent fabric origin, "
                    "and simple 30-day exchanges."
                ),
                tags="discovery,icp,product",
            ),
        )
        repository.create_knowledge_doc(
            conn,
            founder.id,
            KnowledgeDocCreate(
                title="Initial Brand Positioning Decision",
                doc_type="decision",
                content=(
                    "Decided to start with a focused 3-SKU capsule (tee, crewneck, overshirt) "
                    "instead of a 12-SKU catalog to keep initial inventory risk manageable."
                ),
                tags="strategy,inventory",
            ),
        )
        return founder


@router.post("/api/founders/{founder_id}/planning-sessions", status_code=201)
def log_planning_session(
    founder_id: int, payload: PlanningSessionCreate, request: Request
) -> dict[str, str]:
    with db_session(request.app.state.settings.db_path) as conn:
        if not repository.get_founder(conn, founder_id):
            raise HTTPException(status_code=404, detail="Founder not found.")
        repository.record_planning_session(conn, founder_id, payload)
        return {"status": "recorded"}


@router.get("/api/founders/{founder_id}/time-saved", response_model=TimeSavedSummaryOut)
def get_time_saved(founder_id: int, request: Request) -> TimeSavedSummaryOut:
    with db_session(request.app.state.settings.db_path) as conn:
        if not repository.get_founder(conn, founder_id):
            raise HTTPException(status_code=404, detail="Founder not found.")
        return repository.get_time_saved_summary(conn, founder_id)
