import { useEffect, useState, type FormEvent } from "react";
import type { BusinessStage, Founder, FounderCreate } from "../types";

interface SetupPageProps {
  activeFounder: Founder | null;
  onCreate: (payload: FounderCreate) => Promise<void>;
  onUpdate: (id: number, payload: Partial<FounderCreate>) => Promise<void>;
}

const STAGES: Array<{ value: BusinessStage; label: string }> = [
  { value: "idea", label: "Idea" },
  { value: "validation", label: "Validation" },
  { value: "mvp", label: "MVP" },
  { value: "early_traction", label: "Early Traction" },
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
    <div className="max-w-2xl space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold text-slate-900">Founder Setup</h2>
          <p className="text-sm text-slate-600 mt-1">
            Keep it concise: just enough context for realistic daily planning.
          </p>
        </div>
        {activeFounder && (
          <div className="flex rounded-lg border border-slate-300 bg-white p-1 text-xs font-medium">
            <button
              type="button"
              onClick={() => setMode("edit")}
              className={`rounded-md px-3 py-1.5 ${
                mode === "edit" ? "bg-brand-600 text-white" : "text-slate-600"
              }`}
            >
              Edit Current
            </button>
            <button
              type="button"
              onClick={() => setMode("new")}
              className={`rounded-md px-3 py-1.5 ${
                mode === "new" ? "bg-brand-600 text-white" : "text-slate-600"
              }`}
            >
              New Profile
            </button>
          </div>
        )}
      </div>

      <form
        onSubmit={handleSubmit}
        className="rounded-xl border border-slate-200 bg-white p-6 space-y-4"
      >
        <div>
          <label className="block text-sm font-medium text-slate-700">
            Business or Project Name
          </label>
          <input
            required
            value={businessName}
            onChange={(e) => setBusinessName(e.target.value)}
            placeholder="e.g. Atelier Nord"
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-brand-500 focus:outline-none"
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-slate-700">
            Short Business Description
          </label>
          <textarea
            required
            rows={2}
            value={businessDescription}
            onChange={(e) => setBusinessDescription(e.target.value)}
            placeholder="What are you building and for whom?"
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-brand-500 focus:outline-none"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-slate-700">Current Stage</label>
            <select
              value={businessStage}
              onChange={(e) => setBusinessStage(e.target.value as BusinessStage)}
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-brand-500 focus:outline-none"
            >
              {STAGES.map((s) => (
                <option key={s.value} value={s.value}>
                  {s.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700">
              Available Working Time Today (minutes)
            </label>
            <input
              type="number"
              min={15}
              max={960}
              required
              value={availableMinutes}
              onChange={(e) => setAvailableMinutes(Number(e.target.value))}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-brand-500 focus:outline-none"
            />
          </div>
        </div>

        <div>
          <label className="block text-sm font-medium text-slate-700">Main Goal</label>
          <input
            required
            value={mainGoal}
            onChange={(e) => setMainGoal(e.target.value)}
            placeholder="e.g. Validate supplier pricing and finalize launch checklist"
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-brand-500 focus:outline-none"
          />
        </div>

        {message && (
          <p className="rounded-lg bg-emerald-50 border border-emerald-200 px-3 py-2 text-xs font-medium text-emerald-800">
            {message}
          </p>
        )}
        {error && (
          <p className="rounded-lg bg-rose-50 border border-rose-200 px-3 py-2 text-xs font-medium text-rose-800">
            {error}
          </p>
        )}

        <div className="pt-2">
          <button
            type="submit"
            disabled={saving}
            className="rounded-lg bg-brand-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-brand-700 disabled:opacity-50"
          >
            {saving
              ? "Saving..."
              : mode === "edit" && activeFounder
              ? "Update Profile"
              : "Create Profile"}
          </button>
        </div>
      </form>
    </div>
  );
}
