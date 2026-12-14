import { useEffect, useState } from "react";
import { ChevronLeft, RotateCcw, X } from "lucide-react";
import { workspaceApi } from "../api";
import { when } from "../changes/when";
import useIsMobile from "../hooks/useIsMobile";
import { colorFor } from "../personColor";
import { useStore } from "../store";
import VersionPreview from "./VersionPreview";

const focus = (el) => el?.focus();

function VersionList({ versions, picked, onPick, myId }) {
  return (
    <ol aria-label="Versions, newest first" className="w-64 shrink-0 space-y-1 overflow-y-auto border-r p-2 phone:w-full phone:border-r-0">
      {versions.map((v, i) => (
        <li key={v.id}>
          <button type="button" aria-pressed={v.id === picked?.id} onClick={() => onPick(v)}
            className={`w-full rounded-lg px-3 py-2 text-left text-sm phone:min-h-14 ${v.id === picked?.id ? "bg-brand-100" : "hover:bg-slate-100"}`}>
            <span className="block font-medium">{when(v.saved_at)}</span>
            <span className="flex items-center gap-1.5 text-slate-600">
              <span className="h-3 w-1.5 shrink-0 rounded-sm" style={{ background: colorFor(v.name) }} />
              <span className="truncate">{v.user_id === myId ? "You" : v.name}{i === 0 && " · current version"}</span>
            </span>
          </button>
        </li>
      ))}
    </ol>
  );
}

// Earlier versions of a document: look at one, and go back to it.
export default function VersionHistory({ ws, file, canEdit, onClose }) {
  const { myId, listVersions, restoreVersion } = useStore();
  const mobile = useIsMobile();
  const [versions, setVersions] = useState(null); // newest first
  const [picked, setPicked] = useState(null);
  const [details, setDetails] = useState(null); // the picked version's content
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let alive = true;
    listVersions(ws.id, file.id)
      .then((list) => {
        if (!alive) return;
        setVersions(list);
        if (!mobile) setPicked(list[0]); // a phone shows the list first
      })
      .catch((e) => alive && setError(e.message));
    return () => { alive = false; };
  }, []); // eslint-disable-line

  useEffect(() => {
    if (!picked) return;
    let alive = true;
    setDetails(null);
    setError("");
    workspaceApi.getVersion(ws.id, file.id, picked.id)
      .then((d) => alive && setDetails(d))
      .catch((e) => alive && setError(e.message));
    return () => { alive = false; };
  }, [picked]); // eslint-disable-line

  useEffect(() => {
    const close = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", close); // on the window, because the focus is lost when the Restore button turns off
    return () => window.removeEventListener("keydown", close);
  }, [onClose]);

  const isCurrent = picked && picked.id === versions[0].id;
  const missing = details?.missing_pictures ?? 0;
  const missingText = `${missing} ${missing === 1 ? "picture is" : "pictures are"}`;

  const restore = async () => {
    const warning = missing ? `\n\n${missingText} no longer stored and will be left out.` : "";
    if (!window.confirm(`Go back to the version from ${when(picked.saved_at)}?${warning}\n\nThe current version stays in this list, so you can undo this.`)) return;
    setBusy(true);
    setError("");
    const result = await restoreVersion(ws.id, file.id, picked.id); // on success the file opens again, which closes this
    if (result.error) {
      setError(result.error);
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-6 phone:p-0"
      onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <section ref={focus} tabIndex={-1} role="dialog" aria-modal="true" aria-labelledby="history-title"
        className="card flex h-full w-full max-w-6xl flex-col !p-0 shadow-xl outline-none phone:rounded-none phone:border-0 phone:pt-[env(safe-area-inset-top,0px)]">
        <header className="flex items-center justify-between gap-2 border-b px-4 py-2">
          {mobile && picked && <button type="button" aria-label="Back to the list" onClick={() => setPicked(null)} className="-ml-3 p-2.5"><ChevronLeft className="h-6 w-6" /></button>}
          <div className="min-w-0 flex-1">
            <h2 id="history-title" className="truncate font-semibold">{mobile && picked ? when(picked.saved_at) : "Version history"}</h2>
            <p className="truncate text-xs text-slate-500">{file.name}</p>
          </div>
          {canEdit && picked && !isCurrent && (
            <button type="button" className="btn-primary gap-2 disabled:opacity-50" disabled={!details || busy} onClick={restore}>
              <RotateCcw className="h-4 w-4" />{busy ? "Restoring…" : "Restore"}
            </button>
          )}
          <button type="button" aria-label="Close version history" onClick={onClose} className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 phone:p-3"><X className="h-5 w-5" /></button>
        </header>

        {error && <p role="alert" className="border-b px-4 py-2 text-sm text-red-600">{error}</p>}
        {!versions && !error && <p className="p-4 text-sm text-slate-500">Loading the versions…</p>}
        {versions && (
          <div className="flex min-h-0 flex-1">
            {!(mobile && picked) && <VersionList versions={versions} picked={picked} onPick={setPicked} myId={myId} />}
            {picked && (
              <div className="min-w-0 flex-1 overflow-auto bg-slate-200 p-4 phone:p-0">
                {missing > 0 && <p className="mb-3 text-sm text-slate-700 phone:m-3">{missingText} no longer stored, so this version shows without {missing === 1 ? "it" : "them"}.</p>}
                {details ? <VersionPreview key={picked.id} version={picked} details={details} /> : !error && <p className="p-2 text-sm text-slate-600">Loading this version…</p>}
              </div>
            )}
          </div>
        )}
        {versions && (
          <p className="border-t px-4 py-2 text-xs text-slate-500">
            {picked && "The colored lines show what changed in this version. "}
            {!(mobile && picked) && "Edits one person makes close together are usually kept as one version. The newest 30 versions are kept."}
          </p>
        )}
      </section>
    </div>
  );
}
