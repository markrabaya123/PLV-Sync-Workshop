import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import { locatePart } from "./fileParts";

// The task a file was opened from (?task=ID) and where its part is.
// Read once when the file opens, so editing the file doesn't move the view.
export default function useLinkedTask(ws, file) {
  const [params] = useSearchParams();
  const [linked] = useState(() => {
    const task = ws.tasks.find((t) => t.id === params.get("task") && String(t.file_id) === file.id);
    return { task, part: locatePart(file, task) };
  });
  return linked;
}
