# Judge Setup Guide — NextStep

Everything below is **free**. Pick one path.

---

## Path A — Hosted (fastest, ~2 minutes)

If the Render deployment is live (check the repo README / Devpost for the `*.onrender.com` URL):

1. Open the URL. If it shows a cold-start delay, wait ~60 seconds and refresh.
2. Click **Load Atelier Nord demo** in the left sidebar — a fictional workspace appears (idempotent; safe to click again).
3. Explore: **Command Center → Tasks & Goals → AI Assistants → Workflows → Knowledge Base → Progress**.

**AI features on the hosted URL** require the deployer to have set `OPENAI_API_KEY`. If plan generation returns an error, everything else still works — you can review the seeded proposed plan in **Workflows** and approve/reject it without any AI call.

> Note: Render free tier sleeps when idle and resets its database on redeploy — if the demo workspace is gone, click **Load Atelier Nord demo** again.

## Path B — Local (fully free, no API keys)

### Prerequisites

- Python 3.13+, Node.js 20+, npm
- [Ollama](https://ollama.com/) for live AI (optional but recommended — see "Without AI" below)

### 1. Backend

```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\pip.exe install -r requirements.txt
```

### 2. Local AI (for live plan/research/writing generation)

```powershell
ollama pull qwen2.5:3b   # ~2 GB, open-weight, Apache 2.0
ollama serve             # keep running while you use the app
```

No API key needed. Default config already points at `http://localhost:11434` with `qwen2.5:3b`.

### 3. Frontend + backend together

```powershell
cd frontend
npm install
npm run build            # produces frontend/dist, which FastAPI serves
cd ..\backend
.\.venv\Scripts\uvicorn.exe app.main:app --port 8000
```

Open **http://127.0.0.1:8000** — the built frontend is served by FastAPI at the same address.

*(Dev mode alternative: `npm run dev` in `frontend/` → http://localhost:5173, proxies `/api` to `:8000`.)*

### 4. Seed the demo workspace

Click **Load Atelier Nord demo** in the sidebar, or:

```powershell
curl -X POST http://127.0.0.1:8000/api/demo/seed
```

Idempotent — never duplicates. Reset only demo data via the demo chip → **Reset** or `POST /api/demo/reset`.

## Without any AI provider

The entire product works except live AI generation:

- The seeded demo already contains a **proposed plan**, an **executed research synthesis**, an **executed writing draft**, and a **pending workflow proposal** — you can review, edit, approve, reject, and execute all of them with zero model calls.
- AI endpoints return `503` with instructions if no provider is reachable — by design, NextStep never fakes AI output.

## Suggested 10-minute judge tour

1. Command Center — business overview, today's priorities, pending approvals, real activity feed.
2. Tasks & Goals — 12 interconnected tasks, filters, dependencies.
3. AI Assistants → Planning — generate a plan (needs Ollama or API key) **or** skip to Workflows.
4. Workflows — Plan Review: reorder/adjust the proposed plan, read assumptions & blockers, **Approve Plan** (the human checkpoint — prior approved plan becomes `superseded`).
5. Workflows — the pending "weekly planning summary" proposal: approve, then execute; inspect the EXECUTED research/writing items and the KB doc + draft they produced.
6. Knowledge Base — 5 docs + the research doc created by the executed workflow.
7. Progress & Time Saved — measured session records and the honest methodology note.

## Running the tests (optional)

```powershell
backend\.venv\Scripts\pytest.exe backend\tests -v   # 63 tests, no Ollama needed (mocked providers)
cd frontend; npm test                                # 12 vitest tests
cd frontend; npm run build                           # production build check
cd frontend; npm run test:e2e                        # Playwright E2E (needs backend on :8000 + separate DB env var — see TESTING.md)
```

## Troubleshooting

| Symptom | Fix |
| --- | --- |
| `503` on plan generation | Start `ollama serve` and confirm `ollama pull qwen2.5:3b` completed |
| `503` on hosted URL | `OPENAI_API_KEY` not set on Render — use Path B or review seeded proposals |
| Port 8000 in use | Use `--port 8010` and open `http://127.0.0.1:8010` |
| Demo data missing after redeploy | Click **Load Atelier Nord demo** again (idempotent) |
