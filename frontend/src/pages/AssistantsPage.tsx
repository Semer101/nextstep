import { useState, type FormEvent } from "react";
import { ArrowRight, BookOpen, FileText, Sparkles } from "lucide-react";
import type { Founder, KnowledgeDoc, NavPage, Plan, Task, WorkflowExecution } from "../types";

interface AssistantsPageProps {
  founder: Founder | null;
  tasks: Task[];
  knowledgeDocs: KnowledgeDoc[];
  latestProposedPlan: Plan | null;
  onGeneratePlan: (payload: {
    context_note?: string;
    available_minutes_override?: number;
  }) => Promise<void>;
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

export function AssistantsPage({
  founder,
  tasks,
  knowledgeDocs,
  latestProposedPlan,
  onGeneratePlan,
  onRunResearch,
  onRunWriting,
  onNavigate,
}: AssistantsPageProps) {
  const [tab, setTab] = useState<AssistantTab>("planning");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Planning state
  const [contextNote, setContextNote] = useState("");
  const [minutesOverride, setMinutesOverride] = useState(
    founder ? String(founder.available_minutes_per_day) : "120"
  );

  // Research state
  const [researchTopic, setResearchTopic] = useState("");
  const [suppliedMaterial, setSuppliedMaterial] = useState("");
  const [sourceUrl, setSourceUrl] = useState("");
  const [retrievedAt, setRetrievedAt] = useState("");
  const [selectedDocIds, setSelectedDocIds] = useState<number[]>([]);

  // Writing state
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
      <div className="rounded-xl border border-slate-200 bg-white p-6 text-sm text-slate-600">
        Create or select a founder profile first.
      </div>
    );
  }

  const activeTasks = tasks.filter((t) => t.status !== "completed");

  function toggleDoc(id: number) {
    setSelectedDocIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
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
      setSuccessMsg("Proposed daily plan generated! Review and approve it in Workflows & Approvals.");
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
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-slate-900">AI Assistants</h2>
        <p className="text-sm text-slate-600 mt-1">
          Three focused assistants sharing NextStep&apos;s local AI service. Every output enters{" "}
          <span className="font-semibold">PROPOSED</span> status for your review.
        </p>
      </div>

      {/* Assistant Selector Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-3">
        <button
          type="button"
          onClick={() => {
            setTab("planning");
            setError(null);
            setSuccessMsg(null);
          }}
          className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold transition-colors ${
            tab === "planning"
              ? "bg-brand-600 text-white"
              : "bg-white border border-slate-300 text-slate-700 hover:bg-slate-50"
          }`}
        >
          <Sparkles className="h-4 w-4" /> 1. Planning Assistant
        </button>
        <button
          type="button"
          onClick={() => {
            setTab("research");
            setError(null);
            setSuccessMsg(null);
          }}
          className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold transition-colors ${
            tab === "research"
              ? "bg-brand-600 text-white"
              : "bg-white border border-slate-300 text-slate-700 hover:bg-slate-50"
          }`}
        >
          <BookOpen className="h-4 w-4" /> 2. Research Assistant
        </button>
        <button
          type="button"
          onClick={() => {
            setTab("writing");
            setError(null);
            setSuccessMsg(null);
          }}
          className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold transition-colors ${
            tab === "writing"
              ? "bg-brand-600 text-white"
              : "bg-white border border-slate-300 text-slate-700 hover:bg-slate-50"
          }`}
        >
          <FileText className="h-4 w-4" /> 3. Writing Assistant
        </button>
      </div>

      {error && (
        <div className="rounded-lg border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">
          <p className="font-semibold">Assistant Error</p>
          <p className="mt-1 text-xs">{error}</p>
        </div>
      )}
      {successMsg && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-sm text-emerald-900">
          <span>{successMsg}</span>
          <button
            type="button"
            onClick={() => onNavigate("workflows")}
            className="inline-flex items-center gap-1 rounded-lg bg-emerald-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-800 flex-shrink-0"
          >
            Go to Workflows & Approvals <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Tab 1: Planning */}
      {tab === "planning" && (
        <form
          onSubmit={handlePlanningSubmit}
          className="rounded-xl border border-slate-200 bg-white p-6 space-y-4"
        >
          <div>
            <h3 className="text-base font-semibold text-slate-900">Planning Assistant</h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Analyzes your {activeTasks.length} active tasks, deadlines, dependencies, and{" "}
              {founder.available_minutes_per_day} available minutes.
            </p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700">
                Available Minutes Today
              </label>
              <input
                type="number"
                min={15}
                max={960}
                value={minutesOverride}
                onChange={(e) => setMinutesOverride(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-700">
                Optional Context / Constraint
              </label>
              <input
                value={contextNote}
                onChange={(e) => setContextNote(e.target.value)}
                placeholder="e.g. Supplier call is at 3pm; focus on budget prep first."
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>
          <div className="flex items-center justify-between pt-2">
            {latestProposedPlan ? (
              <span className="text-xs text-amber-700 font-medium">
                Proposed Plan #{latestProposedPlan.id} is awaiting review.
              </span>
            ) : (
              <span />
            )}
            <button
              type="submit"
              disabled={busy || activeTasks.length === 0}
              className="rounded-lg bg-brand-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-700 disabled:opacity-50"
            >
              {busy ? "Analyzing..." : "Generate Proposed Plan"}
            </button>
          </div>
        </form>
      )}

      {/* Tab 2: Research */}
      {tab === "research" && (
        <form
          onSubmit={handleResearchSubmit}
          className="rounded-xl border border-slate-200 bg-white p-6 space-y-4"
        >
          <div>
            <h3 className="text-base font-semibold text-slate-900">Research Assistant</h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Organizes founder-supplied notes and source links into facts, interpretations, and
              unverified assumptions. Never fabricates citations.
            </p>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700">Research Topic</label>
            <input
              required
              value={researchTopic}
              onChange={(e) => setResearchTopic(e.target.value)}
              placeholder="e.g. Organic cotton supplier quotes & buyer expectations"
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700">
              Supplied Research Material / Notes
            </label>
            <textarea
              required
              rows={4}
              value={suppliedMaterial}
              onChange={(e) => setSuppliedMaterial(e.target.value)}
              placeholder="Paste interview notes, supplier emails, or observations..."
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700">
                Source URL (optional)
              </label>
              <input
                value={sourceUrl}
                onChange={(e) => setSourceUrl(e.target.value)}
                placeholder="https://..."
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">
                Retrieval Date (optional)
              </label>
              <input
                type="date"
                value={retrievedAt}
                onChange={(e) => setRetrievedAt(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>

          {knowledgeDocs.length > 0 && (
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Include Knowledge Base Documents (optional)
              </label>
              <div className="flex flex-wrap gap-2">
                {knowledgeDocs.map((doc) => (
                  <button
                    key={doc.id}
                    type="button"
                    onClick={() => toggleDoc(doc.id)}
                    className={`rounded-full border px-3 py-1 text-xs font-medium ${
                      selectedDocIds.includes(doc.id)
                        ? "border-brand-600 bg-brand-50 text-brand-700"
                        : "border-slate-300 bg-white text-slate-600"
                    }`}
                  >
                    {doc.title}
                  </button>
                ))}
              </div>
            </div>
          )}

          <button
            type="submit"
            disabled={busy}
            className="rounded-lg bg-brand-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-700 disabled:opacity-50"
          >
            {busy ? "Synthesizing..." : "Propose Research Synthesis"}
          </button>
        </form>
      )}

      {/* Tab 3: Writing */}
      {tab === "writing" && (
        <form
          onSubmit={handleWritingSubmit}
          className="rounded-xl border border-slate-200 bg-white p-6 space-y-4"
        >
          <div>
            <h3 className="text-base font-semibold text-slate-900">Writing Assistant</h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Creates a structured first draft for your review. Uses placeholders instead of
              inventing prices or market claims.
            </p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700">Document Type</label>
              <select
                value={docType}
                onChange={(e) => setDocType(e.target.value as typeof docType)}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                <option value="launch_checklist">Launch Checklist</option>
                <option value="outreach_email">Supplier Outreach Email</option>
                <option value="social_post_plan">Social Media Content Plan</option>
                <option value="business_brief">Business Brief</option>
                <option value="customer_interview_script">Customer Interview Script</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">Topic</label>
              <input
                required
                value={writingTopic}
                onChange={(e) => setWritingTopic(e.target.value)}
                placeholder="e.g. First capsule drop launch checklist"
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700">
              Instructions & Tone
            </label>
            <textarea
              rows={3}
              value={writingInstructions}
              onChange={(e) => setWritingInstructions(e.target.value)}
              placeholder="e.g. Keep it concise, practical, and tailored to a 3-SKU clothing launch."
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <button
            type="submit"
            disabled={busy}
            className="rounded-lg bg-brand-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-700 disabled:opacity-50"
          >
            {busy ? "Drafting..." : "Propose First Draft"}
          </button>
        </form>
      )}
    </div>
  );
}
