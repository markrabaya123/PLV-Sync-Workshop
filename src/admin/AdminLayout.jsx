import { useEffect, useState } from "react";
import { NavLink, Outlet, useNavigate } from "react-router-dom";
import "@fontsource/public-sans/400.css";
import "@fontsource/public-sans/600.css";
import "@fontsource/public-sans/700.css";
import { clearAdminSession, getAdminToken, getAdminUser, request } from "../api";

function useIsDesktop() {
  const query = "(min-width: 1024px)";
  const [desktop, setDesktop] = useState(() => window.matchMedia(query).matches);
  useEffect(() => {
    const mq = window.matchMedia(query);
    const onChange = () => setDesktop(mq.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);
  return desktop;
}

const focus =
  "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white";

export default function AdminLayout() {
  const nav = useNavigate();
  const desktop = useIsDesktop();
  const user = getAdminUser();

  async function logout() {
    try {
      await request("/logout", { method: "POST", token: getAdminToken() });
    } catch { /* token may already be expired; clear locally anyway */ }
    clearAdminSession();
    nav("/admin/login", { replace: true });
  }

  if (!desktop) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#E9EDF2] px-6 font-['Public_Sans',sans-serif]">
        <div className="max-w-xs">
          <h1 className="text-lg font-semibold text-[#1F2A44]">Open this on a computer</h1>
          <p className="mt-1 text-sm text-[#5B6577]">
            The admin dashboard needs a wider screen. Use a PC or widen the window.
          </p>
        </div>
      </div>
    );
  }

  const link = ({ isActive }) =>
    `block rounded px-3 py-2 text-sm ${focus} ${
      isActive ? "bg-white/10 font-semibold text-white" : "text-[#B8C2D3] hover:text-white"
    }`;

  return (
    <div className="flex min-h-screen bg-[#E9EDF2] font-['Public_Sans',sans-serif]">
      <aside className="flex w-56 shrink-0 flex-col bg-[#1F2A44] px-3 py-5">
        <div className="mb-8 px-3">
          <p className="font-bold text-white">Sync-Workshop</p>
          <p className="text-sm text-[#B8C2D3]">Admin</p>
        </div>

        <nav className="space-y-1">
          <NavLink to="/admin" end className={link}>Review accounts</NavLink>
          <NavLink to="/admin/accounts" className={link}>Manage accounts</NavLink>
          <p className="px-3 py-2 text-sm text-[#6F7C94]" title="Comes after the workspace features">
            Usage (later)
          </p>
        </nav>

        <div className="mt-auto border-t border-white/10 px-3 pt-4">
          <p className="truncate text-sm text-white">{user?.name}</p>
          <p className="mb-3 truncate text-xs text-[#B8C2D3]">{user?.email}</p>
          <button onClick={logout} className={`text-sm text-[#B8C2D3] underline-offset-2 hover:text-white hover:underline ${focus}`}>
            Log out
          </button>
        </div>
      </aside>

      <main className="min-w-0 flex-1 px-10 py-8">
        <Outlet />
      </main>
    </div>
  );
}