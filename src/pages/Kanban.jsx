import { useEffect, useRef, useState } from "react";
import { useParams } from "react-router-dom";
import {
  DndContext, DragOverlay, MouseSensor, TouchSensor,
  useSensor, useSensors, useDraggable, useDroppable, pointerWithin,
} from "@dnd-kit/core";
import { User, CalendarDays, Trash2, ChevronLeft, ChevronRight } from "lucide-react";
import { useStore } from "../store";

const COLS = ["To Do", "In Progress", "Done"];

function CardInfo({ t }) {
  return (
    <>
      <div className="text-sm font-medium">{t.title}</div>
      <div className="mt-1 flex items-center gap-3 text-xs text-slate-500">
        <span className="flex items-center gap-1"><User className="h-3 w-3" />{t.assignee}</span>
        {t.due && <span className="flex items-center gap-1"><CalendarDays className="h-3 w-3" />{t.due}</span>}
      </div>
    </>
  );
}

function TaskCard({ t, onDelete }) {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({ id: t.id });
  return (
    <div
      ref={setNodeRef}
      {...listeners}
      {...attributes}
      style={{ touchAction: "manipulation" }}
      className={`card cursor-grab select-none p-3 active:cursor-grabbing ${isDragging ? "opacity-40" : ""}`}
    >
      <CardInfo t={t} />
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
    </div>
  );
}

function Column({ col, count, children }) {
  const { setNodeRef, isOver } = useDroppable({ id: col });
  return (
    <div
      ref={setNodeRef}
      className={`min-w-[80%] snap-start rounded-xl border border-slate-300 p-3 transition md:min-w-0 ${isOver ? "bg-brand-100" : "bg-slate-100"}`}
    >
      <h3 className="mb-2 font-semibold">{col} <span className="text-slate-400">({count})</span></h3>
      <div className="min-h-[140px] space-y-2">{children}</div>
    </div>
  );
}

export default function Kanban() {
  const { id } = useParams();
  const { getWs, addTask, moveTask, deleteTask } = useStore();
  const ws = getWs(id);
  const [f, setF] = useState({ title: "", assignee: ws.members[0]?.name || "", due: "" });
  const [filter, setFilter] = useState("All");
  const [activeId, setActiveId] = useState(null);

  const scroller = useRef(null);
const [cur, setCur] = useState(0);
const [edge, setEdge] = useState({ left: false, right: true });

const onScroll = () => {
  const el = scroller.current;
  if (!el) return;
  let best = 0, dist = Infinity;
  [...el.children].forEach((k, i) => {
    const d = Math.abs(k.offsetLeft - el.scrollLeft);
    if (d < dist) { dist = d; best = i; }
  });
  setCur(best);
  setEdge({
    left: el.scrollLeft > 4,
    right: el.scrollLeft + el.clientWidth < el.scrollWidth - 4,
  });
};
useEffect(onScroll, [ws.tasks.length, filter]);

const goTo = (i) => {
  const el = scroller.current;
  el?.scrollTo({ left: el.children[i].offsetLeft, behavior: "smooth" });
};

  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 200, tolerance: 8 } })
  );

  const add = (e) => {
    e.preventDefault();
    if (!f.title.trim()) return;
    addTask(id, f);
    setF({ ...f, title: "", due: "" });
  };

  const tasks = ws.tasks.filter((t) => filter === "All" || t.assignee === filter);
  const activeTask = ws.tasks.find((t) => t.id === activeId);

  const onDragEnd = ({ active, over }) => {
    setActiveId(null);
    if (over && COLS.includes(over.id)) moveTask(id, active.id, over.id);
  };

  return (
    <div className="space-y-4">
      <form onSubmit={add} className="card flex flex-col gap-2 md:flex-row">
        <input className="input" placeholder="+ Add card (task title)" value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} />
        <select className="input md:w-48" value={f.assignee} onChange={(e) => setF({ ...f, assignee: e.target.value })}>
          {ws.members.map((m) => <option key={m.id}>{m.name}</option>)}
        </select>
        <input type="date" className="input md:w-40" value={f.due} onChange={(e) => setF({ ...f, due: e.target.value })} />
        <button className="btn-primary">Add</button>
      </form>

      <div className="flex items-center gap-2 text-sm">
        <span className="shrink-0">Filter by assignee:</span>
        <select className="input md:w-48" value={filter} onChange={(e) => setFilter(e.target.value)}>
          <option>All</option>
          {ws.members.map((m) => <option key={m.id}>{m.name}</option>)}
        </select>
      </div>

      <p className="text-xs text-slate-400 md:hidden">Press and hold a card, then drag it to another column. Swipe sideways to see all columns.</p>

      <DndContext
        sensors={sensors}
        collisionDetection={pointerWithin}
        onDragStart={({ active }) => setActiveId(active.id)}
        onDragEnd={onDragEnd}
        onDragCancel={() => setActiveId(null)}
      >
        <div className="flex snap-x snap-mandatory gap-4 overflow-x-auto pb-2 md:grid md:grid-cols-3 md:overflow-visible">
          {COLS.map((col) => {
            const colTasks = tasks.filter((t) => t.status === col);
            return (
              <Column key={col} col={col} count={colTasks.length}>
                {colTasks.map((t) => (
                  <TaskCard key={t.id} t={t} onDelete={() => deleteTask(id, t.id)} />
                ))}
              </Column>
            );
          })}
        </div>

        <DragOverlay>
          {activeTask ? (
            <div className="card cursor-grabbing p-3 shadow-lg"><CardInfo t={activeTask} /></div>
          ) : null}
        </DragOverlay>
      </DndContext>
    </div>
  );
}