/* SPDX-License-Identifier: Apache-2.0 */
/**
 * curves.js — FX.1270: an ellipse and a spline as cubic Bezier pieces, so a vector file (SVG) can carry them as real curves
 * instead of many short lines. DOM-free. A piece is the stroke primitive { k: 'B', x1, y1, c1x, c1y, c2x, c2y, x2, y2 }
 * (start, two control points, end); geom.js txPrim places it (a Bezier curve survives any affine map).
 *
 *   ellipseBeziers(e)  → prims | null    pieces of at most 90 degrees; within 0.03 % of the true ellipse
 *   splineBeziers(e)   → prims | null    a degree 2 or 3 spline without weights, cut at its knots (Boehm insertion, spline.js insertKnot);
 *                                        null for any other spline (the caller draws its short lines instead)
 */
import { insertKnot, domain, valid } from './spline.js';

const TAU = Math.PI * 2;
const B = (a, c1, c2, b) => ({ k: 'B', x1: a.x, y1: a.y, c1x: c1.x, c1y: c1.y, c2x: c2.x, c2y: c2.y, x2: b.x, y2: b.y });

export function ellipseBeziers(e) {
  if (!e || !Number.isFinite(e.cx) || !Number.isFinite(e.cy) || !Number.isFinite(e.mx) || !Number.isFinite(e.my) || !(e.ratio > 0)) return null;
  const a = Math.hypot(e.mx, e.my), b = a * e.ratio, rot = Math.atan2(e.my, e.mx), co = Math.cos(rot), si = Math.sin(rot);
  let t0 = e.t0 || 0, t1 = e.t1 ?? TAU;
  if (!(t1 - t0 >= TAU - 1e-9)) { while (t1 < t0) t1 += TAU; } else { t0 = 0; t1 = TAU; }
  const n = Math.max(1, Math.ceil((t1 - t0) / (Math.PI / 2) - 1e-9)), d = (t1 - t0) / n, k = (4 / 3) * Math.tan(d / 4);
  const W = (x, y) => ({ x: e.cx + x * co - y * si, y: e.cy + x * si + y * co });
  const out = [];
  for (let i = 0; i < n; i++) {
    const s = t0 + d * i, f = s + d;
    const p0 = [a * Math.cos(s), b * Math.sin(s)], p1 = [a * Math.cos(f), b * Math.sin(f)];
    const v0 = [-a * Math.sin(s), b * Math.cos(s)], v1 = [-a * Math.sin(f), b * Math.cos(f)];
    out.push(B(W(...p0), W(p0[0] + k * v0[0], p0[1] + k * v0[1]), W(p1[0] - k * v1[0], p1[1] - k * v1[1]), W(...p1)));
  }
  return out;
}

export function splineBeziers(e) {
  if (!valid(e) || (e.degree !== 2 && e.degree !== 3)) return null;
  if (e.weights && e.weights.some((w) => Math.abs(w - 1) > 1e-12)) return null;
  const p = e.degree;
  let s = e;
  // every interior knot up to multiplicity p: then each knot span is one Bezier piece
  const [lo, hi] = domain(e);
  const inner = [...new Set(e.knots.filter((u) => u > lo + 1e-12 && u < hi - 1e-12))];
  for (const u of inner) {
    const have = s.knots.filter((x) => Math.abs(x - u) < 1e-12).length;
    for (let i = have; i < p; i++) s = insertKnot(s, u);
  }
  // the clamped ends have multiplicity p + 1; a spline that is not clamped is left to the caller
  const kn = s.knots;
  if (kn.slice(0, p + 1).some((x) => Math.abs(x - lo) > 1e-12) || kn.slice(-(p + 1)).some((x) => Math.abs(x - hi) > 1e-12)) return null;
  const c = s.ctrl, out = [];
  for (let i = 0; i + p < c.length; i += p) {
    if (p === 3) out.push(B(c[i], c[i + 1], c[i + 2], c[i + 3]));
    else {   // a quadratic piece raised to a cubic
      const a = c[i], q = c[i + 1], b = c[i + 2];
      out.push(B(a, { x: a.x + (2 / 3) * (q.x - a.x), y: a.y + (2 / 3) * (q.y - a.y) }, { x: b.x + (2 / 3) * (q.x - b.x), y: b.y + (2 / 3) * (q.y - b.y) }, b));
    }
  }
  return out.length ? out : null;
}
