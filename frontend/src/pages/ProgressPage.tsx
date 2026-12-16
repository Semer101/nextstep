import { useState, type FormEvent } from "react";
import { CheckCircle2, Play, RefreshCw, Timer } from "lucide-react";
import type { Founder, NavPage, Plan, Task, TaskStatus, TimeSavedSummary } from "../types";
import { TaskStatusBadge } from "../components/StatusBadge";
import { Button, Card, EmptyState, Meta, PageHeader, ProgressBar } from "../components/ui";

interface ProgressPageProps {
  founder: Founder | null;
  tasks: Task[];
  plans: Plan[];
  timeSaved: TimeSavedSummary | null;
  onUpdateTaskStatus: (taskId: number, status: TaskStatus) => Promise<void>;
  onRecordSession: (payload: {
    mode: "manual_baseline" | "nextstep_assisted";
    duration_seconds: number;
    notes?: string;
  }) => Promise<void>;
  onNavigate: (page: NavPage) => void;
}

function fmtSeconds(seconds: number | null): string {
  if (seconds === null) return "—";
  const m = Math.floor(seconds / 60);
  const s = Math.round(seconds % 60);
  return m > 0 ? `${m}m ${s}s` : `${s}s`;
}

export function ProgressPage({
  founder,
  tasks,
  plans,
  timeSaved,
  onUpdateTaskStatus,
  onRecordSession,
  onNavigate,
}: ProgressPageProps) {
  const [sessionMode, setSessionMode] = useState<"manual_baseline" | "nextstep_assisted">(
    "manual_baseline"
  );
  const [durationSeconds, setDurationSeconds] = useState(600);
  const [notes, setNotes] = useState("");
  const [savingSession, setSavingSession] = useState(false);

  if (!founder) {
    return (
      <EmptyState
        title="No workspace selected"
        description="Create or select a founder profile first."
      />
    );
  }

  const approvedPlan = plans.find((p) => p.status === "approved") ?? null;
  const completedTasks = tasks.filter((t) => t.status === "completed");
  const remainingTasks = tasks.filter((t) => t.status !== "completed");
  const completionPct = tasks.length ? Math.round((completedTasks.length / tasks.length) * 100) : 0;

  async function handleRecordSession(e: FormEvent) {
    e.preventDefault();
    setSavingSession(true);
    try {
      await onRecordSession({
        mode: sessionMode,
        duration_seconds: Number(durationSeconds),
        notes,
      });
      setNotes("");
    } finally {
      setSavingSession(false);
    }
  }

  return (
    <div className="space-y-10">
      <PageHeader
        eyebrow="Insights"
        title="Progress & Time Saved"
        description="Execute your approved plan, track completions, and measure planning time honestly — recorded sessions only, never fabricated."
        actions={
          <Button variant="secondary" onClick={() => onNavigate("assistants")}>
            <RefreshCw className="h-3.5 w-3.5" /> Request revised plan
          </Button>
        }
      />

      {/* Approved plan execution */}
      <Card>
        <h3 className="text-base font-medium text-ink">Today&apos;s approved plan</h3>
        {approvedPlan ? (
          <ul className="mt-4 space-y-2">
            {approvedPlan.items
              .filter((item) => !item.is_deferred)
              .map((item) => (
                <li
                  key={item.id}
                  className="flex flex-col gap-3 rounded-input border border-stone bg-eggshell p-4 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-medium text-ink">
                        {item.suggested_order}. {item.task_title}
                      </span>
                      <TaskStatusBadge status={item.task_status} />
                    </div>
                    <p className="mt-1 text-xs leading-relaxed text-smoke">
                      {item.allocated_minutes} min — {item.explanation}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    {item.task_status === "todo" && (
                      <Button
                        variant="secondary"
                        onClick={() => onUpdateTaskStatus(item.task_id, "in_progress")}
                        className="!px-3 !py-1.5 text-xs"
                      >
                        <Play className="h-3.5 w-3.5" /> Start
                      </Button>
                    )}
                    {item.task_status !== "completed" && (
                      <Button
                        onClick={() => onUpdateTaskStatus(item.task_id, "completed")}
                        className="!px-3 !py-1.5 text-xs"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" /> Complete
                      </Button>
                    )}
                  </div>
                </li>
              ))}
          </ul>
        ) : (
          <p className="mt-4 text-sm text-smoke">
            No approved plan active. Approve a proposed plan in Workflows first.
          </p>
        )}
      </Card>

      {/* Completion overview */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-1">
          <h3 className="text-base font-medium text-ink">Task completion</h3>
          <div className="mt-4">
            <div className="mb-1.5 flex items-baseline justify-between">
              <span className="text-sm text-graphite">Overall</span>
              <span className="font-mono text-xs text-smoke">{completionPct}%</span>
            </div>
            <ProgressBar value={completionPct} />
          </div>
          <dl className="mt-5 space-y-2 text-sm">
            <div className="flex justify-between">
              <dt className="text-smoke">Completed</dt>
              <dd className="font-mono text-xs text-ink">{completedTasks.length}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-smoke">Remaining</dt>
              <dd className="font-mono text-xs text-ink">{remainingTasks.length}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-smoke">Planning sessions</dt>
              <dd className="font-mono text-xs text-ink">
                {(timeSaved?.manual_sessions_count ?? 0) + (timeSaved?.assisted_sessions_count ?? 0)}
              </dd>
            </div>
          </dl>
        </Card>

        <Card className="lg:col-span-2">
          <h3 className="text-base font-medium text-ink">Completed tasks</h3>
          {completedTasks.length > 0 ? (
            <ul className="mt-4 divide-y divide-stone/70">
              {completedTasks.map((t) => (
                <li key={t.id} className="flex items-center gap-2.5 py-2.5">
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-graphite" strokeWidth={1.75} />
                  <span className="text-sm text-smoke line-through decoration-ash">
                    {t.title}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-4 text-sm text-smoke">No tasks completed yet.</p>
          )}
          <h3 className="mt-6 text-base font-medium text-ink">Remaining</h3>
          {remainingTasks.length > 0 ? (
            <ul className="mt-3 space-y-1.5">
              {remainingTasks.slice(0, 8).map((t) => (
                <li key={t.id} className="flex items-center justify-between gap-3 text-sm">
                  <span className="truncate text-graphite">{t.title}</span>
                  <TaskStatusBadge status={t.status} />
                </li>
              ))}
              {remainingTasks.length > 8 && (
                <li className="pt-1">
                  <Meta>+{remainingTasks.length - 8} more in Tasks & Goals</Meta>
                </li>
              )}
            </ul>
          ) : (
            <p className="mt-3 text-sm text-smoke">All tasks completed.</p>
          )}
        </Card>
      </div>

      {/* Time-saved measurement */}
      <Card>
        <div className="mb-4 flex items-center gap-2">
          <Timer className="h-4 w-4 text-graphite" strokeWidth={1.75} />
          <h3 className="text-base font-medium text-ink">Time-saved measurement</h3>
        </div>
        <p className="mb-4 max-w-2xl text-xs leading-relaxed text-smoke">
          Values below are computed strictly from recorded planning sessions — manual baseline
          versus NextStep-assisted planning plus your review time. Estimated and measured values
          are labeled separately; nothing is fabricated.
        </p>

        {timeSaved && (
          <div className="mb-5 grid grid-cols-1 gap-3 rounded-input border border-stone bg-taupe p-4 sm:grid-cols-3">
            <div>
              <p className="font-mono text-[10px] uppercase tracking-widest text-ash">
                Manual baseline (measured)
              </p>
              <p className="mt-1 text-lg font-light text-ink">
                {timeSaved.avg_manual_seconds !== null
                  ? fmtSeconds(timeSaved.avg_manual_seconds)
                  : "Not recorded"}
              </p>
              <Meta>{timeSaved.manual_sessions_count} session(s)</Meta>
            </div>
            <div>
              <p className="font-mono text-[10px] uppercase tracking-widest text-ash">
                NextStep assisted (measured)
              </p>
              <p className="mt-1 text-lg font-light text-ink">
                {timeSaved.avg_assisted_seconds !== null
                  ? fmtSeconds(timeSaved.avg_assisted_seconds)
                  : "Not recorded"}
              </p>
              <Meta>{timeSaved.assisted_sessions_count} session(s)</Meta>
            </div>
            <div>
              <p className="font-mono text-[10px] uppercase tracking-widest text-ash">
                Estimated time saved
              </p>
              <p className="mt-1 text-lg font-light text-ink">
                {timeSaved.estimated_time_saved_seconds !== null
                  ? fmtSeconds(timeSaved.estimated_time_saved_seconds)
                  : "Pending data"}
              </p>
              <Meta>
                {timeSaved.estimated_time_saved_percent !== null
                  ? `${timeSaved.estimated_time_saved_percent}% vs baseline`
                  : "needs both session types"}
              </Meta>
            </div>
            <p className="text-xs leading-relaxed text-smoke sm:col-span-3">{timeSaved.note}</p>
          </div>
        )}

        <form onSubmit={handleRecordSession} className="grid grid-cols-1 gap-3 sm:grid-cols-4">
          <select
            value={sessionMode}
            onChange={(e) =>
              setSessionMode(e.target.value as "manual_baseline" | "nextstep_assisted")
            }
            aria-label="Session mode"
            className="ns-input"
          >
            <option value="manual_baseline">Manual planning baseline</option>
            <option value="nextstep_assisted">NextStep assisted + review</option>
          </select>
          <input
            type="number"
            min={1}
            max={86400}
            value={durationSeconds}
            onChange={(e) => setDurationSeconds(Number(e.target.value))}
            placeholder="Duration (seconds)"
            aria-label="Duration in seconds"
            className="ns-input"
          />
          <input
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Optional note (e.g. timed with stopwatch)"
            aria-label="Session note"
            className="ns-input"
          />
          <Button type="submit" variant="secondary" disabled={savingSession}>
            {savingSession ? "Logging…" : "Log measured session"}
          </Button>
        </form>
      </Card>
    </div>
  );
}
