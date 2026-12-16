# AI Disclosure — NextStep

This document distinguishes **runtime AI** (models NextStep calls while a founder uses the app) from **development-time AI assistance** (tools that helped write the code). It also records what is measured versus estimated.

Last verified against source code: commit `0217584` (Phase 3).

---

## A. Runtime AI Systems

NextStep has **three AI assistants**, all built on one shared pipeline:

| Assistant | What it does | Output |
| --- | --- | --- |
| **Planning Assistant** (`backend/app/ai/planner.py`) | Turns the founder's profile + active tasks into a prioritized daily plan (order, minutes, explanations, assumptions, clarifications, blockers) | Proposed plan (`status = 'proposed'`) — never auto-approved |
| **Research Assistant** (`backend/app/ai/research_assistant.py`) | Organizes **only founder-supplied** material and referenced Knowledge Base docs into facts / interpretations / assumptions / next steps | `PROPOSED` workflow execution → on approval+execution, saved as a Knowledge Base doc |
| **Writing Assistant** (`backend/app/ai/writing_assistant.py`) | Drafts launch checklists, outreach emails, social post plans, business briefs, interview scripts | `PROPOSED` workflow execution → on approval+execution, saved as a draft |

All three call `SharedAIService.run_structured` (`backend/app/ai/service.py`), which:
- Sends a system prompt + JSON user payload to the configured provider.
- Validates the response against a Pydantic schema.
- Retries **once** with the validation error if the output is malformed (max 2 model calls per invocation).
- Raises `502` (malformed after retry) or `503` (provider unreachable) — it never fabricates a result.

**The Research Assistant does not browse the web.** It only reorganizes text the founder supplies or that is already in the Knowledge Base. `external_source_facts` are only populated when the founder supplies a `source_url`/`retrieved_at`.

## B. Development-Time AI Assistance

Tools used to write NextStep itself (not called by the app at runtime):

| Tool | Model (as reported by the developer) | Plan | Role |
| --- | --- | --- | --- |
| **Antigravity** (IDE assistant) | Gemini 4 Hydrogen, Medium | Free model/plan | Scaffolding, implementation, tests, documentation drafting |
| **Devin** (Cognition CLI agent) | SWE-2 Flash, Medium | Free plan | UI/UX redesign, demo-data implementation, deployment config, documentation, this audit |

All AI-assisted code was reviewed and verified by the automated test suite (63 backend + 12 frontend tests passing).

## C. Runtime Models, Providers, Roles, Calls, Token Estimates

### Providers (configured by env vars, `backend/app/config.py`)

| Provider | How to enable | Model(s) | Hosting / license | Cost |
| --- | --- | --- | --- | --- |
| **Ollama** (default) | `NEXTSTEP_AI_PROVIDER=ollama` (default) | `OLLAMA_MODEL`, default `qwen2.5:3b` — Qwen2.5-3B, **open-weight, Apache 2.0** | Runs 100% locally on the user's machine | Free |
| **OpenAI-compatible** | `NEXTSTEP_AI_PROVIDER=openai_compatible` + `OPENAI_BASE_URL`/`OPENAI_API_KEY`/`OPENAI_MODEL` | Whatever the endpoint serves — e.g. `gpt-4o-mini` (Render blueprint default), or a free OpenRouter model | Remote HTTPS API; model license depends on the chosen endpoint | Depends on provider; `gpt-4o-mini` is paid per-token, free tiers exist (e.g. OpenRouter `:free` models) |

The deployed Render service uses `openai_compatible` because Ollama cannot run on Render's free tier. Judges running locally should use Ollama (free) or any OpenAI-compatible endpoint they choose.

### Model calls per founder workflow

| Workflow | Model calls | Notes |
| --- | --- | --- |
| Generate one daily plan | 1–2 | Second call only if the first output fails schema validation |
| One research synthesis | 1–2 | Same retry rule |
| One writing draft | 1–2 | Same retry rule |
| **A full session** (plan + research + writing) | **~3–6 calls** | Each assistant invocation is independent |

### Token usage — ESTIMATES, NOT MEASURED

**NextStep does not currently record token counts.** Neither provider returns usage data that is persisted (Ollama's `/api/chat` response `eval_count`/`prompt_eval_count` and OpenAI's `usage` object are not captured). The figures below are rough estimates derived from prompt construction, provided for judge orientation only:

| Assistant | Est. input tokens | Est. output tokens | Basis |
| --- | --- | --- | --- |
| Planning | ~1,000–1,500 | ~300–600 | System prompt ~400 tok + founder profile + ~10 active tasks as JSON |
| Research | ~800–2,500 | ~300–600 | Grows with supplied material and referenced KB docs |
| Writing | ~800–2,000 | ~500–1,500 | `draft_content` is the largest output field |

At `gpt-4o-mini` list pricing (~$0.15/1M input, $0.60/1M output tokens), one full session costs well under $0.01. On Ollama the marginal cost is $0 (local compute only).

## D. Limitations & Costs a Judge Should Know

- **AI features require a configured provider.** With default settings and no Ollama running, AI endpoints return `503` with instructions — the rest of the app (tasks, goals, KB, workflows, approvals, metrics) works fully without any model.
- **The deployed Render instance needs `OPENAI_API_KEY`.** Without it, live plan/research/writing generation returns `503` on the hosted URL. Local setup with Ollama needs no key at all.
- **Render free tier** spins down after inactivity (cold starts ~30–60s) and uses an **ephemeral SQLite database** — data resets on redeploy/restart.
- **Small local models can miss subtle dependencies**; that is why every output is a proposal the founder can edit before approving.
- **n8n is optional** (`N8N_WEBHOOK_URL`); without it, all workflow execution stays inside NextStep's local executor. n8n is never contacted unless explicitly configured *and* a workflow is approved.
- **No external web research or browsing** is performed by any assistant.
