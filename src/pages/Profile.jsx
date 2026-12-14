import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { LogOut } from "lucide-react";
import { profileApi } from "../api";
import { useStore } from "../store";

const YEARS = ["1st year", "2nd year", "3rd year", "4th year", "5th year"];
const toForm = (p) => ({ birthday: p.birthday ?? "", year_level: p.year_level ? String(p.year_level) : "" });

function Detail({ label, children }) {
  return (
    <div>
      <dt className="text-sm text-slate-500">{label}</dt>
      <dd className="break-words font-medium">{children}</dd>
    </div>
  );
}

export default function Profile() {
  const { user, logout } = useStore();
  const nav = useNavigate();
  const [profile, setProfile] = useState(null); // as saved on the server
  const [form, setForm] = useState(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState(null); // { text, error }

  const show = (saved) => {
    setProfile(saved);
    setForm(toForm(saved));
  };

  useEffect(() => {
    let alive = true;
    profileApi.get()
      .then((saved) => alive && show(saved))
      .catch((e) => alive && setMessage({ text: e.message, error: true }));
    return () => { alive = false; };
  }, []);

  const change = (key) => (e) => {
    setForm((f) => ({ ...f, [key]: e.target.value }));
    setMessage(null);
  };
  const save = async (e) => {
    e.preventDefault();
    setBusy(true);
    setMessage(null);
    try {
      show(await profileApi.save({ birthday: form.birthday || null, year_level: form.year_level ? Number(form.year_level) : null }));
      setMessage({ text: "Saved." });
    } catch (err) {
      setMessage({ text: err.message, error: true });
    } finally {
      setBusy(false);
    }
  };
  const changed = profile && JSON.stringify(form) !== JSON.stringify(toForm(profile));

  return (
    <div className="max-w-2xl space-y-4">
      <h1 className="text-2xl font-bold">Profile</h1>

      <section className="card">
        <dl className="grid gap-4 sm:grid-cols-2">
          <Detail label="Name">{user.name}</Detail>
          <Detail label="Student ID">{user.student_id}</Detail>
          <Detail label="Email">{user.email}</Detail>
        </dl>
        <p className="mt-4 text-xs text-slate-500">An admin approved your account with these details, so they can't be changed here.</p>
      </section>

      {form && (
        <form onSubmit={save} className="card space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="text-sm font-medium">
              Birthday
              <input type="date" className="input mt-1" value={form.birthday} onChange={change("birthday")} />
            </label>
            <label className="text-sm font-medium">
              Year level
              <select className="input mt-1" value={form.year_level} onChange={change("year_level")}>
                <option value="">Not set</option>
                {YEARS.map((label, i) => <option key={label} value={i + 1}>{label}</option>)}
              </select>
            </label>
          </div>
          <dl><Detail label="Age">{profile.age ?? "Add your birthday to see this"}</Detail></dl>
          <div className="flex flex-wrap items-center gap-3">
            <button className="btn-primary disabled:opacity-50" disabled={busy || !changed}>{busy ? "Saving…" : "Save"}</button>
            <p className="text-xs text-slate-500">Only you can see your birthday, age and year level.</p>
          </div>
        </form>
      )}
      {message && <p role={message.error ? "alert" : "status"} className={`text-sm ${message.error ? "text-red-600" : "text-slate-600"}`}>{message.text}</p>}

      <button type="button" className="btn-ghost gap-2" onClick={() => { logout(); nav("/login"); }}><LogOut className="h-4 w-4" />Log out</button>
    </div>
  );
}
