import { useState } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import PeopleHere from "../presence/PeopleHere";

// Shared Office-style chrome (title bar, tabs, ribbon) so every editor looks the same.
// Each tool only passes its own accent color: blue = Word, green = Excel, etc.

export const ACCENTS = {
  document: "#2b579a",
  spreadsheet: "#217346",
  presentation: "#d24726",
  diagram: "#00796b",
  code: "#5b3a9e",
};

// ---------- title bar ----------
export function TitleBar({ color, backTo, backLabel, icon: Icon, name, status, children }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-white" style={{ background: color }}>
      <div className="flex min-w-0 items-center gap-2 text-sm">
        <Link to={backTo} className="inline-flex items-center gap-1 text-white/90 hover:text-white"><ArrowLeft className="h-4 w-4" />{backLabel}</Link>
        <span className="text-white/40">/</span>
        {Icon && <Icon className="h-4 w-4 shrink-0" />}
        <span className="truncate font-semibold">{name}</span>
        <span className="shrink-0 text-xs text-white/70">{status}</span>
      </div>
      <div className="flex flex-wrap items-center gap-2 text-sm"><PeopleHere />{children}</div>
    </div>
  );
}

// white-outlined button used on the title bar (Export, Import, AI Assistant...)
export const titleBtn = "inline-flex items-center rounded border border-white/40 px-3 py-1 hover:bg-white/15";

// ---------- tabs + ribbon ----------
export function RibbonTabs({ tabs, active, onChange, color }) {
  return (
    <div className="flex gap-1 px-3 pt-1" style={{ background: color }}>
      {tabs.map(([k, label]) => (
        <button key={k} type="button" onClick={() => onChange(k)}
          className={`rounded-t px-4 py-1.5 text-sm ${active === k ? "bg-slate-50 font-medium" : "text-white/90 hover:bg-white/10"}`}>{label}</button>
      ))}
    </div>
  );
}

export function RibbonBar({ children }) {
  return <div className="flex min-h-24 flex-wrap items-stretch border-b bg-slate-50 px-2 py-1.5">{children}</div>;
}

export function Group({ label, children }) {
  return (
    <div className="flex flex-col items-center border-r px-2 last:border-r-0">
      <div className="flex flex-1 flex-col justify-center gap-1">{children}</div>
      <div className="mt-1 text-[11px] text-slate-500">{label}</div>
    </div>
  );
}

export const Row = ({ children }) => <div className="flex items-center gap-0.5">{children}</div>;

export const selectCls = "rounded border border-slate-300 bg-white px-1.5 py-1 text-sm";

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
      className={`flex h-7 min-w-7 items-center justify-center rounded px-1.5 text-sm hover:bg-slate-200 disabled:opacity-30 ${active && !accent ? "bg-brand-100 text-brand-700" : ""} ${className}`}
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
      className="flex flex-col items-center rounded px-3 py-1 text-xs hover:bg-slate-200 disabled:opacity-30"
      style={active && accent ? { background: `${accent}2e`, color: accent } : undefined}
      onMouseDown={(e) => { e.preventDefault(); if (!disabled) onClick(); }}>
      <Icon className="mb-0.5 h-6 w-6" />{label}
    </button>
  );
}

// small text button (Table layout style)
export function TextBtn({ onClick, children, disabled, className = "" }) {
  return (
    <button type="button" disabled={disabled}
      className={`rounded px-2 py-1 text-xs hover:bg-slate-200 disabled:opacity-30 ${className}`}
      onMouseDown={(e) => { e.preventDefault(); if (!disabled) onClick(); }}>{children}</button>
  );
}

export function ColorMenu({ title, colors, noneLabel, onPick, children, accent }) {
  const [open, setOpen] = useState(false);
  return (
    <span className="relative">
      <RB title={title} onClick={() => setOpen(!open)} accent={accent}>{children}</RB>
      {open && (
        <>
          <div className="fixed inset-0 z-20" onMouseDown={() => setOpen(false)} />
          <div className="absolute left-0 top-full z-30 mt-1 w-44 rounded-lg border bg-white p-2 shadow-lg">
            <div className="grid grid-cols-6 gap-1">
              {colors.map((c) => (
                <button key={c} type="button" aria-label={c} className="h-5 w-5 rounded border border-slate-300" style={{ background: c }}
                  onMouseDown={(e) => { e.preventDefault(); onPick(c); setOpen(false); }} />
              ))}
            </div>
            <button type="button" className="mt-2 w-full rounded px-2 py-1 text-left text-xs hover:bg-slate-100"
              onMouseDown={(e) => { e.preventDefault(); onPick(null); setOpen(false); }}>{noneLabel}</button>
          </div>
        </>
      )}
    </span>
  );
}

// bottom status bar
export function StatusBar({ left, right }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 border-t bg-slate-100 px-3 py-1 text-xs text-slate-600">
      <span>{left}</span>
      <span className="flex flex-wrap items-center justify-end gap-x-4 gap-y-1">{right}</span>
    </div>
  );
}
