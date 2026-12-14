import { colorFor } from "../personColor";

// "3 changes since you were here", with who made them.
export default function ChangesBar({ changes, onShow, onDone }) {
  if (changes.length === 0) return null;
  const names = [...new Set(changes.flatMap((c) => c.people.map((p) => p.name)))];

  return (
    <div role="status" className="flex flex-wrap items-center justify-between gap-2 phone:shrink-0 phone:flex-nowrap border-b bg-slate-100 px-3 py-2 text-sm">
      <p className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <b>{changes.length} {changes.length === 1 ? "change" : "changes"} since you were here</b>
        {names.map((name) => (
          <span key={name} className="phone:hidden inline-flex items-center gap-1 text-slate-600">
            <span className="h-3 w-1.5 rounded-sm" style={{ background: colorFor(name) }} />{name}
          </span>
        ))}
      </p>
      <span className="flex shrink-0 gap-2">
        <button type="button" className="btn-primary" aria-label="Show changes" onClick={onShow}>Show<span className="phone:hidden">&nbsp;changes</span></button>
        <button type="button" className="btn-ghost" title="Remove the colored lines, only for you" onClick={onDone}>Done</button>
      </span>
    </div>
  );
}
