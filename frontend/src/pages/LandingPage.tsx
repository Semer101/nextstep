import {
  ArrowRight,
  BookOpen,
  Check,
  Circle,
  Compass,
  LayoutDashboard,
  ListChecks,
} from "lucide-react";

interface LandingPageProps {
  onSignIn: () => void;
  onCreateAccount: () => void;
  onTryDemo: () => void;
}

export function LandingPage({ onSignIn, onCreateAccount, onTryDemo }: LandingPageProps) {
  return (
    <div className="ns-page-enter min-h-screen bg-eggshell text-ink">
      <header className="mx-auto flex max-w-7xl items-center justify-between px-5 py-5 sm:px-8">
        <a href="#home" className="flex min-h-11 items-center gap-3 rounded-full" aria-label="NextStep home">
          <span className="flex h-9 w-9 items-center justify-center rounded-full bg-olive text-eggshell">
            <Compass className="h-[18px] w-[18px]" aria-hidden="true" />
          </span>
          <span className="text-base font-semibold tracking-tight">NextStep</span>
        </a>
        <nav className="flex items-center gap-2 sm:gap-5" aria-label="Main navigation">
          <a href="#how-it-works" className="hidden min-h-11 items-center px-3 text-sm text-graphite transition-colors hover:text-olive-deep sm:inline-flex">
            How it works
          </a>
          <button type="button" onClick={onSignIn} className="min-h-11 rounded-full px-4 text-sm font-medium text-graphite hover:bg-olive-soft hover:text-olive-deep">
            Sign in
          </button>
          <button type="button" onClick={onCreateAccount} className="min-h-11 rounded-full bg-olive px-5 text-sm font-medium text-white hover:bg-olive-deep">
            Get started
          </button>
        </nav>
      </header>

      <main id="home">
        <section className="mx-auto max-w-7xl px-5 pb-14 pt-12 sm:px-8 sm:pb-16 sm:pt-16 lg:pt-20">
          <div className="max-w-4xl">
            <p className="mb-5 flex items-center gap-2 text-sm font-medium text-olive-deep">
              <span className="h-2 w-2 rounded-full bg-olive" aria-hidden="true" />
              A planning workspace for founders
            </p>
            <h1 className="max-w-4xl text-[clamp(2.8rem,7vw,5.75rem)] font-light leading-[1.02] tracking-[-0.055em]">
              Know what matters.<br className="hidden sm:block" /> Decide what’s next.
            </h1>
            <div className="mt-7 flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
              <p className="max-w-xl text-base leading-7 text-graphite sm:text-lg">
                Turn your goals, tasks, and working time into a plan you can review before anything moves.
              </p>
              <div className="flex shrink-0 flex-wrap items-center gap-3">
                <button type="button" onClick={onCreateAccount} className="inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-olive px-6 text-sm font-medium text-white hover:bg-olive-deep">
                  Create your workspace <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </button>
                <button type="button" onClick={onTryDemo} className="inline-flex min-h-12 items-center justify-center rounded-full border border-stone bg-eggshell px-5 text-sm font-medium text-graphite hover:border-olive hover:bg-olive-soft hover:text-olive-deep">
                  Try the demo
                </button>
              </div>
            </div>
          </div>

          <div className="mt-12 overflow-hidden rounded-2xl border border-stone bg-white shadow-[0_18px_54px_-36px_rgba(42,52,32,0.36)] sm:mt-16" aria-label="Illustrative preview of the NextStep workspace">
            <div className="flex min-h-11 items-center justify-between border-b border-stone bg-taupe/70 px-4 sm:px-6">
              <span className="text-xs font-medium text-graphite">Workspace preview</span>
              <span className="inline-flex items-center gap-2 text-xs text-smoke"><span className="h-2 w-2 rounded-full bg-olive" />Example data</span>
            </div>
            <div className="grid min-h-[330px] sm:grid-cols-[190px_1fr]">
              <aside className="hidden border-r border-stone bg-[#fafaf7] p-5 sm:block">
                <div className="mb-8 flex items-center gap-2 text-sm font-semibold"><Compass className="h-4 w-4 text-olive" /> Atelier Nord</div>
                <div className="space-y-1 text-sm">
                  <div className="flex items-center gap-2 rounded-lg bg-olive px-3 py-2.5 text-white"><LayoutDashboard className="h-4 w-4" /> Overview</div>
                  <div className="flex items-center gap-2 rounded-lg px-3 py-2.5 text-smoke"><ListChecks className="h-4 w-4" /> Tasks &amp; goals</div>
                  <div className="flex items-center gap-2 rounded-lg px-3 py-2.5 text-smoke"><BookOpen className="h-4 w-4" /> Knowledge</div>
                </div>
              </aside>
              <div className="p-5 sm:p-8">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <p className="text-sm text-smoke">Atelier Nord · Founder workspace</p>
                    <h2 className="mt-1 text-2xl font-medium tracking-tight sm:text-3xl">A focused day</h2>
                  </div>
                  <span className="rounded-full bg-olive-soft px-3 py-1.5 text-xs font-medium text-olive-deep">Plan needs your review</span>
                </div>
                <div className="mt-7 grid gap-8 lg:grid-cols-[1.2fr_0.8fr]">
                  <div>
                    <div className="mb-3 flex items-center justify-between border-b border-stone pb-3">
                      <h3 className="text-sm font-semibold">Suggested priorities</h3>
                      <span className="text-xs text-smoke">Example plan</span>
                    </div>
                    <ul className="divide-y divide-stone">
                      <li className="flex items-center gap-3 py-4 text-sm">
                        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-olive-soft text-olive-deep"><Check className="h-4 w-4" /></span>
                        <span>Review customer interview notes</span>
                        <span className="ml-auto text-xs text-smoke">25 min</span>
                      </li>
                      <li className="flex items-center gap-3 py-4 text-sm">
                        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-stone text-smoke"><Circle className="h-3 w-3" /></span>
                        <span>Refine the launch checklist</span>
                        <span className="ml-auto text-xs text-smoke">40 min</span>
                      </li>
                    </ul>
                  </div>
                  <div className="border-t border-stone pt-5 lg:border-l lg:border-t-0 lg:pl-7 lg:pt-0">
                    <p className="text-sm font-semibold">Before a plan is approved</p>
                    <p className="mt-2 text-sm leading-6 text-smoke">See what the assistant suggests, adjust the priorities, then choose whether to approve.</p>
                    <div className="mt-5 flex flex-wrap gap-2">
                      <span className="rounded-full border border-stone px-3 py-1.5 text-xs text-graphite">Edit the plan</span>
                      <span className="rounded-full border border-stone px-3 py-1.5 text-xs text-graphite">Approve when ready</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section id="how-it-works" className="border-y border-stone bg-taupe/55">
          <div className="mx-auto grid max-w-7xl gap-10 px-5 py-16 sm:px-8 sm:py-20 lg:grid-cols-[0.8fr_1.2fr] lg:gap-24">
            <div>
              <h2 className="max-w-md text-3xl font-light leading-tight tracking-[-0.035em] sm:text-4xl">A useful plan stays yours to decide.</h2>
              <p className="mt-4 max-w-md text-sm leading-6 text-graphite">NextStep uses the context you provide to suggest a realistic order for the work ahead.</p>
            </div>
            <ol className="divide-y divide-stone">
              <li className="grid grid-cols-[36px_1fr] gap-4 py-5 first:pt-0">
                <span className="pt-0.5 text-sm font-medium text-olive">01</span>
                <div><h3 className="font-medium">Bring your work together</h3><p className="mt-1 text-sm leading-6 text-smoke">Keep goals, tasks, notes, and available time in one workspace.</p></div>
              </li>
              <li className="grid grid-cols-[36px_1fr] gap-4 py-5">
                <span className="pt-0.5 text-sm font-medium text-olive">02</span>
                <div><h3 className="font-medium">Review a proposed plan</h3><p className="mt-1 text-sm leading-6 text-smoke">See the suggested priorities and edit them to fit the day.</p></div>
              </li>
              <li className="grid grid-cols-[36px_1fr] gap-4 py-5 last:pb-0">
                <span className="pt-0.5 text-sm font-medium text-olive">03</span>
                <div><h3 className="font-medium">Approve what you want to do</h3><p className="mt-1 text-sm leading-6 text-smoke">Nothing becomes approved until you choose to approve it.</p></div>
              </li>
            </ol>
          </div>
        </section>

        <section className="mx-auto flex max-w-7xl flex-col gap-6 px-5 py-16 sm:px-8 sm:py-20 md:flex-row md:items-center md:justify-between">
          <div><h2 className="text-3xl font-light tracking-[-0.035em]">Start with what’s on your plate.</h2><p className="mt-2 text-sm text-smoke">Set up a workspace and shape your first plan.</p></div>
          <button type="button" onClick={onCreateAccount} className="inline-flex min-h-12 items-center justify-center gap-2 self-start rounded-full bg-olive px-6 text-sm font-medium text-white hover:bg-olive-deep md:self-auto">
            Create your workspace <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </section>
      </main>
      <footer className="border-t border-stone px-5 py-6 text-center text-xs text-smoke">NextStep · The AI proposes. You decide.</footer>
    </div>
  );
}
