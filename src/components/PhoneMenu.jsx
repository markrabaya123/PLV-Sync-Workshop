import { useState } from "react";
import { BookOpen, Calculator, EllipsisVertical } from "lucide-react";
import ActionButton from "./ActionButton";
import { useQuickTools } from "./QuickTools";

const itemCls = "flex min-h-11 w-full cursor-pointer items-center gap-3 rounded-lg px-3 text-left text-sm active:bg-slate-100 disabled:opacity-40";

// The "more" menu at the top right on phones. It always ends with the dictionary and calculator.
export default function PhoneMenu({ actions, buttonClass }) {
  const [open, setOpen] = useState(false);
  const tools = useQuickTools();
  const close = () => setOpen(false);
  const items = [
    ...actions,
    { label: "Dictionary", icon: BookOpen, onClick: () => tools.toggle("dict") },
    { label: "Calculator", icon: Calculator, onClick: () => tools.toggle("calc") },
  ];

  return (
    <div className="relative" onKeyDown={(e) => e.key === "Escape" && close()}>
      <button type="button" className={buttonClass} aria-label="More" aria-expanded={open} onClick={() => setOpen(!open)}><EllipsisVertical className="h-5 w-5" /></button>
      {open && (
        <>
          <div className="fixed inset-0 z-40" onClick={close} />
          <div className="absolute right-0 top-full z-50 w-60 rounded-xl border border-slate-200 bg-white p-1 text-slate-800 shadow-xl">
            {items.map((a) => <ActionButton key={a.label} action={a} className={itemCls} iconClass="h-5 w-5 text-slate-500" onUsed={close} />)}
          </div>
        </>
      )}
    </div>
  );
}
