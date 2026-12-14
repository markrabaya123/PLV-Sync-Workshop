import { Pencil, Trash2 } from "lucide-react";
import CardInfo from "./CardInfo";
import { COLUMNS } from "./columns";

const iconBtn = "flex h-11 w-11 items-center justify-center rounded-lg active:bg-slate-100";

function PhoneCard({ t, file, canEdit, onMove, onEdit, onDelete }) {
  return (
    <li className="card p-3">
      <CardInfo t={t} file={file} />
      {canEdit && (
        <div className="mt-2 flex items-center border-t pt-2">
          {/* a list instead of dragging; it always shows "Move to…" because the card leaves this tab */}
          <select aria-label={`Move ${t.title} to`} className="h-11 rounded-lg border border-slate-300 bg-white px-2 text-sm font-medium" value="" onChange={(e) => onMove(e.target.value)}>
            <option value="" disabled>Move to…</option>
            {COLUMNS.filter((c) => c !== t.status).map((c) => <option key={c}>{c}</option>)}
          </select>
          <span className="flex-1" />
          <button type="button" className={`${iconBtn} text-slate-500`} aria-label={`Edit ${t.title}`} onClick={onEdit}><Pencil className="h-5 w-5" /></button>
          <button type="button" className={`${iconBtn} text-red-500`} aria-label={`Delete ${t.title}`} onClick={onDelete}><Trash2 className="h-5 w-5" /></button>
        </div>
      )}
    </li>
  );
}

// The task board on phones: one column at a time, picked with tabs.
export default function PhoneBoard({ column, onColumn, tasksIn, sourceOf, canEdit, onMove, onEdit, onDelete }) {
  const tasks = tasksIn(column);
  return (
    <div className="space-y-3">
      <div className="grid grid-cols-3 gap-1 rounded-xl bg-slate-100 p-1">
        {COLUMNS.map((c) => (
          <button key={c} type="button" aria-pressed={c === column} onClick={() => onColumn(c)}
            className={`min-h-11 rounded-lg px-1 text-sm ${c === column ? "bg-white font-semibold shadow-sm" : "text-slate-600"}`}>
            {c} <span className="text-slate-500">({tasksIn(c).length})</span>
          </button>
        ))}
      </div>
      {tasks.length === 0 && <p className="py-8 text-center text-sm text-slate-500">No tasks in {column}.</p>}
      <ul className="space-y-3">
        {tasks.map((t) => (
          <PhoneCard key={t.id} t={t} file={sourceOf(t)} canEdit={canEdit} onMove={(to) => onMove(t, to)} onEdit={() => onEdit(t)} onDelete={() => onDelete(t)} />
        ))}
      </ul>
    </div>
  );
}
