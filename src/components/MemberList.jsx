import useIsMobile from "../hooks/useIsMobile";

// Everyone in a workspace: a table, or cards on phones.
// onRole, onLeave and onRemove are called with the member.
export default function MemberList({ members, myId, isOwner, roles, onRole, onLeave, onRemove }) {
  const mobile = useIsMobile();

  const name = (m) => <>{m.name}{m.user_id === myId && <span className="ml-2 text-xs font-normal text-slate-400">(you)</span>}</>;
  const role = (m) => (
    isOwner && m.role !== "Owner" ? (
      <select aria-label={`Role of ${m.name}`} className="rounded border px-1 phone:h-11 phone:rounded-lg phone:border-slate-300 phone:bg-white phone:px-3" value={m.role} onChange={(e) => onRole(m, e.target.value)}>
        {roles.map((r) => <option key={r}>{r}</option>)}
      </select>
    ) : (
      <span>{m.role}</span>
    )
  );
  const action = (m) => {
    if (m.role === "Owner") return null;
    if (m.user_id === myId) return <button type="button" className="text-slate-600 hover:text-slate-900 phone:min-h-11 phone:px-3" onClick={() => onLeave(m)}>Leave</button>;
    return isOwner && <button type="button" className="text-red-500 phone:min-h-11 phone:px-3" onClick={() => onRemove(m)}>Remove</button>;
  };

  if (mobile) {
    return (
      <ul className="space-y-2 text-sm">
        {members.map((m) => {
          const button = action(m);
          return (
            <li key={m.id} className="card p-3">
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="break-words text-base font-medium">{name(m)}</p>
                  <p className="truncate text-slate-500">{m.email}</p>
                </div>
                {role(m)}
              </div>
              {button && <div className="mt-2 flex justify-end border-t pt-1">{button}</div>}
            </li>
          );
        })}
      </ul>
    );
  }

  return (
    <div className="card">
      <table className="w-full text-sm">
        <thead className="text-left text-slate-400"><tr><th className="pb-2">Name</th><th>Email</th><th>Role</th><th></th></tr></thead>
        <tbody>
          {members.map((m) => (
            <tr key={m.id} className="border-t">
              <td className="py-2 font-medium">{name(m)}</td>
              <td className="text-slate-500">{m.email}</td>
              <td>{role(m)}</td>
              <td className="text-right">{action(m)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
