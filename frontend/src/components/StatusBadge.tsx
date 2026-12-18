import type { ImportanceLevel, PlanStatus, TaskStatus, UrgencyLevel } from "../types";

/*
 * Semantic status labels use text + restrained neutral styling.
 * Status is never communicated by color alone.
 */

const BASE =
  "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium tracking-wide";

const TASK_STATUS_STYLES: Record<TaskStatus, string> = {
  todo: "border-stone bg-eggshell text-smoke",
  in_progress: "border-stone bg-taupe text-ink",
  completed: "border-stone bg-taupe text-graphite",
  blocked: "border-stone bg-eggshell text-graphite",
};

const TASK_STATUS_DOT: Record<TaskStatus, string> = {
  todo: "bg-ash",
  in_progress: "bg-graphite",
  completed: "bg-olive",
  blocked: "bg-smoke",
};

const LEVEL_STYLES: Record<ImportanceLevel | UrgencyLevel, string> = {
  low: "border-stone bg-eggshell text-smoke",
  medium: "border-stone bg-eggshell text-graphite",
  high: "border-stone bg-taupe text-ink",
  critical: "border-stone bg-taupe text-ink",
};

const PLAN_STATUS_STYLES: Record<PlanStatus, string> = {
  proposed: "border-[#ccd7bd] bg-olive-soft text-olive-deep",
  approved: "border-stone bg-eggshell text-graphite",
  rejected: "border-stone bg-eggshell text-smoke line-through decoration-ash",
  superseded: "border-stone bg-eggshell text-ash",
};

const WORKFLOW_STATUS_STYLES: Record<string, string> = {
  PENDING: "border-stone bg-eggshell text-smoke",
  PROPOSED: "border-[#ccd7bd] bg-olive-soft text-olive-deep",
  APPROVED: "border-stone bg-eggshell text-graphite",
  REJECTED: "border-stone bg-eggshell text-smoke",
  EXECUTED: "border-stone bg-taupe text-graphite",
  FAILED: "border-stone bg-eggshell text-graphite",
};

export function TaskStatusBadge({ status }: { status: TaskStatus }) {
  return (
    <span className={`${BASE} ${TASK_STATUS_STYLES[status]}`}>
      <span className={`h-1.5 w-1.5 rounded-full ${TASK_STATUS_DOT[status]}`} aria-hidden />
      {status.replace("_", " ")}
    </span>
  );
}

export function LevelBadge({
  label,
  level,
}: {
  label: string;
  level: ImportanceLevel | UrgencyLevel;
}) {
  return (
    <span className={`${BASE} ${LEVEL_STYLES[level]}`}>
      {label}: {level}
    </span>
  );
}

export function PlanStatusBadge({ status }: { status: PlanStatus }) {
  return (
    <span className={`${BASE} uppercase tracking-widest ${PLAN_STATUS_STYLES[status]}`}>
      {status}
    </span>
  );
}

export function WorkflowStatusBadge({ status }: { status: string }) {
  const style = WORKFLOW_STATUS_STYLES[status] ?? WORKFLOW_STATUS_STYLES.PENDING;
  return (
    <span className={`${BASE} font-mono text-[10px] uppercase tracking-widest ${style}`}>
      {status}
    </span>
  );
}
