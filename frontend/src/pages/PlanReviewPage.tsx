import { useEffect, useState } from "react";
import { ArrowDown, ArrowUp, Check, Save, Trash2, X } from "lucide-react";
import type { Founder, NavPage, Plan, PlanItem } from "../types";
import { PlanStatusBadge } from "../components/StatusBadge";
import { Button, Card, EmptyState, Meta, Tag } from "../components/ui";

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
  const [busyAction, setBusyAction] = useState<"save" | "approve" | "reject" | null>(null);
  const busy = busyAction !== null;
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
      <EmptyState
        title="No workspace selected"
        description="Create or select a founder profile first."
      />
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

  function payload() {
    return draftItems.map((item, idx) => ({
      task_id: item.task_id,
      suggested_order: idx + 1,
      allocated_minutes: item.allocated_minutes,
      explanation: item.explanation,
      is_deferred: item.is_deferred,
    }));
  }

  async function handleSaveEdits() {
    if (!proposedPlan) return;
    setBusyAction("save");
    setFeedback(null);
    setError(null);
    try {
      await onSaveEdits(proposedPlan.id, payload());
      setFeedback("Draft edits saved. Review and click Approve when ready.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save edits.");
    } finally {
      setBusyAction(null);
    }
  }

  async function handleApprove() {
    if (!proposedPlan) return;
    setBusyAction("approve");
    setFeedback(null);
    setError(null);
    try {
      await onSaveEdits(proposedPlan.id, payload());
      await onApprove(proposedPlan.id);
      setFeedback("Plan explicitly approved! Moving to today's execution.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to approve plan.");
    } finally {
      setBusyAction(null);
    }
  }

  async function handleReject() {
    if (!proposedPlan) return;
    setBusyAction("reject");
    setFeedback(null);
    setError(null);
    try {
      await onReject(proposedPlan.id, rejectReason);
      setRejectReason("");
      setFeedback("Plan rejected. You can adjust tasks or generate a new recommendation.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to reject plan.");
    } finally {
      setBusyAction(null);
    }
  }

  const totalScheduled = draftItems
    .filter((i) => !i.is_deferred)
    .reduce((sum, i) => sum + Number(i.allocated_minutes || 0), 0);
  const overBudget =
    !!proposedPlan && totalScheduled > proposedPlan.available_minutes_snapshot;

  return (
    <div className="space-y-6">
      <div>
        <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-ash">
          Human checkpoint
        </p>
        <h2 className="ns-display mt-1 text-3xl">Plan review & approval</h2>
        <p className="mt-2 max-w-xl text-sm leading-relaxed text-smoke">
          AI plans are proposals, not decisions. Edit priorities, adjust time allocations, or
          remove tasks before approving.
        </p>
      </div>

      {feedback && (
        <div className="rounded-card border border-stone bg-taupe px-4 py-3 text-sm text-graphite">
          {feedback}
        </div>
      )}
      {error && (
        <div className="rounded-card border border-stone bg-eggshell px-4 py-3 text-sm text-graphite">
          {error}
        </div>
      )}

      {proposedPlan ? (
        <Card className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-stone pb-4">
            <div className="flex items-center gap-2.5">
              <h3 className="text-lg font-light text-ink">Proposed Plan #{proposedPlan.id}</h3>
              <PlanStatusBadge status={proposedPlan.status} />
              <Tag>AI proposal</Tag>
            </div>
            <div className="text-sm text-graphite">
              Scheduled:{" "}
              <span className={`font-mono ${overBudget ? "text-graphite line-through" : "text-ink"}`}>
                {totalScheduled} min
              </span>{" "}
              <span className="text-smoke">/ {proposedPlan.available_minutes_snapshot} min available</span>
            </div>
          </div>

          {proposedPlan.revision_of_plan_id !== null && (
            <div className="rounded-input border border-olive/25 bg-olive-soft/50 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm font-medium text-ink">
                  Revision {proposedPlan.revision_number} · revises Plan #{proposedPlan.revision_of_plan_id}
                </p>
                <Tag>Plan #{proposedPlan.revision_of_plan_id} stays active until approval</Tag>
              </div>
              <p className="mt-1 text-xs text-smoke">Recorded changes since the previous plan</p>
              {proposedPlan.change_summary.length > 0 ? (
                <ul className="mt-2 list-disc space-y-1 pl-4 text-xs leading-relaxed text-graphite">
                  {proposedPlan.change_summary.map((change, i) => <li key={i}>{change}</li>)}
                </ul>
              ) : (
                <p className="mt-2 text-xs text-graphite">No founder-recorded progress changes were detected.</p>
              )}
            </div>
          )}

          {proposedPlan.summary && (
            <p className="text-sm leading-relaxed text-graphite">{proposedPlan.summary}</p>
          )}

          <div className="space-y-3">
            {draftItems.map((item, idx) => (
              <div
                key={item.task_id}
                className="space-y-3 rounded-input border border-stone bg-eggshell p-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <span className="flex h-6 w-6 items-center justify-center rounded-full border border-stone bg-taupe font-mono text-[11px] text-graphite">
                      {idx + 1}
                    </span>
                    <span className="text-sm font-medium text-ink">{item.task_title}</span>
                    {item.task_status === "completed" && <Tag>completed · preserved</Tag>}
                    {item.task_is_delayed && <Tag>delayed</Tag>}
                    {item.is_deferred && <Tag>deferred</Tag>}
                  </div>
                  <div className="flex items-center gap-1">
                    <Button
                      variant="tertiary"
                      onClick={() => moveItem(idx, -1)}
                      disabled={idx === 0 || (proposedPlan.revision_of_plan_id !== null && item.task_status === "completed")}
                      className="!h-8 !w-8 !rounded-full !p-0"
                      aria-label="Move up"
                    >
                      <ArrowUp className="h-3.5 w-3.5" />
                    </Button>
                    <Button
                      variant="tertiary"
                      onClick={() => moveItem(idx, 1)}
                      disabled={idx === draftItems.length - 1 || item.task_status === "completed" || draftItems[idx + 1]?.task_status === "completed"}
                      className="!h-8 !w-8 !rounded-full !p-0"
                      aria-label="Move down"
                    >
                      <ArrowDown className="h-3.5 w-3.5" />
                    </Button>
                    <Button
                      variant="tertiary"
                      onClick={() => removeItem(idx)}
                      disabled={draftItems.length <= 1 || (proposedPlan.revision_of_plan_id !== null && item.task_status === "completed")}
                      className="!h-8 !w-8 !rounded-full !p-0"
                      aria-label="Remove from plan"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>

                <div className="grid grid-cols-1 items-end gap-3 sm:grid-cols-4">
                  <div>
                    <label className="ns-label" htmlFor={`mins-${item.task_id}`}>
                      Allocated minutes
                    </label>
                    <input
                      id={`mins-${item.task_id}`}
                      type="number"
                      min={0}
                      max={960}
                      value={item.allocated_minutes}
                      disabled={proposedPlan.revision_of_plan_id !== null && item.task_status === "completed"}
                      onChange={(e) => {
                        const val = Number(e.target.value);
                        setDraftItems((prev) =>
                          prev.map((it, i) =>
                            i === idx ? { ...it, allocated_minutes: val } : it
                          )
                        );
                      }}
                      className="ns-input"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="ns-label" htmlFor={`exp-${item.task_id}`}>
                      Explanation / note
                    </label>
                    <input
                      id={`exp-${item.task_id}`}
                      value={item.explanation}
                      disabled={proposedPlan.revision_of_plan_id !== null && item.task_status === "completed"}
                      onChange={(e) => {
                        const val = e.target.value;
                        setDraftItems((prev) =>
                          prev.map((it, i) => (i === idx ? { ...it, explanation: val } : it))
                        );
                      }}
                      className="ns-input"
                    />
                  </div>
                  <label className="flex items-center gap-2 pb-2 text-xs font-medium text-graphite">
                    <input
                      type="checkbox"
                      checked={item.is_deferred}
                      disabled={proposedPlan.revision_of_plan_id !== null && item.task_status === "completed"}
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
                      className="h-3.5 w-3.5 accent-ink"
                    />
                    Defer for later
                  </label>
                </div>
              </div>
            ))}
          </div>

          {(proposedPlan.assumptions.length > 0 ||
            proposedPlan.clarifications.length > 0 ||
            proposedPlan.blockers.length > 0) && (
            <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
              {proposedPlan.assumptions.length > 0 && (
                <div className="rounded-input border border-stone bg-taupe p-3">
                  <p className="font-mono text-[10px] uppercase tracking-widest text-ash">
                    AI assumptions (not recorded progress)
                  </p>
                  <ul className="mt-2 list-disc space-y-1 pl-4 text-xs leading-relaxed text-graphite">
                    {proposedPlan.assumptions.map((a, i) => (
                      <li key={i}>{a}</li>
                    ))}
                  </ul>
                </div>
              )}
              {proposedPlan.clarifications.length > 0 && (
                <div className="rounded-input border border-stone bg-taupe p-3">
                  <p className="font-mono text-[10px] uppercase tracking-widest text-ash">
                    Needs your input
                  </p>
                  <ul className="mt-2 list-disc space-y-1 pl-4 text-xs leading-relaxed text-graphite">
                    {proposedPlan.clarifications.map((c, i) => (
                      <li key={i}>{c}</li>
                    ))}
                  </ul>
                </div>
              )}
              {proposedPlan.blockers.length > 0 && (
                <div className="rounded-input border border-stone bg-eggshell p-3">
                  <p className="font-mono text-[10px] uppercase tracking-widest text-ash">
                    Blockers
                  </p>
                  <ul className="mt-2 list-disc space-y-1 pl-4 text-xs leading-relaxed text-graphite">
                    {proposedPlan.blockers.map((b, i) => (
                      <li key={i}>{b}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}

          <div className="flex flex-col gap-4 border-t border-stone pt-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-wrap items-center gap-2">
              <Button variant="secondary" onClick={handleSaveEdits} loading={busyAction === "save"} disabled={busy && busyAction !== "save"}>
                <Save className="h-3.5 w-3.5" /> Save draft edits
              </Button>
              <Button onClick={handleApprove} loading={busyAction === "approve"} disabled={busy && busyAction !== "approve"}>
                <Check className="h-4 w-4" /> Approve Plan
              </Button>
            </div>
            <div className="flex items-center gap-2">
              <input
                value={rejectReason}
                onChange={(e) => setRejectReason(e.target.value)}
                placeholder="Optional rejection reason..."
                aria-label="Rejection reason"
                className="ns-input !w-56"
              />
              <Button variant="tertiary" onClick={handleReject} loading={busyAction === "reject"} disabled={busy && busyAction !== "reject"}>
                <X className="h-3.5 w-3.5" /> Reject
              </Button>
            </div>
          </div>
        </Card>
      ) : (
        <Card className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
          <p className="text-sm text-smoke">No proposed plan is currently awaiting review.</p>
          <Button onClick={() => onNavigate("assistants")}>Go to AI Assistants</Button>
        </Card>
      )}

      {/* Plan History */}
      {plans.length > 0 && (
        <Card>
          <h3 className="text-base font-medium text-ink">Plan history</h3>
          <ul className="mt-4 divide-y divide-stone/70">
            {plans.map((p) => (
              <li key={p.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
                <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                  <span className="text-sm font-medium text-ink">Plan #{p.id}</span>
                  <Meta>Revision {p.revision_number}{p.revision_of_plan_id ? ` · from #${p.revision_of_plan_id}` : ""}</Meta>
                  <Meta>{p.total_estimated_minutes} min scheduled</Meta>
                  <Meta>{(p.reviewed_at ?? p.created_at).slice(0, 10)}</Meta>
                  {p.rejection_reason && <Meta>Reason: {p.rejection_reason}</Meta>}
                </div>
                <PlanStatusBadge status={p.status} />
              </li>
            ))}
          </ul>
        </Card>
      )}
    </div>
  );
}
