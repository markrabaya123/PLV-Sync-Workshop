import { useEffect, useRef, useState } from "react";

const COLOR = { log: "", error: "text-red-600", typed: "text-brand-600" };

// One panel for everything, like the console of an IDE: the program prints, and the student types right after it.
// parts: [{ level: "log" | "error" | "typed", text }]. onLine(text) sends a line, onLine(null) means Ctrl+D (no more input).
export default function Console({ parts, waiting, onLine, children }) {
  const boxRef = useRef(null);
  const inputRef = useRef(null);
  const [line, setLine] = useState("");

  useEffect(() => { if (boxRef.current) boxRef.current.scrollTop = boxRef.current.scrollHeight; }, [parts, waiting]);
  useEffect(() => { if (waiting) inputRef.current?.focus({ preventScroll: true }); }, [waiting]);

  const send = (text) => { setLine(""); onLine(text); };

  return (
    // clicking anywhere in the console puts the cursor back, unless the student is selecting text to copy
    <div ref={boxRef} className="min-h-0 flex-1 cursor-text overflow-auto p-3 font-mono text-sm"
      onClick={() => { if (!window.getSelection()?.toString()) inputRef.current?.focus(); }}>
      <div className="whitespace-pre-wrap break-words">
        <span role="log" aria-label="Program output">
          {parts.map((p, i) => <span key={i} className={COLOR[p.level]}>{p.text}</span>)}
        </span>
        {waiting && (
          <input ref={inputRef} aria-label="Type your answer, then press Enter" value={line} maxLength={5000}
            autoComplete="off" autoCapitalize="off" autoCorrect="off" spellCheck={false} enterKeyHint="send"
            className={`max-w-full border-0 bg-transparent p-0 font-mono text-sm outline-none ${COLOR.typed}`}
            style={{ width: `${Math.max(line.length + 2, 12)}ch` }}
            onChange={(e) => setLine(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.nativeEvent.isComposing) { e.preventDefault(); send(line); }
              else if (e.ctrlKey && e.key.toLowerCase() === "d" && !line) { e.preventDefault(); send(null); }
            }} />
        )}
      </div>
      {children}
    </div>
  );
}
