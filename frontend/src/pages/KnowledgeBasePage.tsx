import { useState, type FormEvent } from "react";
import { BookOpen, FileText, Plus, Search, Trash2 } from "lucide-react";
import type {
  AssistantDraft,
  Founder,
  KnowledgeDoc,
  KnowledgeDocCreate,
  KnowledgeDocType,
} from "../types";

interface KnowledgeBasePageProps {
  founder: Founder | null;
  docs: KnowledgeDoc[];
  drafts: AssistantDraft[];
  onCreateDoc: (payload: KnowledgeDocCreate) => Promise<void>;
  onDeleteDoc: (docId: number) => Promise<void>;
}

const DOC_TYPES: Array<{ value: KnowledgeDocType; label: string }> = [
  { value: "business_info", label: "Business Info" },
  { value: "note", label: "Note" },
  { value: "research", label: "Research" },
  { value: "customer_discovery", label: "Customer Discovery" },
  { value: "decision", label: "Decision" },
  { value: "assumption", label: "Assumption" },
];

export function KnowledgeBasePage({
  founder,
  docs,
  drafts,
  onCreateDoc,
  onDeleteDoc,
}: KnowledgeBasePageProps) {
  const [title, setTitle] = useState("");
  const [docType, setDocType] = useState<KnowledgeDocType>("note");
  const [content, setContent] = useState("");
  const [sourceUrl, setSourceUrl] = useState("");
  const [tags, setTags] = useState("");
  const [saving, setSaving] = useState(false);

  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState<string>("all");

  if (!founder) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-6 text-sm text-slate-600">
        Create or select a founder profile first.
      </div>
    );
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      await onCreateDoc({
        title,
        doc_type: docType,
        content,
        source_url: sourceUrl.trim() || null,
        retrieved_at: null,
        tags,
      });
      setTitle("");
      setContent("");
      setSourceUrl("");
      setTags("");
    } finally {
      setSaving(false);
    }
  }

  const filteredDocs = docs.filter((d) => {
    const matchesType = typeFilter === "all" || d.doc_type === typeFilter;
    const matchesSearch =
      !search.trim() ||
      d.title.toLowerCase().includes(search.toLowerCase()) ||
      d.content.toLowerCase().includes(search.toLowerCase()) ||
      d.tags.toLowerCase().includes(search.toLowerCase());
    return matchesType && matchesSearch;
  });

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-slate-900">Knowledge Base & Drafts</h2>
        <p className="text-sm text-slate-600 mt-1">
          Store business context, customer discovery notes, research, decisions, and assumptions in
          one searchable local workspace.
        </p>
      </div>

      {/* Add Document Form */}
      <form
        onSubmit={handleSubmit}
        className="rounded-xl border border-slate-200 bg-white p-5 space-y-4"
      >
        <h3 className="flex items-center gap-1.5 text-sm font-semibold text-slate-900">
          <BookOpen className="h-4 w-4 text-brand-600" /> Add Knowledge Record
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="sm:col-span-2">
            <input
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Title (e.g. Customer Interview #4 — Fabric Preferences)"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <select
            value={docType}
            onChange={(e) => setDocType(e.target.value as KnowledgeDocType)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
          >
            {DOC_TYPES.map((t) => (
              <option key={t.value} value={t.value}>
                {t.label}
              </option>
            ))}
          </select>
        </div>

        <textarea
          required
          rows={3}
          value={content}
          onChange={(e) => setContent(e.target.value)}
          placeholder="Content, observations, or decision rationale..."
          className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
        />

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <input
            value={sourceUrl}
            onChange={(e) => setSourceUrl(e.target.value)}
            placeholder="Source URL (optional)"
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
          <input
            value={tags}
            onChange={(e) => setTags(e.target.value)}
            placeholder="Tags (comma-separated, e.g. discovery,pricing)"
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
        </div>

        <button
          type="submit"
          disabled={saving}
          className="inline-flex items-center gap-1.5 rounded-lg bg-brand-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-700 disabled:opacity-50"
        >
          <Plus className="h-4 w-4" /> {saving ? "Saving..." : "Save to Knowledge Base"}
        </button>
      </form>

      {/* Search & Filter */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="h-4 w-4 text-slate-400 absolute left-3 top-2.5" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search knowledge base..."
            className="w-full rounded-lg border border-slate-300 bg-white pl-9 pr-3 py-2 text-sm"
          />
        </div>
        <select
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value)}
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
        >
          <option value="all">All Types</option>
          {DOC_TYPES.map((t) => (
            <option key={t.value} value={t.value}>
              {t.label}
            </option>
          ))}
        </select>
      </div>

      {/* Knowledge List */}
      <div className="space-y-3">
        {filteredDocs.map((doc) => (
          <div key={doc.id} className="rounded-xl border border-slate-200 bg-white p-4 space-y-2">
            <div className="flex items-start justify-between gap-2">
              <div>
                <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-700 uppercase">
                  {doc.doc_type.replace("_", " ")}
                </span>
                <h4 className="font-semibold text-slate-900 mt-1">{doc.title}</h4>
              </div>
              <button
                type="button"
                onClick={() => onDeleteDoc(doc.id)}
                className="rounded p-1.5 text-rose-600 hover:bg-rose-50"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
            <p className="text-sm text-slate-700 whitespace-pre-wrap">{doc.content}</p>
            {(doc.source_url || doc.tags) && (
              <div className="flex flex-wrap gap-3 text-xs text-slate-500 pt-1">
                {doc.source_url && <span>Source: {doc.source_url}</span>}
                {doc.tags && <span>Tags: {doc.tags}</span>}
              </div>
            )}
          </div>
        ))}
      </div>

      {/* Approved Drafts */}
      {drafts.length > 0 && (
        <section className="space-y-3 pt-2">
          <h3 className="flex items-center gap-1.5 text-base font-semibold text-slate-900">
            <FileText className="h-4 w-4 text-brand-600" /> Approved Writing Drafts ({drafts.length})
          </h3>
          {drafts.map((d) => (
            <div key={d.id} className="rounded-xl border border-slate-200 bg-white p-4 space-y-2">
              <div className="flex items-center justify-between">
                <h4 className="font-semibold text-slate-900">{d.title}</h4>
                <span className="rounded-full bg-emerald-50 border border-emerald-200 px-2 py-0.5 text-[11px] font-semibold text-emerald-800 uppercase">
                  {d.status}
                </span>
              </div>
              <pre className="whitespace-pre-wrap text-xs text-slate-700 font-sans">
                {d.content}
              </pre>
            </div>
          ))}
        </section>
      )}
    </div>
  );
}
