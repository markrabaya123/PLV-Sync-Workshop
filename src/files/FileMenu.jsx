import { useState } from "react";
import { Copy, EllipsisVertical, Pencil, Trash2 } from "lucide-react";
import ActionButton from "../components/ActionButton";
import { cut } from "../cut";
import { useStore } from "../store";

const itemCls = "flex w-full items-center gap-2 rounded px-3 py-2 text-left hover:bg-slate-100 phone:min-h-11";

// Rename, copy and delete. `others` are the other people who have the file open right now.
export default function FileMenu({ ws, file, others }) {
  const { renameFile, copyFile, deleteFile, myId } = useStore();
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);
  const canDelete = ws.myRole === "Owner" || file.created_by === myId; // the server checks this too

  const rename = () => {
    const name = prompt("New name", file.name)?.trim();
    if (name && name !== file.name) renameFile(ws.id, file.id, cut(name, 150));
  };
  const remove = () => {
    const tasks = ws.tasks.filter((t) => String(t.file_id) === file.id).length;
    const lines = [
      `Delete "${file.name}"?`,
      others.length > 0 && `${others.map((p) => p.name).join(", ")} ${others.length === 1 ? "has" : "have"} it open right now.`,
      "It is deleted for everyone in this workspace, with its comments and history. This can't be undone.",
      tasks > 0 && `${tasks === 1 ? "The task" : `The ${tasks} tasks`} about it will stay.`,
    ];
    if (confirm(lines.filter(Boolean).join("\n\n"))) deleteFile(ws.id, file.id);
  };

  return (
    <div className={`relative ${open ? "z-30" : "z-[1]"}`} onKeyDown={(e) => e.key === "Escape" && close()}>
      <button type="button" aria-label={`Options for ${file.name}`} aria-expanded={open} onClick={() => setOpen(!open)}
        className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 phone:-mr-2 phone:h-11 phone:w-11">
        <EllipsisVertical className="h-5 w-5" />
      </button>
      {open && (
        <>
          <div className="fixed inset-0 z-10" onClick={close} />
          <div className="absolute right-0 z-20 mt-1 w-44 rounded-lg border bg-white p-1 text-sm shadow-lg">
            <ActionButton action={{ label: "Rename", icon: Pencil, onClick: rename }} className={itemCls} iconClass="h-4 w-4" onUsed={close} />
            <ActionButton action={{ label: "Make a copy", icon: Copy, onClick: () => copyFile(ws.id, file.id) }} className={itemCls} iconClass="h-4 w-4" onUsed={close} />
            {canDelete && <ActionButton action={{ label: "Delete", icon: Trash2, onClick: remove }} className={`${itemCls} text-red-600`} iconClass="h-4 w-4" onUsed={close} />}
          </div>
        </>
      )}
    </div>
  );
}
