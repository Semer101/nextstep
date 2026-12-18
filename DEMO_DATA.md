# Demo Data — Atelier Nord

A compact, fictional demo workspace for NextStep, persisted entirely through the backend API and SQLite database. All records are marked as demo data. Each account gets its **own private copy** — the demo founder is owned through the `ownership` table like any other profile, so one user's demo edits never appear in another account.

## The workspace

- **Business:** Atelier Nord (Demo) — "(Demo)" suffix marks it as demo data
- **Founder persona:** Alex Morgan (referenced in the business description)
- **Description:** Early-stage online clothing brand preparing a small first product launch
- **Stage:** Validation (pre-launch)
- **Main goal:** Prepare for a controlled first product launch
- **Available time:** 120 minutes/day

## What gets seeded

| Area | Records |
| --- | --- |
| Goals | 2 — validate the target customer (60%), secure first supplier quotes (30%) |
| Tasks | 3 — one completed (launch date/channels), one in progress (supplier quotes), one todo (launch announcement draft) |
| Knowledge docs | 2 — customer discovery notes and the brand positioning decision; content labels founder-reported facts vs. assumptions |
| Plans | 1 — approved, so Command Center priorities, Telegram `/plan`, and adaptive replan work immediately |
| Workflow executions | 1 — writing assistant draft PROPOSED (pending human approval; approving and executing it creates a real draft) |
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

- The seeded plan is `approved` so priorities and replanning work out of the box; any newly generated or revised plan still stays `proposed` until a human approves it in Plan Review.
- The workflow proposal stays `PROPOSED` until a human approves and executes it — execution writes the draft through the real path.
- The knowledge docs distinguish founder-reported facts from unverified assumptions.
- The writing draft is marked "DRAFT — requires founder review" with placeholder fields.
- Time Saved values come only from recorded `planning_sessions` rows.
