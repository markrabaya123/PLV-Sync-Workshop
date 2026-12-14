import { useEffect, useState } from "react";

const read = () => {
  const view = window.visualViewport;
  return view ? { top: Math.round(view.offsetTop), height: Math.round(view.height) } : { top: 0, height: window.innerHeight };
};

// The part of a phone's screen the keyboard doesn't cover, so a toolbar at the bottom stays above it.
export default function useVisibleArea() {
  const [area, setArea] = useState(read);

  useEffect(() => {
    const view = window.visualViewport ?? window;
    const measure = () => {
      if (window.visualViewport?.scale > 1.01) return; // zoomed in with two fingers, not a keyboard
      const next = read();
      setArea((now) => (now.top === next.top && now.height === next.height ? now : next));
    };
    view.addEventListener("resize", measure);
    view.addEventListener("scroll", measure);
    return () => {
      view.removeEventListener("resize", measure);
      view.removeEventListener("scroll", measure);
    };
  }, []);

  return area;
}
