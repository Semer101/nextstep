import { useState, type ReactNode } from "react";
import {
  BarChart3,
  BookOpen,
  Bot,
  Compass,
  GitBranch,
  LayoutDashboard,
  ListTodo,
  Menu,
  RotateCcw,
  Settings2,
  X,
} from "lucide-react";
import type { Founder, NavPage } from "../types";

interface LayoutProps {
  founders: Founder[];
  activeFounder: Founder | null;
  onSelectFounder: (founderId: number) => void;
  onSeedDemo: () => void;
  onResetDemo: () => void;
  seedingDemo: boolean;
  activePage: NavPage;
  onNavigate: (page: NavPage) => void;
  pendingReviewCount: number;
  children: ReactNode;
}

const WORKSPACE_NAV: Array<{ id: NavPage; label: string; icon: typeof LayoutDashboard }> = [
  { id: "command_center", label: "Command Center", icon: LayoutDashboard },
  { id: "tasks", label: "Tasks & Goals", icon: ListTodo },
  { id: "assistants", label: "AI Assistants", icon: Bot },
  { id: "knowledge", label: "Knowledge Base", icon: BookOpen },
  { id: "workflows", label: "Workflows", icon: GitBranch },
];

const INSIGHTS_NAV: Array<{ id: NavPage; label: string; icon: typeof LayoutDashboard }> = [
  { id: "progress", label: "Progress & Time Saved", icon: BarChart3 },
];

function isDemoFounder(founder: Founder | null): boolean {
  return founder?.is_demo === true;
}

export function Layout({
  founders,
  activeFounder,
  onSelectFounder,
  onSeedDemo,
  onResetDemo,
  seedingDemo,
  activePage,
  onNavigate,
  pendingReviewCount,
  children,
}: LayoutProps) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const demoWorkspace = isDemoFounder(activeFounder);

  function navigate(page: NavPage) {
    onNavigate(page);
    setMobileOpen(false);
  }

  const navContent = (
    <>
      {/* Workspace selector */}
      <div className="border-b border-stone px-5 py-5">
        <p className="mb-2 font-mono text-[10px] uppercase tracking-[0.16em] text-ash">
          Workspace
        </p>
        {founders.length > 0 ? (
          <select
            aria-label="Active workspace"
            value={activeFounder?.id ?? ""}
            onChange={(e) => onSelectFounder(Number(e.target.value))}
            className="ns-input !rounded-input text-sm font-medium"
          >
            {founders.map((f) => (
              <option key={f.id} value={f.id}>
                {f.business_name}
              </option>
            ))}
          </select>
        ) : (
          <p className="text-xs text-smoke">No workspace yet.</p>
        )}
        {demoWorkspace && (
          <div className="mt-3 flex items-center justify-between rounded-input border border-stone bg-eggshell px-3 py-2">
            <span className="font-mono text-[10px] uppercase tracking-widest text-smoke">
              Demo workspace
            </span>
            <button
              type="button"
              onClick={onResetDemo}
              disabled={seedingDemo}
              className="inline-flex items-center gap-1 text-[11px] font-medium text-smoke transition-colors hover:text-ink disabled:opacity-50"
              title="Delete only the demo workspace"
            >
              <RotateCcw className="h-3 w-3" /> Reset
            </button>
          </div>
        )}
        {!demoWorkspace && (
          <button
            type="button"
            onClick={onSeedDemo}
            disabled={seedingDemo}
            className="mt-3 w-full rounded-full border border-stone bg-eggshell px-3 py-2 text-xs font-medium text-ink transition-colors hover:bg-taupe disabled:opacity-50"
          >
            {seedingDemo && <span className="ns-spinner" aria-hidden="true" />}
            {seedingDemo ? "Loading demo…" : "Load Atelier Nord demo"}
          </button>
        )}
      </div>

      {/* Navigation */}
      <nav className="flex-1 overflow-y-auto px-3 py-4" aria-label="Primary">
        <NavGroup label="Workspace" items={WORKSPACE_NAV} activePage={activePage} onNavigate={navigate} pendingCount={pendingReviewCount} />
        <NavGroup label="Insights" items={INSIGHTS_NAV} activePage={activePage} onNavigate={navigate} />
      </nav>

      {/* Footer */}
      <div className="border-t border-stone px-5 py-4">
        <button
          type="button"
          onClick={() => navigate("setup")}
          className={`mb-3 flex w-full items-center gap-2.5 rounded-input px-3 py-2 text-sm transition-colors ${
            activePage === "setup"
              ? "bg-olive text-eggshell"
              : "text-graphite hover:bg-taupe"
          }`}
        >
          <Settings2 className="h-4 w-4" /> Founder Setup
        </button>
        <p className="font-mono text-[10px] leading-relaxed tracking-wide text-ash">
          The AI proposes. You decide.
        </p>
        <p className="mt-2 text-[10px] leading-relaxed text-ash">
          Private founder workspaces • sign in to continue.
        </p>
      </div>
    </>
  );

  return (
    <div className="flex min-h-screen bg-eggshell text-ink">
      {/* Desktop sidebar */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col border-r border-stone bg-taupe/60 md:flex">
        <div className="flex items-center gap-3 px-5 pb-2 pt-6">
          <div className="flex h-8 w-8 items-center justify-center rounded-full bg-olive text-eggshell">
            <Compass className="h-4 w-4" />
          </div>
          <div>
            <p className="text-[15px] font-medium leading-none tracking-tight">NextStep</p>
            <p className="mt-1 font-mono text-[10px] uppercase tracking-[0.14em] text-ash">
              Founder OS
            </p>
          </div>
        </div>
        <div className="flex min-h-0 flex-1 flex-col">{navContent}</div>
      </aside>

      {/* Mobile top bar */}
      <header className="fixed inset-x-0 top-0 z-40 flex items-center justify-between border-b border-stone bg-eggshell px-4 py-3 md:hidden">
        <div className="flex items-center gap-2.5">
          <div className="flex h-7 w-7 items-center justify-center rounded-full bg-olive text-eggshell">
            <Compass className="h-3.5 w-3.5" />
          </div>
          <span className="text-[15px] font-medium tracking-tight">NextStep</span>
          {demoWorkspace && (
            <span className="rounded-full border border-stone bg-taupe px-2 py-0.5 font-mono text-[9px] uppercase tracking-widest text-smoke">
              Demo
            </span>
          )}
        </div>
        <button
          type="button"
          aria-label={mobileOpen ? "Close navigation" : "Open navigation"}
          onClick={() => setMobileOpen((v) => !v)}
          className="flex h-11 w-11 items-center justify-center rounded-full text-graphite hover:bg-olive-soft hover:text-olive-deep"
        >
          {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </header>

      {/* Mobile nav drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-40 md:hidden">
          <div
            className="absolute inset-0 bg-ink/20"
            onClick={() => setMobileOpen(false)}
            aria-hidden
          />
          <aside className="ns-drawer-enter absolute inset-y-0 left-0 flex w-72 flex-col border-r border-stone bg-taupe">
            <div className="flex items-center gap-3 px-5 pb-2 pt-6">
              <div className="flex h-8 w-8 items-center justify-center rounded-full bg-olive text-eggshell">
                <Compass className="h-4 w-4" />
              </div>
              <p className="text-[15px] font-medium tracking-tight">NextStep</p>
            </div>
            <div className="flex min-h-0 flex-1 flex-col">{navContent}</div>
          </aside>
        </div>
      )}

      {/* Main content */}
      <main className="min-w-0 flex-1 px-4 pb-16 pt-20 sm:px-8 md:ml-64 md:px-12 md:pt-10 lg:px-16">
        <div key={activePage} className="ns-page-enter mx-auto w-full max-w-content">{children}</div>
      </main>
    </div>
  );
}

function NavGroup({
  label,
  items,
  activePage,
  onNavigate,
  pendingCount,
}: {
  label: string;
  items: Array<{ id: NavPage; label: string; icon: typeof LayoutDashboard }>;
  activePage: NavPage;
  onNavigate: (page: NavPage) => void;
  pendingCount?: number;
}) {
  return (
    <div className="mb-5">
      <p className="mb-1.5 px-3 font-mono text-[10px] uppercase tracking-[0.16em] text-ash">
        {label}
      </p>
      <ul className="space-y-0.5">
        {items.map((item) => {
          const Icon = item.icon;
          const active = activePage === item.id;
          return (
            <li key={item.id}>
              <button
                type="button"
                onClick={() => onNavigate(item.id)}
                aria-current={active ? "page" : undefined}
                className={`flex min-h-11 w-full items-center justify-between rounded-input px-3 py-2.5 text-sm transition-colors ${
                  active
                    ? "bg-olive font-medium text-eggshell"
                    : "text-graphite hover:bg-olive-soft hover:text-olive-deep"
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <Icon className="h-4 w-4" strokeWidth={1.75} />
                  {item.label}
                </span>
                {item.id === "workflows" && (pendingCount ?? 0) > 0 && (
                  <span className="rounded-full border border-stone bg-eggshell px-1.5 py-px font-mono text-[10px] text-graphite">
                    {pendingCount}
                  </span>
                )}
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
