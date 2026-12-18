"""Structured AI planning workflow with validation and retry handling."""

import json
import re
import time
from typing import Optional

from pydantic import ValidationError

from ..models import AIPlanResponseSchema, FounderOut, GoalOut, PlanOut, TaskOut
from .prompt import SYSTEM_PROMPT, build_adaptive_planning_prompt, build_planning_prompt
from .provider import AIPlannerProvider, AIResponseMalformedError


def _extract_json_object(raw_text: str) -> str:
    """Strip optional markdown code fences and locate the JSON object."""
    cleaned = raw_text.strip()
    fence_match = re.search(r"```(?:json)?\s*(\{.*\})\s*```", cleaned, re.DOTALL)
    if fence_match:
        return fence_match.group(1).strip()
    start = cleaned.find("{")
    end = cleaned.rfind("}")
    if start != -1 and end != -1 and end > start:
        return cleaned[start : end + 1]
    return cleaned


def _validate_plan_semantics(
    plan: AIPlanResponseSchema,
    valid_task_ids: set[int],
) -> AIPlanResponseSchema:
    """Verify every referenced task_id belongs to the founder's active tasks and normalize order."""
    seen_ids: set[int] = set()
    normalized_items = []
    for idx, item in enumerate(sorted(plan.items, key=lambda x: x.suggested_order), start=1):
        if item.task_id not in valid_task_ids:
            raise ValueError(f"AI output referenced unknown or completed task_id={item.task_id}.")
        if item.task_id in seen_ids:
            raise ValueError(f"AI output duplicated task_id={item.task_id}.")
        seen_ids.add(item.task_id)
        normalized_items.append(item.model_copy(update={"suggested_order": idx}))

    return plan.model_copy(update={"items": normalized_items})


def generate_validated_plan(
    provider: AIPlannerProvider,
    founder: FounderOut,
    tasks: list[TaskOut],
    available_minutes: int,
    context_note: Optional[str] = None,
    max_retries: int = 1,
    prior_plan: Optional[PlanOut] = None,
    goals: Optional[list[GoalOut]] = None,
) -> tuple[AIPlanResponseSchema, int]:
    """
    Execute the structured AI planning workflow:
    Input -> Analyze -> Prioritize -> Schedule -> Explain.
    Returns (validated_plan, duration_ms).
    """
    active_tasks = [t for t in tasks if t.status != "completed"]
    if not active_tasks:
        raise ValueError("Cannot generate a plan when there are no active (non-completed) tasks.")

    valid_task_ids = {t.id for t in active_tasks}
    if prior_plan:
        user_prompt = build_adaptive_planning_prompt(
            founder=founder,
            tasks=tasks,
            goals=goals or [],
            approved_plan=prior_plan,
            available_minutes=available_minutes,
            context_note=context_note,
        )
    else:
        user_prompt = build_planning_prompt(founder, active_tasks, available_minutes, context_note)

    started = time.perf_counter()
    last_error: Optional[str] = None

    for attempt in range(max_retries + 1):
        prompt_to_send = user_prompt
        if attempt > 0 and last_error:
            prompt_to_send = (
                f"{user_prompt}\n\n"
                f"PREVIOUS_OUTPUT_ERROR: {last_error}\n"
                f"Fix the JSON so it strictly matches the schema and only uses task_ids {sorted(valid_task_ids)}."
            )

        raw_output = provider.generate_json(SYSTEM_PROMPT, prompt_to_send)
        try:
            json_str = _extract_json_object(raw_output)
            parsed = json.loads(json_str)
            validated = AIPlanResponseSchema.model_validate(parsed)
            final_plan = _validate_plan_semantics(validated, valid_task_ids)
            elapsed_ms = int((time.perf_counter() - started) * 1000)
            return final_plan, elapsed_ms
        except (json.JSONDecodeError, ValidationError, ValueError) as exc:
            last_error = str(exc)

    raise AIResponseMalformedError(
        f"AI planner failed validation after {max_retries + 1} attempts. Last error: {last_error}"
    )
