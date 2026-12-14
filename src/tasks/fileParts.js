import { cut } from "../cut";

// The parts of a file a task can point to, per file type.
// Each part is { ref, label, option? }: ref finds it again, label is shown on the card, option is the text in the picker.

const MAX_LABEL = 120;
const clean = (text) => cut((text || "").replace(/\s+/g, " ").trim(), MAX_LABEL);

function readJson(content) {
  try { return JSON.parse(content) ?? {}; } catch { return {}; } // a new file has no content yet
}
const list = (value) => (Array.isArray(value) ? value : []);

// Headings, or every paragraph when the document has none. The ref is the position among the top-level blocks.
function documentParts(html) {
  const body = new DOMParser().parseFromString(html || "", "text/html").body;
  const blocks = Array.from(body.children)
    .map((el, i) => ({ ref: String(i), label: clean(el.textContent), heading: /^H[1-6]$/.test(el.tagName) }))
    .filter((b) => b.label);
  return blocks.some((b) => b.heading) ? blocks.filter((b) => b.heading) : blocks;
}

const READERS = {
  Document: documentParts,
  Spreadsheet: (content) => list(readJson(content)).map((s) => ({ ref: s.name, label: s.name })),
  Slides: (content) => list(readJson(content).slides).map((s, i) => {
    const label = clean(s.title) || "Untitled slide";
    return { ref: s.id, label, option: `${i + 1}. ${label}` };
  }),
  Diagram: (content) => list(readJson(content).nodes).map((n) => ({ ref: n.id, label: clean(n.data?.label) || "Unlabeled shape" })),
  Code: (content) => list(readJson(content).files).map((f) => ({ ref: f.name, label: f.name })),
};

export const partsOf = (file) => READERS[file.type]?.(file.content) ?? [];

// True when most of the old words are still there: the text was edited, not replaced by another section.
function isEditOf(now, before) {
  const words = (text) => text.toLowerCase().split(" ").filter(Boolean);
  const left = new Set(words(now));
  const old = words(before ?? "");
  return old.filter((w) => left.has(w)).length > old.length / 2;
}

// Where the task's part is now, as a ref, or null when it is gone.
export function locatePart(file, task) {
  if (!task?.part_ref) return null;
  const parts = partsOf(file);
  const samePlace = parts.find((p) => p.ref === task.part_ref);
  if (file.type !== "Document") return samePlace?.ref ?? null;

  // text moves as a document grows, so look for the same words nearest to the old place first
  const distance = (p) => Math.abs(Number(p.ref) - Number(task.part_ref));
  const [nearest] = parts.filter((p) => p.label === task.part_label).sort((a, b) => distance(a) - distance(b));
  if (nearest) return nearest.ref;
  return samePlace && isEditOf(samePlace.label, task.part_label) ? samePlace.ref : null;
}

// The task's part as it is in the file today, for the edit form. A part that is gone is returned as it was saved.
export function currentPart(file, task) {
  const ref = file && locatePart(file, task);
  const part = ref && partsOf(file).find((p) => p.ref === ref);
  return part ? { part_ref: part.ref, part_label: part.label } : { part_ref: task.part_ref ?? "", part_label: task.part_label ?? "" };
}
