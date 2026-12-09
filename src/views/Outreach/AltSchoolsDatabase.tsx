// Private & Alternative Schools Database (Dec 1, 2026): the non-public twin of the Schools Database. Private and
// religious schools, Montessori, microschools, hybrid schools, homeschool co-ops and private online schools.
// Click one for a pop-up with its details and contacts, outreach status, the private & alternative schools campaign,
// notes and the contact log.
// API: GET outreach/alt-schools, GET outreach/alt-schools/facets, GET outreach/details/alt_school/:id,
// PATCH outreach/alt-schools/:id, POST outreach/contacts, POST outreach/drip/enroll.
import React, { useCallback, useEffect, useState } from "react";
import useAxios from "../../hooks/useAxios";
import { PageToolbar } from "../common";
import ContentLoader from "../common/ContentLoader";
import {
  CampaignPanel, Contact, ContactLog, Drip, DripChip, Enrollment, Field, Modal, SCHOOL_STATUSES, STATES, STATUS_HINT,
  fmtDate, href, label, statusBadge,
} from "./crm";

export const ALT_KIND_LABEL: Record<string, string> = {
  private: "Private school", montessori: "Montessori", microschool: "Microschool", hybrid: "Hybrid / university-model",
  homeschool_coop: "Homeschool co-op", online_private: "Private online school", charter: "Charter school", other: "Other",
};
const KINDS = Object.keys(ALT_KIND_LABEL);

type AltSchool = {
  _id: string; name: string; kind: string; affiliation?: string | null; faith_based?: boolean; grades?: string | null; serves_high_school?: boolean; enrollment?: number | null;
  address?: string | null; city?: string | null; county?: string | null; state: string; zip?: string | null; phone?: string | null; website?: string | null;
  contact_name?: string | null; contact_title?: string | null; contact_email?: string | null; contact_source_url?: string | null;
  admin2_name?: string | null; admin2_title?: string | null; admin2_email?: string | null; admin2_source_url?: string | null;
  efa_participating?: boolean | null; accreditation?: string | null; checked?: boolean; research_notes?: string | null; source?: string | null;
  outreach_status: string; contacted_at?: string | null; notes?: string | null;
  contact_count?: number; last_contact_at?: string | null; drip?: Drip;
};

const Person = ({ role, name, email, source }: { role: string; name?: string | null; email?: string | null; source?: string | null }) =>
  name || email ? (
    <div className="mb-3">
      <div className="text-muted fs-8 text-uppercase fw-bold">{role}</div>
      <div className="fw-semibold">{name || "—"}</div>
      {email ? <a href={`mailto:${email}`} className="fs-7">{email}</a> : <span className="text-muted fs-7">No email posted</span>}
      {source ? <> · <a href={source} target="_blank" rel="noopener noreferrer" className="fs-8">source</a></> : null}
    </div>
  ) : null;

/* ---------------------------------------------------------------- pop-up */

export const AltSchoolPopup: React.FC<{ id: string; onClose: (changed: boolean) => void }> = ({ id, onClose }) => {
  const axios = useAxios();
  const [school, setSchool] = useState<AltSchool | null>(null);
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [enrollments, setEnrollments] = useState<Enrollment[]>([]);
  const [people, setPeople] = useState<{ email: string; name: string | null; role: string }[]>([]);
  const [notes, setNotes] = useState("");
  const [changed, setChanged] = useState(false);

  const load = useCallback(async () => {
    try {
      const res: any = await axios({ url: `outreach/details/alt_school/${id}`, method: "GET" });
      const d = res?.data;
      if (!d) return;
      setSchool(d.record); setContacts(d.contacts ?? []); setEnrollments(d.enrollments ?? []); setPeople(d.people ?? []);
      setNotes(d.record?.notes ?? "");
    } catch (e) { console.error("alt school details", e); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);
  useEffect(() => { load(); }, [load]);

  const patch = async (data: any) => {
    try {
      const res: any = await axios({ url: `outreach/alt-schools/${id}`, method: "PATCH", data });
      if (res?.data?.school) setSchool((s) => ({ ...(s as AltSchool), ...res.data.school }));
      setChanged(true);
      if (data.outreach_status) load();
    } catch (e) { console.error("save alt school", e); }
  };
  const coop = school?.kind === "homeschool_coop";

  return (
    <Modal
      onClose={() => onClose(changed)}
      title={school?.name ?? "Loading…"}
      subtitle={school ? [ALT_KIND_LABEL[school.kind] ?? label(school.kind), school.city, school.county ? `${school.county} County` : null, school.state].filter(Boolean).join(" · ") : null}
    >
      {!school ? <div className="p-10 text-center text-muted">Loading…</div> : (
        <div className="row g-6">
          <div className="col-lg-5">
            <div className="d-flex flex-wrap gap-2 mb-4">
              <span className={`badge ${statusBadge[school.outreach_status] ?? "badge-light"}`}>{label(school.outreach_status)}</span>
              <span className="badge badge-light-primary">{ALT_KIND_LABEL[school.kind] ?? label(school.kind)}</span>
              {school.grades ? <span className="badge badge-light">Grades {school.grades}</span> : null}
              {school.serves_high_school ? <span className="badge badge-light-success">High school</span> : null}
              {school.efa_participating ? <span className="badge badge-light-info">School-choice program school (ESA / voucher / tax credit)</span> : null}
              {school.checked ? <span className="badge badge-light-success">Confirmed open</span> : null}
            </div>
            <Field k={coop ? "Meets at" : "Address"}>{[school.address, school.city, school.state, school.zip].filter(Boolean).join(", ")}</Field>
            <Field k="Phone">{school.phone ? <a href={`tel:${school.phone}`}>{school.phone}</a> : null}</Field>
            <Field k="Website">{school.website ? <a href={href(school.website)} target="_blank" rel="noopener noreferrer">{school.website}</a> : null}</Field>
            <Field k="Affiliation">{school.affiliation || null}</Field>
            <Field k="Accreditation">{school.accreditation || null}</Field>
            <Field k="Enrollment">{school.enrollment ? school.enrollment.toLocaleString() : null}</Field>
            <div className="mt-4">
              <Person role={school.contact_title || (coop ? "Co-op contact" : "Head of school")} name={school.contact_name} email={school.contact_email} source={school.contact_source_url} />
              <Person role={school.admin2_title || "Second contact"} name={school.admin2_name} email={school.admin2_email} source={school.admin2_source_url} />
              {!school.contact_email && !school.admin2_email ? <div className="text-muted fs-7 mb-3">No email found in the research. Try the phone or website.</div> : null}
            </div>
            {school.research_notes ? (
              <div className="mt-4">
                <div className="text-muted fs-8 text-uppercase fw-bold mb-1">Research notes</div>
                <div className="fs-7">{school.research_notes}</div>
                {school.source ? <div className="fs-8 mt-1">Source: {/^https?:/.test(school.source) ? <a href={school.source} target="_blank" rel="noopener noreferrer">{school.source}</a> : school.source}</div> : null}
              </div>
            ) : null}
            <div className="mt-4">
              <div className="text-muted fs-8 text-uppercase fw-bold mb-2">Your notes</div>
              <textarea className="form-control form-control-sm" rows={5} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Notes about this school" />
              {notes !== (school.notes ?? "") ? <button className="btn btn-sm btn-primary mt-2" onClick={() => patch({ notes })}>Save notes</button> : null}
            </div>
          </div>

          <div className="col-lg-7">
            <div className="d-flex flex-wrap gap-3 align-items-center mb-5">
              <label className="fw-bold">Outreach status</label>
              <select className="form-select form-select-sm w-auto" value={school.outreach_status} onChange={(e) => patch({ outreach_status: e.target.value })}>
                {SCHOOL_STATUSES.map((s) => <option key={s} value={s}>{label(s)}</option>)}
              </select>
              {school.contacted_at ? <span className="text-muted fs-8">First contacted {fmtDate(school.contacted_at)}</span> : null}
              {STATUS_HINT[school.outreach_status] ? <span className="text-muted fs-8 w-100">{STATUS_HINT[school.outreach_status]}</span> : null}
            </div>

            <div className="fw-bold fs-5 mb-3">Private & alternative schools campaign</div>
            <div className="mb-6">
              <CampaignPanel
                axios={axios} campaign="alt_schools" targetId={school._id} enrollments={enrollments} people={people}
                blocked={["declined", "do_not_contact"].includes(school.outreach_status) ? `Marked "${label(school.outreach_status)}", so no campaign emails.`
                  : ["replied", "interested", "partnered"].includes(school.outreach_status) && !enrollments.length ? "They've already answered, so the introduction campaign isn't needed." : null}
                onChange={() => { setChanged(true); load(); }}
              />
            </div>

            <ContactLog
              axios={axios} targetType="alt_school" targetId={school._id} contacts={contacts} people={people}
              statuses={SCHOOL_STATUSES} currentStatus={school.outreach_status}
              onChange={(next, record) => { setContacts(next); setChanged(true); if (record) { setSchool((s) => ({ ...(s as AltSchool), ...record })); load(); } }}
            />
          </div>
        </div>
      )}
    </Modal>
  );
};

/* ---------------------------------------------------------------- page */

const AltSchoolsDatabase: React.FC = () => {
  const axiosInstance = useAxios();
  const [filters, setFilters] = useState({ state: "", kind: "", outreach_status: "", search: "", email: "", has_email: "", high_school: "", efa: "" });
  const [page, setPage] = useState(1);
  const [rows, setRows] = useState<AltSchool[]>([]);
  const [total, setTotal] = useState(0);
  const [kindCounts, setKindCounts] = useState<Record<string, number>>({});
  const [loading, setLoading] = useState(false);
  const [openId, setOpenId] = useState<string | null>(null);
  const limit = 50;

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const params: any = { page, limit };
      for (const [k, v] of Object.entries(filters)) if (v) params[k] = v;
      const res: any = await axiosInstance({ url: "outreach/alt-schools", method: "GET", params });
      setRows(res.data?.schools ?? []);
      setTotal(res.data?.total ?? 0);
    } catch (e) {
      console.error("alt schools database", e);
    } finally {
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filters, page]);
  useEffect(() => {
    const t = window.setTimeout(load, filters.search || filters.email ? 300 : 0);
    return () => window.clearTimeout(t);
  }, [load, filters.search, filters.email]);
  useEffect(() => {
    (async () => {
      try {
        const res: any = await axiosInstance({ url: "outreach/alt-schools/facets", method: "GET", params: filters.state ? { state: filters.state } : {} });
        setKindCounts(Object.fromEntries((res.data?.kinds ?? []).map((k: any) => [k.kind, k.count])));
      } catch (e) { console.error("alt facets", e); }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filters.state]);

  const setFilter = (k: keyof typeof filters, v: string) => { setPage(1); setFilters((f) => ({ ...f, [k]: v })); };
  const pages = Math.max(1, Math.ceil(total / limit));
  const emails = (s: AltSchool) => [s.contact_email, s.admin2_email].filter(Boolean).length;
  const check = (k: keyof typeof filters, text: string) => (
    <label className="form-check form-check-sm form-check-custom mb-0">
      <input className="form-check-input" type="checkbox" checked={filters[k] === "1"} onChange={(e) => setFilter(k, e.target.checked ? "1" : "")} />
      <span className="form-check-label">{text}</span>
    </label>
  );

  return (
    <>
      <PageToolbar title="Private & Alternative Schools" />
      <div id="kt_content" className="content flex-column-fluid">
        <div className="card card-body mb-5 py-4">
          <div className="text-muted fs-7 mb-3">Private and religious schools, Montessori schools, microschools, hybrid schools and homeschool co-ops, plus California charter schools. Other public schools (including public alternative schools, and charters outside California) are in the Schools Database.</div>
          <div className="d-flex flex-wrap gap-3 align-items-center">
            <select className="form-select form-select-sm w-auto" value={filters.state} onChange={(e) => setFilter("state", e.target.value)} aria-label="State">
              {STATES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </select>
            <select className="form-select form-select-sm w-auto" value={filters.kind} onChange={(e) => setFilter("kind", e.target.value)} aria-label="Kind of school">
              <option value="">Every kind</option>
              {KINDS.map((k) => <option key={k} value={k}>{ALT_KIND_LABEL[k]}{kindCounts[k] ? ` (${kindCounts[k].toLocaleString()})` : ""}</option>)}
            </select>
            <select className="form-select form-select-sm w-auto" value={filters.outreach_status} onChange={(e) => setFilter("outreach_status", e.target.value)} aria-label="Outreach status">
              <option value="">Any outreach status</option>
              {SCHOOL_STATUSES.map((s) => <option key={s} value={s}>{label(s)}</option>)}
            </select>
            {check("high_school", "Has high school grades")}
            {check("has_email", "Has an email")}
            {check("efa", "School-choice program school")}
            <input className="form-control form-control-sm w-275px" placeholder="Search name, city, affiliation or contact" value={filters.search} onChange={(e) => setFilter("search", e.target.value)} />
            <input type="search" className="form-control form-control-sm w-250px" placeholder="Contact email (or part, e.g. @school.org)" aria-label="Contact email" value={filters.email} onChange={(e) => setFilter("email", e.target.value)} />
            <span className="ms-auto text-muted fs-7">{total.toLocaleString()} schools</span>
          </div>
        </div>

        <div className={`card ${loading ? "overlay overlay-block" : ""}`}>
          <div className="card-body p-0">
            <div className="table-responsive">
              <table className="table table-row-dashed table-hover align-middle fs-6 mb-0">
                <thead>
                  <tr className="fw-bold text-muted text-uppercase fs-8">
                    <th className="ps-6">School</th><th>Place</th><th>Grades</th><th>Contact</th><th className="text-center">Emails</th><th>Outreach</th><th className="pe-6">Last contact</th>
                  </tr>
                </thead>
                <tbody>
                  {!rows.length && !loading ? (
                    <tr><td colSpan={7} className="text-center text-muted p-10">No schools match. {total === 0 && !Object.values(filters).some(Boolean) ? "Nothing has been imported yet." : ""}</td></tr>
                  ) : rows.map((s) => (
                    <tr key={s._id} role="button" tabIndex={0} onClick={() => setOpenId(s._id)} onKeyDown={(e) => { if (e.key === "Enter") setOpenId(s._id); }}>
                      <td className="ps-6"><div className="fw-bold">{s.name}</div><div className="text-muted fs-8">{ALT_KIND_LABEL[s.kind] ?? label(s.kind)}{s.affiliation ? ` · ${s.affiliation}` : ""}</div></td>
                      <td className="fs-7">{[s.city, s.state].filter(Boolean).join(", ")}{s.county ? <div className="text-muted fs-8">{s.county} County</div> : null}</td>
                      <td className="fs-7">{s.grades || <span className="text-muted">—</span>}</td>
                      <td className="fs-7">{s.contact_name || <span className="text-muted">—</span>}</td>
                      <td className="text-center fs-7">{emails(s) || <span className="text-muted">0</span>}</td>
                      <td>
                        <span className={`badge ${statusBadge[s.outreach_status] ?? "badge-light"}`}>{label(s.outreach_status)}</span>
                        <div className="mt-1"><DripChip drip={s.drip ?? null} /></div>
                      </td>
                      <td className="pe-6 fs-7">{s.last_contact_at ? <>{fmtDate(s.last_contact_at)}<div className="text-muted fs-8">{s.contact_count} logged</div></> : <span className="text-muted">Never</span>}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
          <div className="card-footer d-flex justify-content-between align-items-center py-3">
            <span className="text-muted fs-7">Page {page} of {pages} · click a school for details and the contact log</span>
            <div className="btn-group btn-group-sm">
              <button className="btn btn-light" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>Previous</button>
              <button className="btn btn-light" disabled={page >= pages} onClick={() => setPage((p) => p + 1)}>Next</button>
            </div>
          </div>
          {loading ? <ContentLoader /> : null}
        </div>
      </div>
      {openId ? <AltSchoolPopup id={openId} onClose={(changed) => { setOpenId(null); if (changed) load(); }} /> : null}
    </>
  );
};

export default AltSchoolsDatabase;
