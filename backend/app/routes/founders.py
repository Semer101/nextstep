"""Founder profile endpoints."""

from fastapi import APIRouter, HTTPException, Request

from ..database import db_session
from ..models import FounderCreate, FounderOut, FounderUpdate
from .. import repository

router = APIRouter(prefix="/api/founders", tags=["founders"])


@router.post("", response_model=FounderOut, status_code=201)
def create_founder(payload: FounderCreate, request: Request) -> FounderOut:
    with db_session(request.app.state.settings.db_path) as conn:
        founder = repository.create_founder(conn, payload)
        conn.execute("INSERT INTO ownership(founder_id, account_id) VALUES (?,?)",
                     (founder.id, request.state.account_id))
        return founder


@router.get("", response_model=list[FounderOut])
def list_founders(request: Request) -> list[FounderOut]:
    with db_session(request.app.state.settings.db_path) as conn:
        return repository.list_founders(conn, request.state.account_id)


@router.get("/{founder_id}", response_model=FounderOut)
def get_founder(founder_id: int, request: Request) -> FounderOut:
    with db_session(request.app.state.settings.db_path) as conn:
        founder = repository.get_founder(conn, founder_id)
        if not founder:
            raise HTTPException(status_code=404, detail="Founder not found.")
        return founder


@router.patch("/{founder_id}", response_model=FounderOut)
def update_founder(founder_id: int, payload: FounderUpdate, request: Request) -> FounderOut:
    with db_session(request.app.state.settings.db_path) as conn:
        founder = repository.update_founder(conn, founder_id, payload)
        if not founder:
            raise HTTPException(status_code=404, detail="Founder not found.")
        return founder
