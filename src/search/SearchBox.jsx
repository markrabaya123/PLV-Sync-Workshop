import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { FolderOpen, ListTodo } from "lucide-react";
import FileIcon from "../components/FileIcon";
import { useStore } from "../store";
import { searchWorkspaces } from "./searchWorkspaces";

function ResultIcon({ result }) {
  const className = "h-4 w-4 shrink-0 text-slate-500";
  if (result.kind === "File") return <FileIcon type={result.type} className={className} />;
  const Icon = result.kind === "Task" ? ListTodo : FolderOpen;
  return <Icon className={className} />;
}

export default function SearchBox({ className = "" }) {
  const { workspaces } = useStore();
  const nav = useNavigate();
  const [text, setText] = useState("");
  const [open, setOpen] = useState(false);
  const box = useRef(null);
  const results = searchWorkspaces(workspaces, text);
  const showing = open && text.trim() !== "";

  useEffect(() => {
    if (!open) return;
    const outside = (e) => { if (!box.current?.contains(e.target)) setOpen(false); };
    document.addEventListener("pointerdown", outside);
    return () => document.removeEventListener("pointerdown", outside);
  }, [open]);

  const done = () => {
    setOpen(false);
    setText("");
  };
  // close when the Tab key moves on to something else
  const leave = (e) => {
    if (e.relatedTarget && !box.current.contains(e.relatedTarget)) setOpen(false);
  };
  // Enter opens the first result
  const submit = (e) => {
    e.preventDefault();
    if (!results.length) return;
    nav(results[0].to);
    done();
  };

  return (
    <form ref={box} role="search" onSubmit={submit} onKeyDown={(e) => e.key === "Escape" && setOpen(false)} onBlur={leave} className={`relative ${className}`}>
      <input
        className="input"
        placeholder="Search files and tasks…"
        aria-label="Search workspaces, files and tasks"
        value={text}
        onFocus={() => setOpen(true)}
        onChange={(e) => { setText(e.target.value); setOpen(true); }}
      />
      {showing && (
        <div className="absolute inset-x-0 top-full z-50 mt-1 max-h-96 min-w-72 overflow-y-auto rounded-lg border border-slate-200 bg-white py-1 shadow-xl">
          {results.length === 0 && <p className="px-3 py-4 text-center text-sm text-slate-500">No matches. Try a file name or a task title.</p>}
          {results.map((r) => (
            <Link key={r.key} to={r.to} onClick={done} className="flex items-center gap-2 px-3 py-2 text-sm hover:bg-slate-100">
              <ResultIcon result={r} />
              <span className="min-w-0 flex-1">
                <span className="block truncate font-medium">{r.title}</span>
                {r.where && <span className="block truncate text-xs text-slate-500">{r.where}</span>}
              </span>
              <span className="text-xs text-slate-400">{r.kind}</span>
            </Link>
          ))}
        </div>
      )}
    </form>
  );
}
