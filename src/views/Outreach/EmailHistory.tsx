// Email History (Dec 1, 2026): every drip campaign email marked sent, as batches (one row per "Mark sent" click),
// across all campaigns, with a campaign filter and a date range. Uses the same card as the Drip Campaigns tabs.
// API: GET outreach/drip/history?campaign=all|<key>&from=&to=&page=, GET outreach/drip/history/batch
import React, { useState } from "react";
import { Link } from "react-router-dom";
import useAxios from "../../hooks/useAxios";
import { PageToolbar } from "../common";
import DripHistory from "./DripHistory";

const CAMPAIGNS: [string, string][] = [
  ["", "Every campaign"], ["schools", "Schools"], ["nonprofits", "Nonprofits"], ["cities", "Cities"], ["alt_schools", "Private & alternative schools"],
];

const EmailHistory: React.FC = () => {
  const axios = useAxios();
  const [campaign, setCampaign] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  return (
    <>
      <PageToolbar title="Email History" />
      <div id="kt_content" className="content flex-column-fluid">
        <div className="card card-body mb-5 py-4">
          <div className="text-muted fs-7 mb-3">
            Every campaign email you've marked sent, grouped the way you sent them. A batch of one shows who it went to; click <i>See who</i> for a bigger batch.
            Automatic sending puts each campaign's emails for a day into one batch ("Marked by: Automatic"). Emails you send by hand appear after you click <i>Mark sent</i> in <Link to="/drip-campaigns">Drip Campaigns</Link>.
          </div>
          <div className="d-flex flex-wrap gap-3 align-items-center">
            <select className="form-select form-select-sm w-auto" value={campaign} onChange={(e) => setCampaign(e.target.value)} aria-label="Campaign">
              {CAMPAIGNS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </select>
            <label className="fs-7 text-muted mb-0">From</label>
            <input type="date" className="form-control form-control-sm w-auto" value={from} onChange={(e) => setFrom(e.target.value)} />
            <label className="fs-7 text-muted mb-0">to</label>
            <input type="date" className="form-control form-control-sm w-auto" value={to} onChange={(e) => setTo(e.target.value)} />
            {from || to ? <button className="btn btn-sm btn-light" onClick={() => { setFrom(""); setTo(""); }}>Any date</button> : null}
          </div>
        </div>
        <DripHistory axios={axios} campaign={campaign} refreshKey={0} from={from} to={to} title="Sent emails" pageSize={50} />
      </div>
    </>
  );
};

export default EmailHistory;
