"""NextStep FastAPI application entrypoint."""

from pathlib import Path

from fastapi import Depends, FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.exception_handlers import request_validation_exception_handler
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, JSONResponse
from fastapi.staticfiles import StaticFiles

from . import auth, telegram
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

    @app.exception_handler(RequestValidationError)
    async def validation_error(request: Request, exc: RequestValidationError):
        if request.url.path.startswith("/api/auth/"):
            return JSONResponse({"detail": "Check the email and password."}, status_code=422)
        return await request_validation_exception_handler(request, exc)

    @app.middleware("http")
    async def secure_response(request: Request, call_next):
        response = await call_next(request)
        response.headers["Cache-Control"] = "no-store"
        response.headers["X-Content-Type-Options"] = "nosniff"
        response.headers["X-Frame-Options"] = "DENY"
        return response

    app.include_router(auth.router)
    app.include_router(telegram.hooks)
    app.include_router(telegram.router, dependencies=[Depends(auth.protect_workspace)])
    for module in (founders, goals, tasks, plans, knowledge, assistants, workflows, demo):
        app.include_router(module.router, dependencies=[Depends(auth.protect_workspace)])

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
            # Only StaticFiles above resolves client-supplied paths.
            if full_path.startswith("api/"):
                return JSONResponse({"detail": "Not found."}, status_code=404)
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
