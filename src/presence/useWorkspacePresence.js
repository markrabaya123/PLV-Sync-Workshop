import { useState } from "react";
import { workspaceApi } from "../api";
import usePolling from "../hooks/usePolling";
import { REPORT_EVERY } from "./useFilePresence";

// Who is in each file of a workspace: returns a function that gives the people in one file.
export default function useWorkspacePresence(wid) {
  const [people, setPeople] = useState([]);
  usePolling(() => workspaceApi.presence(wid).then(setPeople), REPORT_EVERY);
  return (fid) => people.filter((p) => String(p.file_id) === fid);
}
