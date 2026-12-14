import { createContext, useEffect, useState } from "react";
import { workspaceApi } from "../api";
import { useStore } from "../store";
import usePolling from "../hooks/usePolling";

export const REPORT_EVERY = 10000; // the server forgets people after 30 seconds (FilePresence.php)

// who has the open file open, for the title bar of every editor
export const FilePeople = createContext([]);

// Tells the server this file is open, and gets who else is in it.
// newerBy is the name of the person who saved a version that isn't loaded here, or null.
export default function useFilePresence(wid, fid, enabled) {
  const { isBehind } = useStore();
  const [people, setPeople] = useState([]);
  const [newerBy, setNewerBy] = useState(null);

  usePolling(async () => {
    const now = await workspaceApi.reportPresence(wid, fid);
    setPeople(now.people);
    setNewerBy(isBehind(fid, now.version) ? now.saved_by ?? "Someone" : null);
  }, REPORT_EVERY, enabled);

  useEffect(() => () => { workspaceApi.leaveFile(wid, fid).catch(() => {}); }, [wid, fid]);

  return { people, newerBy };
}
