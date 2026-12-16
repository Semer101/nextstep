"""Research and Writing AI Assistant endpoints (each creates a PROPOSED workflow execution)."""

from fastapi import APIRouter, HTTPException, Request

from ..ai.provider import AIProviderUnavailableError, AIResponseMalformedError, build_ai_provider
from ..ai.research_assistant import run_research_assistant
from ..ai.writing_assistant import run_writing_assistant
from ..database import db_session
from ..models import (
    AssistantDraftOut,
    ResearchRequest,
    WorkflowExecutionOut,
    WritingRequest,
)
from .. import repository

router = APIRouter(tags=["assistants"])


def _get_provider(request: Request):
    override = getattr(request.app.state, "ai_provider_override", None)
    if override is not None:
        return override
    return build_ai_provider(request.app.state.settings)


@router.post(
    "/api/founders/{founder_id}/assistants/research",
    response_model=WorkflowExecutionOut,
    status_code=201,
)
def invoke_research_assistant(
    founder_id: int, payload: ResearchRequest, request: Request
) -> WorkflowExecutionOut:
    with db_session(request.app.state.settings.db_path) as conn:
        founder = repository.get_founder(conn, founder_id)
        if not founder:
            raise HTTPException(status_code=404, detail="Founder not found.")
        docs = [
            doc
            for doc_id in payload.knowledge_doc_ids
            if (doc := repository.get_knowledge_doc(conn, doc_id)) is not None
            and doc.founder_id == founder_id
        ]

    provider = _get_provider(request)
    try:
        result, _ = run_research_assistant(provider, founder, payload, docs)
    except AIProviderUnavailableError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc
    except AIResponseMalformedError as exc:
        raise HTTPException(status_code=502, detail=str(exc)) from exc

    with db_session(request.app.state.settings.db_path) as conn:
        return repository.create_workflow_execution(
            conn=conn,
            founder_id=founder_id,
            workflow_key="research_synthesis",
            assistant_role="research",
            input_data=payload.model_dump(),
            proposed_action=f"Save structured research synthesis on '{payload.topic}' to Knowledge Base",
            ai_output=result.model_dump(),
            assumptions=result.unverified_assumptions,
            expected_consequences="Creates a new searchable 'research' document in your Knowledge Base once approved and executed.",
            status="PROPOSED",
        )


@router.post(
    "/api/founders/{founder_id}/assistants/writing",
    response_model=WorkflowExecutionOut,
    status_code=201,
)
def invoke_writing_assistant(
    founder_id: int, payload: WritingRequest, request: Request
) -> WorkflowExecutionOut:
    with db_session(request.app.state.settings.db_path) as conn:
        founder = repository.get_founder(conn, founder_id)
        if not founder:
            raise HTTPException(status_code=404, detail="Founder not found.")
        docs = [
            doc
            for doc_id in payload.knowledge_doc_ids
            if (doc := repository.get_knowledge_doc(conn, doc_id)) is not None
            and doc.founder_id == founder_id
        ]

    provider = _get_provider(request)
    try:
        result, _ = run_writing_assistant(provider, founder, payload, docs)
    except AIProviderUnavailableError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc
    except AIResponseMalformedError as exc:
        raise HTTPException(status_code=502, detail=str(exc)) from exc

    with db_session(request.app.state.settings.db_path) as conn:
        return repository.create_workflow_execution(
            conn=conn,
            founder_id=founder_id,
            workflow_key="writing_draft",
            assistant_role="writing",
            input_data=payload.model_dump(),
            proposed_action=f"Save first draft '{result.title}' ({payload.document_type}) to Drafts",
            ai_output=result.model_dump(),
            assumptions=result.assumptions,
            expected_consequences="Saves the first draft to your Approved Drafts library after your review and approval.",
            status="PROPOSED",
        )


@router.get("/api/founders/{founder_id}/drafts", response_model=list[AssistantDraftOut])
def list_drafts(founder_id: int, request: Request) -> list[AssistantDraftOut]:
    with db_session(request.app.state.settings.db_path) as conn:
        if not repository.get_founder(conn, founder_id):
            raise HTTPException(status_code=404, detail="Founder not found.")
        return repository.list_assistant_drafts(conn, founder_id)
