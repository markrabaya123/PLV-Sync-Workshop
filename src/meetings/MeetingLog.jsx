import { useCallback, useEffect, useState } from "react";
import { RefreshCw } from "lucide-react";
import { workspaceApi } from "../api";
import { duration } from "./duration";

const day = (iso) => new Date(iso).toLocaleDateString("en-PH", { weekday: "short", month: "short", day: "numeric", year: "numeric" });
const time = (iso) => new Date(iso).toLocaleTimeString("en-PH", { hour: "numeric", minute: "2-digit" });

function Call({ call }) {
  const people = call.attendees.length;
  return (
    <li>
      <details className="py-2">
        <summary className="cursor-pointer text-sm">
          <span className="font-medium">{day(call.started_at)}</span>
          <span className="text-slate-500"> · {time(call.started_at)} to {call.ended_at ? time(call.ended_at) : "now"} · {duration(call.seconds)} · {people} {people === 1 ? "person" : "people"}</span>
          {!call.ended_at && <span className="ml-2 rounded-full bg-green-100 px-2 py-0.5 text-xs font-medium text-green-800">In progress</span>}
        </summary>
        <ul className="mt-2 space-y-1 pl-4 text-sm">
          {call.attendees.map((a) => (
            <li key={a.user_id} className="flex flex-wrap justify-between gap-x-3">
              <span className="font-medium">{a.name}</span>
              <span className="text-slate-500">{time(a.joined_at)} to {a.left_at ? time(a.left_at) : "now"} · {duration(a.seconds)}</span>
            </li>
          ))}
        </ul>
      </details>
    </li>
  );
}

// The workspace's past calls: when, how long, and who attended.
export default function MeetingLog({ wid }) {
  const [calls, setCalls] = useState(null);
  const [error, setError] = useState("");

  const load = useCallback(
    () => workspaceApi.meetings(wid).then((list) => { setCalls(list); setError(""); }).catch((e) => setError(e.message)),
    [wid]
  );
  useEffect(() => { load(); }, [load]);

  return (
    <section className="card">
      <div className="mb-1 flex items-center justify-between">
        <h2 className="font-semibold">Call history</h2>
        <button type="button" className="btn-ghost" onClick={load} title="Refresh" aria-label="Refresh call history"><RefreshCw className="h-4 w-4" /></button>
      </div>
      {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
      {calls?.length === 0 && <p className="text-sm text-slate-500">No calls yet. They show up here with how long they lasted and who attended.</p>}
      {calls?.length > 0 && <ul className="divide-y">{calls.map((c) => <Call key={c.id} call={c} />)}</ul>}
    </section>
  );
}
