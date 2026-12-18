# NextStep Architecture

## System Overview

NextStep is a lightweight Founder Operating System that separates presentation (React + TypeScript SPA), identity and business rules (FastAPI + SQLite), and modular AI assistants (shared `SharedAIService` + pluggable model provider + Pydantic validation). Every AI output passes through a **server-enforced human approval checkpoint** before it can take effect, and every founder workspace is scoped to an authenticated account.

## Architecture Diagram

```mermaid
flowchart TB
    subgraph Client["Browser — React + TypeScript + Tailwind SPA"]
        UI["Founder OS UI<br/>AuthGate → Command Center · Tasks & Goals<br/>AI Assistants · Knowledge Base · Workflows<br/>Progress · Founder Setup"]
    end

    subgraph Backend["FastAPI Backend (single process)"]
        direction TB
        Auth["Auth layer (auth.py)<br/>Argon2id passwords · SHA-256 session tokens<br/>__Host- cookies · CSRF · login throttling"]
        Guard["Ownership guard<br/>ownership table → every workspace route<br/>validates founder_id / task_id / plan_id / ..."]
        Routes["API Routers<br/>auth · founders · goals · tasks · plans<br/>knowledge · assistants · market · workflows<br/>demo · telegram"]
        Shared["SharedAIService<br/>JSON extraction · Pydantic schema validation<br/>1 corrective retry"]
        Assistants["Assistants<br/>Planning (+adaptive replan) · Research<br/>Writing · Market research"]
        ExecLayer["WorkflowExecutionService<br/>LocalWorkflowExecutor<br/>Optional N8nWebhookProvider"]
        Telegram["Telegram module<br/>webhook (secret header) · link codes<br/>commands · notification scheduler"]
        Search["Search client (market.py)<br/>Brave or Tavily · fixed HTTPS endpoint<br/>quota · excerpt-bound quote verification"]
    end

    subgraph Data["SQLite (nextstep.db — 19 tables)"]
        DB[("founders · accounts · ownership<br/>auth_sessions · auth_attempts<br/>market_requests<br/>telegram_tokens · telegram_links<br/>telegram_updates · telegram_deliveries<br/>tasks · goals · plans · plan_items<br/>planning_sessions · knowledge_documents<br/>workflow_definitions · workflow_executions<br/>assistant_drafts")]
    end

    subgraph AI["Runtime AI Provider (env-configured)"]
        Ollama["OllamaProvider (default)<br/>qwen2.5:3b · open-weight Apache 2.0<br/>http://localhost:11434 — free, local"]
        Cloud["OpenAICompatibleProvider (optional)<br/>OPENAI_BASE_URL / KEY / MODEL<br/>Render default: Groq free tier<br/>openai/gpt-oss-120b"]
    end

    subgraph External["External services (all optional)"]
        N8N["Self-hosted n8n<br/>N8N_WEBHOOK_URL only<br/>approved executions only"]
        TG["Telegram Bot API<br/>webhook + sendMessage"]
        TV["Web search APIs (optional)<br/>Tavily (default), Serper, or Brave"]
    end

    UI -->|"REST JSON /api/*<br/>session cookie + CSRF header"| Routes
    Routes --> Auth
    Auth --> Guard
    Guard --> DB
    Routes --> Shared
    Shared --> Assistants
    Assistants -->|"generate_json()"| Ollama
    Assistants -->|"generate_json()"| Cloud
    Assistants --> Search
    Search --> TV
    Routes --> ExecLayer
    ExecLayer -->|"writes KB docs / drafts / history"| DB
    ExecLayer -.->|"only if APPROVED + version match"| N8N
    Telegram --> TG
    Telegram --> DB
```

### Request flows

1. **Auth:** `POST /api/auth/register|login` → Argon2id verify → SHA-256-hashed session token in a `__Host-` HttpOnly cookie + CSRF token → every workspace route checks the session and `ownership` row for the requested founder/resource.
2. **Plan generation:** `POST /api/founders/{id}/plans/generate` → provider call (1–2 attempts) → schema + task-ID validation → persisted as `plans.status='proposed'` → founder reviews in **Workflows → Plan Review** → `approve`/`reject`.
3. **Adaptive replanning:** `POST /api/founders/{id}/plans/replan` → snapshots current task progress → provider call → deterministic constraint check (task coverage, dependency ordering, blocked/deferred rules, time budget) → `proposed` revision with `revision_number`/`change_summary`/`progress_snapshot`. The prior approved plan stays active until the revision is approved; a `409` guards against stale state.
4. **Research / Writing:** `POST .../assistants/{research|writing}` → provider call → validated JSON → `workflow_executions.status='PROPOSED'` → review → `approve` → `execute` → `LocalWorkflowExecutor` writes a Knowledge Base doc or draft.
5. **Market research:** `POST .../assistants/market` → quota check → web search via Tavily, Serper, or Brave (fixed HTTPS endpoint, no redirects, 12s timeout) → excerpts + model commentary → quote verification (each AI "quote" must verbatim-match a sentence in a retrieved excerpt) → `PROPOSED` report. `POST .../market/{id}/actions` converts a saved report's experiment/next step into a task or goal proposal that re-enters the normal approval lifecycle.
6. **Telegram:** webhook verifies `X-Telegram-Bot-Api-Secret-Token`, private-chat + sender checks, update-ID dedup; `/start CODE` links a chat to a founder via a 5-minute single-use hashed code. An external scheduler POSTs `/api/telegram/schedule` with a Bearer secret for daily notifications.
7. **Optional n8n:** only `workflow_key='external_webhook_action'` executions that are `APPROVED` with `approved_version == proposal_version` are dispatched to `N8N_WEBHOOK_URL`.

## Assistants (Shared AI Service)

All assistants share `SharedAIService` (`backend/app/ai/service.py`) and the `AIPlannerProvider` abstraction (`backend/app/ai/provider.py`):

1. **Planning Assistant** (`backend/app/ai/planner.py` + `prompt.py`): organizes tasks by dependencies, deadlines, importance, urgency, and available minutes; rejects unknown/duplicate/completed task IDs. Adaptive revisions add deterministic progress constraints (`constrain_adaptive_plan`).
2. **Research Assistant** (`backend/app/ai/research_assistant.py`): synthesizes founder-supplied notes and referenced KB docs into facts / interpretations / assumptions / next steps. No web browsing.
3. **Writing Assistant** (`backend/app/ai/writing_assistant.py`): drafts launch checklists, outreach emails, social plans, briefs, interview scripts.
4. **Market Research** (`backend/app/ai/market.py`): the only assistant that retrieves external data — via Brave or Tavily, server-side key, with citation verification as described above.

## Approval Lifecycles

**Plans:** `proposed → approved | rejected`; `approved → superseded` when a newer plan (or approved revision) replaces it.

- `generate`/`replan` always persist `status='proposed'`; approve/reject UPDATEs are conditional on `status` + `proposal_version` (optimistic concurrency).
- Only `proposed` plans accept item edits; edits bump `proposal_version` and require re-approval.
- Approving a plan supersedes other `proposed`/`approved` plans for that founder.

**Workflows:** `PROPOSED → APPROVED | REJECTED → EXECUTED | FAILED`

- Assistant invocations create executions with `proposal_version=1`, `status='PROPOSED'`.
- `PATCH` increments `proposal_version`, resets `status='PROPOSED'`, clears `approved_version`.
- `execute` requires `status='APPROVED'` **and** `approved_version == proposal_version`; provider failures mark `FAILED` in a committed transaction.

## Authentication & Isolation

- Argon2id password hashing; session tokens are SHA-256-hashed at rest; `__Host-` prefix requires HTTPS + no Domain.
- Login/register throttling: 40 attempts/IP + 8/email per 10 min; dummy-hash comparison equalizes timing.
- CSRF: mutating requests require `X-CSRF-Token` matching the session; `sec-fetch-site` checked.
- `ownership(founder_id, account_id)` links profiles to accounts; `protect_workspace` validates every resource ID in the path against ownership — `404` (not `403`) for unowned resources to avoid enumeration.
- Legacy founders without ownership rows are invisible to all accounts (no auto-claim).

## Data Model (SQLite — `backend/app/database.py`)

19 tables: `founders`, `accounts`, `ownership`, `auth_sessions`, `auth_attempts`, `market_requests`, `telegram_tokens`, `telegram_links`, `telegram_updates`, `telegram_deliveries`, `tasks`, `goals`, `plans`, `plan_items`, `planning_sessions`, `knowledge_documents`, `workflow_definitions`, `workflow_executions`, `assistant_drafts`.

Schema init is additive and repeatable: `CREATE TABLE IF NOT EXISTS`, guarded `ALTER TABLE` for new columns (`is_delayed`, `revision_number`, `revision_of_plan_id`, `change_summary_json`, `progress_snapshot_json`), `INSERT OR IGNORE` seeds.

## Deployment

- **Local:** Vite dev server (`:5173`) proxies `/api` to FastAPI (`:8000`); or FastAPI serves `frontend/dist` directly.
- **Render:** `render.yaml` — one web service builds frontend + backend, runs uvicorn with `--proxy-headers --forwarded-allow-ips "*"` (Render edge proxy; required for correct client IPs in throttling and secure-cookie scheme detection). AI provider is `openai_compatible` pointed at **Groq's free tier** (`api.groq.com/openai/v1`, `openai/gpt-oss-120b`); `OPENAI_API_KEY` must be a Groq key (Ollama can't run on Render). Free tier = ephemeral SQLite + cold starts.
- **Telegram scheduler:** no in-process worker; an external cron must POST `/api/telegram/schedule` every ~5 min with the Bearer secret (see TELEGRAM.md).

## External Integrations Evaluation

- **n8n (Optional):** SUL v1.0 license (free self-hosted; SaaS resale prohibited). Optional `N8nWebhookProvider` behind `AutomationProvider`; core works standalone.
- **Tavily / Serper / Brave Search:** hosted search APIs; keys server-side only; used solely by Market Research. `NEXTSTEP_SEARCH_PROVIDER` selects one.
- **Telegram Bot API:** official bot platform; webhook + scheduler pattern, no polling worker.
- **Flowise:** excluded (archived repo). **CRM:** deferred; `knowledge_documents` (`customer_discovery`) prepares for a future integration.
