import { taskLink } from "../tasks/taskLink";

const LIMIT = 6; // per kind

// Finds workspaces, files and tasks by name. Returns [{ key, kind, title, where, to, type? }].
export function searchWorkspaces(workspaces, text) {
  const words = text.toLowerCase().split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];
  const matches = (...fields) => {
    const all = fields.join(" ").toLowerCase();
    return words.every((w) => all.includes(w));
  };
  const active = workspaces.filter((w) => !w.archived);

  return [
    ...active.filter((w) => matches(w.name, w.description))
      .map((w) => ({ key: `w${w.id}`, kind: "Workspace", title: w.name, where: w.description, to: `/w/${w.id}` })).slice(0, LIMIT),
    ...active.flatMap((w) => w.files.filter((f) => matches(f.name))
      .map((f) => ({ key: `f${f.id}`, kind: "File", type: f.type, title: f.name, where: w.name, to: `/w/${w.id}/doc/${f.id}` }))).slice(0, LIMIT),
    ...active.flatMap((w) => w.tasks.filter((t) => matches(t.title, t.description, t.assignee))
      .map((t) => ({ key: `t${t.id}`, kind: "Task", title: t.title, where: `${w.name} · ${t.status}`, to: taskLink(w.id, t) ?? `/w/${w.id}/board` }))).slice(0, LIMIT),
  ];
}
