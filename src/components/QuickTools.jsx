import { createContext, useContext, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { BookOpen, Calculator as CalcIcon, Delete, GripHorizontal, Search, Volume2, X } from "lucide-react";
import useIsMobile from "../hooks/useIsMobile";
import { evaluate } from "../utils/calc";

// Small floating tools (Calculator, Dictionary) that sit in the top bar of every page,
// so they are available in the Document, Spreadsheet, Presentation and Diagram editors.

const load = (key, fallback) => {
  try { const v = JSON.parse(localStorage.getItem(key)); return v ?? fallback; } catch { return fallback; }
};
const save = (key, value) => {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* storage full or blocked */ }
};

// ---------- floating window (draggable on desktop, bottom sheet on phones) ----------
function FloatPanel({ id, title, icon: Icon, width, slot, onClose, children }) {
  const mobile = useIsMobile();
  const [pos, setPos] = useState(() => {
    const saved = load(`sw_tool_pos_${id}`, null);
    if (saved) return saved;
    return { x: Math.max(16, window.innerWidth - width - 16 - slot * (width + 16)), y: 72 };
  });
  const drag = useRef(null);

  const onDown = (e) => {
    if (mobile || e.target.closest("button")) return;
    drag.current = { dx: e.clientX - pos.x, dy: e.clientY - pos.y };
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const onMove = (e) => {
    if (!drag.current) return;
    setPos({
      x: Math.min(Math.max(0, e.clientX - drag.current.dx), window.innerWidth - 120),
      y: Math.min(Math.max(0, e.clientY - drag.current.dy), window.innerHeight - 48),
    });
  };
  const onUp = () => {
    if (!drag.current) return;
    drag.current = null;
    save(`sw_tool_pos_${id}`, pos);
  };

  const style = mobile
    ? { paddingBottom: "env(safe-area-inset-bottom, 0px)" }
    : { left: Math.min(pos.x, Math.max(0, window.innerWidth - width)), top: pos.y, width };

  return createPortal(
    <section
      role="dialog"
      aria-label={title}
      className={`fixed z-40 border bg-white shadow-2xl ${mobile ? "inset-x-0 bottom-0 max-h-[88vh] overflow-y-auto rounded-t-2xl" : "rounded-xl"}`}
      style={style}
    >
      <div
        className={`flex items-center justify-between rounded-t-xl border-b bg-slate-50 px-3 py-2 ${mobile ? "" : "cursor-move select-none"}`}
        style={{ touchAction: "none" }}
        onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp}
      >
        <span className="flex items-center gap-2 text-sm font-semibold"><Icon className="h-4 w-4 text-brand-600" />{title}</span>
        <span className="flex items-center gap-1">
          {!mobile && <GripHorizontal className="h-4 w-4 text-slate-400" aria-hidden="true" />}
          <button type="button" className="rounded p-1 hover:bg-slate-200 phone:p-3" onClick={onClose} aria-label={`Close ${title}`}><X className="h-4 w-4" /></button>
        </span>
      </div>
      {children}
    </section>,
    document.body,
  );
}

// ---------- calculator ----------
const INSERT = (label, text, cls = "") => ({ label, text, cls });

function Calculator() {
  const saved = useMemo(() => load("sw_calc", {}), []);
  const [expr, setExpr] = useState(saved.expr || "");
  const [deg, setDeg] = useState(saved.deg ?? true);
  const [ans, setAns] = useState(saved.ans ?? 0);
  const [history, setHistory] = useState(saved.history || []);
  const [second, setSecond] = useState(false);
  const [error, setError] = useState("");
  const [fresh, setFresh] = useState(false); // true right after "=" so a new number starts over
  const inputRef = useRef(null);

  useEffect(() => { save("sw_calc", { expr, deg, ans, history }); }, [expr, deg, ans, history]);
  useEffect(() => { inputRef.current?.focus(); }, []);

  const preview = useMemo(() => {
    if (!expr.trim() || fresh) return "";
    try { return String(evaluate(expr, { deg, ans })); } catch { return ""; }
  }, [expr, deg, ans, fresh]);

  const insert = (text) => {
    const el = inputRef.current;
    const startsNew = fresh && /^[\d.(a-zπ√]/i.test(text);
    const base = startsNew ? "" : expr;
    const s = startsNew ? 0 : el?.selectionStart ?? base.length;
    const e = startsNew ? 0 : el?.selectionEnd ?? s;
    setExpr(base.slice(0, s) + text + base.slice(e));
    setFresh(false);
    setError("");
    requestAnimationFrame(() => { el?.focus(); const c = s + text.length; el?.setSelectionRange(c, c); });
  };
  const backspace = () => {
    const el = inputRef.current;
    const s = el?.selectionStart ?? expr.length;
    const e = el?.selectionEnd ?? s;
    const from = s === e ? Math.max(0, s - 1) : s;
    setExpr(expr.slice(0, from) + expr.slice(e));
    setFresh(false);
    setError("");
    requestAnimationFrame(() => { el?.focus(); el?.setSelectionRange(from, from); });
  };
  const clear = () => { setExpr(""); setError(""); setFresh(false); inputRef.current?.focus(); };
  const equals = () => {
    if (!expr.trim()) return;
    try {
      const result = evaluate(expr, { deg, ans });
      setHistory((h) => [{ expr, result }, ...h].slice(0, 6));
      setAns(result);
      setExpr(String(result));
      setFresh(true);
      setError("");
    } catch (err) {
      setError(err.message);
    }
  };

  const row1 = second
    ? [INSERT("sin⁻¹", "asin("), INSERT("cos⁻¹", "acos("), INSERT("tan⁻¹", "atan("), INSERT("eˣ", "exp("), INSERT("10ˣ", "10^(")]
    : [INSERT("sin", "sin("), INSERT("cos", "cos("), INSERT("tan", "tan("), INSERT("ln", "ln("), INSERT("log", "log(")];
  const keys = [
    ...row1,
    INSERT("√", "√("), INSERT("x²", "^2"), INSERT("xʸ", "^"), INSERT("π", "π"), INSERT("e", "e"),
    INSERT("(", "("), INSERT(")", ")"), INSERT("n!", "!"), INSERT("%", "%"), INSERT("Ans", "ans"),
    INSERT("7", "7", "num"), INSERT("8", "8", "num"), INSERT("9", "9", "num"), INSERT("÷", "÷", "op"), { label: "AC", act: clear, cls: "op" },
    INSERT("4", "4", "num"), INSERT("5", "5", "num"), INSERT("6", "6", "num"), INSERT("×", "×", "op"), { label: <Delete className="mx-auto h-4 w-4" />, act: backspace, cls: "op", aria: "Backspace" },
    INSERT("1", "1", "num"), INSERT("2", "2", "num"), INSERT("3", "3", "num"), INSERT("−", "−", "op"), INSERT("|x|", "abs("),
    INSERT("0", "0", "num"), INSERT(".", ".", "num"), INSERT("+", "+", "op"), { label: "=", act: equals, cls: "eq col-span-2" },
  ];
  const keyCls = (c = "") =>
    `rounded-md py-2 text-sm font-medium transition active:scale-95 ${
      c.includes("eq") ? "bg-brand-600 text-white hover:bg-brand-700"
        : c.includes("op") ? "bg-brand-100 text-brand-700 hover:bg-slate-200"
          : c.includes("num") ? "bg-white border border-slate-200 hover:bg-slate-100"
            : "bg-slate-100 hover:bg-slate-200"
    } ${c.includes("col-span-2") ? "col-span-2" : ""}`;

  return (
    <div className="p-3">
      <input
        ref={inputRef}
        value={expr}
        onChange={(e) => { setExpr(e.target.value); setFresh(false); setError(""); }}
        onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); equals(); } else if (e.key === "Escape") clear(); }}
        placeholder="0"
        spellCheck={false}
        autoComplete="off"
        aria-label="Expression"
        className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-right font-mono text-lg outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-100"
      />
      <div className="mb-2 mt-1 min-h-[1.25rem] text-right text-sm" aria-live="polite">
        {error ? <span className="text-red-600">{error}</span> : preview && <span className="text-slate-500">= {preview}</span>}
      </div>

      <div className="mb-2 flex gap-2">
        <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => setDeg(!deg)} aria-pressed={deg}
          className="rounded-md border border-slate-300 px-2 py-1 text-xs font-medium hover:bg-slate-100" title="Angle mode for sin, cos, tan">
          {deg ? "DEG" : "RAD"}
        </button>
        <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => setSecond(!second)} aria-pressed={second}
          className={`rounded-md border px-2 py-1 text-xs font-medium ${second ? "border-brand-600 bg-brand-100 text-brand-700" : "border-slate-300 hover:bg-slate-100"}`}
          title="Show inverse functions">2nd</button>
      </div>

      <div className="grid grid-cols-5 gap-1.5">
        {keys.map((k, i) => (
          <button key={i} type="button" aria-label={k.aria} className={keyCls(k.cls)}
            onMouseDown={(e) => e.preventDefault()} onClick={() => (k.act ? k.act() : insert(k.text))}>
            {k.label}
          </button>
        ))}
      </div>

      {history.length > 0 && (
        <div className="mt-3 border-t pt-2">
          <div className="mb-1 flex items-center justify-between text-xs text-slate-500">
            <span>History</span>
            <button type="button" className="hover:underline" onClick={() => setHistory([])}>Clear</button>
          </div>
          <ul className="max-h-24 space-y-0.5 overflow-y-auto text-sm">
            {history.map((h, i) => (
              <li key={i}>
                <button type="button" className="flex w-full justify-between gap-2 rounded px-1 py-0.5 text-left hover:bg-slate-100" onClick={() => insert(String(h.result))} title="Use this result">
                  <span className="truncate text-slate-500">{h.expr}</span>
                  <span className="shrink-0 font-mono">= {h.result}</span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

// ---------- dictionary (Wiktionary's free definition service, needs internet) ----------
// Wiktionary sends definitions as HTML, so turn them into plain text before showing them
const plain = (html) => {
  const doc = new DOMParser().parseFromString(html || "", "text/html");
  return (doc.body.textContent || "").replace(/\s+/g, " ").trim();
};

function parseEntry(word, data) {
  const meanings = (data.en || [])
    .map((m) => ({
      pos: m.partOfSpeech,
      defs: (m.definitions || [])
        .map((d) => ({ text: plain(d.definition), example: plain(d.parsedExamples?.[0]?.example || d.examples?.[0]) }))
        .filter((d) => d.text)
        .slice(0, 3),
    }))
    .filter((m) => m.defs.length && m.pos !== "Symbol"); // "Symbol" entries are language codes, not word meanings
  return { word, meanings };
}

function Dictionary() {
  const [q, setQ] = useState(() => load("sw_dict_q", ""));
  const [state, setState] = useState({ status: "idle" });
  const [recent, setRecent] = useState(() => load("sw_dict_recent", []));
  const abort = useRef(null);
  const inputRef = useRef(null);

  useEffect(() => { inputRef.current?.focus(); }, []);
  useEffect(() => () => abort.current?.abort(), []);

  const lookup = async (text) => {
    const word = (text ?? q).trim().toLowerCase();
    if (!word) return;
    if (!/^[a-z][a-z' -]*$/.test(word)) { setState({ status: "error", msg: "Type an English word using letters only." }); return; }
    setQ(word);
    save("sw_dict_q", word);
    abort.current?.abort();
    const ac = new AbortController();
    abort.current = ac;
    setState({ status: "loading" });
    try {
      const res = await fetch(`https://en.wiktionary.org/api/rest_v1/page/definition/${encodeURIComponent(word)}`, { signal: ac.signal });
      if (res.status === 404) { setState({ status: "none", word }); return; }
      if (!res.ok) throw new Error("bad response");
      const entry = parseEntry(word, await res.json());
      if (!entry.meanings.length) { setState({ status: "none", word }); return; }
      setState({ status: "ok", entry });
      setRecent((r) => { const next = [word, ...r.filter((x) => x !== word)].slice(0, 8); save("sw_dict_recent", next); return next; });
    } catch (err) {
      if (err.name === "AbortError") return;
      setState({ status: "error", msg: navigator.onLine ? "The dictionary isn't responding. Try again in a moment." : "You're offline. The dictionary needs an internet connection." });
    }
  };

  const entry = state.entry;
  const speak = (word) => {
    if (!("speechSynthesis" in window)) return;
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(word);
    u.lang = "en-US";
    window.speechSynthesis.speak(u);
  };

  return (
    <div className="p-3">
      <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); lookup(); }}>
        <input ref={inputRef} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Look up a word…" aria-label="Word" className="input" spellCheck={false} autoComplete="off" />
        <button type="submit" className="btn-primary shrink-0" aria-label="Search"><Search className="h-4 w-4" /></button>
      </form>

      {recent.length > 0 && (
        <div className="mt-2 flex flex-wrap gap-1">
          {recent.map((w) => (
            <button key={w} type="button" className="rounded-full border border-slate-300 px-2 py-0.5 text-xs hover:bg-slate-100" onClick={() => lookup(w)}>{w}</button>
          ))}
        </div>
      )}

      <div className="mt-3 max-h-[50vh] overflow-y-auto text-sm" aria-live="polite">
        {state.status === "idle" && <p className="text-slate-500">Type a word and press Enter. English only; needs internet.</p>}
        {state.status === "loading" && <p className="text-slate-500">Looking it up…</p>}
        {state.status === "none" && <p className="text-slate-500">No definition found for “{state.word}”. Check the spelling, or try the base form of the word (for example “run” instead of “running”).</p>}
        {state.status === "error" && <p className="text-red-600">{state.msg}</p>}
        {state.status === "ok" && entry && (
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <h3 className="text-lg font-bold">{entry.word}</h3>
              {"speechSynthesis" in window && (
                <button type="button" className="rounded p-1 text-brand-600 hover:bg-slate-100" aria-label="Hear pronunciation" onClick={() => speak(entry.word)}><Volume2 className="h-4 w-4" /></button>
              )}
            </div>
            {entry.meanings.map((m, i) => (
              <div key={i}>
                <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-brand-600">{m.pos}</p>
                <ol className="list-decimal space-y-1.5 pl-5">
                  {m.defs.map((d, j) => (
                    <li key={j}>
                      {d.text}
                      {d.example && <p className="italic text-slate-500">“{d.example}”</p>}
                    </li>
                  ))}
                </ol>
              </div>
            ))}
            <p className="border-t pt-2 text-xs text-slate-400">Definitions from Wiktionary (CC BY-SA).</p>
          </div>
        )}
      </div>
    </div>
  );
}

// ---------- which tools are open ----------
const QuickToolsState = createContext(null);
export const useQuickTools = () => useContext(QuickToolsState);

// Keeps which tools are open and shows them above every page.
export function QuickToolsProvider({ children }) {
  const [open, setOpen] = useState({ calc: false, dict: false });
  const toggle = (k) => setOpen((o) => ({ ...o, [k]: !o[k] }));

  return (
    <QuickToolsState.Provider value={{ open, toggle }}>
      {children}
      {open.dict && <FloatPanel id="dict" title="Dictionary" icon={BookOpen} width={340} slot={1} onClose={() => toggle("dict")}><Dictionary /></FloatPanel>}
      {open.calc && <FloatPanel id="calc" title="Calculator" icon={CalcIcon} width={320} slot={0} onClose={() => toggle("calc")}><Calculator /></FloatPanel>}
    </QuickToolsState.Provider>
  );
}

// the two buttons in the top bar
export default function QuickTools() {
  const { open, toggle } = useQuickTools();
  const btn = (on) => `btn-ghost ${on ? "!bg-brand-100 !text-brand-700" : ""}`;

  return (
    <>
      <button type="button" className={btn(open.dict)} onClick={() => toggle("dict")} aria-pressed={open.dict} title="Dictionary" aria-label="Dictionary"><BookOpen className="h-4 w-4" /></button>
      <button type="button" className={btn(open.calc)} onClick={() => toggle("calc")} aria-pressed={open.calc} title="Calculator" aria-label="Calculator"><CalcIcon className="h-4 w-4" /></button>
    </>
  );
}
