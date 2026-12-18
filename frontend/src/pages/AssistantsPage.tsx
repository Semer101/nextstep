import { useState, type FormEvent } from "react";
import { ArrowRight, BookOpen, FileText, Sparkles } from "lucide-react";
import type { Founder, KnowledgeDoc, NavPage, Plan, Task, WorkflowExecution } from "../types";
import { Alert, Button, Card, EmptyState, Field, PageHeader, Tag } from "../components/ui";

import { MarketResearch } from "../components/MarketResearch";

interface AssistantsPageProps {
  executions?: WorkflowExecution[];
  onRefresh?: () => Promise<void>;
  founder: Founder | null;
  tasks: Task[];
  knowledgeDocs: KnowledgeDoc[];
  latestProposedPlan: Plan | null;
  latestApprovedPlan: Plan | null;
  onGeneratePlan: (payload: {
    context_note?: string;
    available_minutes_override?: number;
  }) => Promise<void>;
  onReplanPlan: (payload: { context_note?: string; available_minutes_override?: number }) => Promise<Plan>;
  onRunResearch: (payload: {
    topic: string;
    supplied_material: string;
    source_url?: string;
    retrieved_at?: string;
    knowledge_doc_ids?: number[];
  }) => Promise<WorkflowExecution>;
  onRunWriting: (payload: {
    document_type:
      | "launch_checklist"
      | "outreach_email"
      | "social_post_plan"
      | "business_brief"
      | "customer_interview_script";
    topic: string;
    instructions: string;
    knowledge_doc_ids?: number[];
  }) => Promise<WorkflowExecution>;
  onNavigate: (page: NavPage) => void;
}

type AssistantTab = "planning" | "research" | "writing";

const TABS: Array<{ id: AssistantTab; label: string; icon: typeof Sparkles; blurb: string }> = [
  {
    id: "planning",
    label: "1. Planning Assistant",
    icon: Sparkles,
    blurb: "Turn goals and tasks into a realistic daily plan.",
  },
  {
    id: "research",
    label: "2. Research Assistant",
    icon: BookOpen,
    blurb: "Analyze supplied material or search the market.",
  },
  {
    id: "writing",
    label: "3. Writing Assistant",
    icon: FileText,
    blurb: "Draft launch checklists, emails, and content plans.",
  },
];

export function AssistantsPage({
  founder,
  tasks,
  knowledgeDocs,
  latestProposedPlan,
  latestApprovedPlan,
  onGeneratePlan,
  onReplanPlan,
  executions = [],
  onRefresh,
  onRunResearch,
  onRunWriting,
  onNavigate,
}: AssistantsPageProps) {
  const [tab, setTab] = useState<AssistantTab>("planning");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const [contextNote, setContextNote] = useState("");
  const [minutesOverride, setMinutesOverride] = useState(
    founder ? String(founder.available_minutes_per_day) : "120"
  );

  const [live, setLive] = useState(false);
  const [researchTopic, setResearchTopic] = useState("");
  const [suppliedMaterial, setSuppliedMaterial] = useState("");
  const [sourceUrl, setSourceUrl] = useState("");
  const [retrievedAt, setRetrievedAt] = useState("");
  const [selectedDocIds, setSelectedDocIds] = useState<number[]>([]);

  const [docType, setDocType] = useState<
    | "launch_checklist"
    | "outreach_email"
    | "social_post_plan"
    | "business_brief"
    | "customer_interview_script"
  >("launch_checklist");
  const [writingTopic, setWritingTopic] = useState("");
  const [writingInstructions, setWritingInstructions] = useState("");

  if (!founder) {
    return (
      <EmptyState
        title="No workspace selected"
        description="Create or select a founder profile first."
      />
    );
  }

  const activeTasks = tasks.filter((t) => t.status !== "completed");

  function toggleDoc(id: number) {
    setSelectedDocIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  }

  function switchTab(next: AssistantTab) {
    setTab(next);
    setError(null);
    setSuccessMsg(null);
  }

  async function handlePlanningSubmit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setSuccessMsg(null);
    try {
      const mins = Number(minutesOverride);
      await onGeneratePlan({
        context_note: contextNote.trim() || undefined,
        available_minutes_override: Number.isFinite(mins) && mins >= 15 ? mins : undefined,
      });
      setSuccessMsg("Proposed daily plan generated! Review and approve it in Workflows.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Planning failed.");
    } finally {
      setBusy(false);
    }
  }

  async function handleResearchSubmit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setSuccessMsg(null);
    try {
      const ex = await onRunResearch({
        topic: researchTopic,
        supplied_material: suppliedMaterial,
        source_url: sourceUrl.trim() || undefined,
        retrieved_at: retrievedAt.trim() || undefined,
        knowledge_doc_ids: selectedDocIds,
      });
      setSuccessMsg(
        `Research proposal #${ex.id} created in PROPOSED status. Inspect assumptions and approve in Workflows & Approvals.`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Research assistant failed.");
    } finally {
      setBusy(false);
    }
  }

  async function handleReplan() {
    setBusy(true);
    setError(null);
    setSuccessMsg(null);
    try {
      const mins = Number(minutesOverride);
      const revision = await onReplanPlan({
        context_note: contextNote.trim() || undefined,
        available_minutes_override: Number.isFinite(mins) && mins >= 15 ? mins : undefined,
      });
      setSuccessMsg(`Revision ${revision.revision_number} proposed. Review its recorded changes and approve it in Workflows.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Adaptive planning failed.");
    } finally {
      setBusy(false);
    }
  }

  async function handleWritingSubmit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setSuccessMsg(null);
    try {
      const ex = await onRunWriting({
        document_type: docType,
        topic: writingTopic,
        instructions: writingInstructions,
        knowledge_doc_ids: selectedDocIds,
      });
      setSuccessMsg(
        `Draft proposal #${ex.id} created in PROPOSED status. Review and approve in Workflows & Approvals.`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Writing assistant failed.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-8">
      <PageHeader
        title="AI Assistants"
        description="Your configured AI provider processes requests. Review proposals before applying them. Live research also sends the five search fields to the configured web search provider."
      />

      {/* Assistant selector */}
      <div
        role="tablist"
        aria-label="Assistants"
        className="grid grid-cols-1 gap-2 sm:grid-cols-3"
      >
        {TABS.map((t) => {
          const Icon = t.icon;
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => switchTab(t.id)}
              className={`rounded-card border px-4 py-3 text-left transition-colors ${
                active
                  ? "border-olive bg-olive text-eggshell"
                  : "border-stone bg-eggshell text-ink hover:border-ash"
              }`}
            >
              <span className="flex items-center gap-2 text-sm font-medium">
                <Icon className="h-4 w-4" strokeWidth={1.75} /> {t.label}
              </span>
              <span
                className={`mt-1 block text-xs leading-relaxed ${
                  active ? "text-eggshell/70" : "text-smoke"
                }`}
              >
                {t.blurb}
              </span>
            </button>
          );
        })}
      </div>

      {error && <Alert tone="error"><span className="font-medium">Assistant error — </span>{error}</Alert>}
      {successMsg && (
        <Alert tone="success">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <span>{successMsg}</span>
            <Button
              variant="secondary"
              onClick={() => onNavigate("workflows")}
              className="shrink-0 !px-3 !py-1.5 text-xs"
            >
              Go to Workflows <ArrowRight className="h-3.5 w-3.5" />
            </Button>
          </div>
        </Alert>
      )}

      {/* Planning */}
      {tab === "planning" && (
        <Card>
          <form onSubmit={handlePlanningSubmit} className="space-y-5">
            <div>
              <h3 className="text-base font-medium text-ink">Planning Assistant</h3>
              <p className="mt-1 text-xs leading-relaxed text-smoke">
                Analyzes your {activeTasks.length} active tasks, deadlines, dependencies, and{" "}
                {founder.available_minutes_per_day} available minutes.
              </p>
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <Field label="Available minutes today">
                <input
                  type="number"
                  min={15}
                  max={960}
                  value={minutesOverride}
                  onChange={(e) => setMinutesOverride(e.target.value)}
                  className="ns-input"
                />
              </Field>
              <Field label="Optional context / constraint" className="sm:col-span-2">
                <input
                  value={contextNote}
                  onChange={(e) => setContextNote(e.target.value)}
                  placeholder="e.g. Supplier call is at 3pm; focus on budget prep first."
                  className="ns-input"
                />
              </Field>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-stone pt-4">
              {latestProposedPlan ? (
                <Tag>Proposed Plan #{latestProposedPlan.id} awaiting review</Tag>
              ) : (
                <span />
              )}
              <Button type="submit" loading={busy} disabled={activeTasks.length === 0}>
                {busy ? "Analyzing…" : "Generate Proposed Plan"}
              </Button>
            </div>
          </form>
          {latestApprovedPlan && (
            <div className="mt-5 flex flex-col gap-3 border-t border-stone pt-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="max-w-xl">
                <p className="text-sm font-medium text-ink">Adapt the approved plan to current progress</p>
                <p className="mt-1 text-xs leading-relaxed text-smoke">
                  Uses founder-recorded task status, delay flags, deadlines, dependency notes, goals, and available time. It creates a reviewable revision and keeps the approved plan active until you approve it.
                </p>
              </div>
              <Button variant="secondary" onClick={handleReplan} loading={busy} disabled={busy || !!latestProposedPlan}>
                {latestProposedPlan ? "Review pending proposal first" : busy ? "Replanning…" : "Replan from progress"}
              </Button>
            </div>
          )}
        </Card>
      )}

      {/* Research */}
      {tab === "research" && (
        <div className="mb-4 flex flex-wrap gap-2">
          <Button variant={live ? "secondary" : "primary"} onClick={() => setLive(false)}>Supplied material</Button>
          <Button variant={live ? "primary" : "secondary"} onClick={() => {
            setLive(true); setError(null); setSuccessMsg(null);
          }}>Live market research</Button>
        </div>
      )}
      {tab === "research" && live && (
        <MarketResearch founderId={founder.id} executions={executions} refresh={onRefresh}
          openWorkflows={() => onNavigate("workflows")} />
      )}
      {tab === "research" && !live && (
        <Card>
          <form onSubmit={handleResearchSubmit} className="space-y-5">
            <div>
              <h3 className="text-base font-medium text-ink">Research Assistant</h3>
              <p className="mt-1 text-xs leading-relaxed text-smoke">
                Organizes founder-supplied notes and source links into facts, interpretations, and
                unverified assumptions. It does not open URLs or search the web: paste source
                excerpts and add a URL/date so reviewers can verify the material. Check citations
                yourself; this mode never fabricates them.
              </p>
            </div>
            <Field label="Research topic">
              <input
                required
                value={researchTopic}
                onChange={(e) => setResearchTopic(e.target.value)}
                placeholder="e.g. Organic cotton supplier quotes & buyer expectations"
                className="ns-input"
              />
            </Field>
            <Field label="Supplied research material / notes">
              <textarea
                required
                rows={4}
                value={suppliedMaterial}
                onChange={(e) => setSuppliedMaterial(e.target.value)}
                placeholder="Paste interview notes, supplier emails, or observations..."
                className="ns-input"
              />
            </Field>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Field label="Source URL (reference only)">
                <input
                  value={sourceUrl}
                  onChange={(e) => setSourceUrl(e.target.value)}
                  placeholder="https://..."
                  className="ns-input"
                />
              </Field>
              <Field label="Retrieval date (optional)">
                <input
                  type="date"
                  value={retrievedAt}
                  onChange={(e) => setRetrievedAt(e.target.value)}
                  className="ns-input"
                />
              </Field>
            </div>

            {knowledgeDocs.length > 0 && (
              <div>
                <p className="ns-label mb-2">Include knowledge base documents (optional)</p>
                <div className="flex flex-wrap gap-2">
                  {knowledgeDocs.map((doc) => {
                    const selected = selectedDocIds.includes(doc.id);
                    return (
                      <button
                        key={doc.id}
                        type="button"
                        onClick={() => toggleDoc(doc.id)}
                        aria-pressed={selected}
                        className={`rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
                          selected
                            ? "border-olive bg-olive text-eggshell"
                            : "border-stone bg-eggshell text-graphite hover:border-ash"
                        }`}
                      >
                        {doc.title}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            <Button type="submit" loading={busy}>
              {busy ? "Synthesizing…" : "Propose Research Synthesis"}
            </Button>
          </form>
        </Card>
      )}

      {/* Writing */}
      {tab === "writing" && (
        <Card>
          <form onSubmit={handleWritingSubmit} className="space-y-5">
            <div>
              <h3 className="text-base font-medium text-ink">Writing Assistant</h3>
              <p className="mt-1 text-xs leading-relaxed text-smoke">
                Creates a structured first draft for your review. Uses placeholders instead of
                inventing prices or market claims. Drafts require review before use.
              </p>
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Field label="Document type">
                <select
                  value={docType}
                  onChange={(e) => setDocType(e.target.value as typeof docType)}
                  className="ns-input"
                >
                  <option value="launch_checklist">Launch checklist</option>
                  <option value="outreach_email">Supplier outreach email</option>
                  <option value="social_post_plan">Social media content plan</option>
                  <option value="business_brief">Business brief</option>
                  <option value="customer_interview_script">Customer interview script</option>
                </select>
              </Field>
              <Field label="Topic">
                <input
                  required
                  value={writingTopic}
                  onChange={(e) => setWritingTopic(e.target.value)}
                  placeholder="e.g. First capsule drop launch checklist"
                  className="ns-input"
                />
              </Field>
            </div>
            <Field label="Instructions & tone">
              <textarea
                rows={3}
                value={writingInstructions}
                onChange={(e) => setWritingInstructions(e.target.value)}
                placeholder="e.g. Keep it concise, practical, and tailored to a 3-SKU clothing launch."
                className="ns-input"
              />
            </Field>
            <Button type="submit" loading={busy}>
              {busy ? "Drafting…" : "Propose First Draft"}
            </Button>
          </form>
        </Card>
      )}
    </div>
  );
}
