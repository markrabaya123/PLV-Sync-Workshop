import { useState } from "react";
import { Mark, mergeAttributes } from "@tiptap/core";
import { Check, ListTodo, RotateCcw, Trash2, X } from "lucide-react";

// the highlight saved inside the document; the comment text itself lives in the database
export const CommentMark = Mark.create({
  name: "comment",
  inclusive: false, // typing right after a comment doesn't extend it
  excludes: "",     // comments may overlap
  addAttributes() {
    return {
      id: {
        default: null,
        parseHTML: (el) => el.getAttribute("data-comment-id"),
        renderHTML: (a) => ({ "data-comment-id": a.id }),
      },
    };
  },
  parseHTML() {
    return [{ tag: "span[data-comment-id]" }];
  },
  renderHTML({ HTMLAttributes }) {
    return ["span", mergeAttributes(HTMLAttributes), 0];
  },
});

export const newAnchor = () => `c${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;

export function anchorsIn(editor) {
  const found = new Set();
  editor.state.doc.descendants((node) => {
    node.marks.forEach((m) => m.type.name === "comment" && found.add(m.attrs.id));
  });
  return found;
}

export function removeAnchor(editor, anchor) {
  const { tr, doc } = editor.state;
  doc.descendants((node, pos) => {
    const mark = node.marks.find((m) => m.type.name === "comment" && m.attrs.id === anchor);
    if (mark) tr.removeMark(pos, pos + node.nodeSize, mark);
  });
  if (tr.docChanged) editor.view.dispatch(tr.setMeta("addToHistory", false));
}

const when = (iso) => new Date(iso).toLocaleString([], { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });

function Draft({ quote, onPost, onCancel }) {
  const [body, setBody] = useState("");
  const [busy, setBusy] = useState(false);
  const submit = async (e) => {
    e?.preventDefault();
    if (!body.trim() || busy) return;
    setBusy(true);
    if (!(await onPost(body.trim()))) setBusy(false);
  };
  return (
    <form onSubmit={submit} className="card space-y-2 p-3">
      <p className="line-clamp-2 border-l-4 border-yellow-400 pl-2 text-xs text-slate-500">{quote}</p>
      <textarea
        autoFocus rows={3} maxLength={2000} className="input resize-none" aria-label="Comment" placeholder="Add a comment… (Ctrl+Enter to post)"
        value={body} onChange={(e) => setBody(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) submit(e);
          if (e.key === "Escape") onCancel();
        }}
      />
      <div className="flex justify-end gap-2">
        <button type="button" className="btn-ghost" onClick={onCancel}>Cancel</button>
        <button className="btn-primary disabled:opacity-50" disabled={!body.trim() || busy}>Post</button>
      </div>
    </form>
  );
}

function ReplyBox({ onReply }) {
  const [body, setBody] = useState("");
  const [busy, setBusy] = useState(false);
  const submit = async (e) => {
    e.preventDefault();
    if (!body.trim() || busy) return;
    setBusy(true);
    if (await onReply(body.trim())) setBody("");
    setBusy(false);
  };
  return (
    <form onSubmit={submit} onClick={(e) => e.stopPropagation()} className="flex gap-1 pt-1">
      <input className="input min-w-0 py-1" maxLength={2000} aria-label="Reply" placeholder="Reply…" value={body} onChange={(e) => setBody(e.target.value)} />
      {body.trim() && <button className="btn-primary px-2 py-1" disabled={busy}>Send</button>}
    </form>
  );
}

export default function CommentsPanel({ comments, draft, activeAnchor, present, error, canEdit, myId, isOwner, onPost, onCancel, onResolve, onDelete, onSelect, onClose, tasks, onMakeTask, onReply }) {
  const [resolved, setResolved] = useState(false);
  const roots = comments.filter((c) => !c.parent_id);
  const open = roots.filter((c) => !c.resolved);
  const shown = roots.filter((c) => c.resolved === resolved);

  const tab = (value, label) => (
    <button type="button" aria-pressed={resolved === value} onClick={() => setResolved(value)}
      className={`rounded-lg px-3 py-1 text-sm font-medium ${resolved === value ? "bg-brand-100 text-brand-700" : "text-slate-600 hover:bg-slate-100"}`}>
      {label}
    </button>
  );
  const icon = (label, Icon, onClick, color = "text-slate-500") => (
    <button type="button" title={label} aria-label={label} onClick={(e) => { e.stopPropagation(); onClick(); }} className={`rounded p-1 hover:bg-slate-100 phone:p-3 ${color}`}>
      <Icon className="h-4 w-4" />
    </button>
  );

  return (
    <aside className="fixed inset-x-0 bottom-0 z-40 flex h-[55vh] flex-col border-t bg-slate-50 shadow-2xl phone:absolute phone:h-3/5 phone:rounded-t-2xl lg:static lg:z-auto lg:h-[68vh] lg:w-80 lg:shrink-0 lg:border-l lg:border-t-0 lg:shadow-none">
      <div className="flex items-center justify-between border-b px-3 py-2">
        <h3 className="font-semibold">Comments</h3>
        <button type="button" aria-label="Close comments" onClick={onClose} className="rounded p-1 text-slate-500 hover:bg-slate-100 phone:p-3.5"><X className="h-4 w-4" /></button>
      </div>
      <div className="flex gap-1 px-3 py-2">
        {tab(false, `Open (${open.length})`)}
        {tab(true, `Resolved (${roots.length - open.length})`)}
      </div>

      <div className="flex-1 space-y-2 overflow-y-auto px-3 pb-3">
        {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
        {draft && <Draft key={draft.anchor} quote={draft.quote} onPost={onPost} onCancel={onCancel} />}
        {shown.length === 0 && !draft && (
          <p className="py-6 text-center text-sm text-slate-500">
            {resolved ? "Nothing resolved yet." : canEdit ? "Select some text, then click Comment." : "No comments yet."}
          </p>
        )}
        {shown.map((c) => (
          <div key={c.id} onClick={() => onSelect(c.anchor)}
            ref={(el) => c.anchor === activeAnchor && el?.scrollIntoView({ block: "nearest" })}
            className={`card cursor-pointer space-y-1 p-3 ${c.anchor === activeAnchor ? "ring-2 ring-yellow-400" : ""}`}>
            <div className="flex items-center justify-between gap-2">
              <p className="min-w-0 truncate text-sm font-semibold">{c.author} <span className="text-xs font-normal text-slate-500">{when(c.created_at)}</span></p>
              <div className="flex shrink-0">
                {canEdit && icon(c.resolved ? "Reopen" : "Resolve", c.resolved ? RotateCcw : Check, () => onResolve(c))}
                {canEdit && (isOwner || c.user_id === myId) && icon("Delete", Trash2, () => confirm("Delete this comment?") && onDelete(c), "text-red-600")}
              </div>
            </div>
            <p className="line-clamp-2 border-l-4 border-yellow-400 pl-2 text-xs text-slate-500">{c.quote}</p>
            {!present.has(c.anchor) && <p className="text-xs italic text-slate-400">The text was removed.</p>}
            <p className="whitespace-pre-wrap break-words text-sm">{c.body}</p>
            {tasks.filter((t) => t.anchor === c.anchor).map((t) => (
              <p key={t.id} className="flex items-center gap-1 text-xs text-slate-500">
                <ListTodo className="h-3.5 w-3.5" />Task: {t.status}{t.assignee && ` · ${t.assignee}`}
              </p>
            ))}
            {canEdit && !c.resolved && present.has(c.anchor) && !tasks.some((t) => t.anchor === c.anchor) && (
              <button type="button" onClick={(e) => { e.stopPropagation(); onMakeTask(c); }} className="flex items-center gap-1 text-xs font-medium text-brand-600 hover:underline">
                <ListTodo className="h-3.5 w-3.5" />Make task
              </button>
            )}
            {comments.filter((r) => r.parent_id === c.id).map((r) => (
              <div key={r.id} className="ml-1 border-l-2 border-slate-200 pl-2">
                <div className="flex items-center justify-between gap-2">
                  <p className="min-w-0 truncate text-xs font-semibold">{r.author} <span className="font-normal text-slate-500">{when(r.created_at)}</span></p>
                  {canEdit && (isOwner || r.user_id === myId) && icon("Delete reply", Trash2, () => confirm("Delete this reply?") && onDelete(r), "text-slate-400")}
                </div>
                <p className="whitespace-pre-wrap break-words text-sm">{r.body}</p>
              </div>
            ))}
            {canEdit && !c.resolved && <ReplyBox onReply={(body) => onReply(c, body)} />}
          </div>
        ))}
      </div>
    </aside>
  );
}
