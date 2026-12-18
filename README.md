# NextStep — AI Founder Assistant

*Know what matters. Decide what's next.*

NextStep is a lightweight AI-powered planning assistant for early-stage founders, built for the **HETIC 2026 AI Agents for Founders Challenge**. It turns overwhelming business goals and task lists into realistic, prioritized daily action plans — and keeps **human review and explicit approval** mandatory at every step.

## Core Principles

- **The AI proposes. The founder decides.** Every generated plan or workflow starts as a proposal and cannot take effect without an explicit human checkpoint enforced server-side.
- **Accounts with isolated workspaces.** Registration uses Argon2id password hashing and secure session cookies; each founder profile belongs to exactly one account.
- **Free runtime AI by default.** Uses **Ollama** with open-weight models (`qwen2.5:3b` by default) — zero paid API credits required. Optional OpenAI-compatible, web-search (Tavily/Serper/Brave), and Telegram integrations degrade gracefully when unconfigured.
- **Explainability without fabricated facts.** Separates user-provided facts from AI interpretations and assumptions, flags missing information, and never invents real-world supplier, competitor, pricing, or citation data.

## Features

- **Founder workspace** — profile, goals, tasks with deadlines/estimates/dependencies, knowledge base
- **Planning Assistant** — prioritized daily plans with explanations, assumptions, clarifications, blockers; **adaptive replanning** that revises the approved plan when task progress changes
- **Research Assistant** — synthesizes founder-supplied notes and KB docs; optional **live market research** via Tavily/Serper/Brave with verbatim-verified citations
- **Writing Assistant** — launch checklists, outreach emails, social plans, briefs, interview scripts (always labeled drafts)
- **Versioned approvals** — plans and workflows move `PROPOSED → APPROVED → EXECUTED`; edits force re-approval
- **Telegram assistant** (optional) — `/today`, `/tasks`, `/plan`, `/done`, `/blocked`, scheduled notifications
- **Time Saved** — honest measured-vs-estimated reporting from logged planning sessions

## Tech Stack

- **Frontend:** React 18, TypeScript, Vite, Tailwind CSS
- **Backend:** Python 3.13, FastAPI, Pydantic v2, Argon2id auth
- **Database:** SQLite (`nextstep.db`, 19 tables)
- **Runtime AI:** Ollama (`qwen2.5:3b`, open-weight) or any OpenAI-compatible API — the Render deployment defaults to Groq's free tier (`openai/gpt-oss-120b`)
- **Optional:** Tavily/Serper/Brave (market research), Telegram Bot API, self-hosted n8n

## Quick Start

See **[SETUP.md](SETUP.md)** for full instructions. Short version:

```powershell
# 1. Backend
cd backend
python -m venv .venv
.\.venv\Scripts\pip.exe install -r requirements.txt
.\.venv\Scripts\uvicorn.exe app.main:app --app-dir backend --env-file backend/.env --port 8000

# 2. Frontend (second terminal)
cd frontend
npm ci
npm run dev    # http://localhost:5173, or `npm run build` to serve via FastAPI on :8000
```

Then open the app, **register an account**, and either create a profile or click
**Load Atelier Nord demo** in the sidebar.

For live AI generation locally, install [Ollama](https://ollama.com/) and run
`ollama pull qwen2.5:3b` + `ollama serve` — no API key needed.

## Demo Workspace

**Atelier Nord (Demo)** — a fictional pre-launch clothing brand (founder persona:
Alex Morgan) with 5 goals, 12 interconnected tasks, 5 knowledge docs, plan
history (superseded → approved → proposed), genuinely-executed research and
writing workflows, and measured planning sessions. Each account gets its own
private copy.

```powershell
curl -X POST http://127.0.0.1:8000/api/demo/seed   # idempotent
curl -X POST http://127.0.0.1:8000/api/demo/reset  # demo data only
```

Details: [DEMO_DATA.md](DEMO_DATA.md) · Judge tour: [JUDGE_SETUP_GUIDE.md](JUDGE_SETUP_GUIDE.md)

## Documentation

| Doc | Contents |
| --- | --- |
| [SETUP.md](SETUP.md) | Install, run, configure integrations, deploy, tests |
| [ARCHITECTURE.md](ARCHITECTURE.md) | System diagram, approval lifecycles, data model |
| [ADAPTIVE_PLANNING.md](ADAPTIVE_PLANNING.md) | Progress-based replanning rules and API |
| [TELEGRAM.md](TELEGRAM.md) | Bot setup, linking, commands, scheduler |
| [AI_DISCLOSURE.md](AI_DISCLOSURE.md) | Runtime vs. development AI, models, token estimates |
| [RESPONSIBLE_AI.md](RESPONSIBLE_AI.md) | Human-in-the-loop safeguards and limitations |
| [TIME_SAVED_REPORT.md](TIME_SAVED_REPORT.md) | Measurement methodology |
| [design.md](design.md) | Design tokens and component system |
| [DEMO_DATA.md](DEMO_DATA.md) / [DEMO_CHECKLIST.md](DEMO_CHECKLIST.md) | Demo workspace contents, rehearsal guide |
| [DEVPOST_PROJECT_DESCRIPTION.md](DEVPOST_PROJECT_DESCRIPTION.md) | Paste-ready Devpost page |
| [JUDGE_SETUP_GUIDE.md](JUDGE_SETUP_GUIDE.md) | Free judge setup (hosted + local) |
| [DEMO_VIDEO_SCRIPT.md](DEMO_VIDEO_SCRIPT.md) | 3-minute demo video script |
| [TESTING.md](TESTING.md) / [AUTOMATED_TEST_REPORT.md](AUTOMATED_TEST_REPORT.md) | How to run tests, latest results |
| [UPDATES.md](UPDATES.md) | Project changelog |
