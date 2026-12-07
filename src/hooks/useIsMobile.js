import { useEffect, useState } from "react";

const QUERY = "(max-width: 767px)";

// Switching between the desktop and phone layouts restarts the page inside it,
// which would drop a video call. A call locks the layout until it ends.
let locked = false;
const listeners = new Set();

export function lockLayout(value) {
  locked = value;
  if (!value) listeners.forEach((sync) => sync());
}

export default function useIsMobile() {
  const [mobile, setMobile] = useState(() => window.matchMedia(QUERY).matches);

  useEffect(() => {
    const mq = window.matchMedia(QUERY);
    const sync = () => !locked && setMobile(mq.matches);
    listeners.add(sync);
    mq.addEventListener("change", sync);
    return () => {
      listeners.delete(sync);
      mq.removeEventListener("change", sync);
    };
  }, []);

  return mobile;
}
