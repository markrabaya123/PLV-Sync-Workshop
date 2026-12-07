import { Flag } from "lucide-react";

const SOON_DAYS = 3;

// whole days from today (local time) to a "YYYY-MM-DD" date
export function daysLeft(due) {
  const [y, m, d] = due.split("-").map(Number);
  const now = new Date();
  return Math.round((Date.UTC(y, m - 1, d) - Date.UTC(now.getFullYear(), now.getMonth(), now.getDate())) / 86400000);
}

export function urgencyOf(t) {
  if (!t.due || t.status === "Done") return null;
  const n = daysLeft(t.due);
  if (n < 0) return { label: "Overdue", cls: "bg-red-100 text-red-700" };
  if (n === 0) return { label: "Due today", cls: "bg-orange-100 text-orange-800" };
  if (n <= SOON_DAYS) return { label: "Due soon", cls: "bg-yellow-100 text-yellow-800" };
  return { label: "Upcoming", cls: "bg-slate-100 text-slate-600" };
}

const RANK = { High: 0, Normal: 1, Low: 2 };

// earliest date first (so overdue leads), then priority; tasks without a date go last
export const byUrgency = (a, b) =>
  (a.due || "9999").localeCompare(b.due || "9999") || (RANK[a.priority] ?? 1) - (RANK[b.priority] ?? 1);

const shortDate = (due) => new Date(`${due}T00:00`).toLocaleDateString([], { month: "short", day: "numeric" });

export function UrgencyBadge({ task }) {
  const u = urgencyOf(task);
  if (!u) return null;
  return <span className={`whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium ${u.cls}`}>{u.label} · {shortDate(task.due)}</span>;
}

export function PriorityMark({ priority }) {
  if (priority === "High") return <span className="flex items-center gap-1 whitespace-nowrap text-xs font-medium text-red-600"><Flag className="h-3 w-3" />High</span>;
  if (priority === "Low") return <span className="whitespace-nowrap text-xs text-slate-400">Low</span>;
  return null;
}
