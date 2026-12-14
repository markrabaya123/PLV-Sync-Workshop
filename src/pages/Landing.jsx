import { Link, Navigate } from "react-router-dom";
import { FileText, History, ListChecks, Sparkles, Users, Video } from "lucide-react";
import Brand from "../components/Brand";
import ThemeToggle from "../components/ThemeToggle";
import { useStore } from "../store";

const FEATURES = [
  [FileText, "Files", "Make documents, spreadsheets, slides, diagrams and code in your browser, then export them."],
  [ListChecks, "Tasks", "Split the work. The system puts the most urgent task on top, based on its deadline and what depends on it."],
  [History, "Changes", "See who changed a document and what they changed, and go back to an earlier version."],
  [Video, "Meetings", "Call your group from the workspace. It keeps a record of who joined and for how long."],
  [Sparkles, "AI Assistant", "Ask about your files and tasks. It only uses the workspace you are in."],
  [Users, "Your group only", "The owner invites the members and decides who can edit and who can only view."],
];

const STEPS = [
  ["Create an account", "Use your student ID and a photo of your school ID or Certificate of Registration."],
  ["Wait for approval", "An administrator checks that you study at PLV."],
  ["Start a workspace", "Invite your groupmates by email and add your first file."],
];

// The first page for people who aren't logged in.
export default function Landing() {
  const { user } = useStore();
  if (user) return <Navigate to="/" replace />;

  return (
    <div className="min-h-screen bg-slate-50 px-4">
      <div className="mx-auto max-w-5xl">
        <header className="flex items-center justify-between gap-3 py-4">
          <Brand />
          <div className="flex shrink-0 items-center gap-2">
            <ThemeToggle />
            <Link to="/login" className="btn-ghost">Log in</Link>
          </div>
        </header>

        <main>
          <section className="max-w-2xl py-16 phone:py-10">
            <h1 className="text-4xl font-bold leading-tight text-slate-900 phone:text-3xl">Your group's papers, tasks and meetings in one place</h1>
            <p className="mt-4 text-lg text-slate-600 phone:text-base">
              Sync-Workshop is a workspace for PLV students doing group projects and capstones. It runs in the browser, on a computer or a phone.
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <Link to="/register" className="btn-primary phone:w-full">Create an account</Link>
              <Link to="/login" className="btn-ghost phone:w-full">I already have one</Link>
            </div>
          </section>

          <section aria-labelledby="features" className="border-t border-slate-200 py-10">
            <h2 id="features" className="text-xl font-semibold text-slate-900">What you can do</h2>
            <ul className="mt-6 grid gap-x-10 gap-y-6 md:grid-cols-2">
              {FEATURES.map(([Icon, name, text]) => (
                <li key={name} className="flex gap-3">
                  <Icon className="mt-0.5 h-5 w-5 shrink-0 text-brand-600" />
                  <div>
                    <h3 className="font-medium text-slate-900">{name}</h3>
                    <p className="text-sm text-slate-600">{text}</p>
                  </div>
                </li>
              ))}
            </ul>
          </section>

          <section aria-labelledby="start" className="border-t border-slate-200 py-10">
            <h2 id="start" className="text-xl font-semibold text-slate-900">How to start</h2>
            <ol className="mt-6 grid gap-6 md:grid-cols-3">
              {STEPS.map(([name, text], i) => (
                <li key={name}>
                  <h3 className="font-medium text-slate-900">{i + 1}. {name}</h3>
                  <p className="mt-1 text-sm text-slate-600">{text}</p>
                </li>
              ))}
            </ol>
          </section>
        </main>

        <footer className="border-t border-slate-200 py-6 text-sm text-slate-500">A capstone project for students of Pamantasan ng Lungsod ng Valenzuela.</footer>
      </div>
    </div>
  );
}
