import { Link } from "react-router-dom";
import FileIcon from "../components/FileIcon";

function Here({ people, myId }) {
  if (people.length === 0) return null;
  const names = people.map((p) => (p.user_id === myId ? "You" : p.name)).join(", ");
  return <p className="text-xs font-medium text-green-700">● In this file: {names}</p>;
}

// One file in a list. On phones the whole row opens it. `menu` sits at the right end.
export default function FileRow({ wid, file, people, myId, menu }) {
  return (
    <li className="relative flex items-center gap-3 py-2 phone:py-3">
      <div className="flex min-w-0 flex-1 items-center justify-between gap-3 phone:block">
        <div className="min-w-0">
          <Link to={`/w/${wid}/doc/${file.id}`} className="flex items-center gap-2 font-medium hover:text-brand-600 phone:text-base phone:after:absolute phone:after:inset-0">
            <FileIcon type={file.type} /><span className="truncate">{file.name}</span>
            {file.new_comments > 0 && <span className="shrink-0 rounded-full bg-red-600 px-2 text-xs font-semibold text-white">{file.new_comments} new</span>}
          </Link>
          <Here people={people} myId={myId} />
        </div>
        <span className="shrink-0 text-slate-400">{file.type} · {file.updated}</span>
      </div>
      {menu}
    </li>
  );
}
