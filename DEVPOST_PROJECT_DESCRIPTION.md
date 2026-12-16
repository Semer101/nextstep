# Devpost Project Description — NextStep

> Paste-ready copy for the Devpost "About" section. Fill `[REPO URL]` and `[VIDEO URL]` before submitting.

---

## NextStep — Know what matters. Decide what's next.

**Tagline:** An AI planning assistant that turns a founder's overwhelming task list into a realistic daily plan — and never decides for them.

### The problem

Early-stage founders are their own CEO, marketer, and operations team. Every morning they face a wall of tasks — supplier research, customer interviews, inventory math, launch checklists — with maybe two hours to spare. The bottleneck isn't effort; it's deciding *what matters today* and defending that choice.

Generic AI chat tools make this worse: they produce plausible-sounding advice with no memory of your tasks, no respect for your time budget, and no checkpoint before anything happens.

### The solution

**NextStep is a Founder Operating System with three focused AI assistants and a hard human-approval checkpoint.** It reads your goals, tasks, deadlines, dependencies, and available minutes — then *proposes* a concrete daily plan you can inspect, edit, reorder, and approve. Nothing the AI suggests takes effect until you say so.

### How it works

1. **You set up your business** — name, stage, main goal, minutes available per day.
2. **You capture goals and tasks** — deadlines, estimates, importance, urgency, dependencies.
3. **The Planning Assistant proposes a plan** — priority order, time allocations per task, plus explicit assumptions, clarifications, and blockers.
4. **You review it like a proposal, not a verdict** — reorder items, adjust minutes, defer tasks, or reject outright.
5. **You approve** — and only then does the plan become your day.

Two more assistants extend the same propose→review→approve pattern:

- **Research Assistant** organizes your discovery notes and Knowledge Base into founder facts, interpretations, and unverified assumptions — it never browses the web or invents sources.
- **Writing Assistant** drafts launch checklists, outreach emails, social plans, briefs, and interview scripts — always labeled drafts, always behind approval.

### What makes it an AI agent / workflow

NextStep isn't a single prompt box. It's a pipeline: structured prompts → schema-validated JSON → semantic checks (e.g. the AI can't reference completed or unknown tasks) → persisted proposal → versioned human decision → conditional execution. Assistants produce **workflow executions** that move through `PROPOSED → APPROVED → EXECUTED`, and editing a proposal increments its version and *forces re-approval* before anything can run.

### Human-in-the-loop by design

- Every plan is created `proposed`; there is **no auto-approve code path**.
- Execution is blocked server-side unless a proposal is `APPROVED` *and* its approved version matches the current version.
- AI outputs separate facts from interpretations from assumptions, and prompts forbid fabricating suppliers, prices, citations, or statistics.
- If the model is unreachable or returns garbage, you get an honest `503`/`502` — never a silently faked plan.

### Tech stack

- **Frontend:** React 18, TypeScript, Vite, Tailwind CSS
- **Backend:** Python 3.13, FastAPI, Pydantic v2
- **Database:** SQLite
- **Runtime AI:** pluggable provider — local **Ollama** with open-weight `qwen2.5:3b` (free, private) by default, or any OpenAI-compatible API
- **Optional automation:** self-hosted n8n webhook for approved external actions

### Responsible AI

See `RESPONSIBLE_AI.md` and `AI_DISCLOSURE.md` in the repo: server-side approval enforcement, no fabricated evidence, measured (not invented) time-saved metrics, disclosed development-time AI tools, and documented limitations including the lack of authentication in this MVP.

### Try it

- **Repo & setup:** `[REPO URL]` — see `README.md` / `JUDGE_SETUP_GUIDE.md` (free: Python + Node + Ollama, or the hosted Render URL)
- **Demo video:** `[VIDEO URL]` (under 3 minutes)
- **Demo workspace:** one click seeds "Atelier Nord," a fictional pre-launch clothing brand with goals, 12 tasks, knowledge docs, plan history, and pending approvals
