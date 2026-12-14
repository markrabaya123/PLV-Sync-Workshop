import { useState } from "react";
import { useParams } from "react-router-dom";
import { Search } from "lucide-react";
import FileMenu from "../files/FileMenu";
import FileRow from "../files/FileRow";
import NewFileMenu from "../files/NewFileMenu";
import { FILE_TYPES } from "../files/fileTypes";
import { newestFirst } from "../files/newestFirst";
import useWorkspacePresence from "../presence/useWorkspacePresence";
import { useStore } from "../store";

const byName = (a, b) => a.name.localeCompare(b.name, undefined, { numeric: true });
const SORTS = {
  updated: ["Last changed", newestFirst],
  name: ["Name", byName],
  type: ["Type", (a, b) => FILE_TYPES.indexOf(a.type) - FILE_TYPES.indexOf(b.type) || byName(a, b)],
};

// Every file in the workspace: find, sort, rename, copy and delete.
export default function Files() {
  const { id } = useParams();
  const { getWs, myId } = useStore();
  const peopleIn = useWorkspacePresence(id);
  const [query, setQuery] = useState("");
  const [type, setType] = useState("");
  const [sort, setSort] = useState("updated");
  const ws = getWs(id);
  const canEdit = ws.myRole !== "Viewer";

  const words = query.trim().toLowerCase();
  const files = ws.files
    .filter((f) => (!type || f.type === type) && f.name.toLowerCase().includes(words))
    .sort(SORTS[sort][1]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative w-72 phone:w-auto phone:flex-1 phone:basis-[55%]">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input className="input !pl-9" aria-label="Search files" placeholder="Search files…" value={query} onChange={(e) => setQuery(e.target.value)} />
        </div>
        {canEdit && <div className="order-1 ml-auto phone:order-none phone:ml-0"><NewFileMenu wid={id} /></div>}
        <select className="input !w-auto phone:flex-1" aria-label="Show" value={type} onChange={(e) => setType(e.target.value)}>
          <option value="">All types</option>
          {FILE_TYPES.map((t) => <option key={t}>{t}</option>)}
        </select>
        <select className="input !w-auto phone:flex-1" aria-label="Sort by" value={sort} onChange={(e) => setSort(e.target.value)}>
          {Object.entries(SORTS).map(([key, [label]]) => <option key={key} value={key}>{label}</option>)}
        </select>
      </div>

      <section className="card" aria-label="Files">
        <ul className="divide-y text-sm">
          {files.map((f) => {
            const people = peopleIn(f.id);
            const others = people.filter((p) => p.user_id !== myId);
            return <FileRow key={f.id} wid={id} file={f} people={people} myId={myId} menu={canEdit && <FileMenu ws={ws} file={f} others={others} />} />;
          })}
          {files.length === 0 && <li className="py-4 text-slate-500">{ws.files.length === 0 ? "No files yet." : "No files match."}</li>}
        </ul>
      </section>
    </div>
  );
}
