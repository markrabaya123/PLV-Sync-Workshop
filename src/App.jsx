import { lazy, Suspense, useLayoutEffect } from "react";
import { Routes, Route, Navigate, useLocation } from "react-router-dom";
import Shell from "./components/Shell";
import WorkspaceLayout from "./components/WorkspaceLayout";
import Auth from "./pages/Auth";
import Dashboard from "./pages/Dashboard";
import Profile from "./pages/Profile";
import Workspaces from "./pages/Workspaces";
import WorkspaceOverview from "./pages/WorkspaceOverview";
import FileEditor from "./pages/FileEditor";
import Files from "./pages/Files";
import Landing from "./pages/Landing";
import Kanban from "./pages/Kanban";
import AIAssistant from "./pages/AIAssistant";
import Members from "./pages/Members";
import MobileShell from "./components/MobileShell";
import useIsMobile from "./hooks/useIsMobile";
import { QuickToolsProvider } from "./components/QuickTools";
import AdminRoute from "./admin/AdminRoute";
import AdminLogin from "./admin/AdminLogin";
import AdminLayout from "./admin/AdminLayout";
import Verification from "./admin/Verification";
import Accounts from "./admin/Accounts";
import StudentGate from "./components/StudentGate";

const Meeting = lazy(() => import("./pages/Meeting"));

export default function App() {
  const mobile = useIsMobile();
  const Layout = mobile ? MobileShell : Shell;
  const { pathname } = useLocation();
  const isAdmin = /^\/admin(\/|$)/i.test(pathname);
  // The admin pages are designed for light mode only; the saved student theme is left untouched.
  useLayoutEffect(() => {
    document.documentElement.classList.toggle("dark", !isAdmin && localStorage.getItem("sw_theme") === "dark");
  }, [isAdmin]);
  return (
    <Routes>
      <Route path="/welcome" element={<Landing />} />
      <Route path="/login" element={<Auth key="login" mode="login" />} />
      <Route path="/register" element={<Auth key="register" mode="register" />} />
      <Route path="/admin/login" element={<AdminLogin />} />
      <Route path="/admin" element={<AdminRoute><AdminLayout /></AdminRoute>}>
        <Route index element={<Verification />} />
        <Route path="accounts" element={<Accounts />} />
      </Route>
      <Route element={<StudentGate><QuickToolsProvider><Layout /></QuickToolsProvider></StudentGate>}>
        <Route path="/" element={<Dashboard />} />
        <Route path="/workspaces" element={<Workspaces />} />
        <Route path="/profile" element={<Profile />} />
        <Route path="/w/:id" element={<WorkspaceLayout />}>
          <Route index element={<WorkspaceOverview />} />
          <Route path="files" element={<Files />} />
          <Route path="board" element={<Kanban />} />
          <Route path="ai" element={<AIAssistant />} />
          <Route path="members" element={<Members />} />
          <Route path="meeting" element={<Suspense fallback={<p className="text-sm text-slate-500">Loading…</p>}><Meeting /></Suspense>} />
        </Route>
        <Route path="/w/:id/doc/:fid" element={<FileEditor />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}