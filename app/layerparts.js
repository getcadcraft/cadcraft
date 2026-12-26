/* SPDX-License-Identifier: Apache-2.0 */
/* i18n-ignore-file — drawing internals; nothing here is read by a person. */
/**
 * layerparts.js — the graphics card's picture without the layers switched off since it was built (PERF.28). view.js builds a big
 * drawing's picture with every item and record tagged by its object's layer (blockforms.js RunList `byLayer`, glgeom.js); a layer
 * that then goes off or is frozen is left out of that picture instead of the whole of it being built again, and put back when it
 * comes on: texts, points, fills of a gradient and placed blocks are filtered, lines and fills that share a batch with other
 * layers' are copied without it (glgeom.js cutLayers). view.js has checked first that no object changed since (doc.changedSince).
 * A run's groups of lines are stacked in the order they were first drawn, which the layer going off can change, so they are put
 * in the order of the first of each that a layer still showing drew (`firsts`). Where runs and groups begin and end stays as built.
 *
 *   hiddenLayers(doc) → Set of the names of the layers that are off or frozen
 *   layerLook(doc, lockFade) → a string: the layer table as the picture depends on it, apart from which layers show
 *   switched(doc, parts, lockFade) → the picture as the layers are now, or null when it has to be built again
 *     parts = { full (the picture as built), hidden (hiddenLayers then), look (layerLook then), inner, byName, firsts (the RunList's) }
 *
 * Built again: a layer comes on that was not in the picture; the switched layer is in `inner` (objects of other layers' blocks
 * are on it, or it holds a picture); or anything else about the layers changed. The canvas's picture is always built again: its
 * paths can't be cut.
 */
import { cutLayers } from './glgeom.js';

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
  const { firsts } = parts, at = new Map();   // group → where a layer still showing first drew into it
  const place = (ord) => {
    let p = at.get(ord);
    if (p === undefined) { p = Number.MAX_SAFE_INTEGER; for (const [id, n] of firsts[ord] || []) if (!ids[id] && n < p) p = n; at.set(ord, p); }
    return p;
  };
  /** Groups `a` in that order (`a` itself when they are in it already). Parts of one group keep their order. */
  const stack = (a) => {
    for (let i = 1; i < a.length; i++) if (place(a[i].ord) < place(a[i - 1].ord)) return a.slice().sort((x, y) => place(x.ord) - place(y.ord));
    return a;
  };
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
    const q = { lines: stack(pick(r.lines)), fills: pick(r.fills), masks: pick(r.masks), over: stack(pick(r.over)), texts: pick(r.texts), refs: pick(r.refs) };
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
