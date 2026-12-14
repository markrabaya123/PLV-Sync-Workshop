import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Bell } from "lucide-react";
import { notificationApi } from "../api";
import { useStore } from "../store";
import ReceivedInvitations from "../invitations/ReceivedInvitations";

const EVERY = 30000;

function ago(iso) {
  const mins = Math.floor((Date.now() - new Date(iso).getTime()) / 60000);
  if (mins < 1) return "Just now";
  if (mins < 60) return `${mins} min ago`;
  if (mins < 1440) return `${Math.floor(mins / 60)} hr ago`;
  return new Date(iso).toLocaleDateString("en-PH", { month: "short", day: "numeric" });
}

export default function Notifications() {
  const { workspaces, reload, invitations, loadInvitations } = useStore();
  const nav = useNavigate();
  const [open, setOpen] = useState(false);
  const [data, setData] = useState({ unread: 0, items: [] });
  const box = useRef(null);

  // a failed check is ignored; the next one tries again
  const load = useCallback(() => {
    loadInvitations();
    return notificationApi.list().then(setData).catch(() => {});
  }, [loadInvitations]);
  const waiting = data.unread + invitations.length;

  useEffect(() => {
    load();
    const timer = setInterval(() => { if (!document.hidden) load(); }, EVERY);
    return () => clearInterval(timer);
  }, [load]);

  useEffect(() => {
    if (!open) return;
    const outside = (e) => { if (!box.current?.contains(e.target)) setOpen(false); };
    const escape = (e) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("keydown", escape);
    };
  }, [open]);

  const openItem = async (n) => {
    setOpen(false);
    if (!n.read) await notificationApi.read(n.id).catch(() => {});
    load();

    const wid = String(n.workspace_id);
    const fid = n.file_id ? String(n.file_id) : null;
    const known = workspaces.find((w) => w.id === wid);
    // fetch again when the page would be missing or out of date
    if (!known || n.type !== "comment" || !known.files.some((f) => f.id === fid)) await reload();

    if (n.type === "comment" && fid) nav(`/w/${wid}/doc/${fid}`);
    else if (n.type === "member_added") nav(`/w/${wid}`); // sent before invitations existed
    else if (n.type.startsWith("invitation_")) nav(`/w/${wid}/members`);
    else nav(`/w/${wid}/board`);
  };

  const readAll = async () => {
    await notificationApi.readAll().catch(() => {});
    load();
  };

  return (
    <div ref={box} className="relative">
      <button
        type="button"
        className="btn-ghost relative"
        onClick={() => { if (!open) load(); setOpen(!open); }}
        aria-label={waiting ? `Notifications, ${waiting} new` : "Notifications"}
        aria-expanded={open}
        title="Notifications"
      >
        <Bell className="h-4 w-4" />
        {waiting > 0 && (
          <span className="absolute -right-1.5 -top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-600 px-1 text-[10px] font-bold text-white">
            {waiting > 9 ? "9+" : waiting}
          </span>
        )}
      </button>

      {open && (
        <div className="fixed inset-x-2 top-16 z-50 overflow-hidden rounded-xl border border-slate-200 bg-white text-left shadow-xl md:absolute md:inset-x-auto md:right-0 md:top-full md:mt-2 md:w-80">
          <div className="flex items-center justify-between border-b border-slate-200 px-3 py-2">
            <span className="text-sm font-semibold">Notifications</span>
            {data.unread > 0 && (
              <button type="button" className="text-xs font-medium text-brand-600" onClick={readAll}>Mark all as read</button>
            )}
          </div>
          <div className="max-h-96 divide-y divide-slate-100 overflow-y-auto">
            <ReceivedInvitations onAccepted={() => setOpen(false)} />
            {data.items.length === 0 && invitations.length === 0 && <p className="px-3 py-6 text-center text-sm text-slate-500">No notifications yet.</p>}
            {data.items.map((n) => (
              <button
                key={n.id}
                type="button"
                onClick={() => openItem(n)}
                className="flex w-full items-start gap-2 px-3 py-2 text-left hover:bg-slate-100"
              >
                <span className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${n.read ? "" : "bg-brand-600"}`} />
                <span className="min-w-0">
                  <span className={`block text-sm ${n.read ? "text-slate-500" : "font-medium"}`}>{n.text}</span>
                  <span className="block text-xs text-slate-500">{ago(n.created_at)}</span>
                </span>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
