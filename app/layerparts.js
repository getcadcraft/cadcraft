/* SPDX-License-Identifier: Apache-2.0 */
/* i18n-ignore-file — drawing internals; nothing here is read by a person. */
/**
 * layerparts.js — the graphics card's picture without the layers switched off since it was built (PERF.28). view.js builds a big
 * drawing's picture with every item and record tagged by its object's layer (blockforms.js RunList `byLayer`, glgeom.js); a layer
 * that then goes off or is frozen is left out of that picture instead of the whole of it being built again, and put back when it
 * comes on: texts, points, fills of a gradient and placed blocks are filtered, lines and fills that share a batch with other
 * layers' are copied without it (glgeom.js cutLayers). view.js has checked first that no object changed since (doc.changedSince).
 * A run's groups of lines are stacked in the order they were first drawn, which the layer going off can change, so they are put
 * in the order of the first of each that a layer still showing drew (`drew`); a group that lost segments takes into its place the
 * next one of its look when at least half of that now fits with it (PATH_SEGS). Lines kept apart to be stroked over a text mask go
 * back among the others when their run has no mask left. Where runs begin and end stays as built.
 *
 *   hiddenLayers(doc) → Set of the names of the layers that are off or frozen
 *   layerLook(doc, lockFade) → a string: the layer table as the picture depends on it, apart from which layers show
 *   switched(doc, parts, lockFade) → the picture as the layers are now, or null when it has to be built again
 *     parts = { full (the picture as built), hidden (hiddenLayers then), look (layerLook then), inner, byName, drew, walls (the RunList's) }
 *
 * Built again: a layer comes on that was not in the picture; the switched layer is in `inner` (objects of other layers' blocks
 * are on it, or it holds a picture); or anything else about the layers changed. The canvas's picture is always built again: its
 * paths can't be cut.
 */
import { cutLayers } from './glgeom.js';
import { PATH_SEGS } from './blockforms.js';
import { stackSlices } from './segments.js';

export function hiddenLayers(doc) {
  const out = new Set();
  for (const l of doc.layers.values()) if (!l.on || l.frozen) out.add(l.name);
  return out;
}

export function layerLook(doc, lockFade = 0) {
  const list = [];
  for (const l of doc.layers.values()) list.push({ ...l, on: 0, frozen: 0, plot: 0, newVpFrozen: 0, ...(lockFade > 0 ? {} : { locked: 0 }) });
  return JSON.stringify(list);
}

export function switched(doc, parts, lockFade = 0) {
  if (parts.look !== layerLook(doc, lockFade)) return null;
  const now = hiddenLayers(doc), off = new Set();
  for (const name of parts.hidden) if (!now.has(name)) return null;
  for (const name of now) {
    if (parts.hidden.has(name)) continue;
    if (parts.inner.has(name)) return null;
    off.add(name);
  }
  const full = parts.full;
  // the batches of several layers, in draw order (of the records that stand in for another layer's, the first one showing counts)
  const ids = new Uint8Array(65536);
  for (const name of off) { const of = parts.byName.get(name); if (of) ids[of.id] = 1; }
  const mixed = [];
  if (off.size) for (const r of full.runs) for (const a of [r.fills, r.lines, r.over]) for (const e of a) if (e.g?.mixed) mixed.push(e);
  const cut = mixed.length ? cutLayers(mixed, ids) : new Map();
  const { drew, walls } = parts, known = new Map();   // group → where a layer still showing first drew into it, and the segments of those
  const left = (ord) => {
    let s = known.get(ord);
    if (!s) {
      known.set(ord, s = { at: Number.MAX_SAFE_INTEGER, n: 0, lost: 0 });
      for (const [id, d] of drew.get(ord) || []) if (ids[id]) s.lost += d.n; else { s.n += d.n; if (d.at < s.at) s.at = d.at; }
      if (s.n) s.at += parts.base?.get(ord) || 0;   // (a picture in slices: where its slice stands)
    }
    return s;
  };
  /** Groups of lines `a` (in the order built) → group → its place: that of the group of its look that would hold most of it in a
   *  rebuild (as place() in blockforms.js reckons it for a block's lines). */
  const joined = (a) => {
    const open = new Map(), put = new Map();   // look → the group being filled { at, n, lost }
    for (const { ord, look, over } of a) {
      if (put.has(ord)) continue;
      const s = left(ord), cur = open.get(look);
      if (over) { put.set(ord, cur ? cur.at : s.at); continue; }   // (no mask left: it would be stroked with its look's other lines)
      if (cur && s.n && cur.lost && !walls.has(ord) && 2 * (PATH_SEGS - cur.n) >= s.n) {
        put.set(ord, cur.at);
        cur.n += s.n;
        if (cur.n > PATH_SEGS) open.set(look, { at: s.at, n: cur.n - PATH_SEGS, lost: cur.lost });
      } else { if (s.n) open.set(look, { at: s.at, n: s.n, lost: s.lost + (cur?.lost || 0) }); put.set(ord, s.at); }
    }
    return put;
  };
  /** `a` in the order of `place` (`a` itself when it is in it already). Equals keep their order. */
  const stack = (a, place) => {
    for (let i = 1; i < a.length; i++) if (place(a[i]) < place(a[i - 1])) return a.slice().sort((x, y) => place(x) - place(y));
    return a;
  };
  const stackLines = (a) => { const put = joined(a); return stack(a, (e) => put.get(e.ord)); };
  const stackOver = (a) => stack(a, (e) => left(e.ord).at);
  /** `a` without what the layers that are off drew (`a` itself when that is nothing). */
  const pick = (a) => {
    const b = [];
    let same = true;
    for (const x of a) {
      const y = off.has(x.ly) ? null : cut.get(x) || x;
      if (y !== x) same = false;
      if (y && y.g !== null) b.push(y); else same = false;
    }
    return same ? a : b;
  };
  const runs = !off.size ? full.runs : full.runs.map((r) => {
    const q = { lines: pick(r.lines), fills: pick(r.fills), masks: pick(r.masks), over: pick(r.over), texts: pick(r.texts), refs: pick(r.refs) };
    // lines over a text mask are stroked after the run's masks, and only then: with none left they go among the others
    if (!q.masks.length && q.over.length) { q.lines = q.lines.concat(q.over); q.over = []; }
    // a run of several slices' lines is stacked as they were put together (segments.js); any other as built
    q.lines = r.stacked ? (off.size ? stackSlices(q.lines, (ord) => left(ord).n, (ord) => left(ord).at, walls) : q.lines) : stackLines(q.lines);
    q.over = stackOver(q.over);
    if (Object.keys(q).every((k) => q[k] === r[k])) return r;   // the same run object: what the card keeps for it stays
    const run = { ...r, ...q, paths: q.lines.filter((e) => e.cls !== undefined) };
    if (q.texts !== r.texts) delete run.cardText;   // glpaint.js's letters for the texts it had
    return run;
  });
  const flat = (k) => (runs.length === 1 ? runs[0][k] : runs.flatMap((r) => r[k]));
  let segs = full.segs;
  for (const name of off) segs -= parts.byName.get(name)?.segs || 0;
  return {
    ...full, runs, paths: flat('paths'), fills: flat('fills'), texts: flat('texts'), masks: flat('masks'), over: flat('over'),
    points: pick(full.points), rays: full.rays.filter((r) => !off.has(r.e.layer)), segs,
  };
}
