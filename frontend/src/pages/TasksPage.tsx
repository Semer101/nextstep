import { useState, type FormEvent } from "react";
import { Pencil, Plus, Search, Target, Trash2 } from "lucide-react";
import type {
  Founder,
  Goal,
  GoalCreate,
  ImportanceLevel,
  Task,
  TaskCreate,
  TaskStatus,
  UrgencyLevel,
} from "../types";
import { LevelBadge, TaskStatusBadge } from "../components/StatusBadge";

interface TasksPageProps {
  founder: Founder | null;
  goals: Goal[];
  tasks: Task[];
  onCreateGoal: (payload: GoalCreate) => Promise<void>;
  onUpdateGoal: (goalId: number, payload: Partial<GoalCreate>) => Promise<void>;
  onDeleteGoal: (goalId: number) => Promise<void>;
  onCreateTask: (payload: TaskCreate) => Promise<void>;
  onUpdateTask: (taskId: number, payload: Partial<TaskCreate>) => Promise<void>;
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
      <div className="rounded-xl border border-slate-200 bg-white p-6 text-sm text-slate-600">
        Create or select a founder profile first to manage tasks.
      </div>
    );
  }

  function startEdit(task: Task) {
    setEditingId(task.id);
    setForm({
      title: task.title,
      description: task.description,
      deadline: task.deadline ?? "",
      estimated_minutes: task.estimated_minutes,
      importance: task.importance,
      urgency: task.urgency,
      dependencies: task.dependencies,
      status: task.status,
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
        await onUpdateTask(editingId, payload);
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
    const matchesStatus = statusFilter === "all" || t.status === statusFilter;
    const matchesImp = importanceFilter === "all" || t.importance === importanceFilter;
    return matchesQuery && matchesStatus && matchesImp;
  });

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-slate-900">Tasks & Goals</h2>
        <p className="text-sm text-slate-600 mt-1">
          Define your business goals and organize tasks with priorities, deadlines, and
          dependencies.
        </p>
      </div>

      {/* Business Goals */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
        <h3 className="flex items-center gap-1.5 text-sm font-semibold text-slate-900">
          <Target className="h-4 w-4 text-brand-600" /> Business Goals
        </h3>
        <form onSubmit={handleAddGoal} className="flex flex-col sm:flex-row gap-2">
          <input
            required
            value={goalTitle}
            onChange={(e) => setGoalTitle(e.target.value)}
            placeholder="Add a business goal (e.g. Validate 3 supplier quotes)"
            className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-brand-500 focus:outline-none"
          />
          <input
            type="date"
            value={goalTargetDate}
            onChange={(e) => setGoalTargetDate(e.target.value)}
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
          <button
            type="submit"
            disabled={savingGoal}
            className="rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
          >
            {savingGoal ? "Adding..." : "Add Goal"}
          </button>
        </form>
        {goals.length > 0 && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {goals.map((g) => (
              <div
                key={g.id}
                className="rounded-lg border border-slate-200 p-3 flex items-center justify-between gap-3"
              >
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold text-slate-900 truncate">{g.title}</p>
                  <div className="flex items-center gap-2 mt-1.5">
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
                      className="w-28"
                    />
                    <span className="text-xs font-semibold text-slate-600">
                      {g.progress_percent}%
                    </span>
                    {g.target_date && (
                      <span className="text-[11px] text-slate-500">Due {g.target_date}</span>
                    )}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onDeleteGoal(g.id)}
                  className="rounded p-1.5 text-rose-600 hover:bg-rose-50"
                  title="Delete goal"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Add / Edit Form */}
      <form
        onSubmit={handleSubmit}
        className="rounded-xl border border-slate-200 bg-white p-5 space-y-4"
      >
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold text-slate-900">
            {editingId !== null ? "Edit Task" : "Add New Task"}
          </h3>
          {editingId !== null && (
            <button
              type="button"
              onClick={cancelEdit}
              className="text-xs font-medium text-slate-500 hover:text-slate-800"
            >
              Cancel Edit
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="sm:col-span-2">
            <label className="block text-xs font-medium text-slate-700">Task Title</label>
            <input
              required
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              placeholder="e.g. Research potential suppliers"
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-brand-500 focus:outline-none"
            />
          </div>

          <div className="sm:col-span-2">
            <label className="block text-xs font-medium text-slate-700">Description</label>
            <textarea
              rows={2}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              placeholder="Optional details or definition of done"
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-brand-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700">
              Deadline (optional)
            </label>
            <input
              type="date"
              value={form.deadline ?? ""}
              onChange={(e) => setForm({ ...form, deadline: e.target.value })}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-brand-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700">
              Estimated Duration (minutes)
            </label>
            <input
              type="number"
              min={5}
              max={960}
              required
              value={form.estimated_minutes}
              onChange={(e) => setForm({ ...form, estimated_minutes: Number(e.target.value) })}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-brand-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700">Importance</label>
            <select
              value={form.importance}
              onChange={(e) =>
                setForm({ ...form, importance: e.target.value as ImportanceLevel })
              }
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-brand-500 focus:outline-none"
            >
              <option value="low">Low</option>
              <option value="medium">Medium</option>
              <option value="high">High</option>
              <option value="critical">Critical</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700">Urgency</label>
            <select
              value={form.urgency}
              onChange={(e) => setForm({ ...form, urgency: e.target.value as UrgencyLevel })}
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-brand-500 focus:outline-none"
            >
              <option value="low">Low</option>
              <option value="medium">Medium</option>
              <option value="high">High</option>
              <option value="critical">Critical</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700">
              Dependencies / Blockers (optional)
            </label>
            <input
              value={form.dependencies}
              onChange={(e) => setForm({ ...form, dependencies: e.target.value })}
              placeholder="e.g. Depends on supplier pricing"
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-brand-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700">Status</label>
            <select
              value={form.status}
              onChange={(e) => setForm({ ...form, status: e.target.value as TaskStatus })}
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-brand-500 focus:outline-none"
            >
              <option value="todo">To Do</option>
              <option value="in_progress">In Progress</option>
              <option value="completed">Completed</option>
              <option value="blocked">Blocked</option>
            </select>
          </div>
        </div>

        {error && (
          <p className="rounded-lg bg-rose-50 border border-rose-200 px-3 py-2 text-xs font-medium text-rose-800">
            {error}
          </p>
        )}

        <button
          type="submit"
          disabled={submitting}
          className="inline-flex items-center gap-1.5 rounded-lg bg-brand-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-700 disabled:opacity-50"
        >
          <Plus className="h-4 w-4" />
          {submitting ? "Saving..." : editingId !== null ? "Save Changes" : "Add Task"}
        </button>
      </form>

      {/* Filter & Search Tasks */}
      <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center">
        <div className="relative flex-1">
          <Search className="h-4 w-4 text-slate-400 absolute left-3 top-2.5" />
          <input
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search tasks by title or description..."
            className="w-full rounded-lg border border-slate-300 bg-white pl-9 pr-3 py-2 text-sm focus:border-brand-500 focus:outline-none"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
        >
          <option value="all">All Statuses</option>
          <option value="todo">To Do</option>
          <option value="in_progress">In Progress</option>
          <option value="completed">Completed</option>
          <option value="blocked">Blocked</option>
        </select>
        <select
          value={importanceFilter}
          onChange={(e) => setImportanceFilter(e.target.value)}
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
        >
          <option value="all">All Importance</option>
          <option value="critical">Critical</option>
          <option value="high">High</option>
          <option value="medium">Medium</option>
          <option value="low">Low</option>
        </select>
      </div>

      {/* Task List */}
      <div className="space-y-3">
        {filteredTasks.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500">
            No tasks match your filters. Add a task above or adjust your search.
          </div>
        ) : (
          filteredTasks.map((task) => (
            <div
              key={task.id}
              className="rounded-xl border border-slate-200 bg-white p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
            >
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <h4 className="font-semibold text-slate-900">{task.title}</h4>
                  <TaskStatusBadge status={task.status} />
                </div>
                {task.description && <p className="text-sm text-slate-600">{task.description}</p>}
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <LevelBadge label="Imp" level={task.importance} />
                  <LevelBadge label="Urg" level={task.urgency} />
                  <span className="text-xs text-slate-500">{task.estimated_minutes} min</span>
                  {task.deadline && (
                    <span className="text-xs text-slate-500">Due: {task.deadline}</span>
                  )}
                  {task.dependencies && (
                    <span className="text-xs text-amber-700 bg-amber-50 px-2 py-0.5 rounded">
                      Dep: {task.dependencies}
                    </span>
                  )}
                </div>
              </div>

              <div className="flex items-center gap-2 self-end sm:self-center">
                <button
                  type="button"
                  onClick={() => startEdit(task)}
                  className="rounded-lg border border-slate-300 p-2 text-slate-600 hover:bg-slate-50"
                  title="Edit task"
                >
                  <Pencil className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => onDeleteTask(task.id)}
                  className="rounded-lg border border-slate-300 p-2 text-rose-600 hover:bg-rose-50"
                  title="Delete task"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
