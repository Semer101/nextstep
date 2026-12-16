"""Knowledge base endpoints for notes, research, customer discovery, and decisions."""

from typing import Optional
from fastapi import APIRouter, HTTPException, Request

from ..database import db_session
from ..models import KnowledgeDocCreate, KnowledgeDocOut, KnowledgeDocUpdate
from .. import repository

router = APIRouter(tags=["knowledge"])


@router.post("/api/founders/{founder_id}/knowledge", response_model=KnowledgeDocOut, status_code=201)
def create_knowledge_doc(
    founder_id: int, payload: KnowledgeDocCreate, request: Request
) -> KnowledgeDocOut:
    with db_session(request.app.state.settings.db_path) as conn:
        if not repository.get_founder(conn, founder_id):
            raise HTTPException(status_code=404, detail="Founder not found.")
        return repository.create_knowledge_doc(conn, founder_id, payload)


@router.get("/api/founders/{founder_id}/knowledge", response_model=list[KnowledgeDocOut])
def list_knowledge_docs(
    founder_id: int,
    request: Request,
    doc_type: Optional[str] = None,
    q: Optional[str] = None,
) -> list[KnowledgeDocOut]:
    with db_session(request.app.state.settings.db_path) as conn:
        if not repository.get_founder(conn, founder_id):
            raise HTTPException(status_code=404, detail="Founder not found.")
        return repository.list_knowledge_docs(conn, founder_id, doc_type=doc_type, query=q)


@router.patch("/api/knowledge/{doc_id}", response_model=KnowledgeDocOut)
def update_knowledge_doc(
    doc_id: int, payload: KnowledgeDocUpdate, request: Request
) -> KnowledgeDocOut:
    with db_session(request.app.state.settings.db_path) as conn:
        doc = repository.update_knowledge_doc(conn, doc_id, payload)
        if not doc:
            raise HTTPException(status_code=404, detail="Knowledge document not found.")
        return doc


@router.delete("/api/knowledge/{doc_id}", status_code=204)
def delete_knowledge_doc(doc_id: int, request: Request) -> None:
    with db_session(request.app.state.settings.db_path) as conn:
        if not repository.delete_knowledge_doc(conn, doc_id):
            raise HTTPException(status_code=404, detail="Knowledge document not found.")
