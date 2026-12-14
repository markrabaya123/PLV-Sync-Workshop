import { useEffect, useState } from "react";
import { Navigate, useLocation, useNavigate } from "react-router-dom";
import { useStore } from "../store";
import { studentApi, checkProofFile } from "../api";
import SaveConflictDialog from "../files/SaveConflictDialog";
import Brand from "./Brand";
import ThemeToggle from "./ThemeToggle";

export default function StudentGate({ children }) {
  const { user, setUserData, logout, loaded, error, clearError } = useStore();
  const nav = useNavigate();
  const { pathname } = useLocation();

  // refresh the status from the server once per app load
  useEffect(() => {
    if (!user) return;
    let alive = true;
    studentApi
      .me()
      .then(({ user: fresh }) => alive && setUserData(fresh))
      .catch((err) => {
        if (alive && err.status === 401) {
          logout();
          nav("/login", { replace: true });
        }
      });
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (!user) return <Navigate to={pathname === "/" ? "/welcome" : "/login"} replace />;
  if (user.verification_status === "approved") {
    if (!loaded) return <p className="p-6 text-sm text-slate-500">Loading your workspaces…</p>;
    return (
      <>
        {children}
        <SaveConflictDialog />
        {error && (
          <div role="alert" className="fixed inset-x-4 bottom-20 z-50 mx-auto flex max-w-md items-start gap-3 rounded-md border border-red-200 bg-white p-3 text-sm text-red-700 shadow-lg md:bottom-6">
            <p className="flex-1">{error}</p>
            <button className="font-medium text-slate-600 hover:text-slate-900" onClick={clearError}>Dismiss</button>
          </div>
        )}
      </>
    );
  }
  return <VerificationStatus />;
}

function VerificationStatus() {
  const { user, setUserData, logout } = useStore();
  const nav = useNavigate();
  const declined = user.verification_status === "declined";
  const [file, setFile] = useState(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");

  function signOut() {
    logout();
    nav("/login", { replace: true });
  }

  function handle(e) {
    if (e.status === 401) signOut();
    else setErr(e.message);
  }

  async function checkAgain() {
    setBusy(true);
    setMsg("");
    setErr("");
    try {
      const { user: fresh } = await studentApi.me();
      setUserData(fresh);
      if (fresh.verification_status === "pending") setMsg("Still under review. Check again later.");
    } catch (e) {
      handle(e);
    } finally {
      setBusy(false);
    }
  }

  async function resubmit(e) {
    e.preventDefault();
    setErr("");
    const problem = checkProofFile(file);
    if (problem) return setErr(problem);
    setBusy(true);
    try {
      const { user: fresh } = await studentApi.resubmit(file);
      setUserData(fresh);
      setFile(null);
    } catch (e2) {
      handle(e2);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="min-h-screen bg-slate-50 px-4 py-10">
      <div className="mx-auto w-full max-w-md">
        <div className="mb-10 flex items-center justify-between">
          <Brand />
          <div className="flex items-center gap-2">
            <ThemeToggle />
            <button className="btn-ghost" onClick={signOut}>Log out</button>
          </div>
        </div>

        {declined ? (
          <>
            <h1 className="text-2xl font-semibold text-slate-900">Your account wasn't approved</h1>
            <div className="mt-4 border-l-2 border-red-500 pl-3">
              <p className="text-sm font-medium text-slate-700">Reason from the reviewer</p>
              <p className="text-sm text-slate-600">{user.decline_reason || "No reason was given."}</p>
            </div>
            <p className="mt-4 text-sm text-slate-600">
              Send a new proof of enrollment and your account goes back for review.
            </p>

            <form onSubmit={resubmit} className="mt-4 space-y-3">
              <label htmlFor="new-proof" className="block text-sm font-medium text-slate-700">New proof of enrollment</label>
              <input
                id="new-proof"
                type="file"
                accept=".jpg,.jpeg,.png,.pdf,image/jpeg,image/png,application/pdf"
                onChange={(e) => setFile(e.target.files?.[0] ?? null)}
                className="block w-full text-sm text-slate-600 file:mr-3 file:rounded-md file:border-0 file:bg-brand-50 file:px-3 file:py-2 file:font-medium file:text-brand-700 hover:file:bg-brand-100"
              />
              <p className="text-xs text-slate-500">JPG, PNG, or PDF, up to 5 MB.</p>
              {err && <p role="alert" className="text-sm text-red-600">{err}</p>}
              <button className="btn-primary" disabled={busy}>{busy ? "Sending…" : "Send new proof"}</button>
            </form>
          </>
        ) : (
          <>
            <h1 className="text-2xl font-semibold text-slate-900">Your account is under review</h1>
            <p className="mt-2 text-sm text-slate-600">
              An administrator is checking your proof of enrollment against your details. You can use
              Sync-Workshop once your account is accepted.
            </p>

            <dl className="mt-6 space-y-3 rounded-md border border-slate-200 bg-white p-4 text-sm">
              <div><dt className="text-slate-500">Name</dt><dd className="font-medium text-slate-900">{user.name}</dd></div>
              <div><dt className="text-slate-500">Student ID</dt><dd className="font-medium tabular-nums text-slate-900">{user.student_id}</dd></div>
              <div><dt className="text-slate-500">Email</dt><dd className="font-medium text-slate-900">{user.email}</dd></div>
            </dl>

            {err && <p role="alert" className="mt-4 text-sm text-red-600">{err}</p>}
            {msg && <p className="mt-4 text-sm text-slate-600">{msg}</p>}
            <button className="btn-primary mt-6" onClick={checkAgain} disabled={busy}>
              {busy ? "Checking…" : "Check status"}
            </button>
          </>
        )}
      </div>
    </div>
  );
}