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

## Repeatable Demo Walkthrough

1. Click **Load Clothing Brand Demo** in the sidebar (creates *Atelier Nord (Demo)* with `120` minutes available today and 6 tasks).
2. Inspect the 6 tasks on the **Tasks** page (supplier research, inventory cost estimation, target customer, competitors, launch checklist, social media).
3. Go to **AI Planning** and click **Generate Proposed Plan** (requires Ollama running locally).
4. Review the AI's summary, **Assumptions**, **Needs Clarification**, and **Dependencies & Blockers**.
5. Go to **Plan Review** to reorder priorities, adjust allocated minutes, remove or defer tasks, save draft edits, and click **Approve Plan** (or **Reject**).
6. Go to **Progress & Report** to start/complete tasks, request a revised plan, and log measured planning durations.

## Documentation

- [SETUP.md](SETUP.md) — Local AI, backend, frontend, and testing setup
- [ARCHITECTURE.md](ARCHITECTURE.md) — System design, 3 assistants, versioned approval, and n8n evaluation
- [AI_DISCLOSURE.md](AI_DISCLOSURE.md) — Runtime AI vs. development assistant disclosure
- [RESPONSIBLE_AI.md](RESPONSIBLE_AI.md) — Safeguards, explainability, and limitations
- [TIME_SAVED_REPORT.md](TIME_SAVED_REPORT.md) — Baseline vs. NextStep-assisted measurement methodology
- [UPDATES.md](UPDATES.md) — Complete log of project updates
