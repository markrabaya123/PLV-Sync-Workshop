import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { LiveKitRoom, VideoConference } from "@livekit/components-react";
import "@livekit/components-styles";
import { Video } from "lucide-react";
import { workspaceApi } from "../api";
import { useStore } from "../store";
import { lockLayout } from "../hooks/useIsMobile";
import MeetingLog from "../meetings/MeetingLog";

export default function Meeting() {
  const { id } = useParams();
  const { getWs } = useStore();
  const ws = getWs(id);
  const [call, setCall] = useState(null); // { url, token } while in the call
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!call) return;
    lockLayout(true);
    return () => lockLayout(false);
  }, [call]);

  const join = async () => {
    setBusy(true);
    setError("");
    try {
      setCall(await workspaceApi.meetingToken(id));
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };

  if (call) {
    return (
      // covers the whole window, above the sidebar and header
      <div className="fixed inset-0 z-[100] flex flex-col bg-[#111] text-white" style={{ paddingTop: "env(safe-area-inset-top, 0px)", paddingBottom: "env(safe-area-inset-bottom, 0px)" }}>
        <p className="truncate px-4 py-2 text-sm font-semibold">{ws?.name} meeting</p>
        {error && <p role="alert" className="bg-red-700 px-4 py-2 text-sm">{error}</p>}
        <div className="min-h-0 flex-1">
          <LiveKitRoom
            serverUrl={call.url} token={call.token} connect audio={false} video={false} data-lk-theme="default" style={{ height: "100%" }}
            onConnected={() => setError("")}
            onDisconnected={() => setCall(null)}
            onError={(e) => setError(`Call problem: ${e.message}`)}
            onMediaDeviceFailure={() => setError("Couldn't use your camera or microphone. Allow access in the browser, and close other apps using them.")}
          >
            <VideoConference />
          </LiveKitRoom>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="card flex flex-col items-center gap-3 py-12 text-center">
        <Video className="h-10 w-10 text-brand-600" />
        <h2 className="text-lg font-semibold">{ws?.name} meeting</h2>
        <p className="max-w-sm text-sm text-slate-500">
          Only members of this workspace can join. Your camera and mic start off, so turn them on when you're ready. The group can see who joined each call and for how long.
        </p>
        {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
        <button className="btn-primary gap-2" onClick={join} disabled={busy}>
          <Video className="h-4 w-4" />{busy ? "Joining…" : "Join call"}
        </button>
      </div>
      <MeetingLog wid={id} />
    </div>
  );
}
