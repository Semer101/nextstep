import { useCallback, useEffect, useRef, useState } from "react";
import { api } from "./api/client";
import { Layout } from "./components/Layout";
import { AssistantsPage } from "./pages/AssistantsPage";
import { CommandCenterPage } from "./pages/CommandCenterPage";
import { KnowledgeBasePage } from "./pages/KnowledgeBasePage";
import { ProgressPage } from "./pages/ProgressPage";
import { TelegramPanel } from "./components/TelegramPanel";
import { SetupPage } from "./pages/SetupPage";
import { TasksPage } from "./pages/TasksPage";
import { WorkflowsPage } from "./pages/WorkflowsPage";
import type {
  AssistantDraft,
  Founder,
  FounderCreate,
  Goal,
  GoalCreate,
  KnowledgeDoc,
  KnowledgeDocCreate,
  NavPage,
  Plan,
  PlanItem,
  Task,
  TaskCreate,
  TaskUpdate,
  TaskStatus,
  TimeSavedSummary,
  WorkflowDefinition,
  WorkflowExecution,
} from "./types";

export function App({ openDemo = false }: { openDemo?: boolean }) {
  const [founders, setFounders] = useState<Founder[]>([]);
  const [activeFounderId, setActiveFounderId] = useState<number | null>(null);
  const [goals, setGoals] = useState<Goal[]>([]);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [plans, setPlans] = useState<Plan[]>([]);
  const [knowledgeDocs, setKnowledgeDocs] = useState<KnowledgeDoc[]>([]);
  const [drafts, setDrafts] = useState<AssistantDraft[]>([]);
  const [workflowDefinitions, setWorkflowDefinitions] = useState<WorkflowDefinition[]>([]);
  const [workflowExecutions, setWorkflowExecutions] = useState<WorkflowExecution[]>([]);
  const [timeSaved, setTimeSaved] = useState<TimeSavedSummary | null>(null);
  const [activePage, setActivePage] = useState<NavPage>("command_center");
  const [seedingDemo, setSeedingDemo] = useState(false);

  const targetWorkspace = useRef<number | null>(null);
  const [switchError, setSwitchError] = useState(false);
  const activeFounder = founders.find((f) => f.id === activeFounderId) ?? null;

  const loadFounderWorkspace = useCallback(async (founderId: number) => {
    if (targetWorkspace.current !== founderId) return;
    const [goalList, taskList, planList, docList, draftList, execList, metrics] =
      await Promise.all([
        api.listGoals(founderId),
        api.listTasks(founderId),
        api.listPlans(founderId),
        api.listKnowledge(founderId),
        api.listDrafts(founderId),
        api.listWorkflowExecutions(founderId),
        api.getTimeSaved(founderId),
      ]);
    // Commit the selection and its data together. Ignore late results from older workspaces.
    if (targetWorkspace.current !== founderId) return;
    setActiveFounderId(founderId);
    setSwitchError(false);
    setGoals(goalList);
    setTasks(taskList);
    setPlans(planList);
    setKnowledgeDocs(docList);
    setDrafts(draftList);
    setWorkflowExecutions(execList);
    setTimeSaved(metrics);
  }, []);

  const refreshFounders = useCallback(
    async (preferredId?: number) => {
      const [list, defs] = await Promise.all([
        api.listFounders(),
        api.listWorkflowDefinitions(),
      ]);
      const targetId = preferredId ?? list[0]?.id ?? null;
      targetWorkspace.current = targetId;
      if (targetId !== null) {
        await loadFounderWorkspace(targetId);
      } else {
        setActiveFounderId(null);
        setGoals([]);
        setTasks([]);
        setPlans([]);
        setKnowledgeDocs([]);
        setDrafts([]);
        setWorkflowExecutions([]);
        setTimeSaved(null);
      }
      if (targetWorkspace.current === targetId) {
        setFounders(list);
        setWorkflowDefinitions(defs);
      }
    },
    [loadFounderWorkspace]
  );

  useEffect(() => {
    let active = true;
    async function initialize() {
      const preferred = openDemo ? (await api.seedDemo()).id : undefined;
      if (active) await refreshFounders(preferred);
    }
    void initialize().catch(() => { if (active) setSwitchError(true); });
    return () => { active = false; };
  }, [refreshFounders, openDemo]);

  async function handleSelectFounder(id: number) {
    targetWorkspace.current = id;
    try {
      await loadFounderWorkspace(id);
    } catch {
      if (targetWorkspace.current === id) {
        targetWorkspace.current = activeFounderId;
        setSwitchError(true);
      }
    }
  }

  async function handleSeedDemo() {
    setSeedingDemo(true);
    try {
      const demoFounder = await api.seedDemo();
      setActivePage("command_center");
      await refreshFounders(demoFounder.id);
    } finally {
      setSeedingDemo(false);
    }
  }

  async function handleResetDemo() {
    setSeedingDemo(true);
    try {
      await api.resetDemo();
      await refreshFounders();
    } finally {
      setSeedingDemo(false);
    }
  }

  async function handleCreateFounder(payload: FounderCreate) {
    const created = await api.createFounder(payload);
    await refreshFounders(created.id);
  }

  async function handleUpdateFounder(id: number, payload: Partial<FounderCreate>) {
    await api.updateFounder(id, payload);
    await refreshFounders(id);
  }

  async function handleCreateGoal(payload: GoalCreate) {
    if (!activeFounderId) return;
    await api.createGoal(activeFounderId, payload);
    await loadFounderWorkspace(activeFounderId);
  }

  async function handleUpdateGoal(goalId: number, payload: Partial<GoalCreate>) {
    if (!activeFounderId) return;
    await api.updateGoal(goalId, payload);
    await loadFounderWorkspace(activeFounderId);
  }

  async function handleDeleteGoal(goalId: number) {
    if (!activeFounderId) return;
    await api.deleteGoal(goalId);
    await loadFounderWorkspace(activeFounderId);
  }

  async function handleCreateTask(payload: TaskCreate) {
    if (!activeFounderId) return;
    await api.createTask(activeFounderId, payload);
    await loadFounderWorkspace(activeFounderId);
  }

  async function handleUpdateTask(taskId: number, payload: TaskUpdate) {
    if (!activeFounderId) return;
    await api.updateTask(taskId, payload);
    await loadFounderWorkspace(activeFounderId);
  }

  async function handleDeleteTask(taskId: number) {
    if (!activeFounderId) return;
    await api.deleteTask(taskId);
    await loadFounderWorkspace(activeFounderId);
  }

  async function handleGeneratePlan(payload: {
    context_note?: string;
    available_minutes_override?: number;
  }) {
    if (!activeFounderId) return;
    await api.generatePlan(activeFounderId, payload);
    await loadFounderWorkspace(activeFounderId);
  }

  async function handleReplanPlan(payload: { context_note?: string; available_minutes_override?: number }): Promise<Plan> {
    if (!activeFounderId) throw new Error("No active founder");
    const revision = await api.replanFromProgress(activeFounderId, payload);
    await loadFounderWorkspace(activeFounderId);
    return revision;
  }

  async function handleRunResearch(payload: {
    topic: string;
    supplied_material: string;
    source_url?: string;
    retrieved_at?: string;
    knowledge_doc_ids?: number[];
  }) {
    if (!activeFounderId) throw new Error("No active founder");
    const ex = await api.runResearchAssistant(activeFounderId, payload);
    await loadFounderWorkspace(activeFounderId);
    return ex;
  }

  async function handleRunWriting(payload: {
    document_type:
      | "launch_checklist"
      | "outreach_email"
      | "social_post_plan"
      | "business_brief"
      | "customer_interview_script";
    topic: string;
    instructions: string;
    knowledge_doc_ids?: number[];
  }) {
    if (!activeFounderId) throw new Error("No active founder");
    const ex = await api.runWritingAssistant(activeFounderId, payload);
    await loadFounderWorkspace(activeFounderId);
    return ex;
  }

  async function handleSavePlanEdits(
    planId: number,
    items: Array<
      Pick<PlanItem, "task_id" | "suggested_order" | "allocated_minutes" | "explanation" | "is_deferred">
    >
  ) {
    if (!activeFounderId) return;
    await api.updatePlanItems(planId, items);
    await loadFounderWorkspace(activeFounderId);
  }

  async function handleApprovePlan(planId: number) {
    if (!activeFounderId) return;
    await api.approvePlan(planId);
    await loadFounderWorkspace(activeFounderId);
  }

  async function handleRejectPlan(planId: number, reason?: string) {
    if (!activeFounderId) return;
    await api.rejectPlan(planId, reason);
    await loadFounderWorkspace(activeFounderId);
  }

  async function handleEditExecution(
    executionId: number,
    payload: { proposed_action?: string; expected_consequences?: string }
  ) {
    if (!activeFounderId) return;
    await api.editWorkflowExecution(executionId, payload);
    await loadFounderWorkspace(activeFounderId);
  }

  async function handleApproveExecution(executionId: number, notes?: string) {
    if (!activeFounderId) return;
    await api.approveWorkflowExecution(executionId, notes);
    await loadFounderWorkspace(activeFounderId);
  }

  async function handleRejectExecution(executionId: number, notes?: string) {
    if (!activeFounderId) return;
    await api.rejectWorkflowExecution(executionId, notes);
    await loadFounderWorkspace(activeFounderId);
  }

  async function handleExecuteWorkflow(executionId: number) {
    if (!activeFounderId) return;
    await api.executeWorkflowExecution(executionId);
    await loadFounderWorkspace(activeFounderId);
  }

  async function handleCreateKnowledgeDoc(payload: KnowledgeDocCreate) {
    if (!activeFounderId) return;
    await api.createKnowledge(activeFounderId, payload);
    await loadFounderWorkspace(activeFounderId);
  }

  async function handleUpdateKnowledgeDoc(docId: number, payload: Partial<KnowledgeDocCreate>) {
    if (!activeFounderId) return;
    await api.updateKnowledge(docId, payload);
    await loadFounderWorkspace(activeFounderId);
  }

  async function handleDeleteKnowledgeDoc(docId: number) {
    if (!activeFounderId) return;
    await api.deleteKnowledge(docId);
    await loadFounderWorkspace(activeFounderId);
  }

  async function handleUpdateTaskStatus(taskId: number, status: TaskStatus) {
    await handleUpdateTask(taskId, { status });
  }

  async function handleRecordSession(payload: {
    mode: "manual_baseline" | "nextstep_assisted";
    duration_seconds: number;
    notes?: string;
  }) {
    if (!activeFounderId) return;
    await api.recordPlanningSession(activeFounderId, {
      ...payload,
      is_measured: true,
    });
    await loadFounderWorkspace(activeFounderId);
  }

  const proposedPlans = plans.filter((p) => p.status === "proposed");
  const proposedExecs = workflowExecutions.filter((e) => e.status === "PROPOSED");

  return (
    <Layout
      founders={founders}
      activeFounder={activeFounder}
      onSelectFounder={handleSelectFounder}
      onSeedDemo={handleSeedDemo}
      onResetDemo={handleResetDemo}
      seedingDemo={seedingDemo}
      activePage={activePage}
      onNavigate={setActivePage}
      pendingReviewCount={proposedPlans.length + proposedExecs.length}
    >
      {switchError && <p role="alert">Unable to load the workspace. Refresh to retry.</p>}
      {activePage === "command_center" && (
        <CommandCenterPage
          founder={activeFounder}
          goals={goals}
          tasks={tasks}
          plans={plans}
          executions={workflowExecutions}
          onNavigate={setActivePage}
          onSeedDemo={handleSeedDemo}
        />
      )}
      {activePage === "tasks" && (
        <TasksPage
          key={activeFounderId}
          founder={activeFounder}
          goals={goals}
          tasks={tasks}
          onCreateGoal={handleCreateGoal}
          onUpdateGoal={handleUpdateGoal}
          onDeleteGoal={handleDeleteGoal}
          onCreateTask={handleCreateTask}
          onUpdateTask={handleUpdateTask}
          onDeleteTask={handleDeleteTask}
        />
      )}
      {activePage === "assistants" && (
        <AssistantsPage
          key={activeFounderId}
          executions={workflowExecutions}
          onRefresh={() => activeFounderId ? loadFounderWorkspace(activeFounderId) : Promise.resolve()}
          founder={activeFounder}
          tasks={tasks}
          knowledgeDocs={knowledgeDocs}
          latestProposedPlan={proposedPlans[0] ?? null}
          latestApprovedPlan={plans.find((plan) => plan.status === "approved") ?? null}
          onGeneratePlan={handleGeneratePlan}
          onReplanPlan={handleReplanPlan}
          onRunResearch={handleRunResearch}
          onRunWriting={handleRunWriting}
          onNavigate={setActivePage}
        />
      )}
      {activePage === "workflows" && (
        <WorkflowsPage
          key={activeFounderId}
          founder={activeFounder}
          definitions={workflowDefinitions}
          executions={workflowExecutions}
          plans={plans}
          onSavePlanEdits={handleSavePlanEdits}
          onApprovePlan={handleApprovePlan}
          onRejectPlan={handleRejectPlan}
          onEditExecution={handleEditExecution}
          onApproveExecution={handleApproveExecution}
          onRejectExecution={handleRejectExecution}
          onExecuteWorkflow={handleExecuteWorkflow}
          onNavigate={setActivePage}
        />
      )}
      {activePage === "knowledge" && (
        <KnowledgeBasePage
          key={activeFounderId}
          founder={activeFounder}
          docs={knowledgeDocs}
          drafts={drafts}
          onCreateDoc={handleCreateKnowledgeDoc}
          onUpdateDoc={handleUpdateKnowledgeDoc}
          onDeleteDoc={handleDeleteKnowledgeDoc}
        />
      )}
      {activePage === "progress" && (
        <ProgressPage
          key={activeFounderId}
          founder={activeFounder}
          tasks={tasks}
          plans={plans}
          timeSaved={timeSaved}
          onUpdateTaskStatus={handleUpdateTaskStatus}
          onRecordSession={handleRecordSession}
          onNavigate={setActivePage}
        />
      )}
      {activePage === "setup" && (
        <SetupPage
          activeFounder={activeFounder}
          onCreate={handleCreateFounder}
          onUpdate={handleUpdateFounder}
        />
      )}
      {activePage === "setup" && <TelegramPanel key={activeFounder?.id} founder={activeFounder} />}
    </Layout>
  );
}

export default App;
