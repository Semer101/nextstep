# Judge Setup Guide — NextStep

Everything below is **free**. Pick one path. An account is required — register
takes ~30 seconds.

---

## Path A — Hosted (fastest, ~3 minutes)

If the Render deployment is live (check the repo README / Devpost for the `*.onrender.com` URL):

1. Open the URL. If it shows a cold-start delay, wait ~60 seconds and refresh.
2. **Register an account** (any email + a password of 12+ characters — no verification needed).
3. Click **Load Atelier Nord demo** in the left sidebar — a private fictional workspace appears for your account (idempotent; safe to click again).
4. Explore: **Command Center → Tasks & Goals → AI Assistants → Workflows → Knowledge Base → Progress → Founder Setup**.

**AI features on the hosted URL** use Groq's free tier — the deployer sets `OPENAI_API_KEY` to a free Groq key (console.groq.com, no credit card). If generation returns an error, everything else still works — you can review the seeded approved plan and the pending workflow proposal in **Workflows** and approve/reject/execute them without any AI call.

> Note: Render free tier sleeps when idle and resets its database on redeploy — if your account or demo workspace is gone, register again and click **Load Atelier Nord demo**.

## Path B — Local (fully free, no API keys)

### Prerequisites

- Python 3.13+, Node.js 20+, npm
- [Ollama](https://ollama.com/) for live AI (optional but recommended — see "Without AI" below)

### 1. Backend

```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\pip.exe install -r requirements.txt
.\.venv\Scripts\uvicorn.exe app.main:app --app-dir backend --env-file backend/.env --port 8000
```

(Keep `--env-file backend/.env` only if you created one; it's optional.)

### 2. Local AI (for live plan/research/writing/market generation)

```powershell
ollama pull qwen2.5:3b   # ~2 GB, open-weight, Apache 2.0
ollama serve             # keep running while you use the app
```

No API key needed. Default config already points at `http://localhost:11434` with `qwen2.5:3b`. For live **market search** you additionally need a free search key in `backend/.env` — either `NEXTSTEP_SEARCH_PROVIDER=tavily` + `TAVILY_API_KEY` (tavily.com, ~1,000 free credits/mo), `NEXTSTEP_SEARCH_PROVIDER=serper` + `SERPER_API_KEY` (serper.dev, ~2,500 free credits), or `NEXTSTEP_SEARCH_PROVIDER=brave` + `BRAVE_SEARCH_API_KEY`. Without a key that one feature returns `503` and supplied-material research still works.

### 3. Frontend + backend together

```powershell
cd frontend
npm ci
npm run build            # produces frontend/dist, which FastAPI serves
cd ..\backend
.\.venv\Scripts\uvicorn.exe app.main:app --port 8000
```

Open **http://127.0.0.1:8000** — the built frontend is served by FastAPI at the same address.

*(Dev mode alternative: `npm run dev` in `frontend/` → http://localhost:5173, proxies `/api` to `:8000`.)*

### 4. Register, then seed the demo

1. Open the app → **register** (email + 12+ char password).
2. Click **Load Atelier Nord demo** in the sidebar, or:

```powershell
curl -X POST http://127.0.0.1:8000/api/demo/seed
```

Idempotent — never duplicates. Each account gets its own private demo copy. Reset only demo data via the demo chip → **Reset** or `POST /api/demo/reset`.

## Without any AI provider

The entire product works except live AI generation:

- The seeded demo already contains an **approved plan** (so priorities, `/plan`, and replan work immediately), a **pending writing-draft workflow proposal**, and **2 measured planning sessions** — you can approve and execute the proposal, and generate/edit/approve new plans, all with zero model calls for the seeded parts.
- AI endpoints return `503` with instructions if no provider is reachable — by design, NextStep never fakes AI output.

## Suggested 10-minute judge tour

1. Register → Load Atelier Nord demo → **Command Center** (overview, today's priorities, pending approvals).
2. **Tasks & Goals** — 3 tasks across completed / in-progress / todo, filters, dependencies, delay flags.
3. **AI Assistants → Planning** — either generate a plan live (needs Ollama/API key) or **Replan from progress** after marking a task complete/delayed (needs provider too). Skip to Workflows if offline.
4. **Workflows → Plan Review** — generate or replan to get a proposed plan, reorder/adjust it, read assumptions & blockers, **Approve Plan** (the human checkpoint — the seeded approved plan becomes `superseded`).
5. **Workflows** — the pending writing-draft proposal: approve → execute; the draft appears in Drafts.
6. **AI Assistants → Research → Supplied material** — synthesize founder notes (provider needed).
7. **Founder Setup** — Telegram panel shows "unavailable" without credentials (by design); profile editing and timezone fields are visible.
8. **Knowledge Base / Progress & Time Saved** — docs, drafts, measured sessions, honest methodology note.

## Running the tests (optional)

```powershell
backend\.venv\Scripts\pytest.exe backend\tests -v   # 128 tests, no Ollama needed (mocked providers)
cd frontend; npm test                                # 16 vitest tests
cd frontend; npm run build                           # production build check
cd frontend; npm run test:e2e                        # Playwright E2E (needs backend on :8000 + separate DB env var — see TESTING.md)
```

## Troubleshooting

| Symptom | Fix |
| --- | --- |
| `503` on plan generation | Start `ollama serve` and confirm `ollama pull qwen2.5:3b` completed |
| `503` on hosted URL | `OPENAI_API_KEY` not set (or not a valid Groq key) on Render — use Path B or review seeded proposals |
| `503` on live market research only | No search key set (`TAVILY_API_KEY`, `SERPER_API_KEY`, or `BRAVE_SEARCH_API_KEY`) — use supplied-material research instead |
| `401` after some time | Session expired (12h) — sign in again |
| `429` on login | Too many attempts — wait 10 minutes |
| Port 8000 in use | Use `--port 8010` and open `http://127.0.0.1:8010` |
| Demo data missing after redeploy | Click **Load Atelier Nord demo** again (idempotent) |
