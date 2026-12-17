import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { api, setCsrf } from "./api/client";
import { LandingPage } from "./pages/LandingPage";
import { ArrowLeft, Compass } from "lucide-react";

const DEMO_CREDENTIALS = {
  email: "demo@nextstep.example.com",
  password: "NextStepDemo2026!",
};

export function AuthGate({ children }: { children: ReactNode }) {
  const [email, setEmail] = useState("");
  const [register, setRegister] = useState(false);
  const [authOpen, setAuthOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [demoBusy, setDemoBusy] = useState(false);
  const [error, setError] = useState("");

  function session(data?: { email: string; csrf: string }) {
    setCsrf(data?.csrf ?? "");
    setEmail(data?.email ?? "");
  }

  useEffect(() => {
    let active = true;
    const expired = () => session();
    const reload = (event: StorageEvent) => {
      if (event.key === "nextstep-auth-change") window.location.reload();
    };
    window.addEventListener("storage", reload);
    window.addEventListener("session-expired", expired);
    api.me().then(data => { if (active) session(data); }).catch(() => {
      // The landing page stays available when the local API is stopped.
      // Sign-in and registration show their own actionable request errors.
    });
    return () => {
      active = false;
      window.removeEventListener("storage", reload);
      window.removeEventListener("session-expired", expired);
    };
  }, []);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setBusy(true);
    setError("");
    try {
      if (email) {
        await api.logout();
        session();
        setRegister(false);
      } else {
        session(await api.authenticate(register, String(form.get("email")), String(form.get("password"))));
      }
      try { localStorage.setItem("nextstep-auth-change", String(Date.now())); } catch { /* storage disabled */ }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Please try again.");
    } finally {
      setBusy(false);
    }
  }

  async function enterDemo() {
    setAuthOpen(true);
    setRegister(false);
    setDemoBusy(true);
    setError("");
    try {
      session(await api.authenticate(false, DEMO_CREDENTIALS.email, DEMO_CREDENTIALS.password));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to open the demo workspace.");
    } finally {
      setDemoBusy(false);
    }
  }

  if (email) return <>
    <form onSubmit={submit} className="flex flex-wrap items-center justify-end gap-3 px-5 pt-20 text-sm md:ml-64 md:pt-4">
      {error && <span role="alert">{error}</span>}
      <span className="truncate text-smoke">{email}</span>
      <button disabled={busy} className="rounded-full border border-stone px-4 py-2">Sign out</button>
    </form>
    {children}
  </>;

  if (!authOpen) {
    return <LandingPage
      onSignIn={() => { setAuthOpen(true); setRegister(false); setError(""); }}
      onCreateAccount={() => { setAuthOpen(true); setRegister(true); setError(""); }}
      onTryDemo={enterDemo}
    />;
  }

  return <main className="relative grid min-h-screen place-items-center bg-[#f7f8f4] px-5 py-12">
    <button type="button" disabled={busy || demoBusy} onClick={() => { setAuthOpen(false); setError(""); }} className="absolute left-5 top-5 inline-flex min-h-11 items-center gap-2 rounded-full px-3 text-sm text-graphite hover:bg-olive-soft hover:text-olive-deep sm:left-8 sm:top-8">
      <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Back to NextStep
    </button>
    <form onSubmit={submit} className="w-full max-w-md rounded-2xl border border-stone bg-eggshell p-6 sm:p-9">
      <div className="mb-8 flex h-10 w-10 items-center justify-center rounded-full bg-olive text-white"><Compass className="h-5 w-5" aria-hidden="true" /></div>
      <p className="text-sm font-medium text-olive-deep">NextStep workspace</p>
      <h1 className="mt-2 text-3xl font-light tracking-tight">{register ? "Create your account" : "Welcome back"}</h1>
      <p className="mt-2 text-sm leading-6 text-smoke">{register ? "Your founder workspace starts with an account." : "Sign in to continue to your workspace."}</p>
      <label className="mt-7 block text-sm font-medium text-graphite">Email
        <input className="ns-input mt-2" name="email" type="email" autoComplete="username" required />
      </label>
      <label className="mt-5 block text-sm font-medium text-graphite">Password
        <input className="ns-input mt-2" name="password" type="password" required minLength={12} maxLength={128}
          autoComplete={register ? "new-password" : "current-password"} />
      </label>
      {register && <p className="mt-3 text-sm leading-6 text-graphite">Use 12 to 128 characters. You can load a private demo after registration.</p>}
      {error && <p role="alert" className="mt-4 rounded-lg bg-[#fbe9e6] px-3 py-2 text-sm text-[#8c2f20]">{error}</p>}
      <button disabled={busy || demoBusy} aria-busy={busy} className="mt-7 inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-olive px-5 text-sm font-medium text-white hover:bg-olive-deep disabled:opacity-60">
        {busy && <span className="ns-spinner" aria-hidden="true" />}
        {busy ? "Please wait…" : register ? "Create account" : "Sign in"}
      </button>
      <p className="mt-5 text-center text-sm text-smoke">
        {register ? "Already registered?" : "New to NextStep?"}{" "}
        <button type="button" disabled={busy || demoBusy} className="min-h-11 px-1 font-medium text-olive-deep underline decoration-olive/40 underline-offset-4 hover:decoration-olive"
          onClick={() => { setRegister(!register); setError(""); }}>
          {register ? "Sign in" : "Create an account"}
        </button>
      </p>
      <button type="button" onClick={enterDemo} disabled={busy || demoBusy} aria-busy={demoBusy} className="mt-3 inline-flex min-h-11 w-full items-center justify-center rounded-full border border-stone px-4 text-sm font-medium text-olive-deep hover:bg-olive-soft disabled:opacity-60">
        {demoBusy && <span className="ns-spinner mr-2" aria-hidden="true" />}
        {demoBusy ? "Opening demo workspace…" : "Try the demo workspace"}
      </button>
    </form>
  </main>;
}
