# Submission Audit — NextStep (HETIC 2026, AI Agents for Founders Challenge)

Audited against source code at commit `0217584`. Statuses: **Complete** / **Needs Work** / **Missing**.

| # | Competition requirement | Current implementation / documentation | Status | Exact actions needed before submission |
| --- | --- | --- | --- | --- |
| 1 | English Devpost project page | `DEVPOST_PROJECT_DESCRIPTION.md` created (name, tagline, problem, solution, features, stack, human-in-the-loop, responsible AI) | **Needs Work** | Paste the description into Devpost; fill repo + demo-video placeholders once public |
| 2 | Maximum three-minute demo video | `DEMO_VIDEO_SCRIPT.md` created — 2:50 script with timestamps, clicks, narration | **Needs Work** | Record the video following the script; upload unlisted to Devpost; verify it is ≤3:00 |
| 3 | Free judge testing access | Two paths: (a) local setup needs Python 3.13 + Node 20 + Ollama (~2 GB model pull) — free but heavyweight; (b) hosted Render URL works without install but AI features need `OPENAI_API_KEY` configured | **Needs Work** | Deploy to Render, set `OPENAI_API_KEY`, confirm URL live; write the judge URL prominently on Devpost. Alternatively accept that judges use the seeded demo (all pages work without AI) |
| 4 | Public repository and setup instructions | Repo public at `github.com/Semer101/nextstep`; `README.md`, `SETUP.md`, `TESTING.md`, `JUDGE_SETUP_GUIDE.md` | **Complete** | None — verify repo visibility is "Public" on GitHub |
| 5 | Architecture diagram | `ARCHITECTURE.md` — Mermaid diagram covering SPA, FastAPI, SQLite (10 tables), provider abstraction, 3 assistants, workflow layer, n8n option, approval guards | **Complete** | Render the Mermaid on Devpost/GitHub (GitHub renders it natively) |
| 6 | AI Disclosure Statement | `AI_DISCLOSURE.md` rewritten — runtime providers (Ollama `qwen2.5:3b` open-weight / OpenAI-compatible), dev tools (Antigravity Gemini 4 Hydrogen, Devin SWE-2 Flash), call counts, **estimated** token ranges (explicitly labeled unmeasured), limitations | **Complete** | Paste/link on Devpost; keep token figures labeled as estimates |
| 7 | Time-Saved Report | `TIME_SAVED_REPORT.md` — concrete task (daily plan building), manual-vs-assisted methodology, measured-vs-estimated table, demo seeded sessions labeled as demo | **Complete** | Link on Devpost. Do NOT claim the seeded 68% as a real result |
| 8 | Human Judgment section | `RESPONSIBLE_AI.md` + in-app Plan Review — edit/reorder/defer/remove/approve/reject; server-side enforcement verified in `repository.py` + `workflows/service.py` + security tests | **Complete** | Ensure Devpost text explicitly says approval is enforced server-side |
| 9 | Responsible AI section | `RESPONSIBLE_AI.md` — proposal/decision split, no fabricated evidence, graceful failure, data/privacy limits (no auth — MVP), bias & failure cases | **Complete** | Link on Devpost |
| 10 | AI-assisted development disclosure | `AI_DISCLOSURE.md` §B — Antigravity + Devin listed with models and plans | **Complete** | None |

## Verified facts behind the audit

- **63 backend tests pass** (`pytest backend/tests`), **12 frontend tests pass** (`npm run test`), `npm run build` clean — re-verified during this audit.
- Human checkpoint is enforced **server-side**: plans only leave `proposed` via explicit approve; workflow execution requires `APPROVED` + `approved_version == proposal_version`; edits reset approval. See `test_workflow_approval_security.py`.
- No token usage is measured anywhere in the code — all token figures in `AI_DISCLOSURE.md` are labeled estimates.
- The Research Assistant performs **no web research** — it only organizes founder-supplied material.
- Demo workspace seeds real executed workflows (research→KB doc, writing→draft) through the genuine approve→execute path.

## Known gaps / risks for judges

1. **Live AI on the hosted URL requires `OPENAI_API_KEY`.** Without it, plan/research/writing generation returns `503`. The rest of the app works. Decide before submission whether to fund a small API credit or direct judges to local Ollama setup.
2. **Render free tier is ephemeral** — seeded demo data disappears on redeploy/restart. Judges may need to click "Load Atelier Nord demo" again (one click, documented).
3. **No authentication** — fine for a demo, must not be presented as production-ready.
4. **AUTOMATED_TEST_REPORT.md** predates Phase 3 (says 59 backend / 11 frontend tests); current counts are 63 / 12 — numbers in `TESTING.md`/`README` are authoritative.
