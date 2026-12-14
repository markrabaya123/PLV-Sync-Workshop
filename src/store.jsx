import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { getToken, getUser, saveSession, clearSession, studentApi, workspaceApi, invitationApi } from "./api";

import { cut } from "./cut";
import FileSaver from "./files/FileSaver";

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
const normTask = (t) => ({ ...t, id: String(t.id), waiting_ids: (t.waiting_ids ?? []).map(String) });
// the reverse: what the task form holds, as the server expects it
const taskBody = ({ title, description, icon, assignee, due, impact, effort_days, waiting_ids, file_id, part_ref, part_label }) => ({
  title, impact, effort_days,
  description: description?.trim() || null,
  icon: icon || null,
  assignee: assignee || null,
  due: due || null,
  waiting_ids: waiting_ids.map(Number),
  file_id: file_id ? Number(file_id) : null,
  part_ref: part_ref || null,
  part_label: part_label || null,
});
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
  invitations: w.invitations ?? [], // sent and unanswered; only the owner gets them
  activity: w.activity ?? [],
});

export function StoreProvider({ children }) {
  const [user, setUser] = useState(() => (getToken() ? getUser() : null));
  const [workspaces, setWorkspaces] = useState([]);
  const [chats, setChats] = useState({}); // chat history stays in the browser; each question goes to the server
  const [invitations, setInvitations] = useState([]); // received, waiting for an answer
  const [thinking, setThinking] = useState({}); // workspaces waiting for an AI answer
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState("");
  const [conflicts, setConflicts] = useState([]); // files someone else saved while they were being edited here
  const [fileLoads, setFileLoads] = useState({}); // file id -> how many times it was loaded again
  const [saver] = useState(() => new FileSaver({
    send: workspaceApi.saveFile,
    load: workspaceApi.getFile,
    onConflict: (wid, fid, details) => setConflicts((all) => [...all, { ...details, wid, fid }]),
  }));
  const taskWrites = useRef({ going: 0, count: 0 });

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

  // the bell calls this every 30 seconds; a failed check is ignored because the next one tries again
  const loadInvitations = useCallback(() => invitationApi.list().then(setInvitations).catch(() => {}), []);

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
      setInvitations([]);
      setConflicts([]);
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

  // Every change to a task goes through here, so a refresh that started earlier can't bring back the old board.
  const writingTasks = async (request) => {
    const writes = taskWrites.current;
    writes.going++;
    writes.count++;
    try {
      return await request();
    } finally {
      writes.going--;
    }
  };
  // Gets the tasks again. Skipped when another change is on its way or starts meanwhile; `own` is the caller's own change.
  const refreshTasks = async (wid, own = 0) => {
    const writes = taskWrites.current;
    const before = writes.count;
    if (writes.going > own) return;
    const tasks = (await workspaceApi.listTasks(wid)).map(normTask);
    if (writes.count === before) upd(wid, (w) => ({ ...w, tasks }));
  };

  // for dialogs that show the problem themselves: returns { error } instead of using the page banner
  const attempt = async (request) => {
    try {
      await request();
      return {};
    } catch (e) {
      if (e.status === 401) fail(e);
      return { error: e.message || "Something went wrong. Try again." };
    }
  };

  const fileOf = ({ wid, fid }) => workspaces.find((w) => w.id === wid)?.files.find((f) => f.id === fid);

  // opens the file again if it is on screen
  const reloadFile = (fid) => setFileLoads((n) => ({ ...n, [fid]: (n[fid] ?? 0) + 1 }));

  const createFile = async (wid, type, name, content) => {
    const f = normFile(await workspaceApi.addFile(wid, type, name, content));
    upd(wid, (w) => log({ ...w, files: [...w.files, f] }, `${me} created ${name}`));
    return f.id;
  };

  const api = {
    user, workspaces, invitations, loaded, error, reload, loadInvitations,
    myId: user?.id,
    clearError: () => setError(""),
    conflict: conflicts[0] && { ...conflicts[0], name: fileOf(conflicts[0])?.name ?? "This file" },
    fileLoads,

    login: (token, u) => { saveSession(token, u); setUser(u); },
    setUserData: (u) => { saveSession(null, u); setUser(u); },
    logout: () => { studentApi.logout().catch(() => { }); clearSession(); setUser(null); },

    getWs: (id) => {
      const w = workspaces.find((x) => x.id === sid(id));
      return w ? { ...w, messages: chats[w.id] ?? [], thinking: !!thinking[w.id] } : undefined;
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
        return await createFile(wid, type, name);
      } catch (e) {
        fail(e);
        return null;
      }
    },
    renameFile: (wid, fid, name) =>
      optimistic(
        () => upd(wid, (w) => ({ ...w, files: w.files.map((f) => (f.id === sid(fid) ? { ...f, name } : f)) })),
        () => workspaceApi.renameFile(wid, fid, name)
      ),
    copyFile: async (wid, fid) => {
      try {
        await saver.settled(sid(fid)); // so the newest edits are in the copy
        const { type, name, content } = await workspaceApi.getFile(wid, fid);
        await createFile(wid, type, `${cut(name, 140)} (copy)`, content);
      } catch (e) {
        fail(e);
      }
    },
    deleteFile: (wid, fid) =>
      optimistic(
        () => upd(wid, (w) => ({
          ...w,
          files: w.files.filter((f) => f.id !== sid(fid)),
          // the tasks about it stay, without the link
          tasks: w.tasks.map((t) => (String(t.file_id) === sid(fid) ? { ...t, file_id: null, anchor: null, part_ref: null, part_label: null } : t)),
        })),
        () => workspaceApi.removeFile(wid, fid)
      ),
    openFile: (wid, fid) => attempt(async () => {
      await saver.settled(sid(fid));
      if (saver.isHeld(sid(fid))) return; // the dialog is asking what to do
      const fresh = normFile(await workspaceApi.getFile(wid, fid));
      saver.opened(fresh.id, fresh.version);
      upd(wid, (w) => ({ ...w, files: w.files.map((f) => (f.id === fresh.id ? { ...f, ...fresh } : f)) }));
    }),
    saveFile: (wid, fid, content) =>
      optimistic(
        () => upd(wid, (w) => ({
          ...w,
          files: w.files.map((f) => (f.id === sid(fid) ? { ...f, content, updated: "Just now", updated_at: new Date().toISOString() } : f)),
        })),
        () => saver.save(sid(wid), sid(fid), content)
      ),
    isBehind: (fid, version) => saver.isBehind(sid(fid), version),
    reloadFile,
    listVersions: async (wid, fid) => {
      await saver.settled(sid(fid)); // so the newest edits are in it
      return workspaceApi.listVersions(wid, fid);
    },
    // goes back to an earlier version and opens the file again
    restoreVersion: (wid, fid, versionId) => attempt(async () => {
      await saver.settled(sid(fid));
      await workspaceApi.restoreVersion(wid, fid, versionId, saver.versionOf(sid(fid)));
      reloadFile(sid(fid));
    }),
    // choice: "copy" (keep both), "theirs" (use the newer version) or "mine" (replace it)
    resolveConflict: (choice) => attempt(async () => {
      const conflict = conflicts[0];
      const { wid, fid, version } = conflict;
      if (choice === "mine") {
        await saver.replace(wid, fid, version);
      } else {
        const file = fileOf(conflict);
        if (choice === "copy" && file) await createFile(wid, file.type, `${cut(file.name, 100)} (${cut(me, 40)}'s copy)`, saver.heldContent(fid));
        saver.discard(fid);
        reloadFile(fid);
      }
      setConflicts((all) => all.filter((c) => c !== conflict));
    }),

    markCommentsSeen: (wid, fid, lastId) => {
      upd(wid, (w) => ({ ...w, files: w.files.map((f) => (f.id === sid(fid) ? { ...f, new_comments: 0 } : f)) }));
      workspaceApi.seenComments(wid, fid, lastId).catch(() => { }); // the badge just comes back next time
    },

    // ---------- tasks ----------
    refreshBoard: (wid) => refreshTasks(wid),
    addTask: (wid, t) => attempt(() => writingTasks(async () => {
      const task = normTask(await workspaceApi.addTask(wid, {
        ...taskBody(t),
        ...(t.status ? { status: t.status } : {}),
        ...(t.anchor ? { anchor: t.anchor } : {}),
      }));
      upd(wid, (w) => log({ ...w, tasks: [...w.tasks, task] }, `${me} added task '${task.title}'`));
    })),
    updateTask: (wid, tid, t) => attempt(() => writingTasks(async () => {
      const task = normTask(await workspaceApi.updateTask(wid, tid, taskBody(t)));
      upd(wid, (w) => ({ ...w, tasks: w.tasks.map((x) => (x.id === task.id ? task : x)) }));
    })),
    moveTask: (wid, tid, status) =>
      optimistic(
        () => upd(wid, (w) => {
          const task = w.tasks.find((t) => t.id === sid(tid));
          const next = { ...w, tasks: w.tasks.map((t) => (t.id === sid(tid) ? { ...t, status } : t)) };
          return task && task.status !== status ? log(next, `${me} moved '${task.title}' to ${status}`) : next;
        }),
        () => writingTasks(() => workspaceApi.updateTask(wid, tid, { status }).then(() => refreshTasks(wid, 1)))
      ),
    deleteTask: (wid, tid) =>
      optimistic(
        () => upd(wid, (w) => ({ ...w, tasks: w.tasks.filter((t) => t.id !== sid(tid)) })),
        () => writingTasks(() => workspaceApi.deleteTask(wid, tid).then(() => refreshTasks(wid, 1)))
      ),

    // ---------- invitations ----------
    invite: async (wid, email, role) => {
      try {
        const sent = await workspaceApi.invite(wid, email, role);
        upd(wid, (w) => log({ ...w, invitations: [...w.invitations, sent] }, `${me} invited ${sent.name} as ${role}`));
        return true;
      } catch (e) {
        fail(e);
        return false;
      }
    },
    cancelInvitation: (wid, iid) =>
      optimistic(
        () => upd(wid, (w) => ({ ...w, invitations: w.invitations.filter((i) => i.id !== iid) })),
        () => workspaceApi.cancelInvitation(wid, iid)
      ),
    // returns the id of the joined workspace, or null
    acceptInvitation: async (iid) => {
      try {
        const { workspace_id } = await invitationApi.accept(iid);
        await Promise.all([reload(), loadInvitations()]);
        return workspace_id;
      } catch (e) {
        fail(e);
        loadInvitations(); // it may have been cancelled
        return null;
      }
    },
    declineInvitation: async (iid) => {
      try {
        await invitationApi.decline(iid);
        return true;
      } catch (e) {
        fail(e);
        return false;
      } finally {
        loadInvitations();
      }
    },

    // ---------- members ----------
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

    // ---------- AI (the question goes to the Laravel server; the Gemini key stays there) ----------
    ask: async (wid, prompt, fileId) => {
      const w = workspaces.find((x) => x.id === sid(wid));
      if (!w) return { text: "", sources: [] };
      const key = w.id;
      const add = (...msgs) => setChats((c) => ({ ...c, [key]: [...(c[key] ?? []), ...msgs] }));

      if (w.myRole === "Viewer") {
        const reply = { text: "The AI assistant is available to owners and editors of this workspace.", sources: [], error: true };
        add({ id: uid(), role: "user", text: prompt }, { id: uid(), role: "ai", ...reply });
        return reply;
      }

      const history = (chats[key] ?? [])
        .filter((m) => !m.error)
        .slice(-10)
        .map((m) => ({ role: m.role === "user" ? "user" : "model", text: m.text }));

      add({ id: uid(), role: "user", text: prompt });
      setThinking((t) => ({ ...t, [key]: true }));

      let reply;
      try {
        const res = await workspaceApi.aiChat(key, prompt, history, fileId);
        reply = { text: res.text, sources: res.sources ?? [] };
      } catch (e) {
        if (e.status === 401) { fail(e); return { text: "", sources: [], error: true }; }
        reply = { text: e.message || "The AI couldn't answer right now. Try again.", sources: [], error: true };
      }
      add({ id: uid(), role: "ai", ...reply });
      setThinking((t) => ({ ...t, [key]: false }));
      return reply;
    },
    clearChat: (wid) => setChats((c) => ({ ...c, [sid(wid)]: [] })),
  };

  return <Ctx.Provider value={api}>{children}</Ctx.Provider>;
}
