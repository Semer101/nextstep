"""Business goal management endpoints."""

from fastapi import APIRouter, HTTPException, Request

from ..database import db_session
from ..models import GoalCreate, GoalOut, GoalUpdate
from .. import repository

router = APIRouter(tags=["goals"])


@router.post("/api/founders/{founder_id}/goals", response_model=GoalOut, status_code=201)
def create_goal(founder_id: int, payload: GoalCreate, request: Request) -> GoalOut:
    with db_session(request.app.state.settings.db_path) as conn:
        if not repository.get_founder(conn, founder_id):
            raise HTTPException(status_code=404, detail="Founder not found.")
        return repository.create_goal(conn, founder_id, payload)


@router.get("/api/founders/{founder_id}/goals", response_model=list[GoalOut])
def list_goals(founder_id: int, request: Request) -> list[GoalOut]:
    with db_session(request.app.state.settings.db_path) as conn:
        if not repository.get_founder(conn, founder_id):
            raise HTTPException(status_code=404, detail="Founder not found.")
        return repository.list_goals(conn, founder_id)


@router.patch("/api/goals/{goal_id}", response_model=GoalOut)
def update_goal(goal_id: int, payload: GoalUpdate, request: Request) -> GoalOut:
    with db_session(request.app.state.settings.db_path) as conn:
        goal = repository.update_goal(conn, goal_id, payload)
        if not goal:
            raise HTTPException(status_code=404, detail="Goal not found.")
        return goal


@router.delete("/api/goals/{goal_id}", status_code=204)
def delete_goal(goal_id: int, request: Request) -> None:
    with db_session(request.app.state.settings.db_path) as conn:
        if not repository.delete_goal(conn, goal_id):
            raise HTTPException(status_code=404, detail="Goal not found.")
