import { lazy, Suspense } from "react";
import { useParams } from "react-router-dom";
import { useStore } from "../store";
import TaskBanner from "../tasks/TaskBanner";
import DocumentEditor from "./DocumentEditor";
import SpreadsheetEditor from "./SpreadsheetEditor";
import DiagramEditor from "./DiagramEditor";
import SlidesEditor from "./SlidesEditor";

// the code editor is large, so it is only downloaded when a Code file is opened
const CodeEditor = lazy(() => import("./CodeEditor"));

function EditorFor({ file }) {
  if (file?.type === "Spreadsheet") return <SpreadsheetEditor />;
  if (file?.type === "Diagram") return <DiagramEditor />;
  if (file?.type === "Slides") return <SlidesEditor />;
  if (file?.type === "Code") {
    return (
      <Suspense fallback={<p className="text-sm text-slate-500">Opening the code editor…</p>}>
        <CodeEditor />
      </Suspense>
    );
  }
  return <DocumentEditor />;
}

// one route for every file; picks the editor by file type
export default function FileEditor() {
  const { id, fid } = useParams();
  const { getWs } = useStore();
  const ws = getWs(id);
  const file = ws?.files.find((f) => f.id === fid);
  return (
    <>
      {file && <TaskBanner key={fid} ws={ws} file={file} />}
      <EditorFor file={file} />
    </>
  );
}
