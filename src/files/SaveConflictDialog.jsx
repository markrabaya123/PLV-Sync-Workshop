import { useState } from "react";
import { useStore } from "../store";

// the box gets the focus, not a button: the student may be typing, and a space would press it
const focus = (el) => el?.focus();

// Shown when someone saved a newer version of a file while this student was changing it. Nothing is lost until they choose.
export default function SaveConflictDialog() {
  const { conflict, myId, resolveConflict } = useStore();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  if (!conflict) return null;

  const who = conflict.saved_by_id === myId ? "You" : conflict.saved_by ?? "Someone";
  const choose = async (choice) => {
    setBusy(true);
    setError("");
    const result = await resolveConflict(choice);
    setError(result.error ?? "");
    setBusy(false);
  };
  const option = "w-full rounded-lg border border-slate-300 p-3 text-left hover:bg-slate-100 disabled:opacity-50";

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/50 p-4">
      <div ref={focus} tabIndex={-1} role="alertdialog" aria-modal="true" aria-labelledby="conflict-title" aria-describedby="conflict-text" className="card max-h-full w-full max-w-md space-y-3 overflow-y-auto p-5 text-sm shadow-xl outline-none">
        <h2 id="conflict-title" className="text-lg font-semibold">{conflict.name} was changed</h2>
        <p id="conflict-text" className="text-slate-600">
          {who === "You" ? "You saved a newer version in another tab or device" : `${who} saved a newer version`} while you were editing here. Your latest changes aren't saved yet.
        </p>
        <button type="button" disabled={busy} onClick={() => choose("copy")} className={option}>
          <b className="block">Save mine as a copy</b>Keeps both. Your version becomes a new file, and this one shows the newer version.
        </button>
        <button type="button" disabled={busy} onClick={() => choose("theirs")} className={option}>
          <b className="block">Use the newer version</b>Your latest changes here will be lost.
        </button>
        <button type="button" disabled={busy} onClick={() => choose("mine")} className={option}>
          <b className="block text-red-600">Replace it with mine</b>The newer version will be lost.
        </button>
        {error && <p role="alert" className="text-red-600">{error}</p>}
      </div>
    </div>
  );
}
