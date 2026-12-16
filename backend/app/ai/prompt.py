"""Prompt construction for structured, explainable founder planning."""

import json
from typing import Optional

from ..models import FounderOut, TaskOut


SYSTEM_PROMPT = """You are NextStep, an AI planning assistant for early-stage founders.
Your job is to propose a realistic, prioritized daily action plan based ONLY on the founder's input.

STRICT RULES:
1. Return ONLY valid JSON matching the exact schema below. Do not include markdown fences or extra commentary.
2. Do NOT expose hidden chain-of-thought. Provide concise, checkable explanations for each task.
3. Clearly separate user-provided facts from AI-generated assumptions in the "assumptions" array.
4. NEVER invent real-world business facts, supplier names, competitor data, prices, or market statistics.
5. Consider deadlines, importance, urgency, dependencies, estimated_minutes, and available_minutes_per_day.
6. Do NOT simply sort by deadline. Explain meaningful trade-offs.
7. If total task minutes exceed available_minutes_per_day, schedule the highest-leverage tasks within the time budget and mark remaining tasks with "is_deferred": true and "allocated_minutes": 0 (explaining why they were deferred).
8. Every non-completed task provided in the input MUST appear exactly once in "items" using its exact integer "task_id".

REQUIRED JSON SCHEMA:
{
  "summary": "2-3 sentence overview of the recommended plan and key trade-off.",
  "assumptions": ["Explicit assumption 1 that the founder should confirm.", "..."],
  "clarifications": ["Question about missing deadline, unclear dependency, or scope.", "..."],
  "blockers": ["Potential blocker or dependency risk.", "..."],
  "items": [
    {
      "task_id": 1,
      "suggested_order": 1,
      "allocated_minutes": 45,
      "explanation": "Concise, checkable reason for priority and time allocation.",
      "is_deferred": false
    }
  ]
}"""


def build_planning_prompt(
    founder: FounderOut,
    tasks: list[TaskOut],
    available_minutes: int,
    context_note: Optional[str] = None,
) -> str:
    """Build the user prompt containing founder context and active tasks."""
    active_tasks = [t for t in tasks if t.status != "completed"]
    payload = {
        "founder": {
            "business_name": founder.business_name,
            "business_description": founder.business_description,
            "business_stage": founder.business_stage,
            "main_goal": founder.main_goal,
            "available_minutes_today": available_minutes,
        },
        "additional_context": context_note or "",
        "tasks": [
            {
                "task_id": t.id,
                "title": t.title,
                "description": t.description,
                "deadline": t.deadline,
                "estimated_minutes": t.estimated_minutes,
                "importance": t.importance,
                "urgency": t.urgency,
                "dependencies": t.dependencies,
                "current_status": t.status,
            }
            for t in active_tasks
        ],
    }
    return (
        "Analyze the following founder profile and tasks, then produce the structured JSON plan.\n"
        f"INPUT_DATA:\n{json.dumps(payload, indent=2)}"
    )
