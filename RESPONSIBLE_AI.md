# Responsible AI — NextStep

NextStep is designed around **human agency** and **epistemic transparency**:

1. **Human-in-the-Loop Enforcement (Server-Side):**
   - `POST /api/founders/{id}/plans/generate` always persists plans with `status = 'proposed'`.
   - There is no auto-approval path. Only an explicit `POST /api/plans/{id}/approve` call from the founder transitions a `proposed` plan to `approved`.
   - Approved, rejected, and superseded plans cannot be silently edited.

2. **Explainability Without Hidden Chain-of-Thought:**
   - The system prompt forbids exposing private chain-of-thought and requires concise, checkable explanations per task.
   - AI-generated **Assumptions**, **Clarifications**, and **Dependencies/Blockers** are surfaced in dedicated UI panels so founders can spot unverified premises immediately.

3. **No Fabricated Evidence:**
   - The AI is instructed never to invent real-world supplier names, competitor metrics, prices, or market data.
   - Time-saved metrics are computed strictly from logged `planning_sessions` and display `"Pending data"` / `"Not recorded"` rather than fabricated estimates.

4. **Graceful Failure & Local Privacy:**
   - Business and task data stay in a local SQLite database (`nextstep.db`) and are sent only to the local Ollama instance.
   - Malformed AI JSON responses trigger a single corrective retry; if still invalid, NextStep returns `502 Bad Gateway` without saving an invalid plan.
   - Secrets and API keys are not required and never committed to the repository.

5. **Known Limitations:**
   - Small local models (3B parameters) can occasionally miss subtle multi-hop dependencies; the Plan Review editor exists specifically so the founder can reorder tasks and adjust minutes before approval.
   - Requires Ollama to be installed and running locally for live AI plan generation.
