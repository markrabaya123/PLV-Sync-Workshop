// Checkboxes for the unfinished tasks that can't move until this one is done.
export default function WaitingTasksField({ tasks, value, onChange }) {
  if (tasks.length === 0) return null;
  const toggle = (id) => onChange(value.includes(id) ? value.filter((x) => x !== id) : [...value, id]);

  return (
    <fieldset>
      <legend className="text-sm font-medium">Which tasks are waiting for this one? <span className="font-normal text-slate-500">(optional)</span></legend>
      <div className="mt-1 max-h-32 overflow-y-auto phone:max-h-56 rounded-lg border border-slate-300 p-1">
        {tasks.map((t) => (
          <label key={t.id} className="flex items-center gap-2 rounded px-2 py-1 text-sm hover:bg-slate-100 phone:min-h-11">
            <input type="checkbox" checked={value.includes(t.id)} onChange={() => toggle(t.id)} />
            <span className="min-w-0 truncate">{t.title}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
