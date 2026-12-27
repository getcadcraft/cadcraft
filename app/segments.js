/* SPDX-License-Identifier: Apache-2.0 */
/* i18n-ignore-file — drawing internals; nothing here is read by a person. */
/**
 * segments.js — the graphics card's picture of a big space as slices of its draw order, so an edit builds again only the slices it
 * touched (PERF.28). A slice is the objects with the same floor(id / size) that follow one another: which slices there are depends
 * only on which objects there are and their order, so a patched picture has the slices of one built from nothing. Each slice is a
 * picture of its own (blockforms.js RunList), drawn one after the other; view.js builds them.
 *
 *   sliceObjects(objects, size) → [{ key, ents }], or null: not worth it (one slice), or the order has cut the ids into too many
 *   canSlice(objects) → false when something in them reaches across objects (a clipping mask)
 *   reuse(slices, before, touched, size) → sets `built` on each slice that `before` already holds; → how many were taken
 *   compose(slices) → what the slices draw, one after the other: { runs, points, viewports, pictures, pdfs, pages, byName,
 *     inner, drew, walls, segs, placed, farR, shx }
 */
import { CLIP_APP } from './vectorfx/clipmask.js';

/** Runs of draw order one slice keeps (blockforms.js maxRuns; a fixed number, so a slice is built the same beside any others). */
export const SLICE_RUNS = 16;
const SEQ = 65536;   // a run's number is its slice's place × this + its number in the slice

export function canSlice(objects) {
  for (const e of objects) if (e.xd && e.xd[CLIP_APP]) return false;
  return true;
}

export function sliceObjects(objects, size) {
  const out = [];
  let cur = null;
  for (const e of objects) {
    const key = Math.floor(e.id / size);
    if (!cur || cur.key !== key) out.push(cur = { key, ents: [], built: null });
    cur.ents.push(e);
  }
  if (out.length < 2 || out.length > 4 * Math.ceil(objects.length / size) + 8) return null;
  return canSlice(objects) ? out : null;
}

const same = (a, b) => a.length === b.length && a.every((e, i) => e === b[i]);   // (objects are replaced, never changed in place)

export function reuse(slices, before, touched, size) {
  const dirty = new Set();
  for (const id of touched) dirty.add(Math.floor(id / size));
  const kept = new Map();   // key → the slices of that key, in order
  for (const s of before) { let a = kept.get(s.key); if (!a) kept.set(s.key, a = []); a.push(s); }
  let n = 0;
  for (const s of slices) {
    const was = kept.get(s.key)?.shift();
    if (was && !dirty.has(s.key) && same(was.ents, s.ents)) { s.built = was.built; n++; }
  }
  return n;
}

/** The boxes of a run's fills and text masks: what of it covers what is under it. */
function covering(run) {
  const out = [];
  if (run.fills.length && run.fb) out.push(run.fb);
  for (const m of run.masks) {
    const l = m.loop, b = { x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity };
    for (let i = 0; i + 1 < l.length; i += 2) { b.x0 = Math.min(b.x0, l[i]); b.x1 = Math.max(b.x1, l[i]); b.y0 = Math.min(b.y0, l[i + 1]); b.y1 = Math.max(b.y1, l[i + 1]); }
    out.push(b);
  }
  return out;
}

export function compose(slices) {
  if (slices.length === 1) return slices[0].built;
  const out = { runs: [], points: [], viewports: [], pictures: [], pdfs: [], pages: [], byName: new Map(), inner: new Set(), drew: new Map(), walls: new Set(), segs: 0, placed: 0, farR: 0, shx: false };
  const texts = [];   // of the slices so far: { tix (their text boxes by run), base }
  slices.forEach(({ built: b }, k) => {
    const base = k * SEQ;
    for (const run of b.runs) {
      run.local ||= { seq: run.seq, under: run.under };
      run.seq = base + run.local.seq;
      // the earlier texts this run lies over: within its slice the RunList knows; a fill or mask also covers texts of slices before it
      const under = new Set((run.local.under || []).map((q) => base + q));
      if (texts.length) for (const box of covering(run)) for (const t of texts) { const got = t.tix.hits(box, Infinity, null); if (got) for (const q of got) under.add(t.base + q); }
      run.under = under.size ? [...under].sort((x, y) => x - y) : null;
      out.runs.push(run);
    }
    if (b.tix) texts.push({ tix: b.tix, base });
    for (const key of ['points', 'viewports', 'pictures', 'pdfs']) for (const x of b[key]) out[key].push(x);
    for (const p of b.pages || []) out.pages.push(p);
    for (const [name, of] of b.byName || []) { const has = out.byName.get(name); if (has) has.segs += of.segs; else out.byName.set(name, { id: of.id, segs: of.segs }); }
    for (const name of b.inner || []) out.inner.add(name);
    for (const [ord, m] of b.drew || []) out.drew.set(ord, m);
    for (const ord of b.walls || []) out.walls.add(ord);
    out.segs += b.segs; out.placed += b.placed; out.farR = Math.max(out.farR, b.farR); out.shx ||= b.shx;
  });
  return out;
}
