import { useParams } from "react-router-dom";
import { useStore } from "../store";
import DocumentEditor from "./DocumentEditor";
import SpreadsheetEditor from "./SpreadsheetEditor";
import DiagramEditor from "./DiagramEditor";
import SlidesEditor from "./SlidesEditor";

// one route for every file; picks the editor by file type
export default function FileEditor() {
  const { id, fid } = useParams();
  const { getWs } = useStore();
  const file = getWs(id)?.files.find((f) => f.id === fid);
  if (file?.type === "Spreadsheet") return <SpreadsheetEditor />;
  if (file?.type === "Diagram") return <DiagramEditor />;
  if (file?.type === "Slides") return <SlidesEditor />;
  return <DocumentEditor />;
}
