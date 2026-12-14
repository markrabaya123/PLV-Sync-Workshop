import { useState } from "react";
import { X } from "lucide-react";

const safeName = (name) => name.replace(/[\\/:*?"<>|]/g, "-").trim();

// Asks for a name and a file type before downloading. Each editor passes the types it can make:
// formats is [{ id, label, hint, action, run(name) }]; action is the button's text when it isn't a download.
export default function ExportDialog({ name: fileName, formats, onClose }) {
  const [name, setName] = useState(fileName);
  const [id, setId] = useState(formats[0].id);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const format = formats.find((f) => f.id === id);

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      await format.run(safeName(name) || safeName(fileName) || "File");
      onClose();
    } catch {
      setError("Couldn't make the file. Try again, or pick another type.");
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
      onMouseDown={(e) => e.target === e.currentTarget && onClose()}
      onKeyDown={(e) => e.key === "Escape" && onClose()}>
      <form onSubmit={submit} role="dialog" aria-modal="true" aria-labelledby="export-title" className="card max-h-full w-full max-w-md space-y-4 overflow-y-auto p-5 text-sm text-slate-800 shadow-xl">
        <div className="flex items-center justify-between">
          <h2 id="export-title" className="text-lg font-semibold">Export</h2>
          <button type="button" aria-label="Close" onClick={onClose} className="rounded-lg p-1 text-slate-500 hover:bg-slate-100 phone:-mr-2 phone:p-3"><X className="h-5 w-5" /></button>
        </div>
        <label className="block font-medium">
          File name
          <input className="input mt-1" maxLength={150} value={name} onChange={(e) => setName(e.target.value)} />
        </label>
        <fieldset className="space-y-2">
          <legend className="mb-1 font-medium">File type</legend>
          {formats.map((f, i) => (
            <label key={f.id} className={`flex cursor-pointer items-start gap-3 rounded-lg border p-3 ${f.id === id ? "border-brand-600 bg-brand-50" : "border-slate-300 hover:bg-slate-100"}`}>
              <input type="radio" name="format" autoFocus={i === 0} checked={f.id === id} onChange={() => setId(f.id)} className="mt-0.5 accent-brand-600" />
              <span><b className="block font-medium">{f.label}</b>{f.hint && <span className="text-slate-600">{f.hint}</span>}</span>
            </label>
          ))}
        </fieldset>
        {error && <p role="alert" className="text-red-600">{error}</p>}
        <div className="flex justify-end gap-2">
          <button type="button" className="btn-ghost" onClick={onClose}>Cancel</button>
          <button className="btn-primary" disabled={busy}>{busy ? "Exporting…" : format.action ?? "Download"}</button>
        </div>
      </form>
    </div>
  );
}
