import { Flag } from "lucide-react";
import { urgencyOf } from "./priority";

const shortDate = (due) => new Date(`${due}T00:00`).toLocaleDateString([], { month: "short", day: "numeric" });

export function UrgencyBadge({ task }) {
  const u = urgencyOf(task);
  if (!u) return null;
  return <span className={`whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium ${u.cls}`}>{u.label} · {shortDate(task.due)}</span>;
}

const PRIORITY_STYLES = { High: "text-red-600", Normal: "text-slate-500", Low: "text-slate-400" };

export function PriorityMark({ task }) {
  if (!task.priority || task.status === "Done") return null;
  return (
    <span title={task.priority_reason} className={`flex items-center gap-1 whitespace-nowrap text-xs font-medium ${PRIORITY_STYLES[task.priority]}`}>
      {task.priority === "High" && <Flag className="h-3 w-3" />}{task.priority}
    </span>
  );
}
