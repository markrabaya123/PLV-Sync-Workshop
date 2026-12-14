const SOON_DAYS = 3;

// whole days from today (local time) to a "YYYY-MM-DD" date
export function daysLeft(due) {
  const [y, m, d] = due.split("-").map(Number);
  const now = new Date();
  return Math.round((Date.UTC(y, m - 1, d) - Date.UTC(now.getFullYear(), now.getMonth(), now.getDate())) / 86400000);
}

export const isOverdue = (t) => t.status !== "Done" && !!t.due && daysLeft(t.due) < 0;

export function urgencyOf(t) {
  if (!t.due || t.status === "Done") return null;
  const n = daysLeft(t.due);
  if (n < 0) return { label: "Overdue", cls: "bg-red-100 text-red-700" };
  if (n === 0) return { label: "Due today", cls: "bg-orange-100 text-orange-800" };
  if (n <= SOON_DAYS) return { label: "Due soon", cls: "bg-yellow-100 text-yellow-800" };
  return { label: "Upcoming", cls: "bg-slate-100 text-slate-600" };
}

// the server scores each task (PriorityCalculator.php), so High always leads; ties go to the earliest date
export const byPriority = (a, b) =>
  (b.priority_score ?? 0) - (a.priority_score ?? 0) || (a.due || "9999").localeCompare(b.due || "9999");
