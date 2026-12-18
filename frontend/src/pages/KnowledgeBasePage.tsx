import { useState, type FormEvent } from "react";
import { BookOpen, FileText, Pencil, Plus, Search, Trash2 } from "lucide-react";
import type {
  AssistantDraft,
  Founder,
  KnowledgeDoc,
  KnowledgeDocCreate,
  KnowledgeDocType,
} from "../types";
import { Button, Card, EmptyState, Field, IconButton, Meta, PageHeader, Tag } from "../components/ui";

interface KnowledgeBasePageProps {
  founder: Founder | null;
  docs: KnowledgeDoc[];
  drafts: AssistantDraft[];
  onCreateDoc: (payload: KnowledgeDocCreate) => Promise<void>;
  onUpdateDoc: (docId: number, payload: Partial<KnowledgeDocCreate>) => Promise<void>;
  onDeleteDoc: (docId: number) => Promise<void>;
}

const DOC_TYPES: Array<{ value: KnowledgeDocType; label: string }> = [
  { value: "business_info", label: "Business info" },
  { value: "note", label: "Note" },
  { value: "research", label: "Research" },
  { value: "customer_discovery", label: "Customer discovery" },
  { value: "decision", label: "Decision" },
  { value: "assumption", label: "Assumption" },
];

const TYPE_LABEL: Record<KnowledgeDocType, string> = Object.fromEntries(
  DOC_TYPES.map((t) => [t.value, t.label])
) as Record<KnowledgeDocType, string>;

function safeSourceHref(value: string | null): string | null {
  if (!value) return null;
  try {
    const url = new URL(value);
    return url.protocol === "https:" || url.protocol === "http:" ? url.href : null;
  } catch {
    return null;
  }
}

export function KnowledgeBasePage({
  founder,
  docs,
  drafts,
  onCreateDoc,
  onUpdateDoc,
  onDeleteDoc,
}: KnowledgeBasePageProps) {
  const [title, setTitle] = useState("");
  const [docType, setDocType] = useState<KnowledgeDocType>("note");
  const [content, setContent] = useState("");
  const [sourceUrl, setSourceUrl] = useState("");
  const [tags, setTags] = useState("");
  const [saving, setSaving] = useState(false);

  const [editingId, setEditingId] = useState<number | null>(null);
  const [editForm, setEditForm] = useState<KnowledgeDocCreate | null>(null);

  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState<string>("all");
  const [expandedId, setExpandedId] = useState<number | null>(null);

  if (!founder) {
    return (
      <EmptyState
        title="No workspace selected"
        description="Create or select a founder profile first."
      />
    );
  }

  function resetForm() {
    setTitle("");
    setDocType("note");
    setContent("");
    setSourceUrl("");
    setTags("");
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
      resetForm();
    } finally {
      setSaving(false);
    }
  }

  function startEdit(doc: KnowledgeDoc) {
    setEditingId(doc.id);
    setEditForm({
      title: doc.title,
      doc_type: doc.doc_type,
      content: doc.content,
      source_url: doc.source_url,
      retrieved_at: doc.retrieved_at,
      tags: doc.tags,
    });
  }

  async function handleSaveEdit(e: FormEvent) {
    e.preventDefault();
    if (!editForm || editingId === null) return;
    setSaving(true);
    try {
      await onUpdateDoc(editingId, editForm);
      setEditingId(null);
      setEditForm(null);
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
    <div className="space-y-10">
      <PageHeader
        title="Knowledge Base"
        description="Business context, customer discovery notes, research, decisions, and assumptions — one searchable local workspace. Clearly separate what you know from what is assumed."
      />

      {/* Add Document Form */}
      <Card>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="flex items-center gap-2">
            <BookOpen className="h-4 w-4 text-graphite" strokeWidth={1.75} />
            <h3 className="text-base font-medium text-ink">Add knowledge record</h3>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="sm:col-span-2">
              <Field label="Title">
                <input
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Title (e.g. Customer Interview #4 — Fabric Preferences)"
                  className="ns-input"
                />
              </Field>
            </div>
            <Field label="Type">
              <select
                value={docType}
                onChange={(e) => setDocType(e.target.value as KnowledgeDocType)}
                className="ns-input"
              >
                {DOC_TYPES.map((t) => (
                  <option key={t.value} value={t.value}>
                    {t.label}
                  </option>
                ))}
              </select>
            </Field>
          </div>

          <Field label="Content">
            <textarea
              required
              rows={3}
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder="Content, observations, or decision rationale..."
              className="ns-input"
            />
          </Field>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Field label="Source URL (optional)">
              <input
                value={sourceUrl}
                onChange={(e) => setSourceUrl(e.target.value)}
                placeholder="https://..."
                className="ns-input"
              />
            </Field>
            <Field label="Tags (comma-separated)">
              <input
                value={tags}
                onChange={(e) => setTags(e.target.value)}
                placeholder="e.g. discovery, pricing"
                className="ns-input"
              />
            </Field>
          </div>

          <Button type="submit" loading={saving}>
            <Plus className="h-4 w-4" /> {saving ? "Saving…" : "Save to knowledge base"}
          </Button>
        </form>
      </Card>

      {/* Search & Filter */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-ash" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search knowledge base..."
            aria-label="Search knowledge base"
            className="ns-input !pl-9"
          />
        </div>
        <select
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value)}
          aria-label="Filter by document type"
          className="ns-input sm:w-52"
        >
          <option value="all">All types</option>
          {DOC_TYPES.map((t) => (
            <option key={t.value} value={t.value}>
              {t.label}
            </option>
          ))}
        </select>
      </div>

      {/* Knowledge List */}
      {filteredDocs.length === 0 ? (
        <EmptyState title="No documents match" description="Adjust your search or add a record above." />
      ) : (
        <div className="space-y-3">
          {filteredDocs.map((doc) => {
            const sourceHref = safeSourceHref(doc.source_url);
            return (
            <div key={doc.id} className="ns-card-flat p-5">
              {editingId === doc.id && editForm ? (
                <form onSubmit={handleSaveEdit} className="space-y-3">
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                    <input
                      required
                      value={editForm.title}
                      onChange={(e) => setEditForm({ ...editForm, title: e.target.value })}
                      className="ns-input sm:col-span-2"
                      aria-label="Document title"
                    />
                    <select
                      value={editForm.doc_type}
                      onChange={(e) =>
                        setEditForm({ ...editForm, doc_type: e.target.value as KnowledgeDocType })
                      }
                      className="ns-input"
                      aria-label="Document type"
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
                    rows={4}
                    value={editForm.content}
                    onChange={(e) => setEditForm({ ...editForm, content: e.target.value })}
                    className="ns-input"
                    aria-label="Document content"
                  />
                  <div className="flex gap-2">
                    <Button type="submit" loading={saving} className="!px-3 !py-1.5 text-xs">
                      Save changes
                    </Button>
                    <Button
                      type="button"
                      variant="tertiary"
                      onClick={() => {
                        setEditingId(null);
                        setEditForm(null);
                      }}
                      className="!px-3 !py-1.5 text-xs"
                    >
                      Cancel
                    </Button>
                  </div>
                </form>
              ) : (
                <>
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <Tag>{TYPE_LABEL[doc.doc_type] ?? doc.doc_type}</Tag>
                        <Meta>{doc.created_at.slice(0, 10)}</Meta>
                      </div>
                      <h4 className="mt-2 text-[15px] font-medium text-ink">{doc.title}</h4>
                    </div>
                    <div className="flex shrink-0 items-center gap-1">
                      <IconButton label="Edit document" onClick={() => startEdit(doc)}>
                        <Pencil className="h-4 w-4" />
                      </IconButton>
                      <IconButton label="Delete document" onClick={() => onDeleteDoc(doc.id)}>
                        <Trash2 className="h-4 w-4" />
                      </IconButton>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setExpandedId(expandedId === doc.id ? null : doc.id)}
                    className="mt-2 block w-full text-left"
                    aria-expanded={expandedId === doc.id}
                  >
                    <p
                      className={`whitespace-pre-wrap text-sm leading-relaxed text-smoke ${
                        expandedId === doc.id ? "" : "line-clamp-3"
                      }`}
                    >
                      {doc.content}
                    </p>
                    {doc.content.length > 240 && (
                      <span className="mt-1 inline-block text-xs font-medium text-graphite underline-offset-4 hover:underline">
                        {expandedId === doc.id ? "Show less" : "Read more"}
                      </span>
                    )}
                  </button>
                  {(doc.source_url || doc.tags) && (
                    <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 border-t border-stone/70 pt-3">
                      {sourceHref && (
                        <a
                          href={sourceHref}
                          target="_blank"
                          rel="noreferrer"
                          className="truncate text-xs text-graphite underline decoration-stone underline-offset-2 hover:text-ink"
                        >
                          Source: {doc.source_url}
                        </a>
                      )}
                      {doc.retrieved_at && <Meta>Retrieved: {doc.retrieved_at.slice(0, 10)}</Meta>}
                      {doc.tags && <Meta>Tags: {doc.tags}</Meta>}
                    </div>
                  )}
                </>
              )}
            </div>
            );
          })}
        </div>
      )}

      {/* Approved Drafts */}
      {drafts.length > 0 && (
        <section className="space-y-3">
          <div className="flex items-center gap-2">
            <FileText className="h-4 w-4 text-graphite" strokeWidth={1.75} />
            <h3 className="text-base font-medium text-ink">
              Approved writing drafts ({drafts.length})
            </h3>
          </div>
          {drafts.map((d) => (
            <div key={d.id} className="ns-card-flat p-5">
              <div className="flex items-center justify-between gap-2">
                <h4 className="text-[15px] font-medium text-ink">{d.title}</h4>
                <Tag>{d.status}</Tag>
              </div>
              <pre className="mt-3 whitespace-pre-wrap font-sans text-sm leading-relaxed text-smoke">
                {d.content}
              </pre>
            </div>
          ))}
        </section>
      )}
    </div>
  );
}
