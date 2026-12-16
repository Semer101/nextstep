# NextStep Architecture

## System Overview

NextStep is a lightweight Founder Operating System that separates presentation (React + TypeScript SPA), business rules and persistence (FastAPI + SQLite), and modular AI assistants (shared `SharedAIService` + pluggable model provider + Pydantic validation). Every AI output passes through a **server-enforced human approval checkpoint** before it can take effect.

## Architecture Diagram

```mermaid
flowchart TB
    subgraph Client["Browser — React + TypeScript + Tailwind SPA"]
        UI["Founder OS UI<br/>Command Center · Tasks & Goals · AI Assistants<br/>Knowledge Base · Workflows · Progress"]
    end

    subgraph Backend["FastAPI Backend (single process)"]
        direction TB
        Routes["API Routers<br/>founders · goals · tasks · plans<br/>knowledge · assistants · workflows · demo"]
        Guard["Approval Guards (repository.py)<br/>proposed-only edits · version matching<br/>supersede-on-approve"]
        Shared["SharedAIService<br/>JSON extraction · Pydantic schema validation<br/>1 corrective retry"]
        Assistants["Three Assistants<br/>Planning · Research · Writing"]
        ExecLayer["WorkflowExecutionService<br/>LocalWorkflowExecutor<br/>Optional N8nWebhookProvider"]
    end

    subgraph Data["SQLite (nextstep.db)"]
        DB[("10 tables:<br/>founders · tasks · goals · plans · plan_items<br/>planning_sessions · knowledge_documents<br/>workflow_definitions · workflow_executions<br/>assistant_drafts")]
    end

    subgraph AI["Runtime AI Provider (env-configured)"]
        Ollama["OllamaProvider (default)<br/>qwen2.5:3b · open-weight Apache 2.0<br/>http://localhost:11434 — free, local"]
        Cloud["OpenAICompatibleProvider (optional)<br/>OPENAI_BASE_URL / KEY / MODEL<br/>e.g. gpt-4o-mini on Render"]
    end

    subgraph External["Optional External"]
        N8N["Self-hosted n8n<br/>N8N_WEBHOOK_URL only<br/>approved executions only"]
    end

    UI -->|"REST JSON /api/*"| Routes
    Routes --> Guard
    Guard --> DB
    Routes --> Shared
    Shared --> Assistants
    Assistants -->|"generate_json()"| Ollama
    Assistants -->|"generate_json()"| Cloud
    Routes --> ExecLayer
    ExecLayer -->|"writes KB docs / drafts / history"| DB
    ExecLayer -.->|"only if APPROVED + version match"| N8N
```

### Request flows

1. **Plan generation:** `POST /api/founders/{id}/plans/generate` → provider call (1–2 attempts) → schema + task-ID validation → persisted as `plans.status='proposed'` → founder reviews in **Workflows → Plan Review** → `approve`/`reject`.
2. **Research / Writing:** `POST .../assistants/{research|writing}` → provider call → validated JSON → persisted as `workflow_executions.status='PROPOSED'` → founder reviews assumptions → `approve` → `execute` → `LocalWorkflowExecutor` writes a Knowledge Base doc or an `assistant_drafts` row.
3. **Optional n8n:** only `workflow_key='external_webhook_action'` executions that are `APPROVED` with `approved_version == proposal_version` are dispatched to `N8N_WEBHOOK_URL`; otherwise the local executor handles everything.

## Three Focused Assistants (Shared AI Service)

All three assistants share `SharedAIService` (`backend/app/ai/service.py`) and the `AIPlannerProvider` abstraction (`backend/app/ai/provider.py`):

1. **Planning Assistant** (`backend/app/ai/planner.py` + `prompt.py`): Organizes tasks by dependencies, deadlines, importance, urgency, and available minutes. Extra semantic validation rejects unknown, duplicate, or completed task IDs.
2. **Research Assistant** (`backend/app/ai/research_assistant.py`): Synthesizes founder-supplied notes and referenced knowledge documents, separating founder-provided facts, external source facts (with `source_url`/`retrieved_at`), AI interpretations, and unverified assumptions. Performs no web browsing.
3. **Writing Assistant** (`backend/app/ai/writing_assistant.py`): Drafts launch checklists, outreach emails, social content plans, business briefs, and interview scripts with explicit assumptions and review notes.

## Plan Approval Lifecycle

`proposed → approved | rejected`, with `approved → superseded` when a newer plan is approved.

- `POST .../plans/generate` always persists `status='proposed'`; there is no auto-approve path.
- Only `proposed` plans accept item edits (`PUT /api/plans/{id}/items`) or approve/reject.
- `approve_plan` supersedes any other `approved` plan for the same founder.

## Workflow Approval Lifecycle (versioned)

`PENDING → PROPOSED → APPROVED | REJECTED → EXECUTED | FAILED`

- Assistant invocations create executions with `proposal_version=1`, `status='PROPOSED'`.
- `PATCH /api/workflows/executions/{id}` increments `proposal_version`, resets `status='PROPOSED'`, clears `approved_version` — edited proposals require re-approval.
- `POST .../execute` runs `execute_approved_workflow`, which blocks unless `status='APPROVED'` and `approved_version == proposal_version`.
- On provider failure the execution is marked `FAILED` in a committed transaction.

## External Integrations Evaluation

- **n8n (Optional):** Evaluated `n8n-io/n8n`. Core code is under the **Sustainable Use License (SUL) v1.0** (free for internal self-hosted use; SaaS resale/white-labeling prohibited; `.ee.` files require an Enterprise license). Implemented as an optional `N8nWebhookProvider` behind `AutomationProvider` so NextStep works standalone without n8n.
- **Flowise:** Excluded because its main GitHub repository is archived; AI workflows remain inside NextStep's own FastAPI backend.
- **CRM (Future):** Full CRM excluded from MVP; `knowledge_documents` (`customer_discovery` type) prepares structured discovery storage for optional future integration (e.g., Twenty CRM).

## AI Planning Workflow

`Input → Analyze → Prioritize → Schedule → Explain → Validate → Human Review → Approval`

1. **Input:** Founder profile, available minutes today, and non-completed tasks.
2. **Analyze:** Prompt instructs the model to identify deadlines, dependencies, blockers, and missing information without inventing external facts.
3. **Prioritize & Schedule:** Allocates minutes within `available_minutes_per_day` and marks overflow tasks `is_deferred: true`.
4. **Explain:** Produces concise per-task explanations plus explicit `assumptions`, `clarifications`, and `blockers`.
5. **Validate & Retry:** `AIPlanResponseSchema` (Pydantic) + task-ID semantics check. One corrective retry; then `502`/`503` — never persists or fakes a plan.
6. **Human Review & Approval:** Plans stay `proposed` until an explicit approve/reject call.

## Data Model (SQLite — `backend/app/database.py`)

- **`founders`**: `id`, `business_name`, `business_description`, `business_stage`, `main_goal`, `available_minutes_per_day`, `created_at`
- **`tasks`**: `id`, `founder_id`, `title`, `description`, `deadline`, `estimated_minutes`, `importance`, `urgency`, `dependencies`, `status`, `created_at`, `updated_at`
- **`goals`**: founder goals with progress tracking
- **`plans`**: `id`, `founder_id`, `created_at`, `reviewed_at`, `status` (`proposed | approved | rejected | superseded`), `total_estimated_minutes`, `available_minutes_snapshot`, `assumptions_json`, `clarifications_json`, `blockers_json`, `summary`, `rejection_reason`, `ai_provider`, `ai_model`, `generation_duration_ms`
- **`plan_items`**: `id`, `plan_id`, `task_id`, `suggested_order`, `allocated_minutes`, `explanation`, `is_deferred`
- **`planning_sessions`**: `id`, `founder_id`, `plan_id`, `mode` (`manual_baseline | nextstep_assisted`), `duration_seconds`, `is_measured`, `notes`, `created_at`
- **`knowledge_documents`**: `id`, `founder_id`, `title`, `doc_type`, `content`, `source_url`, `retrieved_at`, `tags`, timestamps — types distinguish research, customer discovery, positioning, and general notes
- **`workflow_definitions`**: catalog of available workflow templates
- **`workflow_executions`**: `id`, `founder_id`, `workflow_id`, `assistant_role`, `status`, `proposal_version`, `approved_version`, `input_data`, `proposed_action`, `ai_output`, `assumptions`, `expected_consequences`, decision fields, `result_summary`, `external_execution_id`, timestamps
- **`assistant_drafts`**: `id`, `founder_id`, `execution_id`, `assistant_role`, `title`, `content`, `metadata` (document_type, assumptions, review_notes), `status`, timestamps

## Deployment

- **Local:** Vite dev server (`:5173`) proxies `/api` to FastAPI (`:8000`); or FastAPI serves `frontend/dist` directly.
- **Render:** `render.yaml` blueprint — one web service builds the frontend, installs backend deps, runs uvicorn. Uses `openai_compatible` provider (Ollama can't run on Render); `OPENAI_API_KEY` required for live AI. Free tier = ephemeral SQLite + cold starts.
