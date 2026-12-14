import { Link, useParams } from "react-router-dom";
import { useStore } from "../store";
import FileRow from "../files/FileRow";
import NewFileMenu from "../files/NewFileMenu";
import { newestFirst } from "../files/newestFirst";
import useWorkspacePresence from "../presence/useWorkspacePresence";
import { isOverdue } from "../tasks/priority";

const RECENT = 8; // files shown here; the Files page has them all

// tasks store who they are assigned to by name
function contribution(tasks, member) {
  const theirs = tasks.filter((t) => t.assignee === member.name);
  if (theirs.length === 0) return "No tasks assigned";
  return `${theirs.filter((t) => t.status === "Done").length} of ${theirs.length} ${theirs.length === 1 ? "task" : "tasks"} done`;
}

export default function WorkspaceOverview() {
  const { id } = useParams();
  const { getWs, myId } = useStore();
  const peopleIn = useWorkspacePresence(id);
  const ws = getWs(id);
  if (!ws) return <p className="text-sm text-slate-500">This workspace isn't available. It may have been deleted, or you're no longer a member.</p>;
  const done = ws.tasks.filter((t) => t.status === "Done").length;
  const overdue = ws.tasks.filter(isOverdue).length;
  const recent = [...ws.files].sort(newestFirst).slice(0, RECENT);
  const canEdit = ws.myRole !== "Viewer";
  const pct = ws.tasks.length ? Math.round((done / ws.tasks.length) * 100) : 0;

  return (
    <div className="grid gap-4 lg:grid-cols-3">
      <section className="card lg:col-span-2">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="font-semibold">{ws.files.length > RECENT ? "Recent Files" : "Files"}</h2>
          {canEdit && <NewFileMenu wid={id} />}
        </div>
        <ul className="divide-y text-sm">
          {recent.map((f) => <FileRow key={f.id} wid={id} file={f} people={peopleIn(f.id)} myId={myId} />)}
          {ws.files.length === 0 && <li className="py-4 text-slate-500">No files yet.</li>}
        </ul>
        {ws.files.length > RECENT && <Link to={`/w/${id}/files`} className="mt-2 inline-block text-sm font-medium text-brand-600 hover:underline phone:py-3">See all {ws.files.length} files</Link>}
      </section>

      <div className="space-y-4">
        <section className="card">
          <h2 className="mb-2 font-semibold">Task Progress</h2>
          <div className="h-3 overflow-hidden rounded-full bg-slate-200"><div className="h-full bg-brand-600" style={{ width: `${pct}%` }} /></div>
          <p className="mt-1 text-sm text-slate-500">{done} of {ws.tasks.length} done ({pct}%)</p>
          {overdue > 0 && <Link to={`/w/${id}/board`} className="text-sm font-medium text-red-600 hover:underline phone:-mb-3 phone:inline-block phone:py-3">{overdue} overdue</Link>}
        </section>
        <section className="card">
          <h2 className="mb-2 font-semibold">Members</h2>
          <ul className="space-y-2 text-sm">
            {ws.members.map((m) => (
              <li key={m.id}>
                <div className="flex justify-between gap-2"><span className="min-w-0 truncate">{m.name}</span><span className="text-slate-400">{m.role}</span></div>
                <p className="text-xs text-slate-500">{contribution(ws.tasks, m)}</p>
              </li>
            ))}
          </ul>
        </section>
        <section className="card">
          <h2 className="mb-2 font-semibold">Recent Activity</h2>
          <ul className="space-y-1 text-sm text-slate-600">{ws.activity.map((a, i) => <li key={i}>• {a}</li>)}</ul>
        </section>
      </div>
    </div>
  );
}