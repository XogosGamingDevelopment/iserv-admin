// Drip Campaigns, Dec 1 2026: "Automatic sending" card. Send through Amazon SES for now (capped, stops itself if the
// shared SES account's complaint/bounce rates climb) or through Gmail once office@iservapp.org is connected with a Google
// service account; switch automatic sending on/off, send a few now, and see the last run / last error.
// API: GET/PUT outreach/drip/auto ({ enabled } / { send_via }), POST/DELETE outreach/drip/auto/key (Super Admin), POST outreach/drip/auto/run-now
// ({ max } = "Send 10 now"; { all: true } = "Send all due now", which carries on in the background while this card follows it)
import React, { useCallback, useEffect, useRef, useState } from "react";

type AutoStatus = {
  running?: boolean; connected: boolean; key_unreadable: boolean; service_account: string | null; sender: string; connected_at: string | null;
  enabled: boolean; window: string; in_window: boolean; last_run_at: string | null; last_sent: number | null;
  last_error: string | null; last_error_at: string | null; paused_until: string | null;
  daily_limit: number; sent_today: number; due_now: number; has_postal_address: boolean; scope: string;
  send_via: "ses" | "gmail"; ready: boolean; from: string | null; ses_max_daily: number; effective_limit: number;
  ses_health: null | { ok: boolean; reason: string | null; complaint_rate: number | null; bounce_rate: number | null; attempts_7d: number; stop_complaint: number; stop_bounce: number };
};
const pct = (x?: number | null) => (x == null ? "—" : `${(x * 100).toFixed(2)}%`);
const when = (iso?: string | null) => (iso ? new Date(iso).toLocaleString(undefined, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }) : "—");

const DripAutoSend: React.FC<{ axios: any; onChange?: () => void }> = ({ axios, onChange }) => {
  const [st, setSt] = useState<AutoStatus | null>(null);
  const [busy, setBusy] = useState(false);
  const [showSetup, setShowSetup] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const load = useCallback(async () => {
    try { const res: any = await axios({ url: "outreach/drip/auto", method: "GET" }); setSt(res?.data ?? null); } catch (e) { console.error("drip auto", e); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => { load(); }, [load]);

  // While emails are going out, refresh the counts every few seconds; when the run ends, refresh the rest of the page.
  const running = !!st?.running;
  const wasRunning = useRef(false);
  useEffect(() => {
    if (!running) {
      if (wasRunning.current) { wasRunning.current = false; setNote(null); onChange?.(); }
      return;
    }
    wasRunning.current = true;
    const t = window.setInterval(load, 4000);
    return () => window.clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [running, load]);

  const act = async (fn: () => Promise<any>) => {
    setBusy(true); setNote(null);
    try { const res: any = await fn(); if (res?.data && "connected" in res.data) setSt(res.data); else if (res?.data?.status) setSt(res.data.status); else await load(); if (res?.message) setNote(res.message); onChange?.(); }
    catch (e) { console.error("drip auto action", e); await load(); }
    finally { setBusy(false); }
  };
  const upload = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => act(() => axios({ url: "outreach/drip/auto/key", method: "POST", data: { key_json: String(reader.result || "") }, timeout: 60000 }));
    reader.readAsText(file);
  };

  if (!st) return null;
  const leftToday = Math.max(0, st.effective_limit - st.sent_today);
  const sendable = Math.min(st.due_now, leftToday);
  const sendAll = () => {
    const rest = st.due_now - sendable;
    const msg = `Send ${rest ? "" : "all "}${sendable.toLocaleString()} due email${sendable === 1 ? "" : "s"} right now, from every campaign?`
      + (rest ? `\n\n${st.due_now.toLocaleString()} are due, but only ${leftToday.toLocaleString()} more can go out today (limit ${st.effective_limit.toLocaleString()} a day). The other ${rest.toLocaleString()} stay due for another day.` : "");
    if (window.confirm(msg)) act(() => axios({ url: "outreach/drip/auto/run-now", method: "POST", data: { all: true }, timeout: 60000 }));
  };
  return (
    <div className="card card-body mb-5">
      <div className="d-flex flex-wrap gap-3 align-items-center">
        <div>
          <div className="fw-bold fs-5">Automatic sending</div>
          <div className="text-muted fs-7">
            {st.ready ? <>Sends due emails from <b>{st.from}</b> through <b>{st.send_via === "ses" ? "Amazon SES" : "Gmail"}</b> {st.window}, spread through the day, up to {st.effective_limit.toLocaleString()} a day, and marks them sent.</>
              : <>Gmail is picked but not connected. Connect it below, or send through Amazon SES for now.</>}
          </div>
        </div>
        <div className="ms-auto d-flex flex-wrap gap-2 align-items-center">
          <select className="form-select form-select-sm w-auto" value={st.send_via} disabled={busy} aria-label="Send through"
            onChange={(e) => { const v = e.target.value; if (v === "gmail" && !st.connected) { setShowSetup(true); setNote("Connect Gmail first: follow the setup steps below."); return; } act(() => axios({ url: "outreach/drip/auto", method: "PUT", data: { send_via: v } })); }}>
            <option value="ses">Send through Amazon SES (for now)</option>
            <option value="gmail">Send through Gmail{st.connected ? "" : " (set up first)"}</option>
          </select>
          {st.send_via === "gmail" ? (st.connected ? <span className="badge badge-light-success">Gmail connected</span> : <span className="badge badge-light-warning">Not connected</span>) : null}
          {st.ready ? (
            <label className="form-check form-switch form-check-custom mb-0">
              <input className="form-check-input" type="checkbox" checked={st.enabled} disabled={busy}
                onChange={(e) => { const on = e.target.checked; if (on && !window.confirm(`Switch automatic sending on? Due emails will go out from ${st.from} through ${st.send_via === "ses" ? "Amazon SES" : "Gmail"} ${st.window}, up to ${st.effective_limit} a day.`)) return; act(() => axios({ url: "outreach/drip/auto", method: "PUT", data: { enabled: on } })); }} />
              <span className="form-check-label fw-semibold">{st.enabled ? "On" : "Off"}</span>
            </label>
          ) : null}
        </div>
      </div>

      {st.ready ? (
        <div className="d-flex flex-wrap gap-4 mt-4 fs-7">
          <div><span className="text-muted">Sent today:</span> <b>{st.sent_today.toLocaleString()}</b> of {st.effective_limit.toLocaleString()}</div>
          <div><span className="text-muted">Due now (all campaigns):</span> <b>{st.due_now.toLocaleString()}</b></div>
          <div><span className="text-muted">Last run:</span> {when(st.last_run_at)}{st.last_sent ? ` (${st.last_sent} sent)` : ""}</div>
          <div><span className="text-muted">Right now:</span> {running ? "sending…" : st.enabled ? (st.paused_until ? `paused until ${when(st.paused_until)}` : st.in_window ? "sending hours" : "outside sending hours") : "switched off"}</div>
          <div className="ms-auto d-flex gap-2">
            <button className="btn btn-sm btn-light-primary" disabled={busy || running || !st.due_now} onClick={() => { if (window.confirm("Send up to 10 due emails right now (counts toward today's limit)?")) act(() => axios({ url: "outreach/drip/auto/run-now", method: "POST", data: { max: 10 }, timeout: 180000 })); }}>Send 10 now</button>
            <button className="btn btn-sm btn-primary" disabled={busy || running || !sendable} onClick={sendAll}
              title={st.due_now && !leftToday ? "Today's limit is reached" : "Send every due email, up to today's limit"}>{running ? "Sending…" : "Send all due now"}</button>
            <button className="btn btn-sm btn-light" onClick={() => setShowSetup((v) => !v)}>{showSetup ? "Hide Gmail setup" : st.connected ? "Gmail setup" : "Move to Gmail"}</button>
          </div>
        </div>
      ) : null}
      {st.send_via === "ses" && st.ses_health ? (
        <div className={`mt-3 p-3 rounded fs-7 ${st.ses_health.ok ? "bg-light-warning" : "bg-light-danger"}`}>
          <b>Amazon SES is shared</b> with iServ's sign-up and password emails and your other sites. If AWS pauses it, nobody can sign up or reset a password.
          So campaign emails through SES are capped at <b>{st.ses_max_daily} a day</b>{st.daily_limit > st.ses_max_daily ? ` (your daily limit is ${st.daily_limit.toLocaleString()}; the rest needs Gmail)` : ""},
          and sending stops by itself if the whole account's complaints reach {pct(st.ses_health.stop_complaint)} or bounces reach {pct(st.ses_health.stop_bounce)}.
          <div className="mt-1">Last 7 days, whole account: complaints <b>{pct(st.ses_health.complaint_rate)}</b>, bounces <b>{pct(st.ses_health.bounce_rate)}</b> of {st.ses_health.attempts_7d.toLocaleString()} emails.
            {st.ses_health.ok ? " OK to send." : <> <b>Not sending:</b> {st.ses_health.reason}</>}</div>
          <div className="mt-1 text-muted">These emails come from {st.from} and replies go there, but they won't show in its Sent folder. Move to Gmail when you can.</div>
        </div>
      ) : null}
      {!st.has_postal_address ? <div className="mt-3 p-3 rounded bg-light-danger fs-7">Add your postal address under Sender details: automatic sending won't start without it.</div> : null}
      {st.key_unreadable ? <div className="mt-3 p-3 rounded bg-light-danger fs-7">The saved key can't be read any more (the server's secret changed). Upload the key file again.</div> : null}
      {st.last_error ? <div className="mt-3 p-3 rounded bg-light-danger fs-7"><b>Last problem ({when(st.last_error_at)}):</b> {st.last_error}</div> : null}
      {note ? <div className="mt-3 text-success fs-7">{note}</div> : null}

      {showSetup ? (
        <div className="mt-4 p-4 rounded" style={{ background: "rgba(13,148,136,.06)", border: "1px solid rgba(13,148,136,.25)" }}>
          <div className="fw-bold mb-2">Move to Gmail: one-time setup (about 15 minutes, as your Google Workspace admin)</div>
          <ol className="fs-7 mb-3 ps-5">
            <li>Go to <a href="https://console.cloud.google.com/" target="_blank" rel="noopener noreferrer">console.cloud.google.com</a> and create a project, e.g. "iServ Mail".</li>
            <li><b>APIs & Services → Library</b>: search <b>Gmail API</b> and click <b>Enable</b>.</li>
            <li><b>IAM & Admin → Service accounts → Create service account</b> (name it "iserv-drip-sender"; it needs no roles). Open it → <b>Keys → Add key → Create new key → JSON</b>. A .json file downloads. Keep it private.
              <div className="text-muted">If Google says key creation is blocked: <b>IAM & Admin → Organization policies → "Disable service account key creation"</b> → turn it off for this project, then try again.</div></li>
            <li>On the service account's <b>Details</b> tab, copy its <b>Unique ID</b> (a long number).</li>
            <li>Go to <a href="https://admin.google.com/" target="_blank" rel="noopener noreferrer">admin.google.com</a> → <b>Security → Access and data control → API controls → Manage Domain Wide Delegation → Add new</b>. Paste the Unique ID as the Client ID, and this as the only scope: <code>{st.scope}</code>. Click <b>Authorize</b>. This lets iServ <i>send</i> as {st.sender} (it can't read the inbox).</li>
            <li>Upload the .json file here. iServ checks it with Google right away (if it says delegation isn't allowed yet, wait a few minutes and try again). Once it's connected, campaign emails move from Amazon SES to Gmail by themselves.</li>
            <li>Send yourself a test from a campaign tab: it now goes out through Gmail from {st.sender}, the same way the real emails will.</li>
          </ol>
          <div className="d-flex flex-wrap gap-2 align-items-center">
            <input ref={fileRef} type="file" accept=".json,application/json" className="d-none" onChange={(e) => { const f = e.target.files?.[0]; if (f) upload(f); e.target.value = ""; }} />
            <button className="btn btn-sm btn-primary" disabled={busy} onClick={() => fileRef.current?.click()}>{busy ? "Checking with Google…" : st.connected ? "Upload a new key file" : "Upload the key file"}</button>
            {st.connected ? <span className="text-muted fs-8">Service account: {st.service_account} · connected {when(st.connected_at)}</span> : null}
            {st.connected ? <button className="btn btn-sm btn-light-danger ms-auto" disabled={busy} onClick={() => { if (window.confirm("Disconnect the Gmail sender? Automatic sending will switch off, and emails go back to Amazon SES if you switch it on again.")) act(() => axios({ url: "outreach/drip/auto/key", method: "DELETE" })); }}>Disconnect</button> : null}
          </div>
          <div className="text-muted fs-8 mt-2">Only the Super Admin can upload or remove the key. It's stored encrypted and never shown again.</div>
        </div>
      ) : null}
    </div>
  );
};

export default DripAutoSend;
