import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Archive, ArchiveRestore, CheckSquare, FileText, FolderOpen, LayoutGrid, List, MoreVertical, Pencil, Plus, Search, Trash2, Users, X } from "lucide-react";
import { useStore } from "../store";
import ReceivedInvitations from "../invitations/ReceivedInvitations";

const COLORS = ["#4f46e5", "#0891b2", "#059669", "#d97706", "#db2777", "#7c3aed", "#dc2626", "#0d9488"];
const colorFor = (name = "") => COLORS[[...name].reduce((n, c) => n + c.charCodeAt(0), 0) % COLORS.length];
const plural = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;

export default function Workspaces() {
  const { workspaces, addWorkspace, renameWorkspace, archiveWorkspace, deleteWorkspace } = useStore();
  const [name, setName] = useState("");
  const [desc, setDesc] = useState("");
  const [q, setQ] = useState("");
  const [list, setList] = useState(() => {
    try { return localStorage.getItem("sw_ws_view") === "list"; } catch { return false; }
  });
  const [menu, setMenu] = useState(null); // id of the workspace whose menu is open
  const [creating, setCreating] = useState(false);
  const [archived, setArchived] = useState(false);

  useEffect(() => {
    if (!menu) return;
    const close = (e) => {
      if (e.type === "keydown" ? e.key === "Escape" : !e.target.closest("[data-ws-menu]")) setMenu(null);
    };
    document.addEventListener("pointerdown", close);
    document.addEventListener("keydown", close);
    return () => {
      document.removeEventListener("pointerdown", close);
      document.removeEventListener("keydown", close);
    };
  }, [menu]);

  const toggleView = () => {
    setList(!list);
    try { localStorage.setItem("sw_ws_view", list ? "grid" : "list"); } catch { /* ignore */ }
  };
  const closeCreate = () => {
    setCreating(false);
    setName(""); setDesc("");
  };
  const create = (e) => {
    e.preventDefault();
    if (!name.trim()) return;
    addWorkspace(name.trim(), desc.trim());
    closeCreate();
    setArchived(false);
  };
  const rename = (w) => {
    const n = prompt("New name", w.name)?.trim();
    if (n) renameWorkspace(w.id, n);
  };
  const inTab = workspaces.filter((w) => w.archived === archived);
  const shown = inTab.filter((w) => w.name.toLowerCase().includes(q.toLowerCase()));
  const archivedCount = workspaces.filter((w) => w.archived).length;

  const tab = (value, label, count) => (
    <button
      type="button"
      aria-pressed={archived === value}
      onClick={() => setArchived(value)}
      className={`rounded-lg px-3 py-1.5 text-sm font-medium phone:min-h-11 ${archived === value ? "bg-brand-100 text-brand-700" : "text-slate-600 hover:bg-slate-100"}`}
    >
      {label} ({count})
    </button>
  );

  const item = (label, Icon, onClick, color = "") => (
    <button type="button" onClick={() => { setMenu(null); onClick(); }} className={`flex w-full items-center gap-2 px-3 py-2 text-left text-sm hover:bg-slate-100 phone:min-h-11 ${color}`}>
      <Icon className="h-4 w-4" /> {label}
    </button>
  );

  const dots = (w) => (
    <div data-ws-menu className="relative z-10 shrink-0">
      <button type="button" aria-label={`Options for ${w.name}`} aria-expanded={menu === w.id} onClick={() => setMenu(menu === w.id ? null : w.id)} className="rounded-lg p-2 text-slate-500 phone:p-3.5 hover:bg-slate-100">
        <MoreVertical className="h-4 w-4" />
      </button>
      {menu === w.id && (
        <div className="absolute right-0 top-full z-20 w-40 rounded-lg border border-slate-200 bg-white py-1 shadow-lg">
          {item("Rename", Pencil, () => rename(w))}
          {item(w.archived ? "Restore" : "Archive", w.archived ? ArchiveRestore : Archive, () => archiveWorkspace(w.id))}
          <div className="my-1 border-t border-slate-200" />
          {item("Delete", Trash2, () => confirm(`Delete "${w.name}"?`) && deleteWorkspace(w.id), "text-red-600")}
        </div>
      )}
    </div>
  );

  const stats = (w) => {
    const left = w.tasks.filter((t) => t.status !== "Done").length;
    const tasks = !w.tasks.length ? "No tasks" : left ? `${plural(left, "task")} left` : "All done";
    return (
      <div className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-slate-500">
        <span className="flex items-center gap-1"><Users className="h-3.5 w-3.5" />{plural(w.members.length, "member")}</span>
        <span className="flex items-center gap-1"><FileText className="h-3.5 w-3.5" />{plural(w.files.length, "file")}</span>
        <span className="flex items-center gap-1"><CheckSquare className="h-3.5 w-3.5" />{tasks}</span>
      </div>
    );
  };

  // the link's ::after covers the whole card, so clicking anywhere opens it
  const title = (w) => (
    <div className="flex min-w-0 flex-1 items-center gap-3">
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg font-bold text-white" style={{ background: colorFor(w.name) }}>
        {w.name?.[0]?.toUpperCase()}
      </span>
      <div className="min-w-0">
        <Link to={`/w/${w.id}`} className="block truncate font-semibold after:absolute after:inset-0 after:content-['']">{w.name}</Link>
        <p className="truncate text-sm text-slate-500">{w.description || "No description"}</p>
      </div>
    </div>
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="text-2xl font-bold">Workspaces</h1>
        <div className="flex gap-1">
          {tab(false, "Active", workspaces.length - archivedCount)}
          {tab(true, "Archived", archivedCount)}
        </div>
        <div className="ml-auto flex flex-wrap items-center gap-2 phone:w-full phone:flex-nowrap">
          <div className="relative phone:flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input className="input !pl-9" aria-label="Search workspaces" placeholder="Search workspaces…" value={q} onChange={(e) => setQ(e.target.value)} />
          </div>
          <button className="btn-ghost" onClick={toggleView} title={list ? "Grid view" : "List view"} aria-label={list ? "Grid view" : "List view"}>
            {list ? <LayoutGrid className="h-4 w-4" /> : <List className="h-4 w-4" />}
          </button>
          <button className="btn-primary gap-2" onClick={() => setCreating(true)} aria-haspopup="dialog">
            <Plus className="h-4 w-4" /> New
          </button>
        </div>
      </div>

      {creating && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          onMouseDown={(e) => e.target === e.currentTarget && closeCreate()}
          onKeyDown={(e) => e.key === "Escape" && closeCreate()}
        >
          <form onSubmit={create} role="dialog" aria-modal="true" aria-labelledby="new-ws-title" className="card w-full max-w-md space-y-4 p-5 shadow-xl">
            <div className="flex items-center justify-between">
              <h2 id="new-ws-title" className="text-lg font-semibold">New workspace</h2>
              <button type="button" aria-label="Close" onClick={closeCreate} className="rounded-lg p-1 text-slate-500 hover:bg-slate-100">
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="flex items-center gap-3">
              <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg text-lg font-bold text-white" style={{ background: colorFor(name.trim()) }}>
                {name.trim()[0]?.toUpperCase() || "?"}
              </span>
              <label className="flex-1 text-sm font-medium">
                Name
                <input className="input mt-1" autoFocus placeholder="e.g. Research Methods" value={name} onChange={(e) => setName(e.target.value)} />
              </label>
            </div>
            <label className="block text-sm font-medium">
              Description <span className="font-normal text-slate-500">(optional)</span>
              <textarea className="input mt-1 resize-none" rows={3} placeholder="What is your group working on?" value={desc} onChange={(e) => setDesc(e.target.value)} />
            </label>
            <div className="flex justify-end gap-2">
              <button type="button" className="btn-ghost" onClick={closeCreate}>Cancel</button>
              <button className="btn-primary disabled:opacity-50" disabled={!name.trim()}>Create workspace</button>
            </div>
          </form>
        </div>
      )}

      <ReceivedInvitations className="card !p-0" />

      {shown.length === 0 ? (
        <div className="card flex flex-col items-center py-12 text-center">
          <FolderOpen className="mb-3 h-10 w-10 text-slate-300" />
          <p className="font-semibold">{q ? "No matches" : archived ? "Nothing archived" : "No workspaces yet"}</p>
          <p className="text-sm text-slate-500">
            {q ? "Try a different name." : archived ? "Archived workspaces show up here." : "Create one to start working with your group."}
          </p>
        </div>
      ) : (
        <div className={list ? "space-y-2" : "grid grid-cols-[repeat(auto-fill,minmax(16rem,1fr))] gap-3"}>
          {shown.map((w) =>
            list ? (
              <div key={w.id} className="card relative flex flex-wrap items-center gap-3 py-2 transition hover:shadow-md">
                {title(w)}
                <div className="order-last w-full md:order-none md:w-auto">{stats(w)}</div>
                {w.myRole === "Owner" && dots(w)}
              </div>
            ) : (
              <div key={w.id} className="card relative flex flex-col gap-3 transition hover:shadow-md">
                <div className="flex items-start gap-1">{title(w)}{w.myRole === "Owner" && dots(w)}</div>
                {stats(w)}
              </div>
            )
          )}
        </div>
      )}
    </div>
  );
}
