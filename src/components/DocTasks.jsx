import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ListTodo, MessageSquare, X } from "lucide-react";

// right-click menu for selected text
export function SelectionMenu({ x, y, onComment, onTask, onClose }) {
  useEffect(() => {
    const away = (e) => {
      if (e.type === "keydown" ? e.key === "Escape" : !e.target.closest?.("[data-selection-menu]")) onClose();
    };
    const events = ["pointerdown", "keydown", "scroll", "resize"];
    events.forEach((n) => window.addEventListener(n, away, true));
    return () => events.forEach((n) => window.removeEventListener(n, away, true));
  }, [onClose]);

  const item = (label, Icon, onClick) => (
    <button type="button" role="menuitem" onMouseDown={(e) => e.preventDefault()} onClick={() => { onClose(); onClick(); }}
      className="flex w-full items-center gap-2 px-3 py-2 text-left text-sm hover:bg-slate-100">
      <Icon className="h-4 w-4" />{label}
    </button>
  );

  return (
    <div data-selection-menu role="menu" className="fixed z-[10000] w-48 rounded-lg border border-slate-200 bg-white py-1 shadow-xl"
      style={{ left: Math.min(x, window.innerWidth - 200), top: Math.min(y, window.innerHeight - 90) }}>
      {item("Comment", MessageSquare, onComment)}
      {item("Add to Kanban", ListTodo, onTask)}
    </div>
  );
}

export function TaskDialog({ quote, defaultTitle = "", status = "To Do", members, onAdd, onClose }) {
  const [title, setTitle] = useState(defaultTitle.slice(0, 200));
  const [description, setDescription] = useState("");
  const [assignee, setAssignee] = useState("");
  const [due, setDue] = useState("");
  const [priority, setPriority] = useState("Normal");
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    if (!title.trim() || busy) return;
    setBusy(true);
    if (!(await onAdd({ title: title.trim(), description, assignee, due, priority }))) setBusy(false);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
      onMouseDown={(e) => e.target === e.currentTarget && onClose()}
      onKeyDown={(e) => e.key === "Escape" && onClose()}>
      <form onSubmit={submit} role="dialog" aria-modal="true" aria-labelledby="new-task-title" className="card w-full max-w-md space-y-4 p-5 shadow-xl">
        <div className="flex items-center justify-between">
          <h2 id="new-task-title" className="text-lg font-semibold">New task</h2>
          <button type="button" aria-label="Close" onClick={onClose} className="rounded-lg p-1 text-slate-500 hover:bg-slate-100"><X className="h-5 w-5" /></button>
        </div>
        {quote && <p className="line-clamp-3 border-l-4 border-blue-400 pl-2 text-sm text-slate-500">{quote}</p>}
        <label className="block text-sm font-medium">
          Title
          <input className="input mt-1" autoFocus maxLength={200} placeholder="e.g. Write the introduction" value={title} onFocus={(e) => e.target.select()} onChange={(e) => setTitle(e.target.value)} />
        </label>
        <label className="block text-sm font-medium">
          Description <span className="font-normal text-slate-500">(optional)</span>
          <textarea className="input mt-1 resize-none" rows={3} maxLength={2000} placeholder="What needs to be done?" value={description} onChange={(e) => setDescription(e.target.value)} />
        </label>
        <div className="flex gap-3">
          <label className="flex-1 text-sm font-medium">
            Assign to
            <select className="input mt-1" value={assignee} onChange={(e) => setAssignee(e.target.value)}>
              <option value="">Nobody yet</option>
              {members.map((m) => <option key={m.id} value={m.name}>{m.name}</option>)}
            </select>
          </label>
          <label className="w-28 text-sm font-medium">
            Priority
            <select className="input mt-1" value={priority} onChange={(e) => setPriority(e.target.value)}>
              <option>High</option>
              <option>Normal</option>
              <option>Low</option>
            </select>
          </label>
          <label className="flex-1 text-sm font-medium">
            Due
            <input type="date" className="input mt-1" value={due} onChange={(e) => setDue(e.target.value)} />
          </label>
        </div>
        <p className="text-xs text-slate-500">It goes to <b>{status}</b> on the board.</p>
        <div className="flex justify-end gap-2">
          <button type="button" className="btn-ghost" onClick={onClose}>Cancel</button>
          <button className="btn-primary disabled:opacity-50" disabled={!title.trim() || busy}>Add task</button>
        </div>
      </form>
    </div>
  );
}

// shown when a task's highlight is clicked
export function TaskPopover({ x, y, tasks, boardLink, onClose }) {
  useEffect(() => {
    const away = (e) => {
      if (e.type === "keydown" ? e.key === "Escape" : !e.target.closest?.("[data-task-popover]")) onClose();
    };
    const events = ["pointerdown", "keydown", "scroll", "resize"];
    events.forEach((n) => window.addEventListener(n, away, true));
    return () => events.forEach((n) => window.removeEventListener(n, away, true));
  }, [onClose]);

  return (
    <div data-task-popover className="fixed z-[10000] max-h-64 w-64 overflow-y-auto rounded-lg border border-slate-200 bg-white p-3 shadow-xl"
      style={{ left: Math.max(8, Math.min(x, window.innerWidth - 270)), top: Math.max(8, Math.min(y + 12, window.innerHeight - 180)) }}>
      {tasks.map((t) => (
        <div key={t.id} className="mb-2">
          <p className="text-sm font-semibold">{t.title}</p>
          {t.description && <p className="line-clamp-3 text-xs text-slate-500">{t.description}</p>}
          <p className="mt-1 text-xs font-medium text-slate-600">{t.status === "Done" ? "✓ Done" : t.status} · {t.assignee || "Nobody yet"}</p>
        </div>
      ))}
      <Link to={boardLink} className="text-sm font-medium text-brand-600 hover:underline">Open board</Link>
    </div>
  );
}

// asked when resolving a comment whose task is unfinished
export function ResolveDialog({ tasks, onResolve, onDone, onClose }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
      onMouseDown={(e) => e.target === e.currentTarget && onClose()}
      onKeyDown={(e) => e.key === "Escape" && onClose()}>
      <div role="dialog" aria-modal="true" aria-labelledby="resolve-title" className="card w-full max-w-md space-y-3 p-5 shadow-xl">
        <h2 id="resolve-title" className="text-lg font-semibold">Mark the task done too?</h2>
        {tasks.map((t) => <p key={t.id} className="text-sm text-slate-500">"{t.title}" is still {t.status}.</p>)}
        <div className="flex flex-wrap justify-end gap-2">
          <button type="button" className="btn-ghost" onClick={onClose}>Cancel</button>
          <button type="button" className="btn-ghost" onClick={onResolve}>Just resolve</button>
          <button type="button" autoFocus className="btn-primary" onClick={onDone}>Mark done</button>
        </div>
      </div>
    </div>
  );
}
