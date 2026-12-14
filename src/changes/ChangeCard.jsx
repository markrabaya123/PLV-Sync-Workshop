import { ChevronLeft, ChevronRight, X } from "lucide-react";
import { colorFor } from "../personColor";
import { diffWords } from "./diff";

const when = (iso) => {
  const date = new Date(iso);
  const day = date.toDateString() === new Date().toDateString() ? "Today" : date.toLocaleDateString("en-PH", { month: "short", day: "numeric" });
  return `${day}, ${date.toLocaleTimeString("en-PH", { hour: "numeric", minute: "2-digit" })}`;
};

function Words({ change }) {
  return diffWords(change.before, change.after).map(({ type, value }, i) => {
    if (type === "removed") return <del key={i} className="mr-0.5 text-slate-500">{value}</del>;
    if (type === "added") return <ins key={i} className="rounded-sm font-medium no-underline" style={{ background: `${change.color}33`, boxShadow: `inset 0 -2px ${change.color}` }}>{value}</ins>;
    return <span key={i}>{value}</span>;
  });
}

// Who changed one paragraph, when, and what is different.
export default function ChangeCard({ change, number, total, onStep, onClose, onDone }) {
  const edited = change.before !== change.after;
  return (
    <section aria-label={`Change ${number} of ${total}`} className="card fixed inset-x-4 bottom-4 z-30 mx-auto max-w-xl border-l-4 p-4 text-sm shadow-xl" style={{ borderLeftColor: change.color }}>
      <div className="mb-2 flex items-start justify-between gap-3">
        <ul>
          {change.people.map((p) => (
            <li key={p.user_id ?? p.name}><b style={{ color: colorFor(p.name) }}>{p.name}</b> <span className="text-slate-500">· {when(p.saved_at)}</span></li>
          ))}
        </ul>
        <button type="button" aria-label="Close change" onClick={onClose} className="rounded p-0.5 text-slate-500 hover:bg-slate-100"><X className="h-4 w-4" /></button>
      </div>
      <div aria-live="polite" className="max-h-40 space-y-2 overflow-y-auto whitespace-pre-wrap break-words">
        {change.removed.map((text, i) => <p key={i}><span className="text-xs font-medium text-red-600">Removed above: </span><del className="text-slate-500">{text}</del></p>)}
        {edited && <p>{change.before === "" && <span className="text-xs font-medium text-green-700">New: </span>}<Words change={change} /></p>}
      </div>
      <div className="mt-3 flex items-center justify-between">
        <span className="flex items-center gap-1">
          <button type="button" className="btn-ghost" aria-label="Previous change" onClick={() => onStep(-1)}><ChevronLeft className="h-4 w-4" /></button>
          <button type="button" className="btn-ghost" aria-label="Next change" onClick={() => onStep(1)}><ChevronRight className="h-4 w-4" /></button>
          <span className="ml-1 text-slate-500">{number} of {total}</span>
        </span>
        <button type="button" className="btn-ghost" onClick={onDone}>Done</button>
      </div>
    </section>
  );
}
