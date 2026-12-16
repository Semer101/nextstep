# AI Disclosure — NextStep

This document distinguishes **runtime AI** (used by the NextStep application when founders generate plans) from **development AI** (used to assist with coding and documentation).

## 1. Runtime AI (Application Execution)

| Component | Provider / Runtime | Model | License | Cost / Tier | Role in NextStep |
| --- | --- | --- | --- | --- | --- |
| Task prioritization & daily schedule proposal | **Ollama** (local runtime) | `qwen2.5:3b` (default, configurable via `OLLAMA_MODEL`) | Apache 2.0 (open-weight) | Free, runs 100% locally | Analyzes founder profile and tasks; proposes priority order, time allocations, assumptions, clarifications, and blockers in structured JSON. |

### Hardware & Availability Notes
- `qwen2.5:3b` (~2 GB quantized) runs on standard consumer laptops (8+ GB RAM) without paid API keys or cloud subscriptions.
- The provider interface (`backend/app/ai/provider.py`) is abstracted (`AIPlannerProvider`) so any other eligible free/open-weight local model in Ollama (e.g., `llama3.2:3b`, `mistral:7b`) can be configured via `OLLAMA_MODEL`.
- If Ollama is not running locally, NextStep returns an explicit `503 Service Unavailable` error with instructions to start Ollama — it never fakes an AI response.

## 2. Development AI (Coding Assistant)

- **Tool:** Antigravity AI coding assistant
- **Role:** Assisted with project scaffolding, FastAPI/React implementation, Pydantic schema design, unit/integration test authoring, and documentation drafting.
- **Verification:** All backend behavior and approval state transitions were verified via `pytest` against an isolated SQLite database.
