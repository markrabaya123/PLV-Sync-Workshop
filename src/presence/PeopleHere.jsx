import { useContext, useEffect, useRef, useState } from "react";
import { useStore } from "../store";
import { colorFor } from "../personColor";
import { FilePeople } from "./useFilePresence";

const MAX_CIRCLES = 3;
const initials = (name) => (name ?? "?").split(/\s+/).filter(Boolean).map((w) => Array.from(w)[0]).filter((_, i, all) => i === 0 || i === all.length - 1).join("").toUpperCase();

function Circle({ person }) {
  return (
    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border-2 border-white text-[11px] font-bold text-white" style={{ background: colorFor(person.name) }}>
      {initials(person.name)}
    </span>
  );
}

// The circles on an editor's title bar; click them to see who is in the file and who is editing.
export default function PeopleHere() {
  const people = useContext(FilePeople);
  const { myId } = useStore();
  const [open, setOpen] = useState(false);
  const box = useRef(null);

  useEffect(() => {
    if (!open) return;
    const outside = (e) => { if (!box.current?.contains(e.target)) setOpen(false); };
    document.addEventListener("pointerdown", outside);
    return () => document.removeEventListener("pointerdown", outside);
  }, [open]);

  if (people.length === 0) return null;
  const count = `${people.length} ${people.length === 1 ? "person" : "people"} here`;

  return (
    <div ref={box} className={`relative ${people.length === 1 ? "phone:hidden" : ""}`} onKeyDown={(e) => e.key === "Escape" && setOpen(false)}>
      <button type="button" aria-expanded={open} aria-label={`${count}. Show names`} title={people.map((p) => p.name).join(", ")} onClick={() => setOpen(!open)} className="flex items-center gap-1.5 rounded-full py-0.5 pr-2 text-xs hover:bg-white/15 phone:min-h-11 phone:px-1">
        <span className="flex -space-x-2">{people.slice(0, MAX_CIRCLES).map((p) => <Circle key={p.user_id} person={p} />)}</span>
        <span className="phone:hidden">{count}</span>
      </button>
      {open && (
        // on phones it spans the screen, because the circles can be at either side
        <ul className="fixed inset-x-4 z-30 mt-1 space-y-2 rounded-lg border border-slate-200 bg-white p-3 text-sm text-slate-800 shadow-xl sm:absolute sm:inset-x-auto sm:right-0 sm:w-64">
          {people.map((p) => (
            <li key={p.user_id} className="flex items-center gap-2">
              <Circle person={p} />
              <span className="min-w-0 flex-1 truncate">{p.name}{p.user_id === myId && " (you)"}</span>
              <span className={p.editing ? "font-medium text-green-700" : "text-slate-500"}>{p.editing ? "Editing" : "Viewing"}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
