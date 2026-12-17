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
import { WorkflowStatusBadge } from "../components/StatusBadge";
import { Button, Card, EmptyState, Meta, PageHeader, Tag } from "../components/ui";

function safeSourceHref(value: unknown): string | null {
  if (typeof value !== "string") return null;
  try {
    const url = new URL(value);
    return url.protocol === "https:" || url.protocol === "http:" ? url.href : null;
  } catch {
    return null;
  }
}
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
      <EmptyState
        title="No workspace selected"
        description="Create or select a founder profile first."
      />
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
    <div className="space-y-12">
      <PageHeader
        title="Workflows & approvals"
        description="Lifecycle: PENDING → PROPOSED → APPROVED/REJECTED → EXECUTED. Edits require re-approval. Market reports and follow-ups are read-only. Nothing executes without your explicit decision."
      />

      {error && (
        <div className="rounded-card border border-stone bg-eggshell px-4 py-3 text-sm text-graphite">
          {error}
        </div>
      )}

      {/* Daily plan review */}
      <PlanReviewPage
        founder={founder}
        plans={plans}
        onSaveEdits={onSavePlanEdits}
        onApprove={onApprovePlan}
        onReject={onRejectPlan}
        onNavigate={onNavigate}
      />

      {/* Assistant workflow executions */}
      <section className="space-y-4">
        <div className="flex items-baseline justify-between">
          <h3 className="text-base font-medium text-ink">
            Assistant workflow executions
          </h3>
          <Meta>{executions.length} total</Meta>
        </div>
        {executions.length === 0 ? (
          <EmptyState
            title="No assistant executions yet"
            description="Run an assistant from AI Assistants to create a proposal you can inspect and approve here."
          />
        ) : (
          <div className="space-y-4">
            {executions.map((ex) => (
              <Card key={ex.id} className="space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-medium text-ink">
                        #{ex.id} — {ex.workflow_name}
                      </span>
                      <span className="rounded-full border border-stone bg-taupe px-2 py-0.5 font-mono text-[10px] text-graphite">
                        v{ex.proposal_version}
                      </span>
                      <WorkflowStatusBadge status={ex.status} />
                    </div>
                    <p className="mt-1.5 text-sm leading-relaxed text-graphite">
                      {ex.proposed_action}
                    </p>
                    <Meta className="mt-1">
                      {ex.assistant_role} assistant · {ex.created_at.slice(0, 10)}
                    </Meta>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                  <div className="rounded-input border border-stone bg-taupe p-3">
                    <p className="font-mono text-[10px] uppercase tracking-widest text-ash">
                      Expected consequences
                    </p>
                    <p className="mt-1.5 text-xs leading-relaxed text-graphite">
                      {ex.expected_consequences}
                    </p>
                  </div>
                  <div className="rounded-input border border-stone bg-eggshell p-3">
                    <p className="font-mono text-[10px] uppercase tracking-widest text-ash">
                      Assumptions
                    </p>
                    {ex.assumptions.length > 0 ? (
                      <ul className="mt-1.5 list-disc space-y-0.5 pl-4 text-xs leading-relaxed text-graphite">
                        {ex.assumptions.map((a, idx) => (
                          <li key={idx}>{a}</li>
                        ))}
                      </ul>
                    ) : (
                      <p className="mt-1.5 text-xs text-smoke">None listed.</p>
                    )}
                  </div>
                </div>

                {ex.assistant_role === "research" && Array.isArray(ex.ai_output.external_source_facts) && (
                  <div className="rounded-input border border-stone bg-eggshell p-3">
                    <p className="font-mono text-[10px] uppercase tracking-widest text-ash">
                      Source references
                    </p>
                    {ex.ai_output.external_source_facts.length > 0 ? (
                      <ul className="mt-2 space-y-2 text-xs leading-relaxed text-graphite">
                        {ex.ai_output.external_source_facts.map((entry, index) => {
                          if (!entry || typeof entry !== "object") return null;
                          const fact = entry as Record<string, unknown>;
                          const href = safeSourceHref(fact.source_url);
                          return (
                            <li key={index}>
                              <span>{String(fact.fact ?? "Source detail")}</span>
                              {href && (
                                <a href={href} target="_blank" rel="noreferrer" className="ml-2 underline underline-offset-2">
                                  Open source
                                </a>
                              )}
                              {typeof fact.retrieved_at === "string" && (
                                <span className="ml-2 text-smoke">Retrieved {fact.retrieved_at.slice(0, 10)}</span>
                              )}
                            </li>
                          );
                        })}
                      </ul>
                    ) : (
                      <p className="mt-1.5 text-xs text-smoke">
                        No external source facts were supplied. The assistant does not browse URLs.
                      </p>
                    )}
                  </div>
                )}

                <details className="rounded-input border border-stone bg-eggshell p-3 text-xs">
                  <summary className="cursor-pointer font-medium text-graphite">
                    Inspect structured AI output & inputs
                  </summary>
                  <pre className="mt-2 overflow-x-auto whitespace-pre-wrap font-mono text-[11px] leading-relaxed text-smoke">
                    {JSON.stringify(ex.ai_output, null, 2)}
                  </pre>
                </details>

                {ex.execution_result && (
                  <p className="rounded-input border border-stone bg-taupe px-3 py-2 text-xs font-medium text-graphite">
                    Result: {ex.execution_result}
                  </p>
                )}

                {editingExecId === ex.id && (
                  <div className="flex flex-col gap-2 pt-1 sm:flex-row">
                    <input
                      value={editActionText}
                      onChange={(e) => setEditActionText(e.target.value)}
                      aria-label="Edit proposed action"
                      className="ns-input flex-1 !text-xs"
                    />
                    <Button
                      variant="secondary"
                      onClick={() =>
                        runAction(ex.id, async () => {
                          await onEditExecution(ex.id, { proposed_action: editActionText });
                          setEditingExecId(null);
                        })
                      }
                      className="shrink-0 !px-3 !py-1.5 text-xs"
                    >
                      Save edit (v{ex.proposal_version + 1})
                    </Button>
                  </div>
                )}

                {ex.status !== "EXECUTED" && ex.status !== "REJECTED" && (
                  <div className="flex flex-wrap items-center justify-between gap-3 border-t border-stone pt-4">
                    <div className="flex flex-wrap items-center gap-2">
                      {!["market_report", "market_action"].includes(ex.workflow_key) && <Button
                        variant="secondary"
                        onClick={() => {
                          setEditingExecId(editingExecId === ex.id ? null : ex.id);
                          setEditActionText(ex.proposed_action);
                        }}
                        className="!px-3 !py-1.5 text-xs"
                      >
                        <Edit3 className="h-3.5 w-3.5" /> Edit proposal
                      </Button>}
                      {ex.status === "PROPOSED" && (
                        <>
                          <Button
                            onClick={() =>
                              runAction(ex.id, () =>
                                onApproveExecution(ex.id, decisionNotes[ex.id])
                              )
                            }
                            loading={busyId === ex.id}
                            className="!px-3 !py-1.5 text-xs"
                          >
                            <Check className="h-3.5 w-3.5" /> Approve v{ex.proposal_version}
                          </Button>
                          <Button
                            variant="tertiary"
                            onClick={() =>
                              runAction(ex.id, () =>
                                onRejectExecution(ex.id, decisionNotes[ex.id])
                              )
                            }
                            loading={busyId === ex.id}
                            className="!px-3 !py-1.5 text-xs"
                          >
                            <X className="h-3.5 w-3.5" /> Reject
                          </Button>
                        </>
                      )}
                      {ex.status === "APPROVED" && (
                        <Button
                          onClick={() => runAction(ex.id, () => onExecuteWorkflow(ex.id))}
                          loading={busyId === ex.id}
                          className="!px-3.5 !py-1.5 text-xs"
                        >
                          <Play className="h-3.5 w-3.5" /> Execute approved action
                        </Button>
                      )}
                    </div>
                    {ex.status === "PROPOSED" && (
                      <input
                        value={decisionNotes[ex.id] ?? ""}
                        onChange={(e) =>
                          setDecisionNotes((prev) => ({ ...prev, [ex.id]: e.target.value }))
                        }
                        placeholder="Optional decision note..."
                        aria-label="Decision note"
                        className="ns-input !w-56 !text-xs"
                      />
                    )}
                  </div>
                )}
              </Card>
            ))}
          </div>
        )}
      </section>

      {/* Workflow definitions */}
      <Card>
        <div className="mb-4 flex items-center gap-2">
          <ShieldCheck className="h-4 w-4 text-graphite" strokeWidth={1.75} />
          <h3 className="text-base font-medium text-ink">Registered workflow definitions</h3>
        </div>
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {definitions.map((d) => (
            <div key={d.id} className="rounded-input border border-stone bg-eggshell p-4">
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-medium text-ink">{d.name}</span>
                <span className="rounded-full border border-stone bg-taupe px-2 py-0.5 font-mono text-[10px] text-graphite">
                  {d.key}
                </span>
              </div>
              <p className="mt-1.5 text-xs leading-relaxed text-smoke">{d.description}</p>
              <div className="mt-2 flex gap-1.5">
                {d.requires_approval && <Tag>human approval</Tag>}
                {!d.is_active && <Tag>inactive</Tag>}
              </div>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}
