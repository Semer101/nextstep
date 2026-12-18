# Adaptive Planning

Adaptive planning revises the founder's current approved plan after task progress changes. It uses the existing task IDs, goals, dependencies, approval lifecycle, and plan item structure.

## Founder flow

1. Create and approve an initial plan in **Workflows → Plan Review**.
2. In **Tasks & Goals**, record work as to do, in progress, completed, or blocked. Use **This task is delayed** for delays that do not change the task's status. Update deadlines when the founder has a real change to record.
3. In **AI Assistants → Planning Assistant**, set available minutes and choose **Replan from progress**.
4. Review the new revision's recorded change summary, AI assumptions, blockers, and schedule. Edit or reject it, or explicitly approve it.

The approved plan remains active while a revision is proposed. Approval supersedes the earlier plan. A pending proposal must be reviewed or rejected before another revision can be created. Approval is blocked if task records changed after the proposal was generated; create a fresh revision instead.

## Progress and dependency rules

- Task status, delay flags, deadlines, dependencies, and available minutes come from founder records. The revision stores a snapshot and a concise comparison with the last approved plan.
- AI assumptions are displayed separately from recorded changes.
- Completed tasks remain visible in adaptive revisions with zero minutes, cannot be removed or rescheduled, and are not counted as active work.
- Blocked tasks stay visible but are deferred. The schedule is constrained to the selected available minutes.
- The `dependencies` field remains free text for compatibility. A dependency is enforced only when its text names a task as `Task #<id>`, `#<id>`, or includes that task's exact title. Other dependency notes are provided as context and may be surfaced as clarifications; they are not treated as verified links.
- Explicit dependencies are scheduled before dependent tasks. Unknown prerequisites and dependency cycles are left unscheduled and flagged for founder review.
- The agent does not infer completed work or invent deadline changes.

## API

`POST /api/founders/{founder_id}/plans/replan` accepts the same `PlanGenerateRequest` shape as normal planning, including an optional `available_minutes_override`. It returns a `proposed` `PlanOut` with `revision_number`, `revision_of_plan_id`, `change_summary`, and `progress_snapshot`. Existing edit, approve, and reject endpoints remain the human checkpoint.

The endpoint returns `409` when there is no approved base plan, a proposal is already pending, or source state changed while the model was working; `503` when the configured provider is unavailable; and `502` for malformed or inconsistent AI output.

## Demo scenario

1. Load Atelier Nord using **Load Atelier Nord demo**.
2. In Workflows, reject the seeded pending plan so there is no proposal awaiting review. The approved base plan remains available.
3. In Tasks & Goals, mark **Research potential suppliers** in progress or completed, mark **Compare supplier pricing** delayed, and move one task deadline to a real test date.
4. In AI Assistants, set available minutes to `60` and choose **Replan from progress**.
5. In Workflows, inspect the recorded changes and the AI assumptions separately. Confirm that completed work is retained, blocked tasks are deferred, and the approved plan is still active.
6. Approve the revision and inspect Plan History to see the previous plan become superseded.

Live generation needs the configured AI provider. The API tests use deterministic mock output and do not require a model server.
