# Responsible AI — NextStep

NextStep is designed around **human agency** and **epistemic transparency**. This document describes what the AI does, what the human controls, and where the system can fail.

## 1. What the AI proposes vs. what the founder decides

| AI output | Human checkpoint | Where enforced |
| --- | --- | --- |
| Daily plan (priorities, order, minutes, explanations) | Founder edits/reorders/defers items, then clicks **Approve Plan** or **Reject** | `plans.status` transitions only via `POST /api/plans/{id}/approve` / `/reject`; only `proposed` plans are mutable |
| Research synthesis | Founder reviews facts/interpretations/assumptions, approves or rejects, then explicitly **executes** | `workflow_executions` lifecycle `PROPOSED → APPROVED → EXECUTED` |
| Writing draft | Same lifecycle; draft is saved only after approval + execution | `assistant_drafts` rows are created only by `LocalWorkflowExecutor` after approval |

**Nothing the AI produces takes effect automatically.** There is no code path that approves a plan or executes a workflow without an explicit human API call.

## 2. Server-side enforcement (not just UI)

Verified in `backend/app/repository.py` and `backend/app/workflows/service.py`:

- `create_proposed_plan` always writes `status = 'proposed'`.
- `approve_plan` rejects any plan whose status is not `proposed`; approving supersedes the previously `approved` plan for that founder.
- `edit_workflow_execution` increments `proposal_version` and resets `status = 'PROPOSED'`, `approved_version = NULL` — an edited proposal **must be re-approved**.
- `execute_approved_workflow` raises `ValueError` unless `status == 'APPROVED'` **and** `approved_version == proposal_version`. Executing an unapproved, rejected, stale-version, or already-executed workflow is impossible through the API.
- Covered by `backend/tests/test_workflow_approval_security.py`, `test_plan_approval.py`, `test_founder_os.py`.

## 3. Explainability without hidden reasoning

- System prompts forbid exposing chain-of-thought and require concise, checkable explanations.
- Structured outputs separate **founder-provided facts**, **external source facts** (only when a source URL/date was supplied), **AI interpretations**, and **unverified assumptions** — rendered in dedicated UI panels.
- Plans carry explicit `assumptions`, `clarifications`, and `blockers` arrays shown before approval.

## 4. No fabricated evidence

- Prompts forbid inventing supplier names, competitor data, prices, market statistics, citations, or customer quotes.
- Writing drafts use `[INSERT ...]` placeholders for missing data and attach `assumptions` + `review_notes`.
- The Research Assistant performs **no web browsing**; `external_source_facts` stay empty unless the founder supplies a source.
- Time-saved metrics show `"Pending data"` until real sessions are logged — no invented savings.

## 5. Graceful failure

| Failure | Behavior |
| --- | --- |
| Provider unreachable (Ollama down / bad API key / timeout) | `503` with actionable message; nothing is persisted |
| Malformed AI JSON | One corrective retry, then `502`; invalid output is never saved |
| AI references unknown/duplicate/completed task IDs | Semantic validation rejects it → retry → `502` if still invalid |
| Workflow execution provider fails (e.g. n8n down) | Execution marked `FAILED` in a committed transaction; can be reviewed |

## 6. Data, privacy, and security limitations

- **Storage:** everything lives in a local SQLite file (`backend/nextstep.db`) — founder profiles, tasks, goals, plans, knowledge docs, workflow payloads (including full AI input/output JSON), drafts, sessions.
- **Local runtime (default):** with Ollama, business data never leaves the machine.
- **Cloud provider option:** if `NEXTSTEP_AI_PROVIDER=openai_compatible` is configured, founder context (profile, task titles/descriptions, KB doc contents referenced) is sent to that third-party API. This is disclosed in `AI_DISCLOSURE.md`; judges should prefer Ollama for sensitive data.
- **Auth:** there is **no authentication or multi-user isolation** — anyone who can reach the API can read/write all founders' data. This is a hackathon MVP limitation, not a production security posture.
- **Secrets:** API keys live only in env vars / `backend/.env` (gitignored); none are committed.
- **n8n:** optional webhook is only called for `external_webhook_action` executions that are `APPROVED` with a matching version; the webhook URL is never exposed to the frontend.

## 7. Known bias and failure cases

- **Small models (3B class) can miss multi-hop dependencies** or over-trust deadline urgency; the Plan Review editor exists precisely so humans correct this before approval.
- **Prompt injection:** founder-supplied text (task descriptions, KB docs, research material) is embedded in prompts. A malicious doc could attempt to steer output — mitigated by schema validation, task-ID whitelisting, and mandatory human review, but not eliminated.
- **Garbage in, garbage out:** vague tasks produce vague plans; the system surfaces `clarifications` asking the founder to fill gaps rather than guessing silently.
- **Language:** prompts and UI are English-first; output quality in other languages is untested.
- **Demo data:** the seeded "Atelier Nord" workspace is entirely fictional and labeled as such.
