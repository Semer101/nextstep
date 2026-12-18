import type {
  AssistantDraft,
  Founder,
  FounderCreate,
  Goal,
  GoalCreate,
  KnowledgeDoc,
  KnowledgeDocCreate,
  Plan,
  PlanItem,
  Task,
  TaskCreate,
  TaskUpdate,
  TimeSavedSummary,
  WorkflowDefinition,
  WorkflowExecution,
} from "../types";

export type TelegramPrefs = { timezone: string; daily: string | null; reminder: string | null };
export type TelegramStatus = {
  enabled: boolean; scheduler: boolean; username: string; preferences: TelegramPrefs | null;
};
const telegramPath = (id: number) => `/api/founders/${id}/telegram`;

type Session = { email: string; csrf: string };
let csrf = "";
export function setCsrf(token: string) { csrf = token; }

async function request<T>(url: string, options?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    headers: {
      "Content-Type": "application/json",
      "X-NextStep": "1",
      ...(csrf ? { "X-CSRF-Token": csrf } : {}),
      ...(options?.headers ?? {}),
    },
    ...options,
  });

  if (!res.ok) {
    let message = `Request failed (${res.status})`;
    try {
      const data = await res.json();
      if (data?.detail) {
        message = typeof data.detail === "string" ? data.detail : JSON.stringify(data.detail);
      }
    } catch {
      // Ignore JSON parse failure on error body
    }
    if (res.status === 401 && !url.startsWith("/api/auth/login")) {
      window.dispatchEvent(new Event("session-expired"));
    }
    throw Object.assign(new Error(message), { status: res.status });
  }

  if (res.status === 204) {
    return undefined as T;
  }
  return res.json() as Promise<T>;
}

export const api = {
  liveResearch: (id: number, brief: Record<string, string>) =>
    request<WorkflowExecution>(`/api/founders/${id}/assistants/market`, {
      method: "POST", body: JSON.stringify(brief),
    }),
  proposeFinding: (id: number, report: number, kind: "task" | "goal", section: string, index: number) =>
    request<WorkflowExecution>(`/api/founders/${id}/assistants/market/${report}/actions`, {
      method: "POST", body: JSON.stringify({ kind, section, index }),
    }),
  telegram: (id: number) => request<TelegramStatus>(telegramPath(id)),
  linkTelegram: (id: number) =>
    request<{ code: string; expires: number }>(telegramPath(id) + "/link", { method: "POST" }),
  disconnectTelegram: (id: number) => request<void>(telegramPath(id), { method: "DELETE" }),
  saveTelegram: (id: number, prefs: TelegramPrefs) =>
    request<TelegramPrefs>(telegramPath(id), { method: "PUT", body: JSON.stringify(prefs) }),
  me: () => request<Session>("/api/auth/me"),
  authenticate: (register: boolean, email: string, password: string) =>
    request<Session>(register ? "/api/auth/register" : "/api/auth/login", {
      method: "POST", body: JSON.stringify({ email, password }),
    }),
  logout: () => request<void>("/api/auth/logout", { method: "POST" }),
  health: () =>
    request<{ status: string; ai_provider: string; ai_model: string }>("/api/health"),

  listFounders: () => request<Founder[]>("/api/founders"),
  createFounder: (payload: FounderCreate) =>
    request<Founder>("/api/founders", { method: "POST", body: JSON.stringify(payload) }),
  updateFounder: (id: number, payload: Partial<FounderCreate>) =>
    request<Founder>(`/api/founders/${id}`, { method: "PATCH", body: JSON.stringify(payload) }),

  seedDemo: () => request<Founder>("/api/demo/seed", { method: "POST" }),
  resetDemo: () =>
    request<{ status: string }>("/api/demo/reset", { method: "POST" }),

  listTasks: (founderId: number) => request<Task[]>(`/api/founders/${founderId}/tasks`),
  createTask: (founderId: number, payload: TaskCreate) =>
    request<Task>(`/api/founders/${founderId}/tasks`, {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  updateTask: (taskId: number, payload: TaskUpdate) =>
    request<Task>(`/api/tasks/${taskId}`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    }),
  deleteTask: (taskId: number) =>
    request<void>(`/api/tasks/${taskId}`, { method: "DELETE" }),

  listPlans: (founderId: number) => request<Plan[]>(`/api/founders/${founderId}/plans`),
  generatePlan: (
    founderId: number,
    payload: { context_note?: string; available_minutes_override?: number }
  ) =>
    request<Plan>(`/api/founders/${founderId}/plans/generate`, {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  replanFromProgress: (
    founderId: number,
    payload: { context_note?: string; available_minutes_override?: number }
  ) =>
    request<Plan>(`/api/founders/${founderId}/plans/replan`, {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  updatePlanItems: (
    planId: number,
    items: Array<
      Pick<PlanItem, "task_id" | "suggested_order" | "allocated_minutes" | "explanation" | "is_deferred">
    >
  ) =>
    request<Plan>(`/api/plans/${planId}/items`, {
      method: "PUT",
      body: JSON.stringify({ items }),
    }),
  approvePlan: (planId: number) =>
    request<Plan>(`/api/plans/${planId}/approve`, { method: "POST" }),
  rejectPlan: (planId: number, reason?: string) =>
    request<Plan>(`/api/plans/${planId}/reject`, {
      method: "POST",
      body: JSON.stringify({ reason: reason || null }),
    }),

  recordPlanningSession: (
    founderId: number,
    payload: {
      plan_id?: number;
      mode: "manual_baseline" | "nextstep_assisted";
      duration_seconds: number;
      is_measured: boolean;
      notes?: string;
    }
  ) =>
    request<{ status: string }>(`/api/founders/${founderId}/planning-sessions`, {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  getTimeSaved: (founderId: number) =>
    request<TimeSavedSummary>(`/api/founders/${founderId}/time-saved`),

  // Goals
  listGoals: (founderId: number) => request<Goal[]>(`/api/founders/${founderId}/goals`),
  createGoal: (founderId: number, payload: GoalCreate) =>
    request<Goal>(`/api/founders/${founderId}/goals`, {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  updateGoal: (goalId: number, payload: Partial<GoalCreate>) =>
    request<Goal>(`/api/goals/${goalId}`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    }),
  deleteGoal: (goalId: number) =>
    request<void>(`/api/goals/${goalId}`, { method: "DELETE" }),

  // Knowledge Base
  listKnowledge: (founderId: number, params?: { doc_type?: string; q?: string }) => {
    const qs = new URLSearchParams();
    if (params?.doc_type) qs.set("doc_type", params.doc_type);
    if (params?.q) qs.set("q", params.q);
    const suffix = qs.toString() ? `?${qs.toString()}` : "";
    return request<KnowledgeDoc[]>(`/api/founders/${founderId}/knowledge${suffix}`);
  },
  createKnowledge: (founderId: number, payload: KnowledgeDocCreate) =>
    request<KnowledgeDoc>(`/api/founders/${founderId}/knowledge`, {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  updateKnowledge: (docId: number, payload: Partial<KnowledgeDocCreate>) =>
    request<KnowledgeDoc>(`/api/knowledge/${docId}`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    }),
  deleteKnowledge: (docId: number) =>
    request<void>(`/api/knowledge/${docId}`, { method: "DELETE" }),

  // Assistants & Drafts
  runResearchAssistant: (
    founderId: number,
    payload: {
      topic: string;
      supplied_material: string;
      source_url?: string;
      retrieved_at?: string;
      knowledge_doc_ids?: number[];
    }
  ) =>
    request<WorkflowExecution>(`/api/founders/${founderId}/assistants/research`, {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  runWritingAssistant: (
    founderId: number,
    payload: {
      document_type:
        | "launch_checklist"
        | "outreach_email"
        | "social_post_plan"
        | "business_brief"
        | "customer_interview_script";
      topic: string;
      instructions: string;
      knowledge_doc_ids?: number[];
    }
  ) =>
    request<WorkflowExecution>(`/api/founders/${founderId}/assistants/writing`, {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  listDrafts: (founderId: number) =>
    request<AssistantDraft[]>(`/api/founders/${founderId}/drafts`),

  // Workflows & Versioned Approvals
  listWorkflowDefinitions: () =>
    request<WorkflowDefinition[]>("/api/workflows/definitions"),
  listWorkflowExecutions: (founderId: number) =>
    request<WorkflowExecution[]>(`/api/founders/${founderId}/workflows/executions`),
  editWorkflowExecution: (
    executionId: number,
    payload: {
      proposed_action?: string;
      ai_output?: Record<string, unknown>;
      expected_consequences?: string;
    }
  ) =>
    request<WorkflowExecution>(`/api/workflows/executions/${executionId}`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    }),
  approveWorkflowExecution: (executionId: number, notes?: string) =>
    request<WorkflowExecution>(`/api/workflows/executions/${executionId}/approve`, {
      method: "POST",
      body: JSON.stringify({ notes: notes || null }),
    }),
  rejectWorkflowExecution: (executionId: number, notes?: string) =>
    request<WorkflowExecution>(`/api/workflows/executions/${executionId}/reject`, {
      method: "POST",
      body: JSON.stringify({ notes: notes || null }),
    }),
  executeWorkflowExecution: (executionId: number) =>
    request<WorkflowExecution>(`/api/workflows/executions/${executionId}/execute`, {
      method: "POST",
    }),
};
