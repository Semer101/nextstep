# Time-Saved Report — NextStep

## Measurement Methodology

NextStep tracks planning duration honestly without fabricating time-saving statistics:

- **Manual Baseline (`manual_baseline`):** Time (in seconds) a founder spends manually reviewing tasks, checking dependencies, and building a daily schedule without NextStep.
- **NextStep Assisted (`nextstep_assisted`):** Time (in seconds) from generating an AI proposal to completing human review and clicking **Approve**.
- **Calculation:**
  $$\text{Time Saved (s)} = \overline{T}_{\text{manual}} - \overline{T}_{\text{assisted}}$$
  $$\text{Time Saved (\%)} = \frac{\overline{T}_{\text{manual}} - \overline{T}_{\text{assisted}}}{\overline{T}_{\text{manual}}} \times 100$$

## Estimates vs. Measured Results

| Metric | Source | Status |
| --- | --- | --- |
| Manual baseline planning time | User-logged stopwatch session via **Progress & Report** | **Measured** (when logged by founder) |
| NextStep-assisted planning + review time | User-logged session via **Progress & Report** | **Measured** (when logged by founder) |
| AI generation latency (`generation_duration_ms`) | Recorded automatically by backend per plan | **Measured** |
| Pre-populated default savings | None | **Not used** — NextStep displays `"Pending data"` until both baseline and assisted sessions are recorded. |

## How to Record a Comparison

1. Time yourself manually prioritizing the 6 demo tasks on paper/notes, then log the duration under **Manual Planning Baseline** in **Progress & Report**.
2. Time yourself generating, reviewing, editing, and approving the plan in NextStep, then log the duration under **NextStep Assisted + Review**.
3. NextStep computes the exact difference and percentage saved from your recorded sessions.
