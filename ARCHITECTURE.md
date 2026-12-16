# NextStep Architecture

## System Overview

NextStep is a lightweight Founder Operating System that separates presentation (React + TypeScript), business rules and persistence (FastAPI + SQLite), and modular AI assistants (shared `SharedAIService` + Ollama + Pydantic validation).

```mermaid
flowchart LR
    UI["React + Tailwind Founder OS UI"] -->|"REST JSON /api/*"| API["FastAPI Backend"]
    API -->|"SQLite CRUD & Versioned Approval Guards"| DB[("SQLite nextstep.db")]
    API -->|"SharedAIService (Planning, Research, Writing)"| Ollama["Ollama Local Runtime (qwen2.5:3b)"]
    API -->|"Execute ONLY when APPROVED & version matches"| WF["WorkflowExecutionService"]
    WF -->|"Local Execution"| DB
    WF -->|"Optional Webhook (N8N_WEBHOOK_URL)"| N8N["Optional Self-Hosted n8n"]
```

## Three Focused Assistants (Shared AI Service)

All three assistants share `SharedAIService` (`backend/app/ai/service.py`) and `AIPlannerProvider` (`backend/app/ai/provider.py`):
1. **Planning Assistant** (`backend/app/ai/planner.py`): Organizes tasks by dependencies, deadlines, importance, urgency, and available minutes.
2. **Research Assistant** (`backend/app/ai/research_assistant.py`): Synthesizes founder-supplied notes and knowledge documents, separating founder-provided facts, external source facts (with `source_url`/`retrieved_at`), AI interpretations, and unverified assumptions.
3. **Writing Assistant** (`backend/app/ai/writing_assistant.py`): Drafts launch checklists, outreach emails, social content plans, business briefs, and interview scripts with explicit assumptions and review notes.

## Versioned Human Approval Lifecycle

`PENDING → PROPOSED → APPROVED or REJECTED → EXECUTED`

- Every assistant proposal is stored in `workflow_executions` with `proposal_version = 1` and `status = 'PROPOSED'`.
- Editing a proposal increments `proposal_version` and resets `status = 'PROPOSED'` and `approved_version = NULL`.
- `execute_approved_workflow` blocks execution unless `status == 'APPROVED'` and `approved_version == proposal_version`.

## External Integrations Evaluation

- **n8n (Optional):** Evaluated `n8n-io/n8n`. Core code is under the **Sustainable Use License (SUL) v1.0** (free for internal self-hosted use; SaaS resale/white-labeling prohibited; `.ee.` files require an Enterprise license). Implemented as an optional `N8nWebhookProvider` behind `AutomationProvider` so NextStep works standalone without n8n.
- **Flowise:** Excluded because its main GitHub repository is archived; AI workflows remain inside NextStep's own FastAPI backend.
- **CRM (Future):** Full CRM excluded from MVP; `knowledge_documents` (`customer_discovery` type) prepares structured discovery storage for optional future integration (e.g., Twenty CRM).

## AI Planning Workflow

`Input → Analyze → Prioritize → Schedule → Explain → Human Review → Approval`

1. **Input:** Founder profile, available minutes today, and non-completed tasks.
2. **Analyze:** Prompt instructs the local model to identify deadlines, dependencies, blockers, and missing information without inventing external facts.
3. **Prioritize & Schedule:** Allocates minutes within `available_minutes_per_day` and marks overflow tasks as `is_deferred: true`.
4. **Explain:** Produces concise, checkable per-task explanations, plus explicit `assumptions`, `clarifications`, and `blockers`.
5. **Validate & Retry:** `AIPlanResponseSchema` (Pydantic) validates JSON structure and task IDs. If malformed, the planner retries once with the validation error; if still invalid or if Ollama is unreachable, it returns `502`/`503` and never persists or fakes a plan.
6. **Human Review & Approval:** Plans are always created with `status = 'proposed'`. Only `POST /api/plans/{id}/approve` transitions a `proposed` plan to `approved` (superseding any prior `approved` plan).

## Data Model (SQLite)

- **`founders`**: `id`, `business_name`, `business_description`, `business_stage`, `main_goal`, `available_minutes_per_day`, `created_at`
- **`tasks`**: `id`, `founder_id`, `title`, `description`, `deadline`, `estimated_minutes`, `importance`, `urgency`, `dependencies`, `status`, `created_at`, `updated_at`
- **`plans`**: `id`, `founder_id`, `created_at`, `reviewed_at`, `status` (`proposed | approved | rejected | superseded`), `total_estimated_minutes`, `available_minutes_snapshot`, `assumptions_json`, `clarifications_json`, `blockers_json`, `summary`, `rejection_reason`, `ai_provider`, `ai_model`, `generation_duration_ms`
- **`plan_items`**: `id`, `plan_id`, `task_id`, `suggested_order`, `allocated_minutes`, `explanation`, `is_deferred`
- **`planning_sessions`**: `id`, `founder_id`, `plan_id`, `mode` (`manual_baseline | nextstep_assisted`), `duration_seconds`, `is_measured`, `notes`, `created_at`
