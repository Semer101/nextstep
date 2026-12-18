# AI Disclosure — NextStep

This document distinguishes **runtime AI** (models NextStep calls while a founder uses the app) from **development-time AI assistance** (tools that helped write the code). It also records what is measured versus estimated.

Last verified against source code: integration branch `cab6f6c`+ (post-PR #2, pre-merge).

---

## A. Runtime AI Systems

NextStep has **four AI-powered assistants**, all built on one shared pipeline:

| Assistant | What it does | Output |
| --- | --- | --- |
| **Planning Assistant** (`backend/app/ai/planner.py`) | Turns the founder's profile + active tasks into a prioritized daily plan (order, minutes, explanations, assumptions, clarifications, blockers). Adaptive mode (`/plans/replan`) revises the approved plan from recorded task progress | Proposed plan (`status = 'proposed'`) — never auto-approved |
| **Research Assistant** (`backend/app/ai/research_assistant.py`) | Organizes **only founder-supplied** material and referenced Knowledge Base docs into facts / interpretations / assumptions / next steps | `PROPOSED` workflow execution → on approval+execution, saved as a Knowledge Base doc |
| **Writing Assistant** (`backend/app/ai/writing_assistant.py`) | Drafts launch checklists, outreach emails, social post plans, business briefs, interview scripts | `PROPOSED` workflow execution → on approval+execution, saved as a draft |
| **Market Research** (`backend/app/ai/market.py`) | The only assistant that retrieves external data: sends the founder's brief (idea, audience, geography, industry, questions — **no** profile/tasks/notes) to the configured web search provider (Tavily, Serper, or Brave), then asks the AI model to analyze returned excerpts | `PROPOSED` market report with verbatim-verified quotes and source links |

All model calls go through `SharedAIService.run_structured` (`backend/app/ai/service.py`), which:
- Sends a system prompt + JSON user payload to the configured provider.
- Validates the response against a Pydantic schema.
- Retries **once** with the validation error if the output is malformed (max 2 model calls per invocation).
- Raises `502` (malformed after retry) or `503` (provider unreachable) — it never fabricates a result.

**The Research Assistant does not browse the web.** Only Market Research calls a web search API, and only with the explicit brief the founder typed — never other workspace data. `external_source_facts` in Research synthesis are only populated when the founder supplies a `source_url`/`retrieved_at`.

**Market Research citation rule:** every AI "quote" must verbatim-match a sentence in a retrieved search excerpt, or the report is rejected (`502`). Commentary fields reject digits, URLs, and citation markers to prevent fabricated statistics. Retrieved excerpts are treated as untrusted input and screened for prompt-injection patterns.

## B. Development-Time AI Assistance

Tools used to write NextStep itself (not called by the app at runtime):

| Tool | Model (as reported by the developer) | Plan | Role |
| --- | --- | --- | --- |
| **Antigravity** (IDE assistant) | Gemini 4 Hydrogen, Medium | Free model/plan | Scaffolding, implementation, tests, documentation drafting |
| **Devin** (Cognition CLI agent) | SWE-2 Flash, Medium | Free plan | UI/UX redesign, auth + integrations implementation, demo-data implementation, deployment config, documentation, audits |

All AI-assisted code was reviewed and verified by the automated test suite (121 backend + 16 frontend + 6 Playwright tests passing at integration).

## C. Runtime Models, Providers, Roles, Calls, Token Estimates

### Providers (configured by env vars, `backend/app/config.py`)

| Provider | How to enable | Model(s) | Hosting / license | Cost |
| --- | --- | --- | --- | --- |
| **Ollama** (default) | `NEXTSTEP_AI_PROVIDER=ollama` (default) | `OLLAMA_MODEL`, default `qwen2.5:3b` — Qwen2.5-3B, **open-weight, Apache 2.0** | Runs 100% locally on the user's machine | Free |
| **OpenAI-compatible** | `NEXTSTEP_AI_PROVIDER=openai_compatible` + `OPENAI_BASE_URL`/`OPENAI_API_KEY`/`OPENAI_MODEL` | Whatever the endpoint serves. The Render blueprint defaults to **Groq** (`https://api.groq.com/openai/v1`, model `openai/gpt-oss-120b` — OpenAI's open-weight model hosted on Groq's LPU inference) | Remote HTTPS API; model license depends on the chosen endpoint | Groq free tier: ~30 req/min, 1,000 req/day per model, no credit card. OpenAI `gpt-4o-mini` is paid per-token |
| **Tavily Search API** (Render default) | `NEXTSTEP_SEARCH_PROVIDER=tavily` + `TAVILY_API_KEY` (optional, Market Research only) | Tavily `search` endpoint, `search_depth: "basic"` | Hosted search API | Free tier ~1,000 credits/month; paid usage can be disabled |
| **Serper API** (alternative) | `NEXTSTEP_SEARCH_PROVIDER=serper` + `SERPER_API_KEY` | Serper Google-results `POST /search` | Hosted search API | ~2,500 free credits on signup |
| **Brave Search API** (alternative) | `NEXTSTEP_SEARCH_PROVIDER=brave` + `BRAVE_SEARCH_API_KEY` | Brave web search `GET /res/v1/web/search` | Hosted search API | Check brave.com/search/api for current plan pricing |
| **Telegram Bot API** | `TELEGRAM_BOT_TOKEN` + secrets (optional) | Telegram platform — **not an AI provider**; relays founder commands to the same assistants | Meta-hosted bot platform | Free |

The deployed Render service uses `openai_compatible` pointed at **Groq's free tier** because Ollama cannot run on Render's free tier. A free Groq API key (email signup, no credit card) is still required as `OPENAI_API_KEY`; without it, live generation returns `503`. Judges running locally should use Ollama (no key at all) or any OpenAI-compatible endpoint they choose.

### Model calls per founder workflow

| Workflow | Model calls | Non-model calls | Notes |
| --- | --- | --- | --- |
| Generate one daily plan | 1–2 | — | Second call only if first output fails schema validation |
| Adaptive replan | 1–2 | — | Same retry rule; deterministic constraint check after the model responds |
| One research synthesis | 1–2 | — | Same retry rule |
| One writing draft | 1–2 | — | Same retry rule |
| One market research report | 1–2 | 1 web search (Tavily, Serper, or Brave) | Search returns ≤5 results / ≤3 retained excerpts; quota 5/account/hr + 30/instance/hr |
| **A full session** (plan + research + writing) | **~3–6 calls** | optional 1 web search | Each assistant invocation is independent |

### Token usage — ESTIMATES, NOT MEASURED

**NextStep does not currently record token counts.** Neither provider returns usage data that is persisted (Ollama's `eval_count`/`prompt_eval_count` and OpenAI's `usage` object are not captured). The figures below are rough estimates derived from prompt construction, provided for judge orientation only:

| Assistant | Est. input tokens | Est. output tokens | Basis |
| --- | --- | --- | --- |
| Planning / replan | ~1,000–1,800 | ~300–700 | System prompt ~400 tok + founder profile + ~10 active tasks + revision snapshot |
| Research | ~800–2,500 | ~300–600 | Grows with supplied material and referenced KB docs |
| Writing | ~800–2,000 | ~500–1,500 | `draft_content` is the largest output field |
| Market research | ~1,000–2,000 | ~400–800 | Brief (5 short fields) + ≤3 excerpts (~500 tok each) |

At Groq free-tier limits (1,000 req/day/model, 30 req/min), a demo session of ~3–6 calls is far below quota; paid Groq usage is minimal regardless. Tavily's free tier covers ~1,000 searches/month; Serper offers ~2,500 free credits on signup. On Ollama the marginal cost is $0 (local compute only).

## D. Limitations & Costs a Judge Should Know

- **AI features require a configured provider.** With default settings and no Ollama running, AI endpoints return `503` with instructions — the rest of the app (tasks, goals, KB, workflows, approvals, metrics, auth) works fully without any model.
- **The deployed Render instance needs `OPENAI_API_KEY`** set to a Groq API key (free at console.groq.com) for live plan/research/writing/market generation; `TAVILY_API_KEY` (Render default), `SERPER_API_KEY`, or `BRAVE_SEARCH_API_KEY` additionally enables live search (without it, Market Research returns `503` and the supplied-material Research Assistant still works). Telegram needs its own four variables plus external webhook/scheduler setup — see `TELEGRAM.md`.
- **Accounts are required** but there is **no email verification, password reset, or account deletion** — an MVP limitation. Passwords are Argon2id-hashed; sessions expire after 12h.
- **Render free tier** spins down after inactivity (cold starts ~30–60s) and uses an **ephemeral SQLite database** — accounts, sessions, and demo data reset on redeploy.
- **Market research caveats:** quotes are verified against retrieved excerpts, but NextStep does not independently fetch or fact-check the original pages — judges should open source links before relying on claims. Search results are untrusted input screened for prompt injection, not eliminated.
- **Small local models can miss subtle dependencies**; that is why every output is a proposal the founder can edit before approving, and adaptive replanning re-validates constraints deterministically after the model responds.
- **n8n is optional** (`N8N_WEBHOOK_URL`); without it, all workflow execution stays inside NextStep's local executor.
- **Telegram delivery is at-most-once per scheduled slot**; a crash after claiming a delivery can skip it (documented in TELEGRAM.md).
