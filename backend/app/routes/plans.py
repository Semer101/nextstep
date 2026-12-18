"""AI plan generation, human review, editing, approval, and rejection endpoints."""

from fastapi import APIRouter, HTTPException, Request

from ..ai.adaptive import constrain_adaptive_plan, current_progress_snapshot, summarize_progress_changes
from ..ai.planner import generate_validated_plan
from ..ai.provider import AIProviderUnavailableError, AIResponseMalformedError, build_ai_provider
from ..database import db_session
from ..models import (
    PlanGenerateRequest,
    PlanItemsUpdateRequest,
    PlanOut,
    PlanRejectRequest,
)
from .. import repository

router = APIRouter(tags=["plans"])


def _get_provider(request: Request):
    override = getattr(request.app.state, "ai_provider_override", None)
    if override is not None:
        return override
    return build_ai_provider(request.app.state.settings)


@router.post("/api/founders/{founder_id}/plans/generate", response_model=PlanOut, status_code=201)
def generate_plan(
    founder_id: int,
    payload: PlanGenerateRequest,
    request: Request,
) -> PlanOut:
    """
    Generate a NEW plan in 'proposed' status.
    Server-side rule: generated plans are NEVER automatically approved.
    """
    with db_session(request.app.state.settings.db_path) as conn:
        founder = repository.get_founder(conn, founder_id)
        if not founder:
            raise HTTPException(status_code=404, detail="Founder not found.")
        tasks = repository.list_tasks(conn, founder_id)

    available_minutes = payload.available_minutes_override or founder.available_minutes_per_day
    try:
        provider = _get_provider(request)
        ai_plan, duration_ms = generate_validated_plan(
            provider=provider,
            founder=founder,
            tasks=tasks,
            available_minutes=available_minutes,
            context_note=payload.context_note,
        )
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    except AIProviderUnavailableError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc
    except AIResponseMalformedError as exc:
        raise HTTPException(status_code=502, detail="Invalid AI response. Retry with a shorter request.") from None

    with db_session(request.app.state.settings.db_path) as conn:
        conn.execute("BEGIN IMMEDIATE")
        if repository.snapshot_task_progress(conn, founder_id) != current_progress_snapshot(tasks):
            raise HTTPException(status_code=409, detail="Task progress changed during planning. Please retry.")
        return repository.create_proposed_plan(
            conn=conn,
            founder_id=founder_id,
            available_minutes=available_minutes,
            ai_plan=ai_plan,
            ai_provider=provider.provider_name,
            ai_model=provider.model_name,
            generation_duration_ms=duration_ms,
        )


@router.post("/api/founders/{founder_id}/plans/replan", response_model=PlanOut, status_code=201)
def replan_from_progress(
    founder_id: int,
    payload: PlanGenerateRequest,
    request: Request,
) -> PlanOut:
    """Propose an adaptive revision while leaving the current approved plan active."""
    with db_session(request.app.state.settings.db_path) as conn:
        founder = repository.get_founder(conn, founder_id)
        if not founder:
            raise HTTPException(status_code=404, detail="Founder not found.")
        prior_plan = repository.get_latest_plan_by_status(conn, founder_id, "approved")
        if not prior_plan:
            raise HTTPException(status_code=409, detail="Approve an initial plan before requesting an adaptive revision.")
        if repository.get_latest_plan_by_status(conn, founder_id, "proposed"):
            raise HTTPException(status_code=409, detail="Review or reject the pending proposal before creating another revision.")
        tasks = repository.list_tasks(conn, founder_id)
        goals = repository.list_goals(conn, founder_id)
        recorded_snapshot = current_progress_snapshot(tasks)
        if not any(task.status != "completed" for task in tasks):
            raise HTTPException(status_code=400, detail="No incomplete tasks remain to replan.")

    available_minutes = (
        payload.available_minutes_override
        if payload.available_minutes_override is not None
        else founder.available_minutes_per_day
    )
    try:
        provider = _get_provider(request)
        ai_plan, duration_ms = generate_validated_plan(
            provider=provider,
            founder=founder,
            tasks=tasks,
            available_minutes=available_minutes,
            context_note=payload.context_note,
            prior_plan=prior_plan,
            goals=goals,
        )
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    except AIProviderUnavailableError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc
    except AIResponseMalformedError:
        raise HTTPException(status_code=502, detail="Invalid AI response. Retry with a shorter request.") from None

    try:
        ai_plan = constrain_adaptive_plan(ai_plan, tasks, available_minutes, prior_plan)
    except ValueError as exc:
        raise HTTPException(status_code=502, detail="The planner returned an inconsistent revision. Retry with a shorter request.") from exc

    change_summary = summarize_progress_changes(prior_plan, recorded_snapshot, available_minutes)
    with db_session(request.app.state.settings.db_path) as conn:
        conn.execute("BEGIN IMMEDIATE")
        current_approved = repository.get_latest_plan_by_status(conn, founder_id, "approved")
        if not current_approved or current_approved.id != prior_plan.id:
            raise HTTPException(status_code=409, detail="The approved plan changed during replanning. Try again.")
        if repository.get_latest_plan_by_status(conn, founder_id, "proposed"):
            raise HTTPException(status_code=409, detail="Another proposal was created during replanning. Review it first.")
        if repository.snapshot_task_progress(conn, founder_id) != recorded_snapshot:
            raise HTTPException(status_code=409, detail="Task progress changed during replanning. Try again to use the latest state.")
        return repository.create_proposed_plan(
            conn=conn,
            founder_id=founder_id,
            available_minutes=available_minutes,
            ai_plan=ai_plan,
            ai_provider=provider.provider_name,
            ai_model=provider.model_name,
            generation_duration_ms=duration_ms,
            revision_number=prior_plan.revision_number + 1,
            revision_of_plan_id=prior_plan.id,
            change_summary=change_summary,
            progress_snapshot=recorded_snapshot,
        )


@router.get("/api/founders/{founder_id}/plans", response_model=list[PlanOut])
def list_plans(founder_id: int, request: Request) -> list[PlanOut]:
    with db_session(request.app.state.settings.db_path) as conn:
        if not repository.get_founder(conn, founder_id):
            raise HTTPException(status_code=404, detail="Founder not found.")
        return repository.list_plans(conn, founder_id)


@router.get("/api/plans/{plan_id}", response_model=PlanOut)
def get_plan(plan_id: int, request: Request) -> PlanOut:
    with db_session(request.app.state.settings.db_path) as conn:
        plan = repository.get_plan(conn, plan_id)
        if not plan:
            raise HTTPException(status_code=404, detail="Plan not found.")
        return plan


@router.put("/api/plans/{plan_id}/items", response_model=PlanOut)
def edit_plan_items(
    plan_id: int, payload: PlanItemsUpdateRequest, request: Request
) -> PlanOut:
    """Allow the founder to edit, reorder, remove, or adjust time on a proposed plan."""
    with db_session(request.app.state.settings.db_path) as conn:
        try:
            return repository.update_proposed_plan_items(conn, plan_id, payload.items)
        except LookupError as exc:
            raise HTTPException(status_code=404, detail=str(exc)) from exc
        except ValueError as exc:
            raise HTTPException(status_code=400, detail=str(exc)) from exc


@router.post("/api/plans/{plan_id}/approve", response_model=PlanOut)
def approve_plan(plan_id: int, request: Request) -> PlanOut:
    """Explicit human checkpoint: transition a 'proposed' plan to 'approved'."""
    with db_session(request.app.state.settings.db_path) as conn:
        try:
            return repository.approve_plan(conn, plan_id)
        except LookupError as exc:
            raise HTTPException(status_code=404, detail=str(exc)) from exc
        except ValueError as exc:
            raise HTTPException(status_code=400, detail=str(exc)) from exc


@router.post("/api/plans/{plan_id}/reject", response_model=PlanOut)
def reject_plan(plan_id: int, payload: PlanRejectRequest, request: Request) -> PlanOut:
    """Explicit human checkpoint: transition a 'proposed' plan to 'rejected'."""
    with db_session(request.app.state.settings.db_path) as conn:
        try:
            return repository.reject_plan(conn, plan_id, payload.reason)
        except LookupError as exc:
            raise HTTPException(status_code=404, detail=str(exc)) from exc
        except ValueError as exc:
            raise HTTPException(status_code=400, detail=str(exc)) from exc
