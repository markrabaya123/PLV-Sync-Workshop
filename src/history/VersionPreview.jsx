import { useEffect } from "react";
import { EditorContent, useEditor } from "@tiptap/react";
import { blockTexts } from "../changes/blockTexts";
import { showMarks } from "../changes/ChangeMarks";
import { findChanges } from "../changes/findChanges";
import { documentExtensions } from "../documents/extensions";
import { colorFor } from "../personColor";

// A document as it was in one version, with a colored line beside what that version changed.
// The editor draws it, not plain HTML, because it only lets through what a document may contain.
export default function VersionPreview({ version, details }) {
  const editor = useEditor({
    extensions: documentExtensions(),
    content: details.content,
    editable: false,
    editorProps: { attributes: { class: "editor", "aria-label": "The document in this version" } },
  });

  useEffect(() => {
    if (!editor || details.previous === null) return;
    const texts = blockTexts(editor.getHTML());
    const changes = findChanges(blockTexts(details.previous), [{ ...version, texts }], texts, null);
    showMarks(editor, changes.map((c, id) => ({ ...c, id, color: colorFor(version.name) })));
  }, [editor]); // eslint-disable-line

  return <div className="doc-paper doc-reading mx-auto max-w-[816px] bg-white px-12 py-10 shadow phone:px-5 phone:py-5 phone:shadow-none"><EditorContent editor={editor} /></div>;
}
