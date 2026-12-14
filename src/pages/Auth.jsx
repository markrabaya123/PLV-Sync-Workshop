import { useState } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import Brand from "../components/Brand";
import ThemeToggle from "../components/ThemeToggle";
import { useStore } from "../store";
import { studentApi, checkProofFile } from "../api";

function Field({ label, htmlFor, hint, children }) {
  return (
    <div>
      <label htmlFor={htmlFor} className="mb-1 block text-sm font-medium text-slate-700">{label}</label>
      {children}
      {hint && <p className="mt-1 text-xs text-slate-500">{hint}</p>}
    </div>
  );
}

const EMPTY = {
  first_name: "",
  middle_name: "",
  last_name: "",
  student_id: "",
  email: "",
  password: "",
  password_confirmation: "",
};

export default function Auth({ mode }) {
  const isReg = mode === "register";
  const { user, login } = useStore();
  const nav = useNavigate();
  const [f, setF] = useState(EMPTY);
  const [proof, setProof] = useState(null);
  const [agree, setAgree] = useState(false);
  const [show, setShow] = useState(false);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  if (user) return <Navigate to="/" replace />;

  const set = (key) => (e) => setF({ ...f, [key]: e.target.value });

  async function submit(e) {
    e.preventDefault();
    setErr("");

    if (isReg) {
      if (!f.first_name.trim() || !f.last_name.trim()) return setErr("Enter your first and last name.");
      if (!f.student_id.trim() || !f.email.trim()) return setErr("Enter your student ID and email.");
      if (f.password.length < 8) return setErr("Use a password with at least 8 characters.");
      if (f.password !== f.password_confirmation) return setErr("The passwords don't match.");
      const proofProblem = checkProofFile(proof);
      if (proofProblem) return setErr(proofProblem);
      if (!agree) return setErr("Agree to the use of your information to continue.");
    } else if (!f.email.trim() || !f.password) {
      return setErr("Enter your email or student ID and your password.");
    }

    setBusy(true);
    try {
      const res = isReg
        ? await studentApi.register({
            first_name: f.first_name.trim(),
            middle_name: f.middle_name.trim(),
            last_name: f.last_name.trim(),
            student_id: f.student_id.trim(),
            email: f.email.trim(),
            password: f.password,
            password_confirmation: f.password_confirmation,
            proof,
          })
        : await studentApi.login(f.email.trim(), f.password);
      login(res.token, res.user);
      nav("/", { replace: true });
    } catch (e2) {
      setErr(e2.message);
    } finally {
      setBusy(false);
    }
  }

  const passwordType = show ? "text" : "password";

  return (
    <div className="min-h-screen bg-slate-50 px-4 py-10">
      <div className={`mx-auto w-full ${isReg ? "max-w-xl" : "max-w-md"}`}>
        <div className="mb-10 flex items-center justify-between">
          <Link to="/welcome" title="About Sync-Workshop"><Brand /></Link>
          <ThemeToggle />
        </div>

        <h1 className="text-2xl font-semibold text-slate-900">{isReg ? "Create your account" : "Log in"}</h1>
        <p className="mt-1 text-sm text-slate-500">
          {isReg
            ? "For PLV students. An administrator checks your proof of enrollment before your account opens."
            : "Use your PLV email or student ID."}
        </p>

        <form onSubmit={submit} noValidate className="mt-6 space-y-4">
          {isReg && (
            <div className="grid gap-4 sm:grid-cols-3">
              <Field label="First name" htmlFor="first">
                <input id="first" className="input" autoComplete="given-name" value={f.first_name} onChange={set("first_name")} />
              </Field>
              <Field label="Middle name (optional)" htmlFor="middle">
                <input id="middle" className="input" autoComplete="additional-name" value={f.middle_name} onChange={set("middle_name")} />
              </Field>
              <Field label="Last name" htmlFor="last">
                <input id="last" className="input" autoComplete="family-name" value={f.last_name} onChange={set("last_name")} />
              </Field>
            </div>
          )}

          {isReg && (
            <Field label="Student ID" htmlFor="sid" hint="As printed on your school ID, for example 23-00001.">
              <input id="sid" className="input tabular-nums" value={f.student_id} onChange={set("student_id")} />
            </Field>
          )}

          <Field label={isReg ? "Email" : "Email or student ID"} htmlFor="email">
            <input
              id="email"
              className="input"
              type={isReg ? "email" : "text"}
              autoComplete="username"
              value={f.email}
              onChange={set("email")}
            />
          </Field>

          {isReg ? (
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Password" htmlFor="pw" hint="At least 8 characters.">
                <input id="pw" className="input" type={passwordType} autoComplete="new-password" value={f.password} onChange={set("password")} />
              </Field>
              <Field label="Confirm password" htmlFor="pw2">
                <input id="pw2" className="input" type={passwordType} autoComplete="new-password" value={f.password_confirmation} onChange={set("password_confirmation")} />
              </Field>
            </div>
          ) : (
            <Field label="Password" htmlFor="pw">
              <input id="pw" className="input" type={passwordType} autoComplete="current-password" value={f.password} onChange={set("password")} />
            </Field>
          )}

          <label className="flex items-center gap-2 text-sm text-slate-600">
            <input type="checkbox" checked={show} onChange={(e) => setShow(e.target.checked)} className="accent-brand-600" />
            Show password
          </label>

          {isReg && (
            <Field
              label="Proof of enrollment"
              htmlFor="proof"
              hint="A clear photo of your school ID or your Certificate of Registration. JPG, PNG, or PDF, up to 5 MB."
            >
              <input
                id="proof"
                type="file"
                accept=".jpg,.jpeg,.png,.pdf,image/jpeg,image/png,application/pdf"
                onChange={(e) => setProof(e.target.files?.[0] ?? null)}
                className="block w-full text-sm text-slate-600 file:mr-3 file:rounded-md file:border-0 file:bg-brand-50 file:px-3 file:py-2 file:font-medium file:text-brand-700 hover:file:bg-brand-100"
              />
            </Field>
          )}

          {isReg && (
            <div className="rounded-md border border-slate-200 bg-white p-3 text-sm text-slate-600">
              <p>
                We use your student ID and proof of enrollment only to confirm that you study at PLV. Only
                administrators can see the proof, and it is deleted once your account is reviewed.
              </p>
              <label className="mt-2 flex items-start gap-2 text-slate-800">
                <input
                  type="checkbox"
                  checked={agree}
                  onChange={(e) => setAgree(e.target.checked)}
                  className="mt-0.5 accent-brand-600"
                />
                I agree to this use of my information.
              </label>
            </div>
          )}

          {err && <p role="alert" className="text-sm text-red-600">{err}</p>}

          <button className="btn-primary w-full" disabled={busy}>
            {busy ? (isReg ? "Creating account…" : "Logging in…") : isReg ? "Create account" : "Log in"}
          </button>
        </form>

        <p className="mt-6 text-sm text-slate-500">
          {isReg ? (
            <>Already have an account? <Link className="font-medium text-brand-600 phone:inline-block phone:py-3" to="/login">Log in</Link></>
          ) : (
            <>New to Sync-Workshop? <Link className="font-medium text-brand-600 phone:inline-block phone:py-3" to="/register">Create an account</Link></>
          )}
        </p>
      </div>
    </div>
  );
}