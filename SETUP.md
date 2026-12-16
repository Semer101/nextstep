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
