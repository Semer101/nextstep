"""Task management and progress tracking endpoints."""

from fastapi import APIRouter, HTTPException, Request

from ..database import db_session
from ..models import TaskCreate, TaskOut, TaskUpdate
from .. import repository

router = APIRouter(tags=["tasks"])


@router.post("/api/founders/{founder_id}/tasks", response_model=TaskOut, status_code=201)
def create_task(founder_id: int, payload: TaskCreate, request: Request) -> TaskOut:
    with db_session(request.app.state.settings.db_path) as conn:
        if not repository.get_founder(conn, founder_id):
            raise HTTPException(status_code=404, detail="Founder not found.")
        return repository.create_task(conn, founder_id, payload)


@router.get("/api/founders/{founder_id}/tasks", response_model=list[TaskOut])
def list_tasks(founder_id: int, request: Request) -> list[TaskOut]:
    with db_session(request.app.state.settings.db_path) as conn:
        if not repository.get_founder(conn, founder_id):
            raise HTTPException(status_code=404, detail="Founder not found.")
        return repository.list_tasks(conn, founder_id)


@router.patch("/api/tasks/{task_id}", response_model=TaskOut)
def update_task(task_id: int, payload: TaskUpdate, request: Request) -> TaskOut:
    with db_session(request.app.state.settings.db_path) as conn:
        try:
            task = repository.update_task(conn, task_id, payload)
        except repository.TaskConflict:
            raise HTTPException(status_code=409, detail="Task changed. Refresh and review it before saving.") from None
        if not task:
            raise HTTPException(status_code=404, detail="Task not found.")
        return task


@router.delete("/api/tasks/{task_id}", status_code=204)
def delete_task(task_id: int, request: Request) -> None:
    with db_session(request.app.state.settings.db_path) as conn:
        if not repository.delete_task(conn, task_id):
            raise HTTPException(status_code=404, detail="Task not found.")
