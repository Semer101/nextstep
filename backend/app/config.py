"""Application configuration loaded from environment variables."""

from dataclasses import dataclass, field
import os
from pathlib import Path


@dataclass(frozen=True)
class Settings:
    """Runtime settings for NextStep backend."""

    db_path: str
    ai_provider: str
    ollama_base_url: str
    ollama_model: str
    ai_timeout_seconds: float
    cors_origins: list[str]
    n8n_webhook_url: str = field(repr=False)
    n8n_timeout_seconds: float
    openai_base_url: str = "https://api.openai.com/v1"
    openai_api_key: str = field(default="", repr=False)
    openai_model: str = ""
    frontend_dist: str = ""
    tavily_api_key: str = field(default="", repr=False)
    search_provider: str = "tavily"
    brave_search_api_key: str = field(default="", repr=False)
    serper_api_key: str = field(default="", repr=False)
    telegram_bot_token: str = field(default="", repr=False)
    telegram_webhook_secret: str = field(default="", repr=False)
    scheduler_secret: str = field(default="", repr=False)
    telegram_username: str = ""


def get_settings() -> Settings:
    """Load settings from environment variables with sensible local defaults."""
    default_db = str(Path(__file__).resolve().parent.parent / "nextstep.db")
    raw_origins = os.getenv(
        "NEXTSTEP_CORS_ORIGINS",
        "http://localhost:5173,http://127.0.0.1:5173",
    )
    origins = [o.strip() for o in raw_origins.split(",") if o.strip()]
    return Settings(
        tavily_api_key=os.getenv("TAVILY_API_KEY", "").strip(),
        search_provider=os.getenv("NEXTSTEP_SEARCH_PROVIDER", "tavily").strip().lower(),
        brave_search_api_key=os.getenv("BRAVE_SEARCH_API_KEY", "").strip(),
        serper_api_key=os.getenv("SERPER_API_KEY", "").strip(),
        telegram_bot_token=os.getenv("TELEGRAM_BOT_TOKEN", "").strip(),
        telegram_webhook_secret=os.getenv("TELEGRAM_WEBHOOK_SECRET", "").strip(),
        scheduler_secret=os.getenv("SCHEDULER_SECRET", "").strip(),
        telegram_username=os.getenv("TELEGRAM_BOT_USERNAME", "").strip().lstrip("@"),
        db_path=os.getenv("NEXTSTEP_DB_PATH", default_db),
        ai_provider=os.getenv("NEXTSTEP_AI_PROVIDER", "ollama").lower(),
        ollama_base_url=os.getenv("OLLAMA_BASE_URL", "http://localhost:11434").rstrip("/"),
        ollama_model=os.getenv("OLLAMA_MODEL", "qwen2.5:3b"),
        ai_timeout_seconds=float(os.getenv("NEXTSTEP_AI_TIMEOUT_SECONDS", "90")),
        cors_origins=origins,
        n8n_webhook_url=os.getenv("N8N_WEBHOOK_URL", "").strip(),
        n8n_timeout_seconds=float(os.getenv("N8N_TIMEOUT_SECONDS", "15")),
        openai_base_url=os.getenv("OPENAI_BASE_URL", "https://api.openai.com/v1").rstrip("/"),
        openai_api_key=os.getenv("OPENAI_API_KEY", "").strip(),
        openai_model=os.getenv("OPENAI_MODEL", "").strip(),
        frontend_dist=os.getenv("NEXTSTEP_FRONTEND_DIST", "").strip(),
    )
