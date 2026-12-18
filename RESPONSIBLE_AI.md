# Responsible AI — NextStep

NextStep is designed around **human agency** and **epistemic transparency**. This document describes what the AI does, what the human controls, and where the system can fail.

## 1. What the AI proposes vs. what the founder decides

| AI output | Human checkpoint | Where enforced |
| --- | --- | --- |
| Daily plan (priorities, order, minutes, explanations) | Founder edits/reorders/defers items, then clicks **Approve Plan** or **Reject** | `plans.status` transitions only via `POST /api/plans/{id}/approve` / `/reject`; only `proposed` plans are mutable; approve/reject UPDATEs are conditional on status + version |
| Adaptive plan revision | Same review flow; prior approved plan stays active until the revision is approved; stale revisions are rejected with `409` | `POST /plans/replan` + `progress_snapshot` comparison + deterministic constraint validation |
| Research synthesis | Founder reviews facts/interpretations/assumptions, approves or rejects, then explicitly **executes** | `workflow_executions` lifecycle `PROPOSED → APPROVED → EXECUTED` |
| Writing draft | Same lifecycle; draft is saved only after approval + execution | `assistant_drafts` rows are created only by `LocalWorkflowExecutor` after approval |
| Market research report | Founder reviews quotes/sources/interpretation, **Approve report** saves it to the Knowledge Base; follow-up tasks/goals are separate proposals | Report is read-only; `market/{id}/actions` creates a normal `PROPOSED` workflow execution |

**Nothing the AI produces takes effect automatically.** There is no code path that approves a plan, saves a report, or executes a workflow without an explicit human API call.

## 2. Server-side enforcement (not just UI)

Verified in `backend/app/repository.py`, `backend/app/workflows/service.py`, and `backend/app/routes/`:

- `create_proposed_plan` always writes `status = 'proposed'`; `replan` revisions also persist as `proposed`.
- `approve_plan`/`reject_plan` use conditional UPDATEs (`status='proposed'` + `proposal_version` match) — concurrent double-approval cannot corrupt state.
- `edit_workflow_execution` increments `proposal_version` and resets `status = 'PROPOSED'`, `approved_version = NULL` — an edited proposal **must be re-approved**.
- `execute_approved_workflow` raises `ValueError` unless `status == 'APPROVED'` **and** `approved_version == proposal_version`.
- Adaptive plans are re-validated deterministically after the model responds (`constrain_adaptive_plan`): task coverage, dependency ordering, blocked/deferred rules, and the time budget cannot be violated by model output.
- Market reports and actions are read-only records; converting a report finding into a task/goal creates a fresh proposal that re-enters the approval lifecycle. Market executions cannot be edited.
- Covered by `backend/tests/test_workflow_approval_security.py`, `test_plan_approval.py`, `test_founder_os.py`, `test_adaptive_planning.py`, `test_market.py`.

## 3. Explainability without hidden reasoning

- System prompts forbid exposing chain-of-thought and require concise, checkable explanations.
- Structured outputs separate **founder-provided facts**, **external source facts** (only when a source URL/date was supplied), **AI interpretations**, and **unverified assumptions** — rendered in dedicated UI panels.
- Plans carry explicit `assumptions`, `clarifications`, and `blockers` arrays shown before approval; adaptive revisions additionally show a recorded `change_summary` (what progress changed) kept separate from AI assumptions.
- Market reports label search excerpts as unverified retrievals — "original pages were not independently inspected."

## 4. No fabricated evidence

- Prompts forbid inventing supplier names, competitor data, prices, market statistics, citations, or customer quotes.
- Writing drafts use `[INSERT ...]` placeholders for missing data and attach `assumptions` + `review_notes`.
- Market Research enforces this mechanically: every AI "quote" must verbatim-match a sentence in a retrieved excerpt; commentary fields reject digits/URLs/citation markers.
- The Research Assistant performs **no web browsing**; `external_source_facts` stay empty unless the founder supplies a source.
- Time-saved metrics show `"Pending data"` until real sessions are logged — no invented savings.

## 5. Graceful failure

| Failure | Behavior |
| --- | --- |
| Provider unreachable (Ollama down / bad API key / timeout) | `503` with actionable message; nothing is persisted |
| Malformed AI JSON | One corrective retry, then `502`; invalid output is never saved |
| AI references unknown/duplicate/completed task IDs | Semantic validation rejects it → retry → `502` if still invalid |
| Adaptive replan on stale state (tasks changed mid-generation, plan already pending) | `409` — founder must review latest state and replan |
| Search provider unreachable / quota exhausted / unusable results | `503`/`502`; consumes quota only for real attempts; supplied-material Research still works |
| Telegram webhook with bad/missing secret, group chat, or forwarded message | Rejected silently; private-chat + sender-id checks enforced |
| Workflow execution provider fails (e.g. n8n down) | Execution marked `FAILED` in a committed transaction; can be reviewed |

## 6. Accounts, data, privacy, and security

- **Accounts:** Argon2id password hashing, SHA-256-hashed session tokens in `__Host-` HttpOnly cookies, 12-hour sessions, CSRF tokens on all writes, login/register throttling (40/IP + 8/email per 10 min).
- **Isolation:** every workspace route validates the requested founder/resource against the `ownership` table; unowned resources return `404`. Founder profiles cannot be reassigned. Each account gets its own private demo workspace.
- **Storage:** everything lives in a SQLite file (`backend/nextstep.db`) — profiles, tasks, goals, plans, knowledge docs, workflow payloads (including full AI input/output JSON), drafts, sessions, auth sessions, Telegram link state (hashed codes/tokens only).
- **Local runtime (default):** with Ollama, business data never leaves the machine.
- **Cloud providers:** if `openai_compatible` or a search provider (Tavily/Serper/Brave) is configured, the relevant payloads go to those third-party APIs — disclosed in `AI_DISCLOSURE.md`. Market Research sends **only the typed brief**, never other workspace data.
- **Secrets:** API keys live only in env vars / `backend/.env` (gitignored); none are committed. Telegram stores link codes and bot tokens as SHA-256 digests where possible.
- **Limitations:** no email verification, password reset, or account deletion; no audit log beyond workflow history; SQLite suits small deployments.

## 7. Known bias and failure cases

- **Small models (3B class) can miss multi-hop dependencies** or over-trust deadline urgency; the Plan Review editor exists precisely so humans correct this before approval, and adaptive replanning re-checks constraints deterministically.
- **Prompt injection:** founder-supplied text (task descriptions, KB docs, research material, market briefs) is embedded in prompts. Market Research screens excerpts and model output for injection patterns and confines quotes to verbatim excerpt matches — mitigated, not eliminated.
- **Search results can be wrong, stale, or promotional.** Quote verification proves a quote came from a retrieved page, not that the page is accurate — founders must open source links.
- **Garbage in, garbage out:** vague tasks produce vague plans; the system surfaces `clarifications` asking the founder to fill gaps rather than guessing silently.
- **Language:** prompts and UI are English-first; output quality in other languages is untested.
- **Demo data:** the seeded "Atelier Nord" workspace is entirely fictional and labeled as such; its time-saved figures are seeded records, not user-study results.
