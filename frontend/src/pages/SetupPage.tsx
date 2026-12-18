import { useEffect, useState, type FormEvent } from "react";
import type { BusinessStage, Founder, FounderCreate } from "../types";
import { Button, Card, Field, PageHeader, Tag } from "../components/ui";

interface SetupPageProps {
  activeFounder: Founder | null;
  onCreate: (payload: FounderCreate) => Promise<void>;
  onUpdate: (id: number, payload: Partial<FounderCreate>) => Promise<void>;
}

const STAGES: Array<{ value: BusinessStage; label: string }> = [
  { value: "idea", label: "Idea" },
  { value: "validation", label: "Validation" },
  { value: "mvp", label: "MVP" },
  { value: "early_traction", label: "Early traction" },
  { value: "growth", label: "Growth" },
];

export function SetupPage({ activeFounder, onCreate, onUpdate }: SetupPageProps) {
  const [mode, setMode] = useState<"edit" | "new">(activeFounder ? "edit" : "new");
  const [businessName, setBusinessName] = useState("");
  const [businessDescription, setBusinessDescription] = useState("");
  const [businessStage, setBusinessStage] = useState<BusinessStage>("mvp");
  const [mainGoal, setMainGoal] = useState("");
  const [availableMinutes, setAvailableMinutes] = useState(120);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (mode === "edit" && activeFounder) {
      setBusinessName(activeFounder.business_name);
      setBusinessDescription(activeFounder.business_description);
      setBusinessStage(activeFounder.business_stage);
      setMainGoal(activeFounder.main_goal);
      setAvailableMinutes(activeFounder.available_minutes_per_day);
    } else if (mode === "new") {
      setBusinessName("");
      setBusinessDescription("");
      setBusinessStage("mvp");
      setMainGoal("");
      setAvailableMinutes(120);
    }
  }, [mode, activeFounder]);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    setMessage(null);
    setError(null);
    try {
      const payload: FounderCreate = {
        business_name: businessName,
        business_description: businessDescription,
        business_stage: businessStage,
        main_goal: mainGoal,
        available_minutes_per_day: Number(availableMinutes),
      };
      if (mode === "edit" && activeFounder) {
        await onUpdate(activeFounder.id, payload);
        setMessage("Founder profile updated.");
      } else {
        await onCreate(payload);
        setMode("edit");
        setMessage("New founder profile created.");
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save profile.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="max-w-2xl space-y-8">
      <PageHeader
        title="Founder Setup"
        description="Keep it concise: just enough context for realistic daily planning."
        actions={
          activeFounder ? (
            <div className="flex rounded-full border border-stone bg-eggshell p-1 text-xs font-medium">
              <button
                type="button"
                onClick={() => setMode("edit")}
                className={`min-h-11 rounded-full px-3 py-1.5 transition-colors ${
                  mode === "edit" ? "bg-olive text-eggshell" : "text-graphite hover:bg-olive-soft hover:text-olive-deep"
                }`}
              >
                Edit current
              </button>
              <button
                type="button"
                onClick={() => setMode("new")}
                className={`min-h-11 rounded-full px-3 py-1.5 transition-colors ${
                  mode === "new" ? "bg-olive text-eggshell" : "text-graphite hover:bg-olive-soft hover:text-olive-deep"
                }`}
              >
                New profile
              </button>
            </div>
          ) : undefined
        }
      />

      <Card>
        <form onSubmit={handleSubmit} className="space-y-5">
          <Field label="Business or project name">
            <input
              required
              value={businessName}
              onChange={(e) => setBusinessName(e.target.value)}
              placeholder="e.g. Atelier Nord"
              className="ns-input"
            />
          </Field>

          <Field label="Short business description">
            <textarea
              required
              rows={2}
              value={businessDescription}
              onChange={(e) => setBusinessDescription(e.target.value)}
              placeholder="What are you building and for whom?"
              className="ns-input"
            />
          </Field>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field label="Current stage">
              <select
                value={businessStage}
                onChange={(e) => setBusinessStage(e.target.value as BusinessStage)}
                className="ns-input"
              >
                {STAGES.map((s) => (
                  <option key={s.value} value={s.value}>
                    {s.label}
                  </option>
                ))}
              </select>
            </Field>

            <Field label="Available working time today (minutes)">
              <input
                type="number"
                min={15}
                max={960}
                required
                value={availableMinutes}
                onChange={(e) => setAvailableMinutes(Number(e.target.value))}
                className="ns-input"
              />
            </Field>
          </div>

          <Field label="Main goal">
            <input
              required
              value={mainGoal}
              onChange={(e) => setMainGoal(e.target.value)}
              placeholder="e.g. Validate supplier pricing and finalize launch checklist"
              className="ns-input"
            />
          </Field>

          {message && (
            <p role="status" className="rounded-input border border-[#ccd7bd] bg-olive-soft px-3 py-2 text-sm text-olive-deep">
              {message}
            </p>
          )}
          {error && (
            <p className="rounded-input border border-stone bg-eggshell px-3 py-2 text-xs text-graphite">
              {error}
            </p>
          )}

          <Button type="submit" loading={saving}>
            {saving
              ? "Saving…"
              : mode === "edit" && activeFounder
              ? "Update Profile"
              : "Create Profile"}
          </Button>
        </form>
      </Card>

      {activeFounder?.business_name.toLowerCase().includes("demo") && (
        <Card flat>
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="text-sm font-medium text-ink">Demo workspace</p>
              <p className="mt-0.5 text-xs text-smoke">
                This workspace contains fictional demo data. You can reset it from the sidebar at
                any time — only demo data is removed.
              </p>
            </div>
            <Tag>Demo</Tag>
          </div>
        </Card>
      )}
    </div>
  );
}
