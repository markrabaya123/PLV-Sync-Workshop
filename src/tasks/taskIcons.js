import {
  BookOpen, Bug, Calculator, Camera, ClipboardCheck, CodeXml, Database, FileText, FlaskConical, GraduationCap,
  Lightbulb, MessagesSquare, Mic, Palette, PenLine, Presentation, Printer, Search, Star, Table2, Users, Workflow,
} from "lucide-react";

// The key is what the server stores, so don't rename one that is already in use.
export const TASK_ICONS = {
  write: { label: "Writing", Icon: PenLine },
  document: { label: "Document", Icon: FileText },
  research: { label: "Research", Icon: Search },
  reading: { label: "Reading", Icon: BookOpen },
  idea: { label: "Idea", Icon: Lightbulb },
  presentation: { label: "Presentation", Icon: Presentation },
  speaking: { label: "Speaking", Icon: Mic },
  spreadsheet: { label: "Spreadsheet", Icon: Table2 },
  math: { label: "Math", Icon: Calculator },
  diagram: { label: "Diagram", Icon: Workflow },
  design: { label: "Design", Icon: Palette },
  photo: { label: "Photo or video", Icon: Camera },
  code: { label: "Code", Icon: CodeXml },
  bug: { label: "Bug fix", Icon: Bug },
  database: { label: "Database", Icon: Database },
  experiment: { label: "Experiment", Icon: FlaskConical },
  meeting: { label: "Meeting", Icon: Users },
  interview: { label: "Interview or survey", Icon: MessagesSquare },
  review: { label: "Review", Icon: ClipboardCheck },
  print: { label: "Printing", Icon: Printer },
  defense: { label: "Defense", Icon: GraduationCap },
  important: { label: "Star", Icon: Star },
};
