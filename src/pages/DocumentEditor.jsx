import { useEffect, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useEditor, EditorContent } from "@tiptap/react";
import { Extension } from "@tiptap/core";
import StarterKit from "@tiptap/starter-kit";
import Underline from "@tiptap/extension-underline";
import LinkExt from "@tiptap/extension-link";
import ImageExt from "@tiptap/extension-image";
import Table from "@tiptap/extension-table";
import TableRow from "@tiptap/extension-table-row";
import TableHeader from "@tiptap/extension-table-header";
import TableCell from "@tiptap/extension-table-cell";
import TextAlign from "@tiptap/extension-text-align";
import Placeholder from "@tiptap/extension-placeholder";
import TextStyle from "@tiptap/extension-text-style";
import FontFamily from "@tiptap/extension-font-family";
import Color from "@tiptap/extension-color";
import Highlight from "@tiptap/extension-highlight";
import {
  AlignCenter, AlignJustify, AlignLeft, AlignRight, ArrowLeft, Bold, FileText, Highlighter, Image as ImageIcon,
  Indent, Italic, Link2, List, ListOrdered, Minus, Outdent, Plus, Redo2, RemoveFormatting, Sparkles,
  Strikethrough, Table2, Underline as UnderlineIcon, Undo2,
} from "lucide-react";
import { useStore } from "../store";
import { AIPanel } from "../components/AIChat";

const MAX_CHARS = 1900000; // the API rejects content over 2,000,000 characters
const PAGE_W = 816;        // 8.5 in at 96 dpi
const PAGE_H = 1056;       // 11 in at 96 dpi
const BLUE = "#2b579a";
const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

const FONTS = {
  Calibri: "Calibri, Carlito, Arial, sans-serif",
  Arial: "Arial, Helvetica, sans-serif",
  "Times New Roman": '"Times New Roman", Times, serif',
  Georgia: "Georgia, serif",
  Cambria: "Cambria, Georgia, serif",
  Verdana: "Verdana, Geneva, sans-serif",
  "Courier New": '"Courier New", Courier, monospace',
};
const SIZES = [8, 9, 10, 11, 12, 14, 16, 18, 20, 24, 28, 36, 48, 72];
const TEXT_COLORS = ["#000000", "#c00000", "#ff0000", "#ffc000", "#92d050", "#00b050", "#00b0f0", "#0070c0", "#002060", "#7030a0", "#7f7f7f", "#ffffff"];
const HIGHLIGHTS = ["#ffff00", "#00ff00", "#00ffff", "#ff00ff", "#ff9900", "#c0c0c0"];
const STYLES = [
  { k: "p", label: "Normal", sample: { fontSize: 13 } },
  { k: "1", label: "Heading 1", sample: { fontSize: 17, color: "#2f5496" } },
  { k: "2", label: "Heading 2", sample: { fontSize: 15, color: "#2f5496" } },
  { k: "3", label: "Heading 3", sample: { fontSize: 14, color: "#1f3763" } },
  { k: "quote", label: "Quote", sample: { fontSize: 13, fontStyle: "italic", color: "#404040" } },
];

// font size is not built into TipTap, so this small extension adds it to the text style
const FontSize = Extension.create({
  name: "fontSize",
  addGlobalAttributes() {
    return [{
      types: ["textStyle"],
      attributes: {
        fontSize: {
          default: null,
          parseHTML: (el) => el.style.fontSize || null,
          renderHTML: (attrs) => (attrs.fontSize ? { style: `font-size: ${attrs.fontSize}` } : {}),
        },
      },
    }];
  },
  addCommands() {
    return {
      setFontSize: (size) => ({ chain }) => chain().setMark("textStyle", { fontSize: size }).run(),
    };
  },
});

// shrink a picture before putting it in the document so the file stays small
const fileToDataUrl = (file) =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = reject;
    reader.onload = () => {
      const img = new window.Image();
      img.onerror = reject;
      img.onload = () => {
        const scale = Math.min(1, 1000 / img.width);
        const c = document.createElement("canvas");
        c.width = Math.round(img.width * scale);
        c.height = Math.round(img.height * scale);
        const ctx = c.getContext("2d");
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, c.width, c.height);
        ctx.drawImage(img, 0, 0, c.width, c.height);
        resolve(c.toDataURL("image/jpeg", 0.8));
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });

// ---------- small ribbon parts ----------
function RB({ onClick, active, disabled, title, children, className = "" }) {
  return (
    <button
      type="button"
      title={title}
      disabled={disabled}
      onMouseDown={(e) => { e.preventDefault(); if (!disabled) onClick(); }}
      className={`flex h-7 min-w-7 items-center justify-center rounded px-1.5 text-sm hover:bg-slate-200 disabled:opacity-30 ${active ? "bg-brand-100 text-brand-700" : ""} ${className}`}
    >
      {children}
    </button>
  );
}

function Group({ label, children }) {
  return (
    <div className="flex flex-col items-center border-r px-2 last:border-r-0">
      <div className="flex flex-1 flex-col justify-center gap-1">{children}</div>
      <div className="mt-1 text-[11px] text-slate-500">{label}</div>
    </div>
  );
}
const Row = ({ children }) => <div className="flex items-center gap-0.5">{children}</div>;
const selectCls = "rounded border border-slate-300 bg-white px-1.5 py-1 text-sm";

function ColorMenu({ title, colors, noneLabel, onPick, children }) {
  const [open, setOpen] = useState(false);
  return (
    <span className="relative">
      <RB title={title} onClick={() => setOpen(!open)}>{children}</RB>
      {open && (
        <>
          <div className="fixed inset-0 z-20" onMouseDown={() => setOpen(false)} />
          <div className="absolute left-0 top-full z-30 mt-1 w-44 rounded-lg border bg-white p-2 shadow-lg">
            <div className="grid grid-cols-6 gap-1">
              {colors.map((c) => (
                <button key={c} type="button" aria-label={c} className="h-5 w-5 rounded border border-slate-300" style={{ background: c }}
                  onMouseDown={(e) => { e.preventDefault(); onPick(c); setOpen(false); }} />
              ))}
            </div>
            <button type="button" className="mt-2 w-full rounded px-2 py-1 text-left text-xs hover:bg-slate-100"
              onMouseDown={(e) => { e.preventDefault(); onPick(null); setOpen(false); }}>{noneLabel}</button>
          </div>
        </>
      )}
    </span>
  );
}

function TablePicker({ onPick }) {
  const [open, setOpen] = useState(false);
  const [hover, setHover] = useState({ r: 0, c: 0 });
  return (
    <span className="relative">
      <button type="button" onMouseDown={(e) => { e.preventDefault(); setOpen(!open); }}
        className="flex flex-col items-center rounded px-3 py-1 text-xs hover:bg-slate-200">
        <Table2 className="mb-0.5 h-6 w-6" />Table
      </button>
      {open && (
        <>
          <div className="fixed inset-0 z-20" onMouseDown={() => setOpen(false)} />
          <div className="absolute left-0 top-full z-30 mt-1 rounded-lg border bg-white p-2 shadow-lg">
            <div className="grid gap-0.5" style={{ gridTemplateColumns: "repeat(8, 18px)" }} onMouseLeave={() => setHover({ r: 0, c: 0 })}>
              {Array.from({ length: 48 }, (_, i) => {
                const r = Math.floor(i / 8) + 1, c = (i % 8) + 1;
                const on = r <= hover.r && c <= hover.c;
                return (
                  <button key={i} type="button" aria-label={`${r} by ${c}`} className={`h-[18px] w-[18px] border ${on ? "border-brand-600 bg-brand-100" : "border-slate-300"}`}
                    onMouseEnter={() => setHover({ r, c })}
                    onMouseDown={(e) => { e.preventDefault(); onPick(r, c); setOpen(false); }} />
                );
              })}
            </div>
            <p className="mt-1 text-center text-xs text-slate-500">{hover.r ? `${hover.r} × ${hover.c} table` : "Insert table"}</p>
          </div>
        </>
      )}
    </span>
  );
}

// ---------- editor ----------
function Inner({ ws, file, canEdit }) {
  const { saveFile, user } = useStore();
  const saveRef = useRef(saveFile);
  saveRef.current = saveFile;

  const [saved, setSaved] = useState("Saved");
  const [aiOpen, setAiOpen] = useState(false);
  const [comments, setComments] = useState([]);
  const [cText, setCText] = useState("");
  const [tab, setTab] = useState("home");
  const [zoom, setZoom] = useState(null); // null = fit to width
  const [guides, setGuides] = useState(true);
  const [canvasW, setCanvasW] = useState(900);
  const [pageH, setPageH] = useState(PAGE_H);
  const fileInput = useRef(null);
  const canvasRef = useRef(null);
  const pageRef = useRef(null);

  const lastSaved = useRef(file.content);
  const pending = useRef(null);
  const timer = useRef(null);

  const flush = () => {
    clearTimeout(timer.current);
    timer.current = null;
    const html = pending.current;
    if (html == null || html === lastSaved.current) return;
    if (html.length > MAX_CHARS) { setSaved("Too large to save (try smaller images)"); return; }
    saveRef.current(ws.id, file.id, html);
    lastSaved.current = html;
    setSaved("Saved");
  };

  const editor = useEditor({
    extensions: [
      StarterKit,
      Underline,
      TextStyle,
      FontFamily,
      FontSize,
      Color,
      Highlight.configure({ multicolor: true }),
      LinkExt.configure({ openOnClick: false, autolink: true }),
      ImageExt.configure({ allowBase64: true }),
      Table.configure({ resizable: true }),
      TableRow,
      TableHeader,
      TableCell,
      TextAlign.configure({ types: ["heading", "paragraph"] }),
      Placeholder.configure({ placeholder: "Start writing…" }),
    ],
    content: file.content || "",
    editable: canEdit,
    editorProps: { attributes: { class: "editor" } },
    onUpdate: ({ editor }) => {
      if (!canEdit) return;
      pending.current = editor.getHTML();
      setSaved("Saving…");
      clearTimeout(timer.current);
      timer.current = setTimeout(flush, 600);
    },
  });

  useEffect(() => { editor?.setEditable(canEdit); }, [editor, canEdit]);
  // save any pending change when leaving the page
  useEffect(() => () => { if (timer.current) flush(); }, []); // eslint-disable-line

  // measure the gray work area (for fit-to-width) and the page (for page count)
  useEffect(() => {
    if (!editor) return;
    const watch = (el, set, read) => {
      if (!el) return () => {};
      const measure = () => set(read(el));
      measure();
      const ro = new ResizeObserver(measure);
      ro.observe(el);
      return () => ro.disconnect();
    };
    const a = watch(canvasRef.current, setCanvasW, (el) => el.clientWidth);
    const b = watch(pageRef.current, setPageH, (el) => el.offsetHeight);
    return () => { a(); b(); };
  }, [!!editor]); // eslint-disable-line

  if (!editor) return null;

  const run = () => editor.chain().focus();
  const attrs = editor.getAttributes("textStyle");
  const fit = Math.max(0.4, Math.min(1, (canvasW - 48) / PAGE_W));
  const z = zoom ?? fit;
  const pages = Math.max(1, Math.ceil(pageH / PAGE_H));
  const words = editor.getText().trim().split(/\s+/).filter(Boolean).length;
  const inTable = editor.isActive("table");
  const tabNow = tab === "table" && !inTable ? "home" : tab;

  const famName = (attrs.fontFamily || "").split(",")[0].replace(/["']/g, "").trim();
  const family = FONTS[famName] ? famName : "Calibri";
  const level = [1, 2, 3].find((l) => editor.isActive("heading", { level: l }));
  const baseSize = { 1: 16, 2: 13, 3: 12 }[level] || 11;
  const size = parseFloat(attrs.fontSize) || baseSize;
  const styleKey = editor.isActive("blockquote") ? "quote" : level ? String(level) : "p";

  const setSize = (n) => run().setFontSize(`${n}pt`).run();
  const stepSize = (dir) => {
    const next = dir > 0 ? SIZES.find((s) => s > size) : [...SIZES].reverse().find((s) => s < size);
    if (next) setSize(next);
  };
  const applyStyle = (k) => {
    if (k === "quote") { run().toggleBlockquote().run(); return; }
    let c = run();
    if (editor.isActive("blockquote")) c = c.unsetBlockquote();
    c = k === "p" ? c.setParagraph() : c.setHeading({ level: Number(k) });
    c.run();
  };

  const setLink = () => {
    const prev = editor.getAttributes("link").href || "";
    const input = prompt("Link address (leave empty to remove the link)", prev);
    if (input === null) return;
    const url = input.trim();
    if (!url) { run().extendMarkRange("link").unsetLink().run(); return; }
    const href = /^(https?:\/\/|mailto:)/i.test(url) ? url : `https://${url}`;
    run().extendMarkRange("link").setLink({ href }).run();
  };

  const addImage = async (e) => {
    const f = e.target.files?.[0];
    e.target.value = "";
    if (!f) return;
    try {
      run().setImage({ src: await fileToDataUrl(f) }).run();
    } catch {
      alert("Couldn't add that picture. Use a JPG or PNG.");
    }
  };

  const exportDoc = () => {
    const html = `<html><body>${editor.getHTML()}</body></html>`;
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([html], { type: "application/msword" }));
    a.download = `${file.name}.doc`;
    a.click();
  };

  const insertAi = (text) => {
    const html = text.split("\n").filter((l) => l.trim()).map((l) => `<p>${esc(l)}</p>`).join("");
    editor.chain().focus("end").insertContent(html).run();
  };

  const tabs = [["home", "Home"], ["insert", "Insert"], ["view", "View"], ...(inTable ? [["table", "Table layout"]] : [])];
  const tableBtn = "rounded px-2 py-1 text-xs hover:bg-slate-200 disabled:opacity-30";
  const tb = (label, fn, extra = "") => (
    <button type="button" className={`${tableBtn} ${extra}`} onMouseDown={(e) => { e.preventDefault(); fn(); }}>{label}</button>
  );

  return (
    <div>
      <div className="overflow-hidden rounded-lg border shadow-sm">
        {/* title bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-white" style={{ background: BLUE }}>
          <div className="flex min-w-0 items-center gap-2 text-sm">
            <Link to={`/w/${ws.id}`} className="inline-flex items-center gap-1 text-white/90 hover:text-white"><ArrowLeft className="h-4 w-4" />{ws.name}</Link>
            <span className="text-white/40">/</span>
            <FileText className="h-4 w-4 shrink-0" />
            <span className="truncate font-semibold">{file.name}</span>
            <span className="shrink-0 text-xs text-white/70">{canEdit ? saved : "View only"}</span>
          </div>
          <div className="flex items-center gap-2 text-sm">
            <button className="rounded border border-white/40 px-3 py-1 hover:bg-white/15" onClick={exportDoc}>Export</button>
            {canEdit && <button className="inline-flex items-center rounded border border-white/40 px-3 py-1 hover:bg-white/15" onClick={() => setAiOpen(!aiOpen)}><Sparkles className="mr-1 h-4 w-4" />AI Assistant</button>}
          </div>
        </div>

        {/* tabs + ribbon */}
        {canEdit && (
          <>
            <div className="flex gap-1 px-3 pt-1" style={{ background: BLUE }}>
              {tabs.map(([k, label]) => (
                <button key={k} type="button" onClick={() => setTab(k)}
                  className={`rounded-t px-4 py-1.5 text-sm ${tabNow === k ? "bg-slate-50 font-medium" : "text-white/90 hover:bg-white/10"}`}>{label}</button>
              ))}
            </div>
            <div className="flex flex-wrap items-stretch border-b bg-slate-50 px-2 py-1.5">
              {tabNow === "home" && (
                <>
                  <Group label="Undo">
                    <Row>
                      <RB title="Undo (Ctrl+Z)" onClick={() => run().undo().run()} disabled={!editor.can().undo()}><Undo2 className="h-4 w-4" /></RB>
                      <RB title="Redo (Ctrl+Y)" onClick={() => run().redo().run()} disabled={!editor.can().redo()}><Redo2 className="h-4 w-4" /></RB>
                    </Row>
                  </Group>
                  <Group label="Font">
                    <Row>
                      <select className={`${selectCls} w-36`} value={family} aria-label="Font" onChange={(e) => run().setFontFamily(FONTS[e.target.value]).run()}>
                        {Object.keys(FONTS).map((f) => <option key={f} value={f}>{f}</option>)}
                      </select>
                      <select className={`${selectCls} w-16`} value={SIZES.includes(size) ? size : ""} aria-label="Font size" onChange={(e) => setSize(Number(e.target.value))}>
                        {!SIZES.includes(size) && <option value="">{size}</option>}
                        {SIZES.map((s) => <option key={s} value={s}>{s}</option>)}
                      </select>
                      <RB title="Increase font size" onClick={() => stepSize(1)}><span className="text-sm font-semibold">A<sup>+</sup></span></RB>
                      <RB title="Decrease font size" onClick={() => stepSize(-1)}><span className="text-xs font-semibold">A<sup>−</sup></span></RB>
                    </Row>
                    <Row>
                      <RB title="Bold (Ctrl+B)" active={editor.isActive("bold")} onClick={() => run().toggleBold().run()}><Bold className="h-4 w-4" /></RB>
                      <RB title="Italic (Ctrl+I)" active={editor.isActive("italic")} onClick={() => run().toggleItalic().run()}><Italic className="h-4 w-4" /></RB>
                      <RB title="Underline (Ctrl+U)" active={editor.isActive("underline")} onClick={() => run().toggleUnderline().run()}><UnderlineIcon className="h-4 w-4" /></RB>
                      <RB title="Strikethrough" active={editor.isActive("strike")} onClick={() => run().toggleStrike().run()}><Strikethrough className="h-4 w-4" /></RB>
                      <ColorMenu title="Highlight color" colors={HIGHLIGHTS} noneLabel="No highlight" onPick={(c) => (c ? run().setHighlight({ color: c }).run() : run().unsetHighlight().run())}>
                        <Highlighter className="h-4 w-4" />
                      </ColorMenu>
                      <ColorMenu title="Font color" colors={TEXT_COLORS} noneLabel="Automatic" onPick={(c) => (c ? run().setColor(c).run() : run().unsetColor().run())}>
                        <span className="flex flex-col items-center text-sm font-bold leading-none">A<span className="mt-0.5 h-[3px] w-4" style={{ background: attrs.color || "#ef4444" }} /></span>
                      </ColorMenu>
                      <RB title="Clear formatting" onClick={() => run().unsetAllMarks().clearNodes().run()}><RemoveFormatting className="h-4 w-4" /></RB>
                    </Row>
                  </Group>
                  <Group label="Paragraph">
                    <Row>
                      <RB title="Bullets" active={editor.isActive("bulletList")} onClick={() => run().toggleBulletList().run()}><List className="h-4 w-4" /></RB>
                      <RB title="Numbering" active={editor.isActive("orderedList")} onClick={() => run().toggleOrderedList().run()}><ListOrdered className="h-4 w-4" /></RB>
                      <RB title="Decrease indent" onClick={() => run().liftListItem("listItem").run()} disabled={!editor.can().liftListItem("listItem")}><Outdent className="h-4 w-4" /></RB>
                      <RB title="Increase indent" onClick={() => run().sinkListItem("listItem").run()} disabled={!editor.can().sinkListItem("listItem")}><Indent className="h-4 w-4" /></RB>
                    </Row>
                    <Row>
                      <RB title="Align left" active={editor.isActive({ textAlign: "left" })} onClick={() => run().setTextAlign("left").run()}><AlignLeft className="h-4 w-4" /></RB>
                      <RB title="Center" active={editor.isActive({ textAlign: "center" })} onClick={() => run().setTextAlign("center").run()}><AlignCenter className="h-4 w-4" /></RB>
                      <RB title="Align right" active={editor.isActive({ textAlign: "right" })} onClick={() => run().setTextAlign("right").run()}><AlignRight className="h-4 w-4" /></RB>
                      <RB title="Justify" active={editor.isActive({ textAlign: "justify" })} onClick={() => run().setTextAlign("justify").run()}><AlignJustify className="h-4 w-4" /></RB>
                    </Row>
                  </Group>
                  <Group label="Styles">
                    <div className="flex gap-1">
                      {STYLES.map((s) => (
                        <button key={s.k} type="button" onMouseDown={(e) => { e.preventDefault(); applyStyle(s.k); }}
                          className={`flex h-[52px] w-[74px] flex-col items-center justify-center rounded border bg-white px-1 hover:bg-slate-100 ${styleKey === s.k ? "border-brand-600 ring-1 ring-brand-600" : "border-slate-300"}`}>
                          <span className="leading-none" style={s.sample}>AaBb</span>
                          <span className="mt-1 text-[10px] text-slate-500">{s.label}</span>
                        </button>
                      ))}
                    </div>
                  </Group>
                </>
              )}

              {tabNow === "insert" && (
                <>
                  <Group label="Tables"><TablePicker onPick={(r, c) => run().insertTable({ rows: r, cols: c, withHeaderRow: true }).run()} /></Group>
                  <Group label="Illustrations">
                    <button type="button" className="flex flex-col items-center rounded px-3 py-1 text-xs hover:bg-slate-200" onMouseDown={(e) => { e.preventDefault(); fileInput.current?.click(); }}>
                      <ImageIcon className="mb-0.5 h-6 w-6" />Picture
                    </button>
                  </Group>
                  <Group label="Links">
                    <button type="button" className="flex flex-col items-center rounded px-3 py-1 text-xs hover:bg-slate-200" onMouseDown={(e) => { e.preventDefault(); setLink(); }}>
                      <Link2 className="mb-0.5 h-6 w-6" />Link
                    </button>
                  </Group>
                  <Group label="Text">
                    <button type="button" className="flex flex-col items-center rounded px-3 py-1 text-xs hover:bg-slate-200" onMouseDown={(e) => { e.preventDefault(); run().setHorizontalRule().run(); }}>
                      <Minus className="mb-0.5 h-6 w-6" />Line
                    </button>
                  </Group>
                  <input ref={fileInput} type="file" accept="image/*" className="hidden" onChange={addImage} />
                </>
              )}

              {tabNow === "view" && (
                <>
                  <Group label="Zoom">
                    <Row>
                      {[50, 75, 100, 125, 150].map((p) => (
                        <RB key={p} title={`${p}%`} active={zoom !== null && Math.round(zoom * 100) === p} onClick={() => setZoom(p / 100)} className="text-xs">{p}%</RB>
                      ))}
                      <RB title="Fit to width" active={zoom === null} onClick={() => setZoom(null)} className="text-xs">Fit</RB>
                    </Row>
                  </Group>
                  <Group label="Show">
                    <label className="flex items-center gap-2 px-1 text-sm">
                      <input type="checkbox" checked={guides} onChange={(e) => setGuides(e.target.checked)} />Page breaks
                    </label>
                  </Group>
                </>
              )}

              {tabNow === "table" && (
                <>
                  <Group label="Rows">
                    <Row>{tb("Insert above", () => run().addRowBefore().run())}{tb("Insert below", () => run().addRowAfter().run())}</Row>
                    <Row>{tb("Delete row", () => run().deleteRow().run())}{tb("Header row", () => run().toggleHeaderRow().run())}</Row>
                  </Group>
                  <Group label="Columns">
                    <Row>{tb("Insert left", () => run().addColumnBefore().run())}{tb("Insert right", () => run().addColumnAfter().run())}</Row>
                    <Row>{tb("Delete column", () => run().deleteColumn().run())}</Row>
                  </Group>
                  <Group label="Cells">
                    <Row>{tb("Merge cells", () => run().mergeCells().run())}{tb("Split cell", () => run().splitCell().run())}</Row>
                  </Group>
                  <Group label="Table">
                    <Row>{tb("Delete table", () => run().deleteTable().run(), "text-red-600")}</Row>
                  </Group>
                </>
              )}
            </div>
          </>
        )}

        {/* work area */}
        <div className="flex flex-col lg:flex-row">
          <div ref={canvasRef} className="min-w-0 flex-1 overflow-auto bg-slate-200 p-6" style={{ height: "68vh" }}>
            <div style={{ width: PAGE_W * z, height: pageH * z, margin: "0 auto" }}>
              <div
                ref={pageRef}
                className="doc-paper bg-white shadow-lg"
                style={{
                  width: PAGE_W, minHeight: PAGE_H, padding: 96, boxSizing: "border-box",
                  transform: `scale(${z})`, transformOrigin: "top left",
                  backgroundImage: guides ? `repeating-linear-gradient(to bottom, transparent 0px, transparent ${PAGE_H - 2}px, #cbd5e1 ${PAGE_H - 2}px, #cbd5e1 ${PAGE_H}px)` : "none",
                }}
              >
                <EditorContent editor={editor} />
              </div>
            </div>
          </div>

          {canEdit && aiOpen && (
            <AIPanel ws={ws} file={file} height="68vh" onClose={() => setAiOpen(false)} insert={{ label: "Insert into document", onInsert: insertAi }} />
          )}
        </div>

        {/* status bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t bg-slate-100 px-3 py-1 text-xs text-slate-600">
          <span>{pages} {pages === 1 ? "page" : "pages"} · {words} {words === 1 ? "word" : "words"}</span>
          <span className="flex items-center gap-2">
            <button type="button" aria-label="Zoom out" className="rounded p-0.5 hover:bg-slate-200" onClick={() => setZoom(Math.max(0.5, Math.round((z - 0.1) * 10) / 10))}><Minus className="h-3.5 w-3.5" /></button>
            <input type="range" min={50} max={200} step={10} value={Math.round(z * 100)} onChange={(e) => setZoom(Number(e.target.value) / 100)} className="w-28" aria-label="Zoom" />
            <button type="button" aria-label="Zoom in" className="rounded p-0.5 hover:bg-slate-200" onClick={() => setZoom(Math.min(2, Math.round((z + 0.1) * 10) / 10))}><Plus className="h-3.5 w-3.5" /></button>
            <span className="w-9 text-right">{Math.round(z * 100)}%</span>
          </span>
        </div>
      </div>

      <div className="card mt-4">
        <h3 className="mb-2 font-semibold">Comments</h3>
        {comments.map((c, i) => <p key={i} className="text-sm"><b>{c.by}:</b> {c.text}</p>)}
        <div className="mt-2 flex gap-2">
          <input className="input" placeholder="Add a comment…" value={cText} onChange={(e) => setCText(e.target.value)} />
          <button className="btn-primary" onClick={() => { if (cText) { setComments([...comments, { by: user.name, text: cText }]); setCText(""); } }}>Post</button>
        </div>
      </div>
    </div>
  );
}

export default function DocumentEditor() {
  const { id, fid } = useParams();
  const { getWs } = useStore();
  const ws = getWs(id);
  const file = ws?.files.find((f) => f.id === fid);
  const canEdit = ws?.myRole === "Owner" || ws?.myRole === "Editor";

  if (!ws || !file) {
    return <p className="text-sm text-slate-500">This file isn't available. It may have been deleted, or you're no longer a member of this workspace.</p>;
  }
  return <Inner key={fid} ws={ws} file={file} canEdit={canEdit} />;
}
