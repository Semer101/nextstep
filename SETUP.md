## Phase 1 authentication update

Run these PowerShell commands from the repository root for local setup.

```powershell
python -m venv backend/.venv
backend/.venv/Scripts/python.exe -m pip install -r backend/requirements.txt
npm.cmd --prefix frontend ci
```

Start the API with `backend/.venv/Scripts/python.exe -m uvicorn app.main:app --app-dir backend --host 127.0.0.1 --port 8000`.
In a second terminal run `npm.cmd --prefix frontend run dev`. Open the Vite URL, create an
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
- **Configurable:** Set `OLLAMA_MODEL` or `OLLAMA_BASE_URL` in `backend/.env` (copy from [backend/.env.example](backend/.env.example)).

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
npm install
npm run dev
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
