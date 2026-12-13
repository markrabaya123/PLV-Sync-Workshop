import { useEffect, useRef, useState } from "react";
import { Sparkles, Trash2, X } from "lucide-react";

const MAX_LINES = 500;
const COLOR = { log: "", warn: "text-amber-600", error: "text-red-600" };

// Live preview + console for Web files.
// The page runs without allow-same-origin, so it can't reach the login token or anything else in the app.
export default function WebOutput({ run, changed, onClose, onExplain, explaining }) {
  const frame = useRef(null);
  const listRef = useRef(null);
  const [lines, setLines] = useState([]);

  useEffect(() => {
    let n = 0;
    const onMessage = (e) => {
      if (!frame.current || e.source !== frame.current.contentWindow || !Array.isArray(e.data?.swConsole)) return;
      const added = e.data.swConsole.slice(0, MAX_LINES).map((m) => ({
        key: `${run.id}-${n++}`,
        level: Object.hasOwn(COLOR, m?.level) ? m.level : "log",
        text: String(m?.text ?? "").slice(0, 5000),
      }));
      setLines((ls) => [...ls, ...added].slice(-MAX_LINES));
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, [run.id]);

  useEffect(() => { if (listRef.current) listRef.current.scrollTop = listRef.current.scrollHeight; }, [lines]);

  const errorText = lines.filter((l) => l.level === "error").map((l) => l.text).join("\n");
  const bar = "flex shrink-0 items-center justify-between gap-2 border-b bg-slate-100 px-3 py-1 text-sm";
  const iconBtn = "rounded p-1 hover:bg-slate-200";

  return (
    <section className="flex h-full min-w-0 flex-col" aria-label="Output">
      <div className={bar}>
        <span className="font-medium">Preview</span>
        <span className="flex min-w-0 items-center gap-2">
          {changed && run.url && <span className="truncate text-xs text-slate-500">Code changed. Run again to update.</span>}
          <button type="button" className={iconBtn} onClick={onClose} title="Close output" aria-label="Close output"><X className="h-4 w-4" /></button>
        </span>
      </div>
      <div className="min-h-0 flex-[3]">
        {run.url ? (
          <iframe ref={frame} src={run.url} title="Preview of your page" sandbox="allow-scripts allow-forms allow-modals"
            className="h-full w-full border-0" style={{ background: "#ffffff", colorScheme: "light" }} />
        ) : (
          <p className="p-4 text-sm text-slate-500">Stopped. Press Run to start again.</p>
        )}
      </div>
      <div className={`${bar} border-t`}>
        <span className="font-medium">Console</span>
        <span className="flex items-center gap-2">
          {onExplain && errorText && <button type="button" className="shrink-0 rounded px-1.5 py-0.5 text-xs text-brand-600 hover:bg-slate-200 disabled:opacity-50" disabled={explaining} onClick={() => onExplain(errorText)}><Sparkles className="mr-1 inline h-3 w-3" />Explain this error</button>}
          <button type="button" className={iconBtn} onClick={() => setLines([])} title="Clear console" aria-label="Clear console"><Trash2 className="h-4 w-4" /></button>
        </span>
      </div>
      <div ref={listRef} role="log" aria-label="Console" className="min-h-0 flex-[2] overflow-auto py-1 font-mono text-xs">
        {lines.length === 0 && <p className="px-3 py-1 text-slate-500">console.log() messages and errors show here.</p>}
        {lines.map((l) => <div key={l.key} className={`whitespace-pre-wrap break-words border-b border-slate-200 px-3 py-1 ${COLOR[l.level]}`}>{l.text || " "}</div>)}
      </div>
    </section>
  );
}
