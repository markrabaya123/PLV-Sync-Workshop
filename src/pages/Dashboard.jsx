import { Plus } from "lucide-react";
import FileIcon from "../components/FileIcon";
import { Link } from "react-router-dom";
import { useStore } from "../store";
import ReceivedInvitations from "../invitations/ReceivedInvitations";
import { byPriority, daysLeft } from "../tasks/priority";
import SearchBox from "../search/SearchBox";
import { taskLink } from "../tasks/taskLink";
import { PriorityMark, UrgencyBadge } from "../tasks/TaskBadges";
import TaskIcon from "../tasks/TaskIcon";

export default function Dashboard() {
  const { user, workspaces } = useStore();
  const active = workspaces.filter((w) => !w.archived);
  const pending = active.flatMap((w) => w.tasks.filter((t) => t.status !== "Done").map((t) => ({ ...t, ws: w })));
  const mine = pending.filter((t) => t.assignee === user.name).sort(byPriority);
  // overdue or due within 3 days, with nobody on it
  const orphans = pending.filter((t) => !t.assignee && t.due && daysLeft(t.due) <= 3).sort(byPriority);
  const open = (t) => taskLink(t.ws.id, t) ?? `/w/${t.ws.id}/board`;
  const recent = active.flatMap((w) => w.files.map((f) => ({ ...f, ws: w })))
    .sort((a, b) => new Date(b.updated_at) - new Date(a.updated_at)).slice(0, 5);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Welcome, {user.name}</h1>
        <Link to="/workspaces" className="btn-primary"><Plus className="mr-1 h-4 w-4" />New Workspace</Link>
      </div>

      {/* on larger screens the search is in the header */}
      <SearchBox className="md:hidden" />

      <ReceivedInvitations className="card !p-0" />

      <section className="card">
        <h2 className="mb-2 font-semibold">Do next</h2>
        {mine.length === 0 && <p className="text-sm text-slate-500">Nothing assigned to you. All caught up!</p>}
        <ul className="divide-y text-sm">
          {mine.slice(0, 8).map((t) => (
            <li key={t.id}>
              <Link to={open(t)} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2 hover:text-brand-600">
                <TaskIcon name={t.icon} />
                <span className="min-w-0 flex-1 truncate font-medium">{t.title}</span>
                <PriorityMark task={t} />
                <span className="text-slate-500">{t.ws.name}</span>
                <span className="flex justify-end sm:w-40"><UrgencyBadge task={t} /></span>
              </Link>
            </li>
          ))}
        </ul>
        {mine.length > 8 && <p className="pt-2 text-xs text-slate-500">And {mine.length - 8} more on your boards.</p>}
        {orphans.length > 0 && (
          <p className="mt-2 text-sm text-red-600">
            {orphans.length} urgent {orphans.length === 1 ? "task has" : "tasks have"} no one assigned.{" "}
            <Link to={`/w/${orphans[0].ws.id}/board`} className="font-medium underline">Open board</Link>
          </p>
        )}
      </section>

      <section>
        <h2 className="mb-2 font-semibold">My Workspaces</h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {active.map((w) => (
            <Link key={w.id} to={`/w/${w.id}`} className="card hover:border-brand-500">
              <div className="font-semibold">{w.name}</div>
              <div className="text-sm text-slate-500">{w.files.length} files · {w.tasks.length} tasks · {w.members.length} members</div>
            </Link>
          ))}
        </div>
      </section>

      <div>
        <section className="card">
          <h2 className="mb-2 font-semibold">Recent Files</h2>
          <ul className="space-y-2 text-sm">
            {recent.map((f) => (
              <li key={f.id} className="flex justify-between">
                <Link to={`/w/${f.ws.id}/doc/${f.id}`} className="flex items-center gap-2 hover:text-brand-600">
                    <FileIcon type={f.type} />{f.name}
                    {f.new_comments > 0 && <span className="rounded-full bg-red-600 px-2 text-xs font-semibold text-white">{f.new_comments} new</span>}
                </Link>
                <span className="text-slate-400">{f.updated}</span>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  );
}