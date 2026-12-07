import { useEffect, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import {
  DndContext, DragOverlay, MouseSensor, TouchSensor,
  useSensor, useSensors, useDraggable, useDroppable, pointerWithin,
} from "@dnd-kit/core";
import { User, CalendarDays, FileText, Plus, Trash2 } from "lucide-react";
import { useStore } from "../store";
import { TaskDialog } from "../components/DocTasks";
import { byUrgency, urgencyOf, PriorityMark, UrgencyBadge } from "../urgency";

const COLS = ["To Do", "In Progress", "Done"];

function CardInfo({ t, file }) {
  return (
    <>
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0 break-words text-sm font-medium">{t.title}</div>
        <PriorityMark priority={t.priority} />
      </div>
      {t.description && <p className="mt-1 line-clamp-3 whitespace-pre-wrap break-words text-xs text-slate-500">{t.description}</p>}
      <div className="mt-1 flex items-center gap-3 text-xs text-slate-500">
        {t.assignee && <span className="flex items-center gap-1"><User className="h-3 w-3" />{t.assignee}</span>}
        {urgencyOf(t) ? <UrgencyBadge task={t} /> : t.due && <span className="flex items-center gap-1"><CalendarDays className="h-3 w-3" />{t.due}</span>}
      </div>
      {file && t.anchor && (
        <Link
          to={`/w/${file.wid}/doc/${file.id}?at=${encodeURIComponent(t.anchor)}`}
          title="Open the text this task came from"
          onMouseDown={(e) => e.stopPropagation()}
          onTouchStart={(e) => e.stopPropagation()}
          onKeyDown={(e) => e.stopPropagation()}
          className="mt-2 flex min-w-0 items-center gap-1 text-xs font-medium text-brand-600 hover:underline"
        >
          <FileText className="h-3 w-3 shrink-0" /><span className="truncate">{file.name}</span>
        </Link>
      )}
    </>
  );
}

function TaskCard({ t, file, canEdit, onDelete }) {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({ id: t.id, disabled: !canEdit });
  return (
    <div
      ref={setNodeRef}
      {...(canEdit ? listeners : {})}
      {...(canEdit ? attributes : {})}
      style={{ touchAction: "manipulation" }}
      className={`card select-none p-3 ${canEdit ? "cursor-grab active:cursor-grabbing" : ""} ${isDragging ? "opacity-40" : ""}`}
    >
      <CardInfo t={t} file={file} />
      {canEdit && (
        <div className="mt-2 flex justify-end">
          <button
            className="p-1 text-red-500"
            title="Delete"
            onMouseDown={(e) => e.stopPropagation()}
            onTouchStart={(e) => e.stopPropagation()}
            onClick={onDelete}
          >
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
      className={`min-w-[80%] snap-start rounded-xl border border-slate-300 p-3 transition md:min-w-0 ${isOver ? "bg-brand-100" : "bg-slate-100"}`}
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
  const { getWs, addTask, moveTask, deleteTask } = useStore();
  const ws = getWs(id);
  const canEdit = ws?.myRole === "Owner" || ws?.myRole === "Editor";
  const [adding, setAdding] = useState(null); // column the new task goes to
  const [filter, setFilter] = useState("All");
  const [activeId, setActiveId] = useState(null);
  const scroller = useRef(null);

  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 200, tolerance: 8 } })
  );

  useEffect(() => {}, [ws?.tasks.length, filter]);

  if (!ws) {
    return <p className="text-sm text-slate-500">This workspace isn't available. It may have been deleted, or you're no longer a member.</p>;
  }

  const create = async (fields) => {
    const task = await addTask(id, { ...fields, status: adding });
    if (task) setAdding(null);
    return !!task;
  };

  const tasks = ws.tasks.filter((t) => filter === "All" || t.assignee === filter);
  const activeTask = ws.tasks.find((t) => t.id === activeId);
  const sourceOf = (t) => {
    const found = ws.files.find((x) => x.id === String(t.file_id));
    return found && { id: found.id, name: found.name, wid: ws.id };
  };

  const onDragEnd = ({ active, over }) => {
    setActiveId(null);
    if (over && COLS.includes(over.id)) moveTask(id, active.id, over.id);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <label className="flex items-center gap-2 text-sm">
          <span className="shrink-0">Assignee:</span>
          <select className="input w-44" value={filter} onChange={(e) => setFilter(e.target.value)}>
            <option>All</option>
            {ws.members.map((m) => <option key={m.id}>{m.name}</option>)}
          </select>
        </label>
        {canEdit && (
          <button type="button" className="btn-primary gap-2" onClick={() => setAdding("To Do")} aria-haspopup="dialog">
            <Plus className="h-4 w-4" /> Add task
          </button>
        )}
      </div>

      {!canEdit && <p className="text-sm text-slate-500">You can view this board. Owners and editors can add and move tasks.</p>}

      {canEdit && (
        <p className="text-xs text-slate-400 md:hidden">Press and hold a card, then drag it to another column. Swipe sideways to see all columns.</p>
      )}

      <DndContext
        sensors={sensors}
        collisionDetection={pointerWithin}
        onDragStart={({ active }) => setActiveId(active.id)}
        onDragEnd={onDragEnd}
        onDragCancel={() => setActiveId(null)}
      >
        <div ref={scroller} className="flex snap-x snap-mandatory gap-4 overflow-x-auto pb-2 md:grid md:grid-cols-3 md:overflow-visible">
          {COLS.map((col) => {
            const colTasks = tasks.filter((t) => t.status === col).sort(byUrgency);
            return (
              <Column key={col} col={col} count={colTasks.length} onAdd={canEdit ? () => setAdding(col) : undefined}>
                {colTasks.map((t) => (
                  <TaskCard key={t.id} t={t} file={sourceOf(t)} canEdit={canEdit} onDelete={() => deleteTask(id, t.id)} />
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

      {adding && <TaskDialog status={adding} members={ws.members} onAdd={create} onClose={() => setAdding(null)} />}
    </div>
  );
}