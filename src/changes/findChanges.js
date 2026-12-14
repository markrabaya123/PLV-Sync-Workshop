import { diff, isSimilar } from "./diff";

// Finds what other people changed, paragraph by paragraph.
// base and current are lists of paragraph texts; rounds is [{ user_id, name, saved_at, texts }], oldest first.
// Returns [{ index, before, after, removed, people }]: index is the paragraph's place in current,
// before is "" when it is new, removed lists paragraphs deleted just above it, people is newest first.
export function findChanges(base, rounds, current, myId) {
  let blocks = base.map(unchanged);
  for (const round of rounds) blocks = applyRound(blocks, round.texts, round.user_id === myId ? null : round);
  blocks = applyRound(blocks, current, null); // what was typed here since then is my own

  return blocks
    .map((b, index) => ({
      index,
      before: b.before ?? b.text,
      after: b.text,
      removed: b.removed.map((r) => r.text),
      people: newestFirst([...b.people, ...b.removed.map((r) => r.by)]),
    }))
    .filter((c) => c.before !== c.after || c.removed.length > 0);
}

const unchanged = (text) => ({ text, before: null, people: [], removed: [] });

function newestFirst(rounds) {
  const seen = new Set();
  return [...rounds].sort((a, b) => new Date(b.saved_at) - new Date(a.saved_at)).filter((r) => !seen.has(r.user_id) && seen.add(r.user_id));
}

// Moves the paragraphs one round forward. `by` is null for my own rounds: they move things but aren't marked.
function applyRound(blocks, texts, by) {
  const next = [];
  let deleted = []; // blocks gone since the last paragraph that stayed
  let added = [];
  let place = 0;
  let carried = []; // deletions waiting for the paragraph below them

  const push = (block) => {
    next.push(carried.length ? { ...block, removed: [...carried, ...block.removed] } : block);
    carried = [];
  };
  const drop = (block) => {
    carried.push(...block.removed);
    const original = block.before ?? block.text;
    // a paragraph someone else added and removed again was never there for me
    if (by && original.trim()) carried.push({ text: original, by });
  };
  const flush = () => {
    let from = 0;
    for (const text of added) {
      const match = text.trim() ? deleted.findIndex((b, i) => i >= from && isSimilar(b.text, text)) : -1;
      if (match < 0) {
        push({ ...unchanged(text), ...(by && text.trim() ? { before: "", people: [by] } : {}) });
        continue;
      }
      deleted.slice(from, match).forEach(drop);
      from = match + 1;
      const old = deleted[match];
      push({ text, before: old.before ?? (by ? old.text : null), people: by ? [...old.people, by] : old.people, removed: old.removed });
    }
    deleted.slice(from).forEach(drop);
    deleted = [];
    added = [];
  };

  for (const { type, value } of diff(blocks.map((b) => b.text), texts)) {
    if (type === "added") added.push(value);
    else if (type === "removed") deleted.push(blocks[place++]);
    else {
      flush();
      push(blocks[place++]);
    }
  }
  flush();
  // deleted at the very end: show it on the last paragraph
  if (carried.length && next.length) next[next.length - 1] = { ...next.at(-1), removed: [...next.at(-1).removed, ...carried] };
  return next;
}
