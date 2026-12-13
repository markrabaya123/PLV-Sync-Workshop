import runner from "./python/runner.py?raw";
import worker from "./python/worker.js?raw";

// Python runs with Pyodide. Keep the version pinned: the browser then keeps the download for later visits.
const CDN = "https://cdn.jsdelivr.net/pyodide/v314.0.8/full/";
const FILES = ["pyodide.mjs", "pyodide.asm.mjs", "pyodide.asm.wasm", "python_stdlib.zip", "pyodide-lock.json"];

// The app downloads Python and hands it to the sandbox, because a sandboxed frame
// can't use the browser's cache and would download it again on every run.
const getFile = async (name) => {
  const res = await fetch(CDN + name);
  if (!res.ok) throw new Error(`${name}: ${res.status}`);
  return res.arrayBuffer();
};
let download = null;
const loadPython = () => {
  download ??= Promise.all(FILES.map(async (name) => [name, await getFile(name)]))
    .then(Object.fromEntries)
    .catch((e) => { download = null; throw e; });
  return download;
};

// The page inside the sandboxed frame: starts the worker and passes messages between it and the app in small batches.
// It is turned into text, so it can't use anything from outside itself.
function framePage(source) {
  const toApp = (messages) => window.parent.postMessage({ swPython: messages }, "*");
  let queue = [];
  let timer = 0;
  const flush = () => { clearTimeout(timer); timer = 0; toApp(queue); queue = []; };
  // a data: address, because Chrome and Edge refuse blob: module workers inside a sandboxed frame
  const w = new Worker(`data:text/javascript;charset=utf-8,${encodeURIComponent(source)}`, { type: "module" });
  w.onmessage = ({ data }) => {
    const last = queue[queue.length - 1];
    if (data.type === "out" && last?.type === "out" && last.level === data.level) last.text += data.text;
    else queue.push(data);
    if (data.type === "done") flush();
    else timer ||= setTimeout(flush, 50);
  };
  w.onerror = (err) => {
    queue.push({ type: "out", level: "error", text: `Python couldn't start: ${err.message || "this browser may be too old"}\n` }, { type: "done" });
    flush();
  };
  window.onmessage = (e) => { if (e.source === window.parent) w.postMessage(e.data); };
  toApp([{ type: "ready" }]);
}
const inScript = (value) => JSON.stringify(value).replace(/</g, "\\u003c");

// One sandbox = one fresh Python, used for a single run.
// The frame has no allow-same-origin, so the code can't reach the login token or anything else in the app.
function createSandbox() {
  const url = URL.createObjectURL(new Blob([`<!DOCTYPE html><script>(${framePage})(${inScript(worker)})</script>`], { type: "text/html;charset=utf-8" }));
  const frame = document.createElement("iframe");
  frame.sandbox = "allow-scripts";
  frame.hidden = true;
  frame.title = "Python";
  frame.src = url;

  let listener = null;
  const early = []; // anything reported before the run starts
  const report = (m) => { if (listener) listener(m); else early.push(m); };
  const post = (data) => frame.contentWindow?.postMessage(data, "*");

  let setReady;
  const ready = new Promise((r) => { setReady = r; });
  const onMessage = (e) => {
    if (e.source !== frame.contentWindow || !Array.isArray(e.data?.swPython)) return;
    for (const m of e.data.swPython) {
      if (m?.type === "ready") setReady();
      else if (m?.type === "need") {
        // only library files from Pyodide's own address
        const name = String(m.name);
        const file = /^[\w.+-]+$/.test(name) ? getFile(name) : Promise.reject(new Error("bad name"));
        file.catch(() => null).then((bytes) => post({ name, bytes }));
      } else if (["status", "out", "input", "limit", "done"].includes(m?.type)) report(m);
    }
  };
  window.addEventListener("message", onMessage);
  document.body.append(frame);

  const box = {
    failed: false,
    run(code, stdin, onEvent) {
      listener = onEvent;
      early.splice(0).forEach(onEvent);
      started.then((ok) => ok && post({ code, stdin, runner }));
    },
    type(line) { post({ line }); },
    close() {
      listener = null;
      window.removeEventListener("message", onMessage);
      frame.remove(); // also ends the worker, even in an endless loop
      URL.revokeObjectURL(url);
    },
  };
  const slow = setTimeout(() => report({ type: "status", text: "Downloading Python. This is only slow the first time…" }), 700);
  const started = Promise.all([loadPython(), ready]).then(([files]) => {
    report({ type: "status", text: "Starting Python…" });
    post({ files, cdn: CDN });
    return true;
  }).catch(() => {
    box.failed = true;
    report({ type: "offline" });
    return false;
  }).finally(() => clearTimeout(slow));
  return box;
}

// Whether a program can wait for typing in the console. Other browsers get an Input box to fill in before the run.
export const canType = "Suspending" in WebAssembly;

// Python takes a few seconds to start, so after the first run the next one is prepared while the student edits.
let spare = null;
export function warmPython() {
  spare ??= createSandbox();
}
export function dropPython() {
  spare?.close();
  spare = null;
}
export function runPython(code, stdin, onEvent) {
  if (spare?.failed) dropPython();
  const box = spare ?? createSandbox();
  spare = null;
  box.run(code, stdin, onEvent);
  return box;
}
