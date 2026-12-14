import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useStore } from "../store";
import { Plus, ChevronDown } from "lucide-react";
import FileIcon from "../components/FileIcon";
import useWorkspacePresence from "../presence/useWorkspacePresence";
import { isOverdue } from "../tasks/priority";

// tasks store who they are assigned to by name
function contribution(tasks, member) {
  const theirs = tasks.filter((t) => t.assignee === member.name);
  if (theirs.length === 0) return "No tasks assigned";
  return `${theirs.filter((t) => t.status === "Done").length} of ${theirs.length} ${theirs.length === 1 ? "task" : "tasks"} done`;
}

function Here({ people, myId }) {
  if (people.length === 0) return null;
  const names = people.map((p) => (p.user_id === myId ? "You" : p.name)).join(", ");
  return <p className="text-xs font-medium text-green-700">● In this file: {names}</p>;
}

export default function WorkspaceOverview() {
  const { id } = useParams();
  const { getWs, addFile, myId } = useStore();
  const peopleIn = useWorkspacePresence(id);
  const nav = useNavigate();
  const ws = getWs(id);
  const [open, setOpen] = useState(false);
  if (!ws) return <p className="text-sm text-slate-500">This workspace isn't available. It may have been deleted, or you're no longer a member.</p>;
  const done = ws.tasks.filter((t) => t.status === "Done").length;
  const overdue = ws.tasks.filter(isOverdue).length;
  const canEdit = ws.myRole !== "Viewer";
  const pct = ws.tasks.length ? Math.round((done / ws.tasks.length) * 100) : 0;

  const create = async (type) => {
    setOpen(false);
    const name = prompt(`${type} name`, `Untitled ${type}`);
    if (!name) return;
    const fid = await addFile(id, type, name);
    if (!fid) return;
    nav(`/w/${id}/doc/${fid}`);
  };

  return (
    <div className="grid gap-4 lg:grid-cols-3">
      <section className="card lg:col-span-2">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="font-semibold">Files</h2>
          {canEdit && <div className="relative">
            <button className="btn-primary" onClick={() => setOpen(!open)}>
              <Plus className="mr-1 h-4 w-4" />New File<ChevronDown className="ml-1 h-4 w-4" />
            </button>
            {open && (
              <>
              <div className="fixed inset-0 z-10" onClick={() => setOpen(false)} />
              <div className="absolute right-0 z-20 mt-1 w-44 rounded-lg border bg-white p-1 shadow-lg">
                {["Document", "Spreadsheet", "Slides", "Diagram", "Code"].map((t) => (
                  <button key={t} className="block w-full rounded px-3 py-2 text-left text-sm hover:bg-slate-100 phone:min-h-11" onClick={() => create(t)}>{t}</button>
                ))}
              </div>
              </>
            )}
          </div>}
        </div>
        <ul className="divide-y text-sm">
          {ws.files.map((f) => (
            <li key={f.id} className="relative flex items-center justify-between gap-3 py-2 phone:block phone:py-3">
              <div className="min-w-0">
                <Link to={`/w/${id}/doc/${f.id}`} className="flex items-center gap-2 font-medium hover:text-brand-600 phone:text-base phone:after:absolute phone:after:inset-0"><FileIcon type={f.type} /><span className="truncate">{f.name}</span>
                  {f.new_comments > 0 && <span className="shrink-0 rounded-full bg-red-600 px-2 text-xs font-semibold text-white">{f.new_comments} new</span>}
                </Link>
                <Here people={peopleIn(f.id)} myId={myId} />
              </div>
              <span className="shrink-0 text-slate-400">{f.type} · {f.updated}</span>
            </li>
          ))}
          {ws.files.length === 0 && <li className="py-4 text-slate-500">No files yet.</li>}
        </ul>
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