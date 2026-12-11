/* SPDX-License-Identifier: Apache-2.0 */
/* i18n-ignore-file: the error text is the language's own (routines catch it), not UI. */
/**
 * curve.js — the geometry behind LISP's curve functions, vlax-curve-… (MW.173). DOM-free; host-cad.js calls curveCall()
 * on the page side (one host call per function), vla.js registers the names in the interpreter.
 *
 *   curveOf(e)                  a CadCraft object as a parametric curve, or null when it is not one
 *   curveCall(e, op, args)      one vlax-curve- function: a number, a point [x, y, z], true / false, null (nil) or { error }
 *
 * The parameter of each kind is what routines count on:
 *   line      0 … its length                          arc       its angle, start … end (end > start), radians
 *   circle    0 … 2π                                  ellipse   its own parameter angle, start … end
 *   polyline  the vertex number: 0 … segments, the fraction being the share of that segment's length
 *   spline    its knot parameter, first … last
 *
 * Distances on ellipses and splines use the same chords as MEASURE and DIVIDE (draft-small.js walker), so a mark placed
 * by a routine lands where those commands put one. Points are world coordinates; an object's elevation is its z. (Objects
 * drawn in a turned coordinate system are put into the plan when the file is read, ocs.js, so they are world already.)
 */
import { TAU, arcRange, normAngle, polyPrims, primLength, ellipsePoints, entityArea } from '../geom.js';
import { walker } from '../draft-small.js';
import { sampled, pointAt as splinePoint, domain, valid as splineValid } from '../spline.js';

export const NOT_A_CURVE = 'Automation Error. Not applicable';

const nz = (v) => (v === 0 ? 0 : v);   // never -0.0 in a routine's list
const P = (x, y, z = 0) => [nz(x), nz(y), nz(z)];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
const ZERO = () => [0, 0, 0];

/** Index of the last entry of an ascending list that is <= v (0 when all are above). */
function lastAtOrBelow(list, v) {
  let lo = 0, hi = list.length - 1;
  while (lo < hi) { const mid = (lo + hi + 1) >> 1; if (list[mid] <= v) lo = mid; else hi = mid - 1; }
  return lo;
}

// ---------------------------------------------------------------------------
// the kinds. Each gives: t0, t1, length, closed, periodic, point(t), d1(t), d2(t), distAt(t), paramAt(s),
// closest(p, extend) → { t, pt, d }, area(), and optionally pointAtDist(s).

function lineCurve(e) {
  const a = [e.x1, e.y1, e.z1 ?? e.z ?? 0], b = [e.x2, e.y2, e.z2 ?? e.z ?? 0];
  const L = dist(a, b), u = L > 0 ? [(b[0] - a[0]) / L, (b[1] - a[1]) / L, (b[2] - a[2]) / L] : ZERO();
  const point = (s) => P(a[0] + u[0] * s, a[1] + u[1] * s, a[2] + u[2] * s);
  return {
    t0: 0, t1: L, length: L, closed: false, periodic: false, point,
    d1: () => P(...u), d2: ZERO, distAt: (t) => t, paramAt: (s) => s, area: () => 0,
    ends: [a, b], sloped: a[2] !== b[2],
    closest(p, extend) {
      let t = dot(sub(p, a), u);
      if (!extend) t = clamp(t, 0, L);
      const pt = point(t);
      return { t, pt, d: dist(pt, p) };
    },
  };
}

/** Circle and arc: the parameter is the angle. */
function roundCurve(e) {
  const full = e.type === 'circle';
  const [t0, t1] = full ? [0, TAU] : arcRange(e.a0, e.a1);
  const { cx, cy, r } = e, z = e.z || 0;
  const point = (t) => P(cx + r * Math.cos(t), cy + r * Math.sin(t), z);
  return {
    t0, t1, length: r * (t1 - t0), closed: full, periodic: full, point,
    d1: (t) => P(-r * Math.sin(t), r * Math.cos(t)), d2: (t) => P(-r * Math.cos(t), -r * Math.sin(t)),
    distAt: (t) => r * (t - t0), paramAt: (s) => t0 + s / r,
    area: () => (full ? Math.PI * r * r : r * r * ((t1 - t0) - Math.sin(t1 - t0)) / 2),
    closest(p, extend) {
      const dx = p[0] - cx, dy = p[1] - cy;
      let t = dx === 0 && dy === 0 ? t0 : t0 + normAngle(Math.atan2(dy, dx) - t0);
      if (full && TAU - t < 1e-12) t = 0;
      if (!extend && !full && t > t1) t = dist(point(t0), p) <= dist(point(t1), p) ? t0 : t1;
      const pt = point(t);
      return { t, pt, d: dist(pt, p) };
    },
  };
}

function polyCurve(e) {
  if (!Array.isArray(e.pts) || e.pts.length < 2) return null;
  const segs = polyPrims(e), n = segs.length, z = e.z || 0;
  const len = segs.map(primLength), s0 = [0];
  for (let i = 0; i < n; i++) s0.push(s0[i] + len[i]);
  const L = s0[n];
  /** Segment i at fraction u (0 … 1, or outside it on an extended end segment). */
  const at = (i, u) => {
    const p = segs[i];
    if (p.k === 'L') return P(p.x1 + (p.x2 - p.x1) * u, p.y1 + (p.y2 - p.y1) * u, z);
    const a = p.rev ? p.a1 - (p.a1 - p.a0) * u : p.a0 + (p.a1 - p.a0) * u;
    return P(p.cx + p.r * Math.cos(a), p.cy + p.r * Math.sin(a), z);
  };
  const split = (t) => { const i = Math.min(n - 1, Math.max(0, Math.floor(t))); return [i, t - i]; };
  const deriv = (t, order) => {
    const [i, u] = split(t), p = segs[i];
    if (p.k === 'L') return order === 1 ? P(p.x2 - p.x1, p.y2 - p.y1) : ZERO();
    const w = (p.rev ? -1 : 1) * (p.a1 - p.a0), a = (p.rev ? p.a1 : p.a0) + w * u;
    return order === 1 ? P(-p.r * w * Math.sin(a), p.r * w * Math.cos(a)) : P(-p.r * w * w * Math.cos(a), -p.r * w * w * Math.sin(a));
  };
  /** The nearest place on segment i; `back` / `on` let it run past its start / end (a line without end, an arc's circle). */
  const nearestOn = (i, q, back, on) => {
    const p = segs[i];
    let u;
    if (p.k === 'L') {
      const dx = p.x2 - p.x1, dy = p.y2 - p.y1, l2 = dx * dx + dy * dy;
      u = l2 > 0 ? ((q[0] - p.x1) * dx + (q[1] - p.y1) * dy) / l2 : 0;
      if (!back && u < 0) u = 0;
      if (!on && u > 1) u = 1;
    } else {
      const sweep = p.a1 - p.a0, ang = Math.atan2(q[1] - p.cy, q[0] - p.cx);
      let k = normAngle(p.rev ? p.a1 - ang : ang - p.a0);   // how far round from the segment's start, in its direction
      if (TAU - k < 1e-12) k = 0;
      u = k / sweep;
      if (u > 1) {
        const before = u - TAU / sweep;
        if (back && !on) u = before;
        else if (!back && !on) u = dist(at(i, 0), q) <= dist(at(i, 1), q) ? 0 : 1;
        else if (back && on) u = Math.abs(before) < u - 1 ? before : u;
      }
    }
    const pt = at(i, u);
    return { t: i + u, pt, d: dist(pt, q) };
  };
  return {
    t0: 0, t1: n, length: L, closed: !!e.closed, periodic: false,
    point: (t) => { const [i, u] = split(t); return at(i, u); },
    d1: (t) => deriv(t, 1), d2: (t) => deriv(t, 2),
    distAt: (t) => { const [i, u] = split(t); return s0[i] + len[i] * u; },
    paramAt(s) {
      if (s >= L) return n;
      let i = Math.min(n - 1, lastAtOrBelow(s0, s));
      while (i < n - 1 && !(len[i] > 0)) i++;
      const t = i + (len[i] > 0 ? (s - s0[i]) / len[i] : 0);
      return Math.abs(t - Math.round(t)) < 1e-12 ? Math.round(t) : t;
    },
    area() {
      // measured from the first vertex, so survey-sized coordinates keep their digits
      const o = e.pts[0];
      return entityArea({ ...e, pts: e.pts.map((q) => ({ ...q, x: q.x - o.x, y: q.y - o.y })) })?.area ?? 0;
    },
    closest(q, extend) {
      let best = null;
      for (let i = 0; i < n; i++) {
        const c = nearestOn(i, q, extend && !e.closed && i === 0, extend && !e.closed && i === n - 1);
        if (!best || c.d < best.d - 1e-12 * (1 + best.d)) best = c;   // a tie keeps the earlier place
      }
      return best;
    },
  };
}

/** The nearest place of a smooth curve: every dip of the sampled distances, refined to full precision. */
function nearestSmooth(c, q, ts) {
  const f = (t) => { const d = sub(c.point(t), q); return dot(d, d); };
  const v = ts.map(f);
  let best = { t: ts[0], f: v[0] };
  const G = (Math.sqrt(5) - 1) / 2;
  for (let i = 0; i < ts.length; i++) {
    if (v[i] < best.f) best = { t: ts[i], f: v[i] };
    if ((i > 0 && v[i] > v[i - 1]) || (i < ts.length - 1 && v[i] > v[i + 1])) continue;
    const lo = ts[Math.max(0, i - 1)], hi = ts[Math.min(ts.length - 1, i + 1)];
    let a = lo, b = hi;
    for (let k = 0; k < 48 && b - a > 0; k++) {
      const x1 = b - G * (b - a), x2 = a + G * (b - a);
      if (f(x1) <= f(x2)) b = x2; else a = x1;
    }
    let t = (a + b) / 2;
    // Newton on (P(t) − q) · P'(t) = 0: the golden section alone stops near half the digits
    const g = (x) => dot(sub(c.point(x), q), c.d1(x));
    for (let k = 0; k < 8; k++) {
      const d1 = c.d1(t), h = dot(d1, d1) + dot(sub(c.point(t), q), c.d2(t));
      const g0 = g(t);
      if (!(Math.abs(h) > 0) || g0 === 0) break;
      const next = clamp(t - g0 / h, lo, hi);
      if (!(Math.abs(g(next)) < Math.abs(g0))) break;
      t = next;
    }
    for (const x of [t, lo, hi]) { const fx = f(x); if (fx < best.f) best = { t: x, f: fx }; }
  }
  return { t: best.t, pt: c.point(best.t), d: Math.sqrt(best.f) };
}

/** Distance ↔ parameter over chords (the walker's rule): points `pts` at parameters `ts`. */
function chordTable(ts, pts) {
  const s = [0];
  for (let i = 1; i < pts.length; i++) s.push(s[i - 1] + Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y));
  const last = ts.length - 1;
  return {
    ts, pts, length: s[last],
    distAt(t) {
      if (t >= ts[last]) return s[last];
      const i = Math.min(last - 1, lastAtOrBelow(ts, t));
      return s[i] + (s[i + 1] - s[i]) * clamp((t - ts[i]) / (ts[i + 1] - ts[i] || 1), 0, 1);
    },
    paramAt(d) {
      if (d >= s[last]) return ts[last];
      const i = Math.min(last - 1, lastAtOrBelow(s, d));
      return ts[i] + (ts[i + 1] - ts[i]) * (s[i + 1] > s[i] ? clamp((d - s[i]) / (s[i + 1] - s[i]), 0, 1) : 0);
    },
    /** The nearest place on the chords themselves (where pointAtDist puts a spline's points). */
    nearest(q, z) {
      let best = null;
      for (let i = 0; i < last; i++) {
        const a = pts[i], dx = pts[i + 1].x - a.x, dy = pts[i + 1].y - a.y, l2 = dx * dx + dy * dy;
        const u = l2 > 0 ? clamp(((q[0] - a.x) * dx + (q[1] - a.y) * dy) / l2, 0, 1) : 0;
        const d = Math.hypot(a.x + dx * u - q[0], a.y + dy * u - q[1], z - q[2]);
        if (!best || d < best.d) best = { d, t: ts[i] + (ts[i + 1] - ts[i]) * u };
      }
      return best;
    },
  };
}

function ellipseCurve(e) {
  const ma = Math.hypot(e.mx, e.my);
  if (!(ma > 0) || !(e.ratio > 0)) return null;
  const full = e.t1 - e.t0 >= TAU - 1e-9;
  const [t0, t1] = full ? [0, TAU] : arcRange(e.t0, e.t1);
  const U = [e.mx, e.my], V = [-e.my * e.ratio, e.mx * e.ratio], z = e.z || 0;
  const point = (t) => P(e.cx + U[0] * Math.cos(t) + V[0] * Math.sin(t), e.cy + U[1] * Math.cos(t) + V[1] * Math.sin(t), z);
  const chords = ellipsePoints(e, 2880), n = chords.length - 1;   // the walker's chords, evenly spaced in t
  const table = chordTable(chords.map((_, i) => (i === n ? t1 : t0 + (t1 - t0) * i / n)), chords);
  const c = {
    t0, t1, length: table.length, closed: full, periodic: full, point,
    d1: (t) => P(-U[0] * Math.sin(t) + V[0] * Math.cos(t), -U[1] * Math.sin(t) + V[1] * Math.cos(t)),
    d2: (t) => P(-U[0] * Math.cos(t) - V[0] * Math.sin(t), -U[1] * Math.cos(t) - V[1] * Math.sin(t)),
    distAt: table.distAt, paramAt: table.paramAt,
    area: () => ma * ma * e.ratio * ((t1 - t0) - Math.sin(t1 - t0)) / 2,   // an elliptical segment (the whole one: πab)
    closest(q, extend) {
      const [lo, hi] = extend ? [t0, t0 + TAU] : [t0, t1];
      const m = Math.max(16, Math.ceil(180 * (hi - lo) / TAU));
      const r = nearestSmooth(c, q, Array.from({ length: m + 1 }, (_, i) => (i === m ? hi : lo + (hi - lo) * i / m)));
      if (full && (t1 - r.t) < 1e-9) return { t: t0, pt: point(t0), d: dist(point(t0), q) };
      return r;
    },
  };
  return c;
}

// ---- splines: points by spline.js, derivatives here (the curve in homogeneous form, differentiated by its control points) ----
function deBoor(ctrl, knots, p, u) {
  const n = ctrl.length;
  let span = p;
  while (span < n - 1 && u >= knots[span + 1]) span++;
  const d = [];
  for (let j = 0; j <= p; j++) d.push(ctrl[span - p + j].slice());
  for (let r = 1; r <= p; r++) for (let j = p; j >= r; j--) {
    const i = span - p + j, den = knots[i + p - r + 1] - knots[i], a = den === 0 ? 0 : (u - knots[i]) / den;
    for (let k = 0; k < 3; k++) d[j][k] = (1 - a) * d[j - 1][k] + a * d[j][k];
  }
  return d[p];
}
function derivedCurve({ ctrl, knots, p }) {
  if (p < 1 || ctrl.length < 2) return null;
  const q = [];
  for (let i = 0; i + 1 < ctrl.length; i++) {
    const den = knots[i + p + 1] - knots[i + 1];
    q.push([0, 1, 2].map((k) => (den === 0 ? 0 : p * (ctrl[i + 1][k] - ctrl[i][k]) / den)));
  }
  return { ctrl: q, knots: knots.slice(1, -1), p: p - 1 };
}

function splineCurve(e) {
  if (!splineValid(e)) return null;
  const w = walker(e);
  if (!w) return null;
  const [t0, t1] = domain(e), z = e.z || 0;
  const H = { ctrl: e.ctrl.map((q, i) => { const k = e.weights ? e.weights[i] : 1; return [q.x * k, q.y * k, k]; }), knots: e.knots, p: e.degree };
  const H1 = derivedCurve(H), H2 = H1 && derivedCurve(H1);
  const hom = (c, u) => (c ? deBoor(c.ctrl, c.knots, c.p, u) : [0, 0, 0]);
  /** { c, c1, c2 }: the point and its first two derivatives at u. */
  const derivs = (u) => {
    const a = hom(H, u), b = hom(H1, u), d = hom(H2, u);
    const c = [a[0] / a[2], a[1] / a[2]];
    const c1 = [(b[0] - b[2] * c[0]) / a[2], (b[1] - b[2] * c[1]) / a[2]];
    const c2 = [(d[0] - 2 * b[2] * c1[0] - d[2] * c[0]) / a[2], (d[1] - 2 * b[2] * c1[1] - d[2] * c[1]) / a[2]];
    return { c, c1, c2 };
  };
  const point = (u) => { const q = splinePoint(e, u); return P(q.x, q.y, z); };
  const { pts, us } = sampled(e);
  const table = chordTable(us, pts);
  const c = {
    t0, t1, length: w.len, closed: w.closed, periodic: !!e.periodic, point,
    d1: (u) => { const r = derivs(u).c1; return P(r[0], r[1]); },
    d2: (u) => { const r = derivs(u).c2; return P(r[0], r[1]); },
    distAt: (u) => (u >= t1 ? w.len : table.distAt(u)),
    paramAt: (s) => (s >= w.len ? t1 : table.paramAt(s)),
    pointAtDist: (s) => { const q = w.at(s); return P(q.x, q.y, z); },   // exactly where MEASURE puts its mark
    table, z,
    area() {
      // ½∮(x dy − y dx) from the start point, so the straight closing side adds nothing; Gauss's rule on each knot span
      const GX = [0.1834346424956498, 0.5255324099163290, 0.7966664774136267, 0.9602898564975363];
      const GW = [0.3626837833783620, 0.3137066458778873, 0.2223810344533745, 0.1012285362903763];
      const o = derivs(t0).c;
      let sum = 0;
      for (let i = e.degree; i < e.ctrl.length; i++) {
        const k0 = e.knots[i], k1 = e.knots[i + 1];
        if (!(k1 > k0)) continue;
        for (let part = 0; part < 4; part++) {
          const h = (k1 - k0) / 8, mid = k0 + (k1 - k0) * (part + 0.5) / 4;
          for (let g = 0; g < 4; g++) for (const sign of [-1, 1]) {
            const r = derivs(mid + sign * h * GX[g]);
            sum += GW[g] * h * ((r.c[0] - o[0]) * r.c1[1] - (r.c[1] - o[1]) * r.c1[0]);
          }
        }
      }
      return Math.abs(sum / 2);
    },
    closest: (q) => nearestSmooth(c, q, us),
  };
  return c;
}

const KINDS = { line: lineCurve, arc: roundCurve, circle: roundCurve, poly: polyCurve, ellipse: ellipseCurve, spline: splineCurve };

export function curveOf(e) {
  const make = e && Object.prototype.hasOwnProperty.call(KINDS, e.type) ? KINDS[e.type] : null;
  return make ? make(e) : null;
}

/** How close a given point has to be to count as on the curve. */
function onTolerance(c) {
  const a = c.point(c.t0), mag = Math.max(1, Math.abs(a[0]), Math.abs(a[1]), Math.abs(a[2]));
  return 1e-9 * Math.max(1, c.length) + 1e-12 * mag;
}
function paramOfPoint(c, q) {
  const tol = onTolerance(c);
  const r = c.closest(q, false);
  const chord = c.table && c.pointAtDist ? c.table.nearest(q, c.z) : null;   // a spline: a point pointAtDist gave is on a chord
  if (chord && chord.d <= tol && chord.d < r.d) return chord.t;
  if (!(r.d <= tol)) return null;
  // where a closed curve meets itself, the start wins
  if (c.closed && dist(c.point(c.t0), q) <= tol) return c.t0;
  return r.t;
}

/** The parameter, brought onto the range when it is only rounding outside it; null when it is outside. */
function inRange(c, t) {
  const eps = 1e-9 * Math.max(1, Math.abs(c.t0), Math.abs(c.t1));
  return t >= c.t0 - eps && t <= c.t1 + eps ? clamp(t, c.t0, c.t1) : null;
}
function inLength(c, s) {
  const eps = 1e-9 * Math.max(1, c.length);
  return s >= -eps && s <= c.length + eps ? clamp(s, 0, c.length) : null;
}

/** Closest point seen along `dir`: the point is carried along it onto the curve's plane first. */
function closestAlong(c, q, dir, extend) {
  const L = Math.hypot(dir[0], dir[1], dir[2]);
  if (!(L > 0)) return null;
  const n = [dir[0] / L, dir[1] / L, dir[2] / L];
  if (c.sloped) {
    // a line that leaves the plan has no plane of its own: find the place in the view along `dir`
    const [a, b] = c.ends, flat = (v) => { const k = dot(v, n); return [v[0] - n[0] * k, v[1] - n[1] * k, v[2] - n[2] * k]; };
    const u = flat(sub(b, a)), l2 = dot(u, u);
    let k = l2 > 0 ? dot(flat(sub(q, a)), u) / l2 : 0;
    if (!extend) k = clamp(k, 0, 1);
    return P(a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k);
  }
  const z = c.point(c.t0)[2];
  if (Math.abs(n[2]) < 1e-12) return null;   // the direction runs beside the plane and never meets it
  const k = (z - q[2]) / n[2];
  return c.closest([q[0] + n[0] * k, q[1] + n[1] * k, z], extend).pt;
}

const point3 = (v) => (Array.isArray(v) && (v.length === 2 || v.length === 3) && v.every(Number.isFinite) ? [v[0], v[1], v[2] ?? 0] : null);

/**
 * One function on object `e`. `op` is the name after "vlax-curve-" in capitals (GETPOINTATDIST …); `args` are the values
 * after the object (numbers, points [x, y, z], a flag).
 */
export function curveCall(e, op, args = []) {
  const c = curveOf(e);
  if (!c) return { error: NOT_A_CURVE };
  const [a, b, x] = args;
  const num = typeof a === 'number' && Number.isFinite(a) ? a : null;
  const atParam = (fn) => { const t = num === null ? null : inRange(c, num); return t === null ? null : fn(t); };
  const atDist = (fn) => { const s = num === null ? null : inLength(c, num); return s === null ? null : fn(s); };
  const atPoint = (fn) => { const q = point3(a); const t = q ? paramOfPoint(c, q) : null; return t === null ? null : fn(t); };
  switch (op) {
    case 'GETSTARTPARAM': return c.t0;
    case 'GETENDPARAM': return c.t1;
    case 'GETSTARTPOINT': return c.point(c.t0);
    case 'GETENDPOINT': return c.point(c.t1);
    case 'GETPOINTATPARAM': return atParam((t) => c.point(t));
    case 'GETPARAMATPOINT': return atPoint((t) => t);
    case 'GETPOINTATDIST': return atDist((s) => (c.pointAtDist ? c.pointAtDist(s) : c.point(c.paramAt(s))));
    case 'GETDISTATPOINT': return atPoint((t) => c.distAt(t));
    case 'GETDISTATPARAM': return atParam((t) => c.distAt(t));
    case 'GETPARAMATDIST': return atDist((s) => c.paramAt(s));
    case 'GETFIRSTDERIV': return atParam((t) => c.d1(t));
    case 'GETSECONDDERIV': return atParam((t) => c.d2(t));
    case 'GETCLOSESTPOINTTO': { const q = point3(a); return q ? c.closest(q, !!b).pt : null; }
    case 'GETCLOSESTPOINTTOPROJECTION': { const q = point3(a), n = point3(b); return q && n ? closestAlong(c, q, n, !!x) : null; }
    case 'GETAREA': return c.area();
    case 'ISCLOSED': return c.closed;
    case 'ISPERIODIC': return c.periodic;
    case 'ISPLANAR': return true;
    default: return { error: NOT_A_CURVE };
  }
}
