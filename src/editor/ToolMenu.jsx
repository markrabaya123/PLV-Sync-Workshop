import { createContext, useContext } from "react";
import { createPortal } from "react-dom";

// on phones: the toolbar element, because a menu inside the row you swipe would be cut off
export const MenuSlot = createContext(null);

// A small menu opened from the ribbon. Below its button, or above the toolbar on phones.
export default function ToolMenu({ open, onClose, className = "", children }) {
  const slot = useContext(MenuSlot);
  if (!open) return null;

  const menu = (
    <>
      {/* preventDefault keeps the cursor (and a phone's keyboard) where it was */}
      <div className="fixed inset-0 z-20" onMouseDown={(e) => { e.preventDefault(); onClose(); }} />
      <div className={`absolute z-30 rounded-lg border bg-white p-2 shadow-lg ${slot ? "bottom-full left-2 mb-1 max-h-72 max-w-[calc(100vw-1rem)] overflow-y-auto" : "left-0 top-full mt-1"} ${className}`}>{children}</div>
    </>
  );
  return slot ? createPortal(menu, slot) : menu;
}
