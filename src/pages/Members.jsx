import { useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useStore } from "../store";
import MemberList from "../components/MemberList";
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
          <input className="input" type="email" aria-label="Email of the student to invite" placeholder="Invite by email" value={email} onChange={(e) => setEmail(e.target.value)} />
          <select aria-label="Role" className="input sm:w-32" value={role} onChange={(e) => setR(e.target.value)}>
            {INVITE_ROLES.map((r) => <option key={r}>{r}</option>)}
          </select>
          <button className="btn-primary" disabled={busy}>{busy ? "Inviting…" : "Invite"}</button>
        </form>
      )}
      {isOwner && <SentInvitations ws={ws} />}

      <MemberList members={ws.members} myId={myId} isOwner={isOwner} roles={INVITE_ROLES} onRole={(m, next) => setRole(id, m.id, next)} onLeave={leave} onRemove={remove} />

      <p className="text-xs text-slate-400">
        {isOwner && "Invited students join only after they accept. "}Owners manage the workspace and its members. Editors can change files and tasks. Viewers can only read.
      </p>
    </div>
  );
}