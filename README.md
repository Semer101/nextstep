# NextStep — AI Founder Assistant

*Know what matters. Decide what's next.*

NextStep is a lightweight AI-powered planning assistant for early-stage founders, built for the **HETIC 2026 AI Agents for Founders Challenge**. It turns overwhelming business goals and task lists into realistic, prioritized daily action plans while keeping **human review and explicit approval** mandatory.

## Core Principles

- **The AI proposes. The founder decides.** Every generated plan is created in `proposed` status and cannot become `approved` without an explicit human checkpoint enforced server-side.
- **Free, local runtime AI.** Uses **Ollama** with open-weight models (`qwen2.5:3b` by default, configurable via environment variables) — zero paid API credits or subscriptions required.
- **Explainability without fabricated facts.** Separates user-provided facts from AI-generated assumptions, flags missing information, and never invents real-world supplier, competitor, or pricing data.

## Tech Stack

- **Frontend:** React 18, TypeScript, Vite, Tailwind CSS
- **Backend:** Python 3.13, FastAPI, Pydantic v2
- **Database:** SQLite (`nextstep.db`)
- **Runtime AI:** Ollama (`http://localhost:11434`, default model `qwen2.5:3b`)

## Setup & Running Locally

### 1. Install & Start Local AI (Ollama)

1. Install [Ollama](https://ollama.com/) on your machine.
2. Pull the default open-weight model (~2 GB, Apache 2.0 license):
   ```bash
   ollama pull qwen2.5:3b
   ```
3. Ensure Ollama is running:
   ```bash
   ollama serve
   ```

*(Optional)* Copy `backend/.env.example` to `backend/.env` to customize `OLLAMA_MODEL`, `OLLAMA_BASE_URL`, or `NEXTSTEP_DB_PATH`.

### 2. Backend Setup

```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\pip.exe install -r requirements.txt
.\.venv\Scripts\uvicorn.exe app.main:app --reload --port 8000
```

API health check: `http://127.0.0.1:8000/api/health`

### 3. Frontend Setup

```powershell
cd frontend
npm install
npm run dev
```

Open `http://localhost:5173` in your browser.

## Running Tests

```powershell
backend\.venv\Scripts\pytest.exe backend\tests -v
```

Frontend type-check and production build:

```powershell
cd frontend
npm run build
```

## Sign-in and Demo Workspace

The app requires an account and keeps founder workspaces scoped to that account. The landing page's
**Try the demo** asks you to register or sign in, then opens a private fictional workspace for your account. See [integration notes](INTEGRATION.md) for the pre-deployment account retirement procedure.
New users can create an account and then load their own demo workspace from the sidebar.

## Demo Workspace

The app ships with a fully seeded fictional workspace — **Atelier Nord (Demo)** (founder persona: Alex Morgan) — covering goals, tasks, knowledge docs, plan history, assistant workflows, drafts, and measured planning sessions. See [DEMO_DATA.md](DEMO_DATA.md) for details.

```powershell
# Via API (idempotent — never duplicates)
curl -X POST http://127.0.0.1:8000/api/demo/seed

# Or in the UI: sidebar → "Load Atelier Nord demo"
# Reset only the demo data: sidebar → demo chip → "Reset", or POST /api/demo/reset
```

The workspace is fictional and labeled in the app. It includes proposals and completed example
workflows so reviewers can explore approvals without an AI provider. Live plan, research, and writing
generation needs Ollama or an OpenAI-compatible provider. Research synthesis uses notes and
knowledge documents supplied by the founder; it does **not** fetch or search URLs. See
[ADAPTIVE_PLANNING.md](ADAPTIVE_PLANNING.md) for progress-based plan revisions and a repeatable demo.

### Fast judge tour

1. Load Atelier Nord from the sidebar, then use the Command Center's reviewer tour.
2. Open **Tasks & Goals** to inspect linked goals and task dependencies.
3. Open **Workflows** to edit, approve, reject, and execute seeded proposals.
4. Visit **Knowledge Base** and **Progress** to inspect the saved research, drafts, and demo sessions.

No AI call is needed for this walkthrough. Demo time-saved values are sample data, not measured
results. Keep local environment secrets and the SQLite database private. Live AI generation needs a
configured provider; the demo walkthrough does not require one.

## Repeatable Demo Walkthrough

1. Click **Load Atelier Nord demo** in the sidebar (idempotent — returns the existing demo workspace if already seeded).
2. **Command Center** shows the business overview, today's priorities from the approved plan, goal progress, and pending AI recommendations.
3. **Tasks & Goals** — 12 interconnected tasks with mixed statuses, dependencies, search and filters.
4. **AI Assistants** — Planning, Research, and Writing assistants. Every output enters `PROPOSED` status (requires a configured AI provider: Ollama locally, or `OPENAI_*` env vars).
5. **Workflows** — inspect proposals, edit (which re-versions and requires re-approval), approve, reject, and execute. The seeded workspace includes an executed research synthesis, an executed writing draft, and one pending proposal.
6. **Plan Review** (inside Workflows) — reorder, adjust minutes, defer, save edits, then explicitly **Approve Plan** or **Reject**.
7. **Progress & Time Saved** — complete tasks, log measured planning sessions, and view honest baseline-vs-assisted metrics.

## Documentation

- [design.md](design.md) — Design tokens, typography, and component system
- [DEMO_DATA.md](DEMO_DATA.md) — Fictional workspace contents and seed/reset procedure
- [SETUP.md](SETUP.md) — Local AI, backend, frontend, and testing setup
- [ARCHITECTURE.md](ARCHITECTURE.md) — System design, 3 assistants, versioned approval, and n8n evaluation
- [ADAPTIVE_PLANNING.md](ADAPTIVE_PLANNING.md) — Progress-based replanning rules, API, and demo scenario
- [AI_DISCLOSURE.md](AI_DISCLOSURE.md) — Runtime AI vs. development assistant disclosure
- [RESPONSIBLE_AI.md](RESPONSIBLE_AI.md) — Safeguards, explainability, and limitations
- [TIME_SAVED_REPORT.md](TIME_SAVED_REPORT.md) — Baseline vs. NextStep-assisted measurement methodology
- [UPDATES.md](UPDATES.md) — Complete log of project updates
- [SUBMISSION_AUDIT.md](SUBMISSION_AUDIT.md) — Competition requirements audit
- [DEVPOST_PROJECT_DESCRIPTION.md](DEVPOST_PROJECT_DESCRIPTION.md) — Paste-ready Devpost project page
- [JUDGE_SETUP_GUIDE.md](JUDGE_SETUP_GUIDE.md) — Free judge setup (hosted + local paths)
- [DEMO_VIDEO_SCRIPT.md](DEMO_VIDEO_SCRIPT.md) — 3-minute demo video script
- [AUTOMATED_TEST_REPORT.md](AUTOMATED_TEST_REPORT.md) / [TESTING.md](TESTING.md) — Test results and how to run them
