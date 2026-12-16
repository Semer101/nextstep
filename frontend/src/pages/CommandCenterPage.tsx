import { AlertCircle, ArrowRight, Bot, CheckCircle2, Clock, Target } from "lucide-react";
import type { Founder, Goal, NavPage, Plan, Task, WorkflowExecution } from "../types";
import { PlanStatusBadge, TaskStatusBadge } from "../components/StatusBadge";

interface CommandCenterPageProps {
  founder: Founder | null;
  goals: Goal[];
  tasks: Task[];
  plans: Plan[];
  executions: WorkflowExecution[];
  onNavigate: (page: NavPage) => void;
  onSeedDemo: () => void;
}

export function CommandCenterPage({
  founder,
  goals,
  tasks,
  plans,
  executions,
  onNavigate,
  onSeedDemo,
}: CommandCenterPageProps) {
  if (!founder) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-8 text-center max-w-xl mx-auto mt-8">
        <h2 className="text-2xl font-bold text-slate-900">Welcome to NextStep</h2>
        <p className="mt-2 text-slate-600">
          Know what matters. Decide what&apos;s next. Create a founder profile or load the
          fictional online clothing brand demo to explore the Founder OS.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <button
            type="button"
            onClick={() => onNavigate("setup")}
            className="rounded-lg bg-brand-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-brand-700"
          >
            Create Founder Profile
          </button>
          <button
            type="button"
            onClick={onSeedDemo}
            className="rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
          >
            Load Clothing Brand Demo
          </button>
        </div>
      </div>
    );
  }

  const approvedPlan = plans.find((p) => p.status === "approved") ?? null;
  const proposedPlans = plans.filter((p) => p.status === "proposed");
  const proposedExecutions = executions.filter((e) => e.status === "PROPOSED");
  const pendingApprovals = proposedPlans.length + proposedExecutions.length;

  const completedTasks = tasks.filter((t) => t.status === "completed").length;
  const attentionTasks = tasks.filter(
    (t) =>
      t.status !== "completed" &&
      (t.status === "blocked" || t.importance === "critical" || t.urgency === "critical")
  );

  return (
    <div className="space-y-6">
      <header className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-slate-900">
            Command Center — {founder.business_name}
          </h2>
          <p className="text-sm text-slate-600 mt-1">{founder.business_description}</p>
        </div>
        <div className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm">
          <Clock className="h-4 w-4 text-brand-600" />
          <span className="font-semibold text-slate-900">
            {founder.available_minutes_per_day} min
          </span>
          <span className="text-slate-500">available today</span>
        </div>
      </header>

      {/* Top KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Stage</p>
          <p className="mt-1.5 text-lg font-bold text-brand-700 capitalize">
            {founder.business_stage.replace("_", " ")}
          </p>
          <p className="mt-1 text-xs text-slate-600 line-clamp-2">{founder.main_goal}</p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Active Goals
          </p>
          <p className="mt-1.5 text-2xl font-bold text-slate-900">
            {goals.filter((g) => g.status === "active").length}
          </p>
          <p className="mt-1 text-xs text-slate-500">{goals.length} total goals</p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Progress Summary
          </p>
          <p className="mt-1.5 text-2xl font-bold text-slate-900">
            {completedTasks} / {tasks.length}
          </p>
          <p className="mt-1 text-xs text-slate-500">tasks completed</p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Pending Approvals
          </p>
          <p className="mt-1.5 text-2xl font-bold text-amber-700">{pendingApprovals}</p>
          <p className="mt-1 text-xs text-slate-500">AI proposals awaiting review</p>
        </div>
      </div>

      {/* Pending AI Recommendations Banner */}
      {pendingApprovals > 0 && (
        <div className="rounded-xl border border-amber-300 bg-amber-50 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <AlertCircle className="h-5 w-5 text-amber-700 mt-0.5 flex-shrink-0" />
            <div>
              <p className="text-sm font-semibold text-amber-900">
                {pendingApprovals} Pending AI Recommendation{pendingApprovals > 1 ? "s" : ""}
              </p>
              <p className="text-xs text-amber-800 mt-0.5">
                NextStep never executes or approves AI proposals automatically. Review and approve
                in Workflows.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onNavigate("workflows")}
            className="inline-flex items-center gap-1.5 rounded-lg bg-amber-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-amber-800 flex-shrink-0"
          >
            Review Proposals <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Today's Priorities */}
        <section className="rounded-xl border border-slate-200 bg-white p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-semibold text-slate-900">Today&apos;s Priorities</h3>
            {approvedPlan ? (
              <PlanStatusBadge status="approved" />
            ) : (
              <button
                type="button"
                onClick={() => onNavigate("assistants")}
                className="inline-flex items-center gap-1 text-xs font-semibold text-brand-600 hover:text-brand-700"
              >
                <Bot className="h-3.5 w-3.5" /> Open Planning Assistant
              </button>
            )}
          </div>
          {approvedPlan ? (
            <div className="space-y-2">
              {approvedPlan.items
                .filter((i) => !i.is_deferred)
                .map((item) => (
                  <div
                    key={item.id}
                    className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 p-3 text-sm"
                  >
                    <div>
                      <p className="font-medium text-slate-900">
                        {item.suggested_order}. {item.task_title}
                      </p>
                      <p className="text-xs text-slate-500">{item.allocated_minutes} min</p>
                    </div>
                    <TaskStatusBadge status={item.task_status} />
                  </div>
                ))}
            </div>
          ) : (
            <p className="text-sm text-slate-500">
              No approved daily plan yet. Run the Planning Assistant and approve its proposal.
            </p>
          )}
        </section>

        {/* Current Goals */}
        <section className="rounded-xl border border-slate-200 bg-white p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="flex items-center gap-1.5 text-base font-semibold text-slate-900">
              <Target className="h-4 w-4 text-brand-600" /> Current Goals
            </h3>
            <button
              type="button"
              onClick={() => onNavigate("tasks")}
              className="text-xs font-semibold text-brand-600 hover:text-brand-700"
            >
              Manage Goals
            </button>
          </div>
          {goals.length > 0 ? (
            <div className="space-y-3">
              {goals.slice(0, 4).map((g) => (
                <div key={g.id} className="rounded-lg border border-slate-200 p-3 space-y-1.5">
                  <div className="flex items-center justify-between text-sm">
                    <span className="font-medium text-slate-900">{g.title}</span>
                    <span className="text-xs font-semibold text-slate-600">
                      {g.progress_percent}%
                    </span>
                  </div>
                  <div className="h-1.5 w-full rounded-full bg-slate-100 overflow-hidden">
                    <div
                      className="h-full bg-brand-600 rounded-full"
                      style={{ width: `${g.progress_percent}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-sm text-slate-500">No goals added yet.</p>
          )}
        </section>

        {/* Tasks Requiring Attention */}
        <section className="rounded-xl border border-slate-200 bg-white p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-semibold text-slate-900">Tasks Requiring Attention</h3>
            <button
              type="button"
              onClick={() => onNavigate("tasks")}
              className="text-xs font-semibold text-brand-600 hover:text-brand-700"
            >
              All Tasks
            </button>
          </div>
          {attentionTasks.length > 0 ? (
            <div className="space-y-2">
              {attentionTasks.slice(0, 4).map((t) => (
                <div
                  key={t.id}
                  className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 p-3 text-sm"
                >
                  <div>
                    <p className="font-medium text-slate-900">{t.title}</p>
                    <p className="text-xs text-slate-500">
                      Importance: {t.importance} · Urgency: {t.urgency}
                    </p>
                  </div>
                  <TaskStatusBadge status={t.status} />
                </div>
              ))}
            </div>
          ) : (
            <p className="text-sm text-slate-500 flex items-center gap-1.5">
              <CheckCircle2 className="h-4 w-4 text-emerald-600" /> No blocked or critical tasks.
            </p>
          )}
        </section>

        {/* Recent AI Activity */}
        <section className="rounded-xl border border-slate-200 bg-white p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-semibold text-slate-900">Recent AI Activity</h3>
            <button
              type="button"
              onClick={() => onNavigate("workflows")}
              className="text-xs font-semibold text-brand-600 hover:text-brand-700"
            >
              Workflow History
            </button>
          </div>
          {executions.length > 0 ? (
            <div className="space-y-2">
              {executions.slice(0, 4).map((ex) => (
                <div
                  key={ex.id}
                  className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 p-3 text-sm"
                >
                  <div className="min-w-0">
                    <p className="font-medium text-slate-900 truncate">{ex.proposed_action}</p>
                    <p className="text-xs text-slate-500 capitalize">
                      {ex.assistant_role} assistant · v{ex.proposal_version}
                    </p>
                  </div>
                  <span className="rounded-full border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-semibold text-slate-700 flex-shrink-0">
                    {ex.status}
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-sm text-slate-500">
              No assistant workflows run yet. Try Planning, Research, or Writing Assistants.
            </p>
          )}
        </section>
      </div>
    </div>
  );
}
