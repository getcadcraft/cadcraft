/* SPDX-License-Identifier: Apache-2.0 */
/**
 * cmdmatch.js — the commands closest to what was typed at the command line (FX.842). Pure code: no DOM, no engine; the command list comes in as
 * [{ name, aliases[], help? }] (commands.js commandList()), the list of matches goes out best first.
 *
 *   matchCommands(typed, list, { max = 8 }) → [{ name, alias?, kind, rank }]
 *   closest(typed, list)                    → { name, kind } | { ambiguous: [names] } | null   (what Enter may run when the setting says so)
 *   matchable(typed)                        → false for anything that is not a command word (a number, a coordinate, a point, an option letter with
 *                                              a sign, LISP): those are never matched
 *
 * The order, one bucket after the other (rank = the bucket's number):
 *   0 exact      the typed text is a command name or one of its short names (L, CO, DLI)
 *   1 starts     the name starts with it (cir → CIRCLE, dimlin → DIMLINEAR)
 *   2 alias      a short name starts with it
 *   3 words      the name is made of words (DIM + LINEAR) and each typed piece starts a word, in order, a word may be skipped (dimlin, linear, dl, dimali)
 *   4 letters    the typed letters are in the name in this order, and the first letter is the name's first (dmln → DIMLINEAR)
 * Inside a bucket: the shorter name first (the closest), then the alphabet. A name is listed once, at its best bucket.
 */
const WORD = /^[a-z][a-z0-9_.-]*$/i;
export const matchable = (typed) => typeof typed === 'string' && typed.length >= 1 && typed.length <= 40 && WORD.test(typed);

const STEMS = ['DIM', 'LAYER', 'BLOCK', 'TEXT', 'TABLE', 'SHEET', 'VIEW', 'XREF', 'PLOT'];
const cache = { key: null, idx: null };
function indexOf(list) {
  const key = list.length + ':' + (list[0]?.name || '') + ':' + (list[list.length - 1]?.name || '');
  if (cache.key === key) return cache.idx;
  const dict = new Set(STEMS);   // words a name is built from: the commands themselves, and a few stems that are not commands (DIM)
  for (const c of list) dict.add(c.name.toUpperCase());
  const words = new Map();
  const split = (name) => {   // DIMLINEAR → [DIM, LINEAR]: a proper start that is a command of its own, with a rest of 3+ letters (or itself a command)
    for (let n = name.length - 3; n >= 3; n--) {
      const head = name.slice(0, n), rest = name.slice(n);
      if (dict.has(head) && (rest.length >= 3 || dict.has(rest))) return [head, ...split(rest)];
    }
    return [name];
  };
  for (const c of list) words.set(c.name, split(c.name.toUpperCase()).map((w) => w.toLowerCase()));
  cache.key = key; cache.idx = { words };
  return cache.idx;
}

/** Can `t` be cut into pieces, each the start of a later word than the one before? (words may be skipped) */
function wordStarts(t, ws) {
  const go = (ti, wi) => {
    if (ti === t.length) return true;
    for (let k = wi; k < ws.length; k++) {
      const w = ws[k];
      for (let n = Math.min(w.length, t.length - ti); n >= 1; n--) if (t.startsWith(w.slice(0, n), ti) && w.slice(0, n) === t.slice(ti, ti + n) && go(ti + n, k + 1)) return true;
    }
    return false;
  };
  return go(0, 0);
}
/** How far apart the typed letters sit in the name (the span they cover), or -1 when they are not in it in order from the first letter. */
function inOrder(t, name) {
  if (t.length < 2 || t[0] !== name[0]) return -1;
  let i = 0, last = 0;
  for (let k = 0; k < name.length; k++) if (name[k] === t[i]) { last = k; if (++i === t.length) return last + 1; }
  return -1;
}

export function matchCommands(typed, list, { max = 8 } = {}) {
  const t = String(typed ?? '').trim().toLowerCase();
  if (!matchable(t)) return [];
  const { words } = indexOf(list);
  const best = new Map();   // name → { name, alias?, kind, rank }
  const put = (c, rank, kind, alias, cost = 0) => { const have = best.get(c.name); if (!have || rank < have.rank) best.set(c.name, { name: c.name, ...(alias ? { alias } : {}), kind, rank, cost }); };
  for (const c of list) {
    const name = c.name.toLowerCase();
    const al = (c.aliases || []).map((a) => String(a).toLowerCase());
    if (name === t) { put(c, 0, 'exact'); continue; }
    const hitAlias = al.find((a) => a === t);
    if (hitAlias) { put(c, 0, 'exact', hitAlias.toUpperCase()); continue; }
    if (name.startsWith(t)) { put(c, 1, 'starts'); continue; }
    const pa = al.find((a) => a.startsWith(t));
    if (pa) { put(c, 2, 'alias', pa.toUpperCase()); continue; }
    if (t.length >= 2 && wordStarts(t, words.get(c.name) || [name])) { put(c, 3, 'words'); continue; }
    const span = inOrder(t, name);
    if (span > 0) put(c, 4, 'letters', null, span);
  }
  return [...best.values()].sort((a, b) => a.rank - b.rank || a.cost - b.cost || a.name.length - b.name.length || (a.name < b.name ? -1 : a.name > b.name ? 1 : 0)).slice(0, max).map(({ cost, ...m }) => m);
}

/**
 * What Enter may run for a partial word: null (nothing matches or it is no command word), { name } for an exact command or one clear winner (alone
 * in the best bucket, never from the letters-in-order bucket, never from one letter), { ambiguous: [names] } when the best bucket holds several equal
 * candidates or only scattered letters matched (nothing runs).
 */
export function closest(typed, list) {
  const t = String(typed ?? '').trim();
  if (!matchable(t)) return null;
  const all = matchCommands(t, list, { max: 40 });
  if (!all.length) return null;
  if (all[0].rank === 0) return { name: all[0].name, kind: 'exact' };
  const top = all.filter((m) => m.rank === all[0].rank);
  // letters in order only ever make a list: a guess from scattered letters is not run (a typing slip must not start another command)
  if (top.length === 1 && t.length >= 2 && top[0].rank <= 3) return { name: top[0].name, kind: top[0].kind, ...(top[0].rank === 3 ? { ask: true } : {}) };   // s-3285: skipped letters (CLAYER → COPYTOLAYER): ask first
  if (top[0].rank === 1 && top.every((m) => m.name.startsWith(top[0].name))) return { name: top[0].name, kind: 'starts' };   // ARR: ARRAY, and the commands that are ARRAY plus something
  return { ambiguous: top.slice(0, 6).map((m) => m.name) };
}

/** How many slips (a letter wrong, missing, added or two swapped) lie between two words; more than `max` → max + 1. */
function slips(a, b, max) {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  let two = null, one = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const row = [i];
    for (let j = 1; j <= b.length; j++) {
      row[j] = Math.min(row[j - 1] + 1, one[j] + 1, one[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) row[j] = Math.min(row[j], two[j - 2] + 1);
    }
    two = one; one = row;
  }
  return one[b.length];
}

/** s-3289: the name a mistyped word was most likely meant to be (CIRCEL → CIRCLE), or null. Only ever offered, never run unasked. */
export function didYouMean(typed, names) {
  const w = String(typed ?? '').trim().toUpperCase();
  if (!matchable(w) || w.length < 3) return null;
  const max = w.length < 6 ? 1 : 2;
  let best = null, score = max + 1;
  for (const n of names) {
    const d = slips(w, String(n).toUpperCase(), max);
    // at the same distance: the one that starts alike, then the closer length
    if (d < score || (d === score && best && (+(n[0] === w[0]) - +(best[0] === w[0]) || Math.abs(best.length - w.length) - Math.abs(n.length - w.length)) > 0)) { best = n; score = d; }
  }
  return score <= max ? best : null;
}
