import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { adminApi, clearAdminSession, getAdminUser } from "../api";

const FILTERS = [
  ["all", "All"],
  ["active", "Active"],
  ["disabled", "Disabled"],
];

const focus =
  "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1F2A44]";

function plural(n, word) {
  return `${n} ${word}${n === 1 ? "" : "s"}`;
}

function ago(iso) {
  if (!iso) return "Never";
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

const VERIFICATION_LABEL = { pending: "Pending", approved: "Approved", declined: "Declined" };

// Account status: colored text with a small dot, same look as the review page
function AccountStamp({ active }) {
  const color = active ? "text-[#2F7D4F]" : "text-[#B3261E]";
  const dot = active ? "bg-[#2F7D4F]" : "bg-[#B3261E]";
  return (
    <span className={`inline-flex items-center gap-1.5 text-sm font-semibold ${color}`}>
      <span aria-hidden="true" className={`inline-block h-2 w-2 rounded-full ${dot}`} />
      {active ? "Active" : "Disabled"}
    </span>
  );
}

export default function Accounts() {
  const nav = useNavigate();
  const [filter, setFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [rows, setRows] = useState([]);
  const [page, setPage] = useState({ current: 1, last: 1, total: 0 });
  const [openId, setOpenId] = useState(null); // row whose disable form is open
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const latest = useRef(0); // ignores slow responses from older searches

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

  const loadRows = useCallback(
    async (pageNo = 1) => {
      const ticket = ++latest.current;
      setLoading(true);
      setError("");
      try {
        const res = await adminApi.accounts(filter, search.trim(), pageNo);
        if (ticket !== latest.current) return;
        setRows((prev) => (pageNo === 1 ? res.data : [...prev, ...res.data]));
        setPage({ current: res.current_page, last: res.last_page, total: res.total });
        if (pageNo === 1) setOpenId(null);
      } catch (err) {
        if (ticket === latest.current) handleError(err);
      } finally {
        if (ticket === latest.current) setLoading(false);
      }
    },
    [filter, search, handleError]
  );

  // waits 300 ms after typing stops before searching
  useEffect(() => {
    const t = setTimeout(() => loadRows(1), 300);
    return () => clearTimeout(t);
  }, [loadRows]);

  function switchFilter(next) {
    if (next === filter) return;
    setRows([]);
    setOpenId(null);
    setNotice("");
    setFilter(next);
  }

  // Updates the row on screen right after a successful change
  function applyChange(id, changes, message) {
    setNotice(message);
    setError("");
    setOpenId(null);
    setRows((prev) => {
      const next = prev.map((r) => (r.id === id ? { ...r, ...changes } : r));
      // drop the row if it no longer belongs in the current filter
      return next.filter((r) => {
        if (filter === "active") return r.is_active;
        if (filter === "disabled") return !r.is_active;
        return true;
      });
    });
  }

  function actionError(err) {
    if (err.status === 409) {
      // someone already changed it; show the message and refresh the list
      setError(err.message);
      loadRows(1);
      return;
    }
    handleError(err);
  }

  let emptyText = "";
  if (!loading && rows.length === 0) {
    if (search.trim()) emptyText = `No students match "${search.trim()}".`;
    else if (filter === "disabled") emptyText = "No disabled accounts.";
    else emptyText = "No students have registered yet.";
  }

  return (
    <div className="mx-auto max-w-6xl">
      <h1 className="text-2xl font-semibold text-[#1F2A44]">Accounts</h1>
      <p className="mt-1 text-[#5B6577]">
        Search a student, then enable or disable their account. A disabled student is signed out right away and
        cannot log in until you enable the account again.
      </p>

      <div className="mt-8 flex flex-wrap items-end justify-between gap-4 border-b border-[#C9D1DC]">
        <div className="flex gap-6" role="tablist">
          {FILTERS.map(([key, label]) => (
            <button
              key={key}
              role="tab"
              aria-selected={filter === key}
              onClick={() => switchFilter(key)}
              className={`-mb-px border-b-2 pb-2 font-semibold ${focus} ${
                filter === key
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
      {notice && (
        <p role="status" className="mt-4 border-l-2 border-[#2F7D4F] pl-3 text-sm text-[#2F7D4F]">{notice}</p>
      )}

      <div className="mt-4 overflow-x-auto rounded-md border border-[#C9D1DC] bg-white">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-[#C9D1DC] bg-[#F4F6F9] text-[#5B6577]">
            <tr>
              <th scope="col" className="px-4 py-3 font-semibold">Student</th>
              <th scope="col" className="px-4 py-3 font-semibold">Email</th>
              <th scope="col" className="px-4 py-3 font-semibold">Verification</th>
              <th scope="col" className="px-4 py-3 font-semibold">Account</th>
              <th scope="col" className="px-4 py-3 font-semibold">Last seen</th>
              <th scope="col" className="px-4 py-3 text-right font-semibold">Action</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <AccountRow
                key={r.id}
                row={r}
                open={openId === r.id}
                onOpen={() => {
                  setNotice("");
                  setOpenId(r.id);
                }}
                onClose={() => setOpenId(null)}
                onChanged={applyChange}
                onError={actionError}
              />
            ))}
          </tbody>
        </table>

        {loading && rows.length === 0 && <p className="p-4 text-sm text-[#5B6577]">Loading…</p>}
        {emptyText && <p className="p-4 text-sm text-[#5B6577]">{emptyText}</p>}

        {page.current < page.last && (
          <button
            onClick={() => loadRows(page.current + 1)}
            disabled={loading}
            className={`w-full border-t border-[#C9D1DC] px-4 py-3 text-sm font-semibold text-[#1F2A44] hover:underline ${focus}`}
          >
            {loading ? "Loading…" : "Show more"}
          </button>
        )}
      </div>

      {rows.length > 0 && (
        <p className="mt-2 text-xs text-[#5B6577]">
          Showing {rows.length} of {plural(page.total, "student")}.
        </p>
      )}
    </div>
  );
}

function AccountRow({ row, open, onOpen, onClose, onChanged, onError }) {
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);

  async function enable() {
    setBusy(true);
    try {
      await adminApi.enableAccount(row.id);
      onChanged(
        row.id,
        { is_active: true, disabled_at: null, disabled_by: null, disabled_reason: null },
        `${listName(row)} can log in again.`
      );
    } catch (err) {
      onError(err);
    } finally {
      setBusy(false);
    }
  }

  async function disable(e) {
    e.preventDefault();
    setBusy(true);
    const note = reason.trim() || null;
    try {
      await adminApi.disableAccount(row.id, note);
      onChanged(
        row.id,
        {
          is_active: false,
          disabled_at: new Date().toISOString(),
          disabled_by: getAdminUser()?.name ?? null,
          disabled_reason: note,
        },
        `${listName(row)} was disabled and signed out.`
      );
    } catch (err) {
      onError(err);
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <tr className={`border-b border-[#C9D1DC] last:border-b-0 ${open ? "bg-[#F4F6F9]" : ""}`}>
        <td className="px-4 py-3">
          <p className="font-semibold text-[#1F2A44]">{listName(row)}</p>
          <p className="tabular-nums text-[#5B6577]">{row.student_id}</p>
        </td>
        <td className="break-all px-4 py-3 text-[#1F2A44]">{row.email}</td>
        <td className="px-4 py-3 text-[#1F2A44]">{VERIFICATION_LABEL[row.verification_status] ?? row.verification_status}</td>
        <td className="px-4 py-3">
          <AccountStamp active={row.is_active} />
          {!row.is_active && (
            <p className="mt-0.5 text-xs text-[#5B6577]">
              {ago(row.disabled_at)}
              {row.disabled_by ? ` by ${row.disabled_by}` : ""}
            </p>
          )}
          {!row.is_active && row.disabled_reason && (
            <p className="mt-0.5 max-w-[16rem] break-words text-xs text-[#5B6577]">Reason: {row.disabled_reason}</p>
          )}
        </td>
        <td className="whitespace-nowrap px-4 py-3 text-[#5B6577]" title={fullDate(row.last_seen_at)}>
          {ago(row.last_seen_at)}
        </td>
        <td className="px-4 py-3 text-right">
          {row.is_active ? (
            <button
              onClick={open ? onClose : onOpen}
              disabled={busy}
              className={`rounded border border-[#B3261E] px-3 py-1.5 font-semibold text-[#B3261E] hover:bg-[#B3261E]/5 disabled:opacity-60 ${focus}`}
            >
              {open ? "Cancel" : "Disable"}
            </button>
          ) : (
            <button
              onClick={enable}
              disabled={busy}
              className={`rounded bg-[#2F7D4F] px-3 py-1.5 font-semibold text-white hover:bg-[#276A43] disabled:opacity-60 ${focus}`}
            >
              {busy ? "Saving…" : "Enable"}
            </button>
          )}
        </td>
      </tr>

      {open && row.is_active && (
        <tr className="border-b border-[#C9D1DC] bg-[#F4F6F9] last:border-b-0">
          <td colSpan={6} className="px-4 pb-4">
            <form onSubmit={disable} className="max-w-xl space-y-3">
              <div>
                <label htmlFor={`reason-${row.id}`} className="mb-1 block text-sm font-semibold text-[#1F2A44]">
                  Reason (optional)
                </label>
                <textarea
                  id={`reason-${row.id}`}
                  rows={2}
                  maxLength={500}
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  className="w-full rounded border border-[#C9D1DC] bg-white px-3 py-2 text-sm text-[#1F2A44] focus:border-[#1F2A44] focus:outline-none"
                />
                <p className="mt-1 text-xs text-[#5B6577]">
                  The student sees this when they try to log in. They are signed out of every device right away.
                </p>
              </div>
              <div className="flex gap-2">
                <button
                  type="submit"
                  disabled={busy}
                  className={`rounded bg-[#B3261E] px-4 py-2 font-semibold text-white hover:bg-[#9A2019] disabled:opacity-60 ${focus}`}
                >
                  {busy ? "Saving…" : "Disable account"}
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className={`rounded px-4 py-2 font-semibold text-[#5B6577] hover:text-[#1F2A44] ${focus}`}
                >
                  Cancel
                </button>
              </div>
            </form>
          </td>
        </tr>
      )}
    </>
  );
}
