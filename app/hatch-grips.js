/* SPDX-License-Identifier: Apache-2.0 */
/**
 * hatch-grips.js — grips on a hatch itself (0.12 PLAN2D.6, part 2). DOM-free.
 *
 *   hatchGrips(e) → [{ x, y, key }]       'l<loop>_<vertex>' = a boundary corner; 'e<loop>_<vertex>' = halfway along the edge from that
 *                                         corner (drag it to move the whole edge, as AutoCAD); 'o' = the pattern's origin (drag it to slide the pattern)
 *   hatchGripMove(e, key, to) → hatch     the hatch with that corner or the origin at `to`
 *   reshapeSources(beforeLoops, afterLoops, sources) → [[id, entity], …] | null
 *        A LINKED hatch's corner grip reshapes the objects that bound it: each corner that moved is looked up among the corners of
 *        the boundary objects (line ends, polyline vertices) and moved there; hatch-assoc.js then works the hatch out again from the
 *        changed objects. null when a moved corner is not a corner of any boundary object (an arc's piece, a circle): the link ends
 *        then, as it did for any hand reshape.
 *   installHatchGrips() adds the grips to geom.js (its gripHooks); cadcraft.js imports this module once.
 *
 * A hatch with more than MAX_CORNERS boundary corners (a circle's many short pieces, a traced contour) shows only the origin grip.
 */
import { gripHooks } from './geom.js';

export const MAX_CORNERS = 200;
const pt = (l, i) => ({ x: l[2 * i], y: l[2 * i + 1] });
const cornerCount = (e) => (e.loops || []).reduce((s, l) => s + (l.length >> 1), 0);

export function hatchGrips(e) {
  if (e?.type !== 'hatch') return null;
  const out = [];
  if (cornerCount(e) <= MAX_CORNERS) (e.loops || []).forEach((l, li) => {
    const n = l.length >> 1;
    for (let i = 0; i < n; i++) out.push({ ...pt(l, i), key: 'l' + li + '_' + i });
    if (n >= 2) for (let i = 0; i < n; i++) { const a = pt(l, i), b = pt(l, (i + 1) % n); if (a.x !== b.x || a.y !== b.y) out.push({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, key: 'e' + li + '_' + i }); }   // a loop closes on itself
  });
  out.push({ x: Number.isFinite(e.ox) ? e.ox : 0, y: Number.isFinite(e.oy) ? e.oy : 0, key: 'o' });
  return out;
}

export function hatchGripMove(e, key, to) {
  if (e?.type !== 'hatch') return null;
  if (key === 'o') return { ...e, ox: to.x, oy: to.y };
  const m = /^([le])(\d+)_(\d+)$/.exec(key);
  if (!m) return e;
  const li = +m[2], vi = +m[3], n = (e.loops?.[li]?.length || 0) >> 1;
  if (vi >= n) return e;
  if (m[1] === 'e') {   // an edge's middle: both its corners move by the same amount
    const wi = (vi + 1) % n, l0 = e.loops[li], dx = to.x - (l0[2 * vi] + l0[2 * wi]) / 2, dy = to.y - (l0[2 * vi + 1] + l0[2 * wi + 1]) / 2;
    return { ...e, loops: e.loops.map((l, a) => (a === li ? l.map((v, k) => ((k >> 1) === vi || (k >> 1) === wi ? v + (k & 1 ? dy : dx) : v)) : l)) };
  }
  return { ...e, loops: e.loops.map((l, a) => (a === li ? l.map((v, k) => (k === 2 * vi ? to.x : k === 2 * vi + 1 ? to.y : v)) : l)) };
}

/** The corners that moved between two sets of loops of the same shape: [{ from, to }], or null when the shape changed. */
function movedCorners(a, b) {
  if (a.length !== b.length) return null;
  const out = [];
  for (let li = 0; li < a.length; li++) {
    if (a[li].length !== b[li].length) return null;
    for (let i = 0; i < (a[li].length >> 1); i++) {
      const p = pt(a[li], i), q = pt(b[li], i);
      if (p.x !== q.x || p.y !== q.y) out.push({ from: p, to: q });
    }
  }
  return out;
}

export function reshapeSources(beforeLoops, afterLoops, sources) {
  const moved = movedCorners(beforeLoops || [], afterLoops || []);
  if (!moved || !moved.length) return null;
  const cur = new Map(sources.map((s) => [s.id, s]));
  const same = (p, c) => Math.hypot(p.x - c.x, p.y - c.y) <= 1e-6 * (1 + Math.abs(c.x) + Math.abs(c.y));
  const changed = new Set();
  for (const { from, to } of moved) {
    let hit = false;
    for (const [id, e] of cur) {
      if (e.type === 'line') {
        let n = e;
        if (same({ x: e.x1, y: e.y1 }, from)) n = { ...n, x1: to.x, y1: to.y };
        if (same({ x: e.x2, y: e.y2 }, from)) n = { ...n, x2: to.x, y2: to.y };
        if (n !== e) { cur.set(id, n); changed.add(id); hit = true; }
      } else if (e.type === 'poly') {
        let any = false;
        const pts = e.pts.map((p) => { if (same(p, from)) { any = true; return { ...p, x: to.x, y: to.y }; } return p; });
        if (any) { cur.set(id, { ...e, pts }); changed.add(id); hit = true; }
      }
    }
    if (!hit) return null;
  }
  return [...changed].map((id) => [id, cur.get(id)]);
}

let installed = false;
export function installHatchGrips() {
  if (installed) return;
  installed = true;
  gripHooks.add({ grips: (e) => hatchGrips(e), gripMove: (e, key, to) => (e?.type === 'hatch' ? hatchGripMove(e, key, to) : null) });
}
installHatchGrips();
