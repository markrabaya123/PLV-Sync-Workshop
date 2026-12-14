import { Extension } from "@tiptap/core";
import { Plugin, PluginKey } from "@tiptap/pm/state";
import { Decoration, DecorationSet } from "@tiptap/pm/view";

const key = new PluginKey("changeMarks");

// Draws the colored line beside changed paragraphs. The lines are drawn over the page and are never part
// of the document, so they can't be saved or exported. They follow their paragraph while people type.
export const ChangeMarks = Extension.create({
  name: "changeMarks",
  addStorage: () => ({ onOpen: null }), // called with a change's id when its line is clicked
  addProseMirrorPlugins() {
    const { storage } = this;
    return [new Plugin({
      key,
      state: {
        init: () => DecorationSet.empty,
        apply(tr, marks) {
          const changes = tr.getMeta(key);
          return changes ? draw(tr.doc, changes) : marks.map(tr.mapping, tr.doc);
        },
      },
      props: {
        decorations: (state) => key.getState(state),
        handleDOMEvents: {
          mousedown(view, event) {
            const block = event.target.closest?.("[data-change]");
            // the line is left of the text; a click on the text itself is for editing
            if (!block || event.clientX >= block.getBoundingClientRect().left) return false;
            event.preventDefault();
            storage.onOpen?.(Number(block.dataset.change));
            return true;
          },
        },
      },
    })];
  },
});

function draw(doc, changes) {
  const byIndex = new Map(changes.map((c) => [c.index, c]));
  const marks = [];
  doc.forEach((node, pos, index) => {
    const change = byIndex.get(index);
    if (change) marks.push(Decoration.node(pos, pos + node.nodeSize, { class: "changed", style: `--who: ${change.color}`, "data-change": String(change.id) }));
  });
  return DecorationSet.create(doc, marks);
}

// changes is [{ id, index, color }]; an empty list removes every line
export const showMarks = (editor, changes) => editor.view.dispatch(editor.state.tr.setMeta(key, changes).setMeta("addToHistory", false));

// the changed paragraph on the page, or null when it was deleted since
export const markedBlock = (editor, id) => editor.view.dom.querySelector(`[data-change="${id}"]`);
