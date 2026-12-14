import { useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useStore } from "../store";
import SentInvitations from "../invitations/SentInvitations";

const INVITE_ROLES = ["Editor", "Viewer"];

export default function Members() {
  const { id } = useParams();
  const nav = useNavigate();
  const { getWs, invite, setRole, removeMember, leaveWorkspace, myId } = useStore();
  const ws = getWs(id);
  const [email, setEmail] = useState("");
  const [role, setR] = useState("Editor");
  const [busy, setBusy] = useState(false);

  if (!ws) {
    return <p className="text-sm text-slate-500">This workspace isn't available. It may have been deleted, or you're no longer a member.</p>;
  }

  const isOwner = ws.myRole === "Owner";

  const sendInvite = async (e) => {
    e.preventDefault();
    if (!email.includes("@")) return;
    setBusy(true);
    const ok = await invite(id, email.trim(), role);
    setBusy(false);
    if (ok) setEmail("");
  };

  const leave = async (m) => {
    if (!window.confirm(`Leave "${ws.name}"? You'll lose access until you accept a new invitation from the owner.`)) return;
    if (await leaveWorkspace(id, m.id)) nav("/workspaces", { replace: true });
  };

  const remove = (m) => {
    if (window.confirm(`Remove ${m.name} from "${ws.name}"?`)) removeMember(id, m.id);
  };

  return (
    <div className="max-w-3xl space-y-4">
      {isOwner && (
        <form onSubmit={sendInvite} className="card flex flex-col gap-2 sm:flex-row">
          <input className="input" type="email" placeholder="Invite by email" value={email} onChange={(e) => setEmail(e.target.value)} />
          <select className="input sm:w-32" value={role} onChange={(e) => setR(e.target.value)}>
            {INVITE_ROLES.map((r) => <option key={r}>{r}</option>)}
          </select>
          <button className="btn-primary" disabled={busy}>{busy ? "Inviting…" : "Invite"}</button>
        </form>
      )}
      {isOwner && <SentInvitations ws={ws} />}

      <div className="card">
        <table className="w-full text-sm">
          <thead className="text-left text-slate-400"><tr><th className="pb-2">Name</th><th>Email</th><th>Role</th><th></th></tr></thead>
          <tbody>
            {ws.members.map((m) => {
              const isMe = m.user_id === myId;
              return (
                <tr key={m.id} className="border-t">
                  <td className="py-2 font-medium">
                    {m.name}
                    {isMe && <span className="ml-2 text-xs font-normal text-slate-400">(you)</span>}
                  </td>
                  <td className="text-slate-500">{m.email}</td>
                  <td>
                    {isOwner && m.role !== "Owner" ? (
                      <select className="rounded border px-1" value={m.role} onChange={(e) => setRole(id, m.id, e.target.value)}>
                        {INVITE_ROLES.map((r) => <option key={r}>{r}</option>)}
                      </select>
                    ) : (
                      <span>{m.role}</span>
                    )}
                  </td>
                  <td className="text-right">
                    {isMe && m.role !== "Owner" && (
                      <button className="text-slate-600 hover:text-slate-900" onClick={() => leave(m)}>Leave</button>
                    )}
                    {!isMe && isOwner && m.role !== "Owner" && (
                      <button className="text-red-500" onClick={() => remove(m)}>Remove</button>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <p className="text-xs text-slate-400">
        {isOwner && "Invited students join only after they accept. "}Owners manage the workspace and its members. Editors can change files and tasks. Viewers can only read.
      </p>
    </div>
  );
}