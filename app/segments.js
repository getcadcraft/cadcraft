/* SPDX-License-Identifier: Apache-2.0 */
/* i18n-ignore-file — drawing internals; nothing here is read by a person. */
/**
 * segments.js — the graphics card's picture of a big space as slices of its draw order, so an edit builds again only the slices it
 * touched (PERF.28). A slice is the objects with the same floor(id / size) that follow one another: which slices there are depends
 * only on which objects there are and their order, so a patched picture has the slices of one built from nothing. Each slice is a
 * picture of its own (blockforms.js RunList), drawn one after the other; view.js builds them.
 *
 * One picture of everything keeps a group of lines per colour until it holds PATH_SEGS segments, so which colour lies on top is
 * decided across slices. Runs that such a picture would not have split (no fill or mask of the later one's) are drawn as one, their
 * groups stacked by stackSlices as that picture would have them.
 *
 *   sliceObjects(objects, size) → [{ key, ents }], or null: not worth it (one slice), or the order has cut the ids into too many
 *   stackSlices(lines, segments, first, walls) → the groups of several slices in the order one picture would draw them
 *   canSlice(objects) → false when something in them reaches across objects (a clipping mask)
 *   reuse(slices, before, touched, size) → sets `built` on each slice that `before` already holds; → how many were taken
 *   compose(slices) → what the slices draw, one after the other: { runs, points, viewports, pictures, pdfs, pages, byName,
 *     inner, drew, base, walls, segs, placed, farR, shx }
 *   sliceRuns(count) → the runs of draw order one slice of a picture of count slices may keep
 */
import { CLIP_APP } from './vectorfx/clipmask.js';
import { PATH_SEGS } from './blockforms.js';
import { BoxIndex } from './glgeom.js';

/** Runs of draw order one slice keeps (blockforms.js maxRuns): between them about what one picture keeps, and the same while the
 *  number of slices stays within one power of two, so a slice kept from before is as it would be built now. */
export const sliceRuns = (count) => Math.max(4, Math.floor(RUNS / 2 ** Math.ceil(Math.log2(count))));
const RUNS = 256;    // view.js ORS_RUNS_MAX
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

/** What a slice's places are counted in: a group's place is its slice × SPAN, plus where in the slice it was first drawn. */
const SPAN = 4294967296;

/**
 * `lines` (of several slices, in the order built) stacked as one picture would: the groups of a look that would have been one group
 * of it (PATH_SEGS segments) stand together, where that one would have been begun: at its first object for a look's first, and for
 * each later one where the look's segments pass the last one's room (taken as evenly spread through the slice). `segments(ord)`,
 * `first(ord)`: of a group, what it draws and its place. Equals keep their order.
 */
export function stackSlices(lines, segments, first, walls) {
  const filled = new Map(), at = new Map(), of = new Map();   // look → segments so far; a group of one picture → where it begins; ord → that group
  for (const { ord, look } of lines) {
    if (of.has(ord)) continue;
    const n = segments(ord);
    let had = filled.get(look) || 0;
    if (walls.has(ord)) had = Math.ceil(had / PATH_SEGS) * PATH_SEGS;   // (it starts after a hatch's pattern)
    filled.set(look, had + n);
    const p = first(ord), key = (c) => look + '\u0002' + c;
    for (let c = Math.ceil(had / PATH_SEGS); c * PATH_SEGS < had + n; c++) at.set(key(c), c ? p - (p % SPAN) + SPAN * ((c * PATH_SEGS - had) / n) : p);
    const mine = key(Math.floor((had + n / 2) / PATH_SEGS));   // (most of it)
    if (!at.has(mine)) at.set(mine, p);
    of.set(ord, mine);
  }
  return lines.slice().sort((a, b) => at.get(of.get(a.ord)) - at.get(of.get(b.ord)));
}

/**
 * What is drawn with a run may also lie over a text of a slice before, which its own RunList could not know: those runs join its
 * `under`. Asked for each run that is not joined to the one before, with what covers in it and in those joined to it.
 */
function underEarlier(slices, joined) {
  let index = null, next = 0;   // the boxes of the texts of the slices so far, by their run; the first slice not in it yet
  const box = {};
  for (const group of joined.slice(1)) {
    const host = group[0];
    if (!group.some((r) => r.cov)) continue;
    for (; next <= group.slice; next++) {
      const { tix, tboxes } = slices[next].built;
      if (!tboxes?.length) continue;
      index ||= new BoxIndex(tix.gx, tix.gy, tix.cw * tix.n, tix.ch * tix.n, tix.n);
      for (const b of tboxes) index.add(b, next * SEQ + b.seq);
    }
    if (!index) continue;
    const under = new Set(host.under);
    for (const run of group) {
      const c = run.cov;
      for (let i = 0; c && i < c.length; i += 4) {
        box.x0 = c[i]; box.y0 = c[i + 1]; box.x1 = c[i + 2]; box.y1 = c[i + 3];
        index.hits(box, host.seq, under);
      }
    }
    if (under.size) host.under = [...under].sort((x, y) => x - y);
  }
}

export function compose(slices) {
  if (slices.length === 1) return slices[0].built;
  const out = { runs: [], points: [], viewports: [], pictures: [], pdfs: [], pages: [], byName: new Map(), inner: new Set(), drew: new Map(), base: new Map(), walls: new Set(), segs: 0, placed: 0, farR: 0, shx: false };
  const joined = [];   // the runs drawn as one: [the one that draws their lines, …those that joined it], and in `slice` its slice
  slices.forEach(({ built: b }, k) => {
    const base = k * SEQ;
    for (const run of b.runs) {
      run.local ||= { seq: run.seq, under: run.under, lines: run.lines };
      run.seq = base + run.local.seq;
      run.lines = run.local.lines;
      run.under = run.local.under ? run.local.under.map((q) => base + q) : null;   // within its slice the RunList knows
      // the first run of a slice joins the one before it when nothing of it would have started a run in one picture
      const host = joined[joined.length - 1]?.[0];
      if (host && !host.masks.length && !host.bm && !host.cl && !run.fills.length && !run.masks.length && !run.over.length && !run.bm && !run.cl) joined[joined.length - 1].push(run);
      else joined.push(Object.assign([run], { slice: k }));
    }
    for (const key of ['points', 'viewports', 'pictures', 'pdfs']) for (const x of b[key]) out[key].push(x);
    for (const p of b.pages || []) out.pages.push(p);
    for (const [name, of] of b.byName || []) { const has = out.byName.get(name); if (has) has.segs += of.segs; else out.byName.set(name, { id: of.id, segs: of.segs }); }
    for (const name of b.inner || []) out.inner.add(name);
    for (const [ord, m] of b.drew || []) { out.drew.set(ord, m); out.base.set(ord, k * SPAN); }
    for (const ord of b.walls || []) out.walls.add(ord);
    out.segs += b.segs; out.placed += b.placed; out.farR = Math.max(out.farR, b.farR); out.shx ||= b.shx;
  });
  underEarlier(slices, joined);
  const segments = (ord) => { let n = 0; for (const s of out.drew.get(ord)?.values() || []) n += s.n; return n; };
  const first = (ord) => { let p = Infinity; for (const s of out.drew.get(ord)?.values() || []) p = Math.min(p, s.at); return out.base.get(ord) + p; };
  for (const [host, ...others] of joined) {
    if (others.length) {
      host.lines = stackSlices(host.local.lines.concat(...others.map((r) => r.local.lines)), segments, first, out.walls);
      for (const r of others) r.lines = [];
    }
    host.stacked = others.length > 0;
    for (const r of [host, ...others]) {
      r.paths = r.lines.filter((e) => e.cls !== undefined);
      if (r.lines.length || r.fills.length || r.masks.length || r.over.length || r.texts.length) out.runs.push(r);
    }
  }
  return out;
}
