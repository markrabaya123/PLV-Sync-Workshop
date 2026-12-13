import { useEffect, useRef } from "react";
import { basicSetup } from "codemirror";
import { Compartment, EditorState, Prec } from "@codemirror/state";
import { EditorView, keymap } from "@codemirror/view";
import { indentWithTab, redoDepth, undoDepth } from "@codemirror/commands";
import { indentUnit } from "@codemirror/language";
import { oneDark } from "@codemirror/theme-one-dark";
import { html } from "@codemirror/lang-html";
import { css } from "@codemirror/lang-css";
import { javascript } from "@codemirror/lang-javascript";
import { python } from "@codemirror/lang-python";
import { java } from "@codemirror/lang-java";
import { cpp } from "@codemirror/lang-cpp";

const SYNTAX = { html, css, js: javascript, py: python, java, cpp };

const themeExt = (dark) => (dark ? oneDark : EditorView.theme({ "&": { backgroundColor: "#ffffff", color: "#0f172a" } }));
const sizeExt = (px) => EditorView.theme({
  "&": { height: "100%", fontSize: `${px}px` },
  ".cm-scroller": { fontFamily: 'Consolas, "Cascadia Code", Menlo, "Roboto Mono", monospace', overflow: "auto" },
});
const wrapExt = (on) => (on ? EditorView.lineWrapping : []);

// One CodeMirror editor for one file. Hidden panes stay mounted so each file keeps its own undo history.
export default function CodePane({ name, initialText, active, canEdit, dark, wrap, fontSize, onChange, onInfo, onRun, viewRef }) {
  const boxRef = useRef(null);
  const view = useRef(null);
  const parts = useRef(null);
  const cb = useRef({});

  useEffect(() => { cb.current = { onChange, onInfo, onRun, active }; });

  const info = (state) => {
    const pos = state.selection.main.head;
    const line = state.doc.lineAt(pos);
    return { line: line.number, col: pos - line.from + 1, lines: state.doc.lines, undo: undoDepth(state), redo: redoDepth(state) };
  };

  useEffect(() => {
    const ext = name.split(".").pop();
    const p = { theme: new Compartment(), size: new Compartment(), wrap: new Compartment() };
    parts.current = p;
    const v = new EditorView({
      parent: boxRef.current,
      state: EditorState.create({
        doc: initialText,
        extensions: [
          basicSetup,
          keymap.of([indentWithTab]),
          Prec.highest(keymap.of([{ key: "Mod-Enter", run: () => { cb.current.onRun?.(); return !!cb.current.onRun; } }])),
          indentUnit.of(["py", "java", "cpp"].includes(ext) ? "    " : "  "),
          SYNTAX[ext]?.() ?? [],
          p.theme.of(themeExt(dark)),
          p.size.of(sizeExt(fontSize)),
          p.wrap.of(wrapExt(wrap)),
          EditorState.readOnly.of(!canEdit),
          EditorView.editable.of(canEdit),
          // viewers can still focus the code to scroll, search and copy it
          EditorView.contentAttributes.of({ "aria-label": `Code in ${name}`, ...(canEdit ? {} : { tabindex: "0" }) }),
          EditorView.updateListener.of((u) => {
            if (u.docChanged) cb.current.onChange(name, u.state.doc.toString());
            if (cb.current.active && (u.docChanged || u.selectionSet)) cb.current.onInfo(info(u.state));
          }),
        ],
      }),
    });
    view.current = v;
    return () => { v.destroy(); view.current = null; };
  }, []); // eslint-disable-line

  useEffect(() => { view.current?.dispatch({ effects: parts.current.theme.reconfigure(themeExt(dark)) }); }, [dark]);
  useEffect(() => { view.current?.dispatch({ effects: parts.current.size.reconfigure(sizeExt(fontSize)) }); }, [fontSize]);
  useEffect(() => { view.current?.dispatch({ effects: parts.current.wrap.reconfigure(wrapExt(wrap)) }); }, [wrap]);

  // the ribbon always works on the file that is showing
  useEffect(() => {
    const v = view.current;
    if (!active || !v) return;
    viewRef.current = v;
    v.requestMeasure();
    cb.current.onInfo(info(v.state));
  }, [active]); // eslint-disable-line

  return <div ref={boxRef} className={active ? "h-full" : "hidden"} />;
}
