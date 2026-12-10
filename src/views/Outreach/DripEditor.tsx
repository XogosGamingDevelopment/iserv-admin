// Drip Campaigns, Dec 1 2026: send a test email to any address, and edit each email's wording.
// API: POST outreach/drip/test-send { campaign, step | "all", to_email, draft? }
//      GET / PUT outreach/drip/text, POST outreach/drip/text/reset { campaign, step? }, POST outreach/drip/preview (draft)
import React, { useEffect, useRef, useState } from "react";
import { Modal } from "./crm";

const TEST_TO_KEY = "iserv-drip-test-to";
const savedTestTo = (fallback?: string) => { try { return localStorage.getItem(TEST_TO_KEY) || fallback || ""; } catch { return fallback || ""; } };
const rememberTestTo = (v: string) => { try { localStorage.setItem(TEST_TO_KEY, v); } catch { /* private mode */ } };
const looksLikeEmail = (v: string) => /^[^\s@,;<>"]+@[^\s@,;<>"]+\.[a-z]{2,}$/i.test(v.trim());

/* ---------------------------------------------------------------- test email */

export const TestSendCard: React.FC<{ axios: any; campaign: string; steps: { number: number; subject: string }[]; senderEmail?: string }> = ({ axios, campaign, steps, senderEmail }) => {
  const [to, setTo] = useState(() => savedTestTo(senderEmail));
  const [step, setStep] = useState<string>("1");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<string | null>(null);
  useEffect(() => { setStep("1"); setDone(null); }, [campaign]);
  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!looksLikeEmail(to)) return;
    setBusy(true); setDone(null);
    try {
      const res: any = await axios({ url: "outreach/drip/test-send", method: "POST", data: { campaign, step: step === "all" ? "all" : Number(step), to_email: to.trim() }, timeout: 60000 });
      rememberTestTo(to.trim());
      setDone(res?.message || "Test sent");
    } catch (err) { console.error("drip test", err); } finally { setBusy(false); }
  };
  return (
    <div className="card card-body mb-5">
      <div className="fw-bold fs-5 mb-1">Send a test email</div>
      <div className="text-muted fs-7 mb-3">Sends the email filled in with sample details (Lincoln High School, Springfield…) to the address you type, with the fox and logo on top, so you can see it in a real inbox. The subject starts with [Test]. Up to 30 test emails an hour.</div>
      <form onSubmit={send} className="d-flex flex-wrap gap-3 align-items-center">
        <input type="email" className="form-control form-control-sm w-250px" placeholder="you@example.com" value={to} onChange={(e) => setTo(e.target.value)} aria-label="Send the test to" />
        <select className="form-select form-select-sm w-auto" value={step} onChange={(e) => setStep(e.target.value)} aria-label="Which email">
          {steps.map((s) => <option key={s.number} value={String(s.number)}>Email {s.number}: {s.subject.replace(/\{\{[#/]?(\w+)[^}]*\}\}/g, "…").slice(0, 60)}</option>)}
          <option value="all">All {steps.length} emails</option>
        </select>
        <button className="btn btn-sm btn-primary" disabled={busy || !looksLikeEmail(to)}>{busy ? "Sending…" : "Send test"}</button>
        {done ? <span className="text-success fs-7">{done}. Check the inbox (and the spam folder).</span> : null}
      </form>
    </div>
  );
};

/* ---------------------------------------------------------------- wording editor */

export type TextStep = { number: number; subject: string; body: string; wait_days: number; edited: boolean; original: { subject: string; body: string; wait_days: number } };
type Draft = { subject: string; body: string; wait_days: number };

export const WordingEditor: React.FC<{ axios: any; campaign: string; campaignName: string; onClose: () => void; onSaved: () => void; senderEmail?: string; startStep?: number }> = ({ axios, campaign, campaignName, onClose, onSaved, senderEmail, startStep = 0 }) => {
  const [steps, setSteps] = useState<TextStep[] | null>(null);
  const [tags, setTags] = useState<string[]>([]);
  const [pictures, setPictures] = useState<{ name: string; caption: string }[]>([]);
  const [drafts, setDrafts] = useState<Draft[]>([]);
  const [active, setActive] = useState(startStep);
  const [saving, setSaving] = useState(false);
  const [preview, setPreview] = useState<{ subject: string; body_html: string } | null>(null);
  const [testTo, setTestTo] = useState(() => savedTestTo(senderEmail));
  const [note, setNote] = useState<string | null>(null);
  const [meta, setMeta] = useState<{ updated_at?: string | null; updated_by_email?: string | null }>({});
  const bodyRef = useRef<HTMLTextAreaElement>(null);
  const subjectRef = useRef<HTMLInputElement>(null);
  const lastField = useRef<"subject" | "body">("body");

  const load = async () => {
    try {
      const res: any = await axios({ url: "outreach/drip/text", method: "GET", params: { campaign } });
      const s: TextStep[] = res?.data?.steps ?? [];
      setSteps(s);
      setTags(res?.data?.tags ?? []);
      setPictures(res?.data?.pictures ?? []);
      setDrafts(s.map((x) => ({ subject: x.subject, body: x.body, wait_days: x.wait_days })));
      setMeta({ updated_at: res?.data?.updated_at, updated_by_email: res?.data?.updated_by_email });
    } catch (e) { console.error("drip text", e); }
  };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { load(); }, [campaign]);

  if (!steps) return <Modal size="xl" onClose={onClose} title={`Edit wording: ${campaignName}`}><div className="text-muted">Loading…</div></Modal>;

  const d = drafts[active];
  const s = steps[active];
  const changed = (i: number) => drafts[i] && (drafts[i].subject !== steps[i].subject || drafts[i].body !== steps[i].body || Number(drafts[i].wait_days) !== steps[i].wait_days);
  const anyChanged = steps.some((_x, i) => changed(i));
  const differsFromOriginal = (i: number) => drafts[i] && (drafts[i].subject !== steps[i].original.subject || drafts[i].body !== steps[i].original.body || Number(drafts[i].wait_days) !== steps[i].original.wait_days);
  const setD = (k: keyof Draft, v: string | number) => setDrafts((all) => all.map((x, i) => (i === active ? { ...x, [k]: v } : x)));

  const insertTag = (tag: string) => {
    const text = `{{${tag}}}`;
    const el = lastField.current === "subject" ? subjectRef.current : bodyRef.current;
    const key: keyof Draft = lastField.current;
    const cur = String(d[key]);
    const start = el?.selectionStart ?? cur.length;
    const end = el?.selectionEnd ?? cur.length;
    setD(key, cur.slice(0, start) + text + cur.slice(end));
    window.setTimeout(() => { if (el) { el.focus(); el.setSelectionRange(start + text.length, start + text.length); } }, 0);
  };
  // Dec 9 2026: a picture goes on a line of its own in the email ("[picture: dashboard]").
  const insertPicture = (name: string) => {
    const el = bodyRef.current;
    const cur = String(d.body);
    const at = el?.selectionStart ?? cur.length;
    const nl = cur.indexOf("\n", at);
    const lineEnd = nl === -1 ? cur.length : nl;
    const text = `\n\n[picture: ${name}]\n\n`;
    setD("body", (cur.slice(0, lineEnd) + text + cur.slice(lineEnd)).replace(/\n{3,}/g, "\n\n").trim());
    window.setTimeout(() => el?.focus(), 0);
  };
  const useOriginal = () => setDrafts((all) => all.map((x, i) => (i === active ? { ...s.original } : x)));

  const showPreview = async () => {
    try {
      const res: any = await axios({ url: "outreach/drip/preview", method: "POST", data: { campaign, step: active + 1, draft: d } });
      setPreview(res?.data?.email ?? null);
    } catch (e) { console.error("drip preview draft", e); }
  };
  const sendTest = async () => {
    if (!looksLikeEmail(testTo)) return;
    setNote(null);
    try {
      const res: any = await axios({ url: "outreach/drip/test-send", method: "POST", data: { campaign, step: active + 1, to_email: testTo.trim(), draft: d }, timeout: 60000 });
      rememberTestTo(testTo.trim());
      setNote(res?.message || "Test sent");
    } catch (e) { console.error("drip test draft", e); }
  };
  const save = async () => {
    setSaving(true);
    try {
      await axios({ url: "outreach/drip/text", method: "PUT", data: { campaign, steps: drafts.map((x) => ({ ...x, wait_days: Number(x.wait_days) })) } });
      await load();
      onSaved();
    } catch (e) { console.error("drip text save", e); } finally { setSaving(false); }
  };
  const restoreAll = async () => {
    if (!window.confirm(`Put every email in "${campaignName}" back to the original wording? Your edits to this campaign will be gone.`)) return;
    try { await axios({ url: "outreach/drip/text/reset", method: "POST", data: { campaign } }); await load(); onSaved(); } catch (e) { console.error("drip text reset", e); }
  };
  const close = () => { if (anyChanged && !window.confirm("You have unsaved changes. Close without saving?")) return; onClose(); };

  return (
    <Modal size="xl" onClose={close} title={`Edit wording: ${campaignName}`}
      subtitle={<>Changes apply to every email sent after you save, including people already partway through. {meta.updated_at ? <>Last saved {new Date(meta.updated_at).toLocaleString()}{meta.updated_by_email ? ` by ${meta.updated_by_email}` : ""}.</> : "Still the original wording."}</>}>
      <div className="d-flex flex-wrap gap-2 mb-4">
        {steps.map((x, i) => (
          <button key={x.number} type="button" className={`btn btn-sm ${i === active ? "btn-primary" : "btn-light"}`} onClick={() => { setActive(i); setPreview(null); setNote(null); }}>
            Email {x.number}{changed(i) ? " •" : ""}{differsFromOriginal(i) ? <span className="badge badge-light-warning ms-2">Edited</span> : null}
          </button>
        ))}
      </div>

      <div className="row g-3">
        <div className="col-lg-8">
          <label className="form-label fs-8 text-muted mb-1">Subject</label>
          <input ref={subjectRef} className="form-control form-control-sm mb-3" value={d.subject} onFocus={() => { lastField.current = "subject"; }} onChange={(e) => setD("subject", e.target.value)} maxLength={200} />
          {active > 0 ? (
            <div className="d-flex align-items-center gap-2 mb-3">
              <label className="fs-7 text-muted mb-0">Send</label>
              <input type="number" min={0} max={60} className="form-control form-control-sm w-80px" value={d.wait_days} onChange={(e) => setD("wait_days", e.target.value)} />
              <span className="fs-7 text-muted">days after email {active} is sent</span>
            </div>
          ) : <div className="fs-7 text-muted mb-3">Sent right away when someone is added.</div>}
          <label className="form-label fs-8 text-muted mb-1">Email</label>
          <textarea ref={bodyRef} className="form-control form-control-sm" style={{ fontFamily: "ui-monospace, Consolas, monospace", fontSize: 13, lineHeight: 1.5 }} rows={18}
            value={d.body} onFocus={() => { lastField.current = "body"; }} onChange={(e) => setD("body", e.target.value)} maxLength={8000} />
          <div className="text-muted fs-8 mt-1">Your signature, postal address and the unsubscribe line are added below every email automatically. The fox and logo go on top.</div>
        </div>
        <div className="col-lg-4">
          <div className="fw-bold fs-7 mb-1">Fill-in tags</div>
          <div className="text-muted fs-8 mb-2">Click one to put it where your cursor is. Each email fills it in with that school's, nonprofit's or city's own details.</div>
          <div className="d-flex flex-wrap gap-1 mb-4">
            {tags.map((t) => <button key={t} type="button" className="btn btn-sm btn-light py-1 px-2 fs-8" onClick={() => insertTag(t)}>{`{{${t}}}`}</button>)}
          </div>
          {pictures.length ? (
            <>
              <div className="fw-bold fs-7 mb-1">Pictures</div>
              <div className="text-muted fs-8 mb-2">Click one to add it after the line your cursor is on. It shows as <code>[picture: name]</code> on its own line; delete that line to take the picture out. Pictures appear in the formatted email, not in plain-text copies.</div>
              <div className="d-flex flex-column gap-1 mb-4">
                {pictures.map((p) => <button key={p.name} type="button" className="btn btn-sm btn-light py-1 px-2 fs-8 text-start" title={p.caption} onClick={() => insertPicture(p.name)}>{`[picture: ${p.name}]`} <span className="text-muted">{p.name === "dashboard" ? "example student dashboard + U.S. map" : p.name === "students" ? "students at a beach cleanup" : p.name === "map" ? "website screenshot: project map + list" : ""}</span></button>)}
              </div>
            </>
          ) : null}
          <div className="fw-bold fs-7 mb-1">Writing tips</div>
          <ul className="text-muted fs-8 ps-4 mb-4">
            <li>A blank line starts a new paragraph.</li>
            <li>Lines starting with "- " become a bulleted list; "1. " a numbered list.</li>
            <li>Web addresses become links.</li>
            <li><code>{"{{#if tag}}…{{/if}}"}</code> shows the text only when that detail is known. <code>{"{{#unless tag}}…{{/unless}}"}</code> shows it only when it isn't. Don't put one {"{{#if}}"} inside another.</li>
          </ul>
          <div className="fw-bold fs-7 mb-1">Try it before saving</div>
          <button type="button" className="btn btn-sm btn-light w-100 mb-2" onClick={showPreview}>Preview this email</button>
          <div className="d-flex gap-2 mb-1">
            <input type="email" className="form-control form-control-sm" placeholder="you@example.com" value={testTo} onChange={(e) => setTestTo(e.target.value)} aria-label="Send the test to" />
            <button type="button" className="btn btn-sm btn-light-primary text-nowrap" disabled={!looksLikeEmail(testTo)} onClick={sendTest}>Send test</button>
          </div>
          {note ? <div className="text-success fs-8">{note}.</div> : null}
          {differsFromOriginal(active) ? <button type="button" className="btn btn-sm btn-link text-muted px-0 mt-3" onClick={useOriginal}>Use the original wording for this email</button> : null}
        </div>
      </div>

      {preview ? (
        <div className="mt-5">
          <div className="text-muted fs-8 text-uppercase fw-bold">Subject</div>
          <div className="fw-bold fs-5 mb-2">{preview.subject}</div>
          <div className="rounded p-3" style={{ background: "#f3f4f6", color: "#111" }} dangerouslySetInnerHTML={{ __html: preview.body_html }} />
        </div>
      ) : null}

      <div className="d-flex flex-wrap gap-2 mt-5 pt-4 border-top">
        <button type="button" className="btn btn-sm btn-primary" disabled={saving || !anyChanged} onClick={save}>{saving ? "Saving…" : "Save wording"}</button>
        <button type="button" className="btn btn-sm btn-light" onClick={close}>Close</button>
        {steps.some((x) => x.edited) ? <button type="button" className="btn btn-sm btn-light-danger ms-auto" onClick={restoreAll}>Restore all original wording</button> : null}
      </div>
    </Modal>
  );
};

/** Copies the email with its formatting and the fox-and-logo picture, to paste into a Gmail message. */
export async function copyFormatted(html: string, text: string): Promise<boolean> {
  try {
    const W: any = window as any;
    if (W.ClipboardItem && navigator.clipboard?.write) {
      await navigator.clipboard.write([new W.ClipboardItem({ "text/html": new Blob([html], { type: "text/html" }), "text/plain": new Blob([text], { type: "text/plain" }) })]);
      return true;
    }
  } catch { /* fall through */ }
  try { await navigator.clipboard?.writeText(text); } catch { /* ignore */ }
  return false;
}
