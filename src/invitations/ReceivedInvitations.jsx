import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useStore } from "../store";

const ROLE_MEANING = { Editor: "you can change files and tasks", Viewer: "you can only read" };

function Invitation({ invitation: i, onAccepted }) {
  const { acceptInvitation, declineInvitation } = useStore();
  const nav = useNavigate();
  const [busy, setBusy] = useState(false);

  const accept = async () => {
    setBusy(true);
    const wid = await acceptInvitation(i.id);
    if (!wid) return setBusy(false);
    onAccepted?.();
    nav(`/w/${wid}`);
  };
  const decline = async () => {
    if (!window.confirm(`Decline the invitation to "${i.workspace}"?`)) return;
    setBusy(true);
    if (!(await declineInvitation(i.id))) setBusy(false);
  };

  return (
    <li className="flex flex-wrap items-center gap-3 p-3 text-sm">
      <div className="min-w-0 flex-1 basis-52">
        <p className="break-words"><b>{i.invited_by}</b> invited you to <b>{i.workspace}</b></p>
        {i.description && <p className="line-clamp-2 break-words text-slate-600">{i.description}</p>}
        <p className="text-xs text-slate-500">{i.role}: {ROLE_MEANING[i.role]} · {i.member_count} {i.member_count === 1 ? "member" : "members"}</p>
      </div>
      <div className="flex gap-2">
        <button type="button" className="btn-ghost" disabled={busy} onClick={decline}>Decline</button>
        <button type="button" className="btn-primary" disabled={busy} onClick={accept}>Accept</button>
      </div>
    </li>
  );
}

// Invitations waiting for the student's answer. Shows nothing when there are none.
export default function ReceivedInvitations({ className = "", onAccepted }) {
  const { invitations } = useStore();
  if (invitations.length === 0) return null;
  return (
    <ul aria-label="Workspace invitations" className={`divide-y divide-slate-200 ${className}`}>
      {invitations.map((i) => <Invitation key={i.id} invitation={i} onAccepted={onAccepted} />)}
    </ul>
  );
}
