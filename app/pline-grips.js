/* SPDX-License-Identifier: Apache-2.0 */
/**
 * pline-grips.js — grips on a polyline's sides and ends (0.14 MW.191). DOM-free; every function returns a new entity.
 * Loading this file gives geom.js its polyline grips (geom.polyGrip); objects with grips of their own (walls, add-on
 * objects) answer first through gripHooks and never get here.
 *
 *   plineGrips(e)               [{ x, y, key, pl }]: 'v<i>' a vertex, then 'm<i>' the middle of segment i (drawn as a bar);
 *                               no middle grips above MAX_MIDDLE vertices
 *   plineGripMove(e, key, to)   a middle grip dragged: a straight side moves parallel to itself, an arc takes `to` on it
 *   gripModes(e, key)           what this grip can do, the plain drag ('stretch') first
 *   applyGrip(e, key, mode, p)  { e } | { why, min? }: the entity after `mode` with the pointer at p
 *   typedValue(e, key, mode)    'radius' | 'length' | null: what a typed number means for this grip
 *   applyTyped(e, key, mode, v, p)  { e } | { why, min? }
 *
 * A polyline's widths (sw, ew on a vertex are those of the segment that starts there), closed flag, elevation and layer
 * are carried over.
 */
import { polyGrip, bulgeArc, TAU } from './geom.js';

/** Above this many vertices a polyline shows its vertex grips only. */
export const MAX_MIDDLE = 500;
/** A neighbor this close to parallel with the moved side cannot be slid along: its corner moves with the side (sin 1°). */
const PARALLEL = Math.sin(Math.PI / 180);
const FLAT = 1e-12;   // a bulge under this is a straight segment (as geom.polyPrims reads it)
const TINY = 1e-9;

const len = (a, b) => Math.hypot(b.x - a.x, b.y - a.y);
const eps = (a, b) => TINY * Math.max(1, Math.abs(a.x), Math.abs(a.y), Math.abs(b.x), Math.abs(b.y)) * 1e-3 + 1e-12;
const same = (a, b) => len(a, b) <= eps(a, b);
const mod = (a) => ((a % TAU) + TAU) % TAU;

export const segCount = (e) => (e.closed ? e.pts.length : e.pts.length - 1);
const next = (e, i) => (i + 1) % e.pts.length;
export const isArcSeg = (e, i) => Math.abs(e.pts[i].b || 0) > FLAT && !same(e.pts[i], e.pts[next(e, i)]);
const isEnd = (e, i) => !e.closed && (i === 0 || i === e.pts.length - 1);

/** The middle of segment i: half way along the line or the arc. */
export function segMiddle(e, i) {
  const a = e.pts[i], c = e.pts[next(e, i)], b = isArcSeg(e, i) ? a.b : 0;
  return { x: (a.x + c.x) / 2 + (c.y - a.y) * b / 2, y: (a.y + c.y) / 2 - (c.x - a.x) * b / 2 };
}

export function segRadius(e, i) { return isArcSeg(e, i) ? bulgeArc(e.pts[i], e.pts[next(e, i)], e.pts[i].b).r : null; }

export function plineGrips(e) {
  const out = e.pts.map((p, i) => ({ x: p.x, y: p.y, key: 'v' + i, pl: 1 }));
  if (e.pts.length > MAX_MIDDLE) return out;
  for (let i = 0; i < segCount(e); i++) {
    const a = e.pts[i], b = e.pts[next(e, i)];
    if (same(a, b)) continue;
    out.push({ ...segMiddle(e, i), key: 'm' + i, pl: 1, bar: Math.atan2(b.y - a.y, b.x - a.x) });   // the bar lies along the side
  }
  return out;
}

const withPts = (e, pts) => ({ ...e, pts });
const setPt = (e, changes) => withPts(e, e.pts.map((p, i) => (changes[i] ? { ...p, ...changes[i] } : p)));

/** A straight side i moved sideways so that its line passes through `to`; each end slides along its straight neighbor. */
export function offsetSegment(e, i, to) {
  const n = e.pts.length, j = next(e, i), a = e.pts[i], b = e.pts[j], L = len(a, b);
  if (!(L > 0)) return e;
  const nx = -(b.y - a.y) / L, ny = (b.x - a.x) / L;
  const d = (to.x - a.x) * nx + (to.y - a.y) * ny;
  if (!Number.isFinite(d) || d === 0) return e;
  /** Where the corner `v` goes: far = the neighbor's other vertex, arc = the neighbor is an arc (it keeps its bulge). */
  const corner = (v, far, arc) => {
    if (far && !arc) {
      const l = len(far, v);
      if (l > 0) {
        const ux = (v.x - far.x) / l, uy = (v.y - far.y) / l, s = ux * nx + uy * ny;
        if (Math.abs(s) >= PARALLEL) return { x: v.x + ux * d / s, y: v.y + uy * d / s };
      }
    }
    return { x: v.x + nx * d, y: v.y + ny * d };
  };
  const hasPrev = e.closed || i > 0, hasNext = e.closed || j < n - 1;
  const pi = (i - 1 + n) % n, k = (j + 1) % n;
  return setPt(e, {
    [i]: corner(a, hasPrev ? e.pts[pi] : null, hasPrev && isArcSeg(e, pi)),
    [j]: corner(b, hasNext ? e.pts[k] : null, hasNext && isArcSeg(e, j)),
  });
}

/** The bulge of the arc from a to b that passes through p; null when no arc does (p on the line beyond an end, or on an end). */
export function bulgeThrough(a, b, p) {
  const ax = a.x - p.x, ay = a.y - p.y, bx = b.x - p.x, by = b.y - p.y;
  const cr = ax * by - ay * bx, dot = ax * bx + ay * by, ll = Math.hypot(ax, ay) * Math.hypot(bx, by);
  if (!(ll > 0)) return null;
  const den = ll - dot;   // |bulge| = sin φ / (1 − cos φ), φ = the angle a–p–b
  if (!(den > ll * 1e-6)) return null;
  const v = -cr / den;
  return Number.isFinite(v) ? v : null;
}

export function arcThrough(e, i, p) {
  const b = bulgeThrough(e.pts[i], e.pts[next(e, i)], p);
  return b === null ? e : setPt(e, { [i]: { b: Math.abs(b) > FLAT ? b : 0 } });
}

/**
 * Segment i with radius r between the same ends: it bulges to the side it bulged to (or, for a straight side, the side of
 * p) and stays under or over a half circle as it was. → { e } | { why: 'radius', min } when r is under half the chord.
 */
export function withRadius(e, i, r, p) {
  const a = e.pts[i], c = e.pts[next(e, i)], h = len(a, c) / 2;
  if (!(h > 0) || !Number.isFinite(r) || !(r >= h * (1 - 1e-12))) return { why: 'radius', min: h };
  let side = 1, major = false;
  if (isArcSeg(e, i)) { side = Math.sign(a.b); major = Math.abs(a.b) > 1 + 1e-12; }
  else if (p) side = (c.x - a.x) * (p.y - a.y) - (c.y - a.y) * (p.x - a.x) > 0 ? -1 : 1;
  const q = Math.sqrt(Math.max(0, (r - h) * (r + h)));
  return { e: setPt(e, { [i]: { b: side * (major ? (r + q) / h : h / (r + q)) } }) };
}

/** A new vertex in segment i: at p on a straight side, at the nearest point of the arc on a curved one (same circle). */
export function addVertex(e, i, p) {
  const j = next(e, i), a = e.pts[i], c = e.pts[j];
  let x = p.x, y = p.y, t, b1 = 0, b2 = 0;
  if (isArcSeg(e, i)) {
    const g = bulgeArc(a, c, a.b), s = Math.sign(a.b), sweep = 4 * Math.atan(Math.abs(a.b));
    const from = Math.atan2(a.y - g.cy, a.x - g.cx), at = mod(s * (Math.atan2(p.y - g.cy, p.x - g.cx) - from));
    if (!(at > 1e-9 && at < sweep - 1e-9)) return { why: 'outside' };
    t = at / sweep;
    x = g.cx + g.r * Math.cos(from + s * at); y = g.cy + g.r * Math.sin(from + s * at);
    b1 = s * Math.tan(at / 4); b2 = s * Math.tan((sweep - at) / 4);
  } else {
    const L = len(a, c);
    t = L > 0 ? Math.min(1, Math.max(0, ((p.x - a.x) * (c.x - a.x) + (p.y - a.y) * (c.y - a.y)) / (L * L))) : 0.5;
  }
  const at = { x, y };
  if (same(at, a) || same(at, c)) return { why: 'onvertex' };
  const first = { ...a, b: b1 }, added = { x, y, b: b2 };
  if (a.z !== undefined) added.z = a.z;
  // a tapering segment: the new vertex takes the width at that point of the taper
  if (a.sw !== undefined || a.ew !== undefined) {
    const sw = a.sw ?? e.w ?? 0, ew = a.ew ?? e.w ?? 0, mid = sw + (ew - sw) * t;
    first.sw = sw; first.ew = mid; added.sw = mid; added.ew = ew;
  }
  const pts = e.pts.slice();
  pts.splice(i, 1, first, added);
  return { e: withPts(e, pts) };
}

/** Vertex i taken out; the two sides that met there become one straight side. */
export function removeVertex(e, i) {
  const n = e.pts.length;
  if (e.closed && n <= 3) return { why: 'closed' };
  if (!e.closed && n <= 2) return { why: 'open' };
  const pts = e.pts.slice();
  if (e.closed || i > 0) {
    const k = (i - 1 + n) % n, gone = e.pts[i], prev = { ...pts[k], b: 0 };
    if ((e.closed || i < n - 1) && (prev.sw !== undefined || gone.ew !== undefined)) prev.ew = gone.ew ?? e.w ?? 0;
    pts[k] = prev;
  }
  pts.splice(i, 1);
  return { e: withPts(e, pts) };
}

/** An open polyline's end i, seen from the vertex next to it: the anchor and the bulge from the anchor to the end. */
function endOf(e, i) {
  const n = e.pts.length, j = i === 0 ? 1 : n - 2;
  const A = e.pts[j], E = e.pts[i], bulge = i === 0 ? -(e.pts[0].b || 0) : (e.pts[j].b || 0);
  return { j, A, E, b: Math.abs(bulge) > FLAT && !same(A, E) ? bulge : 0 };
}
const setEnd = (e, i, j, p, b) => setPt(e, i === 0 ? { 0: { x: p.x, y: p.y, b: -b || 0 } } : { [i]: { x: p.x, y: p.y }, [j]: { b } });

/**
 * End i of an open polyline drawn out or in along its last segment: the line's own direction, or the arc's own circle.
 * how = { by: length to add (negative shortens) } or { to: the pointer }. → { e } | { why: 'short' | 'full' | 'zero' }
 */
export function lengthenEnd(e, i, how) {
  const { j, A, E, b } = endOf(e, i);
  const chord = len(A, E);
  if (!(chord > 0)) return { why: 'zero' };
  if (!b) {
    const ux = (E.x - A.x) / chord, uy = (E.y - A.y) / chord;
    const L = how.to ? (how.to.x - A.x) * ux + (how.to.y - A.y) * uy : chord + how.by;
    if (!(L > chord * 1e-9)) return { why: 'short' };
    return { e: setEnd(e, i, j, { x: A.x + ux * L, y: A.y + uy * L }, 0) };
  }
  const g = bulgeArc(A, E, b), s = Math.sign(b), sweep = 4 * Math.atan(Math.abs(b));
  const from = Math.atan2(A.y - g.cy, A.x - g.cx);
  const nu = how.to ? mod(s * (Math.atan2(how.to.y - g.cy, how.to.x - g.cx) - from)) : sweep + how.by / g.r;
  if (!(nu > 1e-6)) return { why: 'short' };
  if (!(nu < TAU - 1e-3)) return { why: 'full' };
  const p = { x: g.cx + g.r * Math.cos(from + s * nu), y: g.cy + g.r * Math.sin(from + s * nu) };
  return { e: setEnd(e, i, j, p, s * Math.tan(nu / 4)) };
}

const parse = (key) => ({ kind: String(key)[0], i: +String(key).slice(1) });
/** The segment a vertex's "Add vertex" splits: the one after it, or the last one for the end of an open polyline. */
const segOfVertex = (e, i) => (!e.closed && i === e.pts.length - 1 ? i - 1 : i);

export function gripModes(e, key) {
  const { kind, i } = parse(key);
  if (kind === 'm') return ['stretch', 'addv', isArcSeg(e, i) ? 'toline' : 'toarc'];
  if (kind === 'v') return isEnd(e, i) ? ['stretch', 'lengthen', 'addv', 'removev'] : ['stretch', 'addv', 'removev'];
  return [];
}

export function plineGripMove(e, key, to) {
  const { kind, i } = parse(key);
  if (kind !== 'm' || !(i >= 0 && i < segCount(e))) return e;
  return isArcSeg(e, i) ? arcThrough(e, i, to) : offsetSegment(e, i, to);
}

export function applyGrip(e, key, mode, p) {
  const { kind, i } = parse(key);
  if (mode === 'lengthen') return lengthenEnd(e, i, { to: p });
  if (mode === 'removev') return removeVertex(e, i);
  if (mode === 'addv') return addVertex(e, kind === 'm' ? i : segOfVertex(e, i), p);
  if (mode === 'toline') return { e: setPt(e, { [i]: { b: 0 } }) };
  if (mode === 'toarc') return { e: arcThrough(e, i, p) };
  if (kind === 'm') return { e: plineGripMove(e, key, p) };
  return { e: setPt(e, { [i]: { x: p.x, y: p.y } }) };
}

export function typedValue(e, key, mode = 'stretch') {
  const { kind, i } = parse(key);
  if (mode === 'lengthen') return 'length';
  if (kind === 'm' && (mode === 'toarc' || (mode === 'stretch' && isArcSeg(e, i)))) return 'radius';
  return null;
}

export function applyTyped(e, key, mode, v, p) {
  const { i } = parse(key);
  return typedValue(e, key, mode) === 'length' ? lengthenEnd(e, i, { by: v }) : withRadius(e, i, v, p);
}

polyGrip.grips = plineGrips;
polyGrip.move = plineGripMove;
