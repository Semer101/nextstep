"""Shared AI service used by NextStep's focused assistants."""

import json
import re
import time
from typing import Optional, Type, TypeVar

from pydantic import BaseModel, ValidationError

from .provider import AIPlannerProvider, AIResponseMalformedError

TModel = TypeVar("TModel", bound=BaseModel)


def extract_json_object(raw_text: str) -> str:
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


class SharedAIService:
    """Shared structured-output runner with validation and corrective retry."""

    def __init__(self, provider: AIPlannerProvider) -> None:
        self.provider = provider

    def run_structured(
        self,
        system_prompt: str,
        user_prompt: str,
        schema_cls: Type[TModel],
        max_retries: int = 1,
    ) -> tuple[TModel, int]:
        started = time.perf_counter()
        last_error: Optional[str] = None

        for attempt in range(max_retries + 1):
            prompt_to_send = user_prompt
            if attempt > 0 and last_error:
                prompt_to_send = (
                    f"{user_prompt}\n\n"
                    f"PREVIOUS_OUTPUT_ERROR: {last_error}\n"
                    "Return ONLY valid JSON strictly matching the required schema."
                )

            raw_output = self.provider.generate_json(system_prompt, prompt_to_send)
            try:
                json_str = extract_json_object(raw_output)
                parsed = json.loads(json_str)
                validated = schema_cls.model_validate(parsed)
                elapsed_ms = int((time.perf_counter() - started) * 1000)
                return validated, elapsed_ms
            except (json.JSONDecodeError, ValidationError, ValueError) as exc:
                last_error = str(exc)

        raise AIResponseMalformedError(
            f"AI assistant failed schema validation after {max_retries + 1} attempts. "
            f"Last error: {last_error}"
        )
