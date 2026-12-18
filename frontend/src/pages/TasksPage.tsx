import { useState, type FormEvent } from "react";
import { Pencil, Plus, Search, Target, Trash2 } from "lucide-react";
import type {
  Founder,
  Goal,
  GoalCreate,
  ImportanceLevel,
  Task,
  TaskCreate,
  TaskUpdate,
  TaskStatus,
  UrgencyLevel,
} from "../types";
import { LevelBadge, TaskStatusBadge } from "../components/StatusBadge";
import { Button, Card, EmptyState, Field, IconButton, Meta, PageHeader, ProgressBar } from "../components/ui";

interface TasksPageProps {
  founder: Founder | null;
  goals: Goal[];
  tasks: Task[];
  onCreateGoal: (payload: GoalCreate) => Promise<void>;
  onUpdateGoal: (goalId: number, payload: Partial<GoalCreate>) => Promise<void>;
  onDeleteGoal: (goalId: number) => Promise<void>;
  onCreateTask: (payload: TaskCreate) => Promise<void>;
  onUpdateTask: (taskId: number, payload: TaskUpdate) => Promise<void>;
  onDeleteTask: (taskId: number) => Promise<void>;
}

const EMPTY_FORM: TaskCreate = {
  title: "",
  description: "",
  deadline: "",
  estimated_minutes: 30,
  importance: "medium",
  urgency: "medium",
  dependencies: "",
  status: "todo",
  is_delayed: false,
};

export function TasksPage({
  founder,
  goals,
  tasks,
  onCreateGoal,
  onUpdateGoal,
  onDeleteGoal,
  onCreateTask,
  onUpdateTask,
  onDeleteTask,
}: TasksPageProps) {
  const [form, setForm] = useState<TaskCreate>(EMPTY_FORM);
  const [editVersion, setEditVersion] = useState("");
  const [editingId, setEditingId] = useState<number | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [importanceFilter, setImportanceFilter] = useState<string>("all");

  const [goalTitle, setGoalTitle] = useState("");
  const [goalTargetDate, setGoalTargetDate] = useState("");
  const [savingGoal, setSavingGoal] = useState(false);

  if (!founder) {
    return (
      <EmptyState
        title="No workspace selected"
        description="Create or select a founder profile first to manage tasks and goals."
      />
    );
  }

  function startEdit(task: Task) {
    setEditingId(task.id);
    setEditVersion(task.updated_at);
    setForm({
      title: task.title,
      description: task.description,
      deadline: task.deadline ?? "",
      estimated_minutes: task.estimated_minutes,
      importance: task.importance,
      urgency: task.urgency,
      dependencies: task.dependencies,
      status: task.status,
      is_delayed: task.is_delayed,
    });
  }

  function cancelEdit() {
    setEditingId(null);
    setForm(EMPTY_FORM);
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      const payload: TaskCreate = {
        ...form,
        deadline: form.deadline?.trim() ? form.deadline.trim() : null,
      };
      if (editingId !== null) {
        await onUpdateTask(editingId, { ...payload, expected_updated_at: editVersion });
        setEditingId(null);
      } else {
        await onCreateTask(payload);
      }
      setForm(EMPTY_FORM);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save task.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleAddGoal(e: FormEvent) {
    e.preventDefault();
    if (!goalTitle.trim()) return;
    setSavingGoal(true);
    try {
      await onCreateGoal({
        title: goalTitle.trim(),
        description: "",
        target_date: goalTargetDate || null,
        progress_percent: 0,
        status: "active",
      });
      setGoalTitle("");
      setGoalTargetDate("");
    } finally {
      setSavingGoal(false);
    }
  }

  const filteredTasks = tasks.filter((t) => {
    const matchesQuery =
      !searchQuery.trim() ||
      t.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      t.description.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesStatus = statusFilter === "all" || (statusFilter === "delayed" ? t.is_delayed : t.status === statusFilter);
    const matchesImp = importanceFilter === "all" || t.importance === importanceFilter;
    return matchesQuery && matchesStatus && matchesImp;
  });

  return (
    <div className="space-y-10">
      <PageHeader
        title="Tasks & Goals"
        description="Define business goals and organize tasks with priorities, deadlines, and dependencies."
      />

      {/* Business Goals */}
      <Card>
        <div className="mb-4 flex items-center gap-2">
          <Target className="h-4 w-4 text-graphite" strokeWidth={1.75} />
          <h3 className="text-base font-medium text-ink">Business goals</h3>
        </div>
        <form onSubmit={handleAddGoal} className="flex flex-col gap-2 sm:flex-row">
          <input
            required
            value={goalTitle}
            onChange={(e) => setGoalTitle(e.target.value)}
            placeholder="Add a business goal (e.g. Validate 3 supplier quotes)"
            aria-label="New goal title"
            className="ns-input flex-1"
          />
          <input
            type="date"
            value={goalTargetDate}
            onChange={(e) => setGoalTargetDate(e.target.value)}
            aria-label="Goal target date"
            className="ns-input sm:w-44"
          />
          <Button type="submit" variant="secondary" loading={savingGoal} className="sm:w-auto">
            {savingGoal ? "Adding…" : "Add goal"}
          </Button>
        </form>
        {goals.length > 0 && (
          <ul className="mt-5 grid grid-cols-1 gap-3 md:grid-cols-2">
            {goals.map((g) => (
              <li
                key={g.id}
                className="flex items-center justify-between gap-3 rounded-input border border-stone bg-eggshell px-4 py-3"
              >
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-ink">{g.title}</p>
                  <div className="mt-2 flex items-center gap-3">
                    <input
                      type="range"
                      min={0}
                      max={100}
                      step={10}
                      value={g.progress_percent}
                      onChange={(e) =>
                        onUpdateGoal(g.id, {
                          progress_percent: Number(e.target.value),
                          status: Number(e.target.value) === 100 ? "completed" : "active",
                        })
                      }
                      aria-label={`Progress for ${g.title}`}
                      className="w-28 accent-ink"
                    />
                    <span className="font-mono text-[11px] text-smoke">{g.progress_percent}%</span>
                    {g.target_date && <Meta>Due {g.target_date}</Meta>}
                  </div>
                  <ProgressBar value={g.progress_percent} className="mt-2 !h-1" />
                </div>
                <IconButton label="Delete goal" onClick={() => onDeleteGoal(g.id)}>
                  <Trash2 className="h-3.5 w-3.5" />
                </IconButton>
              </li>
            ))}
          </ul>
        )}
      </Card>

      {/* Add / Edit Form */}
      <Card>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-medium text-ink">
              {editingId !== null ? "Edit task" : "Add task"}
            </h3>
            {editingId !== null && (
              <button
                type="button"
                onClick={cancelEdit}
                className="text-xs font-medium text-smoke underline-offset-4 hover:underline"
              >
                Cancel edit
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field label="Task title" className="sm:col-span-2">
              <input
                required
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                placeholder="e.g. Research potential suppliers"
                className="ns-input"
              />
            </Field>

            <Field label="Description" className="sm:col-span-2">
              <textarea
                rows={2}
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                placeholder="Optional details or definition of done"
                className="ns-input"
              />
            </Field>

            <Field label="Deadline (optional)">
              <input
                type="date"
                value={form.deadline ?? ""}
                onChange={(e) => setForm({ ...form, deadline: e.target.value })}
                className="ns-input"
              />
            </Field>

            <Field label="Estimated duration (minutes)">
              <input
                type="number"
                min={5}
                max={960}
                required
                value={form.estimated_minutes}
                onChange={(e) => setForm({ ...form, estimated_minutes: Number(e.target.value) })}
                className="ns-input"
              />
            </Field>

            <Field label="Importance">
              <select
                value={form.importance}
                onChange={(e) =>
                  setForm({ ...form, importance: e.target.value as ImportanceLevel })
                }
                className="ns-input"
              >
                <option value="low">Low</option>
                <option value="medium">Medium</option>
                <option value="high">High</option>
                <option value="critical">Critical</option>
              </select>
            </Field>

            <Field label="Urgency">
              <select
                value={form.urgency}
                onChange={(e) =>
                  setForm({ ...form, urgency: e.target.value as UrgencyLevel })
                }
                className="ns-input"
              >
                <option value="low">Low</option>
                <option value="medium">Medium</option>
                <option value="high">High</option>
                <option value="critical">Critical</option>
              </select>
            </Field>

            <Field label="Dependencies / blockers (optional)">
              <input
                value={form.dependencies}
                onChange={(e) => setForm({ ...form, dependencies: e.target.value })}
                placeholder="e.g. Task #12 or exact prerequisite title"
                className="ns-input"
              />
            </Field>

            <label className="flex items-center gap-2 text-sm text-graphite">
              <input
                type="checkbox"
                disabled={form.status === "completed"}
                checked={form.status !== "completed" && !!form.is_delayed}
                onChange={(e) => setForm({ ...form, is_delayed: e.target.checked })}
                className="h-4 w-4 accent-olive"
              />
              This task is delayed
            </label>

            <Field label="Status">
              <select
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value as TaskStatus, is_delayed: e.target.value === "completed" ? false : form.is_delayed })}
                className="ns-input"
              >
                <option value="todo">To do</option>
                <option value="in_progress">In progress</option>
                <option value="completed">Completed</option>
                <option value="blocked">Blocked</option>
              </select>
            </Field>
          </div>

          {error && (
            <p className="rounded-input border border-stone bg-eggshell px-3 py-2 text-xs text-graphite">
              {error}
            </p>
          )}

          <Button type="submit" loading={submitting}>
            <Plus className="h-4 w-4" />
            {submitting ? "Saving…" : editingId !== null ? "Save changes" : "Add task"}
          </Button>
        </form>
      </Card>

      {/* Filter & Search */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-ash" />
          <input
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search tasks by title or description..."
            aria-label="Search tasks"
            className="ns-input !pl-9"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          aria-label="Filter by status"
          className="ns-input sm:w-44"
        >
          <option value="all">All statuses</option>
          <option value="todo">To do</option>
          <option value="in_progress">In progress</option>
          <option value="completed">Completed</option>
          <option value="blocked">Blocked</option>
          <option value="delayed">Delayed</option>
        </select>
        <select
          value={importanceFilter}
          onChange={(e) => setImportanceFilter(e.target.value)}
          aria-label="Filter by importance"
          className="ns-input sm:w-44"
        >
          <option value="all">All importance</option>
          <option value="critical">Critical</option>
          <option value="high">High</option>
          <option value="medium">Medium</option>
          <option value="low">Low</option>
        </select>
      </div>

      {/* Task List */}
      <div className="space-y-3">
        {filteredTasks.length === 0 ? (
          <EmptyState
            title="No tasks match your filters"
            description="Add a task above or adjust your search."
          />
        ) : (
          filteredTasks.map((task) => (
            <div
              key={task.id}
              className="ns-card-flat flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="min-w-0 space-y-2">
                <div className="flex flex-wrap items-center gap-2">
                  <h4 className="text-[15px] font-medium text-ink">{task.title}</h4>
                  <TaskStatusBadge status={task.status} />
                  {task.is_delayed && <span className="rounded-full border border-olive/30 bg-olive/10 px-2 py-0.5 text-[10px] font-medium text-olive">Delayed</span>}
                </div>
                {task.description && (
                  <p className="text-sm leading-relaxed text-smoke">{task.description}</p>
                )}
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <LevelBadge label="Imp" level={task.importance} />
                  <LevelBadge label="Urg" level={task.urgency} />
                  <Meta>{task.estimated_minutes} min</Meta>
                  {task.deadline && <Meta>Due {task.deadline}</Meta>}
                  {task.dependencies && <Meta>Depends: {task.dependencies}</Meta>}
                </div>
              </div>

              <div className="flex items-center gap-1 self-end sm:self-center">
                <IconButton label="Edit task" onClick={() => startEdit(task)}>
                  <Pencil className="h-4 w-4" />
                </IconButton>
                <IconButton label="Delete task" onClick={() => onDeleteTask(task.id)}>
                  <Trash2 className="h-4 w-4" />
                </IconButton>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
