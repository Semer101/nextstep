import "@testing-library/jest-dom/vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { AssistantsPage } from "../pages/AssistantsPage";
import { CommandCenterPage } from "../pages/CommandCenterPage";
import { KnowledgeBasePage } from "../pages/KnowledgeBasePage";
import { ProgressPage } from "../pages/ProgressPage";
import { SetupPage } from "../pages/SetupPage";
import { TasksPage } from "../pages/TasksPage";
import { WorkflowsPage } from "../pages/WorkflowsPage";
import type { Founder, Goal, KnowledgeDoc, Plan, Task, WorkflowExecution } from "../types";

const FOUNDER: Founder = {
  id: 1,
  business_name: "Atelier Nord",
  business_description: "Minimalist clothing brand.",
  business_stage: "validation",
  main_goal: "Finalize supplier quotes",
  available_minutes_per_day: 120,
  created_at: "2026-12-17T00:00:00Z",
};

const TASKS: Task[] = [
  {
    id: 10,
    founder_id: 1,
    title: "Research potential suppliers",
    description: "Shortlist 3 manufacturers.",
    deadline: "2026-12-20",
    estimated_minutes: 45,
    importance: "critical",
    urgency: "high",
    dependencies: "",
    status: "todo",
    is_delayed: false,
    created_at: "2026-12-17T00:00:00Z",
    updated_at: "2026-12-17T00:00:00Z",
  },
  {
    id: 11,
    founder_id: 1,
    title: "Plan social media content",
    description: "Draft 5 teaser posts.",
    deadline: null,
    estimated_minutes: 25,
    importance: "low",
    urgency: "low",
    dependencies: "",
    status: "completed",
    is_delayed: false,
    created_at: "2026-12-17T00:00:00Z",
    updated_at: "2026-12-17T00:00:00Z",
  },
];

const GOALS: Goal[] = [
  {
    id: 1,
    founder_id: 1,
    title: "Secure 3 supplier quotes",
    description: "",
    target_date: "2026-12-24",
    progress_percent: 40,
    status: "active",
    created_at: "2026-12-17T00:00:00Z",
    updated_at: "2026-12-17T00:00:00Z",
  },
];

const DOCS: KnowledgeDoc[] = [
  {
    id: 5,
    founder_id: 1,
    title: "Customer Discovery Notes",
    doc_type: "customer_discovery",
    content: "Buyers prefer heavyweight organic cotton.",
    source_url: null,
    retrieved_at: null,
    tags: "discovery",
    created_at: "2026-12-17T00:00:00Z",
    updated_at: "2026-12-17T00:00:00Z",
  },
];

const PROPOSED_PLAN: Plan = {
  id: 100,
  founder_id: 1,
  created_at: "2026-12-17T00:00:00Z",
  reviewed_at: null,
  status: "proposed",
  total_estimated_minutes: 45,
  available_minutes_snapshot: 120,
  assumptions: ["Assumes supplier research provides MOQ."],
  clarifications: ["Confirm target batch size."],
  blockers: [],
  summary: "Focus on supplier research first.",
  rejection_reason: null,
  ai_provider: "ollama",
  ai_model: "qwen2.5:3b",
  generation_duration_ms: 500,
  revision_number: 1,
  revision_of_plan_id: null,
  change_summary: [],
  progress_snapshot: [],
  items: [
    {
      id: 1,
      plan_id: 100,
      task_id: 10,
      task_title: "Research potential suppliers",
      task_status: "todo",
      task_is_delayed: false,
      task_estimated_minutes: 45,
      suggested_order: 1,
      allocated_minutes: 45,
      explanation: "Unblocks inventory budget.",
      is_deferred: false,
    },
  ],
};

const PROPOSED_EXEC: WorkflowExecution = {
  id: 200,
  founder_id: 1,
  workflow_id: 2,
  workflow_key: "research_synthesis",
  workflow_name: "Research Material Synthesis",
  assistant_role: "research",
  status: "PROPOSED",
  proposal_version: 1,
  approved_version: null,
  input_data: { topic: "Fabric" },
  proposed_action: "Save research synthesis to Knowledge Base",
  ai_output: { summary: "Heavyweight cotton preferred." },
  assumptions: ["Assumes 240gsm preference holds."],
  expected_consequences: "Creates a new research doc.",
  human_decision: null,
  decision_notes: null,
  execution_result: null,
  external_execution_id: null,
  created_at: "2026-12-17T00:00:00Z",
  reviewed_at: null,
  executed_at: null,
};

describe("Founder OS Pages", () => {
  it("CommandCenterPage renders empty welcome state and active overview", async () => {
    const { rerender } = render(
      <CommandCenterPage
        founder={null}
        goals={[]}
        tasks={[]}
        plans={[]}
        executions={[]}
        onNavigate={vi.fn()}
        onSeedDemo={vi.fn()}
      />
    );
    expect(screen.getByText(/Welcome to NextStep/i)).toBeInTheDocument();

    rerender(
      <CommandCenterPage
        founder={FOUNDER}
        goals={GOALS}
        tasks={TASKS}
        plans={[PROPOSED_PLAN]}
        executions={[PROPOSED_EXEC]}
        onNavigate={vi.fn()}
        onSeedDemo={vi.fn()}
      />
    );
    expect(screen.getByText(/Atelier Nord/i)).toBeInTheDocument();
    expect(screen.getByText(/2 pending AI recommendations/i)).toBeInTheDocument();
  });

  it("TasksPage supports searching and filtering tasks", async () => {
    const user = userEvent.setup();
    render(
      <TasksPage
        founder={FOUNDER}
        goals={GOALS}
        tasks={TASKS}
        onCreateGoal={vi.fn()}
        onUpdateGoal={vi.fn()}
        onDeleteGoal={vi.fn()}
        onCreateTask={vi.fn()}
        onUpdateTask={vi.fn()}
        onDeleteTask={vi.fn()}
      />
    );

    expect(screen.getByText("Research potential suppliers")).toBeInTheDocument();
    expect(screen.getByText("Plan social media content")).toBeInTheDocument();

    await user.type(
      screen.getByPlaceholderText(/Search tasks by title/i),
      "suppliers"
    );
    expect(screen.getByText("Research potential suppliers")).toBeInTheDocument();
    expect(screen.queryByText("Plan social media content")).not.toBeInTheDocument();
  });

  it("AssistantsPage switches between all 3 assistants and surfaces AI errors", async () => {
    const user = userEvent.setup();
    const onGeneratePlan = vi.fn().mockRejectedValue(new Error("Ollama offline"));
    const onRunResearch = vi.fn().mockResolvedValue(PROPOSED_EXEC);

    render(
      <AssistantsPage
        founder={FOUNDER}
        tasks={TASKS}
        knowledgeDocs={DOCS}
        latestProposedPlan={null}
        latestApprovedPlan={null}
        onGeneratePlan={onGeneratePlan}
        onReplanPlan={vi.fn().mockResolvedValue(PROPOSED_PLAN)}
        onRunResearch={onRunResearch}
        onRunWriting={vi.fn()}
        onNavigate={vi.fn()}
      />
    );

    await user.click(screen.getByRole("button", { name: /Generate Proposed Plan/i }));
    expect(await screen.findByText(/Ollama offline/i)).toBeInTheDocument();

    await user.click(screen.getByRole("tab", { name: /2\. Research Assistant/i }));
    expect(screen.getByRole("button", { name: /Propose Research Synthesis/i })).toBeInTheDocument();

    await user.click(screen.getByRole("tab", { name: /3\. Writing Assistant/i }));
    expect(screen.getByRole("button", { name: /Propose First Draft/i })).toBeInTheDocument();
  });

  it("WorkflowsPage handles plan approval and versioned workflow approval", async () => {
    const user = userEvent.setup();
    const onApprovePlan = vi.fn().mockResolvedValue(undefined);
    const onSavePlanEdits = vi.fn().mockResolvedValue(undefined);
    const onApproveExecution = vi.fn().mockResolvedValue(undefined);

    render(
      <WorkflowsPage
        founder={FOUNDER}
        definitions={[]}
        executions={[PROPOSED_EXEC]}
        plans={[PROPOSED_PLAN]}
        onSavePlanEdits={onSavePlanEdits}
        onApprovePlan={onApprovePlan}
        onRejectPlan={vi.fn()}
        onEditExecution={vi.fn()}
        onApproveExecution={onApproveExecution}
        onRejectExecution={vi.fn()}
        onExecuteWorkflow={vi.fn()}
        onNavigate={vi.fn()}
      />
    );

    await user.click(screen.getByRole("button", { name: /^Approve Plan$/i }));
    expect(onApprovePlan).toHaveBeenCalledWith(100);

    await user.click(screen.getByRole("button", { name: /Approve v1/i }));
    expect(onApproveExecution).toHaveBeenCalledWith(200, undefined);
  });

  it("KnowledgeBasePage filters documents by search query", async () => {
    const user = userEvent.setup();
    render(
      <KnowledgeBasePage
        founder={FOUNDER}
        docs={DOCS}
        drafts={[]}
        onCreateDoc={vi.fn()}
        onUpdateDoc={vi.fn()}
        onDeleteDoc={vi.fn()}
      />
    );

    expect(screen.getByText("Customer Discovery Notes")).toBeInTheDocument();
    await user.type(screen.getByPlaceholderText(/Search knowledge base/i), "nonexistent");
    expect(screen.queryByText("Customer Discovery Notes")).not.toBeInTheDocument();
  });

  it("SetupPage and ProgressPage render and submit cleanly", async () => {
    const user = userEvent.setup();
    const onUpdate = vi.fn().mockResolvedValue(undefined);
    const { rerender } = render(
      <SetupPage activeFounder={FOUNDER} onCreate={vi.fn()} onUpdate={onUpdate} />
    );
    await user.click(screen.getByRole("button", { name: /Update Profile/i }));
    expect(onUpdate).toHaveBeenCalledTimes(1);

    rerender(
      <ProgressPage
        founder={FOUNDER}
        tasks={TASKS}
        plans={[{ ...PROPOSED_PLAN, status: "approved" }]}
        timeSaved={{
          founder_id: 1,
          manual_sessions_count: 0,
          assisted_sessions_count: 0,
          avg_manual_seconds: null,
          avg_assisted_seconds: null,
          estimated_time_saved_seconds: null,
          estimated_time_saved_percent: null,
          note: "Pending data.",
        }}
        onUpdateTaskStatus={vi.fn()}
        onRecordSession={vi.fn()}
        onNavigate={vi.fn()}
      />
    );
    expect(screen.getAllByText(/Pending data/i).length).toBeGreaterThanOrEqual(1);
  });
});
