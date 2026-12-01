// Drip Campaigns, Dec 1 2026: "Sent history". One row per "Mark sent" batch; a batch of one shows who it went to.
// "See who" lists every email in a batch. Test emails are listed separately below.
// campaign "" = every campaign (the Email History page, which also passes from / to dates).
// API: GET outreach/drip/history?campaign=&page=, GET outreach/drip/history/batch?campaign=&sent_at=
import React, { useEffect, useState } from "react";
import { Modal } from "./crm";

type Batch = {
  sent_at: string; campaign?: string; campaign_name?: string; count: number; by: string | null; steps: { number: number | null; count: number }[];
  single: { to_name: string | null; to_email: string | null; target_name: string | null; place: string | null; subject: string | null } | null;
};
type TestRow = { sent_at: string; campaign_name?: string; steps: number[]; to_email: string; draft: boolean; by: string | null };
type BatchEmail = { step: number | null; to_name: string | null; to_email: string | null; target_name: string; place: string; subject: string | null };

const when = (iso: string) => new Date(iso).toLocaleString(undefined, { month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit" });
const stepsText = (steps: { number: number | null; count: number }[], one: boolean) =>
  steps.map((s) => (one ? `Email ${s.number ?? "?"}` : `Email ${s.number ?? "?"} × ${s.count.toLocaleString()}`)).join(" · ");

const DripHistory: React.FC<{ axios: any; campaign: string; campaignName?: string; refreshKey: number; dailyLimit?: number; from?: string; to?: string; title?: string; pageSize?: number }> = ({ axios, campaign, campaignName, refreshKey, dailyLimit, from, to, title = "Sent history", pageSize = 20 }) => {
  const allCampaigns = !campaign;
  const [batches, setBatches] = useState<Batch[] | null>(null);
  const [total, setTotal] = useState(0);
  const [totalEmails, setTotalEmails] = useState(0);
  const [page, setPage] = useState(1);
  const [tests, setTests] = useState<TestRow[]>([]);
  const [sentToday, setSentToday] = useState(0);
  const [open, setOpen] = useState<Batch | null>(null);
  const [emails, setEmails] = useState<BatchEmail[] | null>(null);
  const LIMIT = pageSize;

  useEffect(() => { setPage(1); }, [campaign, from, to]);
  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const res: any = await axios({ url: "outreach/drip/history", method: "GET", params: { campaign: campaign || "all", page, limit: LIMIT, from: from || undefined, to: to || undefined } });
        if (!alive) return;
        setBatches(res?.data?.batches ?? []);
        setTotal(res?.data?.total ?? 0);
        setTotalEmails(res?.data?.total_emails ?? 0);
        setTests(res?.data?.tests ?? []);
        setSentToday(res?.data?.sent_today ?? 0);
      } catch (e) { console.error("drip history", e); if (alive) setBatches([]); }
    })();
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [campaign, page, refreshKey, from, to]);

  const openBatch = async (b: Batch) => {
    setOpen(b); setEmails(null);
    try {
      const res: any = await axios({ url: "outreach/drip/history/batch", method: "GET", params: { campaign: b.campaign || campaign, sent_at: b.sent_at }, timeout: 60000 });
      setEmails(res?.data?.emails ?? []);
    } catch (e) { console.error("drip batch", e); setEmails([]); }
  };
  const pages = Math.max(1, Math.ceil(total / LIMIT));

  return (
    <div className="card card-body mb-5">
      <div className="d-flex flex-wrap gap-3 align-items-center mb-3">
        <div>
          <div className="fw-bold fs-5">{title}</div>
          <div className="text-muted fs-7">
            {totalEmails.toLocaleString()} email{totalEmails === 1 ? "" : "s"} marked sent in {total.toLocaleString()} batch{total === 1 ? "" : "es"} · Sent today, all campaigns: {sentToday.toLocaleString()}{dailyLimit ? ` (your daily limit is ${dailyLimit.toLocaleString()} per campaign)` : ""}
          </div>
        </div>
      </div>
      {batches === null ? <div className="text-muted fs-7">Loading…</div> : !batches.length ? (
        <div className="text-muted fs-7">Nothing marked sent yet. Emails show up here after you click <i>Mark sent</i> in Due now.</div>
      ) : (
        <>
          <div className="table-responsive">
            <table className="table table-sm table-row-dashed align-middle fs-7 mb-0">
              <thead><tr className="fw-bold text-muted"><th>Sent</th>{allCampaigns ? <th>Campaign</th> : null}<th>Emails</th><th>Which email</th><th>Marked by</th><th></th></tr></thead>
              <tbody>
                {batches.map((b) => (
                  <tr key={b.sent_at}>
                    <td className="text-nowrap">{when(b.sent_at)}</td>
                    {allCampaigns ? <td className="fs-8">{b.campaign_name || b.campaign}</td> : null}
                    <td>
                      {b.single ? (
                        <>
                          <div className="fw-semibold">{b.single.to_name || b.single.to_email || "1 email"}</div>
                          <div className="text-muted fs-8">{[b.single.to_name ? b.single.to_email : null, b.single.target_name, b.single.place].filter(Boolean).join(" · ")}</div>
                        </>
                      ) : <span className="fw-bold">{b.count.toLocaleString()} emails</span>}
                    </td>
                    <td>{stepsText(b.steps, !!b.single)}{b.single?.subject ? <div className="text-muted fs-8">{b.single.subject}</div> : null}</td>
                    <td className="text-muted">{b.by || "—"}</td>
                    <td className="text-end">{b.single ? null : <button className="btn btn-sm btn-light" onClick={() => openBatch(b)}>See who</button>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {pages > 1 ? (
            <div className="d-flex justify-content-between align-items-center mt-3">
              <span className="text-muted fs-7">Page {page} of {pages}</span>
              <div className="btn-group btn-group-sm">
                <button className="btn btn-light" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>Newer</button>
                <button className="btn btn-light" disabled={page >= pages} onClick={() => setPage((p) => p + 1)}>Older</button>
              </div>
            </div>
          ) : null}
        </>
      )}

      {tests.length ? (
        <details className="mt-4">
          <summary className="fs-7 fw-semibold text-muted" style={{ cursor: "pointer" }}>Test emails ({tests.length}{tests.length >= 20 ? ", most recent" : ""})</summary>
          <table className="table table-sm table-row-dashed align-middle fs-8 mb-0 mt-2">
            <tbody>
              {tests.map((t, i) => (
                <tr key={`${t.sent_at}-${i}`}>
                  <td className="text-nowrap">{when(t.sent_at)}</td>
                  {allCampaigns ? <td>{t.campaign_name}</td> : null}
                  <td>To {t.to_email}</td>
                  <td>{t.steps.length > 1 ? `All ${t.steps.length} emails` : `Email ${t.steps[0]}`}{t.draft ? " (unsaved wording)" : ""}</td>
                  <td className="text-muted">{t.by || ""}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </details>
      ) : null}

      {open ? (
        <Modal size="xl" onClose={() => setOpen(null)} title={`${open.campaign_name || campaignName || "Campaign"}: ${open.count.toLocaleString()} emails`} subtitle={`Marked sent ${when(open.sent_at)}${open.by ? ` by ${open.by}` : ""} · ${stepsText(open.steps, false)}`}>
          {emails === null ? <div className="text-muted">Loading…</div> : (
            <div className="table-responsive" style={{ maxHeight: 560, overflowY: "auto" }}>
              <table className="table table-sm table-row-dashed align-middle fs-7 mb-0">
                <thead><tr className="fw-bold text-muted"><th>To</th><th>Where</th><th>Email</th><th>Subject</th></tr></thead>
                <tbody>
                  {emails.map((e, i) => (
                    <tr key={i}>
                      <td><div className="fw-semibold">{e.to_name || e.to_email}</div>{e.to_name ? <div className="text-muted fs-8">{e.to_email}</div> : null}</td>
                      <td>{e.target_name}<div className="text-muted fs-8">{e.place}</div></td>
                      <td className="text-nowrap">Email {e.step ?? "?"}</td>
                      <td className="text-muted">{e.subject}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Modal>
      ) : null}
    </div>
  );
};

export default DripHistory;
