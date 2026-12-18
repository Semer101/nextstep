import { useEffect, useRef, useState } from "react";
import { api } from "../api/client";
import type { WorkflowExecution } from "../types";
import { Button, Card, SectionTitle, Tag } from "./ui";

const fields = [
  ["idea", "Business idea", 3, 80], ["audience", "Target audience", 2, 65],
  ["geography", "Geographic market", 2, 50], ["industry", "Industry", 2, 50],
  ["questions", "Research questions", 5, 135],
] as const;
const sections = [
  ["customers", "Target customer insights"], ["opportunities", "Market opportunities"],
  ["risks", "Risks and challenges"], ["assumptions", "Unverified assumptions"],
  ["experiments", "Validation experiments"], ["next_steps", "Recommended next steps"],
] as const;
type Quote = { source_id: string; quote: string };
type Report = Record<typeof sections[number][0], string[]> & {
  summary: string; evidence: Quote[]; competitors: Quote[];
  sources: { id: string; title: string; url: string; retrieved_at: string; excerpt: string }[];
};

export function MarketResearch({ founderId, executions, refresh, openWorkflows }: {
  founderId: number;
  executions: WorkflowExecution[];
  refresh?: () => Promise<void>;
  openWorkflows: () => void;
}) {
  const reports = executions.filter(e => e.founder_id === founderId && e.workflow_key === "market_report");
  const [selected, setSelected] = useState<number>();
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);
  const report = reports.find(r => r.id === selected) ?? reports[0];
  const out = report?.ai_output as Report | undefined;

  async function run(label: string, action: () => Promise<WorkflowExecution>) {
    setBusy(label);
    setError("");
    setNotice("");
    try {
      const result = await action();
      if (!mounted.current) return;
      if (result.workflow_key === "market_report") setSelected(result.id);
      setNotice(result.workflow_key === "market_action"
        ? "Follow-up #" + result.id + " proposed. Review and approve it in Workflows before execution."
        : result.status === "EXECUTED" ? "Report saved to Knowledge Base."
        : result.status === "APPROVED" ? "Approved. Save the report when ready." : "Report ready for review.");
      await refresh?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Request failed. Please retry.");
    } finally {
      setBusy("");
    }
  }

  return <div className="space-y-5">
    <Card>
      <SectionTitle>Live market research</SectionTitle>
      <p className="my-3 text-sm text-graphite">These five fields go to the configured web search provider and your AI provider. Leave out confidential details. Your workspace notes stay private.</p>
      <form className="grid gap-4 sm:grid-cols-2" onSubmit={event => {
        event.preventDefault();
        const form = new FormData(event.currentTarget);
        const brief = Object.fromEntries(fields.map(([name]) => [name, String(form.get(name)).trim()]));
        void run("Searching and analyzing excerpts...", () => api.liveResearch(founderId, brief));
      }}>
        {fields.map(([name, label, min, max]) => <label key={name} className={name === "questions" ? "sm:col-span-2" : ""}>
          <span className="ns-label">{label}</span>
          <input className="ns-input" name={name} required minLength={min} maxLength={max} disabled={!!busy} />
        </label>)}
        <Button disabled={!!busy}>Search and analyze</Button>
      </form>
    </Card>
    {busy && <p role="status">{busy}</p>}
    {error && <p role="alert" className="text-red-700">{error}</p>}
    {notice && <p role="status">{notice}</p>}
    {!report || !out ? <p className="text-sm text-smoke">No live reports in this workspace yet.</p> :
      <Card className="space-y-5">
        <select className="ns-input" aria-label="Report history" disabled={!!busy} value={report.id}
          onChange={e => { setSelected(Number(e.target.value)); setNotice(""); setError(""); }}>
          {reports.map(r => <option key={r.id} value={r.id}>#{r.id} {String(r.input_data.idea)} - {r.status}</option>)}
        </select>
        <Tag>{report.status}</Tag>
        <SectionTitle>Executive summary (AI interpretation)</SectionTitle>
        <p>{out.summary}</p>
        {(["evidence", "competitors"] as const).map(key => <div key={key}>
          <SectionTitle>{key === "evidence" ? "Retrieved evidence" : "Potential competitors to verify"}</SectionTitle>
          {!out[key].length && <p>No candidates identified in the excerpts.</p>}
          {out[key].map((q, i) => <blockquote key={i} className="mt-2 border-l-2 border-stone pl-3">
            {q.quote} <a className="text-olive-deep underline" href={"#market-" + q.source_id}>[{q.source_id}]</a>
          </blockquote>)}
        </div>)}
        <p className="text-sm text-graphite">The following AI interpretations and suggestions are unverified. Test them before acting.</p>
        {sections.map(([key, label]) => <div key={key}>
          <SectionTitle>{label}</SectionTitle>
          {out[key].map((line, index) => <div className="mt-2 space-y-2" key={index}>
            <p>{line}</p>
            {report.status === "EXECUTED" && (key === "experiments" || key === "next_steps") &&
              <div className="flex flex-wrap gap-2">{(["task", "goal"] as const).map(kind =>
                <Button variant="secondary" key={kind} disabled={!!busy}
                  onClick={() => run("Proposing follow-up...", () => api.proposeFinding(founderId, report.id, kind, key, index))}>
                  Propose {kind}
                </Button>)}</div>}
          </div>)}
        </div>)}
        <SectionTitle>Supporting sources</SectionTitle>
        <p className="text-sm text-graphite">Web search excerpts only. Original pages were not independently inspected. Check the context before approval.</p>
        {out.sources.map(s => <div key={s.id} id={"market-" + s.id} className="break-words rounded-input bg-taupe p-4 text-sm">
          <a className="text-olive-deep underline" href={s.url} target="_blank" rel="noopener noreferrer">[{s.id}] {s.title}</a>
          <p className="my-1 break-all">{s.url}</p>
          <p className="mb-2 text-smoke">Retrieved {s.retrieved_at.slice(0, 10)} UTC</p>
          <p>{s.excerpt}</p>
        </div>)}
        <div className="flex flex-wrap gap-3">
          {report.status === "PROPOSED" && <Button disabled={!!busy}
            onClick={() => run("Approving...", () => api.approveWorkflowExecution(report.id))}>Approve report</Button>}
          {report.status === "APPROVED" && <Button disabled={!!busy}
            onClick={() => run("Saving...", () => api.executeWorkflowExecution(report.id))}>Save to Knowledge Base</Button>}
          <Button variant="secondary" onClick={openWorkflows}>Review workflows</Button>
        </div>
        {report.status === "EXECUTED" && <p className="text-sm">Propose a task or goal from a validation experiment or next step above. Each requires separate approval.</p>}
      </Card>}
  </div>;
}
