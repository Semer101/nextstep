import { useState, type FormEvent } from "react";
import { CheckCircle2, Play, RefreshCw, Timer } from "lucide-react";
import type { Founder, NavPage, Plan, Task, TaskStatus, TimeSavedSummary } from "../types";
import { TaskStatusBadge } from "../components/StatusBadge";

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
      <div className="rounded-xl border border-slate-200 bg-white p-6 text-sm text-slate-600">
        Create or select a founder profile first.
      </div>
    );
  }

  const approvedPlan = plans.find((p) => p.status === "approved") ?? null;
  const completedTasks = tasks.filter((t) => t.status === "completed");
  const remainingTasks = tasks.filter((t) => t.status !== "completed");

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
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold text-slate-900">Progress & Time-Saved Report</h2>
          <p className="text-sm text-slate-600 mt-1">
            Execute your approved plan, track completions, and request a revised plan anytime.
          </p>
        </div>
        <button
          type="button"
          onClick={() => onNavigate("assistants")}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
        >
          <RefreshCw className="h-3.5 w-3.5" /> Request Revised Plan
        </button>
      </div>

      {/* Approved Plan Execution */}
      <section className="rounded-xl border border-slate-200 bg-white p-6 space-y-4">
        <h3 className="text-base font-semibold text-slate-900">Today&apos;s Approved Plan</h3>
        {approvedPlan ? (
          <div className="space-y-3">
            {approvedPlan.items
              .filter((item) => !item.is_deferred)
              .map((item) => (
                <div
                  key={item.id}
                  className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-lg border border-slate-200 p-4"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-slate-900">
                        {item.suggested_order}. {item.task_title}
                      </span>
                      <TaskStatusBadge status={item.task_status} />
                    </div>
                    <p className="text-xs text-slate-600 mt-1">
                      {item.allocated_minutes} min — {item.explanation}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    {item.task_status === "todo" && (
                      <button
                        type="button"
                        onClick={() => onUpdateTaskStatus(item.task_id, "in_progress")}
                        className="inline-flex items-center gap-1 rounded-lg border border-blue-300 bg-blue-50 px-3 py-1.5 text-xs font-semibold text-blue-700 hover:bg-blue-100"
                      >
                        <Play className="h-3.5 w-3.5" /> Start
                      </button>
                    )}
                    {item.task_status !== "completed" && (
                      <button
                        type="button"
                        onClick={() => onUpdateTaskStatus(item.task_id, "completed")}
                        className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" /> Complete
                      </button>
                    )}
                  </div>
                </div>
              ))}
          </div>
        ) : (
          <p className="text-sm text-slate-500">
            No approved plan active. Approve a proposed plan in Plan Review first.
          </p>
        )}
      </section>

      {/* Completed vs Remaining */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <h3 className="text-sm font-semibold text-slate-900">
            Completed Tasks ({completedTasks.length})
          </h3>
          <ul className="mt-3 space-y-2 text-sm text-slate-700">
            {completedTasks.length > 0 ? (
              completedTasks.map((t) => (
                <li key={t.id} className="flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 text-emerald-600 flex-shrink-0" />
                  <span className="line-through text-slate-500">{t.title}</span>
                </li>
              ))
            ) : (
              <li className="text-xs text-slate-500">No tasks completed yet.</li>
            )}
          </ul>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <h3 className="text-sm font-semibold text-slate-900">
            Remaining Tasks ({remainingTasks.length})
          </h3>
          <ul className="mt-3 space-y-2 text-sm text-slate-700">
            {remainingTasks.length > 0 ? (
              remainingTasks.map((t) => (
                <li key={t.id} className="flex items-center justify-between gap-2">
                  <span>{t.title}</span>
                  <TaskStatusBadge status={t.status} />
                </li>
              ))
            ) : (
              <li className="text-xs text-slate-500">All tasks completed!</li>
            )}
          </ul>
        </div>
      </div>

      {/* Time-Saved Measurement */}
      <section className="rounded-xl border border-slate-200 bg-white p-6 space-y-4">
        <div className="flex items-center gap-2">
          <Timer className="h-5 w-5 text-brand-600" />
          <h3 className="text-base font-semibold text-slate-900">
            Time-Saved Measurement (Measured vs. Baseline)
          </h3>
        </div>

        {timeSaved && (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 rounded-lg bg-slate-50 border border-slate-200 p-4">
            <div>
              <p className="text-xs text-slate-500">Manual Baseline Avg</p>
              <p className="text-lg font-bold text-slate-900">
                {timeSaved.avg_manual_seconds !== null
                  ? `${timeSaved.avg_manual_seconds}s (${timeSaved.manual_sessions_count})`
                  : "Not recorded"}
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-500">NextStep Assisted Avg</p>
              <p className="text-lg font-bold text-slate-900">
                {timeSaved.avg_assisted_seconds !== null
                  ? `${timeSaved.avg_assisted_seconds}s (${timeSaved.assisted_sessions_count})`
                  : "Not recorded"}
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-500">Measured Time Saved</p>
              <p className="text-lg font-bold text-emerald-700">
                {timeSaved.estimated_time_saved_seconds !== null
                  ? `${timeSaved.estimated_time_saved_seconds}s (${timeSaved.estimated_time_saved_percent}%)`
                  : "Pending data"}
              </p>
            </div>
            <p className="sm:col-span-3 text-xs text-slate-600">{timeSaved.note}</p>
          </div>
        )}

        <form onSubmit={handleRecordSession} className="grid grid-cols-1 sm:grid-cols-4 gap-3">
          <select
            value={sessionMode}
            onChange={(e) =>
              setSessionMode(e.target.value as "manual_baseline" | "nextstep_assisted")
            }
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
          >
            <option value="manual_baseline">Manual Planning Baseline</option>
            <option value="nextstep_assisted">NextStep Assisted + Review</option>
          </select>
          <input
            type="number"
            min={1}
            max={86400}
            value={durationSeconds}
            onChange={(e) => setDurationSeconds(Number(e.target.value))}
            placeholder="Duration (seconds)"
            className="rounded-lg border border-slate-300 px-3 py-2 text-xs"
          />
          <input
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Optional note (e.g. timed with stopwatch)"
            className="rounded-lg border border-slate-300 px-3 py-2 text-xs"
          />
          <button
            type="submit"
            disabled={savingSession}
            className="rounded-lg bg-slate-900 px-3 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
          >
            {savingSession ? "Logging..." : "Log Measured Session"}
          </button>
        </form>
      </section>
    </div>
  );
}
