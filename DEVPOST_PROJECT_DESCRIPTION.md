# Devpost Project Description — NextStep

> Paste-ready copy for the Devpost "About" section. Fill `[REPO URL]` and `[VIDEO URL]` before submitting.

---

## NextStep — Know what matters. Decide what's next.

**Tagline:** An AI founder operating system that turns a task list into a realistic daily plan — proposes everything, decides nothing for you.

### The problem

Early-stage founders are their own CEO, marketer, and operations team. Every morning they face a wall of tasks — supplier research, customer interviews, inventory math, launch checklists — with maybe two hours to spare. The bottleneck isn't effort; it's deciding *what matters today* and defending that choice when plans fall apart mid-day.

Generic AI chat tools make this worse: they produce plausible-sounding advice with no memory of your tasks, no respect for your time budget, and no checkpoint before anything happens.

### The solution

**NextStep is a Founder Operating System with four AI assistants and a hard human-approval checkpoint on everything.** It reads your goals, tasks, deadlines, dependencies, and available minutes — then *proposes* a concrete daily plan you can inspect, edit, reorder, and approve. When your day changes, it *replans from your actual progress* — and still waits for you.

### How it works

1. **You create an account and set up your business** — name, stage, main goal, minutes available per day. Workspaces are isolated per account (Argon2id auth, secure sessions).
2. **You capture goals and tasks** — deadlines, estimates, importance, urgency, dependencies, delay flags.
3. **The Planning Assistant proposes a plan** — priority order, time allocations, plus explicit assumptions, clarifications, and blockers.
4. **You review it like a proposal, not a verdict** — reorder items, adjust minutes, defer tasks, or reject outright.
5. **You approve** — and only then does the plan become your day. Approving a newer plan supersedes the old one.
6. **When reality changes** — a task completes, gets blocked, or gets delayed — **Replan from progress** generates a revision grounded in a recorded snapshot of what actually happened, with a plain-language change summary. Your approved plan stays active until you approve the revision.

Three more assistants extend the same propose→review→approve pattern:

- **Research Assistant** organizes your discovery notes and Knowledge Base into founder facts, interpretations, and unverified assumptions.
- **Market Research Assistant** runs live web search (Tavily, Serper, or Brave) on a brief *you* type — idea, audience, geography, industry, questions — and returns a report where every quote is verified verbatim against a retrieved source. Saving it to your Knowledge Base or converting a finding into a task are separate approvals.
- **Writing Assistant** drafts launch checklists, outreach emails, social plans, briefs, and interview scripts — always labeled drafts, always behind approval.

Optional **Telegram integration** lets you check today's plan, tasks, and mark work done from your phone — commands are read-only or task-status updates; approvals stay in the app.

### What makes it an AI agent / workflow

NextStep isn't a single prompt box. It's a pipeline: structured prompts → schema-validated JSON → semantic checks (the AI can't reference completed or unknown tasks) → deterministic constraint validation (dependency order, blocked tasks, time budget) → persisted proposal → versioned human decision → conditional execution. Plans and workflows move through explicit lifecycles (`proposed → approved → executed`), and editing a proposal increments its version and *forces re-approval* before anything can run.

### Human-in-the-loop by design

- Every output is created `proposed`; there is **no auto-approve code path** — enforced server-side, not just hidden in the UI.
- Execution is blocked unless a proposal is `APPROVED` *and* its approved version matches the current version.
- Adaptive revisions can't smuggle changes: the model's output is re-validated deterministically, and approval is rejected (`409`) if tasks changed after the proposal was generated.
- Market report "quotes" must verbatim-match retrieved search excerpts — the model cannot fabricate citations.
- If the model is unreachable or returns garbage, you get an honest `503`/`502` — never a silently faked result.

### Tech stack

- **Frontend:** React 18, TypeScript, Vite, Tailwind CSS
- **Backend:** Python 3.13, FastAPI, Pydantic v2
- **Database:** SQLite (19 tables)
- **Auth:** Argon2id passwords, hashed session tokens, `__Host-` cookies, CSRF, login throttling, per-account data isolation
- **Runtime AI:** pluggable provider — local **Ollama** with open-weight `qwen2.5:3b` (free, private) by default, or any OpenAI-compatible API. The hosted demo runs on **Groq's free tier** (`openai/gpt-oss-120b`, open-weight, ~30 req/min)
- **Optional services:** Tavily/Serper/Brave (live market search), Telegram Bot API (mobile commands + scheduled nudges), self-hosted n8n (approved external actions)

### Responsible AI

See `RESPONSIBLE_AI.md` and `AI_DISCLOSURE.md`: server-side approval enforcement, verified citations, no fabricated evidence, measured (not invented) time-saved metrics, disclosed development-time AI tools, and documented limitations (no email verification/password reset; ephemeral SQLite on the free tier).

### Try it

- **Repo & setup:** `[REPO URL]` — see `README.md` / `JUDGE_SETUP_GUIDE.md` (free: Python + Node + Ollama locally, or the hosted Render URL)
- **Demo video:** `[VIDEO URL]` (under 3 minutes)
- **Demo workspace:** register any account and one click seeds "Atelier Nord," a fictional pre-launch clothing brand with goals, 12 tasks, knowledge docs, plan history, market-research samples, and pending approvals
