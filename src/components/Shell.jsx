import { useState } from "react";
import { Link, NavLink, Outlet, Navigate, useNavigate } from "react-router-dom";
import { FolderOpen, LayoutDashboard, PanelLeftClose, PanelLeftOpen } from "lucide-react";
import { useStore } from "../store";
import ThemeToggle from "./ThemeToggle";
import QuickTools from "./QuickTools";
import Notifications from "./Notifications";
import SearchBox from "../search/SearchBox";

const COLORS = ["#4f46e5", "#0891b2", "#059669", "#d97706", "#db2777", "#7c3aed", "#dc2626", "#0d9488"];
const colorFor = (name = "") => COLORS[[...name].reduce((n, c) => n + c.charCodeAt(0), 0) % COLORS.length];

function Item({ to, end, collapsed, label, children }) {
  return (
    <NavLink
      to={to}
      end={end}
      title={collapsed ? label : undefined}
      className={({ isActive }) =>
        `flex items-center gap-3 rounded-lg py-2 text-sm font-medium transition ${collapsed ? "justify-center px-0" : "px-3"} ${
          isActive ? "bg-brand-100 text-brand-700" : "text-slate-600 hover:bg-slate-100"
        }`
      }
    >
      {children}
      {!collapsed && <span className="truncate">{label}</span>}
    </NavLink>
  );
}

export default function Shell() {
  const { user, logout, workspaces } = useStore();
  const nav = useNavigate();
  const [collapsed, setCollapsed] = useState(() => {
    try { return localStorage.getItem("sw_sidebar") === "collapsed"; } catch { return false; }
  });
  if (!user) return <Navigate to="/login" replace />;

  const toggle = () => {
    const next = !collapsed;
    setCollapsed(next);
    try { localStorage.setItem("sw_sidebar", next ? "collapsed" : "open"); } catch { /* ignore */ }
  };

  return (
    <div className="flex min-h-screen">
      <aside
        className={`sticky top-0 flex h-screen shrink-0 flex-col border-r border-slate-200 bg-white transition-[width] duration-200 ${collapsed ? "w-[68px]" : "w-64"}`}
      >
        <div className={`flex items-center gap-3 px-3 py-4 ${collapsed ? "justify-center" : ""}`}>
          <img src={`${import.meta.env.BASE_URL}plv-logo.png`} alt="PLV logo" className="h-9 w-9 shrink-0" />
          {!collapsed && (
            <div className="min-w-0 leading-tight">
              <div className="truncate text-sm font-bold text-brand-700">Sync-Workshop</div>
              <div className="truncate text-xs text-slate-500">PLV Student Workspace</div>
            </div>
          )}
        </div>

        <nav className="space-y-1 px-2">
          <Item to="/" end collapsed={collapsed} label="Dashboard"><LayoutDashboard className="h-[18px] w-[18px] shrink-0" /></Item>
          <Item to="/workspaces" collapsed={collapsed} label="Workspaces"><FolderOpen className="h-[18px] w-[18px] shrink-0" /></Item>
        </nav>

        {collapsed ? (
          <div className="mx-4 my-3 border-t border-slate-200" />
        ) : (
          <div className="mb-1 mt-5 px-5 text-[11px] font-semibold uppercase tracking-wide text-slate-400">My Workspaces</div>
        )}

        <nav className="flex-1 space-y-1 overflow-y-auto px-2 pb-3">
          {workspaces.filter((w) => !w.archived).map((w) => (
            <Item key={w.id} to={`/w/${w.id}`} collapsed={collapsed} label={w.name}>
              <span
                className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-xs font-bold text-white"
                style={{ background: colorFor(w.name) }}
              >
                {w.name?.[0]?.toUpperCase()}
              </span>
            </Item>
          ))}
        </nav>
      </aside>

      <div className="min-w-0 flex-1">
        <header className="sticky top-0 z-10 flex items-center justify-between gap-3 border-b border-slate-200 bg-white px-4 py-3">
          <div className="flex min-w-0 flex-1 items-center gap-3">
            <button
              className="btn-ghost shrink-0"
              onClick={toggle}
              title={collapsed ? "Show sidebar" : "Hide sidebar"}
              aria-label={collapsed ? "Show sidebar" : "Hide sidebar"}
            >
              {collapsed ? <PanelLeftOpen className="h-4 w-4" /> : <PanelLeftClose className="h-4 w-4" />}
            </button>
            <SearchBox className="w-full max-w-xs" />
          </div>
          <div className="flex items-center gap-3 text-sm">
            <QuickTools />
            <ThemeToggle />
            <Notifications />
            <Link to="/profile" title="Your profile" className="font-medium hover:text-brand-600">{user.name}</Link>
            <button className="btn-ghost" onClick={() => { logout(); nav("/login"); }}>Log Out</button>
          </div>
        </header>
        <main className="p-6"><Outlet /></main>
      </div>
    </div>
  );
}
