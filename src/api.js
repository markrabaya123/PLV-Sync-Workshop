const BASE = import.meta.env.VITE_API_URL || "http://127.0.0.1:8000/api";

const ADMIN_TOKEN_KEY = "sw_admin_token";
const ADMIN_USER_KEY = "sw_admin_user";

// ---------- admin session (kept separate from the student session) ----------
export function getAdminToken() {
  try { return localStorage.getItem(ADMIN_TOKEN_KEY); } catch { return null; }
}
export function getAdminUser() {
  try { return JSON.parse(localStorage.getItem(ADMIN_USER_KEY) || "null"); } catch { return null; }
}
export function saveAdminSession(token, user) {
  try {
    localStorage.setItem(ADMIN_TOKEN_KEY, token);
    localStorage.setItem(ADMIN_USER_KEY, JSON.stringify(user));
  } catch { /* storage blocked: session lasts until refresh */ }
}
export function clearAdminSession() {
  try {
    localStorage.removeItem(ADMIN_TOKEN_KEY);
    localStorage.removeItem(ADMIN_USER_KEY);
  } catch { /* ignore */ }
}

// ---------- core request helper ----------
export async function request(path, { method = "GET", body, token, form } = {}) {
  const headers = { Accept: "application/json" };
  if (token) headers.Authorization = `Bearer ${token}`;

  let payload;
  if (form) {
    payload = form;                       // FormData: browser sets the content type
  } else if (body !== undefined) {
    headers["Content-Type"] = "application/json";
    payload = JSON.stringify(body);
  }

  let res;
  try {
    res = await fetch(`${BASE}${path}`, { method, headers, body: payload });
  } catch {
    throw Object.assign(new Error("Can't reach the server. Check your internet and try again in a minute."), { status: 0 });
  }

  const data = await res.json().catch(() => ({}));

  if (!res.ok) {
    // Laravel validation errors come back as { errors: { field: [msg] } }
    const firstError = data.errors ? Object.values(data.errors)[0]?.[0] : null;
    // Laravel's own 404 text is written for programmers
    const gone = res.status === 404 && (!data.message || data.message.startsWith("No query results"));
    const message = gone ? "This isn't available any more. It may have been deleted." : data.message;
    throw Object.assign(new Error(firstError || message || `Request failed (${res.status})`), {
      status: res.status,
      data,
    });
  }
  return data;
}

// ---------- admin API ----------
function adminCall(path, options = {}) {
  return request(path, { ...options, token: getAdminToken() }).catch((err) => {
    if (err.status === 401) clearAdminSession();   // expired or revoked token
    throw err;
  });
}

export const adminApi = {
  login: (email, password) => request("/admin/login", { method: "POST", body: { email, password } }),
  stats: () => adminCall("/admin/stats"),
  list: (status = "pending", search = "", page = 1) =>
    adminCall(`/admin/verifications?status=${status}&search=${encodeURIComponent(search)}&page=${page}`),
  approve: (id) => adminCall(`/admin/verifications/${id}/approve`, { method: "POST" }),
  decline: (id, reason, note) =>
    adminCall(`/admin/verifications/${id}/decline`, { method: "POST", body: { reason, note } }),

  // account management: status is "all", "active", or "disabled"
  accounts: (status = "all", search = "", page = 1) =>
    adminCall(`/admin/accounts?status=${status}&search=${encodeURIComponent(search)}&page=${page}`),
  disableAccount: (id, reason) =>
    adminCall(`/admin/accounts/${id}/disable`, { method: "POST", body: { reason } }),
  enableAccount: (id) => adminCall(`/admin/accounts/${id}/enable`, { method: "POST" }),

  // <img src> can't send a token, so fetch the file and turn it into a local URL
  proofUrl: async (id) => {
    const res = await fetch(`${BASE}/admin/verifications/${id}/proof`, {
      headers: { Authorization: `Bearer ${getAdminToken()}` },
    });
    if (!res.ok) throw Object.assign(new Error("No proof on file."), { status: res.status });
    const blob = await res.blob();
    return { url: URL.createObjectURL(blob), type: blob.type };
  },
}

// ---------- student session ----------
const TOKEN_KEY = "sw_token";
const USER_KEY = "sw_user";

export function getToken() {
  try { return localStorage.getItem(TOKEN_KEY); } catch { return null; }
}
export function getUser() {
  try { return JSON.parse(localStorage.getItem(USER_KEY) || "null"); } catch { return null; }
}
export function saveSession(token, user) {
  try {
    if (token) localStorage.setItem(TOKEN_KEY, token);
    localStorage.setItem(USER_KEY, JSON.stringify(user));
  } catch { /* storage blocked: session lasts until refresh */ }
}
export function clearSession() {
  try {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
  } catch { /* ignore */ }
}

// ---------- student API ----------
function studentCall(path, options = {}) {
  return request(path, { ...options, token: getToken() }).catch((err) => {
    if (err.status === 401) clearSession();   // expired, revoked, or declined (tokens are cleared on decline)
    throw err;
  });
}

export const studentApi = {
  // fields: { name, student_id, email, password, proof (File) }
  register: (fields) => {
    const form = new FormData();
    Object.entries(fields).forEach(([key, value]) => form.append(key, value));
    return request("/register", { method: "POST", form });
  },
  login: (emailOrId, password) =>
    request("/login", { method: "POST", body: { email: emailOrId, password } }),
  me: () => studentCall("/me"),
  resubmit: (file) => {
    const form = new FormData();
    form.append("proof", file);
    return studentCall("/verification/resubmit", { method: "POST", form });
  },
  logout: () => studentCall("/logout", { method: "POST" }).finally(clearSession),
}

// checks a proof file before uploading (the server checks again)
export function checkProofFile(file) {
  if (!file) return "Attach a photo of your school ID or your Certificate of Registration.";
  if (!["image/jpeg", "image/png", "application/pdf"].includes(file.type)) return "Use a JPG, PNG, or PDF file.";
  if (file.size > 5 * 1024 * 1024) return "The file is larger than 5 MB. Use a smaller photo or scan.";
  return "";
}

// ---------- the student's own profile ----------
export const profileApi = {
  get: () => studentCall("/profile"),
  save: (profile) => studentCall("/profile", { method: "PATCH", body: profile }),
};

// ---------- notifications ----------
export const notificationApi = {
  list: () => studentCall("/notifications"),
  read: (id) => studentCall(`/notifications/${id}/read`, { method: "POST" }),
  readAll: () => studentCall("/notifications/read-all", { method: "POST" }),
};

// ---------- invitations this student received ----------
export const invitationApi = {
  list: () => studentCall("/invitations"),
  accept: (id) => studentCall(`/invitations/${id}/accept`, { method: "POST" }),
  decline: (id) => studentCall(`/invitations/${id}/decline`, { method: "POST" }),
};

// ---------- workspace API (needs an approved student) ----------
export const workspaceApi = {
  list: () => studentCall("/workspaces"),
  create: (name, description) => studentCall("/workspaces", { method: "POST", body: { name, description } }),
  update: (id, changes) => studentCall(`/workspaces/${id}`, { method: "PATCH", body: changes }),
  remove: (id) => studentCall(`/workspaces/${id}`, { method: "DELETE" }),

  // content is only for a copy of another file
  addFile: (id, type, name, content) => studentCall(`/workspaces/${id}/files`, { method: "POST", body: { type, name, content } }),
  getFile: (id, fid) => studentCall(`/workspaces/${id}/files/${fid}`),
  // version is the one the changes were made on; the server answers 409 when there is a newer one
  saveFile: (id, fid, content, version) => studentCall(`/workspaces/${id}/files/${fid}`, { method: "PATCH", body: { content, base_version: version } }),

  renameFile: (id, fid, name) => studentCall(`/workspaces/${id}/files/${fid}`, { method: "PATCH", body: { name } }),
  removeFile: (id, fid) => studentCall(`/workspaces/${id}/files/${fid}`, { method: "DELETE" }),

  presence: (id) => studentCall(`/workspaces/${id}/presence`),
  reportPresence: (id, fid) => studentCall(`/workspaces/${id}/files/${fid}/presence`, { method: "POST" }),
  leaveFile: (id, fid) => studentCall(`/workspaces/${id}/files/${fid}/presence`, { method: "DELETE" }),

  // what others changed in a document since this student last marked it as seen
  openChanges: (id, fid) => studentCall(`/workspaces/${id}/files/${fid}/changes`, { method: "POST" }),
  seenChanges: (id, fid) => studentCall(`/workspaces/${id}/files/${fid}/changes/seen`, { method: "POST" }),

  // earlier versions of a document
  listVersions: (id, fid) => studentCall(`/workspaces/${id}/files/${fid}/versions`),
  getVersion: (id, fid, version) => studentCall(`/workspaces/${id}/files/${fid}/versions/${version}`),
  restoreVersion: (id, fid, version, baseVersion) => studentCall(`/workspaces/${id}/files/${fid}/versions/${version}/restore`, { method: "POST", body: { base_version: baseVersion } }),

  listComments: (id, fid) => studentCall(`/workspaces/${id}/files/${fid}/comments`),
  addComment: (id, fid, comment) => studentCall(`/workspaces/${id}/files/${fid}/comments`, { method: "POST", body: comment }),
  seenComments: (id, fid, lastId) => studentCall(`/workspaces/${id}/files/${fid}/comments/seen`, { method: "POST", body: { last_id: lastId } }),
  resolveComment: (id, fid, cid, resolved) => studentCall(`/workspaces/${id}/files/${fid}/comments/${cid}`, { method: "PATCH", body: { resolved } }),
  deleteComment: (id, fid, cid) => studentCall(`/workspaces/${id}/files/${fid}/comments/${cid}`, { method: "DELETE" }),

  listTasks: (id) => studentCall(`/workspaces/${id}/tasks`),
  addTask: (id, task) => studentCall(`/workspaces/${id}/tasks`, { method: "POST", body: task }),
  updateTask: (id, tid, changes) => studentCall(`/workspaces/${id}/tasks/${tid}`, { method: "PATCH", body: changes }),
  deleteTask: (id, tid) => studentCall(`/workspaces/${id}/tasks/${tid}`, { method: "DELETE" }),

  invite: (id, email, role) => studentCall(`/workspaces/${id}/invitations`, { method: "POST", body: { email, role } }),
  cancelInvitation: (id, iid) => studentCall(`/workspaces/${id}/invitations/${iid}`, { method: "DELETE" }),

  setRole: (id, mid, role) => studentCall(`/workspaces/${id}/members/${mid}`, { method: "PATCH", body: { role } }),
  removeMember: (id, mid) => studentCall(`/workspaces/${id}/members/${mid}`, { method: "DELETE" }),

  meetings: (id) => studentCall(`/workspaces/${id}/meetings`),
  meetingToken: (id) => studentCall(`/workspaces/${id}/meeting/token`, { method: "POST" }),

  aiChat: (id, message, history, fileId) =>
    studentCall(`/workspaces/${id}/ai/chat`, { method: "POST", body: { message, history, ...(fileId ? { file_id: Number(fileId) } : {}) } }),
};