// Turns the three files of a Web project into one page for the sandboxed preview.

// Runs inside the preview before the student's code: sends console output and errors to the editor.
// Keep it free of // comments: it is squeezed into one line so error line numbers still match index.html.
const BOOT = String.raw`(() => {
  const send = window.parent.postMessage.bind(window.parent);
  let queue = [], hidden = 0, timer = 0;
  const flush = () => {
    timer = 0;
    if (hidden) queue.push({ level: "warn", text: hidden + " more lines were hidden" });
    send({ swConsole: queue }, "*");
    queue = []; hidden = 0;
  };
  const add = (level, text) => {
    if (queue.length >= 300) hidden++; else queue.push({ level, text: text.slice(0, 5000) });
    if (!timer) timer = setTimeout(flush, 50);
  };
  const show = (v, depth, seen) => {
    if (typeof v === "string") return depth ? JSON.stringify(v) : v;
    if (typeof v === "function") return "function " + (v.name || "(anonymous)");
    if (typeof v === "bigint") return v + "n";
    if (v === null || typeof v !== "object") return Object.is(v, -0) ? "-0" : String(v);
    if (v instanceof Error) return v.name + ": " + v.message;
    if (v instanceof Element) return "<" + v.tagName.toLowerCase() + (v.id ? " id=\"" + v.id + "\"" : "") + ">";
    if (v instanceof Date || v instanceof RegExp) return String(v);
    if (seen.includes(v)) return "[Circular]";
    const list = Array.isArray(v) || v instanceof Set || v instanceof NodeList || v instanceof HTMLCollection;
    if (depth > 3) return list ? "[…]" : "{…}";
    const next = [...seen, v];
    const items = list ? Array.from(v) : v instanceof Map ? [...v] : Object.keys(v);
    const parts = items.slice(0, 100).map((x) =>
      list ? show(x, depth + 1, next)
      : v instanceof Map ? show(x[0], depth + 1, next) + " => " + show(x[1], depth + 1, next)
      : x + ": " + show(v[x], depth + 1, next));
    if (items.length > 100) parts.push("… " + (items.length - 100) + " more");
    const type = v.constructor && !["Object", "Array"].includes(v.constructor.name) ? v.constructor.name + " " : "";
    return type + (list ? "[" + parts.join(", ") + "]" : parts.length ? "{ " + parts.join(", ") + " }" : "{}");
  };
  const text = (args) => args.map((a) => { try { return show(a, 0, []); } catch { return "[object]"; } }).join(" ");
  const levels = { log: "log", info: "log", debug: "log", table: "log", dir: "log", warn: "warn", error: "error" };
  for (const name in levels) {
    const original = console[name].bind(console);
    console[name] = (...args) => { add(levels[name], text(args)); original(...args); };
  }
  window.addEventListener("error", (e) => {
    if (e.target !== window) {
      add("error", "Couldn't load " + (e.target.getAttribute("src") || e.target.getAttribute("href") || "a file"));
      return;
    }
    const file = e.filename === "script.js" || e.filename.startsWith("data:") ? "script.js" : e.filename === location.href.split("#")[0] ? "index.html" : "";
    add("error", e.message + (file && e.lineno ? " (" + file + ", line " + e.lineno + ")" : ""));
  }, true);
  window.addEventListener("unhandledrejection", (e) => add("error", "Uncaught (in promise) " + text([e.reason])));

  const methods = {
    getItem(k) { return Object.hasOwn(this, k) ? this[k] : null; },
    setItem(k, v) { this[k] = String(v); },
    removeItem(k) { delete this[k]; },
    clear() { for (const k of Object.keys(this)) delete this[k]; },
    key(i) { return Object.keys(this)[i] ?? null; },
    get length() { return Object.keys(this).length; },
  };
  for (const name of ["localStorage", "sessionStorage"]) {
    Object.defineProperty(window, name, { value: Object.create(methods) });
  }
})()`.replace(/\n\s*/g, " ");

const dataUrl = (type, text) => `data:${type};charset=utf-8,${encodeURIComponent(text)}`;

// finds src="script.js" / href="./style.css" inside a tag
const refTo = (tag, attr, file) =>
  new RegExp(`(<${tag}\\b[^>]*?\\s${attr}\\s*=\\s*)(?:"(?:\\./)?${file}"|'(?:\\./)?${file}'|(?:\\./)?${file}(?=[\\s>]))`, "gi");

export function buildPage(files) {
  const text = (name) => files.find((f) => f.name === name)?.text ?? "";
  const css = dataUrl("text/css", text("style.css"));
  const js = dataUrl("text/javascript", `${text("script.js")}\n//# sourceURL=script.js`);
  let page = text("index.html");

  // point the student's own tags at their files; add the tags when they left them out
  const link = (tag, attr, file, url) => {
    const before = page;
    page = page.replace(refTo(tag, attr, file), (_, start) => `${start}"${url}"`);
    return page !== before;
  };
  const hasCss = link("link", "href", "style\\.css", css);
  const hasJs = link("script", "src", "script\\.js", js);

  const head = `<script>${BOOT}</script>${hasCss ? "" : `<link rel="stylesheet" href="${css}">`}`;
  const doctype = page.match(/^\s*(?:<!--[\s\S]*?-->\s*)*<!doctype[^>]*>/i)?.[0];
  page = doctype ? doctype + head + page.slice(doctype.length) : `<!DOCTYPE html>${head}${page}`;
  return hasJs ? page : `${page}<script src="${js}"></script>`;
}
