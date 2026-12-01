import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { getToken, getUser, saveSession, clearSession, studentApi, workspaceApi } from "./api";

const Ctx = createContext();
export const useStore = () => useContext(Ctx);
const uid = () => Math.random().toString(36).slice(2, 9);

// "Just now", "12 min ago", "Today", "Yesterday", or a short date
function label(iso) {
  if (!iso) return "";
  const d = new Date(iso);
  const mins = (Date.now() - d.getTime()) / 60000;
  if (mins < 2) return "Just now";
  if (mins < 60) return `${Math.round(mins)} min ago`;
  if (d.toDateString() === new Date().toDateString()) return "Today";
  const yesterday = new Date();
  yesterday.setDate(yesterday.getDate() - 1);
  if (d.toDateString() === yesterday.toDateString()) return "Yesterday";
  return d.toLocaleDateString("en-PH", { month: "short", day: "numeric" });
}

// Server IDs are numbers; the pages compare them with IDs from the URL (text), so keep them as text
const normFile = (f) => ({ ...f, id: String(f.id), updated: label(f.updated_at) });
const normTask = (t) => ({ ...t, id: String(t.id) });
const normMember = (m) => ({ ...m, id: String(m.id) });
const normalize = (w) => ({
  id: String(w.id),
  name: w.name,
  description: w.description ?? "",
  archived: !!w.archived,
  myRole: w.my_role,
  files: (w.files ?? []).map(normFile),
  tasks: (w.tasks ?? []).map(normTask),
  members: (w.members ?? []).map(normMember),
  activity: w.activity ?? [],
});

export function StoreProvider({ children }) {
  const [user, setUser] = useState(() => (getToken() ? getUser() : null));
  const [workspaces, setWorkspaces] = useState([]);
  const [chats, setChats] = useState({}); // AI chat stays in the browser until the AI phase
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState("");

  const fail = useCallback((e) => {
    if (e.status === 401) {
      clearSession();
      setUser(null);
      return;
    }
    setError(e.message || "Something went wrong. Try again.");
  }, []);

  const reload = useCallback(async () => {
    try {
      const list = await workspaceApi.list();
      setWorkspaces(list.map(normalize));
    } catch (e) {
      fail(e);
    } finally {
      setLoaded(true);
    }
  }, [fail]);

  // the old fake data lived here; remove it once
  useEffect(() => {
    try { localStorage.removeItem("sw_ws"); } catch { /* ignore */ }
  }, []);

  // load workspaces whenever an approved student logs in
  useEffect(() => {
    if (user?.verification_status === "approved") {
      setLoaded(false);
      reload();
    } else {
      setWorkspaces([]);
      setChats({});
      setLoaded(false);
    }
  }, [user?.id, user?.verification_status, reload]);

  const sid = (id) => String(id);
  const upd = (id, fn) => setWorkspaces((ws) => ws.map((w) => (w.id === sid(id) ? fn(w) : w)));
  const log = (w, text) => ({ ...w, activity: [text, ...w.activity].slice(0, 8) });
  const me = user?.name ?? "Someone";

  // change the screen first, then undo by reloading if the server refuses
  const optimistic = async (change, request) => {
    change();
    try {
      await request();
    } catch (e) {
      fail(e);
      reload();
    }
  };

  const api = {
    user, workspaces, loaded, error,
    myId: user?.id,
    clearError: () => setError(""),

    login: (token, u) => { saveSession(token, u); setUser(u); },
    setUserData: (u) => { saveSession(null, u); setUser(u); },
    logout: () => { studentApi.logout().catch(() => { }); clearSession(); setUser(null); },

    getWs: (id) => {
      const w = workspaces.find((x) => x.id === sid(id));
      return w ? { ...w, messages: chats[w.id] ?? [] } : undefined;
    },

    // ---------- workspaces ----------
    addWorkspace: async (name, description) => {
      try {
        const w = await workspaceApi.create(name, description);
        setWorkspaces((ws) => [...ws, normalize(w)]);
      } catch (e) {
        fail(e);
      }
    },
    renameWorkspace: (id, name) =>
      optimistic(() => upd(id, (w) => ({ ...w, name })), () => workspaceApi.update(id, { name })),
    archiveWorkspace: (id) => {
      const w = workspaces.find((x) => x.id === sid(id));
      if (!w) return;
      const archived = !w.archived;
      return optimistic(() => upd(id, (x) => ({ ...x, archived })), () => workspaceApi.update(id, { archived }));
    },
    deleteWorkspace: (id) =>
      optimistic(() => setWorkspaces((ws) => ws.filter((w) => w.id !== sid(id))), () => workspaceApi.remove(id)),

    // ---------- files ----------
    addFile: async (wid, type, name) => {
      try {
        const f = normFile(await workspaceApi.addFile(wid, type, name));
        upd(wid, (w) => log({ ...w, files: [...w.files, f] }, `${me} created ${name}`));
        return f.id;
      } catch (e) {
        fail(e);
        return null;
      }
    },
    saveFile: (wid, fid, content) =>
      optimistic(
        () => upd(wid, (w) => ({
          ...w,
          files: w.files.map((f) => (f.id === sid(fid) ? { ...f, content, updated: "Just now" } : f)),
        })),
        () => workspaceApi.saveFile(wid, fid, content)
      ),

    // ---------- tasks ----------
    addTask: async (wid, t) => {
      try {
        const task = normTask(await workspaceApi.addTask(wid, {
          title: t.title,
          assignee: t.assignee || null,
          due: t.due || null,
          ...(t.status ? { status: t.status } : {}),
        }));
        upd(wid, (w) => log({ ...w, tasks: [...w.tasks, task] }, `${me} added task '${task.title}'`));
      } catch (e) {
        fail(e);
      }
    },
    moveTask: (wid, tid, status) =>
      optimistic(
        () => upd(wid, (w) => {
          const task = w.tasks.find((t) => t.id === sid(tid));
          const next = { ...w, tasks: w.tasks.map((t) => (t.id === sid(tid) ? { ...t, status } : t)) };
          return task && task.status !== status ? log(next, `${me} moved '${task.title}' to ${status}`) : next;
        }),
        () => workspaceApi.updateTask(wid, tid, { status })
      ),
    deleteTask: (wid, tid) =>
      optimistic(
        () => upd(wid, (w) => ({ ...w, tasks: w.tasks.filter((t) => t.id !== sid(tid)) })),
        () => workspaceApi.deleteTask(wid, tid)
      ),

    // ---------- members ----------
    addMember: async (wid, email, role) => {
      try {
        const m = normMember(await workspaceApi.addMember(wid, email, role));
        upd(wid, (w) => log({ ...w, members: [...w.members, m] }, `${me} added ${m.name} as ${role}`));
        return true;
      } catch (e) {
        fail(e);
        return false;
      }
    },
    setRole: (wid, mid, role) =>
      optimistic(
        () => upd(wid, (w) => ({ ...w, members: w.members.map((m) => (m.id === sid(mid) ? { ...m, role } : m)) })),
        () => workspaceApi.setRole(wid, mid, role)
      ),
    removeMember: (wid, mid) =>
      optimistic(
        () => upd(wid, (w) => ({ ...w, members: w.members.filter((m) => m.id !== sid(mid)) })),
        () => workspaceApi.removeMember(wid, mid)
      ),

    leaveWorkspace: async (wid, mid) => {
      try {
        await workspaceApi.removeMember(wid, mid);
        setWorkspaces((ws) => ws.filter((w) => w.id !== sid(wid)));
        return true;
      } catch (e) {
        fail(e);
        return false;
      }
    },

    // ---------- AI (still the mock; becomes a server call in the AI phase) ----------
    ask: (wid, prompt) => {
      const w = workspaces.find((x) => x.id === sid(wid));
      if (!w) return { text: "", sources: [] };
            if (w.myRole === "Viewer") {
        return { text: "The AI assistant is available to owners and editors of this workspace.", sources: [] };
      }
      const reply = fakeAI(prompt, w);
      setChats((c) => ({
        ...c,
        [w.id]: [...(c[w.id] ?? []), { id: uid(), role: "user", text: prompt }, { id: uid(), role: "ai", ...reply }],
      }));
      return reply;
    },
    clearChat: (wid) => setChats((c) => ({ ...c, [sid(wid)]: [] })),
  };

  return <Ctx.Provider value={api}>{children}</Ctx.Provider>;
}

// Mock AI: only reads the ACTIVE workspace (workspace isolation), suggests but never edits files.
export function fakeAI(prompt, w) {
  const words = prompt.toLowerCase().split(/\W+/).filter((x) => x.length > 3);
  const items = [
    ...w.files.map((f) => ({ label: `${f.type}: ${f.name}`, hay: (f.name + f.content).toLowerCase() })),
    ...w.tasks.map((t) => ({ label: `Task: ${t.title}`, hay: t.title.toLowerCase() })),
  ];
  let sources = items.filter((i) => words.some((x) => i.hay.includes(x))).map((i) => i.label);
  if (!sources.length) sources = items.slice(0, 2).map((i) => i.label);

  const p = prompt.toLowerCase();
  let text;
  if (p.includes("outline"))
    text = "Here is a suggested outline:\n1. Introduction\n2. Review of Related Literature\n3. Methodology\n4. Results and Discussion\n5. Conclusion and Recommendations";
  else if (p.includes("brainstorm"))
    text = `Ideas based on "${w.name}":\n• Break the paper into sections and assign one per member.\n• Turn pending tasks into weekly milestones.\n• Add a comparison table of existing tools.`;
  else if (p.includes("explain"))
    text = "A CRDT lets many people edit the same document at once, then merges every change automatically without conflicts.";
  else
    text = `Based on your workspace, I suggest reviewing your open tasks first, then refining the draft. You decide what to apply, and I never edit files myself.`;
  return { text, sources };
}