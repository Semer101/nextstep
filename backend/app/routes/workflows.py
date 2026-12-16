"""Workflow definitions, execution history, and backend-enforced human approval endpoints."""

from fastapi import APIRouter, HTTPException, Request

from ..database import db_session
from ..models import (
    WorkflowDecisionRequest,
    WorkflowDefinitionOut,
    WorkflowExecutionEditRequest,
    WorkflowExecutionOut,
)
from ..workflows.service import AutomationProviderError, execute_approved_workflow
from .. import repository

router = APIRouter(tags=["workflows"])


@router.get("/api/workflows/definitions", response_model=list[WorkflowDefinitionOut])
def list_workflow_definitions(request: Request) -> list[WorkflowDefinitionOut]:
    with db_session(request.app.state.settings.db_path) as conn:
        return repository.list_workflow_definitions(conn)


@router.get("/api/founders/{founder_id}/workflows/executions", response_model=list[WorkflowExecutionOut])
def list_workflow_executions(founder_id: int, request: Request) -> list[WorkflowExecutionOut]:
    with db_session(request.app.state.settings.db_path) as conn:
        if not repository.get_founder(conn, founder_id):
            raise HTTPException(status_code=404, detail="Founder not found.")
        return repository.list_workflow_executions(conn, founder_id)


@router.patch("/api/workflows/executions/{execution_id}", response_model=WorkflowExecutionOut)
def edit_workflow_execution(
    execution_id: int, payload: WorkflowExecutionEditRequest, request: Request
) -> WorkflowExecutionOut:
    """
    Editing a proposal increments proposal_version and resets status to PROPOSED,
    requiring explicit re-approval before execution.
    """
    with db_session(request.app.state.settings.db_path) as conn:
        try:
            return repository.edit_workflow_execution(
                conn,
                execution_id,
                proposed_action=payload.proposed_action,
                ai_output=payload.ai_output,
                expected_consequences=payload.expected_consequences,
            )
        except LookupError as exc:
            raise HTTPException(status_code=404, detail=str(exc)) from exc
        except ValueError as exc:
            raise HTTPException(status_code=400, detail=str(exc)) from exc


@router.post("/api/workflows/executions/{execution_id}/approve", response_model=WorkflowExecutionOut)
def approve_workflow_execution(
    execution_id: int, payload: WorkflowDecisionRequest, request: Request
) -> WorkflowExecutionOut:
    with db_session(request.app.state.settings.db_path) as conn:
        try:
            return repository.approve_workflow_execution(conn, execution_id, payload.notes)
        except LookupError as exc:
            raise HTTPException(status_code=404, detail=str(exc)) from exc
        except ValueError as exc:
            raise HTTPException(status_code=400, detail=str(exc)) from exc


@router.post("/api/workflows/executions/{execution_id}/reject", response_model=WorkflowExecutionOut)
def reject_workflow_execution(
    execution_id: int, payload: WorkflowDecisionRequest, request: Request
) -> WorkflowExecutionOut:
    with db_session(request.app.state.settings.db_path) as conn:
        try:
            return repository.reject_workflow_execution(conn, execution_id, payload.notes)
        except LookupError as exc:
            raise HTTPException(status_code=404, detail=str(exc)) from exc
        except ValueError as exc:
            raise HTTPException(status_code=400, detail=str(exc)) from exc


@router.post("/api/workflows/executions/{execution_id}/execute", response_model=WorkflowExecutionOut)
def execute_workflow(execution_id: int, request: Request) -> WorkflowExecutionOut:
    """Execute an APPROVED workflow whose approved_version matches proposal_version."""
    db_path = request.app.state.settings.db_path
    try:
        with db_session(db_path) as conn:
            return execute_approved_workflow(conn, request.app.state.settings, execution_id)
    except LookupError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    except AutomationProviderError as exc:
        # Persist FAILED status in a fresh committed transaction (not rolled back by db_session)
        with db_session(db_path) as err_conn:
            repository.mark_workflow_failed(err_conn, execution_id, str(exc))
        raise HTTPException(status_code=502, detail=str(exc)) from exc
