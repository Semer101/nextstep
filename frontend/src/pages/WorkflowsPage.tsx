import { useState } from "react";
import { Check, Edit3, Play, ShieldCheck, X } from "lucide-react";
import type {
  Founder,
  NavPage,
  Plan,
  PlanItem,
  WorkflowDefinition,
  WorkflowExecution,
} from "../types";
import { PlanReviewPage } from "./PlanReviewPage";

interface WorkflowsPageProps {
  founder: Founder | null;
  definitions: WorkflowDefinition[];
  executions: WorkflowExecution[];
  plans: Plan[];
  onSavePlanEdits: (
    planId: number,
    items: Array<
      Pick<PlanItem, "task_id" | "suggested_order" | "allocated_minutes" | "explanation" | "is_deferred">
    >
  ) => Promise<void>;
  onApprovePlan: (planId: number) => Promise<void>;
  onRejectPlan: (planId: number, reason?: string) => Promise<void>;
  onEditExecution: (
    executionId: number,
    payload: { proposed_action?: string; expected_consequences?: string }
  ) => Promise<void>;
  onApproveExecution: (executionId: number, notes?: string) => Promise<void>;
  onRejectExecution: (executionId: number, notes?: string) => Promise<void>;
  onExecuteWorkflow: (executionId: number) => Promise<void>;
  onNavigate: (page: NavPage) => void;
}

export function WorkflowsPage({
  founder,
  definitions,
  executions,
  plans,
  onSavePlanEdits,
  onApprovePlan,
  onRejectPlan,
  onEditExecution,
  onApproveExecution,
  onRejectExecution,
  onExecuteWorkflow,
  onNavigate,
}: WorkflowsPageProps) {
  const [editingExecId, setEditingExecId] = useState<number | null>(null);
  const [editActionText, setEditActionText] = useState("");
  const [decisionNotes, setDecisionNotes] = useState<Record<number, string>>({});
  const [busyId, setBusyId] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  if (!founder) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-6 text-sm text-slate-600">
        Create or select a founder profile first.
      </div>
    );
  }

  async function runAction(id: number, fn: () => Promise<void>) {
    setBusyId(id);
    setError(null);
    try {
      await fn();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Workflow action failed.");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-8">
      <div>
        <h2 className="text-2xl font-bold text-slate-900">Workflows & Human Approvals</h2>
        <p className="text-sm text-slate-600 mt-1">
          Lifecycle: <span className="font-mono text-xs">PENDING → PROPOSED → APPROVED/REJECTED → EXECUTED</span>.
          Editing any proposal increments its version and requires re-approval.
        </p>
      </div>

      {error && (
        <div className="rounded-lg border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">
          {error}
        </div>
      )}

      {/* Daily Plan Review Section (reuses PlanReviewPage) */}
      <PlanReviewPage
        founder={founder}
        plans={plans}
        onSaveEdits={onSavePlanEdits}
        onApprove={onApprovePlan}
        onReject={onRejectPlan}
        onNavigate={onNavigate}
      />

      {/* Assistant Workflow Executions */}
      <section className="space-y-4">
        <h3 className="text-lg font-semibold text-slate-900">
          Assistant Workflow Executions ({executions.length})
        </h3>
        {executions.length === 0 ? (
          <div className="rounded-xl border border-slate-200 bg-white p-6 text-sm text-slate-500">
            No Research or Writing Assistant executions yet. Run an assistant to inspect and
            approve its proposal here.
          </div>
        ) : (
          <div className="space-y-4">
            {executions.map((ex) => (
              <div
                key={ex.id}
                className="rounded-xl border border-slate-200 bg-white p-5 space-y-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-slate-900">
                        #{ex.id} — {ex.workflow_name}
                      </span>
                      <span className="rounded bg-slate-100 px-2 py-0.5 text-[11px] font-mono text-slate-700">
                        v{ex.proposal_version}
                      </span>
                    </div>
                    <p className="text-sm text-slate-700 mt-1">{ex.proposed_action}</p>
                  </div>
                  <span
                    className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold ${
                      ex.status === "EXECUTED"
                        ? "bg-emerald-50 text-emerald-800 border-emerald-200"
                        : ex.status === "APPROVED"
                        ? "bg-blue-50 text-blue-800 border-blue-200"
                        : ex.status === "REJECTED" || ex.status === "FAILED"
                        ? "bg-rose-50 text-rose-800 border-rose-200"
                        : "bg-amber-50 text-amber-800 border-amber-200"
                    }`}
                  >
                    {ex.status}
                  </span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                  <div className="rounded-lg bg-slate-50 border border-slate-200 p-3">
                    <p className="font-semibold text-slate-700">Expected Consequences</p>
                    <p className="mt-1 text-slate-600">{ex.expected_consequences}</p>
                  </div>
                  <div className="rounded-lg bg-amber-50/70 border border-amber-200 p-3">
                    <p className="font-semibold text-amber-900">Assumptions</p>
                    {ex.assumptions.length > 0 ? (
                      <ul className="mt-1 list-disc pl-4 text-amber-900 space-y-0.5">
                        {ex.assumptions.map((a, idx) => (
                          <li key={idx}>{a}</li>
                        ))}
                      </ul>
                    ) : (
                      <p className="mt-1 text-amber-800">None listed.</p>
                    )}
                  </div>
                </div>

                <details className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs">
                  <summary className="cursor-pointer font-semibold text-slate-700">
                    Inspect Structured AI Output & Inputs
                  </summary>
                  <pre className="mt-2 overflow-x-auto whitespace-pre-wrap text-[11px] text-slate-700">
                    {JSON.stringify(ex.ai_output, null, 2)}
                  </pre>
                </details>

                {ex.execution_result && (
                  <p className="text-xs font-medium text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-lg px-3 py-2">
                    Result: {ex.execution_result}
                  </p>
                )}

                {editingExecId === ex.id && (
                  <div className="flex flex-col sm:flex-row gap-2 pt-2">
                    <input
                      value={editActionText}
                      onChange={(e) => setEditActionText(e.target.value)}
                      className="flex-1 rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        runAction(ex.id, async () => {
                          await onEditExecution(ex.id, { proposed_action: editActionText });
                          setEditingExecId(null);
                        })
                      }
                      className="rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white"
                    >
                      Save Edit (v{ex.proposal_version + 1})
                    </button>
                  </div>
                )}

                {ex.status !== "EXECUTED" && ex.status !== "REJECTED" && (
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100">
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingExecId(editingExecId === ex.id ? null : ex.id);
                          setEditActionText(ex.proposed_action);
                        }}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                      >
                        <Edit3 className="h-3.5 w-3.5" /> Edit Proposal
                      </button>
                      {ex.status === "PROPOSED" && (
                        <>
                          <button
                            type="button"
                            disabled={busyId === ex.id}
                            onClick={() =>
                              runAction(ex.id, () =>
                                onApproveExecution(ex.id, decisionNotes[ex.id])
                              )
                            }
                            className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
                          >
                            <Check className="h-3.5 w-3.5" /> Approve v{ex.proposal_version}
                          </button>
                          <button
                            type="button"
                            disabled={busyId === ex.id}
                            onClick={() =>
                              runAction(ex.id, () =>
                                onRejectExecution(ex.id, decisionNotes[ex.id])
                              )
                            }
                            className="inline-flex items-center gap-1 rounded-lg border border-rose-300 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100 disabled:opacity-50"
                          >
                            <X className="h-3.5 w-3.5" /> Reject
                          </button>
                        </>
                      )}
                      {ex.status === "APPROVED" && (
                        <button
                          type="button"
                          disabled={busyId === ex.id}
                          onClick={() => runAction(ex.id, () => onExecuteWorkflow(ex.id))}
                          className="inline-flex items-center gap-1 rounded-lg bg-brand-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-brand-700 disabled:opacity-50"
                        >
                          <Play className="h-3.5 w-3.5" /> Execute Approved Action
                        </button>
                      )}
                    </div>
                    {ex.status === "PROPOSED" && (
                      <input
                        value={decisionNotes[ex.id] ?? ""}
                        onChange={(e) =>
                          setDecisionNotes((prev) => ({ ...prev, [ex.id]: e.target.value }))
                        }
                        placeholder="Optional decision note..."
                        className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
                      />
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Available Workflow Definitions */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 space-y-3">
        <h3 className="flex items-center gap-1.5 text-sm font-semibold text-slate-900">
          <ShieldCheck className="h-4 w-4 text-brand-600" /> Registered Workflow Definitions
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {definitions.map((d) => (
            <div key={d.id} className="rounded-lg border border-slate-200 p-3 text-xs space-y-1">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-slate-900">{d.name}</span>
                <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] text-slate-600">
                  {d.key}
                </span>
              </div>
              <p className="text-slate-600">{d.description}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
