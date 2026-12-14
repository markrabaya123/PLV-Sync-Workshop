import { useEffect, useRef, useState } from "react";
import { useParams } from "react-router-dom";
import { indentLess, indentMore, redo, toggleComment, undo } from "@codemirror/commands";
import { openSearchPanel } from "@codemirror/search";
import { CodeXml, Download, IndentDecrease, IndentIncrease, MessageSquareCode, Play, Redo2, Search, Sparkles, Square, Undo2 } from "lucide-react";
import { useStore } from "../store";
import useLinkedTask from "../tasks/useLinkedTask";
import useIsMobile from "../hooks/useIsMobile";
import { AIPanel } from "../components/AIChat";
import CodePane from "../components/CodePane";
import PythonOutput from "../components/PythonOutput";
import WebOutput from "../components/WebOutput";
import { dropPython } from "../runPython";
import { buildPage } from "../runWeb";
import { ACCENTS, BigBtn, Group, RB, RibbonBar, RibbonTabs, Row, StatusBar, TitleBar, selectCls, titleBtn } from "../components/Ribbon";

const PURPLE = ACCENTS.code;
const MAX_CHARS = 1900000; // the API rejects content over 2,000,000 characters
const SIZES = [12, 13, 14, 16, 18, 20, 24];

// what a new Code file starts with
const LANGS = {
  web: {
    label: "Web", hint: "HTML, CSS and JavaScript",
    files: [
      { name: "index.html", text: "<!DOCTYPE html>\n<html lang=\"en\">\n<head>\n  <meta charset=\"UTF-8\">\n  <title>My page</title>\n  <link rel=\"stylesheet\" href=\"style.css\">\n</head>\n<body>\n  <h1>Hello, PLV!</h1>\n  <button id=\"btn\">Click me</button>\n  <p id=\"out\"></p>\n\n  <script src=\"script.js\"></script>\n</body>\n</html>\n" },
      { name: "style.css", text: "body {\n  font-family: sans-serif;\n  padding: 1rem;\n}\n" },
      { name: "script.js", text: "let clicks = 0;\n\ndocument.getElementById(\"btn\").addEventListener(\"click\", () => {\n  clicks++;\n  document.getElementById(\"out\").textContent = `Clicked ${clicks} times`;\n});\n" },
    ],
  },
  python: { label: "Python", hint: "One main.py file", files: [{ name: "main.py", text: "print(\"Hello, PLV!\")\n" }] },
  java: {
    label: "Java", hint: "Editing only, can't be run here",
    files: [{ name: "Main.java", text: "public class Main {\n    public static void main(String[] args) {\n        System.out.println(\"Hello, PLV!\");\n    }\n}\n" }],
  },
  cpp: {
    label: "C++", hint: "Editing only, can't be run here",
    files: [{ name: "main.cpp", text: "#include <iostream>\n\nint main() {\n    std::cout << \"Hello, PLV!\" << std::endl;\n    return 0;\n}\n" }],
  },
};

// saved as { v, lang, files: [{ name, text }] }
const pack = (lang, files) => JSON.stringify({ v: 1, lang, files });

function parse(content) {
  try {
    const d = JSON.parse(content);
    if (Object.hasOwn(LANGS, d?.lang) && Array.isArray(d.files) && d.files.length > 0
      && d.files.every((f) => typeof f?.name === "string" && typeof f?.text === "string")) return d;
  } catch { /* new or damaged file */ }
  return null;
}

// follows the dark mode button while the editor is open
function useDark() {
  const read = () => document.documentElement.classList.contains("dark");
  const [dark, setDark] = useState(read);
  useEffect(() => {
    const o = new MutationObserver(() => setDark(read()));
    o.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
    return () => o.disconnect();
  }, []);
  return dark;
}

// ---------- first screen of a new file ----------
function LanguagePicker({ ws, file, canEdit }) {
  const { saveFile } = useStore();
  return (
    <div className="overflow-hidden rounded-lg border shadow-sm">
      <TitleBar color={PURPLE} backTo={`/w/${ws.id}`} backLabel={ws.name} icon={CodeXml} name={file.name} status={canEdit ? "New file" : "View only"} />
      <div className="bg-white p-6">
        {!canEdit ? (
          <p className="text-sm text-slate-500">This file is still empty. An owner or editor needs to choose its language first.</p>
        ) : (
          <>
            <h2 className="font-semibold">What will you write?</h2>
            <p className="mb-4 text-sm text-slate-500">This can't be changed later, so make a new file if you need another language.</p>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {Object.entries(LANGS).map(([k, l]) => (
                <button key={k} type="button" onClick={() => saveFile(ws.id, file.id, pack(k, l.files))}
                  className="rounded-lg border border-slate-300 p-4 text-left hover:bg-slate-100">
                  <span className="block font-medium">{l.label}</span>
                  <span className="text-sm text-slate-500">{l.hint}</span>
                </button>
              ))}
            </div>
          </>
        )}
      </div>
    </div>
  );
}

// ---------- editor ----------
function Inner({ ws, file, init, canEdit }) {
  const { saveFile, ask } = useStore();
  const mobile = useIsMobile();
  const dark = useDark();
  const viewRef = useRef(null); // the CodeMirror editor that is showing
  const { lang } = init;

  const [files, setFiles] = useState(init.files);
  const { part } = useLinkedTask(ws, file); // the code file a task points to
  const [current, setCurrent] = useState(part ?? init.files[0].name);
  const [tab, setTab] = useState("home");
  const [wrap, setWrap] = useState(mobile);
  const [fontSize, setFontSize] = useState(14);
  const [info, setInfo] = useState({ line: 1, col: 1, lines: 1, undo: 0, redo: 0 });
  const [saved, setSaved] = useState("Saved");
  const isPython = lang === "python";
  const canRun = lang === "web" || isPython;
  // the last run; url is the page to show (Web only). Python shows its console before the first run.
  const [output, setOutput] = useState(isPython ? { id: 0, running: false, url: null, files: init.files, stdin: "" } : null);
  const runCount = useRef(0);
  const [stdin, setStdin] = useState("");
  const [aiOpen, setAiOpen] = useState(false);
  const aiRef = useRef(null);
  const [showCode, setShowCode] = useState(true); // phones show the code or the output, not both

  // ----- autosave -----
  const lastSaved = useRef(pack(lang, init.files));
  const latest = useRef({ files, saveFile });
  useEffect(() => { latest.current = { files, saveFile }; });

  const saveNow = () => {
    const text = pack(lang, files);
    if (!canEdit || text === lastSaved.current) return;
    if (text.length > MAX_CHARS) { setSaved("Too large to save"); return; }
    lastSaved.current = text;
    setSaved("Saved");
    return saveFile(ws.id, file.id, text);
  };

  useEffect(() => {
    if (!canEdit) return;
    const text = pack(lang, files);
    if (text === lastSaved.current) { setSaved("Saved"); return; }
    setSaved("Saving…");
    const t = setTimeout(saveNow, 800);
    return () => clearTimeout(t);
  }, [files]); // eslint-disable-line

  // save any pending change when leaving the page
  useEffect(() => () => {
    if (!canEdit) return;
    const text = pack(lang, latest.current.files);
    if (text !== lastSaved.current && text.length <= MAX_CHARS) latest.current.saveFile(ws.id, file.id, text);
  }, []); // eslint-disable-line

  // ----- run (only ever on a click: a groupmate may have written this code) -----
  const start = () => {
    saveNow(); // first, in case the code freezes the page
    const url = isPython ? null : URL.createObjectURL(new Blob([buildPage(files)], { type: "text/html;charset=utf-8" }));
    runCount.current += 1;
    setOutput({ id: runCount.current, running: true, url, files, stdin });
    setShowCode(false);
  };
  const stop = () => setOutput((o) => ({ ...o, running: false, url: null }));
  const ended = (runId) => setOutput((o) => (o?.id === runId ? { ...o, running: false } : o));
  const closeOutput = () => { setOutput(null); setShowCode(true); };
  useEffect(() => {
    const url = output?.url;
    return () => { if (url) URL.revokeObjectURL(url); };
  }, [output?.url]);
  useEffect(() => dropPython, []); // the Python kept ready for the next run

  // ----- AI -----
  // on small screens the panel opens below the code, so bring it into view
  useEffect(() => {
    if (aiOpen && !window.matchMedia("(min-width: 1024px)").matches) aiRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [aiOpen]);
  const explain = async (error) => {
    setAiOpen(true);
    await saveNow(); // the server reads the saved file
    // the end of a long error is the useful part
    ask(ws.id, `I ran the code I have open and got this error. Explain what it means, which line causes it, and how to fix it.\n\n${error.slice(-1500)}`, file.id);
  };
  const aiProps = canEdit ? { onExplain: explain, explaining: !!ws.thinking } : {};

  // ----- actions -----
  const onChange = (name, text) => setFiles((fs) => fs.map((f) => (f.name === name ? { ...f, text } : f)));
  const run = (command) => {
    const v = viewRef.current;
    if (!v) return;
    v.focus();
    command(v);
  };
  const download = () => {
    const url = URL.createObjectURL(new Blob([files.find((f) => f.name === current).text], { type: "text/plain" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = current;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  // the code fills the screen under the title bar (same sizes as the diagram canvas)
  const areaH = `calc(100vh - ${(mobile ? 10.25 : 12.25) + (canEdit && !mobile ? 8.25 : 0)}rem)`;

  return (
    <div className="overflow-hidden rounded-lg border shadow-sm">
      <TitleBar color={PURPLE} backTo={`/w/${ws.id}`} backLabel={ws.name} icon={CodeXml} name={file.name} status={canEdit ? saved : "View only"}>
        {output?.running && <button type="button" className={titleBtn} onClick={stop}><Square className="mr-1 h-4 w-4" />Stop</button>}
        {canRun && <button type="button" className={titleBtn} onClick={start} title="Run (Ctrl+Enter)"><Play className="mr-1 h-4 w-4" />Run</button>}
        <button type="button" className={titleBtn} onClick={download} title={`Download ${current}`}><Download className="mr-1 h-4 w-4" />Download</button>
        {canEdit && <button type="button" className={titleBtn} onClick={() => setAiOpen(!aiOpen)} aria-pressed={aiOpen}><Sparkles className="mr-1 h-4 w-4" />AI Assistant</button>}
      </TitleBar>

      {canEdit && (
        <>
          <RibbonTabs tabs={[["home", "Home"], ["view", "View"]]} active={tab} onChange={setTab} color={PURPLE} />
          <RibbonBar>
            {tab === "home" && (
              <>
                <Group label="Undo">
                  <Row>
                    <RB title="Undo (Ctrl+Z)" onClick={() => run(undo)} disabled={!info.undo}><Undo2 className="h-4 w-4" /></RB>
                    <RB title="Redo (Ctrl+Y)" onClick={() => run(redo)} disabled={!info.redo}><Redo2 className="h-4 w-4" /></RB>
                  </Row>
                </Group>
                <Group label="Code">
                  <Row>
                    <BigBtn icon={MessageSquareCode} label="Comment" title="Turn lines into comments (Ctrl+/)" onClick={() => run(toggleComment)} />
                    <BigBtn icon={IndentIncrease} label="Indent" title="Indent (Tab)" onClick={() => run(indentMore)} />
                    <BigBtn icon={IndentDecrease} label="Outdent" title="Outdent (Shift+Tab)" onClick={() => run(indentLess)} />
                  </Row>
                </Group>
                <Group label="Find">
                  <BigBtn icon={Search} label="Find & Replace" title="Find and replace (Ctrl+F)" onClick={() => run(openSearchPanel)} />
                </Group>
              </>
            )}
            {tab === "view" && (
              <>
                <Group label="Text size">
                  <select className={`${selectCls} w-24`} aria-label="Text size" value={fontSize} onChange={(e) => setFontSize(Number(e.target.value))}>
                    {SIZES.map((s) => <option key={s} value={s}>{s} px</option>)}
                  </select>
                </Group>
                <Group label="Show">
                  <label className="flex items-center gap-2 px-1 text-sm"><input type="checkbox" checked={wrap} onChange={(e) => setWrap(e.target.checked)} />Wrap long lines</label>
                </Group>
              </>
            )}
          </RibbonBar>
        </>
      )}

      {mobile && output && (
        <div className="flex border-b bg-slate-50">
          {[[true, "Code"], [false, isPython ? "Console" : "Output"]].map(([code, label]) => (
            <button key={label} type="button" aria-pressed={showCode === code} onClick={() => setShowCode(code)}
              className={`flex-1 border-b-2 py-2 text-sm ${showCode === code ? "font-medium" : "border-transparent text-slate-500"}`}
              style={showCode === code ? { borderColor: PURPLE } : undefined}>{label}</button>
          ))}
        </div>
      )}

      <div className="flex flex-col lg:flex-row">
      <div className="flex min-w-0 w-full bg-white lg:flex-1" style={{ height: areaH, minHeight: 420 }}>
      <div className={`min-w-0 flex-1 flex-col ${mobile && output && !showCode ? "hidden" : "flex"}`}>
        {files.length > 1 && (
          <div className="flex shrink-0 gap-1 overflow-x-auto border-b bg-slate-100 px-2 pt-1">
            {files.map((f) => (
              <button key={f.name} type="button" aria-pressed={current === f.name} onClick={() => setCurrent(f.name)}
                className={`shrink-0 rounded-t px-3 py-1.5 text-sm ${current === f.name ? "bg-white font-medium" : "text-slate-600 hover:bg-slate-200"}`}>{f.name}</button>
            ))}
          </div>
        )}
        <div className="min-h-0 flex-1">
          {init.files.map((f) => (
            <CodePane key={f.name} name={f.name} initialText={f.text} active={current === f.name} canEdit={canEdit}
              dark={dark} wrap={wrap} fontSize={fontSize} onChange={onChange} onInfo={setInfo} onRun={canRun ? start : undefined} viewRef={viewRef} />
          ))}
        </div>
      </div>
      {output && (
        <div className={`min-w-0 flex-1 ${mobile ? "" : "border-l"} ${mobile && showCode ? "hidden" : ""}`}>
          {isPython
            ? <PythonOutput key={output.id} run={output} changed={output.id > 0 && output.files !== files} stdin={stdin} onStdin={setStdin} onDone={ended} onClose={closeOutput} {...aiProps} />
            : <WebOutput key={output.id} run={output} changed={output.files !== files} onClose={closeOutput} {...aiProps} />}
        </div>
      )}
      </div>
      {canEdit && aiOpen && <div ref={aiRef} className="shrink-0"><AIPanel ws={ws} file={file} height={areaH} onClose={() => setAiOpen(false)} /></div>}
      </div>

      <StatusBar
        left={`Ln ${info.line}, Col ${info.col} · ${info.lines} ${info.lines === 1 ? "line" : "lines"}`}
        right={<span>{LANGS[lang].label}</span>}
      />
    </div>
  );
}

export default function CodeEditor() {
  const { id, fid } = useParams();
  const { getWs } = useStore();
  const ws = getWs(id);
  const file = ws?.files.find((f) => f.id === fid);
  const canEdit = ws?.myRole === "Owner" || ws?.myRole === "Editor";

  if (!ws || !file) {
    return <p className="text-sm text-slate-500">This file isn't available. It may have been deleted, or you're no longer a member of this workspace.</p>;
  }
  if (!file.content?.trim()) return <LanguagePicker ws={ws} file={file} canEdit={canEdit} />;

  const init = parse(file.content);
  if (!init) return <p className="text-sm text-slate-500">This code file couldn't be opened because its saved content is damaged.</p>;
  return <Inner key={fid} ws={ws} file={file} init={init} canEdit={canEdit} />;
}
