import { useState } from "react";
import { X } from "lucide-react";
import { cut } from "../cut";
import useIsMobile from "../hooks/useIsMobile";
import FilePartField from "./FilePartField";
import { currentPart } from "./fileParts";
import IconPicker from "./IconPicker";
import WaitingTasksField from "./WaitingTasksField";

// the values are the ones the server scores (PriorityCalculator.php)
const IMPACTS = [
  ["Minor", "Not much, it can wait"],
  ["Moderate", "It slows the group down"],
  ["Major", "Serious: lower grade or missed submission"],
];
const EFFORTS = [["", "Not sure"], ["1", "1 day or less"], ["3", "2 to 3 days"], ["7", "About a week"], ["14", "2 weeks or more"]];

const toForm = (t) => ({
  title: t?.title ?? "",
  description: t?.description ?? "",
  icon: t?.icon ?? "",
  assignee: t?.assignee ?? "",
  due: t?.due ?? "",
  impact: t?.impact ?? "Moderate",
  effort_days: t?.effort_days ? String(t.effort_days) : "",
  waiting_ids: t?.waiting_ids ?? [],
  file_id: t?.file_id ? String(t.file_id) : "",
  part_ref: "",
  part_label: "",
});

// Pass `files` to let people pick one; a task made from selected text keeps the text it came from.
// Adds a task, or edits the one given in `task`. onSave returns an error message, or nothing when it worked.
export default function TaskDialog({ task, quote, defaultTitle = "", status = "To Do", members, tasks, files, onSave, onClose }) {
  const [form, setForm] = useState(() => (
    task
      ? { ...toForm(task), ...currentPart(files?.find((f) => f.id === String(task.file_id)), task) }
      : { ...toForm(), title: cut(defaultTitle, 200) }
  ));
  const [busy, setBusy] = useState(false);
  const mobile = useIsMobile(); // there, the keyboard would cover the task being edited
  const [error, setError] = useState("");

  const put = (key, value) => setForm((f) => ({ ...f, [key]: value }));
  const bind = (key) => ({ value: form[key], onChange: (e) => put(key, e.target.value) });

  const names = members.map((m) => m.name);
  // keep showing an assignee who has since left the workspace
  const assignees = form.assignee && !names.includes(form.assignee) ? [form.assignee, ...names] : names;
  const candidates = tasks.filter((t) => t.id !== task?.id && (t.status !== "Done" || form.waiting_ids.includes(t.id)));

  const submit = async (e) => {
    e.preventDefault();
    if (!form.title.trim() || busy) return;
    setBusy(true);
    setError("");
    const problem = await onSave({ ...form, title: form.title.trim(), effort_days: form.effort_days ? Number(form.effort_days) : null });
    if (problem) {
      setError(problem);
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 !m-0 flex items-center justify-center bg-black/50 p-4 phone:p-0"
      onMouseDown={(e) => e.target === e.currentTarget && onClose()}
      onKeyDown={(e) => e.key === "Escape" && onClose()}>
      <form onSubmit={submit} role="dialog" aria-modal="true" aria-labelledby="task-dialog-title" className="card max-h-full w-full max-w-lg space-y-4 overflow-y-auto p-5 shadow-xl phone:h-full phone:max-w-none phone:rounded-none phone:border-0 phone:py-0">
        <div className="flex items-center justify-between phone:sticky phone:top-0 phone:z-10 phone:-mx-4 phone:border-b phone:bg-white phone:px-4 phone:pb-2 phone:pt-[calc(env(safe-area-inset-top,0px)+0.5rem)]">
          <h2 id="task-dialog-title" className="text-lg font-semibold">{task ? "Edit task" : "New task"}</h2>
          <button type="button" aria-label="Close" onClick={onClose} className="rounded-lg p-1 text-slate-500 phone:-mr-2 phone:p-3 hover:bg-slate-100"><X className="h-5 w-5" /></button>
        </div>
        {quote && <p className="line-clamp-3 border-l-4 border-blue-400 pl-2 text-sm text-slate-500">{quote}</p>}
        <label className="block text-sm font-medium">
          Title
          <input className="input mt-1" autoFocus={!(mobile && task)} maxLength={200} placeholder="e.g. Write the introduction" onFocus={(e) => !task && e.target.select()} {...bind("title")} />
        </label>
        <label className="block text-sm font-medium">
          Description <span className="font-normal text-slate-500">(optional)</span>
          <textarea className="input mt-1 resize-none" rows={3} maxLength={2000} placeholder="What needs to be done?" {...bind("description")} />
        </label>
        {files && !task?.anchor && (
          <FilePartField files={files} value={form} onChange={({ file_id, part_ref, part_label }) => setForm((f) => ({ ...f, file_id, part_ref, part_label }))} />
        )}
        <IconPicker value={form.icon} onChange={(icon) => put("icon", icon)} />
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="text-sm font-medium">
            Assign to
            <select className="input mt-1" {...bind("assignee")}>
              <option value="">Nobody yet</option>
              {assignees.map((name, i) => <option key={i} value={name}>{name}</option>)}
            </select>
          </label>
          <label className="text-sm font-medium">
            Due
            <input type="date" className="input mt-1" {...bind("due")} />
          </label>
          <label className="text-sm font-medium">
            What happens if it's late?
            <select className="input mt-1" {...bind("impact")}>
              {IMPACTS.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
          </label>
          <label className="text-sm font-medium">
            How long will it take?
            <select className="input mt-1" {...bind("effort_days")}>
              {EFFORTS.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
          </label>
        </div>
        <WaitingTasksField tasks={candidates} value={form.waiting_ids} onChange={(ids) => put("waiting_ids", ids)} />
        <p className="text-xs text-slate-500">
          The system sets the priority from these answers.{!task && <> The task goes to <b>{status}</b> on the board.</>}
        </p>
        {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
        <div className="flex justify-end gap-2 phone:sticky phone:bottom-0 phone:-mx-4 phone:border-t phone:bg-white phone:px-4 phone:pt-3 phone:pb-[calc(env(safe-area-inset-bottom,0px)+0.75rem)] phone:[&>*]:flex-1">
          <button type="button" className="btn-ghost" onClick={onClose}>Cancel</button>
          <button className="btn-primary disabled:opacity-50" disabled={!form.title.trim() || busy}>{task ? "Save" : "Add task"}</button>
        </div>
      </form>
    </div>
  );
}
