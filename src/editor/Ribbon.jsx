import { useState } from "react";
import { ChevronUp } from "lucide-react";
import useIsMobile from "../hooks/useIsMobile";
import ToolMenu, { MenuSlot } from "./ToolMenu";

// Shared Office-style ribbon so every editor looks the same.
// Each tool only passes its own accent color: blue = Word, green = Excel, etc.
// On phones the same buttons become one row you swipe, at the bottom of the screen.

export const ACCENTS = {
  document: "#2b579a",
  spreadsheet: "#217346",
  presentation: "#d24726",
  diagram: "#00796b",
  code: "#5b3a9e",
};

// ---------- tabs + buttons ----------
function PhoneRibbon({ tabs, active, onChange, color, children }) {
  const [bar, setBar] = useState(null);
  const [open, setOpen] = useState(false);

  return (
    <div ref={setBar} className="relative order-last flex shrink-0 items-center border-t bg-slate-50" style={{ paddingBottom: "env(safe-area-inset-bottom, 0px)" }}>
      <MenuSlot.Provider value={bar}>
        <button type="button" aria-label="Choose tools" aria-expanded={open} className="flex h-12 shrink-0 items-center gap-1 border-r px-3 text-sm font-semibold"
          onMouseDown={(e) => { e.preventDefault(); setOpen(!open); }}>
          {tabs.find(([k]) => k === active)?.[1]}<ChevronUp className="h-4 w-4" />
        </button>
        <ToolMenu open={open} onClose={() => setOpen(false)} className="w-44">
          {tabs.map(([k, label]) => (
            <button key={k} type="button" aria-pressed={k === active} className="flex min-h-11 w-full items-center rounded-lg border-l-4 border-transparent px-3 text-left text-sm active:bg-slate-100"
              style={k === active ? { borderColor: color, fontWeight: 600 } : undefined}
              onMouseDown={(e) => { e.preventDefault(); onChange(k); setOpen(false); }}>{label}</button>
          ))}
        </ToolMenu>
        {/* the key starts every tab from its first button */}
        <div key={active} className="flex h-12 min-w-0 flex-1 items-center overflow-x-auto">{children}</div>
      </MenuSlot.Provider>
    </div>
  );
}

export function Ribbon(props) {
  const mobile = useIsMobile();
  if (mobile) return <PhoneRibbon {...props} />;

  const { tabs, active, onChange, color, children } = props;
  return (
    <>
      <div className="flex gap-1 px-3 pt-1" style={{ background: color }}>
        {tabs.map(([k, label]) => (
          <button key={k} type="button" onClick={() => onChange(k)}
            className={`rounded-t px-4 py-1.5 text-sm ${active === k ? "bg-slate-50 font-medium" : "text-white/90 hover:bg-white/10"}`}>{label}</button>
        ))}
      </div>
      <div className="flex min-h-24 flex-wrap items-stretch border-b bg-slate-50 px-2 py-1.5">{children}</div>
    </>
  );
}

export function Group({ label, children }) {
  return (
    <div className="flex flex-col items-center border-r px-2 last:border-r-0 phone:shrink-0 phone:px-1">
      <div className="flex flex-1 flex-col justify-center gap-1 phone:flex-row phone:items-center">{children}</div>
      <div className="mt-1 text-[11px] text-slate-500 phone:hidden">{label}</div>
    </div>
  );
}

export const Row = ({ children, className = "" }) => <div className={`flex items-center gap-0.5 ${className}`}>{children}</div>;
// two small buttons on top of each other; side by side on phones
export const Stack = ({ children }) => <div className="flex flex-col phone:flex-row">{children}</div>;

// 16px text stops iPhones from zooming in when the box is tapped
export const selectCls = "rounded border border-slate-300 bg-white px-1.5 py-1 text-sm phone:h-10 phone:text-base";

// small square icon button
export function RB({ onClick, active, disabled, title, children, className = "", accent }) {
  return (
    <button
      type="button"
      title={title}
      aria-label={title}
      aria-pressed={active === undefined ? undefined : !!active}
      disabled={disabled}
      onMouseDown={(e) => { e.preventDefault(); if (!disabled) onClick(); }}
      className={`flex h-7 min-w-7 items-center justify-center rounded px-1.5 text-sm hover:bg-slate-200 disabled:opacity-30 phone:h-11 phone:min-w-11 ${active && !accent ? "bg-brand-100 text-brand-700" : ""} ${className}`}
      style={active && accent ? { background: `${accent}2e`, color: accent } : undefined}
    >
      {children}
    </button>
  );
}

// large icon-over-label button (Insert tab style)
export function BigBtn({ onClick, title, disabled, icon: Icon, label, active, accent }) {
  return (
    <button type="button" title={title || label} disabled={disabled}
      aria-pressed={active === undefined ? undefined : !!active}
      className="flex flex-col items-center rounded px-3 py-1 text-xs hover:bg-slate-200 disabled:opacity-30 phone:h-11 phone:justify-center phone:whitespace-nowrap phone:px-2.5 phone:py-0 phone:text-[11px]"
      style={active && accent ? { background: `${accent}2e`, color: accent } : undefined}
      onMouseDown={(e) => { e.preventDefault(); if (!disabled) onClick(); }}>
      <Icon className="mb-0.5 h-6 w-6 phone:h-5 phone:w-5" />{label}
    </button>
  );
}

// small text button (Table layout style)
export function TextBtn({ onClick, children, disabled, className = "" }) {
  return (
    <button type="button" disabled={disabled}
      className={`rounded px-2 py-1 text-xs hover:bg-slate-200 disabled:opacity-30 phone:h-11 phone:whitespace-nowrap phone:px-3 phone:text-sm ${className}`}
      onMouseDown={(e) => { e.preventDefault(); if (!disabled) onClick(); }}>{children}</button>
  );
}

export function Check({ checked, onChange, children }) {
  return (
    <label className="flex items-center gap-2 px-1 text-sm phone:h-11 phone:whitespace-nowrap phone:px-2">
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} />{children}
    </label>
  );
}

export function ColorMenu({ title, colors, noneLabel, onPick, children, accent }) {
  const [open, setOpen] = useState(false);
  const pick = (c) => (e) => { e.preventDefault(); onPick(c); setOpen(false); };
  return (
    <span className="relative">
      <RB title={title} onClick={() => setOpen(!open)} accent={accent}>{children}</RB>
      <ToolMenu open={open} onClose={() => setOpen(false)} className="w-44 phone:w-72">
        <div className="grid grid-cols-6 gap-1">
          {colors.map((c) => (
            <button key={c} type="button" aria-label={c} className="h-5 w-5 rounded border border-slate-300 phone:h-10 phone:w-full" style={{ background: c }} onMouseDown={pick(c)} />
          ))}
        </div>
        <button type="button" className="mt-2 w-full rounded px-2 py-1 text-left text-xs hover:bg-slate-100 phone:min-h-11 phone:text-sm" onMouseDown={pick(null)}>{noneLabel}</button>
      </ToolMenu>
    </span>
  );
}

// ---------- bottom status bar ----------
// onPhones: worth the space on a small screen
export function StatusBar({ left, right, onPhones }) {
  return (
    <div className={`flex flex-wrap items-center justify-between gap-2 border-t bg-slate-100 px-3 py-1 text-xs text-slate-600 ${onPhones ? "shrink-0" : "phone:hidden"}`}>
      <span>{left}</span>
      <span className="flex flex-wrap items-center justify-end gap-x-4 gap-y-1">{right}</span>
    </div>
  );
}
