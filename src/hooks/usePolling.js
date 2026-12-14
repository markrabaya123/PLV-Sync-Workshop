import { useEffect, useRef } from "react";

// Runs `check` now and then every `ms`, but not while the tab is hidden or the last check is still going.
export default function usePolling(check, ms, enabled = true) {
  const latest = useRef(check);
  useEffect(() => { latest.current = check; });

  useEffect(() => {
    if (!enabled) return;
    let busy = false;
    const tick = async () => {
      if (busy || document.hidden) return;
      busy = true;
      try { await latest.current(); } catch { /* the next check tries again */ } finally { busy = false; }
    };
    tick();
    const timer = setInterval(tick, ms);
    document.addEventListener("visibilitychange", tick); // catch up when the tab is opened again
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", tick);
    };
  }, [ms, enabled]);
}
