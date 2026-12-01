import { Navigate } from "react-router-dom";
import { getAdminToken, getAdminUser } from "../api";

// Lets the page through only if an admin session exists in this browser.
// The server still checks the token and role on every request.
export default function AdminRoute({ children }) {
  const token = getAdminToken();
  const user = getAdminUser();
  if (!token || user?.role !== "admin") {
    return <Navigate to="/admin/login" replace />;
  }
  return children;
}