# Automated Test Report — NextStep

**Date:** 2026-02 (post-integration, verified on the final merged tree)  
**Environment:** Windows, Python 3.13.7, Node v22+, npm

---

## 1. Testing Frameworks & Configuration

- **Backend:** `pytest` + `pytest-cov` + FastAPI `TestClient`, isolated temporary SQLite databases per test.
- **Frontend Unit & Component:** `vitest` + `@testing-library/react` + `jsdom`.
- **End-to-End (E2E):** `@playwright/test` with Chromium headless (Vite `:15173` + FastAPI `:18000` + isolated temp SQLite DB).

---

## 2. Backend Test Results

**Command:** `backend\.venv\Scripts\pytest.exe backend\tests -q --cov=backend/app`

- **Collected / Passed:** 125 / 125
- **Failed / Skipped:** 0 / 0
- **Overall Backend Coverage:** **92%** (2,044 statements, 158 missed)

### Backend Test Modules

| Module | Scope |
| --- | --- |
| `test_foundation.py` | Health check, founder lifecycle, demo seed |
| `test_auth.py` | Registration, login, session restore/logout, CSRF, throttling, ownership isolation, `is_demo` scoping |
| `test_founders.py` / `test_goals.py` / `test_tasks.py` | CRUD, validation, founder isolation, `expected_updated_at` conflict handling |
| `test_ai_planner.py` | Valid/invalid AI JSON, retries, 503/502 handling, timeouts |
| `test_adaptive_planning.py` | Replan revisions, progress snapshots, constraint enforcement, stale-state 409s |
| `test_plan_approval.py` | `PROPOSED → APPROVED/REJECTED → SUPERSEDED`, conditional updates |
| `test_research_assistant.py` / `test_writing_assistant.py` | Fact separation, source preservation, all draft types, retry |
| `test_market.py` | search-provider quota, quote verification, prompt-injection screening, report/action lifecycle, approved-plan immutability |
| `test_telegram.py` | Webhook secret auth, private-chat/sender checks, link codes, scheduler bearer auth, delivery dedup |
| `test_knowledge.py` | KB CRUD, search, filters, isolation |
| `test_workflows.py` / `test_workflow_approval_security.py` | Definitions, n8n dispatch, unapproved/rejected/version-mismatch/replay blocks |
| `test_time_saved.py` | Baseline vs. assisted sessions, missing-data guard |
| `test_api_validation.py` | Malformed JSON, 405s, no secret/DB path leaks |
| `test_database.py` | Schema, foreign-key cascade, transaction rollback, migration repeatability |
| `test_founder_os.py` / `test_demo_seed.py` | Integrated flows; demo idempotency + per-account reset isolation |

---

## 3. Frontend Test Results (Vitest)

**Command:** `cd frontend; npm test`

- **Test Files:** 5 passed
- **Tests:** 16 / 16 passed, 0 failed
- Covers API client (auth/CSRF headers), shared components, pages, market research UI, Telegram panel.

---

## 4. Frontend Production Build

**Command:** `cd frontend; npm run build` (`tsc -b && vite build`)

- **Result:** Passed — 0 TypeScript errors; `dist/assets/index-*.js` ≈ 267 kB (74 kB gzip), CSS ≈ 26 kB.

---

## 5. End-to-End Test Results (Playwright)

**Command:** `cd frontend; npm run test:e2e`

- **Tests:** 6 / 6 passed (~23s, Chromium headless)
- Specs: `founder-journey` (setup → goal/task → KB search → progress; demo + plan generation; session persistence/logout) and `market` (supplied-material fallback, workspace switching, auth-gated demo isolation between two visitors).
- Live FastAPI + SQLite + Vite; AI plan generation intercepted with deterministic JSON.

---

## 6. Migration Verification

- `init_db` run twice against a **real pre-integration database** (11 tables, no revision columns): all 19 tables created, `is_delayed` + `revision_number`/`revision_of_plan_id`/`change_summary_json`/`progress_snapshot_json` columns added via guarded `ALTER TABLE`, existing founder/task rows preserved, second run is a no-op.

---

## 7. Tests Requiring Real External Services (Not Executed Live)

- **Live Ollama/OpenAI inference** — providers are mocked in tests; prompts/schemas are exercised, real model output is not.
- **Live web search (Brave/Tavily)** — HTTP layer mocked; quote-verification logic tested against controlled excerpts.
- **Live Telegram webhook/delivery** — Bot API HTTP calls intercepted; real chat delivery untested.
- **Live n8n webhook** — `httpx` mocked.

A staging pass with fictional data is recommended before judges arrive (see SETUP.md §7).
