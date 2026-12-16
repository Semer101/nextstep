"""Configurable AI model provider abstraction (Ollama by default)."""

from abc import ABC, abstractmethod
import httpx

from ..config import Settings


class AIProviderError(Exception):
    """Base error for AI provider failures."""


class AIProviderUnavailableError(AIProviderError):
    """Raised when the configured local AI runtime is unreachable or model is missing."""


class AIResponseMalformedError(AIProviderError):
    """Raised when the AI model returns invalid or unparseable output."""


class AIPlannerProvider(ABC):
    """Abstract interface for free/open-weight planning model providers."""

    provider_name: str
    model_name: str

    @abstractmethod
    def generate_json(self, system_prompt: str, user_prompt: str) -> str:
        """Send prompts to the model and return raw text (expected to be JSON)."""


class OllamaProvider(AIPlannerProvider):
    """Local Ollama provider using /api/chat with JSON format mode."""

    def __init__(self, base_url: str, model: str, timeout_seconds: float = 90.0) -> None:
        self.provider_name = "ollama"
        self.model_name = model
        self.base_url = base_url.rstrip("/")
        self.timeout_seconds = timeout_seconds

    def generate_json(self, system_prompt: str, user_prompt: str) -> str:
        url = f"{self.base_url}/api/chat"
        payload = {
            "model": self.model_name,
            "stream": False,
            "format": "json",
            "options": {
                "temperature": 0.2,
            },
            "messages": [
                {"role": "system", "content": system_prompt},
                {"role": "user", "content": user_prompt},
            ],
        }
        try:
            with httpx.Client(timeout=self.timeout_seconds) as client:
                response = client.post(url, json=payload)
        except httpx.ConnectError as exc:
            raise AIProviderUnavailableError(
                f"Cannot connect to local Ollama server at {self.base_url}. "
                f"Start Ollama ('ollama serve') and ensure model '{self.model_name}' is pulled "
                f"('ollama pull {self.model_name}')."
            ) from exc
        except httpx.TimeoutException as exc:
            raise AIProviderUnavailableError(
                f"Ollama request timed out after {self.timeout_seconds}s for model '{self.model_name}'."
            ) from exc
        except httpx.HTTPError as exc:
            raise AIProviderUnavailableError(f"Ollama HTTP error: {exc}") from exc

        if response.status_code == 404:
            raise AIProviderUnavailableError(
                f"Ollama model '{self.model_name}' not found at {self.base_url}. "
                f"Pull it locally with: ollama pull {self.model_name}"
            )
        if response.status_code >= 400:
            raise AIProviderUnavailableError(
                f"Ollama returned status {response.status_code}: {response.text[:300]}"
            )

        try:
            data = response.json()
            content = data["message"]["content"]
        except (ValueError, KeyError, TypeError) as exc:
            raise AIResponseMalformedError(
                f"Unexpected Ollama response envelope: {response.text[:300]}"
            ) from exc

        if not isinstance(content, str) or not content.strip():
            raise AIResponseMalformedError("Ollama returned an empty message content.")
        return content


class OpenAICompatibleProvider(AIPlannerProvider):
    """OpenAI-compatible chat completions provider (OpenAI, OpenRouter, Groq, etc.)."""

    def __init__(
        self,
        base_url: str,
        api_key: str,
        model: str,
        timeout_seconds: float = 90.0,
    ) -> None:
        self.provider_name = "openai_compatible"
        self.model_name = model
        self.base_url = base_url.rstrip("/")
        self.api_key = api_key
        self.timeout_seconds = timeout_seconds

    def generate_json(self, system_prompt: str, user_prompt: str) -> str:
        url = f"{self.base_url}/chat/completions"
        payload = {
            "model": self.model_name,
            "temperature": 0.2,
            "response_format": {"type": "json_object"},
            "messages": [
                {"role": "system", "content": system_prompt},
                {"role": "user", "content": user_prompt},
            ],
        }
        headers = {"Content-Type": "application/json"}
        if self.api_key:
            headers["Authorization"] = f"Bearer {self.api_key}"
        try:
            with httpx.Client(timeout=self.timeout_seconds) as client:
                response = client.post(url, json=payload, headers=headers)
        except httpx.ConnectError as exc:
            raise AIProviderUnavailableError(
                f"Cannot connect to AI provider at {self.base_url}."
            ) from exc
        except httpx.TimeoutException as exc:
            raise AIProviderUnavailableError(
                f"AI provider request timed out after {self.timeout_seconds}s for model '{self.model_name}'."
            ) from exc
        except httpx.HTTPError as exc:
            raise AIProviderUnavailableError(f"AI provider HTTP error: {exc}") from exc

        if response.status_code in (401, 403):
            raise AIProviderUnavailableError(
                f"AI provider authentication failed (status {response.status_code}). "
                "Check OPENAI_API_KEY."
            )
        if response.status_code == 404:
            raise AIProviderUnavailableError(
                f"AI model '{self.model_name}' not found at {self.base_url}."
            )
        if response.status_code >= 400:
            raise AIProviderUnavailableError(
                f"AI provider returned status {response.status_code}: {response.text[:300]}"
            )

        try:
            data = response.json()
            content = data["choices"][0]["message"]["content"]
        except (ValueError, KeyError, TypeError, IndexError) as exc:
            raise AIResponseMalformedError(
                f"Unexpected AI provider response envelope: {response.text[:300]}"
            ) from exc

        if not isinstance(content, str) or not content.strip():
            raise AIResponseMalformedError("AI provider returned an empty message content.")
        return content


def build_ai_provider(settings: Settings) -> AIPlannerProvider:
    """Factory returning the configured free/open-weight AI provider."""
    if settings.ai_provider == "ollama":
        return OllamaProvider(
            base_url=settings.ollama_base_url,
            model=settings.ollama_model,
            timeout_seconds=settings.ai_timeout_seconds,
        )
    if settings.ai_provider in ("openai", "openai_compatible"):
        if not settings.openai_model:
            raise AIProviderUnavailableError(
                "NEXTSTEP_AI_PROVIDER is 'openai_compatible' but OPENAI_MODEL is not set."
            )
        return OpenAICompatibleProvider(
            base_url=settings.openai_base_url,
            api_key=settings.openai_api_key,
            model=settings.openai_model,
            timeout_seconds=settings.ai_timeout_seconds,
        )
    raise AIProviderUnavailableError(
        f"Unsupported AI provider '{settings.ai_provider}'. "
        "Supported providers: ollama, openai_compatible."
    )
