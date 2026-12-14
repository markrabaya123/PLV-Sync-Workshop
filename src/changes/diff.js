const MAX_CELLS = 4_000_000; // past this, comparing would freeze the page

// Compares two lists. Returns [{ type: "same" | "removed" | "added", value }] in order, removed before added.
export function diff(before, after) {
  let start = 0;
  while (start < before.length && start < after.length && before[start] === after[start]) start++;
  let endA = before.length;
  let endB = after.length;
  while (endA > start && endB > start && before[endA - 1] === after[endB - 1]) { endA--; endB--; }

  const as = (type) => (value) => ({ type, value });
  return [
    ...before.slice(0, start).map(as("same")),
    ...compare(before.slice(start, endA), after.slice(start, endB)),
    ...before.slice(endA).map(as("same")),
  ];
}

// longest common subsequence
function compare(a, b) {
  const result = [];
  const width = b.length + 1;
  if (a.length * b.length > MAX_CELLS || !a.length || !b.length) {
    return [...a.map((value) => ({ type: "removed", value })), ...b.map((value) => ({ type: "added", value }))];
  }
  const length = new Uint32Array((a.length + 1) * width);
  for (let i = a.length - 1; i >= 0; i--) {
    for (let j = b.length - 1; j >= 0; j--) {
      length[i * width + j] = a[i] === b[j]
        ? length[(i + 1) * width + j + 1] + 1
        : Math.max(length[(i + 1) * width + j], length[i * width + j + 1]);
    }
  }
  let i = 0;
  let j = 0;
  while (i < a.length || j < b.length) {
    if (i < a.length && j < b.length && a[i] === b[j]) {
      result.push({ type: "same", value: a[i] });
      i++; j++;
    } else if (i < a.length && (j === b.length || length[(i + 1) * width + j] >= length[i * width + j + 1])) {
      result.push({ type: "removed", value: a[i++] });
    } else {
      result.push({ type: "added", value: b[j++] });
    }
  }
  return result;
}

const toWords = (text) => text.match(/\s+|[^\s]+/g) ?? [];

// Word by word, with neighbors of the same type joined: [{ type, value }]
export function diffWords(before, after) {
  const joined = [];
  for (const { type, value } of diff(toWords(before), toWords(after))) {
    const last = joined.at(-1);
    if (last?.type === type) last.value += value;
    else joined.push({ type, value });
  }
  return joined;
}

// true when two paragraphs share most of their words, so one is an edit of the other
export function isSimilar(a, b) {
  const words = (text) => new Set(text.toLowerCase().split(/\s+/).filter(Boolean));
  const [x, y] = [words(a), words(b)];
  const shared = [...x].filter((w) => y.has(w)).length;
  return shared > 0 && shared / Math.min(x.size, y.size) >= 0.5;
}
