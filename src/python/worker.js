// Runs Python off the main thread, so an endless loop can't freeze the page and Stop can end it.
// Loaded as text by runPython.js and started inside the sandboxed frame.
// Messages in: { files, cdn } to get Python ready, { name, bytes } for a library, { code, stdin, runner } once,
// then { line } for each answer typed in the console (null = no more input).
const MAX_OUTPUT = 200000; // characters

const send = (type, rest) => self.postMessage({ type, ...rest });
const waiting = {}; // libraries asked for, by file name
let setFiles, setJob, setLine;
const filesReady = new Promise((r) => { setFiles = r; });
const jobReady = new Promise((r) => { setJob = r; });

self.onmessage = ({ data }) => {
  if (data.files) setFiles(data);
  else if (data.name) waiting[data.name]?.(data.bytes);
  else if (typeof data.code === "string") setJob(data);
  else if ("line" in data) setLine?.(data.line);
};

async function load({ files, cdn }) {
  const blobUrl = (name, type) => URL.createObjectURL(new Blob([files[name]], { type }));

  // the app downloads everything from Pyodide's address, because this sandbox can't use the browser's cache
  const realFetch = self.fetch.bind(self);
  self.fetch = async (url, options) => {
    if (!String(url).startsWith(cdn)) return realFetch(url, options);
    const name = String(url).slice(cdn.length);
    const bytes = files[name] ?? await new Promise((r) => { waiting[name] = r; send("need", { name }); });
    if (!bytes) throw new TypeError(`Couldn't download ${name}`);
    return new Response(bytes, { headers: { "Content-Type": name.endsWith(".wasm") ? "application/wasm" : "application/octet-stream" } });
  };

  const { loadPyodide } = await import(blobUrl("pyodide.mjs", "text/javascript"));
  const { default: createPyodideModule } = await import(blobUrl("pyodide.asm.mjs", "text/javascript"));
  return loadPyodide({
    indexURL: cdn,
    packageBaseUrl: cdn,
    createPyodideModule,
    stdLibURL: blobUrl("python_stdlib.zip", "application/zip"),
    lockFileContents: new TextDecoder().decode(files["pyodide-lock.json"]),
  });
}

async function run(py, { code, stdin, runner }) {
  let printed = 0;
  const writer = (level) => {
    const decoder = new TextDecoder();
    return (bytes) => {
      if (printed > MAX_OUTPUT) return bytes.length;
      const text = decoder.decode(bytes, { stream: true });
      printed += text.length;
      send("out", { level, text });
      if (printed > MAX_OUTPUT) send("limit");
      return bytes.length;
    };
  };
  py.setStdout({ write: writer("log"), isatty: true });
  py.setStderr({ write: writer("error"), isatty: true });

  // numpy and similar libraries are only downloaded when the code imports them
  await py.loadPackagesFromImports(code, {
    messageCallback: (m) => { if (m.startsWith("Loading")) send("status", { text: `${m}…` }); },
    errorCallback: (m) => send("out", { level: "error", text: `${m}\n` }),
  });

  send("status", { text: "Running…" });
  py.globals.set("source", code);
  py.globals.set("typed", stdin);
  // pausing Python until a line is typed needs WebAssembly stack switching (Chrome and Edge 137+)
  const canWait = "Suspending" in WebAssembly;
  const ask = () => new Promise((r) => { setLine = r; send("input"); });
  py.globals.set("ask", canWait ? ask : undefined);
  await py.runPythonAsync(runner, { filename: "<runner>" });
}

(async () => {
  try {
    const py = await load(await filesReady);
    await run(py, await jobReady);
  } catch (e) {
    send("out", { level: "error", text: `Python stopped unexpectedly: ${e?.message ?? e}\n` });
  }
  send("done");
})();
