import { useCallback, useEffect, useRef, useState } from "react";
import { useParams, useSearchParams } from "react-router-dom";
import { useEditor, EditorContent, BubbleMenu } from "@tiptap/react";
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
  AlignCenter, AlignJustify, AlignLeft, AlignRight, Bold, FileText, Highlighter, Image as ImageIcon,
  Indent, Italic, Link2, List, ListOrdered, ListTodo, MessageSquare, Minus, Outdent, Plus, Redo2, RemoveFormatting, Sparkles,
  Strikethrough, Table2, Underline as UnderlineIcon, Undo2,
} from "lucide-react";
import { useStore } from "../store";
import useLinkedTask from "../tasks/useLinkedTask";
import { cut } from "../cut";
import ChangeCard from "../changes/ChangeCard";
import { ChangeMarks } from "../changes/ChangeMarks";
import ChangesBar from "../changes/ChangesBar";
import useDocumentChanges from "../changes/useDocumentChanges";
import { workspaceApi } from "../api";
import { AIPanel } from "../components/AIChat";
import { ACCENTS, TitleBar, titleBtn } from "../components/Ribbon";
import CommentsPanel, { CommentMark, newAnchor, removeAnchor, anchorsIn } from "../components/DocComments";
import { ResolveDialog, SelectionMenu, TaskPopover } from "../components/DocTasks";
import TaskDialog from "../tasks/TaskDialog";

const MAX_CHARS = 1900000; // the API rejects content over 2,000,000 characters
const PAGE_W = 816;        // 8.5 in at 96 dpi
const PAGE_H = 1056;       // 11 in at 96 dpi
const CARD_ROOM = 240;     // so the change card at the bottom never covers the paragraph it is about
const BLUE = ACCENTS.document;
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
  const { saveFile, user, myId, addTask, moveTask, markCommentsSeen } = useStore();
  const saveRef = useRef(saveFile);
  saveRef.current = saveFile;

  const [saved, setSaved] = useState("Saved");
  const [panel, setPanel] = useState(null); // "ai" | "comments" | null
  const [comments, setComments] = useState([]);
  const [draft, setDraft] = useState(null); // { anchor, quote } while writing a new comment
  const [activeAnchor, setActiveAnchor] = useState(null);
  const [commentError, setCommentError] = useState("");
  const [menu, setMenu] = useState(null); // right-click position
  const [taskDraft, setTaskDraft] = useState(null);
  const closeMenu = useCallback(() => setMenu(null), []);
  const [popover, setPopover] = useState(null); // clicked task highlight
  const closePopover = useCallback(() => setPopover(null), []);
  const [resolving, setResolving] = useState(null); // comment waiting for the "mark done?" answer
  const [params] = useSearchParams();
  const at = params.get("at"); // set when coming from a Kanban card
  const [focused, setFocused] = useState(null);
  const [missing, setMissing] = useState(false);
  const { part } = useLinkedTask(ws, file); // position of the block a task points to
  const [focusedBlock, setFocusedBlock] = useState(part);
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
    if (html == null) return;
    if (html === lastSaved.current) { setSaved("Saved"); return; }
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
      CommentMark,
      ChangeMarks,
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
    // the editor rewrites some HTML (tables, links) when it opens a file; that is not an edit to save
    onCreate: ({ editor }) => { lastSaved.current = editor.getHTML(); },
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

  // load saved comments, and again each time the panel opens so groupmates' comments show up
  useEffect(() => {
    let alive = true;
    workspaceApi
      .listComments(ws.id, file.id)
      .then((list) => alive && (setComments(list), setCommentError("")))
      .catch((e) => alive && setCommentError(e.message));
    return () => { alive = false; };
  }, [ws.id, file.id, panel === "comments"]); // eslint-disable-line

  // jump to the text a Kanban card came from
  useEffect(() => {
    if (!editor || !at) return;
    const t = setTimeout(() => {
      const el = pageRef.current?.querySelector(`[data-comment-id="${CSS.escape(at)}"]`);
      setMissing(!el);
      if (!el) return;
      setFocused(at);
      el.scrollIntoView({ block: "center" });
    }, 200);
    return () => clearTimeout(t);
  }, [!!editor, at]); // eslint-disable-line

  const scrollToBlock = (block) => {
    const canvas = canvasRef.current;
    if (!canvas || !block) return;
    // on phones the whole window scrolls, not the page area
    if (canvas.scrollHeight <= canvas.clientHeight) {
      block.scrollIntoView({ block: "center" });
      return;
    }
    // elsewhere scroll only the page area, so the messages above it stay on screen
    const offset = block.getBoundingClientRect().top - canvas.getBoundingClientRect().top;
    canvas.scrollTop += offset - canvas.clientHeight / 3;
    // the page area itself can be partly off the screen
    const { top, bottom } = block.getBoundingClientRect();
    if (top < 80 || bottom > window.innerHeight - CARD_ROOM) block.scrollIntoView({ block: "center" });
  };

  // jump to the section a task points to
  useEffect(() => {
    if (!editor || part === null) return;
    const t = setTimeout(() => scrollToBlock(editor.view.dom.children[part]), 200);
    return () => clearTimeout(t);
  }, [editor, part]);

  const news = useDocumentChanges(ws.id, file.id, editor, scrollToBlock);

  // opening the panel counts as reading everything in it
  useEffect(() => {
    if (panel === "comments" && comments.length) markCommentsSeen(ws.id, file.id, Math.max(...comments.map((c) => c.id)));
  }, [panel, comments]); // eslint-disable-line

  if (!editor) return null;

  const startComment = () => {
    const { from, to } = editor.state.selection;
    const quote = cut(editor.state.doc.textBetween(from, to, " ").trim(), 1000);
    if (!quote) return;
    if (draft) removeAnchor(editor, draft.anchor);
    const anchor = newAnchor();
    editor.view.dispatch(editor.state.tr.addMark(from, to, editor.schema.marks.comment.create({ id: anchor })).setMeta("addToHistory", false));
    setDraft({ anchor, quote });
    setActiveAnchor(anchor);
    setPanel("comments");
  };
  const cancelDraft = () => {
    if (draft) removeAnchor(editor, draft.anchor);
    setDraft(null);
  };
  const fileTasks = ws.tasks.filter((t) => String(t.file_id) === file.id && t.anchor);
  const startTask = () => {
    const { from, to } = editor.state.selection;
    const quote = editor.state.doc.textBetween(from, to, " ").trim();
    if (quote) setTaskDraft({ from, to, quote, title: quote });
  };
  const createTask = async (fields) => {
    const { from, to, anchor } = taskDraft;
    const id = anchor || newAnchor();
    const { error } = await addTask(ws.id, { ...fields, file_id: file.id, anchor: id });
    if (error) return error;
    // a task made from a comment reuses the comment's highlight
    if (!anchor) editor.view.dispatch(editor.state.tr.addMark(from, to, editor.schema.marks.comment.create({ id })).setMeta("addToHistory", false));
    setTaskDraft(null);
  };
  const openMenu = (e) => {
    const { from, to } = editor.state.selection;
    // with nothing selected, keep the browser's own menu (spelling, paste)
    if (!canEdit || !editor.state.doc.textBetween(from, to, " ").trim()) return;
    e.preventDefault();
    setMenu({ x: e.clientX, y: e.clientY });
  };
  const commentAction = async (fn) => {
    setCommentError("");
    try { await fn(); return true; } catch (e) { setCommentError(e.message); return false; }
  };
  const postComment = (body) => commentAction(async () => {
    const c = await workspaceApi.addComment(ws.id, file.id, { ...draft, body });
    setComments((list) => [...list, c]);
    setDraft(null);
  });
  const saveResolved = (c) => commentAction(async () => {
    const next = await workspaceApi.resolveComment(ws.id, file.id, c.id, !c.resolved);
    setComments((list) => list.map((x) => (x.id === next.id ? next : x)));
  });
  const postReply = (parent, body) => commentAction(async () => {
    const reply = await workspaceApi.addComment(ws.id, file.id, { parent_id: parent.id, body });
    setComments((list) => [...list, reply]);
  });
  const unfinished = (c) => fileTasks.filter((t) => t.anchor === c.anchor && t.status !== "Done");
  const resolveComment = (c) => (!c.resolved && unfinished(c).length ? setResolving(c) : saveResolved(c));
  const finishResolve = (markDone) => {
    if (markDone) unfinished(resolving).forEach((t) => moveTask(ws.id, t.id, "Done"));
    saveResolved(resolving);
    setResolving(null);
  };
  const deleteComment = (c) => commentAction(async () => {
    await workspaceApi.deleteComment(ws.id, file.id, c.id);
    if (!c.parent_id && !fileTasks.some((t) => t.anchor === c.anchor)) removeAnchor(editor, c.anchor);
    setComments((list) => list.filter((x) => x.id !== c.id && x.parent_id !== c.id));
  });
  const jumpTo = (anchor) => {
    setActiveAnchor(anchor);
    pageRef.current?.querySelector(`[data-comment-id="${anchor}"]`)?.scrollIntoView({ behavior: "smooth", block: "center" });
  };
  const clickPage = (e) => {
    const ids = [];
    for (let el = e.target.closest("[data-comment-id]"); el; el = el.parentElement?.closest("[data-comment-id]")) ids.push(el.dataset.commentId);
    setFocused(null);
    setFocusedBlock(null);
    const hit = ids.find((a) => openComments.some((c) => c.anchor === a));
    if (!hit) {
      const linked = fileTasks.filter((t) => ids.includes(t.anchor));
      if (linked.length && editor.state.selection.empty) setPopover({ x: e.clientX, y: e.clientY, anchors: ids });
      return;
    }
    setActiveAnchor(hit);
    setPanel("comments");
  };

  const openComments = comments.filter((c) => !c.parent_id && !c.resolved);
  // only open comments are highlighted; resolved and deleted ones look like normal text
  const marked = [...openComments.map((c) => c.anchor), ...(draft ? [draft.anchor] : [])];
  const taskCss = fileTasks
    .filter((t) => !marked.includes(t.anchor))
    // unfinished tasks last, so they win when two share the same text
    .sort((a, b) => (b.status === "Done") - (a.status === "Done"))
    .map((t) => `.doc-paper [data-comment-id="${CSS.escape(t.anchor)}"]{background:${t.status === "Done" ? "#dcfce7" : "#bfdbfe"};cursor:pointer}`)
    .join("");
  const highlightCss = taskCss + marked
    .map((a) => `.doc-paper [data-comment-id="${CSS.escape(a)}"]{background:${a === activeAnchor ? "#fbbf24" : "#fef08a"};cursor:pointer}`)
    .join("") + (focused ? `.doc-paper [data-comment-id="${CSS.escape(focused)}"]{outline:3px solid #2563eb;outline-offset:2px}` : "")
    + (focusedBlock !== null ? `.doc-paper .editor > :nth-child(${Number(focusedBlock) + 1}){outline:3px solid #2563eb;outline-offset:2px}` : "");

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
        <TitleBar color={BLUE} backTo={`/w/${ws.id}`} backLabel={ws.name} icon={FileText} name={file.name} status={canEdit ? saved : "View only"}>
          <button className={titleBtn} onClick={exportDoc}>Export</button>
          <button className={titleBtn} onClick={() => { cancelDraft(); setPanel(panel === "comments" ? null : "comments"); }}>
            <MessageSquare className="mr-1 h-4 w-4" />Comments{openComments.length > 0 && ` (${openComments.length})`}
            {file.new_comments > 0 && <span className="ml-1 rounded-full bg-red-600 px-1.5 text-xs font-semibold">{file.new_comments} new</span>}
          </button>
          {canEdit && <button className={titleBtn} onClick={() => { cancelDraft(); setPanel(panel === "ai" ? null : "ai"); }}><Sparkles className="mr-1 h-4 w-4" />AI Assistant</button>}
        </TitleBar>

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

        {missing && (
          <p role="status" className="flex justify-between gap-3 border-b bg-slate-100 px-3 py-2 text-sm text-slate-600">
            The text this task came from was removed.
            <button type="button" className="font-medium" onClick={() => setMissing(false)}>Dismiss</button>
          </p>
        )}

        <ChangesBar changes={news.changes} onShow={() => news.step(1)} onDone={news.done} />

        {/* work area */}
        <div className="flex flex-col lg:flex-row">
          <div ref={canvasRef} className="min-w-0 flex-1 overflow-auto bg-slate-200 p-6" style={{ height: "68vh", paddingBottom: news.open ? CARD_ROOM : undefined }}>
            <div style={{ width: PAGE_W * z, height: pageH * z, margin: "0 auto" }}>
              <div
                ref={pageRef}
                className="doc-paper bg-white shadow-lg"
                style={{
                  width: PAGE_W, minHeight: PAGE_H, padding: 96, boxSizing: "border-box",
                  transform: `scale(${z})`, transformOrigin: "top left", "--zoom": z,
                  backgroundImage: guides ? `repeating-linear-gradient(to bottom, transparent 0px, transparent ${PAGE_H - 2}px, #cbd5e1 ${PAGE_H - 2}px, #cbd5e1 ${PAGE_H}px)` : "none",
                }}
              >
                <style>{highlightCss}</style>
                <div onClick={clickPage} onContextMenu={openMenu}><EditorContent editor={editor} /></div>
                {canEdit && (
                  <BubbleMenu editor={editor} tippyOptions={{ placement: window.innerWidth < 768 ? "bottom" : "top", appendTo: () => document.getElementById("root") }}
                    shouldShow={({ editor, from, to }) => editor.isEditable && !!editor.state.doc.textBetween(from, to, " ").trim()}>
                    <div className="flex gap-1 rounded-xl bg-white p-1 shadow-lg">
                      <button type="button" className="btn-ghost gap-2" onMouseDown={(e) => e.preventDefault()} onClick={startComment}>
                        <MessageSquare className="h-4 w-4" />Comment
                      </button>
                      <button type="button" className="btn-ghost gap-2" onMouseDown={(e) => e.preventDefault()} onClick={startTask}>
                        <ListTodo className="h-4 w-4" />Add to Kanban
                      </button>
                    </div>
                  </BubbleMenu>
                )}
              </div>
            </div>
          </div>

          {canEdit && panel === "ai" && (
            <AIPanel ws={ws} file={file} height="68vh" onClose={() => setPanel(null)} insert={{ label: "Insert into document", onInsert: insertAi }} />
          )}
          {panel === "comments" && (
            <CommentsPanel
              comments={comments} draft={draft} activeAnchor={activeAnchor} present={anchorsIn(editor)} error={commentError}
              canEdit={canEdit} myId={myId} isOwner={ws.myRole === "Owner"}
              onPost={postComment} onCancel={cancelDraft} onResolve={resolveComment} onDelete={deleteComment} onSelect={jumpTo} onReply={postReply}
              tasks={fileTasks} onMakeTask={(c) => setTaskDraft({ anchor: c.anchor, quote: c.quote, title: c.body })}
              onClose={() => { cancelDraft(); setPanel(null); }}
            />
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

      {news.open && (
        <ChangeCard change={news.open} number={news.changes.indexOf(news.open) + 1} total={news.changes.length} onStep={news.step} onClose={news.close} onDone={news.done} />
      )}
      {menu && <SelectionMenu {...menu} onComment={startComment} onTask={startTask} onClose={closeMenu} />}
      {popover && (
        <TaskPopover x={popover.x} y={popover.y} boardLink={`/w/${ws.id}/board`} onClose={closePopover}
          tasks={fileTasks.filter((t) => popover.anchors.includes(t.anchor))} />
      )}
      {resolving && (
        <ResolveDialog tasks={unfinished(resolving)} onResolve={() => finishResolve(false)} onDone={() => finishResolve(true)} onClose={() => setResolving(null)} />
      )}
      {taskDraft && (
        <TaskDialog quote={taskDraft.quote} defaultTitle={taskDraft.title} members={ws.members} tasks={ws.tasks} onSave={createTask} onClose={() => setTaskDraft(null)} />
      )}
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
