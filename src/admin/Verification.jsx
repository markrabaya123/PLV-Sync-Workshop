import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { adminApi, clearAdminSession } from "../api";

const REASONS = [
  { value: "unreadable", label: "Photo is unreadable" },
  { value: "name_mismatch", label: "Name doesn't match the registration" },
  { value: "not_enrolled", label: "Not enrolled this term" },
  { value: "other", label: "Other reason" },
];

const focus =
  "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1F2A44]";

function plural(n, word) {
  return `${n} ${word}${n === 1 ? "" : "s"}`;
}

function ago(iso) {
  if (!iso) return "";
  const mins = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60000));
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins} min ago`;
  const hrs = Math.round(mins / 60);
  if (hrs < 24) return `${plural(hrs, "hour")} ago`;
  return `${plural(Math.round(hrs / 24), "day")} ago`;
}

function fullDate(iso) {
  return iso ? new Date(iso).toLocaleString("en-PH", { dateStyle: "medium", timeStyle: "short" }) : "";
}

function listName(r) {
  if (!r.last_name) return r.name; // accounts made before the name was split
  return `${r.last_name}, ${r.first_name}${r.middle_name ? ` ${r.middle_name}` : ""}`;
}

// Decision status: colored text with a small dot, easy to spot when scanning the list
function Stamp({ status, small = false }) {
  if (status !== "approved" && status !== "declined") return null;
  const approved = status === "approved";
  const color = approved ? "text-[#2F7D4F]" : "text-[#B3261E]";
  const dot = approved ? "bg-[#2F7D4F]" : "bg-[#B3261E]";
  return (
    <span className={`inline-flex shrink-0 items-center gap-1.5 font-semibold ${color} ${small ? "text-xs" : "text-base"}`}>
      <span aria-hidden="true" className={`inline-block rounded-full ${dot} ${small ? "h-1.5 w-1.5" : "h-2 w-2"}`} />
      {approved ? "Approved" : "Declined"}
    </span>
  );
}

function Summary({ stats }) {
  if (!stats) return <h1 className="text-2xl font-semibold text-[#1F2A44]">Loading…</h1>;

  const lead =
    stats.pending === 0
      ? "No students waiting for review."
      : `${plural(stats.pending, "student")} waiting. Oldest request: ${ago(stats.oldest_pending)}.`;

  const decided = stats.approved + stats.declined;
  const rest =
    decided === 0
      ? "No decisions yet."
      : `So far, ${stats.approved} approved and ${stats.declined} declined` +
        (stats.avg_review_hours != null ? `, with an average review time of ${stats.avg_review_hours} hours.` : ".");

  return (
    <div>
      <h1 className="text-2xl font-semibold text-[#1F2A44]">{lead}</h1>
      <p className="mt-1 text-[#5B6577]">{rest}</p>
    </div>
  );
}

export default function Verification() {
  const nav = useNavigate();
  const [tab, setTab] = useState("pending");
  const [search, setSearch] = useState("");
  const [rows, setRows] = useState([]);
  const [page, setPage] = useState({ current: 1, last: 1 });
  const [selectedId, setSelectedId] = useState(null);
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const handleError = useCallback(
    (err) => {
      if (err.status === 401 || err.status === 403) {
        clearAdminSession();
        nav("/admin/login", { replace: true });
        return;
      }
      setError(err.message);
    },
    [nav]
  );

  const loadStats = useCallback(() => {
    adminApi.stats().then(setStats).catch(handleError);
  }, [handleError]);

  const loadRows = useCallback(
    async (pageNo = 1, keepId = null) => {
      setLoading(true);
      setError("");
      try {
        const res = await adminApi.list(tab === "pending" ? "pending" : "decided", search.trim(), pageNo);
        setRows((prev) => (pageNo === 1 ? res.data : [...prev, ...res.data]));
        setPage({ current: res.current_page, last: res.last_page });
        if (pageNo === 1) setSelectedId(keepId ?? res.data[0]?.id ?? null);
      } catch (err) {
        handleError(err);
      } finally {
        setLoading(false);
      }
    },
    [tab, search, handleError]
  );

  useEffect(() => {
    loadStats();
  }, [loadStats]);

  // waits 300 ms after typing stops before searching
  useEffect(() => {
    const t = setTimeout(() => loadRows(1), 300);
    return () => clearTimeout(t);
  }, [loadRows]);

  function switchTab(next) {
    if (next === tab) return;
    setRows([]);
    setSelectedId(null);
    setTab(next);
  }

  function afterDecision(id) {
    loadStats();
    if (tab === "pending") {
      // move straight to the next student in the queue
      const index = rows.findIndex((r) => r.id === id);
      const remaining = rows.filter((r) => r.id !== id);
      setRows(remaining);
      setSelectedId(remaining[Math.min(index, remaining.length - 1)]?.id ?? null);
    } else {
      loadRows(1, id);
    }
  }

  const selected = rows.find((r) => r.id === selectedId);

  let emptyText = "";
  if (!loading && rows.length === 0) {
    if (search.trim()) emptyText = `No students match "${search.trim()}".`;
    else if (tab === "pending") emptyText = "No one is waiting. New registrations will appear here.";
    else emptyText = "Accepted and declined accounts will appear here.";
  }

  return (
    <div className="mx-auto max-w-6xl">
      <Summary stats={stats} />

      <div className="mt-8 flex flex-wrap items-end justify-between gap-4 border-b border-[#C9D1DC]">
        <div className="flex gap-6" role="tablist">
          {[
            ["pending", stats?.pending ? `Pending (${stats.pending})` : "Pending"],
            ["history", "History"],
          ].map(([key, label]) => (
            <button
              key={key}
              role="tab"
              aria-selected={tab === key}
              onClick={() => switchTab(key)}
              className={`-mb-px border-b-2 pb-2 font-semibold ${focus} ${
                tab === key
                  ? "border-[#1F2A44] text-[#1F2A44]"
                  : "border-transparent text-[#5B6577] hover:text-[#1F2A44]"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search name, student ID, or email"
          aria-label="Search students"
          className="mb-2 w-72 rounded border border-[#C9D1DC] bg-white px-3 py-1.5 text-sm text-[#1F2A44] focus:border-[#1F2A44] focus:outline-none"
        />
      </div>

      {error && (
        <p role="alert" className="mt-4 border-l-2 border-[#B3261E] pl-3 text-sm text-[#B3261E]">{error}</p>
      )}

      <div className="mt-4 grid grid-cols-[20rem_1fr] overflow-hidden rounded-md border border-[#C9D1DC] bg-white">
        <div className="max-h-[calc(100vh-15rem)] overflow-y-auto border-r border-[#C9D1DC] bg-[#F4F6F9]">
          {loading && rows.length === 0 && <p className="p-4 text-sm text-[#5B6577]">Loading…</p>}
          {emptyText && <p className="p-4 text-sm text-[#5B6577]">{emptyText}</p>}

          <ul>
            {rows.map((r) => (
              <li key={r.id}>
                <button
                  onClick={() => setSelectedId(r.id)}
                  className={`w-full border-b border-[#C9D1DC] px-4 py-3 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#1F2A44] ${
                    r.id === selectedId ? "bg-white shadow-[inset_3px_0_0_#1F2A44]" : "hover:bg-white/60"
                  }`}
                >
                  <span className="flex items-center justify-between gap-2">
                    <span className="truncate font-semibold text-[#1F2A44]">{listName(r)}</span>
                    {tab === "history" ? (
                      <Stamp status={r.status} small />
                    ) : (
                      <span className="shrink-0 text-xs text-[#5B6577]">{ago(r.submitted_at)}</span>
                    )}
                  </span>
                  <span className="text-sm tabular-nums text-[#5B6577]">{r.student_id}</span>
                </button>
              </li>
            ))}
          </ul>

          {page.current < page.last && (
            <button
              onClick={() => loadRows(page.current + 1)}
              disabled={loading}
              className={`w-full px-4 py-3 text-sm font-semibold text-[#1F2A44] hover:underline ${focus}`}
            >
              {loading ? "Loading…" : "Show more"}
            </button>
          )}
        </div>

        <div className="min-h-[34rem] min-w-0">
          {selected ? (
            <ReviewPanel key={selected.id} row={selected} onDone={afterDecision} onError={handleError} />
          ) : (
            rows.length > 0 && <p className="p-6 text-[#5B6577]">Select a student to review.</p>
          )}
        </div>
      </div>
    </div>
  );
}

function Field({ label, children }) {
  return (
    <div>
      <dt className="text-[#5B6577]">{label}</dt>
      <dd className="break-words font-semibold text-[#1F2A44]">{children}</dd>
    </div>
  );
}

function ReviewPanel({ row, onDone, onError }) {
  const pending = row.status === "pending";
  const [proof, setProof] = useState(null);
  const [proofState, setProofState] = useState(row.has_proof ? "loading" : "none");
  const [zoom, setZoom] = useState(false);
  const [declining, setDeclining] = useState(false);
  const [reason, setReason] = useState("");
  const [note, setNote] = useState("");
  const [formError, setFormError] = useState("");
  const [busy, setBusy] = useState(false);

  // Fetch the private proof file with the admin token, then free it when leaving
  useEffect(() => {
    if (!row.has_proof) return;
    let url = null;
    let cancelled = false;
    adminApi
      .proofUrl(row.id)
      .then((p) => {
        if (cancelled) {
          URL.revokeObjectURL(p.url);
          return;
        }
        url = p.url;
        setProof(p);
        setProofState("ready");
      })
      .catch(() => !cancelled && setProofState("none"));
    return () => {
      cancelled = true;
      if (url) URL.revokeObjectURL(url);
    };
  }, [row.id, row.has_proof]);

  async function accept() {
    setBusy(true);
    try {
      await adminApi.approve(row.id);
      onDone(row.id);
    } catch (err) {
      onError(err);
    } finally {
      setBusy(false);
    }
  }

  async function decline(e) {
    e.preventDefault();
    if (!reason) {
      setFormError("Choose a reason so the student knows what to fix.");
      return;
    }
    setBusy(true);
    try {
      await adminApi.decline(row.id, reason, note.trim() || null);
      onDone(row.id);
    } catch (err) {
      onError(err);
    } finally {
      setBusy(false);
    }
  }

  const isPdf = proof?.type === "application/pdf";

  return (
    <div className="grid gap-6 p-6 xl:grid-cols-[1fr_17rem]">
      {/* proof viewer */}
      <div className="min-w-0">
        <div
          className={`h-[30rem] overflow-auto rounded border border-[#C9D1DC] bg-[#E9EDF2] ${
            zoom ? "block" : "flex items-center justify-center"
          }`}
        >
          {proofState === "loading" && <p className="text-sm text-[#5B6577]">Loading proof…</p>}
          {proofState === "none" && (
            <p className="max-w-xs px-4 text-center text-sm text-[#5B6577]">
              {pending ? "No proof on file." : "The proof was deleted after the decision. Only the result is kept."}
            </p>
          )}
          {proofState === "ready" && isPdf && (
            <iframe src={proof.url} title={`Proof of enrollment from ${row.name}`} className="h-full w-full" />
          )}
          {proofState === "ready" && !isPdf && (
            <button
              type="button"
              onClick={() => setZoom(!zoom)}
              aria-label={zoom ? "Fit image to the frame" : "Zoom in"}
              className={`${zoom ? "cursor-zoom-out" : "h-full w-full cursor-zoom-in"} ${focus}`}
            >
              <img
                src={proof.url}
                alt={`Proof of enrollment submitted by ${row.name}`}
                className={zoom ? "max-w-none" : "h-full w-full object-contain"}
              />
            </button>
          )}
        </div>
        {proofState === "ready" && !isPdf && (
          <p className="mt-2 text-xs text-[#5B6577]">
            Click the image to {zoom ? "fit it to the frame" : "see it at full size"}.
          </p>
        )}
      </div>

      {/* details and decision */}
      <div>
        {!pending && (
          <div className="mb-4">
            <Stamp status={row.status} />
          </div>
        )}

        <dl className="space-y-3 text-sm">
          {row.last_name ? (
            <>
              <Field label="First name">{row.first_name}</Field>
              <Field label="Middle name">{row.middle_name || "Not provided"}</Field>
              <Field label="Last name">{row.last_name}</Field>
            </>
          ) : (
            <Field label="Name">{row.name}</Field>
          )}
          <Field label="Student ID"><span className="tabular-nums">{row.student_id}</span></Field>
          <Field label="Email">{row.email}</Field>
          <Field label="Submitted">{fullDate(row.submitted_at)}</Field>
          {!pending && (
            <Field label="Decided">
              {fullDate(row.verified_at)}
              {row.decided_by ? ` by ${row.decided_by}` : ""}
            </Field>
          )}
          {row.status === "declined" && <Field label="Reason sent to the student">{row.decline_reason}</Field>}
        </dl>

        {!pending && (
          <p className="mt-6 border-l-2 border-[#C9D1DC] pl-3 text-sm text-[#5B6577]">
            This decision is final. If the student sends a new proof, the account returns to Pending for a new review.
          </p>
        )}

        {pending && !declining && (
          <div className="mt-6 flex flex-wrap gap-2">
            <button
              onClick={accept}
              disabled={busy}
              className={`rounded bg-[#2F7D4F] px-4 py-2 font-semibold text-white hover:bg-[#276A43] disabled:opacity-60 ${focus}`}
            >
              {busy ? "Saving…" : "Accept"}
            </button>
            <button
              onClick={() => setDeclining(true)}
              disabled={busy}
              className={`rounded border border-[#B3261E] px-4 py-2 font-semibold text-[#B3261E] hover:bg-[#B3261E]/5 disabled:opacity-60 ${focus}`}
            >
              Decline
            </button>
          </div>
        )}

        {pending && declining && (
          <form onSubmit={decline} className="mt-6 space-y-3">
            <fieldset>
              <legend className="mb-2 text-sm font-semibold text-[#1F2A44]">Reason for declining</legend>
              <div className="space-y-1.5">
                {REASONS.map((r) => (
                  <label key={r.value} className="flex items-center gap-2 text-sm text-[#1F2A44]">
                    <input
                      type="radio"
                      name="reason"
                      value={r.value}
                      checked={reason === r.value}
                      onChange={() => {
                        setReason(r.value);
                        setFormError("");
                      }}
                      className="accent-[#B3261E]"
                    />
                    {r.label}
                  </label>
                ))}
              </div>
            </fieldset>

            <div>
              <label htmlFor="decline-note" className="mb-1 block text-sm font-semibold text-[#1F2A44]">
                Note to the student (optional)
              </label>
              <textarea
                id="decline-note"
                rows={3}
                maxLength={500}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                className="w-full rounded border border-[#C9D1DC] px-3 py-2 text-sm text-[#1F2A44] focus:border-[#1F2A44] focus:outline-none"
              />
              <p className="mt-1 text-xs text-[#5B6577]">
                The student sees the reason and can send a new proof for another review.
              </p>
            </div>

            {formError && <p role="alert" className="text-sm text-[#B3261E]">{formError}</p>}

            <div className="flex gap-2">
              <button
                type="submit"
                disabled={busy}
                className={`rounded bg-[#B3261E] px-4 py-2 font-semibold text-white hover:bg-[#9A2019] disabled:opacity-60 ${focus}`}
              >
                {busy ? "Saving…" : "Decline account"}
              </button>
              <button
                type="button"
                onClick={() => {
                  setDeclining(false);
                  setFormError("");
                }}
                className={`rounded px-4 py-2 font-semibold text-[#5B6577] hover:text-[#1F2A44] ${focus}`}
              >
                Cancel
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}