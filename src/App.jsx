import { lazy, Suspense } from "react";
import { Routes, Route, Navigate } from "react-router-dom";
import Shell from "./components/Shell";
import WorkspaceLayout from "./components/WorkspaceLayout";
import Auth from "./pages/Auth";
import Dashboard from "./pages/Dashboard";
import Workspaces from "./pages/Workspaces";
import WorkspaceOverview from "./pages/WorkspaceOverview";
import FileEditor from "./pages/FileEditor";
import Kanban from "./pages/Kanban";
import AIAssistant from "./pages/AIAssistant";
import Members from "./pages/Members";
import MobileShell from "./components/MobileShell";
import useIsMobile from "./hooks/useIsMobile";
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
  return (
    <Routes>
      <Route path="/login" element={<Auth key="login" mode="login" />} />
      <Route path="/register" element={<Auth key="register" mode="register" />} />
      <Route path="/admin/login" element={<AdminLogin />} />
      <Route path="/admin" element={<AdminRoute><AdminLayout /></AdminRoute>}>
        <Route index element={<Verification />} />
        <Route path="accounts" element={<Accounts />} />
      </Route>
      <Route element={<StudentGate><Layout /></StudentGate>}>
        <Route path="/" element={<Dashboard />} />
        <Route path="/workspaces" element={<Workspaces />} />
        <Route path="/w/:id" element={<WorkspaceLayout />}>
          <Route index element={<WorkspaceOverview />} />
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