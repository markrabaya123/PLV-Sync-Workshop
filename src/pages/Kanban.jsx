import { useState } from "react";
import { useParams } from "react-router-dom";
import {
  DndContext, DragOverlay, MouseSensor, TouchSensor,
  useSensor, useSensors, useDraggable, useDroppable, pointerWithin,
} from "@dnd-kit/core";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { useStore } from "../store";
import usePolling from "../hooks/usePolling";
import useIsMobile from "../hooks/useIsMobile";
import CardInfo from "../tasks/CardInfo";
import { COLUMNS } from "../tasks/columns";
import PhoneBoard from "../tasks/PhoneBoard";
import TaskDialog from "../tasks/TaskDialog";
import { byPriority } from "../tasks/priority";

const REFRESH_EVERY = 10000;

// links and buttons on a card must not start a drag
const noDrag = {
  onMouseDown: (e) => e.stopPropagation(),
  onTouchStart: (e) => e.stopPropagation(),
  onKeyDown: (e) => e.stopPropagation(),
};

function TaskCard({ t, file, canEdit, onEdit, onDelete }) {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({ id: t.id, disabled: !canEdit });
  return (
    <div
      ref={setNodeRef}
      {...(canEdit ? listeners : {})}
      {...(canEdit ? attributes : {})}
      style={{ touchAction: "manipulation" }}
      className={`card select-none p-3 ${canEdit ? "cursor-grab active:cursor-grabbing" : ""} ${isDragging ? "opacity-40" : ""}`}
    >
      <CardInfo t={t} file={file} linkProps={noDrag} />
      {canEdit && (
        <div className="mt-2 flex justify-end gap-1">
          <button type="button" className="p-1 text-slate-500" title="Edit" aria-label={`Edit ${t.title}`} onClick={onEdit} {...noDrag}>
            <Pencil className="h-4 w-4" />
          </button>
          <button type="button" className="p-1 text-red-500" title="Delete" aria-label={`Delete ${t.title}`} onClick={onDelete} {...noDrag}>
            <Trash2 className="h-4 w-4" />
          </button>
        </div>
      )}
    </div>
  );
}

function Column({ col, count, onAdd, children }) {
  const { setNodeRef, isOver } = useDroppable({ id: col });
  return (
    <div
      ref={setNodeRef}
      className={`min-w-0 rounded-xl border border-slate-300 p-3 transition ${isOver ? "bg-brand-100" : "bg-slate-100"}`}
    >
      <div className="mb-2 flex items-center justify-between">
        <h3 className="font-semibold">{col} <span className="text-slate-400">({count})</span></h3>
        {onAdd && (
          <button type="button" title={`Add task to ${col}`} aria-label={`Add task to ${col}`} onClick={onAdd} className="rounded-lg p-1 text-slate-500 hover:bg-slate-200">
            <Plus className="h-4 w-4" />
          </button>
        )}
      </div>
      <div className="min-h-[140px] space-y-2">{children}</div>
    </div>
  );
}

export default function Kanban() {
  const { id } = useParams();
  const { getWs, addTask, updateTask, moveTask, deleteTask, refreshBoard } = useStore();
  const ws = getWs(id);
  const canEdit = ws?.myRole === "Owner" || ws?.myRole === "Editor";
  const [dialog, setDialog] = useState(null); // { status } to add to that column, { task } to edit
  const [filter, setFilter] = useState("All");
  const [activeId, setActiveId] = useState(null);
  const [column, setColumn] = useState(COLUMNS[0]); // the one a phone shows
  const mobile = useIsMobile();

  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 200, tolerance: 8 } })
  );

  // groupmates' changes; not during a drag, so cards don't move under the pointer
  usePolling(() => refreshBoard(id), REFRESH_EVERY, !!ws && !activeId);

  if (!ws) {
    return <p className="text-sm text-slate-500">This workspace isn't available. It may have been deleted, or you're no longer a member.</p>;
  }

  const save = async (fields) => {
    const { error } = dialog.task
      ? await updateTask(id, dialog.task.id, fields)
      : await addTask(id, { ...fields, status: dialog.status });
    if (!error) setDialog(null);
    return error;
  };

  const tasks = ws.tasks.filter((t) => filter === "All" || t.assignee === filter);
  const tasksIn = (col) => tasks.filter((t) => t.status === col).sort(byPriority);
  const remove = (t) => window.confirm(`Delete "${t.title}"?`) && deleteTask(id, t.id);
  const edit = (t) => setDialog({ task: t });
  const activeTask = ws.tasks.find((t) => t.id === activeId);
  const sourceOf = (t) => {
    const found = ws.files.find((x) => x.id === String(t.file_id));
    return found && { id: found.id, name: found.name, type: found.type, wid: ws.id };
  };

  const onDragEnd = ({ active, over }) => {
    setActiveId(null);
    if (over && COLUMNS.includes(over.id)) moveTask(id, active.id, over.id);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <label className="flex min-w-0 items-center gap-2 text-sm">
          <span className="shrink-0 phone:sr-only">Assignee:</span>
          <select className="input w-44" value={filter} onChange={(e) => setFilter(e.target.value)}>
            <option value="All">{mobile ? "Everyone's tasks" : "All"}</option>
            {ws.members.map((m) => <option key={m.id}>{m.name}</option>)}
          </select>
        </label>
        {canEdit && (
          <button type="button" className="btn-primary gap-2" onClick={() => setDialog({ status: mobile ? column : COLUMNS[0] })} aria-haspopup="dialog">
            <Plus className="h-4 w-4" /> Add task
          </button>
        )}
      </div>

      {!canEdit && <p className="text-sm text-slate-500">You can view this board. Owners and editors can add and move tasks.</p>}

      {mobile ? (
        <PhoneBoard column={column} onColumn={setColumn} tasksIn={tasksIn} sourceOf={sourceOf} canEdit={canEdit}
          onMove={(t, to) => moveTask(id, t.id, to)} onEdit={edit} onDelete={remove} />
      ) : (
        <DndContext
          sensors={sensors}
          collisionDetection={pointerWithin}
          onDragStart={({ active }) => setActiveId(active.id)}
          onDragEnd={onDragEnd}
          onDragCancel={() => setActiveId(null)}
        >
          <div className="grid grid-cols-3 gap-4 pb-2">
            {COLUMNS.map((col) => {
              const colTasks = tasksIn(col);
              return (
                <Column key={col} col={col} count={colTasks.length} onAdd={canEdit ? () => setDialog({ status: col }) : undefined}>
                  {colTasks.map((t) => (
                    <TaskCard key={t.id} t={t} file={sourceOf(t)} canEdit={canEdit} onEdit={() => edit(t)} onDelete={() => remove(t)} />
                  ))}
                </Column>
              );
            })}
          </div>

          <DragOverlay>
            {activeTask ? (
              <div className="card cursor-grabbing p-3 shadow-lg"><CardInfo t={activeTask} file={sourceOf(activeTask)} /></div>
            ) : null}
          </DragOverlay>
        </DndContext>
      )}

      {dialog && <TaskDialog {...dialog} members={ws.members} tasks={ws.tasks} files={ws.files} onSave={save} onClose={() => setDialog(null)} />}
    </div>
  );
}