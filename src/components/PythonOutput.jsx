import { useEffect, useRef, useState } from "react";
import { Sparkles, X } from "lucide-react";
import { runPython, warmPython } from "../runPython";

const COLOR = { log: "", error: "text-red-600" };

// Output + Input box for Python files. runPython.js runs the code in a hidden sandbox that can't reach the app.
export default function PythonOutput({ run, changed, stdin, onStdin, onDone, onClose, onExplain, explaining }) {
  const boxRef = useRef(null);
  const [parts, setParts] = useState([]); // [{ level, text }]
  const [status, setStatus] = useState("Starting Python…");
  const done = useRef(onDone);
  useEffect(() => { done.current = onDone; });

  const { running } = run;
  useEffect(() => {
    if (!running) {
      if (run.id > 0) warmPython();
      return;
    }
    const add = (level, text) => setParts((ps) => {
      const last = ps[ps.length - 1];
      return last?.level === level ? [...ps.slice(0, -1), { level, text: last.text + text }] : [...ps, { level, text }];
    });
    let over = false;
    const finish = (text) => { over = true; setStatus(text); done.current(run.id); };

    const box = runPython(run.files[0].text, run.stdin, (m) => {
      if (over) return;
      if (m.type === "status") setStatus(String(m.text).slice(0, 200));
      else if (m.type === "out") add(m.level === "error" ? "error" : "log", String(m.text));
      else if (m.type === "done") finish("Finished");
      else if (m.type === "limit") {
        add("error", "\nStopped: the program printed too much. Check for a loop that never ends.\n");
        finish("Stopped");
      } else if (m.type === "offline") {
        add("error", "Couldn't download Python. Check your internet connection, then Run again.\n");
        finish("Not started");
      }
    });
    return () => box.close();
  }, [running]); // eslint-disable-line

  useEffect(() => { if (boxRef.current) boxRef.current.scrollTop = boxRef.current.scrollHeight; }, [parts]);

  // Stop was pressed: Python is gone but nothing reported back
  const label = run.id === 0 ? "" : !running && !["Finished", "Stopped", "Not started"].includes(status) ? "Stopped" : status;
  const errorText = parts.filter((p) => p.level === "error").map((p) => p.text).join("").trim();
  const bar = "flex shrink-0 items-center justify-between gap-2 border-b bg-slate-100 px-3 py-1 text-sm";

  return (
    <section className="flex h-full min-w-0 flex-col" aria-label="Output">
      <div className={bar}>
        <span className="font-medium">Output</span>
        <span className="flex min-w-0 items-center gap-2">
          <span className="truncate text-xs text-slate-500" role="status">{changed && !running ? "Code changed. Run again to update." : label}</span>
          {onExplain && errorText && !running && label !== "Not started" && <button type="button" className="shrink-0 rounded px-1.5 py-0.5 text-xs text-brand-600 hover:bg-slate-200 disabled:opacity-50" disabled={explaining} onClick={() => onExplain(errorText)}><Sparkles className="mr-1 inline h-3 w-3" />Explain this error</button>}
          <button type="button" className="rounded p-1 hover:bg-slate-200" onClick={onClose} title="Close output" aria-label="Close output"><X className="h-4 w-4" /></button>
        </span>
      </div>
      <pre ref={boxRef} role="log" aria-label="Program output" className="m-0 min-h-0 flex-[3] overflow-auto whitespace-pre-wrap break-words p-3 font-mono text-sm">
        {parts.map((p, i) => <span key={i} className={COLOR[p.level]}>{p.text}</span>)}
        {parts.length === 0 && !running && <span className="text-slate-500">{run.id === 0 ? "Press Run to see what your program prints." : label === "Finished" ? "The program finished without printing anything." : ""}</span>}
      </pre>
      <label className={`${bar} border-t`} htmlFor="py-input">
        <span className="font-medium">Input</span>
        <span className="truncate text-xs text-slate-500">For input(): one answer per line, before you Run</span>
      </label>
      <textarea id="py-input" className="min-h-0 flex-1 resize-none bg-white p-3 font-mono text-sm outline-none" spellCheck={false} value={stdin} onChange={(e) => onStdin(e.target.value)} />
    </section>
  );
}
