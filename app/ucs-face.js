/* SPDX-License-Identifier: Apache-2.0 */
/**
 * ucs-face.js — a coordinate system on a flat face of a 3D solid (UCS Face, MW.280). No DOM, no three.js.
 *
 * A frame is { o, x, y, z }: the origin and three unit axes at right angles, right-handed, as [X, Y, Z] arrays. It is kept
 * on a UCS record as `u.frame` (ucs.js), with the record's own { x, y, ang } the frame's shadow on the plan. Frames are in
 * drawing units; the maths is 64-bit throughout.
 *
 *   cleanFrame(f)                 untrusted data → a right-handed orthonormal frame, or null
 *   isPlanFrame(f)                true when the frame lies flat on z = 0 with Z up (a plain 2D UCS says the same)
 *   frameShadow(f)                { x, y, ang } in the plan: the origin's place and the plan direction of X
 *   frameToWorld(f, p) / worldToFrame(f, p)    [u, v, w] in the frame ↔ [X, Y, Z] in the world
 *   turnFrame(f, a)               turned about its own Z (UCS Z)
 *   flipFrame(f, 'x' | 'y')       half a turn about its own X or Y (UCS Face Xflip / Yflip)
 *   outlineOf(tris, n, tol)       a face's triangles → { flat, segs, corners: [{ p, to: [p, p] }] }
 *   frameFromFace(outline, n, click)   origin at the corner nearest the click, X along an edge there, Z = n
 */

const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const mul = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const len = (a) => Math.hypot(a[0], a[1], a[2]);
const unit = (a) => { const l = len(a); return l > 1e-12 ? mul(a, 1 / l) : null; };
/** Axis components that are zero but for rounding are made zero (a box face reads 1, 0, 0; never −0). */
const snap = (a) => a.map((v) => (Math.abs(v) < 1e-12 ? 0 : Math.abs(Math.abs(v) - 1) < 1e-12 ? Math.sign(v) : v));
const triple = (v) => (Array.isArray(v) && v.length === 3 && v.every((n) => typeof n === 'number' && Number.isFinite(n) && Math.abs(n) <= 1e15) ? v : null);

export function cleanFrame(f) {
  if (!f || typeof f !== 'object') return null;
  const o = triple(f.o), x0 = triple(f.x), y0 = triple(f.y);
  if (!o || !x0 || !y0) return null;
  const x = unit(x0);
  if (!x) return null;
  const y = unit(sub(y0, mul(x, dot(x, y0))));
  if (!y) return null;
  return { o: o.map((v) => v + 0), x: snap(x), y: snap(y), z: snap(cross(x, y)) };
}

export const isPlanFrame = (f) => Math.abs(f.o[2]) < 1e-9 && f.z[2] > 1 - 1e-12;

export function frameShadow(f) {
  const ang = Math.hypot(f.x[0], f.x[1]) > 1e-9 ? Math.atan2(f.x[1], f.x[0]) : 0;
  return { x: f.o[0], y: f.o[1], ang: ang < 0 ? ang + Math.PI * 2 : ang };
}

export const frameToWorld = (f, [u, v, w = 0]) => add(f.o, add(mul(f.x, u), add(mul(f.y, v), mul(f.z, w))));
export const worldToFrame = (f, p) => { const d = sub(p, f.o); return [dot(d, f.x), dot(d, f.y), dot(d, f.z)]; };

export function turnFrame(f, a) {
  const c = Math.cos(a), s = Math.sin(a);
  return cleanFrame({ o: f.o, x: add(mul(f.x, c), mul(f.y, s)), y: add(mul(f.x, -s), mul(f.y, c)) });
}

export const flipFrame = (f, axis) => cleanFrame(axis === 'x' ? { o: f.o, x: f.x, y: mul(f.y, -1) } : { o: f.o, x: mul(f.x, -1), y: f.y });

/**
 * The outline of one face given as triangles ([[p, p, p], …]) with normal n: the sides that belong to one triangle only
 * (holes' sides too), and the corners — outline points where the two sides are not in line. `flat` is false when a point
 * lies off the plane by more than `tol` (a curved face).
 */
export function outlineOf(tris, n, tol = 1e-6) {
  const empty = { flat: false, segs: [], corners: [] };
  if (!tris.length) return empty;
  const P0 = tris[0][0], q = tol > 0 ? tol : 1e-9;
  const pts = [], cells = new Map();
  // points within tol of each other are one (neighbouring cells are looked in too)
  const id = (p) => {
    const k = [0, 1, 2].map((i) => Math.floor((p[i] - P0[i]) / (q * 4)));
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (let c = -1; c <= 1; c++) {
      for (const i of cells.get((k[0] + a) + ',' + (k[1] + b) + ',' + (k[2] + c)) || []) if (len(sub(pts[i], p)) <= q) return i;
    }
    const key = k.join(','), list = cells.get(key);
    pts.push(p);
    if (list) list.push(pts.length - 1); else cells.set(key, [pts.length - 1]);
    return pts.length - 1;
  };
  const sides = new Map();
  for (const t of tris) {
    for (const p of t) if (Math.abs(dot(sub(p, P0), n)) > q) return empty;
    const v = t.map(id);
    for (let i = 0; i < 3; i++) {
      const a = v[i], b = v[(i + 1) % 3];
      if (a === b) continue;
      const key = a < b ? a + ':' + b : b + ':' + a, s = sides.get(key);
      if (s) s.n++; else sides.set(key, { a, b, n: 1 });
    }
  }
  const at = new Map(), segs = [];
  for (const s of sides.values()) {
    if (s.n !== 1) continue;
    segs.push([pts[s.a], pts[s.b]]);
    for (const [a, b] of [[s.a, s.b], [s.b, s.a]]) { if (!at.has(a)) at.set(a, []); at.get(a).push(b); }
  }
  const inLine = (i, j, k) => { const u = unit(sub(pts[j], pts[i])), v = unit(sub(pts[k], pts[i])); return !!u && !!v && len(cross(u, v)) < 1e-7 && dot(u, v) < 0; };
  const straight = new Set();
  for (const [i, nb] of at) if (nb.length === 2 && inLine(i, nb[0], nb[1])) straight.add(i);
  const corners = [];
  for (const [i, nb] of at) {
    if (straight.has(i)) continue;
    // each side from the corner runs on past split points to the next corner
    const to = nb.map((j) => {
      let from = i, cur = j;
      for (let guard = 0; straight.has(cur) && guard < at.size; guard++) { const next = at.get(cur).find((x) => x !== from); from = cur; cur = next; }
      return pts[cur];
    });
    corners.push({ p: pts[i], to });
  }
  return { flat: corners.length > 0, segs, corners };
}

/** The distance from p to the side a–b. */
function segDist(p, a, b) {
  const d = sub(b, a), l2 = dot(d, d);
  const s = l2 > 0 ? Math.max(0, Math.min(1, dot(sub(p, a), d) / l2)) : 0;
  return len(sub(p, add(a, mul(d, s))));
}

/**
 * The frame for a face: the origin at the outline corner nearest `click`, Z = the face's normal, X along one of the two
 * sides that meet there — the one that leaves Y pointing into the face, so positive x and y both lie on it. Where neither
 * or both do (an inward corner), the side nearer the click.
 */
export function frameFromFace(outline, n, click) {
  const z = unit(n);
  if (!z || !outline?.corners?.length) return null;
  let best = null, bd = Infinity;
  for (const c of outline.corners) { const d = len(sub(c.p, click)); if (d < bd) { bd = d; best = c; } }
  const dirs = best.to.map((q) => { const d = sub(q, best.p); const u = unit(sub(d, mul(z, dot(d, z)))); return u ? { u, q } : null; }).filter(Boolean);
  if (!dirs.length) return null;
  const into = dirs.filter((a) => dirs.some((b) => b !== a && dot(cross(z, a.u), b.u) > 1e-9));
  let pick = into.length === 1 ? into[0] : null;
  if (!pick) pick = dirs.reduce((a, b) => (segDist(click, best.p, b.q) < segDist(click, best.p, a.q) ? b : a));
  return cleanFrame({ o: best.p, x: pick.u, y: cross(z, pick.u) });
}
