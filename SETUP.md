# Setup Guide — NextStep

NextStep requires an account. All founder workspaces are scoped to the
account that created them; there is no shared demo login.

## Prerequisites

- **Python:** 3.13+
- **Node.js:** 20+ & npm
- **Local AI (optional, free):** [Ollama](https://ollama.com/) — needed only for
  live plan/research/writing generation. The rest of the app works without it.

## 1. Local AI (optional)

```powershell
ollama pull qwen2.5:3b   # ~2 GB, open-weight, Apache 2.0
ollama serve             # keep running while using the app
```

The default provider is `ollama` at `http://localhost:11434`. To use a hosted
OpenAI-compatible API instead, set `NEXTSTEP_AI_PROVIDER=openai_compatible`
plus `OPENAI_BASE_URL`, `OPENAI_API_KEY`, and `OPENAI_MODEL` in `backend/.env`
(see `backend/.env.example`). Without any provider, AI endpoints return `503`
and everything else keeps working — NextStep never fabricates AI output.

## 2. Backend

```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\pip.exe install -r requirements.txt
```

Start the API (loads `backend/.env` if present):

```powershell
.\.venv\Scripts\uvicorn.exe app.main:app --app-dir backend --env-file backend/.env --host 127.0.0.1 --port 8000
```

Health check: `http://127.0.0.1:8000/api/health`

## 3. Frontend

```powershell
cd frontend
npm ci
npm run dev
```

Open `http://localhost:5173` — Vite proxies `/api` to the backend on `:8000`.
For a single-port setup, run `npm run build` and serve `frontend/dist` through
FastAPI at `http://127.0.0.1:8000` instead.

## 4. First run

1. Open the app and **register an account** (password ≥ 12 characters).
2. Create a founder profile in **Founder Setup**, or click
   **Load Atelier Nord demo** in the sidebar for a private fictional workspace.
3. Each account can own multiple profiles and one private demo workspace.

## 5. Optional integrations

All optional — each degrades to a clear "not configured" state when unset.

| Integration | Env vars (`backend/.env`) | Notes |
| --- | --- | --- |
| Hosted AI | `NEXTSTEP_AI_PROVIDER=openai_compatible`, `OPENAI_BASE_URL`, `OPENAI_API_KEY`, `OPENAI_MODEL` | Any OpenAI-compatible chat endpoint — **Groq free tier recommended**: `OPENAI_BASE_URL=https://api.groq.com/openai/v1`, `OPENAI_MODEL=openai/gpt-oss-120b`, key from console.groq.com (no credit card) |
| Live market research | `NEXTSTEP_SEARCH_PROVIDER` + `BRAVE_SEARCH_API_KEY` **or** `TAVILY_API_KEY` | See "Live market research" below |
| Telegram assistant | `TELEGRAM_BOT_TOKEN`, `TELEGRAM_BOT_USERNAME`, `TELEGRAM_WEBHOOK_SECRET`, `SCHEDULER_SECRET` | See [TELEGRAM.md](TELEGRAM.md) |
| n8n automation | `N8N_WEBHOOK_URL` | Only approved `external_webhook_action` executions are dispatched |

### Live market research (web search)

Set **one** search provider key in `backend/.env` (both have free tiers, no
credit card):

- **Tavily** (recommended): `NEXTSTEP_SEARCH_PROVIDER=tavily` + `TAVILY_API_KEY` —
  free ~1,000 credits/month at [tavily.com](https://tavily.com)
- **Serper** (alternative): `NEXTSTEP_SEARCH_PROVIDER=serper` + `SERPER_API_KEY` —
  ~2,500 free credits at [serper.dev](https://serper.dev)
- **Brave Search** (alternative): `NEXTSTEP_SEARCH_PROVIDER=brave` +
  `BRAVE_SEARCH_API_KEY` — see [brave.com/search/api](https://brave.com/search/api)
  for current pricing

Keep paid usage disabled on whichever provider you choose. Then in
**AI Assistants → Research Assistant → Live market research** enter the idea,
audience, geography, industry, and questions. The server sends one combined
query to the configured search provider and the configured AI model — never
founder profiles, notes, tasks, or plans. Results show quoted evidence with
source links; quotes must verbatim-match a retrieved excerpt or the report is
rejected. Approve a report to save it to the Knowledge Base, then propose
follow-up tasks/goals from it — those re-enter the normal approval lifecycle
and never change an approved plan.

Limits: 5 attempts/account/hour and 30/instance/hour including failures. A
missing key returns `503` without consuming a search.

## 6. Running tests

```powershell
backend\.venv\Scripts\pytest.exe backend\tests -v          # backend suite (mocked providers)
cd frontend; npm test                                       # Vitest
cd frontend; npm run build                                  # typecheck + production build
cd frontend; npm run test:e2e                               # Playwright (see TESTING.md)
```

Automated tests use deterministic mock providers for AI, web search, and Telegram —
no live credentials are needed.

## 7. Deployment (Render)

`render.yaml` defines a single free web service: builds the frontend, installs
backend deps, and runs uvicorn with `--proxy-headers` (required so login
throttling and secure cookies see real client IPs/scheme through Render's edge
proxy).

Required env vars on Render:

- `OPENAI_API_KEY` — must be a **Groq API key** (the blueprint points `OPENAI_BASE_URL` at `https://api.groq.com/openai/v1` and `OPENAI_MODEL` at `openai/gpt-oss-120b`). Create a free key at [console.groq.com](https://console.groq.com) — email signup, no credit card, ~30 req/min and 1,000 req/day per model. To use a different OpenAI-compatible provider instead, override `OPENAI_BASE_URL`/`OPENAI_MODEL` in the Render dashboard.

Optional (leave blank to disable): `TAVILY_API_KEY`, `SERPER_API_KEY`, or `BRAVE_SEARCH_API_KEY` (set `NEXTSTEP_SEARCH_PROVIDER` to match — Render defaults to `tavily`), `TELEGRAM_BOT_TOKEN`,
`TELEGRAM_BOT_USERNAME`, `TELEGRAM_WEBHOOK_SECRET`, `SCHEDULER_SECRET`.
See `backend/.env.example` for the full list.

**Limitations:** free tier uses ephemeral SQLite — accounts, sessions, and demo
data reset on redeploy — and cold starts take ~30–60s. For durable data use a
Render Disk or migrate to Postgres.

### Before production: retire pre-auth data

If an environment ran a build **before authentication existed**, its database
may contain founder rows created by anyone who could reach the API. Treat any
credential shared during that period as public (it may exist in git history,
cached clients, and old builds — removing it from the new bundle does not
revoke it). Before exposing the service:

1. Back up the SQLite file and stop the service.
2. Identify legacy `founders` rows and their `ownership` entries. Rows with no
   verified owner are invisible to all accounts after upgrade — do not guess
   ownership from workspace names.
3. Quarantine or delete unowned legacy records and any `auth_sessions` /
   `telegram_links` tied to them. Rotate any reused credentials.
4. For the account that must be retired: in one transaction, replace its
   `accounts.password_hash` with an Argon2id hash of a fresh random value,
   delete its `auth_sessions`, `telegram_tokens`, and `telegram_links` rows,
   and keep its email reserved so it cannot be re-registered.
5. Serve over HTTPS only (the app uses `__Host-` cookies that require it) and
   keep `NEXTSTEP_DB_PATH` on persistent storage outside the frontend dir.

## API notes for contributors

- `POST /api/auth/register` and `/api/auth/login` take JSON `{email, password}`
  plus header `X-NextStep: 1`; both return `{email, csrf}` and set an HttpOnly
  session cookie. `GET /api/auth/me` restores the session. Send
  `X-CSRF-Token: <csrf>` on every authenticated write (the React client does
  this automatically). Sessions expire after 12 hours.
- All workspace routers require a session. `401` = missing/expired session,
  `403` = bad CSRF, `404` = missing or unowned resource, `429` = throttled.
  Login/register: 40 attempts per IP and 8 per email per 10 minutes.
- New direct resource-ID route params must be registered in
  `auth.RESOURCES` and checked against the `ownership` table; never accept an
  account ID from a client.
