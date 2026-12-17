## Local demonstration

See [the demo checklist](DEMO_CHECKLIST.md) for the single-server launch, live integration prerequisites and fallback walkthrough. Keep an existing private backend/.env intact.

## Phase 1 authentication update

Run these PowerShell commands from the repository root for local setup.

```powershell
python -m venv backend/.venv
backend/.venv/Scripts/python.exe -m pip install -r backend/requirements.txt
npm.cmd --prefix frontend ci
```

Start the API with `backend/.venv/Scripts/python.exe -m uvicorn app.main:app --app-dir backend --host 127.0.0.1 --port 8000`.
If using backend/.env, add `--env-file backend/.env` to the API command. In a second terminal run `npm.cmd --prefix frontend run dev`. Open the Vite URL, create an
account with a 12-128 character password, then create a profile or load the private demo.
Use the Vite proxy for local API requests. No additional secrets are required.

### API changes for contributors

- POST `/api/auth/register` or `/api/auth/login` with JSON email and password and
  `X-NextStep: 1`. Both return email and csrf and set an HttpOnly session cookie.
  GET `/api/auth/me` restores these fields. Include `X-CSRF-Token` with the returned
  csrf value for all authenticated writes including POST `/api/auth/logout`.
  The shared React client handles this. Sessions expire after 12 hours.
- All workspace routers require a session. HTTP 401 indicates missing or expired
  authentication, 403 invalid CSRF, 404 missing or unowned resources and 429 throttling.
  Login and registration share a ten-minute window of 40 attempts per client IP and
  eight per normalized email. Success clears that email's counter.
- Keep existing founder and plan URLs. Use the protected router group in main.py.
  Register new direct resource ID parameters in auth.RESOURCES and independently
  check body references against the target founder. Never accept an account ID
  from a client. Profile ownership is immutable. Founder responses include is_demo.
- Startup creates accounts, ownership, auth_sessions and auth_attempts if absent.
  Each account can own multiple profiles and one private demo. Existing profiles
  remain intact and unassigned. There is no claim endpoint. Back up SQLite before
  rollout. Only associate legacy records after independent ownership verification.
- Serve frontend and API together over HTTPS outside loopback. Restrict
  NEXTSTEP_CORS_ORIGINS to trusted origins, configure trusted reverse proxy
  forwarding for client IP and scheme, and use persistent NEXTSTEP_DB_PATH storage.
  Keep the database outside the frontend directory. Email verification and
  password recovery are not included.

---

# Setup & Testing Guide — NextStep

## Prerequisites

- **Python:** 3.13+
- **Node.js:** 20+ (verified with v22.20.0) & npm
- **Local AI Runtime (free, open-weight):** [Ollama](https://ollama.com/)

## 1. Local AI Setup (Ollama)

```bash
ollama pull qwen2.5:3b
ollama serve
```

- **Model:** `qwen2.5:3b` (Apache 2.0 license, ~2 GB quantized, runs on 8+ GB RAM laptops without paid API credits).
- **Configurable:** Set `OLLAMA_MODEL` or `OLLAMA_BASE_URL` in `backend/.env` (use [backend/.env.example](backend/.env.example) as a reference only).

## 2. Backend Setup

```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\pip.exe install -r requirements.txt
.\.venv\Scripts\uvicorn.exe app.main:app --reload --port 8000
```

Health check: `http://127.0.0.1:8000/api/health`

## 3. Frontend Setup

```powershell
cd frontend
npm.cmd ci
npm.cmd run dev
```

Open `http://localhost:5173`.

## 4. Optional Self-Hosted n8n Automation

NextStep includes an optional `N8nWebhookProvider` (`backend/app/workflows/service.py`).
- To enable it, set `N8N_WEBHOOK_URL` in `backend/.env` (never committed or exposed to the frontend).
- Without `N8N_WEBHOOK_URL`, all core workflows run locally in SQLite.

## 5. Running Verification Tests

```powershell
backend\.venv\Scripts\pytest.exe backend\tests -v
```

```powershell
cd frontend
npm run build
```

## Phase 3 live market research

Supplied material mode continues to use the existing AI provider and requires no search key.
For live research configure the existing Ollama or OpenAI-compatible provider, then set
`TAVILY_API_KEY` in the backend process environment or the ignored `backend/.env`.
From the repository root, load the file explicitly if using it.

```powershell
backend/.venv/Scripts/python.exe -m uvicorn app.main:app --app-dir backend --env-file backend/.env --host 127.0.0.1 --port 8000
```

Keep the key out of frontend variables and source control. Use the free account and leave
paid usage disabled. Check [Tavily credits](https://docs.tavily.com/documentation/api-credits)
and the [Search API](https://docs.tavily.com/documentation/api-reference/endpoint/search).

1. Sign in, choose the intended workspace, then open **AI Assistants > Research Assistant > Live market research**.
2. Enter the idea, audience, geography, industry and questions. All five fields go to Tavily
   as one basic query and to the configured AI model. Omit confidential information.
   The server does not append founder profiles, notes, tasks or plans.
3. Review the executive interpretation, quoted evidence, potential alternatives, hypotheses,
   risks, experiments and recommendations. Check original pages before relying on claims.
   Source links are external and open in a separate tab. No original URL is fetched by NextStep.
4. Choose **Approve report**, then **Save to Knowledge Base**. The saved research document
   includes source IDs, titles, URLs, UTC retrieval times and excerpts. The original structured
   record remains available in report history. Use Workflows to reject unwanted proposals.
5. Select **Propose task** or **Propose goal** beside an experiment or next step. In Workflows,
   inspect the proposal, approve and execute it. A proposed task defaults to 30 minutes.
   Neither proposing nor executing an action changes an approved plan.

### API and safety notes

- POST `/api/founders/{founder_id}/assistants/market` accepts idea, audience, geography,
  industry and questions. The existing session, CSRF and workspace rules apply.
- POST `/api/founders/{founder_id}/assistants/market/{execution_id}/actions` accepts
  kind (task or goal), section (experiments or next_steps) and a zero-based index.
  Actions resolve text from a saved report in that same workspace.
- Startup adds the market_requests quota table and the market_report and market_action
  workflow definitions. Reports and actions are read-only proposals. Regenerate rather
  than editing the recorded evidence. Approval and execution use existing workflow routes.
- Attempts count toward a rolling limit of five per account and thirty per instance database
  per hour, including provider failures. This does not enforce a monthly credit budget.
  A missing key returns 503 without consuming a search. A provider error, unusable results
  or invalid model response creates no proposal. Use supplied material if unavailable.
- Search requests use a fixed HTTPS endpoint, no redirects and a 12-second HTTPX timeout.
  Up to three excerpts are retained from five results. Quotes must match a sentence in the
  corresponding normalized search excerpt. Matching checks attribution, not the accuracy
  of the original, relevance of a competitor, or truth of AI interpretations. Retrieved
  text is untrusted. The model has no tools or execution path. Review suggestions carefully.
- Tests use controlled Tavily and AI responses. To verify live after configuring credentials,
  use a non-confidential brief, compare each quote with its source, save a reviewed report
  and verify a proposed follow-up leaves tasks and goals unchanged until execution.
