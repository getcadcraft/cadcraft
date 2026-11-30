/* SPDX-License-Identifier: Apache-2.0 */
/**
 * conic.js — the conic arc (0.12 DC.122). DOM-free: bin/test-conic.mjs runs it in Node.
 *
 * A conic arc is ONE spline object: a rational quadratic Bézier piece, degree 2, three control points (start P0, apex A where the
 * end tangents meet, end P2), clamped knots [0 0 0 1 1 1], weights 1, w, 1. That is an exact conic section, and DWG and DXF save it as a
 * real rational SPLINE any other program opens, so nothing extra is stored: `conicOf` recognises the form in any spline.
 *
 * rho (the "shoulder" number): M is the middle of the chord P0P2, S the point of the curve on the line from M to the apex A;
 * rho = |MS| / |MA|. The shoulder is S = (P0 + 2wA + P2) / (2 + 2w) = M + (A − M) · w / (1 + w), so rho = w / (1 + w) and w = rho / (1 − rho).
 * rho < 0.5 (w < 1) is an ellipse piece, rho = 0.5 (w = 1) a parabola, rho > 0.5 (w > 1) a hyperbola piece.
 *
 *   rhoToW(rho) · wToRho(w) · kindOfW(w) → 'ellipse' | 'parabola' | 'hyperbola'
 *   wThrough(p0, apex, p2, q) → w | null   the weight of the conic through a point q (inside the triangle's span of the curve)
 *   makeConic(p0, apex, p2, { rho, w, through }) → { spline } | { error }   error: 'same' | 'collinear' | 'rho' | 'through'
 *   conicOf(e) → { p0, apex, p2, w, rho, kind, shoulder } | null
 *   withRho(e, rho) / moveConicPoint(e, which, to) → the changed spline ('p0' | 'ap' | 'p2'; keeps rho)
 *   conicGrips(e) → grips (start, apex, end, the shoulder as 'rho') | null · conicGripMove(e, key, to) → the changed spline | null
 */
import { cvSpline, valid } from './spline.js';

export const RHO_MIN = 0.001, RHO_MAX = 0.999;
const EPS = 1e-12;
const P = (p) => ({ x: p.x, y: p.y });
const sub = (a, b) => ({ x: a.x - b.x, y: a.y - b.y });
const cross = (a, b) => a.x * b.y - a.y * b.x;
const dot = (a, b) => a.x * b.x + a.y * b.y;
const len = (a) => Math.hypot(a.x, a.y);

export const rhoToW = (rho) => rho / (1 - rho);
export const wToRho = (w) => w / (1 + w);
export const kindOfW = (w) => (Math.abs(w - 1) < 1e-9 ? 'parabola' : w < 1 ? 'ellipse' : 'hyperbola');

/**
 * The weight of the conic through q. In barycentric coordinates (a, b, c) of q on the triangle P0, A, P2 the curve point at t has
 * (a : b : c) = ((1−t)² : 2wt(1−t) : t²), so b² / (a c) = 4w² and w = b / (2 √(a c)): q must lie where a, b, c are all above zero.
 */
export function wThrough(p0, apex, p2, q) {
  const d = cross(sub(apex, p0), sub(p2, p0));
  if (Math.abs(d) < EPS) return null;
  const b = cross(sub(q, p0), sub(p2, p0)) / d;     // share of the apex
  const c = cross(sub(apex, p0), sub(q, p0)) / d;   // share of P2
  const a = 1 - b - c;
  if (!(a > 1e-9 && b > 1e-9 && c > 1e-9)) return null;
  const w = b / (2 * Math.sqrt(a * c));
  const rho = wToRho(w);
  return rho >= RHO_MIN && rho <= RHO_MAX ? w : null;
}

export function makeConic(p0, apex, p2, { rho = null, w = null, through = null } = {}) {
  const size = Math.max(len(sub(apex, p0)), len(sub(p2, apex)), 1e-9);
  if (len(sub(p2, p0)) < 1e-9 * size) return { error: 'same' };
  if (Math.abs(cross(sub(apex, p0), sub(p2, p0))) < 1e-9 * size * size) return { error: 'collinear' };
  let ww;
  if (through) { ww = wThrough(p0, apex, p2, through); if (ww === null) return { error: 'through' }; }
  else if (w !== null) ww = w;
  else { const r = rho === null ? 0.5 : rho; if (!(r >= RHO_MIN && r <= RHO_MAX)) return { error: 'rho' }; ww = rhoToW(r); }
  if (!(ww > 0) || !Number.isFinite(ww)) return { error: 'rho' };
  const spline = cvSpline([P(p0), P(apex), P(p2)], { degree: 2, weights: [1, ww, 1] });
  return spline ? { spline } : { error: 'collinear' };
}

/** The conic a spline is (degree 2, three control points, clamped, weights 1, w, 1), or null. */
export function conicOf(e) {
  if (!e || e.type !== 'spline' || !valid(e) || e.degree !== 2 || e.ctrl.length !== 3 || e.closed || e.periodic) return null;
  const k = e.knots;
  if (!(k[0] === k[1] && k[1] === k[2] && k[3] === k[4] && k[4] === k[5] && k[3] > k[2])) return null;
  const wt = e.weights || [1, 1, 1];
  if (Math.abs(wt[0] - 1) > 1e-9 || Math.abs(wt[2] - 1) > 1e-9) return null;
  const [p0, apex, p2] = e.ctrl, w = wt[1];
  if (Math.abs(cross(sub(apex, p0), sub(p2, p0))) < 1e-12) return null;
  const rho = wToRho(w), m = { x: (p0.x + p2.x) / 2, y: (p0.y + p2.y) / 2 };
  return { p0, apex, p2, w, rho, kind: kindOfW(w), shoulder: { x: m.x + (apex.x - m.x) * rho, y: m.y + (apex.y - m.y) * rho } };
}

export function withRho(e, rho) {
  const c = conicOf(e);
  if (!c || !(rho >= RHO_MIN && rho <= RHO_MAX)) return e;
  const r = makeConic(c.p0, c.apex, c.p2, { rho });
  return r.spline ? { ...e, ctrl: r.spline.ctrl, knots: r.spline.knots, weights: r.spline.weights } : e;
}

export function moveConicPoint(e, which, to) {
  const c = conicOf(e);
  if (!c) return e;
  const pts = { p0: c.p0, ap: c.apex, p2: c.p2 };
  pts[which] = P(to);
  const r = makeConic(pts.p0, pts.ap, pts.p2, { w: c.w });
  return r.spline ? { ...e, ctrl: r.spline.ctrl, knots: r.spline.knots, weights: r.spline.weights } : e;   // collinear or equal points: the grip does not move it
}

export function conicGrips(e) {
  const c = conicOf(e);
  if (!c) return null;
  return [{ x: c.p0.x, y: c.p0.y, key: 'p0' }, { x: c.apex.x, y: c.apex.y, key: 'ap' }, { x: c.p2.x, y: c.p2.y, key: 'p2' }, { x: c.shoulder.x, y: c.shoulder.y, key: 'rho' }];
}

export function conicGripMove(e, key, to) {
  const c = conicOf(e);
  if (!c) return null;
  if (key === 'rho') {   // along the line from the middle of the chord to the apex
    const m = { x: (c.p0.x + c.p2.x) / 2, y: (c.p0.y + c.p2.y) / 2 }, ma = sub(c.apex, m), l2 = dot(ma, ma);
    if (l2 < EPS) return e;
    const rho = Math.min(RHO_MAX, Math.max(RHO_MIN, dot(sub(to, m), ma) / l2));
    return withRho(e, rho);
  }
  return key === 'p0' || key === 'ap' || key === 'p2' ? moveConicPoint(e, key, to) : null;
}
