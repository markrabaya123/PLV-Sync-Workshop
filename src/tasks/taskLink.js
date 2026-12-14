// Opens the file a task is about, at the right place. Null when the task has no file.
export function taskLink(wid, task) {
  if (!task.file_id) return null;
  const file = `/w/${wid}/doc/${task.file_id}`;
  // an anchor is text that was selected in a document; other tasks are looked up by id
  return task.anchor ? `${file}?at=${encodeURIComponent(task.anchor)}` : `${file}?task=${task.id}`;
}
