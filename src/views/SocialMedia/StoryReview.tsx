import React, { useCallback, useEffect, useState } from "react";
import useAxios from "../../hooks/useAxios";
import helpers from "../../_helpers/common";

/* Service stories waiting for an admin (Dec 25 2026): new ones, and ones people reported. Others can't see a new story
   until it is approved here. Three reports take a story down until someone decides. */

type Story = {
  _id: string;
  message: string;
  photo: string | null;
  video: string | null;
  event: { _id: string; title: string } | null;
  author: { role: string };
  full_name: string;
  state: "live" | "waiting" | "declined";
  open_reports: number;
  report_reasons: string[];
  created_at: string;
};

const ROLE: Record<string, string> = { student: "Student", parent: "Parent", teacher: "Teacher", npo: "Nonprofit" };

const StoryReview: React.FC<{ onDone: () => void }> = ({ onDone }) => {
  const axiosInstance = useAxios();
  const [stories, setStories] = useState<Story[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState("");

  const load = useCallback(async () => {
    setFailed(false);
    try {
      const response: any = await axiosInstance({ url: "stories/review", method: "GET" });
      setStories(response.data.stories);
    } catch {
      setFailed(true);
    }
  }, [axiosInstance]);
  useEffect(() => {
    load();
  }, [load]);

  const decide = async (id: string, status: 1 | 2) => {
    setBusy(id);
    try {
      await axiosInstance({ url: `stories/${id}/review`, method: "POST", data: { new_status: status } });
      setStories((prev) => (prev ?? []).filter((s) => s._id !== id));
      onDone();
    } catch {
      /* useAxios shows the error */
    } finally {
      setBusy("");
    }
  };

  if (failed)
    return (
      <div className="text-center p-10">
        <p className="fs-5">Stories couldn't be loaded.</p>
        <button type="button" className="btn btn-primary btn-sm" onClick={load}>Try again</button>
      </div>
    );
  if (!stories) return <p className="text-center text-muted fs-5 p-10">Loading…</p>;
  if (!stories.length) return <p className="text-center text-muted fs-5 p-10">Nothing is waiting for review.</p>;

  return (
    <div className="mx-auto px-4" style={{ maxWidth: "42rem" }}>
      {stories.map((s) => (
        <div key={s._id} className="card bg-gray-100 rounded-4 mb-5">
          <div className="card-body p-5">
            <div className="d-flex flex-wrap justify-content-between gap-2 mb-3">
              <div>
                <p className="fs-5 fw-bold mb-0">{s.full_name}</p>
                <p className="text-muted mb-0">{[ROLE[s.author.role], helpers.timeAgo(s.created_at as any)].filter(Boolean).join(" · ")}</p>
              </div>
              <div>
                {s.open_reports > 0 ? (
                  <span className="badge badge-danger">Reported {s.open_reports}×{s.state === "live" ? " · still visible" : " · hidden"}</span>
                ) : (
                  <span className="badge badge-warning">New</span>
                )}
              </div>
            </div>
            {s.open_reports > 0 && <p className="text-danger mb-2">{Array.from(new Set(s.report_reasons)).join(", ")}</p>}
            <p className="fs-5 mb-3" style={{ whiteSpace: "pre-line", overflowWrap: "anywhere" }}>{s.message}</p>
            {s.photo && <img src={s.photo} alt="Shared with this story" className="w-100 rounded object-fit-contain mb-3" style={{ maxHeight: "26rem" }} />}
            {s.video && <video src={s.video} controls className="w-100 rounded mb-3" style={{ maxHeight: "26rem" }} />}
            {s.event && <p className="text-muted mb-3">Event: {s.event.title}</p>}
            <div className="d-flex gap-2">
              <button type="button" className="btn btn-success btn-sm" disabled={busy === s._id} onClick={() => decide(s._id, 1)}>
                {s.open_reports > 0 ? "Keep it" : "Approve"}
              </button>
              <button type="button" className="btn btn-light-danger btn-sm" disabled={busy === s._id} onClick={() => decide(s._id, 2)}>
                {s.open_reports > 0 ? "Take it down" : "Decline"}
              </button>
            </div>
          </div>
        </div>
      ))}
    </div>
  );
};

export default StoryReview;
