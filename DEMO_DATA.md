# Demo Data — Atelier Nord

A comprehensive, fictional demo workspace for NextStep, persisted entirely through the backend API and SQLite database. All records are marked as demo data. Each account gets its **own private copy** — the demo founder is owned through the `ownership` table like any other profile, so one user's demo edits never appear in another account.

## The workspace

- **Business:** Atelier Nord (Demo) — "(Demo)" suffix marks it as demo data
- **Founder persona:** Alex Morgan (referenced in the business description)
- **Description:** Early-stage online clothing brand focused on thoughtfully designed everyday clothing and a small curated collection of essentials
- **Stage:** Validation (pre-launch)
- **Main goal:** Prepare for a controlled first product launch
- **Available time:** 120 minutes/day

## What gets seeded

| Area | Records |
| --- | --- |
| Goals | 5 — validate customer, identify suppliers, estimate inventory costs, launch checklist, social content plan (varied progress) |
| Tasks | 12 — mixed completed / in-progress / todo / blocked, with dependencies and sensible priorities |
| Knowledge docs | 5 — customer discovery notes, positioning decision, product ideas, competitor notes, supplier checklist; content labels founder-provided facts vs. observations vs. assumptions |
| Plans | 3 — superseded → approved (history) → proposed (awaiting review); proposed plan totals ≤ 120 min with explicit assumptions, clarifications, blockers |
| Workflow executions | 3 — research synthesis EXECUTED (created a Knowledge Base doc via the real approval path), writing draft EXECUTED (created an approved draft), weekly planning summary PROPOSED (pending human approval) |
| Planning sessions | 2 measured sessions (manual baseline + NextStep-assisted) so Time Saved shows real computed values |

## Seed & reset

```bash
# Seed (idempotent — safe to run repeatedly, never duplicates)
curl -X POST http://localhost:8000/api/demo/seed

# In the UI: sidebar → "Load Atelier Nord demo"

# Reset ONLY the demo workspace (deletes demo founder + cascaded data)
curl -X POST http://localhost:8000/api/demo/reset
# In the UI: sidebar → demo workspace chip → "Reset"
```

- `POST /api/demo/seed` returns the account's existing demo founder if already seeded (HTTP 201 either way). Seeding requires a signed-in session.
- `POST /api/demo/reset` deletes only the caller's demo founder (`Atelier Nord (Demo)`); all related rows cascade, including Telegram links and market-request quota rows scoped to that account's demo. Returns 404 if no demo workspace exists. Other accounts' data is untouched.
- Verified by `backend/tests/test_demo_seed.py`.

## Honesty guarantees

- The proposed plan stays `proposed` until a human approves it in Plan Review.
- Executed workflows went through real `approve → execute` transitions (`approved_version == proposal_version`, `human_decision = approved`).
- The research example contains no `external_source_facts` — no web research is claimed.
- The writing draft is marked "DRAFT — requires founder review" with placeholder fields.
- Time Saved values come only from recorded `planning_sessions` rows.
