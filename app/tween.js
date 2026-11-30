/* SPDX-License-Identifier: Apache-2.0 */
/**
 * tween.js — TWEEN's drawing side (0.12 DC.131). DOM-free: bin/test-tween-cad.mjs runs it in Node. The engine is the shared
 * cc-nurbs library's tween.js (lib/nurbs, copied to nurbs/ by tools/nurbs/sync.mjs); this file turns drawing objects into cc-nurbs
 * curves and the new curves back into splines.
 *
 *   curveOf(e) → a cc-nurbs curve for a line, arc, circle, polyline (with arcs) or spline, else null
 *   splineOf(c) → { type: 'spline', degree, closed: false, ctrl, knots, weights? } (a cc-nurbs curve in the drawing plane), or null above degree 5
 *   tweenObjects(a, b, count, { match, refit, tol }) → { splines, reversed, deviation, match } | { error: 'type' | 'degree' | <cc-nurbs error code> }
 */
import * as C from './nurbs/curve.js';
import * as V from './nurbs/vec.js';
import { tween } from './nurbs/tween.js';
import { valid } from './spline.js';

const TAU = Math.PI * 2;
const P3 = (p) => [p.x, p.y, 0];

/** A polynomial piece of the (rational) spline on [a, b]: the homogeneous control points of its Bézier form, from p + 1 samples. */
function bezierPiece(e, a, b) {
  const p = e.degree, w = e.weights, k = e.knots, n = e.ctrl.length;
  const hAt = (u) => {   // de Boor on the homogeneous control points
    let s = p; while (s < n - 1 && u >= k[s + 1]) s++;
    const d = [];
    for (let j = 0; j <= p; j++) { const q = e.ctrl[s - p + j], wt = w ? w[s - p + j] : 1; d.push([q.x * wt, q.y * wt, wt]); }
    for (let r = 1; r <= p; r++) for (let j = p; j >= r; j--) {
      const i = s - p + j, den = k[i + p - r + 1] - k[i], al = den === 0 ? 0 : (u - k[i]) / den;
      d[j] = d[j].map((x, c) => (1 - al) * d[j - 1][c] + al * x);
    }
    return d[p];
  };
  const binom = (m, i) => { let r = 1; for (let j = 1; j <= i; j++) r = r * (m - j + 1) / j; return r; };
  const ts = Array.from({ length: p + 1 }, (_, j) => j / p), A = ts.map((t) => Array.from({ length: p + 1 }, (_, i) => binom(p, i) * t ** i * (1 - t) ** (p - i)));
  const H = ts.map((t) => hAt(Math.min(b - 1e-13 * (b - a), a + (b - a) * t)));
  // the last sample is the end of the piece: use the limit from inside the span
  const X = V.solve(A, H);
  if (!X) return null;
  return X.map((r) => [r[0], r[1], 0, r[2]]);   // homogeneous control points (wx, wy, 0, w) of the Bézier piece
}

/**
 * A periodic (closed control polygon) spline as one clamped curve: the Bézier pieces of its knot spans put end to end on the spline's own
 * parameter (the pieces share their end points, a break knot repeated p times), then the break knots removed again. The parameter is not
 * changed, so two such curves blend smoothly (a re-timed piece would put a kink in the tween).
 */
function clampPeriodic(e) {
  const k = e.knots, p = e.degree, n = e.ctrl.length, brk = [];
  const Pw = [];
  for (let i = p; i < n; i++) {
    if (!(k[i + 1] - k[i] > 1e-12)) continue;
    const pc = bezierPiece(e, k[i], k[i + 1]);
    if (!pc) return null;
    if (!brk.length) { brk.push(k[i]); Pw.push(...pc); } else Pw.push(...pc.slice(1));
    brk.push(k[i + 1]);
  }
  const knots = [...Array(p + 1).fill(brk[0])];
  for (const u of brk.slice(1, -1)) for (let j = 0; j < p; j++) knots.push(u);
  knots.push(...Array(p + 1).fill(brk[brk.length - 1]));
  let c = C.fromH(p, knots, Pw);
  const bb = C.bbox(c), size = Math.max(1e-9, V.dist(bb.min, bb.max));
  for (const u of brk.slice(1, -1)) { try { c = C.removeKnot(c, u, p - 1, 1e-10 * size).curve; } catch { /* kept: a kink stays a kink */ } }
  return c;
}

function bulgeArc(a, b, bulge) {
  const cx = b.x - a.x, cy = b.y - a.y, L = Math.hypot(cx, cy);
  if (L < 1e-12) return null;
  if (Math.abs(bulge) < 1e-12) return C.line(P3(a), P3(b));
  const th = 4 * Math.atan(bulge), r = Math.abs(L / (2 * Math.sin(th / 2))), off = (L / 2) / Math.tan(th / 2);
  const ctr = [(a.x + b.x) / 2 - (cy / L) * off, (a.y + b.y) / 2 + (cx / L) * off, 0], a0 = Math.atan2(a.y - ctr[1], a.x - ctr[0]);
  return C.arc(ctr, [1, 0, 0], [0, 1, 0], r, a0, a0 + th);
}

export function curveOf(e) {
  if (!e) return null;
  switch (e.type) {
    case 'line': return Math.hypot(e.x2 - e.x1, e.y2 - e.y1) > 1e-12 ? C.line([e.x1, e.y1, 0], [e.x2, e.y2, 0]) : null;
    case 'arc': { let a1 = e.a1; while (a1 <= e.a0) a1 += TAU; return C.arc([e.cx, e.cy, 0], [1, 0, 0], [0, 1, 0], e.r, e.a0, a1); }
    case 'circle': return e.r > 0 ? C.circle([e.cx, e.cy, 0], [0, 0, 1], e.r) : null;
    case 'poly': {
      const n = e.pts.length, segs = [];
      for (let i = 0; i + 1 < n + (e.closed ? 1 : 0); i++) { const a = e.pts[i], b = e.pts[(i + 1) % n]; const s = bulgeArc(a, b, a.b || 0); if (s) segs.push(s); }
      if (!segs.length) return null;
      return segs.length === 1 ? segs[0] : C.join(segs, 1e-7 * (1 + Math.max(...e.pts.map((q) => Math.abs(q.x) + Math.abs(q.y)))));
    }
    case 'spline': {
      if (!valid(e)) return null;
      if (e.periodic) return clampPeriodic(e);
      return { deg: e.degree, knots: e.knots.slice(), cvs: e.ctrl.map(P3), w: e.weights ? e.weights.slice() : null };
    }
    default: return null;
  }
}

export function splineOf(c) {
  if (!c || c.deg > 5 || c.deg < 1) return null;
  const e = { type: 'spline', degree: c.deg, closed: false, ctrl: c.cvs.map((q) => ({ x: q[0], y: q[1] })), knots: c.knots.slice() };
  if (c.w && c.w.some((x) => Math.abs(x - 1) > 1e-12)) e.weights = c.w.slice();
  return valid(e) ? e : null;
}

export function tweenObjects(a, b, count, { match = 'param', refit = false, tol = 0 } = {}) {
  const ca = curveOf(a), cb = curveOf(b);
  if (!ca || !cb) return { error: 'type' };
  let r;
  try { r = tween(ca, cb, count, { match, refit, tol }); } catch (err) { return { error: err.code || 'type', vars: err.vars }; }
  const splines = r.curves.map(splineOf);
  if (splines.some((s) => !s)) return { error: 'degree' };
  return { splines, reversed: r.reversed, deviation: r.deviation, match: r.match, tol: r.tol };
}
