/* SPDX-License-Identifier: Apache-2.0 */
/**
 * splarcs.js — a spline as a polyline of arcs (0.12 ORS2.4). DOM-free: bin/test-splarcs.mjs runs it in Node.
 *
 * SPLINEDIT › Convert to polyline and PEDIT on a spline give a polyline with bulges (arc segments) instead of many short lines when
 * PLINECONVERTMODE is 1. Each piece of the curve is replaced by a biarc: two circular arcs that leave the piece's first point along the
 * curve's tangent, arrive at its last point along the curve's tangent and meet each other with one common tangent (so the polyline is
 * tangent-continuous inside a piece and, because neighbouring pieces use the same curve tangent at the shared point, across pieces).
 * A piece is split in two until its biarc stays within the tolerance of the true curve (checked at 31 points of the piece against 85 % of the tolerance; `deviation` measures both ways with dense samples). The biarc is the one whose joint lies midway between the two tangent-line points (equal tangent lengths d, from
 * |V − d(T0 + T1)| = 2d where V is the chord): 2(1 − T0·T1) d² + 2 (V·(T0+T1)) d − V·V = 0.
 *
 *   splineToArcs(e, { tol, maxDepth }) → { segs: [{ a, b, bulge }], closed, tol, atLimit }     segments end to end
 *   segsToPts(segs, closed)            → [{ x, y, b }]                                         the polyline vertices (poly entity `pts`)
 *   deviation(e, segs)                 → { max, curveToArcs, arcsToCurve }                     measured both ways (dense samples)
 *   distToSeg(p, a, b, bulge)          → distance from a point to a line or arc segment
 *   segTangents(seg)                   → { start, end }                                        unit tangent directions
 *   defaultTol(e)                      → a tolerance when none is given (0.01 % of the spline's size, never below 1e-9)
 */
import { domain, pointAt, valid } from './spline.js';

const EPS = 1e-12;
const P = (x, y) => ({ x, y });
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const unit = (v) => { const L = Math.hypot(v.x, v.y); return L > EPS ? P(v.x / L, v.y / L) : null; };
const cross = (a, b) => a.x * b.y - a.y * b.x;
const dot = (a, b) => a.x * b.x + a.y * b.y;
const SAMPLES = 32;
const MARGIN = 0.85;   // a piece is kept when its worst sampled distance is within this share of the tolerance (the arcs are also checked between samples in deviation())

/** Knot spans with some length. */
function spans(e) {
  const k = e.knots, p = e.degree, n = e.ctrl.length, out = [];
  for (let i = p; i < n; i++) if (k[i + 1] - k[i] > EPS) out.push([k[i], k[i + 1]]);
  return out;
}

export function defaultTol(e) {
  const xs = e.ctrl.map((q) => q.x), ys = e.ctrl.map((q) => q.y);
  const size = Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys), 1e-9);
  return Math.max(size * 1e-4, 1e-9);
}

/** Unit tangent of the curve at u, one-sided inside [lo, hi] (three-point formula): dir +1 looks forward, -1 backward. */
function tangentAt(e, u, dir, h) {
  const f0 = pointAt(e, u), f1 = pointAt(e, u + dir * h), f2 = pointAt(e, u + dir * 2 * h);
  const d = P(dir * (-3 * f0.x + 4 * f1.x - f2.x), dir * (-3 * f0.y + 4 * f1.y - f2.y));
  return unit(d);
}

function bulgeOf(tangent, from, to) {   // arc from `from` to `to` leaving along `tangent`: tan(θ/2), θ = angle from the tangent to the chord
  const c = P(to.x - from.x, to.y - from.y);
  const th = Math.atan2(cross(tangent, c), dot(tangent, c));
  if (Math.abs(th) > Math.PI * 0.97) return null;
  const b = Math.tan(th / 2);
  return Math.abs(b) < 1e-10 ? 0 : b;
}

/** Biarc from P0 (unit tangent T0) to P1 (unit tangent T1): [{ a, b, bulge }, { a, b, bulge }] or null. */
export function biarc(P0, T0, P1, T1) {
  const V = P(P1.x - P0.x, P1.y - P0.y), VV = dot(V, V);
  if (VV < EPS) return null;
  const t = P(T0.x + T1.x, T0.y + T1.y), k = 1 - dot(T0, T1), Vt = dot(V, t);
  let d;
  if (k < 1e-12) { if (Vt <= EPS) return null; d = VV / (2 * Vt); }
  else { const disc = Vt * Vt + 2 * k * VV; d = (-Vt + Math.sqrt(disc)) / (2 * k); }
  if (!(d > 0) || !Number.isFinite(d)) return null;
  const Q0 = P(P0.x + d * T0.x, P0.y + d * T0.y), Q1 = P(P1.x - d * T1.x, P1.y - d * T1.y);
  const J = P((Q0.x + Q1.x) / 2, (Q0.y + Q1.y) / 2);
  const b1 = bulgeOf(T0, P0, J);
  // the second arc arrives along T1: seen from the end, it leaves along −T1 towards J, and a reversed arc has the opposite bulge sign
  const b2r = bulgeOf(P(-T1.x, -T1.y), P1, J);
  if (b1 === null || b2r === null) return null;
  return [{ a: P0, b: J, bulge: b1 }, { a: J, b: P1, bulge: -b2r }];
}

export function distToSeg(p, a, b, bulge) {
  const cx = b.x - a.x, cy = b.y - a.y, L = Math.hypot(cx, cy);
  if (L < EPS) return dist(p, a);
  if (Math.abs(bulge) < 1e-12) {
    const t = Math.max(0, Math.min(1, ((p.x - a.x) * cx + (p.y - a.y) * cy) / (L * L)));
    return Math.hypot(p.x - (a.x + t * cx), p.y - (a.y + t * cy));
  }
  const th = 4 * Math.atan(bulge), r = Math.abs(L / (2 * Math.sin(th / 2)));
  const off = (L / 2) / Math.tan(th / 2);
  const ctr = P((a.x + b.x) / 2 - (cy / L) * off, (a.y + b.y) / 2 + (cx / L) * off);
  const a0 = Math.atan2(a.y - ctr.y, a.x - ctr.x), ap = Math.atan2(p.y - ctr.y, p.x - ctr.x);
  const TAU = Math.PI * 2, norm = (x) => ((x % TAU) + TAU) % TAU;
  const inside = th > 0 ? norm(ap - a0) <= th : norm(a0 - ap) <= -th;
  return inside ? Math.abs(dist(p, ctr) - r) : Math.min(dist(p, a), dist(p, b));
}

export function segTangents(seg) {
  const c = unit(P(seg.b.x - seg.a.x, seg.b.y - seg.a.y)) || P(1, 0);
  const th = 4 * Math.atan(seg.bulge || 0), rot = (v, a) => P(v.x * Math.cos(a) - v.y * Math.sin(a), v.x * Math.sin(a) + v.y * Math.cos(a));
  return { start: rot(c, -th / 2), end: rot(c, th / 2) };
}

export function splineToArcs(e, { tol = 0, maxDepth = 16 } = {}) {
  if (!valid(e)) return { segs: [], closed: !!e?.closed, tol: 0, atLimit: false };
  const eps = tol > 0 ? tol : defaultTol(e);
  const segs = [];
  let atLimit = false;
  const piece = (u0, u1, depth) => {
    const A = pointAt(e, u0), B = pointAt(e, u1), h = (u1 - u0) * 1e-5;
    const T0 = tangentAt(e, u0, 1, h), T1 = tangentAt(e, u1, -1, h);
    let pair = null;
    if (T0 && T1) pair = biarc(A, T0, B, T1);
    if (pair) {
      let worst = 0;
      for (let i = 1; i < SAMPLES && worst <= eps * MARGIN; i++) {
        const q = pointAt(e, u0 + (u1 - u0) * i / SAMPLES);
        worst = Math.max(worst, Math.min(distToSeg(q, pair[0].a, pair[0].b, pair[0].bulge), distToSeg(q, pair[1].a, pair[1].b, pair[1].bulge)));
      }
      if (worst <= eps * MARGIN) { for (const s of pair) if (dist(s.a, s.b) > EPS) segs.push(s); return; }
    }
    if (depth >= maxDepth) {   // cannot get closer: a straight segment, said so
      atLimit = true;
      if (dist(A, B) > EPS) segs.push({ a: A, b: B, bulge: 0 });
      return;
    }
    const m = (u0 + u1) / 2;
    piece(u0, m, depth + 1); piece(m, u1, depth + 1);
  };
  for (const [a, b] of spans(e)) piece(a, b, 0);
  // the joins are the same points: make them exactly equal
  for (let i = 1; i < segs.length; i++) segs[i].a = segs[i - 1].b;
  return { segs, closed: !!e.closed, tol: eps, atLimit };
}

export function segsToPts(segs, closed = false) {
  if (!segs.length) return [];
  const pts = segs.map((s) => ({ x: s.a.x, y: s.a.y, b: s.bulge || 0 }));
  const last = segs[segs.length - 1].b;
  if (!(closed && dist(last, segs[0].a) < 1e-9)) pts.push({ x: last.x, y: last.y, b: 0 });
  return pts;
}

/** How far the arcs are from the curve and the curve from the arcs (dense samples, 64 per segment and 200 per knot span). */
export function deviation(e, segs) {
  let curveToArcs = 0, arcsToCurve = 0;
  const dense = [];
  for (const [a, b] of spans(e)) for (let i = 0; i <= 200; i++) dense.push(pointAt(e, a + (b - a) * i / 200));
  for (const q of dense) { let m = Infinity; for (const s of segs) { const d = distToSeg(q, s.a, s.b, s.bulge); if (d < m) m = d; } if (m > curveToArcs) curveToArcs = m; }
  // distance from a point to the TRUE curve: the nearest dense sample, then a golden-section search on its two neighbouring parameter steps
  const us = [];
  let step = 0;
  for (const [a, b] of spans(e)) { step = Math.max(step, (b - a) / 200); for (let i = 0; i <= 200; i++) us.push(a + (b - a) * i / 200); }
  const dd = (p) => {
    let bi = 0, bd = Infinity;
    for (let i = 0; i < dense.length; i++) { const d = dist(p, dense[i]); if (d < bd) { bd = d; bi = i; } }
    const u = us[bi], [d0, d1] = domain(e);   // the bracket may cross a knot: the nearest sample can be on the far side of it
    let lo = Math.max(d0, u - step), hi = Math.min(d1, u + step);
    const f = (x) => dist(p, pointAt(e, x));
    for (let it = 0; it < 60; it++) { const m1 = lo + (hi - lo) / 3, m2 = hi - (hi - lo) / 3; if (f(m1) < f(m2)) hi = m2; else lo = m1; }
    return Math.min(bd, f((lo + hi) / 2));
  };
  for (const s of segs) {
    const L = dist(s.a, s.b);
    for (let i = 0; i <= 64; i++) {
      const f = i / 64; let p;
      if (Math.abs(s.bulge) < 1e-12) p = P(s.a.x + (s.b.x - s.a.x) * f, s.a.y + (s.b.y - s.a.y) * f);
      else {
        const th = 4 * Math.atan(s.bulge), off = (L / 2) / Math.tan(th / 2), cy = s.b.y - s.a.y, cx = s.b.x - s.a.x;
        const ctr = P((s.a.x + s.b.x) / 2 - (cy / L) * off, (s.a.y + s.b.y) / 2 + (cx / L) * off), a0 = Math.atan2(s.a.y - ctr.y, s.a.x - ctr.x), r = dist(s.a, ctr);
        p = P(ctr.x + r * Math.cos(a0 + th * f), ctr.y + r * Math.sin(a0 + th * f));
      }
      const d = dd(p);
      if (d > arcsToCurve) arcsToCurve = d;
    }
  }
  return { max: Math.max(curveToArcs, arcsToCurve), curveToArcs, arcsToCurve };
}
