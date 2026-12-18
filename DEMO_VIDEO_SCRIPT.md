# Demo Video Script — NextStep

**Target runtime:** 2 minutes 50 seconds (safety margin under the 3:00 limit)
**Format:** Screen recording + voiceover. Record at 1080p, browser zoom ~110–125% for readability.
**Prerequisite:** Ollama running with `qwen2.5:3b` pulled (for the live generation beat), backend on `:8000`, frontend built and served. A **no-AI fallback** is noted where relevant — see §F.

> Tip: do a full rehearsal run first. AI generation on a 3B local model can take 20–60s — the script builds in a pause. If it runs long, trim the Tasks & Goals beat first.

---

## Shot list & script

### 0:00 – 0:15 · The problem

**On screen:** Title card or the NextStep sign-in screen. Optionally a quick flash of the Tasks page (3 tasks visible).

**Narration:**
> "Every founder knows this moment: too many tasks, too little time, and no idea what actually matters today. I'm Alex — I run Atelier Nord, a pre-launch clothing brand — and my to-do list is a mess."

**Visual moment:** Hold on the "NextStep" wordmark for the final 2 seconds.

---

### 0:15 – 0:38 · Sign in, what NextStep is, seed the demo

**On screen:** Sign-in screen → **Register** (type a fictional email + password quickly, or cut to already-signed-in) → click **"Load Atelier Nord demo"** in the sidebar → workspace loads → lands on Command Center.

**Narration:**
> "NextStep is a founder operating system with AI assistants that *propose* — and a human who *decides*. Everything I create stays private to my account. Let me show you a real workspace — one click seeds a fictional business: goals, tasks, research notes, and pending AI proposals."

**Clicks:** Register/sign in → sidebar → **Load Atelier Nord demo**.

---

### 0:38 – 0:58 · Command Center

**On screen:** Command Center — greeting, business overview (stage, 120 min available, 2 goals, 1/3 tasks done), Today's priorities from the approved plan, "pending AI recommendations", Recent activity feed.

**Narration:**
> "This is my command center. I can see my stage, my time budget — 120 minutes today — my goals, and what's already done. Today's priorities come from my last approved plan. And down here: AI proposals waiting for my decision. Nothing happens without me."

**Visual moment:** Cursor drifts over the "Awaiting your decision" card — do not click yet.

---

### 0:58 – 1:16 · Tasks & Goals (compressed)

**On screen:** Click **Tasks & Goals** — scroll the task list showing mixed statuses (completed / in progress / todo), deadlines, dependencies. Optionally toggle **This task is delayed** on one task (sets up the replan beat).

**Narration:**
> "My tasks carry deadlines, estimates, importance, and dependencies — the announcement draft is blocked until supplier quotes land. When something slips, I flag it — that context is what the AI plans against."

**Clicks:** Sidebar → **Tasks & Goals**, scroll once, toggle delayed on one task → sidebar → **AI Assistants**.

---

### 1:16 – 1:52 · Generate an AI plan (live)

**On screen:** AI Assistants → **Planning** tab. Show the form (context note optional, minutes override). Click **Generate plan**. Wait for the proposal (spinner → success message).

**Narration:**
> "Here's the core loop. I ask the Planning Assistant for today's plan — it knows my goals, my deadlines, my dependencies, and that I only have 120 minutes. *(beat while it generates)* The AI just proposed a schedule: what to do first, how long each task gets — and why."

**Click:** **Generate plan** → wait → success toast appears.

**Fallback (§F):** If no AI provider is configured, skip generation and say: *"Live generation needs the AI provider — but I already have an approved plan and a pending assistant proposal seeded. Let's review those instead."* Continue to Workflows → approve/execute the seeded workflow proposal (the checkpoint beat is identical).

---

### 1:52 – 2:16 · Plan Review — inspect, explain, edit

**On screen:** Sidebar → **Workflows**. The "Plan review & approval" section shows the proposed plan: ordered items, allocated minutes vs. available, per-task explanations, assumptions, clarifications, blockers. Demonstrate ONE edit: click **Move down** on an item (or change Allocated minutes), then **Save edits**.

**Narration:**
> "This is the important part — the AI proposed, but I decide. I can see exactly why each task was scheduled: supplier research comes first because pricing affects my inventory budget — and the plan flags that as an *assumption* I should confirm. I don't fully agree with the order, so I move a task down and trim its minutes. Editing bumps the version — which means it needs my approval again."

**Clicks:** **Move down** on item 2 (or adjust minutes) → **Save edits** → toast confirms.

**Visual moment:** Pause on the Assumptions / Clarifications / Blockers panels — these are the honesty features.

---

### 2:16 – 2:33 · THE HUMAN CHECKPOINT — approve

**On screen:** Click **Approve Plan**. Status flips to APPROVED; the previously approved plan shows SUPERSEDED. Command Center "Today's priorities" now reflects the new plan.

**Narration:**
> "And here's the checkpoint: I explicitly approve. This is enforced on the server — no AI output ever executes on its own, and it can't even see another account's data. My old plan is superseded, and today's priorities update instantly."

**Click:** **Approve Plan** → status badge changes → optionally click **Command Center** to show updated priorities.

---

### 2:33 – 2:45 · Proof it compounds

**On screen:** Quick cuts: **Workflows** — the pending writing-draft proposal: click **Approve**, then **Execute** (no AI call needed — the draft was pre-generated); open the resulting draft briefly; **Knowledge Base** — the two seeded research/decision docs; **Progress & Time Saved** — the computed time-saved figure with its methodology note.

**Narration:**
> "The same approve-then-execute pattern runs my research, market-research, and writing assistants — watch: I approve this proposal and the draft is created instantly, no AI call needed. Market reports verify every quote against the actual search source. And NextStep measures the time it saves me — honestly, from sessions I actually log."

**Clicks:** Workflows → approve → execute the pending proposal → Drafts (open the new draft) → Knowledge Base → Progress.

---

### 2:45 – 2:55 · Close

**On screen:** Back to Command Center or a clean title card: "NextStep — the AI proposes. You decide."

**Narration:**
> "NextStep doesn't replace my judgment — it frees it. Less time organizing work, more time running the business. NextStep: know what matters, decide what's next."

---

## F. Recording checklist & fallbacks

- [ ] `ollama serve` running + `ollama pull qwen2.5:3b` done **before** recording (verify with a test plan generation).
- [ ] Backend running: `cd backend && .\.venv\Scripts\uvicorn.exe app.main:app --port 8000`
- [ ] Frontend built (`npm run build`) so `:8000` serves the app directly, or `npm run dev` on `:5173`.
- [ ] A test account already registered (registering on camera is fine but adds ~10s — decide during rehearsal).
- [ ] Demo already seeded (idempotent — the seed button is safe).
- [ ] Browser: hide bookmarks bar, 110–125% zoom, notifications off. **Never show real credentials.**
- [ ] **If live generation fails during recording:** use the seeded approved plan for priorities/replan context and the pending workflow proposal for the review/approve/execute beats — narrate: *"This proposal was generated earlier by the same pipeline — here's what review looks like."* The checkpoint beat is identical.
- [ ] **If approving the generated plan:** it supersedes the seeded approved plan — that's correct behavior; the narration already covers it.
- [ ] Optional beat if time allows: in Tasks & Goals mark a task delayed → AI Assistants → **Replan from progress** (needs provider) — shows adaptive planning. Cut this first if running long.
- [ ] Keep total ≤ 2:55. If long, cut the Tasks & Goals scroll beat first, then tighten narration — never cut the approve moment.
