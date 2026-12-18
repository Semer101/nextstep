# Time-Saved Report — NextStep

## The task NextStep accelerates

**Building a realistic daily action plan from a founder's task list.**

Before NextStep, a founder with ~12 active tasks must manually:

1. Re-read every task (titles, descriptions, deadlines, estimates, importance, urgency, dependencies).
2. Check which tasks are blocked or depend on unfinished work.
3. Decide what fits inside today's available minutes (e.g. 120 min).
4. Order the survivors and allocate time to each.
5. Write down the reasoning so they can defend the choices later.

With NextStep, the founder opens **AI Assistants → Planning**, optionally adds a context note, clicks **Generate plan**, then reviews the proposal — checking explanations, assumptions, and blockers — edits or reorders if needed, and clicks **Approve**.

## Measurement methodology

NextStep records two kinds of planning sessions in `planning_sessions`:

| Mode | What it measures |
| --- | --- |
| `manual_baseline` | Seconds the founder spent doing the manual process above **without** NextStep (self-timed, e.g. stopwatch or phone timer) |
| `nextstep_assisted` | Seconds from clicking **Generate plan** (or **Replan from progress**) through reviewing, editing, and approving the proposal |

The backend computes (`repository.get_time_saved_summary`):

$$\text{Time Saved (s)} = \overline{T}_{\text{manual}} - \overline{T}_{\text{assisted}}$$
$$\text{Time Saved (\%)} = \frac{\overline{T}_{\text{manual}} - \overline{T}_{\text{assisted}}}{\overline{T}_{\text{manual}}} \times 100$$

Only **recorded** sessions count. The UI displays `"Pending data"` / an explanatory note until at least one session of each mode exists — no baseline is ever fabricated or pre-populated.

## What is measured vs. estimated

| Metric | Source | Status |
| --- | --- | --- |
| Manual baseline planning time | Founder-logged `manual_baseline` sessions | **Measured** (self-reported stopwatch) |
| Assisted planning + review time | Founder-logged `nextstep_assisted` sessions | **Measured** (self-reported stopwatch) |
| AI generation latency | `generation_duration_ms` recorded per plan in `plans` | **Measured** |
| Time saved | Computed from the two averages above | **Derived** — only as good as the logged inputs |
| "X minutes saved per week" projections | None | **Not claimed** — no extrapolation is shown |

## Demo workspace numbers (seeded, labeled as demo)

The Atelier Nord demo seeds two **measured** session records so judges can see the computation working end-to-end:

| Session | Duration | Notes |
| --- | --- | --- |
| Manual baseline | 1,500 s (25 min) | "manual prioritization of the week's tasks with a notebook" |
| NextStep-assisted | 480 s (8 min) | "generated plan reviewed and adjusted in NextStep" |
| **Computed saving** | **1,020 s (~17 min), 68%** | Derived by `get_time_saved_summary` |

These are **seeded demo records**, not results from a real user study. They demonstrate the measurement pipeline; real savings depend on the founder's own logged sessions.

## How a judge/founder can verify

1. Seed the demo: sidebar → **Load Atelier Nord demo**.
2. Open **Progress & Time Saved** — the computed saving appears with the methodology note.
3. Record your own comparison: time a manual prioritization pass (`manual_baseline`), then time generate→review→approve in NextStep (`nextstep_assisted`). The summary updates from your real sessions.
