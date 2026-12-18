import { useEffect, useState } from "react";
import { api, type TelegramStatus, type TelegramPrefs } from "../api/client";
import type { Founder } from "../types";
import { Button, Card, SectionTitle } from "./ui";

export function TelegramPanel({ founder }: { founder: Founder | null }) {
  const [status, setStatus] = useState<TelegramStatus>();
  const [prefs, setPrefs] = useState<TelegramPrefs | null>(null);
  const [link, setLink] = useState<{ code: string; expires: number }>();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const id = founder?.id;

  async function run(action: () => Promise<void>) {
    setBusy(true);
    setError("");
    setMessage("");
    try { await action(); }
    catch (err) { setError(err instanceof Error ? err.message : "Please retry."); }
    finally { setBusy(false); }
  }

  async function refresh() {
    if (!id) return;
    const data = await api.telegram(id);
    setStatus(data);
    setPrefs(data.preferences);
    if (data.preferences) setLink(undefined);
  }

  useEffect(() => { void run(refresh); }, [id]);
  useEffect(() => {
    if (!link) return;
    const timer = window.setTimeout(() => {
      setLink(undefined);
      setMessage("Code expired. Refresh the connection status before requesting another.");
    }, link.expires * 1000 - Date.now());
    return () => window.clearTimeout(timer);
  }, [link]);

  return <Card className="mt-6 space-y-4">
    <SectionTitle>Telegram assistant</SectionTitle>
    {!founder ? <p>Create or select a workspace first.</p> : <>
      <p className="text-sm">Workspace: <strong>{founder.business_name}</strong>. Use the workspace selector to change profiles.</p>
      {busy && <p role="status">Updating connection...</p>}
      {error && <p role="alert" className="text-red-700">{error}</p>}
      {message && <p role="status">{message}</p>}
      {status && <p>{prefs ? "Connected" : "Disconnected"}{!status.enabled && " - Telegram is not configured on this server."}</p>}
      <details className="text-sm text-graphite">
        <summary className="cursor-pointer font-medium">How to connect</summary>
        <p className="mt-2">Click "Open Telegram" below — it opens your NextStep bot and connects this
          workspace automatically. You can also send the code manually in a private chat with
          {status?.username ? <a className="underline" href={`https://t.me/${status.username}`} target="_blank" rel="noreferrer"> @{status.username}</a> : " the bot identified by your administrator"}.
          Refresh status here after connecting. Disconnect before switching the chat to another workspace.</p>
      </details>
      {status?.enabled && !prefs && !link && <Button disabled={busy} onClick={() => run(async () => {
        setLink(await api.linkTelegram(founder.id));
      })}>Connect Telegram</Button>}
      {link && <div className="space-y-3 rounded-input bg-taupe p-4 text-sm">
        <p>This single-use code expires in five minutes.</p>
        {status?.username &&
          <a className="inline-block rounded-input bg-olive px-4 py-2 font-medium text-eggshell hover:bg-olive-deep"
            href={`https://t.me/${status.username}?start=${encodeURIComponent(link.code)}`}
            target="_blank" rel="noreferrer">
            Open Telegram to connect
          </a>}
        <p className="text-graphite">Or send this command manually to @{status?.username ?? "your bot"}:</p>
        <code className="block select-all break-all">/start {link.code}</code>
      </div>}
      {prefs && <div className="space-y-3">
        <p className="text-sm">{status?.scheduler ? "Delivery requires an external scheduler. Clear a time to disable it." : "Scheduling is unavailable on this server."}</p>
        <label className="block text-sm">Timezone (IANA)
          <input className="ns-input" value={prefs.timezone} placeholder="Africa/Addis_Ababa"
            onChange={e => setPrefs({ ...prefs, timezone: e.target.value })} />
        </label>
        <div className="grid gap-4 sm:grid-cols-2">
          {(["daily", "reminder"] as const).map(key => <label key={key} className="text-sm">
            {key === "daily" ? "Daily priorities" : "Approved plan reminder"}
            <input className="ns-input" type="time" value={prefs[key] ?? ""}
              onChange={e => setPrefs({ ...prefs, [key]: e.target.value || null })} />
          </label>)}
        </div>
        <Button disabled={busy} onClick={() => run(async () => {
          setPrefs(await api.saveTelegram(founder.id, prefs));
          setMessage("Notification preferences saved.");
        })}>Save preferences</Button>
      </div>}
      <div className="flex flex-wrap gap-2">
        <Button variant="secondary" disabled={busy} onClick={() => run(refresh)}>Refresh status</Button>
        {(link || prefs) && <Button variant="danger" disabled={busy} onClick={() => run(async () => {
          await api.disconnectTelegram(founder.id);
          setLink(undefined);
          await refresh();
          setMessage("Telegram disconnected. Pending codes revoked.");
        })}>{prefs ? "Disconnect Telegram" : "Cancel connection"}</Button>}
      </div>
    </>}
  </Card>;
}