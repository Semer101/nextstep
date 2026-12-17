"""Deterministic progress comparison and safety constraints for plan revisions."""

from datetime import date
import re

from ..models import AIPlanItemSchema, AIPlanResponseSchema, PlanOut, TaskOut


def current_progress_snapshot(tasks: list[TaskOut]) -> list[dict[str, object]]:
    return [
        {
            "task_id": task.id,
            "title": task.title,
            "status": task.status,
            "is_delayed": task.is_delayed,
            "deadline": task.deadline,
            "dependencies": task.dependencies,
            "estimated_minutes": task.estimated_minutes,
            "updated_at": task.updated_at,
        }
        for task in tasks
    ]


def summarize_progress_changes(
    prior_plan: PlanOut,
    current_snapshot: list[dict[str, object]],
    available_minutes: int,
) -> list[str]:
    """Describe observed changes from stored snapshots without guessing their cause."""
    changes: list[str] = []
    previous = {int(row["task_id"]): row for row in prior_plan.progress_snapshot if "task_id" in row}
    current = {int(row["task_id"]): row for row in current_snapshot if "task_id" in row}

    if not previous:
        changes.append(
            f"Plan #{prior_plan.id} has no saved progress snapshot; current task states are recorded for this revision."
        )
    for task_id, now in current.items():
        before = previous.get(task_id)
        title = str(now.get("title") or f"Task #{task_id}")
        if before is None:
            changes.append(f"Added since plan #{prior_plan.id}: {title}.")
            continue
        old_status = str(before.get("status", "todo"))
        new_status = str(now.get("status", "todo"))
        if old_status != new_status:
            label = {"in_progress": "started", "completed": "completed", "blocked": "blocked", "todo": "moved back to to do"}.get(new_status, new_status)
            changes.append(f"Recorded progress: {title} was {label} (previously {old_status.replace('_', ' ')}).")
        if bool(before.get("is_delayed")) != bool(now.get("is_delayed")) and bool(now.get("is_delayed")):
            changes.append(f"Marked delayed: {title}.")
        if before.get("deadline") != now.get("deadline"):
            old_deadline = before.get("deadline") or "no deadline"
            new_deadline = now.get("deadline") or "no deadline"
            changes.append(f"Deadline changed for {title}: {old_deadline} → {new_deadline}.")
        if before.get("dependencies") != now.get("dependencies"):
            changes.append(f"Dependency or blocker note changed for {title}.")

    for task_id, before in previous.items():
        if task_id not in current:
            changes.append(f"Task #{task_id} from the approved plan is no longer in the current task list.")

    today = date.today().isoformat()
    for now in current_snapshot:
        due = now.get("deadline")
        try:
            is_past_due = isinstance(due, str) and date.fromisoformat(due[:10]).isoformat() < today
        except ValueError:
            is_past_due = False
        if is_past_due and now.get("status") != "completed":
            title = str(now.get("title") or f"Task #{now['task_id']}")
            changes.append(f"Deadline is past for incomplete task: {title} (due {due[:10]}).")

    if available_minutes != prior_plan.available_minutes_snapshot:
        changes.append(
            f"Available working time changed from {prior_plan.available_minutes_snapshot} to {available_minutes} minutes."
        )
    if not changes:
        changes.append(
            f"No recorded task-state or deadline changes since plan #{prior_plan.id}; the proposal uses the latest tasks and goals."
        )
    return changes


def _explicit_dependency_ids(task: TaskOut, tasks_by_id: dict[int, TaskOut]) -> tuple[set[int], set[int]]:
    """Resolve only founder-entered task IDs or full task titles; never infer links."""
    text = task.dependencies.casefold()
    found = {
        int(match.group(1) or match.group(2))
        for match in re.finditer(r"#\s*(\d+)\b|\btask\s+#?\s*(\d+)\b", text)
    }
    unknown = found - set(tasks_by_id)
    resolved = found & set(tasks_by_id)
    for task_id, candidate in tasks_by_id.items():
        if task_id != task.id and candidate.title.casefold() in text:
            resolved.add(task_id)
    return resolved, unknown


def constrain_adaptive_plan(
    plan: AIPlanResponseSchema,
    tasks: list[TaskOut],
    available_minutes: int,
    prior_plan: PlanOut,
) -> AIPlanResponseSchema:
    """Keep IDs, completed work, explicit dependencies, and time budget consistent."""
    tasks_by_id = {task.id: task for task in tasks}
    active_ids = {task.id for task in tasks if task.status != "completed"}
    item_by_id = {item.task_id: item for item in plan.items}
    if set(item_by_id) != active_ids:
        missing = sorted(active_ids - set(item_by_id))
        extra = sorted(set(item_by_id) - active_ids)
        raise ValueError(f"Adaptive plan task coverage mismatch (missing={missing}, extra={extra}).")

    dependencies: dict[int, set[int]] = {}
    unknown_dependencies: dict[int, set[int]] = {}
    for task in tasks:
        if task.status == "completed":
            continue
        dependencies[task.id], unknown_dependencies[task.id] = _explicit_dependency_ids(task, tasks_by_id)

    pending = set(active_ids)
    rank = {item.task_id: item.suggested_order for item in plan.items}
    ordered_ids: list[int] = []
    cyclic_ids: set[int] = set()
    while pending:
        ready = [
            task_id for task_id in pending
            if not ((dependencies[task_id] & pending) - {task_id})
        ]
        if not ready:
            cyclic_ids = set(pending)
            break
        chosen = min(ready, key=lambda task_id: (rank[task_id], task_id))
        ordered_ids.append(chosen)
        pending.remove(chosen)

    if cyclic_ids:
        ordered_ids.extend(sorted(cyclic_ids, key=lambda task_id: (rank[task_id], task_id)))

    blockers = list(plan.blockers)
    if cyclic_ids:
        labels = ", ".join(f"#{task_id}" for task_id in sorted(cyclic_ids))
        blockers.append(f"Explicit task dependencies contain a cycle among {labels}; those tasks were left unscheduled for review.")

    scheduled: set[int] = set()
    output: list[AIPlanItemSchema] = []
    elapsed = 0

    for task_id in ordered_ids:
        task = tasks_by_id[task_id]
        item = item_by_id[task_id]
        explanation = item.explanation.strip()
        deferred = item.is_deferred
        minutes = item.allocated_minutes

        if task.status == "blocked":
            deferred, minutes = True, 0
            explanation = f"Task is marked blocked by the founder; kept in the revision but not scheduled. {explanation}"
        elif task_id in cyclic_ids:
            deferred, minutes = True, 0
            explanation = f"Explicit dependency cycle needs founder review. {explanation}"
        elif unknown_dependencies[task_id]:
            deferred, minutes = True, 0
            missing_ids = ", ".join(f"#{value}" for value in sorted(unknown_dependencies[task_id]))
            explanation = f"Prerequisite task {missing_ids} is not in this workspace; left unscheduled. {explanation}"
            blockers.append(f"{task.title} references prerequisite {missing_ids}, which is not in the current task list.")
        elif any(
            dependency in tasks_by_id
            and tasks_by_id[dependency].status != "completed"
            and dependency not in scheduled
            for dependency in dependencies[task_id]
        ):
            deferred, minutes = True, 0
            explanation = f"A named prerequisite is blocked, deferred, or not scheduled within today's time. {explanation}"
        elif deferred or minutes == 0:
            deferred, minutes = True, 0
        elif elapsed + minutes > available_minutes:
            deferred, minutes = True, 0
            explanation = f"Deferred to stay within the {available_minutes}-minute working-time limit. {explanation}"
        else:
            elapsed += minutes
            scheduled.add(task_id)

        output.append(item.model_copy(update={
            "suggested_order": len(output) + 1,
            "allocated_minutes": minutes,
            "is_deferred": deferred,
            "explanation": explanation[:500],
        }))

    # Completed tasks from the current founder task list remain visible in the revision,
    # but never consume time or become active work again.
    for task in tasks:
        if task.status == "completed":
            output.append(AIPlanItemSchema(
                task_id=task.id,
                suggested_order=len(output) + 1,
                allocated_minutes=0,
                explanation="Already marked completed in the task record; retained for context and not scheduled.",
                is_deferred=False,
            ))

    clarifications = list(plan.clarifications)
    if any(task.dependencies.strip() for task in tasks) and not any(dependencies.values()):
        clarifications.append(
            "Dependency notes without a task ID or exact task title are treated as founder context, not verified task links."
        )
    return plan.model_copy(update={
        "items": output,
        "blockers": list(dict.fromkeys(blockers)),
        "clarifications": list(dict.fromkeys(clarifications)),
    })
