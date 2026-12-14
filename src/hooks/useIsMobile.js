import { useEffect, useState } from "react";
import { PHONE } from "../phone";

// Switching between the desktop and phone layouts restarts the page inside it,
// which would drop a video call. A call locks the layout until it ends.
let locked = false;
const listeners = new Set();

export function lockLayout(value) {
  locked = value;
  if (!value) listeners.forEach((sync) => sync());
}

export default function useIsMobile() {
  const [mobile, setMobile] = useState(() => window.matchMedia(PHONE).matches);

  useEffect(() => {
    const mq = window.matchMedia(PHONE);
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
