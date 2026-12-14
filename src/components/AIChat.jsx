import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Check, Copy, Lock, MessageSquarePlus, RefreshCw, Send, Sparkles, X } from "lucide-react";
import { useStore } from "../store";

// One chat used everywhere: the AI Assistant page and the side panel in all the editors.
// The thread belongs to the workspace, so a conversation started in a file continues on the AI page.

// what the student sees first, and the quick prompts, for each kind of file
export const AI_PRESETS = {
  Document: {
    intro: "I can read this document. Ask me to explain a concept, outline your ideas, summarize it, or check your writing.",
    quick: [
      { label: "Summarize this document", prompt: "Summarize the document I have open in a few short points." },
      { label: "Suggest an outline", prompt: "Suggest an outline for the document I have open." },
      { label: "Check my writing", prompt: "Give me feedback on the grammar, clarity and structure of the document I have open. Point out what to fix but do not rewrite all of it." },
      { label: "Brainstorm ideas", prompt: "Brainstorm ideas I could add to the document I have open." },
    ],
  },
  Spreadsheet: {
    intro: "I can read the data in this spreadsheet. Ask me what it shows, which formulas to use, or whether something looks wrong.",
    quick: [
      { label: "Explain this data", prompt: "Explain what the spreadsheet I have open shows, in simple words." },
      { label: "Suggest formulas", prompt: "Which spreadsheet formulas would help with the data in the spreadsheet I have open? Show an example for each." },
      { label: "Check for mistakes", prompt: "Check the data in the spreadsheet I have open for mistakes, odd values or missing entries." },
      { label: "How to summarize it", prompt: "How can I summarize or present the data in the spreadsheet I have open?" },
    ],
  },
  Slides: {
    intro: "I can read this presentation. Ask me for slide ideas, a better flow, clearer bullet points, or speaker notes.",
    quick: [
      { label: "Slide ideas to add", prompt: "Suggest slides I could add to the presentation I have open. Give each a title and 3 to 4 short bullet points." },
      { label: "Check the flow", prompt: "Review the order and flow of the presentation I have open and tell me what to improve." },
      { label: "Write speaker notes", prompt: "Write short speaker notes for the slides in the presentation I have open." },
      { label: "Clearer bullet points", prompt: "Suggest clearer, shorter wording for the bullet points in the presentation I have open." },
    ],
  },
  Diagram: {
    intro: "I can read this diagram's shapes and connectors. Ask me to explain it, find missing steps, or check the logic.",
    quick: [
      { label: "Explain this diagram", prompt: "Explain step by step what the diagram I have open shows." },
      { label: "What is missing?", prompt: "What steps, decisions or connections might be missing from the diagram I have open?" },
      { label: "Check the logic", prompt: "Check the logic of the diagram I have open. Are there dead ends, loops or unclear decisions?" },
      { label: "How to improve it", prompt: "Suggest how to make the diagram I have open clearer and easier to read." },
    ],
  },
  Code: {
    intro: "I can read this code. Ask me what it does, why it isn't working, or how to write the next part. I can't run it or change it.",
    quick: [
      { label: "Explain this code", prompt: "Explain step by step what the code I have open does, in simple words." },
      { label: "Find the bug", prompt: "Check the code I have open for bugs. Tell me the line, why it is wrong, and how to fix it." },
      { label: "How to improve it", prompt: "Suggest how to make the code I have open cleaner and easier to read. Do not rewrite all of it." },
      { label: "What should I test?", prompt: "Which inputs or cases should I try to check that the code I have open works correctly?" },
    ],
  },
};

// the chat thread + the box to type in
export function AIChat({ ws, fileId, quick = [], intro, insert, placeholder = "Ask a question…" }) {
  const { ask } = useStore();
  const [text, setText] = useState("");
  const [done, setDone] = useState(null); // which message just got copied / inserted
  const boxRef = useRef(null);
  const inputRef = useRef(null);
  const busy = !!ws.thinking;
  const msgs = ws.messages;

  // keep the newest message in view (scroll the box itself, not the whole page)
  useEffect(() => {
    const el = boxRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [msgs.length, busy]);

  // grow the input as the student types, up to about 5 lines
  useLayoutEffect(() => {
    const el = inputRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 120)}px`;
  }, [text]);

  const send = (p) => {
    const msg = (p ?? text).trim();
    if (!msg || busy) return;
    setText("");
    ask(ws.id, msg, fileId);
  };
  const flash = (id) => { setDone(id); setTimeout(() => setDone((d) => (d === id ? null : d)), 1500); };
  const copy = (m) => { navigator.clipboard?.writeText(m.text).then(() => flash(`c${m.id}`)).catch(() => {}); };
  const retry = (i) => {
    const prev = [...msgs.slice(0, i)].reverse().find((m) => m.role === "user");
    if (prev) send(prev.text);
  };

  const small = "inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-xs text-brand-600 hover:bg-slate-100";

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div ref={boxRef} className="min-h-0 flex-1 space-y-3 overflow-y-auto p-3" aria-live="polite">
        {msgs.length === 0 && (
          <div className="space-y-3 text-sm">
            <p className="text-slate-500">{intro || "Ask about your schoolwork. I only suggest, and I never edit your files."}</p>
            <div className="flex flex-col gap-1.5">
              {quick.map((q) => (
                <button key={q.label} type="button" disabled={busy} onClick={() => send(q.prompt)}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-left phone:min-h-11 hover:bg-slate-100 disabled:opacity-50">{q.label}</button>
              ))}
            </div>
          </div>
        )}

        {msgs.map((m, i) => (
          <div key={m.id} className={m.role === "user" ? "text-right" : ""}>
            <div className={`inline-block max-w-[92%] whitespace-pre-wrap break-words rounded-2xl px-3 py-2 text-left text-sm ${
              m.role === "user" ? "rounded-br-sm bg-brand-600 text-white" : m.error ? "rounded-bl-sm bg-red-50 text-red-700" : "rounded-bl-sm bg-slate-100"
            }`}>{m.text}</div>

            {m.role === "ai" && (
              <div className="mt-0.5 flex flex-wrap items-center gap-x-1 text-xs text-slate-400">
                {m.error ? (
                  <button type="button" className={small} disabled={busy} onClick={() => retry(i)}><RefreshCw className="h-3 w-3" />Try again</button>
                ) : (
                  <>
                    <button type="button" className={small} onClick={() => copy(m)}>
                      {done === `c${m.id}` ? <><Check className="h-3 w-3" />Copied</> : <><Copy className="h-3 w-3" />Copy</>}
                    </button>
                    {insert && (
                      <button type="button" className={small} onClick={() => { insert.onInsert(m.text); flash(`i${m.id}`); }}>
                        {done === `i${m.id}` ? <><Check className="h-3 w-3" />Done</> : insert.label}
                      </button>
                    )}
                    {m.sources?.length > 0 && <span className="basis-full truncate" title={m.sources.join(" · ")}>Used: {m.sources.join(" · ")}</span>}
                  </>
                )}
              </div>
            )}
          </div>
        ))}

        {busy && (
          <div className="inline-flex items-center gap-1 rounded-2xl rounded-bl-sm bg-slate-100 px-3 py-2" role="status" aria-label="The AI is thinking">
            {[0, 150, 300].map((d) => <span key={d} className="h-1.5 w-1.5 animate-bounce rounded-full bg-slate-400" style={{ animationDelay: `${d}ms` }} />)}
          </div>
        )}
      </div>

      <div className="border-t p-2">
        {msgs.length > 0 && quick.length > 0 && (
          <div className="mb-2 flex gap-1 overflow-x-auto pb-1">
            {quick.map((q) => (
              <button key={q.label} type="button" disabled={busy} onClick={() => send(q.prompt)}
                className="shrink-0 rounded-full border border-slate-300 px-2.5 py-1 text-xs hover:bg-slate-100 disabled:opacity-50">{q.label}</button>
            ))}
          </div>
        )}
        <div className="flex items-end gap-2">
          <textarea
            ref={inputRef}
            rows={1}
            maxLength={4000}
            className="input max-h-[120px] resize-none"
            placeholder={placeholder}
            aria-label="Message to the AI"
            value={text}
            disabled={busy}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(); } }}
          />
          <button type="button" className="btn-primary h-[38px] shrink-0 phone:h-11" onClick={() => send()} disabled={busy || !text.trim()} aria-label="Send"><Send className="h-4 w-4" /></button>
        </div>
        <p className="mt-1.5 text-[11px] leading-snug text-slate-400">For school use only. Enter to send, Shift+Enter for a new line. The AI can make mistakes, so double-check important answers.</p>
      </div>
    </div>
  );
}

// the side panel the editors open from their title bar
const NOUN = { Document: "document", Spreadsheet: "spreadsheet", Slides: "presentation", Diagram: "diagram", Code: "code" };
const useWide = () => {
  const [wide, setWide] = useState(() => window.matchMedia("(min-width: 1024px)").matches);
  useEffect(() => {
    const mq = window.matchMedia("(min-width: 1024px)");
    const on = (e) => setWide(e.matches);
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, []);
  return wide;
};

export function AIPanel({ ws, file, onClose, height, insert }) {
  const { clearChat } = useStore();
  const wide = useWide();
  const preset = AI_PRESETS[file.type] || AI_PRESETS.Document;

  return (
    <aside className="flex h-[28rem] w-full shrink-0 flex-col border-t bg-white phone:absolute phone:inset-x-0 phone:bottom-0 phone:z-40 phone:h-4/5 phone:rounded-t-2xl phone:shadow-2xl lg:w-80 lg:border-l lg:border-t-0" style={wide ? { height, minHeight: 420 } : undefined} aria-label="AI Assistant">
      <div className="flex items-center justify-between gap-2 border-b px-3 py-2">
        <span className="flex items-center gap-1.5 text-sm font-semibold"><Sparkles className="h-4 w-4 text-brand-600" />AI Assistant</span>
        <span className="flex items-center gap-1">
          <button type="button" className="rounded p-1 hover:bg-slate-100 disabled:opacity-40 phone:p-3.5" onClick={() => clearChat(ws.id)} disabled={ws.thinking || ws.messages.length === 0} title="Start a new chat" aria-label="Start a new chat"><MessageSquarePlus className="h-4 w-4" /></button>
          <button type="button" className="rounded p-1 hover:bg-slate-100 phone:p-3.5" onClick={onClose} title="Close" aria-label="Close AI Assistant"><X className="h-4 w-4" /></button>
        </span>
      </div>
      <div className="border-b px-3 py-1.5 text-xs text-slate-500" title={`The AI reads "${file.name}" and the rest of this workspace only`}>
        <Lock className="mr-1 inline h-3 w-3" />Reading: <span className="font-medium">{file.name}</span>
      </div>
      <AIChat ws={ws} fileId={file.id} quick={preset.quick} intro={preset.intro} insert={insert} placeholder={`Ask about this ${NOUN[file.type] || "file"}…`} />
    </aside>
  );
}
