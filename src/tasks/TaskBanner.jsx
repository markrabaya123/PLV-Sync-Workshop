import { useState } from "react";
import { ListTodo, X } from "lucide-react";
import useLinkedTask from "./useLinkedTask";

// Above the editor when a file is opened from a task: what has to change, and where.
export default function TaskBanner({ ws, file }) {
  const { task, part } = useLinkedTask(ws, file);
  const [open, setOpen] = useState(true);
  if (!task || !open) return null;

  return (
    <div className="mb-3 flex items-start gap-2 rounded-lg border border-slate-200 bg-brand-100 px-3 py-2 text-sm">
      <ListTodo className="mt-0.5 h-4 w-4 shrink-0 text-brand-700" />
      <div className="min-w-0 flex-1">
        <p className="break-words"><b>{task.title}</b>{task.part_label && <> · {task.part_label}</>}</p>
        {task.description && <p className="whitespace-pre-wrap break-words text-slate-600">{task.description}</p>}
        {task.part_ref && part === null && <p className="text-red-600">That part was renamed or removed, so the file opened normally.</p>}
      </div>
      <button type="button" aria-label="Close task details" onClick={() => setOpen(false)} className="rounded p-0.5 text-slate-500 hover:bg-slate-100"><X className="h-4 w-4" /></button>
    </div>
  );
}
