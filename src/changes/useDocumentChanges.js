import { useEffect, useState } from "react";
import { workspaceApi } from "../api";
import { colorFor } from "../personColor";
import { useStore } from "../store";
import { blockTexts } from "./blockTexts";
import { markedBlock, showMarks } from "./ChangeMarks";
import { findChanges } from "./findChanges";

// What other people changed in a document since this student last looked, and which change is open.
// scrollTo(element) brings a paragraph into view.
export default function useDocumentChanges(wid, fid, editor, scrollTo) {
  const { myId } = useStore();
  const [changes, setChanges] = useState([]);
  const [openId, setOpenId] = useState(null);

  useEffect(() => {
    if (!editor) return;
    let alive = true;
    workspaceApi.openChanges(wid, fid).then(({ base, rounds }) => {
      if (!alive || editor.isDestroyed) return;
      const found = rounds.length === 0 ? [] : findChanges(
        blockTexts(base),
        rounds.map((r) => ({ ...r, texts: blockTexts(r.content) })),
        blockTexts(editor.getHTML()),
        myId
      ).map((c, id) => ({ ...c, id, color: colorFor(c.people[0].name) }));

      if (found.length === 0) return workspaceApi.seenChanges(wid, fid);
      editor.storage.changeMarks.onOpen = setOpenId;
      showMarks(editor, found);
      setChanges(found);
    }).catch(() => {}); // the document works without it
    return () => { alive = false; };
  }, [editor]); // eslint-disable-line

  // after the card is drawn, because the page gets extra room below for it
  useEffect(() => {
    if (openId !== null) scrollTo(markedBlock(editor, openId));
  }, [openId]); // eslint-disable-line

  // the next (1) or previous (-1) change that is still on the page
  const step = (direction) => {
    const left = changes.filter((c) => markedBlock(editor, c.id));
    if (left.length === 0) return done();
    const at = left.findIndex((c) => c.id === openId);
    const next = left[(at + direction + left.length) % left.length] ?? left[0];
    setOpenId(next.id);
  };

  const done = () => {
    setChanges([]);
    setOpenId(null);
    showMarks(editor, []);
    workspaceApi.seenChanges(wid, fid).catch(() => {}); // they just show again next time
  };

  return { changes, open: changes.find((c) => c.id === openId), step, done, close: () => setOpenId(null) };
}
