import { useParams } from "react-router-dom";
import { Lock, MessageSquarePlus } from "lucide-react";
import { useStore } from "../store";
import { AIChat } from "../components/AIChat";

const QUICK = [
  { label: "Brainstorm ideas", prompt: "Brainstorm ideas for this project based on what is in the workspace." },
  { label: "Suggest an outline", prompt: "Suggest an outline for my main document." },
  { label: "Summarize this workspace", prompt: "Summarize what is in this workspace and what is still left to do." },
  { label: "What is left to do?", prompt: "Look at the tasks in this workspace and tell me what to work on first." },
  { label: "Explain a concept…", prompt: "Explain this concept in simple words with an example: " },
];

export default function AIAssistant() {
  const { id } = useParams();
  const { getWs, clearChat } = useStore();
  const ws = getWs(id);

  if (!ws) return <p className="text-sm text-slate-500">This workspace isn't available.</p>;

  return (
    <div className="mx-auto max-w-3xl">
      <div className="mb-2 flex items-center justify-between text-sm">
        <span className="inline-flex items-center gap-1 rounded-full bg-brand-100 px-3 py-1 text-brand-700"><Lock className="h-3 w-3" />Context: {ws.name} only</span>
        <button className="btn-ghost" onClick={() => clearChat(id)} disabled={ws.thinking || ws.messages.length === 0}><MessageSquarePlus className="mr-1 h-4 w-4" />New Chat</button>
      </div>
      <div className="card flex h-[68vh] min-h-[420px] flex-col !p-0 phone:h-[calc(100dvh-13.5rem)] phone:min-h-[20rem]">
        <AIChat
          ws={ws}
          quick={QUICK}
          intro="Ask about your schoolwork: explain a concept, brainstorm, make an outline, or check your draft. I read this workspace's files and tasks, and I only suggest. I never edit your files."
          placeholder="Type your question…"
        />
      </div>
    </div>
  );
}
