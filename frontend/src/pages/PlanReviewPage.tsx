import { useEffect, useState } from "react";
import { ArrowDown, ArrowUp, Check, Save, Trash2, X } from "lucide-react";
import type { Founder, NavPage, Plan, PlanItem } from "../types";
import { PlanStatusBadge } from "../components/StatusBadge";

interface PlanReviewPageProps {
  founder: Founder | null;
  plans: Plan[];
  onSaveEdits: (
    planId: number,
    items: Array<
      Pick<PlanItem, "task_id" | "suggested_order" | "allocated_minutes" | "explanation" | "is_deferred">
    >
  ) => Promise<void>;
  onApprove: (planId: number) => Promise<void>;
  onReject: (planId: number, reason?: string) => Promise<void>;
  onNavigate: (page: NavPage) => void;
}

export function PlanReviewPage({
  founder,
  plans,
  onSaveEdits,
  onApprove,
  onReject,
  onNavigate,
}: PlanReviewPageProps) {
  const proposedPlan = plans.find((p) => p.status === "proposed") ?? null;
  const [draftItems, setDraftItems] = useState<PlanItem[]>([]);
  const [rejectReason, setRejectReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (proposedPlan) {
      setDraftItems(proposedPlan.items.map((item) => ({ ...item })));
    } else {
      setDraftItems([]);
    }
  }, [proposedPlan]);

  if (!founder) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-6 text-sm text-slate-600">
        Create or select a founder profile first.
      </div>
    );
  }

  function moveItem(index: number, direction: -1 | 1) {
    const nextIndex = index + direction;
    if (nextIndex < 0 || nextIndex >= draftItems.length) return;
    const copy = [...draftItems];
    const [moved] = copy.splice(index, 1);
    copy.splice(nextIndex, 0, moved);
    setDraftItems(copy.map((item, idx) => ({ ...item, suggested_order: idx + 1 })));
  }

  function removeItem(index: number) {
    const copy = draftItems.filter((_, idx) => idx !== index);
    setDraftItems(copy.map((item, idx) => ({ ...item, suggested_order: idx + 1 })));
  }

  async function handleSaveEdits() {
    if (!proposedPlan) return;
    setBusy(true);
    setFeedback(null);
    setError(null);
    try {
      await onSaveEdits(
        proposedPlan.id,
        draftItems.map((item, idx) => ({
          task_id: item.task_id,
          suggested_order: idx + 1,
          allocated_minutes: item.allocated_minutes,
          explanation: item.explanation,
          is_deferred: item.is_deferred,
        }))
      );
      setFeedback("Draft edits saved. Review and click Approve when ready.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save edits.");
    } finally {
      setBusy(false);
    }
  }

  async function handleApprove() {
    if (!proposedPlan) return;
    setBusy(true);
    setFeedback(null);
    setError(null);
    try {
      await onSaveEdits(
        proposedPlan.id,
        draftItems.map((item, idx) => ({
          task_id: item.task_id,
          suggested_order: idx + 1,
          allocated_minutes: item.allocated_minutes,
          explanation: item.explanation,
          is_deferred: item.is_deferred,
        }))
      );
      await onApprove(proposedPlan.id);
      setFeedback("Plan explicitly approved! Moving to today's execution.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to approve plan.");
    } finally {
      setBusy(false);
    }
  }

  async function handleReject() {
    if (!proposedPlan) return;
    setBusy(true);
    setFeedback(null);
    setError(null);
    try {
      await onReject(proposedPlan.id, rejectReason);
      setRejectReason("");
      setFeedback("Plan rejected. You can adjust tasks or generate a new recommendation.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to reject plan.");
    } finally {
      setBusy(false);
    }
  }

  const totalScheduled = draftItems
    .filter((i) => !i.is_deferred)
    .reduce((sum, i) => sum + Number(i.allocated_minutes || 0), 0);

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-slate-900">Plan Review & Approval</h2>
        <p className="text-sm text-slate-600 mt-1">
          Human checkpoint: edit priorities, adjust time allocations, or remove tasks before
          approving.
        </p>
      </div>

      {feedback && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          {feedback}
        </div>
      )}
      {error && (
        <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
          {error}
        </div>
      )}

      {proposedPlan ? (
        <div className="rounded-xl border border-amber-300 bg-white p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
            <div className="flex items-center gap-2.5">
              <h3 className="text-lg font-semibold text-slate-900">
                Proposed Plan #{proposedPlan.id}
              </h3>
              <PlanStatusBadge status={proposedPlan.status} />
            </div>
            <div className="text-sm font-medium text-slate-700">
              Scheduled:{" "}
              <span
                className={
                  totalScheduled > proposedPlan.available_minutes_snapshot
                    ? "text-rose-600 font-bold"
                    : "text-emerald-700 font-bold"
                }
              >
                {totalScheduled} min
              </span>{" "}
              / {proposedPlan.available_minutes_snapshot} min available
            </div>
          </div>

          <div className="space-y-3">
            {draftItems.map((item, idx) => (
              <div
                key={item.task_id}
                className="rounded-lg border border-slate-200 p-4 space-y-3 bg-slate-50/50"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="flex h-6 w-6 items-center justify-center rounded-full bg-brand-100 text-xs font-bold text-brand-700">
                      {idx + 1}
                    </span>
                    <span className="font-semibold text-slate-900">{item.task_title}</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => moveItem(idx, -1)}
                      disabled={idx === 0}
                      className="rounded border border-slate-300 bg-white p-1.5 text-slate-600 hover:bg-slate-100 disabled:opacity-40"
                      title="Move up"
                    >
                      <ArrowUp className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => moveItem(idx, 1)}
                      disabled={idx === draftItems.length - 1}
                      className="rounded border border-slate-300 bg-white p-1.5 text-slate-600 hover:bg-slate-100 disabled:opacity-40"
                      title="Move down"
                    >
                      <ArrowDown className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => removeItem(idx)}
                      disabled={draftItems.length <= 1}
                      className="rounded border border-slate-300 bg-white p-1.5 text-rose-600 hover:bg-rose-50 disabled:opacity-40"
                      title="Remove from plan"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 items-center">
                  <div>
                    <label className="block text-[11px] font-medium text-slate-600">
                      Allocated Minutes
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={960}
                      value={item.allocated_minutes}
                      onChange={(e) => {
                        const val = Number(e.target.value);
                        setDraftItems((prev) =>
                          prev.map((it, i) =>
                            i === idx ? { ...it, allocated_minutes: val } : it
                          )
                        );
                      }}
                      className="mt-1 w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 text-sm"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-[11px] font-medium text-slate-600">
                      Explanation / Note
                    </label>
                    <input
                      value={item.explanation}
                      onChange={(e) => {
                        const val = e.target.value;
                        setDraftItems((prev) =>
                          prev.map((it, i) => (i === idx ? { ...it, explanation: val } : it))
                        );
                      }}
                      className="mt-1 w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 text-sm"
                    />
                  </div>
                  <label className="flex items-center gap-2 text-xs font-medium text-slate-700 pt-4">
                    <input
                      type="checkbox"
                      checked={item.is_deferred}
                      onChange={(e) => {
                        const checked = e.target.checked;
                        setDraftItems((prev) =>
                          prev.map((it, i) =>
                            i === idx
                              ? {
                                  ...it,
                                  is_deferred: checked,
                                  allocated_minutes: checked ? 0 : it.allocated_minutes,
                                }
                              : it
                          )
                        );
                      }}
                    />
                    Defer for later
                  </label>
                </div>
              </div>
            ))}
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-3 border-t border-slate-200">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleSaveEdits}
                disabled={busy}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
              >
                <Save className="h-3.5 w-3.5" /> Save Draft Edits
              </button>
              <button
                type="button"
                onClick={handleApprove}
                disabled={busy}
                className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
              >
                <Check className="h-4 w-4" /> Approve Plan
              </button>
            </div>

            <div className="flex items-center gap-2">
              <input
                value={rejectReason}
                onChange={(e) => setRejectReason(e.target.value)}
                placeholder="Optional rejection reason..."
                className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
              />
              <button
                type="button"
                onClick={handleReject}
                disabled={busy}
                className="inline-flex items-center gap-1 rounded-lg border border-rose-300 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100 disabled:opacity-50"
              >
                <X className="h-3.5 w-3.5" /> Reject
              </button>
            </div>
          </div>
        </div>
      ) : (
        <div className="rounded-xl border border-slate-200 bg-white p-6 flex items-center justify-between">
          <p className="text-sm text-slate-600">
            No proposed plan is currently awaiting review.
          </p>
          <button
            type="button"
            onClick={() => onNavigate("assistants")}
            className="rounded-lg bg-brand-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-brand-700"
          >
            Go to AI Assistants
          </button>
        </div>
      )}

      {/* Plan History */}
      {plans.length > 0 && (
        <section className="rounded-xl border border-slate-200 bg-white p-6 space-y-3">
          <h3 className="text-sm font-semibold text-slate-900">Plan History</h3>
          <div className="space-y-2">
            {plans.map((p) => (
              <div
                key={p.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 px-4 py-3 text-sm"
              >
                <div>
                  <span className="font-semibold text-slate-900">Plan #{p.id}</span>
                  <span className="mx-2 text-slate-300">|</span>
                  <span className="text-xs text-slate-600">
                    {p.total_estimated_minutes} min scheduled
                  </span>
                  {p.rejection_reason && (
                    <span className="ml-2 text-xs text-rose-600">({p.rejection_reason})</span>
                  )}
                </div>
                <PlanStatusBadge status={p.status} />
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
