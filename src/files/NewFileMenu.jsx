import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { ChevronDown, Plus } from "lucide-react";
import { useStore } from "../store";
import { FILE_TYPES } from "./fileTypes";

// The New File button. It opens the new file once it is made.
export default function NewFileMenu({ wid }) {
  const { addFile } = useStore();
  const nav = useNavigate();
  const [open, setOpen] = useState(false);

  const create = async (type) => {
    setOpen(false);
    const name = prompt(`${type} name`, `Untitled ${type}`);
    if (!name) return;
    const fid = await addFile(wid, type, name);
    if (fid) nav(`/w/${wid}/doc/${fid}`);
  };

  return (
    <div className="relative shrink-0">
      <button type="button" className="btn-primary" aria-expanded={open} onClick={() => setOpen(!open)}>
        <Plus className="mr-1 h-4 w-4" />New File<ChevronDown className="ml-1 h-4 w-4" />
      </button>
      {open && (
        <>
          <div className="fixed inset-0 z-10" onClick={() => setOpen(false)} />
          <div className="absolute right-0 z-20 mt-1 w-44 rounded-lg border bg-white p-1 shadow-lg">
            {FILE_TYPES.map((t) => (
              <button key={t} type="button" className="block w-full rounded px-3 py-2 text-left text-sm hover:bg-slate-100 phone:min-h-11" onClick={() => create(t)}>{t}</button>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
