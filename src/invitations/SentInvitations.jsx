import { useStore } from "../store";

// For the workspace owner: students who haven't answered yet.
export default function SentInvitations({ ws }) {
  const { cancelInvitation } = useStore();
  if (ws.invitations.length === 0) return null;
  return (
    <div className="card">
      <h2 className="mb-2 text-sm font-semibold">Waiting for an answer</h2>
      <ul className="divide-y text-sm">
        {ws.invitations.map((i) => (
          <li key={i.id} className="flex flex-wrap items-center gap-x-3 py-2">
            <span className="font-medium phone:order-first phone:basis-full">{i.name}</span>
            <span className="min-w-0 flex-1 truncate text-slate-500 phone:order-first phone:basis-full">{i.email}</span>
            <span className="phone:flex-1">{i.role}</span>
            <button type="button" className="text-red-500 phone:min-h-11 phone:px-3" aria-label={`Cancel the invitation to ${i.name}`} onClick={() => cancelInvitation(ws.id, i.id)}>Cancel</button>
          </li>
        ))}
      </ul>
    </div>
  );
}
