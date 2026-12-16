import type { ReactNode } from "react";
import {
  BookOpen,
  Bot,
  CheckCircle2,
  Compass,
  GitBranch,
  LayoutDashboard,
  ListTodo,
  UserCog,
} from "lucide-react";
import type { Founder, NavPage } from "../types";

interface LayoutProps {
  founders: Founder[];
  activeFounder: Founder | null;
  onSelectFounder: (founderId: number) => void;
  onSeedDemo: () => void;
  seedingDemo: boolean;
  activePage: NavPage;
  onNavigate: (page: NavPage) => void;
  pendingReviewCount: number;
  children: ReactNode;
}

const NAV_ITEMS: Array<{ id: NavPage; label: string; icon: typeof LayoutDashboard }> = [
  { id: "command_center", label: "Command Center", icon: LayoutDashboard },
  { id: "tasks", label: "Tasks & Goals", icon: ListTodo },
  { id: "assistants", label: "AI Assistants", icon: Bot },
  { id: "workflows", label: "Workflows & Approvals", icon: GitBranch },
  { id: "knowledge", label: "Knowledge Base", icon: BookOpen },
  { id: "progress", label: "Progress & Report", icon: CheckCircle2 },
  { id: "setup", label: "Founder Setup", icon: UserCog },
];

export function Layout({
  founders,
  activeFounder,
  onSelectFounder,
  onSeedDemo,
  seedingDemo,
  activePage,
  onNavigate,
  pendingReviewCount,
  children,
}: LayoutProps) {
  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col md:flex-row">
      {/* Sidebar */}
      <aside className="w-full md:w-64 bg-white border-b md:border-b-0 md:border-r border-slate-200 flex-shrink-0">
        <div className="p-5 border-b border-slate-200">
          <div className="flex items-center gap-2.5">
            <div className="h-9 w-9 rounded-lg bg-brand-600 text-white flex items-center justify-center">
              <Compass className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-lg font-bold tracking-tight text-slate-900">NextStep</h1>
              <p className="text-xs text-slate-500">Know what matters.</p>
            </div>
          </div>
        </div>

        <div className="p-4 border-b border-slate-200 space-y-2.5">
          <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500">
            Active Workspace
          </label>
          {founders.length > 0 ? (
            <select
              value={activeFounder?.id ?? ""}
              onChange={(e) => onSelectFounder(Number(e.target.value))}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-800 focus:border-brand-500 focus:outline-none"
            >
              {founders.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.business_name}
                </option>
              ))}
            </select>
          ) : (
            <p className="text-xs text-slate-500">No founder profile yet.</p>
          )}
          <button
            type="button"
            onClick={onSeedDemo}
            disabled={seedingDemo}
            className="w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-50 transition-colors"
          >
            {seedingDemo ? "Loading Demo..." : "Load Clothing Brand Demo"}
          </button>
        </div>

        <nav className="p-3 space-y-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activePage === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onNavigate(item.id)}
                className={`w-full flex items-center justify-between rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${
                  isActive
                    ? "bg-brand-50 text-brand-700"
                    : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <Icon className="h-4 w-4" />
                  {item.label}
                </span>
                {item.id === "workflows" && pendingReviewCount > 0 && (
                  <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs font-semibold text-amber-800">
                    {pendingReviewCount}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="p-4 mt-auto border-t border-slate-100 text-xs text-slate-500 hidden md:block">
          <p className="font-medium text-slate-700">Human-in-the-Loop</p>
          <p className="mt-0.5">The AI proposes. You decide.</p>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 min-w-0 p-4 sm:p-6 lg:p-8 max-w-6xl mx-auto w-full">
        {children}
      </main>
    </div>
  );
}
