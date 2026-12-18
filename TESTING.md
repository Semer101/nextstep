# Automated Testing Guide — NextStep

All tests use isolated temporary databases, deterministic mock AI/search/Telegram providers, and mocked external webhooks. No paid API credits, Ollama, n8n, or Telegram credentials are required for the automated suite.

Current suite: **121 backend tests** (pytest), **16 frontend tests** (Vitest), **6 Playwright E2E specs**. Coverage includes authentication/session/CSRF/throttling, founder data isolation, adaptive replanning constraints, plan/workflow approval security, market-research quote verification and quotas, Telegram webhook auth and scheduler authorization, and the existing founder OS flows.

## 1. Backend Tests (pytest + pytest-cov)

Run all backend tests:

```powershell
backend\.venv\Scripts\pytest.exe backend\tests -v
```

Run with coverage report:

```powershell
backend\.venv\Scripts\pytest.exe backend\tests -v --cov=backend/app --cov-report=term-missing
```

Run an individual backend test module (examples):

```powershell
backend\.venv\Scripts\pytest.exe backend\tests\test_workflow_approval_security.py -v
backend\.venv\Scripts\pytest.exe backend\tests\test_plan_approval.py -v
backend\.venv\Scripts\pytest.exe backend\tests\test_ai_planner.py -v
```

## 2. Frontend Unit & Component Tests (Vitest + React Testing Library)

Run all frontend tests once:

```powershell
cd frontend
npm test
```

Run frontend tests in watch mode:

```powershell
cd frontend
npm run test:watch
```

Run frontend TypeScript check & production build:

```powershell
cd frontend
npm run build
```

## 3. End-to-End Tests (Playwright)

1. Start the backend against an isolated temporary database:
   ```powershell
   $env:NEXTSTEP_DB_PATH="$env:TEMP\nextstep_e2e.db"
   backend\.venv\Scripts\uvicorn.exe app.main:app --app-dir backend --port 8000
   ```
2. Start the frontend dev server:
   ```powershell
   cd frontend
   npm run dev
   ```
3. Run Playwright E2E tests:
   ```powershell
   cd frontend
   npm run test:e2e
   ```

## Mocked vs. Real Local Services

- **Mocked in automated tests:** `AIPlannerProvider` (deterministic `StaticAIProvider` / failure stubs), search-provider HTTP calls, Telegram Bot API HTTP calls, `httpx.Client.post` for external n8n webhooks, and `fetch` in Vitest component tests. Auth tests use real Argon2id hashing against temp DBs.
- **Real local services exercised:** FastAPI routing, Pydantic v2 validation, SQLite schema/migrations/foreign keys/transactions, session cookie + CSRF enforcement, React component rendering, Vite production bundling, and (when running E2E) live FastAPI + SQLite + Chromium browser interactions including registration and workspace isolation.
