import { ArrowRight, Clock, Compass, Sparkles } from "lucide-react";
import type { Founder, Goal, NavPage, Plan, Task, WorkflowExecution } from "../types";
import { PlanStatusBadge, TaskStatusBadge, WorkflowStatusBadge } from "../components/StatusBadge";
import { Button, Card, EmptyState, Meta, ProgressBar, SectionTitle, Tag } from "../components/ui";

interface CommandCenterPageProps {
  founder: Founder | null;
  goals: Goal[];
  tasks: Task[];
  plans: Plan[];
  executions: WorkflowExecution[];
  onNavigate: (page: NavPage) => void;
  onSeedDemo: () => void;
}

function greeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return "Good morning";
  if (hour < 18) return "Good afternoon";
  return "Good evening";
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
      <div className="mx-auto mt-10 max-w-xl">
        <EmptyState
          title="Welcome to NextStep"
          description="Know what matters. Decide what's next. Create a founder profile or load the fictional Atelier Nord demo workspace to explore the Founder OS."
          action={
            <div className="flex flex-wrap justify-center gap-2">
              <Button onClick={() => onNavigate("setup")}>Create Founder Profile</Button>
              <Button variant="secondary" onClick={onSeedDemo}>
                Load Atelier Nord Demo
              </Button>
            </div>
          }
        />
      </div>
    );
  }

  const approvedPlan = plans.find((p) => p.status === "approved") ?? null;
  const proposedPlans = plans.filter((p) => p.status === "proposed");
  const proposedExecutions = executions.filter((e) => e.status === "PROPOSED");
  const pendingApprovals = proposedPlans.length + proposedExecutions.length;

  const completedTasks = tasks.filter((t) => t.status === "completed").length;
  const inProgressTasks = tasks.filter((t) => t.status === "in_progress").length;
  const remainingTasks = tasks.filter((t) => t.status === "todo" || t.status === "blocked").length;
  const activeGoals = goals.filter((g) => g.status === "active");
  const avgGoalProgress =
    activeGoals.length > 0
      ? Math.round(activeGoals.reduce((s, g) => s + g.progress_percent, 0) / activeGoals.length)
      : 0;

  const attentionTasks = tasks
    .filter((t) => t.status !== "completed")
    .sort((a, b) => {
      const rank = (t: Task) =>
        (t.status === "blocked" ? 0 : 0) +
        (t.importance === "critical" ? 0 : t.importance === "high" ? 1 : 2) +
        (t.urgency === "critical" ? 0 : t.urgency === "high" ? 1 : 2);
      return rank(a) - rank(b);
    })
    .slice(0, 5);

  // Real activity feed: plans + workflow executions with timestamps.
  const activity = [
    ...plans.map((p) => ({
      id: `plan-${p.id}`,
      at: p.reviewed_at ?? p.created_at,
      label:
        p.status === "proposed"
          ? `Plan #${p.id} proposed`
          : p.status === "approved"
          ? `Plan #${p.id} approved`
          : p.status === "rejected"
          ? `Plan #${p.id} rejected`
          : `Plan #${p.id} superseded`,
    })),
    ...executions.map((e) => ({
      id: `exec-${e.id}`,
      at: e.executed_at ?? e.reviewed_at ?? e.created_at,
      label: `${e.workflow_name}: ${e.status.toLowerCase()}`,
    })),
  ]
    .sort((a, b) => b.at.localeCompare(a.at))
    .slice(0, 6);

  return (
    <div className="space-y-10">
      {/* Welcome */}
      <div>
        <div className="flex flex-wrap items-center gap-2">
          <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-ash">
            {founder.business_name}
          </p>
          {founder.business_name.toLowerCase().includes("demo") && <Tag>Fictional demo data</Tag>}
        </div>
        <h1 className="ns-display mt-2 text-4xl sm:text-5xl">
          {greeting()}.
        </h1>
        <p className="mt-3 max-w-xl text-[15px] leading-relaxed text-smoke">
          Here&apos;s where your business stands today.
        </p>
      </div>

      {founder.business_name.toLowerCase().includes("demo") && (
        <Card flat className="!bg-taupe/50">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-sm font-medium text-ink">A quick tour for reviewers</p>
              <p className="mt-1 text-xs leading-relaxed text-smoke">
                Explore the seeded proposals and approval flow without configuring an AI provider.
                Live plan, research, and writing generation needs Ollama or an API provider.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button variant="secondary" onClick={() => onNavigate("tasks")}>Tasks</Button>
              <Button variant="secondary" onClick={() => onNavigate("workflows")}>Review proposals</Button>
              <Button variant="secondary" onClick={() => onNavigate("progress")}>Progress</Button>
            </div>
          </div>
        </Card>
      )}

      {/* Business overview */}
      <Card flat className="!p-0">
        <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-card bg-stone/60 sm:grid-cols-4">
          {[
            { label: "Stage", value: founder.business_stage.replace("_", " ") },
            { label: "Available today", value: `${founder.available_minutes_per_day} min` },
            { label: "Active goals", value: String(activeGoals.length) },
            { label: "Tasks done", value: `${completedTasks} / ${tasks.length}` },
          ].map((item) => (
            <div key={item.label} className="bg-eggshell px-5 py-4">
              <dt className="font-mono text-[10px] uppercase tracking-[0.14em] text-ash">
                {item.label}
              </dt>
              <dd className="mt-1.5 text-lg font-light capitalize text-ink">{item.value}</dd>
            </div>
          ))}
        </dl>
        <div className="border-t border-stone px-6 py-4">
          <p className="text-sm text-graphite">
            <span className="font-medium text-ink">Main goal — </span>
            {founder.main_goal}
          </p>
        </div>
      </Card>

      {/* Pending approvals */}
      {pendingApprovals > 0 && (
        <Card className="flex flex-col gap-4 border-stone bg-taupe sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <Compass className="mt-0.5 h-5 w-5 shrink-0 text-graphite" strokeWidth={1.5} />
            <div>
              <p className="text-sm font-medium text-ink">
                {pendingApprovals} pending AI recommendation{pendingApprovals > 1 ? "s" : ""}
              </p>
              <p className="mt-0.5 text-xs leading-relaxed text-smoke">
                NextStep never executes or approves AI proposals automatically. Review and decide
                in Workflows.
              </p>
            </div>
          </div>
          <Button variant="secondary" onClick={() => onNavigate("workflows")} className="shrink-0">
            Review proposals <ArrowRight className="h-3.5 w-3.5" />
          </Button>
        </Card>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Today's priorities */}
        <Card>
          <SectionTitle
            action={
              approvedPlan ? (
                <PlanStatusBadge status="approved" />
              ) : (
                <button
                  type="button"
                  onClick={() => onNavigate("assistants")}
                  className="inline-flex items-center gap-1 text-xs font-medium text-graphite underline-offset-4 hover:underline"
                >
                  <Sparkles className="h-3.5 w-3.5" /> Planning Assistant
                </button>
              )
            }
          >
            Today&apos;s priorities
          </SectionTitle>
          {approvedPlan ? (
            <ul className="mt-4 space-y-2">
              {approvedPlan.items
                .filter((i) => !i.is_deferred)
                .map((item) => (
                  <li
                    key={item.id}
                    className="flex items-center justify-between gap-3 rounded-input border border-stone bg-eggshell px-4 py-3"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-ink">
                        <span className="mr-1.5 font-mono text-[11px] text-ash">
                          {item.suggested_order}
                        </span>
                        {item.task_title}
                      </p>
                      <Meta className="mt-0.5">{item.allocated_minutes} min allocated</Meta>
                    </div>
                    <TaskStatusBadge status={item.task_status} />
                  </li>
                ))}
            </ul>
          ) : (
            <p className="mt-4 text-sm leading-relaxed text-smoke">
              No approved daily plan yet. Run the Planning Assistant and approve its proposal to
              see priorities here.
            </p>
          )}
        </Card>

        {/* Progress overview */}
        <Card>
          <SectionTitle
            action={
              <button
                type="button"
                onClick={() => onNavigate("progress")}
                className="text-xs font-medium text-graphite underline-offset-4 hover:underline"
              >
                Full report
              </button>
            }
          >
            Progress overview
          </SectionTitle>
          <div className="mt-5 space-y-5">
            <div>
              <div className="mb-1.5 flex items-baseline justify-between">
                <span className="text-sm text-graphite">Tasks completed</span>
                <span className="font-mono text-xs text-smoke">
                  {completedTasks} / {tasks.length}
                </span>
              </div>
              <ProgressBar value={tasks.length ? (completedTasks / tasks.length) * 100 : 0} />
            </div>
            <div>
              <div className="mb-1.5 flex items-baseline justify-between">
                <span className="text-sm text-graphite">In progress</span>
                <span className="font-mono text-xs text-smoke">{inProgressTasks}</span>
              </div>
            </div>
            <div>
              <div className="mb-1.5 flex items-baseline justify-between">
                <span className="text-sm text-graphite">Remaining</span>
                <span className="font-mono text-xs text-smoke">{remainingTasks}</span>
              </div>
            </div>
            <div>
              <div className="mb-1.5 flex items-baseline justify-between">
                <span className="text-sm text-graphite">Goal progress (avg)</span>
                <span className="font-mono text-xs text-smoke">{avgGoalProgress}%</span>
              </div>
              <ProgressBar value={avgGoalProgress} />
            </div>
          </div>
        </Card>

        {/* Needs attention */}
        <Card>
          <SectionTitle
            action={
              <button
                type="button"
                onClick={() => onNavigate("tasks")}
                className="text-xs font-medium text-graphite underline-offset-4 hover:underline"
              >
                All tasks
              </button>
            }
          >
            Needs attention
          </SectionTitle>
          {attentionTasks.length > 0 ? (
            <ul className="mt-4 space-y-2">
              {attentionTasks.map((t) => (
                <li
                  key={t.id}
                  className="flex items-center justify-between gap-3 rounded-input border border-stone bg-eggshell px-4 py-3"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-ink">{t.title}</p>
                    <Meta className="mt-0.5">
                      {t.importance} importance · {t.urgency} urgency
                      {t.deadline ? ` · due ${t.deadline}` : ""}
                    </Meta>
                  </div>
                  <TaskStatusBadge status={t.status} />
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-4 text-sm text-smoke">Nothing blocked or critical right now.</p>
          )}
        </Card>

        {/* Goals */}
        <Card>
          <SectionTitle
            action={
              <button
                type="button"
                onClick={() => onNavigate("tasks")}
                className="text-xs font-medium text-graphite underline-offset-4 hover:underline"
              >
                Manage goals
              </button>
            }
          >
            Goals
          </SectionTitle>
          {goals.length > 0 ? (
            <ul className="mt-4 space-y-4">
              {goals.slice(0, 5).map((g) => (
                <li key={g.id}>
                  <div className="mb-1.5 flex items-baseline justify-between gap-3">
                    <span className="truncate text-sm font-medium text-ink">{g.title}</span>
                    <span className="font-mono text-[11px] text-smoke">{g.progress_percent}%</span>
                  </div>
                  <ProgressBar value={g.progress_percent} />
                  {g.target_date && <Meta className="mt-1">Target {g.target_date}</Meta>}
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-4 text-sm text-smoke">No goals added yet.</p>
          )}
        </Card>
      </div>

      {/* Recent activity + pending approvals detail */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card>
          <SectionTitle>Recent activity</SectionTitle>
          {activity.length > 0 ? (
            <ul className="mt-4 divide-y divide-stone/70">
              {activity.map((a) => (
                <li key={a.id} className="flex items-baseline justify-between gap-3 py-2.5">
                  <span className="truncate text-sm text-graphite">{a.label}</span>
                  <Meta className="shrink-0">{a.at.slice(0, 10)}</Meta>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-4 text-sm text-smoke">
              No activity yet. Generate a plan or run an assistant to get started.
            </p>
          )}
        </Card>

        <Card>
          <SectionTitle
            action={
              <button
                type="button"
                onClick={() => onNavigate("workflows")}
                className="text-xs font-medium text-graphite underline-offset-4 hover:underline"
              >
                Open workflows
              </button>
            }
          >
            Awaiting your decision
          </SectionTitle>
          {proposedPlans.length + proposedExecutions.length > 0 ? (
            <ul className="mt-4 space-y-2">
              {proposedPlans.map((p) => (
                <li
                  key={`plan-${p.id}`}
                  className="flex items-center justify-between gap-3 rounded-input border border-stone bg-eggshell px-4 py-3"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-ink">Daily plan #{p.id}</p>
                    <Meta className="mt-0.5">{p.total_estimated_minutes} min proposed</Meta>
                  </div>
                  <PlanStatusBadge status={p.status} />
                </li>
              ))}
              {proposedExecutions.map((e) => (
                <li
                  key={`exec-${e.id}`}
                  className="flex items-center justify-between gap-3 rounded-input border border-stone bg-eggshell px-4 py-3"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-ink">{e.workflow_name}</p>
                    <Meta className="mt-0.5">v{e.proposal_version} · {e.assistant_role}</Meta>
                  </div>
                  <WorkflowStatusBadge status={e.status} />
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-4 flex items-center gap-2 text-sm text-smoke">
              <Clock className="h-4 w-4" /> Nothing awaiting review.
            </p>
          )}
          <div className="mt-4 flex flex-wrap gap-2">
            <Tag>Human approval required</Tag>
          </div>
        </Card>
      </div>
    </div>
  );
}
