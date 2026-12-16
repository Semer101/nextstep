"""NextStep FastAPI application entrypoint."""

from pathlib import Path

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles

from .config import Settings, get_settings
from .database import init_db
from .routes import assistants, demo, founders, goals, knowledge, plans, tasks, workflows


def create_app(settings: Settings | None = None) -> FastAPI:
    """Build and configure the FastAPI application."""
    cfg = settings or get_settings()
    init_db(cfg.db_path)

    app = FastAPI(
        title="NextStep API",
        description="AI-powered planning assistant for early-stage founders with mandatory human approval.",
        version="0.1.0",
    )
    app.state.settings = cfg
    app.state.ai_provider_override = None

    app.add_middleware(
        CORSMiddleware,
        allow_origins=cfg.cors_origins,
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    app.include_router(founders.router)
    app.include_router(goals.router)
    app.include_router(tasks.router)
    app.include_router(plans.router)
    app.include_router(knowledge.router)
    app.include_router(assistants.router)
    app.include_router(workflows.router)
    app.include_router(demo.router)

    @app.get("/api/health")
    def health() -> dict[str, str]:
        model = cfg.ollama_model if cfg.ai_provider == "ollama" else cfg.openai_model
        return {
            "status": "ok",
            "ai_provider": cfg.ai_provider,
            "ai_model": model,
        }

    frontend_dist = _resolve_frontend_dist(cfg)
    if frontend_dist is not None:
        app.mount("/assets", StaticFiles(directory=frontend_dist / "assets"), name="assets")

        @app.get("/{full_path:path}", include_in_schema=False)
        def serve_frontend(full_path: str):
            candidate = frontend_dist / full_path
            if full_path and candidate.is_file():
                return FileResponse(candidate)
            return FileResponse(frontend_dist / "index.html")

    return app


def _resolve_frontend_dist(settings: Settings) -> Path | None:
    """Locate the built frontend directory, if present."""
    candidates: list[Path] = []
    if settings.frontend_dist:
        candidates.append(Path(settings.frontend_dist))
    candidates.append(Path(__file__).resolve().parents[2] / "frontend" / "dist")
    for candidate in candidates:
        if (candidate / "index.html").is_file():
            return candidate
    return None


app = create_app()
