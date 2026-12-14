import { lazy, Suspense, useEffect, useState } from "react";
import { useParams, useSearchParams } from "react-router-dom";
import { useStore } from "../store";
import useFilePresence, { FilePeople } from "../presence/useFilePresence";
import { FileNotices } from "../editor/EditorFrame";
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

// Gets the newest version before showing the editor. Editing an old copy would overwrite a groupmate's work.
function OpenFile({ ws, file }) {
  const { openFile, reloadFile } = useStore();
  const [ready, setReady] = useState(false);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);
  const { people, newerBy } = useFilePresence(ws.id, file.id, ready);

  useEffect(() => {
    let alive = true;
    openFile(ws.id, file.id).then((result) => {
      if (!alive) return;
      setError(result.error ?? "");
      setReady(!result.error);
    });
    return () => { alive = false; };
  }, [attempt]); // eslint-disable-line

  if (error) {
    return (
      <div className="card space-y-3 text-sm">
        <p role="alert" className="text-red-600">Couldn't open {file.name}. {error}</p>
        <button type="button" className="btn-primary" onClick={() => { setError(""); setAttempt((n) => n + 1); }}>Try again</button>
      </div>
    );
  }
  if (!ready) return <p className="text-sm text-slate-500">Opening {file.name}…</p>;

  const notices = (
    <>
      {newerBy && (
        <div role="status" className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 bg-brand-100 px-3 py-2 text-sm">
          <p>{newerBy} saved a newer version of this file.</p>
          <button type="button" className="btn-primary" onClick={() => reloadFile(file.id)}>Show it</button>
        </div>
      )}
      <TaskBanner ws={ws} file={file} />
    </>
  );
  return (
    <FilePeople.Provider value={people}>
      <FileNotices.Provider value={notices}>
        <EditorFor file={file} />
      </FileNotices.Provider>
    </FilePeople.Provider>
  );
}

// one route for every file; picks the editor by file type
export default function FileEditor() {
  const { id, fid } = useParams();
  const [params] = useSearchParams();
  const { getWs, fileLoads } = useStore();
  const ws = getWs(id);
  const file = ws?.files.find((f) => f.id === fid);
  if (!file) return <EditorFor />; // it explains that the file isn't available
  // a new key opens the file again: for another task (to jump to its part) or to load a newer version
  return <OpenFile key={`${fid}-${params.get("task")}-${fileLoads[fid] ?? 0}`} ws={ws} file={file} />;
}
