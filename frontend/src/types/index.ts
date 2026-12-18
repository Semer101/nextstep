export type ImportanceLevel = "low" | "medium" | "high" | "critical";
export type UrgencyLevel = "low" | "medium" | "high" | "critical";
export type TaskStatus = "todo" | "in_progress" | "completed" | "blocked";
export type PlanStatus = "proposed" | "approved" | "rejected" | "superseded";
export type BusinessStage = "idea" | "validation" | "mvp" | "early_traction" | "growth";

export interface Founder {
  is_demo?: boolean;
  id: number;
  business_name: string;
  business_description: string;
  business_stage: BusinessStage;
  main_goal: string;
  available_minutes_per_day: number;
  created_at: string;
}

export interface FounderCreate {
  business_name: string;
  business_description: string;
  business_stage: BusinessStage;
  main_goal: string;
  available_minutes_per_day: number;
}

export type TaskUpdate = Partial<TaskCreate> & { expected_updated_at?: string };

export interface Task {
  id: number;
  founder_id: number;
  title: string;
  description: string;
  deadline: string | null;
  estimated_minutes: number;
  importance: ImportanceLevel;
  urgency: UrgencyLevel;
  dependencies: string;
  status: TaskStatus;
  is_delayed: boolean;
  created_at: string;
  updated_at: string;
}

export interface TaskCreate {
  title: string;
  description: string;
  deadline: string | null;
  estimated_minutes: number;
  importance: ImportanceLevel;
  urgency: UrgencyLevel;
  dependencies: string;
  status: TaskStatus;
  is_delayed: boolean;
}

export interface PlanItem {
  id: number;
  plan_id: number;
  task_id: number;
  task_title: string;
  task_status: TaskStatus;
  task_is_delayed: boolean;
  task_estimated_minutes: number;
  suggested_order: number;
  allocated_minutes: number;
  explanation: string;
  is_deferred: boolean;
}

export interface Plan {
  id: number;
  founder_id: number;
  created_at: string;
  reviewed_at: string | null;
  status: PlanStatus;
  total_estimated_minutes: number;
  available_minutes_snapshot: number;
  assumptions: string[];
  clarifications: string[];
  blockers: string[];
  summary: string;
  rejection_reason: string | null;
  ai_provider: string;
  ai_model: string;
  generation_duration_ms: number | null;
  revision_number: number;
  revision_of_plan_id: number | null;
  change_summary: string[];
  progress_snapshot: TaskProgressSnapshot[];
  items: PlanItem[];
}

export interface TaskProgressSnapshot {
  task_id: number;
  title: string;
  status: TaskStatus;
  is_delayed: boolean;
  deadline: string | null;
  dependencies: string;
  estimated_minutes: number;
  updated_at: string;
}

export interface TimeSavedSummary {
  founder_id: number;
  manual_sessions_count: number;
  assisted_sessions_count: number;
  avg_manual_seconds: number | null;
  avg_assisted_seconds: number | null;
  estimated_time_saved_seconds: number | null;
  estimated_time_saved_percent: number | null;
  note: string;
}

export type NavPage =
  | "command_center"
  | "tasks"
  | "assistants"
  | "workflows"
  | "knowledge"
  | "progress"
  | "setup";

export type GoalStatus = "active" | "completed" | "paused";

export interface Goal {
  id: number;
  founder_id: number;
  title: string;
  description: string;
  target_date: string | null;
  progress_percent: number;
  status: GoalStatus;
  created_at: string;
  updated_at: string;
}

export interface GoalCreate {
  title: string;
  description: string;
  target_date: string | null;
  progress_percent: number;
  status: GoalStatus;
}

export type KnowledgeDocType =
  | "business_info"
  | "note"
  | "research"
  | "customer_discovery"
  | "decision"
  | "assumption";

export interface KnowledgeDoc {
  id: number;
  founder_id: number;
  title: string;
  doc_type: KnowledgeDocType;
  content: string;
  source_url: string | null;
  retrieved_at: string | null;
  tags: string;
  created_at: string;
  updated_at: string;
}

export interface KnowledgeDocCreate {
  title: string;
  doc_type: KnowledgeDocType;
  content: string;
  source_url: string | null;
  retrieved_at: string | null;
  tags: string;
}

export type WorkflowExecutionStatus =
  | "PENDING"
  | "PROPOSED"
  | "APPROVED"
  | "REJECTED"
  | "EXECUTED"
  | "FAILED";

export interface WorkflowDefinition {
  id: number;
  key: string;
  name: string;
  assistant_role: string;
  description: string;
  requires_approval: boolean;
  is_active: boolean;
}

export interface WorkflowExecution {
  id: number;
  founder_id: number;
  workflow_id: number;
  workflow_key: string;
  workflow_name: string;
  assistant_role: string;
  status: WorkflowExecutionStatus;
  proposal_version: number;
  approved_version: number | null;
  input_data: Record<string, unknown>;
  proposed_action: string;
  ai_output: Record<string, unknown>;
  assumptions: string[];
  expected_consequences: string;
  human_decision: string | null;
  decision_notes: string | null;
  execution_result: string | null;
  external_execution_id: string | null;
  created_at: string;
  reviewed_at: string | null;
  executed_at: string | null;
}

export interface AssistantDraft {
  id: number;
  founder_id: number;
  execution_id: number | null;
  assistant_role: string;
  title: string;
  content: string;
  metadata: Record<string, unknown>;
  status: string;
  created_at: string;
}
