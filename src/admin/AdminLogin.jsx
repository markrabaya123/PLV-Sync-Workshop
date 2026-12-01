import { useState } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import { Eye, EyeOff } from "lucide-react";
import "@fontsource/public-sans/400.css";
import "@fontsource/public-sans/600.css";
import { adminApi, getAdminToken, saveAdminSession } from "../api";

const focus =
  "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1F2A44]";
const field =
  "w-full rounded border border-[#C9D1DC] bg-white px-3 py-2 text-[#1F2A44] focus:border-[#1F2A44] focus:outline-none";

export default function AdminLogin() {
  const nav = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  if (getAdminToken()) return <Navigate to="/admin" replace />;

  async function onSubmit(e) {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      const { token, user } = await adminApi.login(email.trim(), password);
      if (user.role !== "admin") throw new Error("This account is not an administrator.");
      saveAdminSession(token, user);
      nav("/admin", { replace: true });
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#E9EDF2] px-4 font-['Public_Sans',sans-serif]">
      <form onSubmit={onSubmit} className="w-full max-w-sm rounded-md border border-[#C9D1DC] bg-white p-8">
        <h1 className="text-xl font-semibold text-[#1F2A44]">Admin sign in</h1>
        <p className="mb-6 mt-1 text-sm text-[#5B6577]">Sync-Workshop admin dashboard</p>

        <label htmlFor="admin-email" className="mb-1 block text-sm font-semibold text-[#1F2A44]">Email</label>
        <input
          id="admin-email"
          type="email"
          required
          autoComplete="username"
          className={`mb-4 ${field}`}
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />

        <label htmlFor="admin-password" className="mb-1 block text-sm font-semibold text-[#1F2A44]">Password</label>
        <div className="relative mb-5">
          <input
            id="admin-password"
            type={show ? "text" : "password"}
            required
            autoComplete="current-password"
            className={`${field} pr-10`}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
          <button
            type="button"
            onClick={() => setShow(!show)}
            className={`absolute inset-y-0 right-0 px-3 text-[#5B6577] ${focus}`}
            aria-label={show ? "Hide password" : "Show password"}
          >
            {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
          </button>
        </div>

        {error && (
          <p role="alert" className="mb-4 border-l-2 border-[#B3261E] pl-3 text-sm text-[#B3261E]">{error}</p>
        )}

        <button
          type="submit"
          disabled={busy}
          className={`w-full rounded bg-[#1F2A44] py-2 font-semibold text-white hover:bg-[#2B3A5C] disabled:opacity-60 ${focus}`}
        >
          {busy ? "Signing in…" : "Sign in"}
        </button>
      </form>
    </div>
  );
}