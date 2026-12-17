import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { api, setCsrf } from "./api/client";

export function AuthGate({ children }: { children: ReactNode }) {
  const [checking, setChecking] = useState(true);
  const [email, setEmail] = useState("");
  const [register, setRegister] = useState(false);
  const [busy, setBusy] = useState(false);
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
    api.me().then(data => { if (active) session(data); })
      .catch(err => { if (active && err.status !== 401) setError("Cannot reach NextStep. Please retry."); })
      .finally(() => { if (active) setChecking(false); });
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

  if (checking) return <p role="status" className="p-10">Checking your session...</p>;
  if (email) return <>
    <form onSubmit={submit} className="flex flex-wrap items-center justify-end gap-3 px-5 pt-20 text-sm md:ml-64 md:pt-4">
      {error && <span role="alert">{error}</span>}
      <span className="truncate text-smoke">{email}</span>
      <button disabled={busy} className="rounded-full border border-stone px-4 py-2">Sign out</button>
    </form>
    {children}
  </>;

  return <main className="grid min-h-screen place-items-center bg-taupe px-5">
    <form onSubmit={submit} className="ns-card w-full max-w-md space-y-5 bg-eggshell p-8">
      <p className="font-mono text-xs uppercase tracking-widest text-violet">NextStep / Founder workspace</p>
      <h1 className="text-3xl font-semibold tracking-tight">{register ? "Create your account" : "Welcome back"}</h1>
      <label className="block text-sm">Email
        <input className="ns-input mt-2" name="email" type="email" autoComplete="username" required />
      </label>
      <label className="block text-sm">Password
        <input className="ns-input mt-2" name="password" type="password" required minLength={12} maxLength={128}
          autoComplete={register ? "new-password" : "current-password"} />
      </label>
      {register && <p className="text-sm text-graphite">Use 12 to 128 characters. You can load a private demo after registration.</p>}
      {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
      <button disabled={busy} className="w-full rounded-full bg-ink py-3 text-eggshell disabled:opacity-50">
        {busy ? "Please wait..." : register ? "Create account" : "Sign in"}
      </button>
      <button type="button" disabled={busy} className="w-full text-sm text-violet"
        onClick={() => { setRegister(!register); setError(""); }}>
        {register ? "Already registered? Sign in" : "Create an account"}
      </button>
    </form>
  </main>;
}
