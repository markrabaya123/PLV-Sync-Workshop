import { createContext, useContext, useEffect } from "react";
import useIsMobile from "../hooks/useIsMobile";
import useVisibleArea from "./useVisibleArea";

// messages about the open file (a newer version, the task it was opened from), set by FileEditor
export const FileNotices = createContext(null);

function PhoneFrame({ title, notices, children }) {
  const area = useVisibleArea();

  // the keyboard opening can cover the box being typed in
  useEffect(() => {
    const el = document.activeElement;
    if (el?.matches("input, textarea")) el.scrollIntoView({ block: "nearest" });
  }, [area.height]);

  return (
    <div data-editor className="fixed inset-x-0 z-30 flex flex-col overflow-hidden bg-slate-50" style={area}>
      {title}
      <div className="max-h-[30%] shrink-0 overflow-y-auto [&>*]:m-2">{notices}</div>
      {children}
    </div>
  );
}

// What every editor sits in: a card on the page, or the whole screen on phones.
export default function EditorFrame({ title, children }) {
  const mobile = useIsMobile();
  const notices = useContext(FileNotices);

  if (mobile) return <PhoneFrame title={title} notices={notices}>{children}</PhoneFrame>;
  return (
    <>
      {notices}
      <div className="overflow-hidden rounded-lg border shadow-sm">{title}{children}</div>
    </>
  );
}
