/* SPDX-License-Identifier: Apache-2.0 */
/* i18n-ignore-file — geometry only; nothing here is read by a person. */
/**
 * pdfimport-curves.js — PDFIMPORT's reading of a PDF path as drawing geometry. DOM-free, tested in Node.
 *
 * A PDF path is straight pieces and cubic Bezier curves. `pathGeometry` sorts them out:
 *   a cubic that is straight                      → a line piece
 *   cubics that are circular arcs                 → arc pieces (same circle joined), or a CIRCLE when they close one
 *   a smooth run of cubics on one ellipse         → an ELLIPSE (full or an elliptical arc), within `tol`
 *   any other smooth run                          → a SPLINE through exactly those Bezier pieces (nothing is approximated)
 * A corner (a change of direction) ends a run. Line and arc pieces that follow each other become ONE polyline with bulges.
 *
 *   pathGeometry(ops, closed, P, tol)  ops = [['M',x,y], ['L',x,y], ['C',x1,y1,x2,y2,x,y]] in page points, P(x, y) → {x, y} the drawing,
 *                                      tol = how far (drawing units) a curve may lie from the ellipse that replaces it
 *        → [{ type: 'line', x1, y1, x2, y2 } | { type: 'arc', cx, cy, r, a0, a1 } | { type: 'circle', cx, cy, r }
 *           | { type: 'poly', pts: [{x, y, b}], closed } | { type: 'ellipse', cx, cy, mx, my, ratio, t0, t1 }
 *           | { type: 'spline', degree: 3, closed: false, ctrl, knots }]
 *   fitEllipse(curves, tol, closed)    → the ellipse fields, or null
 *   flattenPoly(pts, closed)           → the polyline's outline as points, arc segments followed
 */
const TAU = 2 * Math.PI;
const norm = (a) => ((a % TAU) + TAU) % TAU;
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const CORNER = 4 * Math.PI / 180;   // a sharper change of direction than this ends a smooth run
const CIRCLE_TOL = 0.002;           // of the radius
const MAX_SPLINE = 60;              // Bezier pieces in one spline: a longer run is several, so each is drawn finely

export function bezier(p, t) {
  const u = 1 - t, a = u * u * u, b = 3 * u * u * t, c = 3 * u * t * t, d = t * t * t;
  return { x: a * p.a.x + b * p.c1.x + c * p.c2.x + d * p.b.x, y: a * p.a.y + b * p.c1.y + c * p.c2.y + d * p.b.y };
}

/** Is the cubic a straight piece (both handles on the chord, neither beyond its ends)? */
function straight(p) {
  const dx = p.b.x - p.a.x, dy = p.b.y - p.a.y, L = Math.hypot(dx, dy);
  if (!(L > 0)) return false;
  return [p.c1, p.c2].every((q) => Math.abs((q.x - p.a.x) * dy - (q.y - p.a.y) * dx) / L <= 1e-4 * L && (q.x - p.a.x) * dx + (q.y - p.a.y) * dy >= -1e-4 * L * L && (q.x - p.a.x) * dx + (q.y - p.a.y) * dy <= (1 + 1e-4) * L * L);
}

/** The circular arc a cubic is → { cx, cy, r, sweep (signed, CCW positive) }, or null. */
function circular(p) {
  const a = p.a, m = bezier(p, 0.5), b = p.b;
  const d = 2 * (a.x * (m.y - b.y) + m.x * (b.y - a.y) + b.x * (a.y - m.y));
  if (Math.abs(d) <= 1e-12 * (dist(a, b) ** 2 + 1e-300)) return null;
  // worked from `a`, so large drawing coordinates keep their precision
  const mx = m.x - a.x, my = m.y - a.y, bx = b.x - a.x, by = b.y - a.y, e = 2 * (mx * by - my * bx);
  if (!e) return null;
  const ux = (by * (mx * mx + my * my) - my * (bx * bx + by * by)) / e, uy = (mx * (bx * bx + by * by) - bx * (mx * mx + my * my)) / e;
  const cx = a.x + ux, cy = a.y + uy, r = Math.hypot(ux, uy);
  if (!(r > 0) || !Number.isFinite(r)) return null;
  for (const t of [0.1, 0.25, 0.75, 0.9]) { const q = bezier(p, t); if (Math.abs(Math.hypot(q.x - cx, q.y - cy) - r) > CIRCLE_TOL * r) return null; }
  const a0 = Math.atan2(a.y - cy, a.x - cx), am = Math.atan2(m.y - cy, m.x - cx), a1 = Math.atan2(b.y - cy, b.x - cx);
  const ccw = norm(am - a0) < norm(a1 - a0);
  const sweep = ccw ? norm(a1 - a0) : -norm(a0 - a1);
  if (Math.abs(sweep) > 1.5 * Math.PI) return null;   // one cubic never draws more
  return { cx, cy, r, sweep };
}
const sameCircle = (p, q) => Math.abs(p.r - q.r) <= 1e-3 * p.r && Math.hypot(p.cx - q.cx, p.cy - q.cy) <= 1e-3 * p.r;

const dirOf = (from, list) => { for (const q of list) { const d = dist(from, q); if (d > 1e-12) return Math.atan2(q.y - from.y, q.x - from.x); } return 0; };
const outDir = (p) => { const back = dirOf(p.b, [p.c2, p.c1, p.a]); return back + Math.PI; };
const inDir = (p) => dirOf(p.a, [p.c1, p.c2, p.b]);
const smooth = (p, q) => { const d = norm(inDir(q) - outDir(p)); return Math.min(d, TAU - d) <= CORNER; };

// ---------------------------------------------------------------------------------------------------- ellipse fit
/** The eigenvector of the smallest eigenvalue of a symmetric matrix (Jacobi rotations). */
function smallestEigen(M) {
  const n = M.length, A = M.map((r) => r.slice()), V = M.map((_, i) => M.map((__, j) => (i === j ? 1 : 0)));
  for (let sweep = 0; sweep < 60; sweep++) {
    let off = 0;
    for (let p = 0; p < n; p++) for (let q = p + 1; q < n; q++) off += A[p][q] * A[p][q];
    if (off < 1e-26) break;
    for (let p = 0; p < n; p++) for (let q = p + 1; q < n; q++) {
      if (Math.abs(A[p][q]) < 1e-300) continue;
      const th = (A[q][q] - A[p][p]) / (2 * A[p][q]), t = Math.sign(th || 1) / (Math.abs(th) + Math.hypot(th, 1)), c = 1 / Math.hypot(t, 1), s = t * c;
      for (let k = 0; k < n; k++) { const x = A[k][p], y = A[k][q]; A[k][p] = c * x - s * y; A[k][q] = s * x + c * y; }
      for (let k = 0; k < n; k++) { const x = A[p][k], y = A[q][k]; A[p][k] = c * x - s * y; A[q][k] = s * x + c * y; }
      for (let k = 0; k < n; k++) { const x = V[k][p], y = V[k][q]; V[k][p] = c * x - s * y; V[k][q] = s * x + c * y; }
    }
  }
  let best = 0;
  for (let i = 1; i < n; i++) if (A[i][i] < A[best][best]) best = i;
  return V.map((r) => r[best]);
}

/** Is this run of Bezier pieces one ellipse (or a part of one)? */
export function fitEllipse(curves, tol, closed = false) {
  if (!curves.length) return null;
  const STEPS = 12, pts = [];
  curves.forEach((p, i) => { for (let k = i ? 1 : 0; k <= STEPS; k++) pts.push(bezier(p, k / STEPS)); });
  const n = pts.length;
  const mx0 = pts.reduce((s, p) => s + p.x, 0) / n, my0 = pts.reduce((s, p) => s + p.y, 0) / n;
  const scale = Math.sqrt(pts.reduce((s, p) => s + (p.x - mx0) ** 2 + (p.y - my0) ** 2, 0) / n);
  if (!(scale > 0)) return null;
  const M = Array.from({ length: 6 }, () => new Array(6).fill(0));
  for (const p of pts) {
    const x = (p.x - mx0) / scale, y = (p.y - my0) / scale, v = [x * x, x * y, y * y, x, y, 1];
    for (let i = 0; i < 6; i++) for (let j = 0; j < 6; j++) M[i][j] += v[i] * v[j];
  }
  const [A, B, C, D, E, F] = smallestEigen(M);
  const den = 4 * A * C - B * B;
  if (!(den > 1e-12)) return null;   // not an ellipse
  const x0 = (B * E - 2 * C * D) / den, y0 = (B * D - 2 * A * E) / den;
  const f0 = F + (D * x0 + E * y0) / 2;
  const tr = A + C, disc = Math.hypot(A - C, B), l1 = (tr - disc) / 2, l2 = (tr + disc) / 2;
  const s1 = -f0 / l1, s2 = -f0 / l2;
  if (!(s1 > 0) || !(s2 > 0)) return null;
  // the longer axis goes with the eigenvalue of smaller size
  const lam = Math.abs(l1) <= Math.abs(l2) ? l1 : l2;
  const a = Math.sqrt(Math.max(s1, s2)) * scale, b = Math.sqrt(Math.min(s1, s2)) * scale;
  let rot = disc <= 1e-9 * Math.abs(tr) ? 0 : Math.abs(B) > 1e-12 * Math.abs(tr) ? Math.atan2(lam - A, B / 2) : (Math.abs(A - lam) < Math.abs(C - lam) ? 0 : Math.PI / 2);
  rot = norm(rot);
  const cx = mx0 + x0 * scale, cy = my0 + y0 * scale;
  const xs = pts.map((p) => p.x), ys = pts.map((p) => p.y), diag = Math.hypot(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys));
  if (!(a < 10 * diag) || !(b > 0.01 * a)) return null;
  // how far the curve really lies from the ellipse, and whether it goes round it one way
  const c = Math.cos(rot), s = Math.sin(rot);
  const limit = Math.max(tol, (curves.length > 1 ? 1e-3 : 6e-4) * a);
  const dense = [];
  curves.forEach((p, i) => { for (let k = i ? 1 : 0; k <= 2 * STEPS; k++) dense.push(bezier(p, k / (2 * STEPS))); });
  let prev = null, first = 0, total = 0, up = 0, down = 0;
  for (const p of dense) {
    const u = (p.x - cx) * c + (p.y - cy) * s, v = -(p.x - cx) * s + (p.y - cy) * c;
    let t = Math.atan2(v / b, u / a);
    for (let k = 0; k < 6; k++) {   // the nearest point of the ellipse (Newton)
      const ct = Math.cos(t), st = Math.sin(t), ex = a * ct - u, ey = b * st - v;
      const g = -ex * a * st + ey * b * ct, h = a * a * st * st + b * b * ct * ct - ex * a * ct - ey * b * st;
      if (!(h > 0)) break;
      t -= g / h;
    }
    if (Math.hypot(a * Math.cos(t) - u, b * Math.sin(t) - v) > limit) return null;
    if (prev === null) first = t;
    else { let d = norm(t - prev); if (d > Math.PI) d -= TAU; total += d; if (d > 1e-6) up++; else if (d < -1e-6) down++; }
    prev = t;
  }
  if ((up && down) || Math.abs(total) > TAU + 0.02) return null;
  if (Math.abs(total) < (curves.length > 1 ? Math.PI / 4 : Math.PI / 3)) return null;
  const full = closed && Math.abs(Math.abs(total) - TAU) < 0.02;
  let t0 = 0, t1 = TAU;
  if (!full) { t0 = norm(total > 0 ? first : first + total); if (TAU - t0 < 2e-3) t0 = 0; t1 = t0 + Math.abs(total); }
  return { cx, cy, mx: a * c, my: a * s, ratio: Math.min(1, b / a), t0, t1 };
}

function splineOf(curves) {
  const ctrl = [{ x: curves[0].a.x, y: curves[0].a.y }];
  for (const p of curves) for (const q of [p.c1, p.c2, p.b]) ctrl.push({ x: q.x, y: q.y });
  const knots = [0, 0, 0, 0];
  for (let i = 1; i < curves.length; i++) knots.push(i, i, i);
  const n = curves.length;
  knots.push(n, n, n, n);
  return { type: 'spline', degree: 3, closed: false, ctrl, knots };
}

/** Arc pieces on one circle, one after the other, as one bulge segment each (never a whole turn). */
function arcSegments(run) {
  const out = [];
  for (const p of run) {
    const last = out[out.length - 1], k = p.arc;
    if (last && sameCircle(last.arc, k) && Math.sign(last.arc.sweep) === Math.sign(k.sweep) && Math.abs(last.arc.sweep + k.sweep) <= 1.5 * Math.PI + 1e-3) { last.arc.sweep += k.sweep; last.b = p.b; }
    else out.push({ seg: true, a: p.a, b: p.b, arc: { ...k } });
  }
  return out;
}

/** One smooth run of curves → parts: line/arc segments ({ seg }) or a finished object ({ ent }). */
function curveRun(run, tol, wholeClosed) {
  const allArc = run.every((p) => p.arc);
  if (allArc && run.every((p) => sameCircle(run[0].arc, p.arc))) {
    const sweep = run.reduce((s, p) => s + p.arc.sweep, 0), k = run[0].arc;
    if (Math.abs(Math.abs(sweep) - TAU) < 1e-2 && dist(run[0].a, run[run.length - 1].b) <= 1e-3 * k.r) return [{ ent: { type: 'circle', cx: k.cx, cy: k.cy, r: k.r } }];
    return arcSegments(run);
  }
  const e = fitEllipse(run, tol, wholeClosed);
  if (e && e.ratio < 0.999) return [{ ent: { type: 'ellipse', ...e } }];
  if (allArc) return arcSegments(run);
  const out = [];
  for (let i = 0; i < run.length; i += MAX_SPLINE) out.push({ ent: splineOf(run.slice(i, i + MAX_SPLINE)) });
  return out;
}

export function pathGeometry(ops, closed, P, tol = 0.01) {
  let pieces = [], at = null, start = null;
  for (const o of ops) {
    if (o[0] === 'M') { at = start = P(o[1], o[2]); continue; }
    if (!at) continue;
    if (o[0] === 'L') { const b = P(o[1], o[2]); if (dist(at, b) > 1e-12) pieces.push({ a: at, b }); at = b; continue; }
    const p = { a: at, c1: P(o[1], o[2]), c2: P(o[3], o[4]), b: P(o[5], o[6]) };
    at = p.b;
    if (straight(p)) { pieces.push({ a: p.a, b: p.b }); continue; }
    if (dist(p.a, p.b) + dist(p.a, p.c1) + dist(p.a, p.c2) <= 1e-12) continue;
    p.arc = circular(p);
    pieces.push(p);
  }
  if (!pieces.length) return [];
  const size = pieces.reduce((s, p) => s + dist(p.a, p.b), 0);
  if (closed && dist(at, start) > 1e-9 * (1 + size)) pieces.push({ a: at, b: start });
  const curve = (p) => p.c1 !== undefined;
  const joins = (p, q) => curve(p) && curve(q) && smooth(p, q);
  // a closed outline is read from a break, so a run is not cut where the path happens to start
  let ring = false;
  if (closed && pieces.length > 1) {
    const k = pieces.findIndex((p, i) => !joins(pieces[(i + pieces.length - 1) % pieces.length], p));
    if (k < 0) ring = true; else if (k) pieces = pieces.slice(k).concat(pieces.slice(0, k));
  }
  const parts = [];
  for (let i = 0; i < pieces.length;) {
    const p = pieces[i];
    if (!curve(p)) { parts.push({ seg: true, a: p.a, b: p.b }); i++; continue; }
    let j = i + 1;
    while (j < pieces.length && joins(pieces[j - 1], pieces[j])) j++;
    const run = pieces.slice(i, j);
    parts.push(...curveRun(run, tol, ring || (run.length === pieces.length && dist(run[0].a, run[run.length - 1].b) <= 1e-9 * (1 + size))));
    i = j;
  }
  const bulge = (s) => (s.arc ? Math.tan(s.arc.sweep / 4) : 0);
  const chainOf = (segs, ringed) => {
    if (segs.length === 1 && !ringed) {
      const s = segs[0];
      if (!s.arc) return { type: 'line', x1: s.a.x, y1: s.a.y, x2: s.b.x, y2: s.b.y };
      const k = s.arc, from = k.sweep > 0 ? s.a : s.b;
      const a0 = norm(Math.atan2(from.y - k.cy, from.x - k.cx));
      return { type: 'arc', cx: k.cx, cy: k.cy, r: k.r, a0, a1: norm(a0 + Math.abs(k.sweep)) };
    }
    const pts = segs.map((s) => ({ x: s.a.x, y: s.a.y, b: bulge(s) }));
    if (!ringed) { const last = segs[segs.length - 1].b; pts.push({ x: last.x, y: last.y, b: 0 }); }
    return { type: 'poly', pts, closed: ringed };
  };
  if (parts.every((p) => p.seg)) {
    if (closed && parts.length >= 2) return [chainOf(parts, true)];
    return [chainOf(parts, false)];
  }
  // mixed: the line and arc pieces between curves are their own chains (the path's two ends joined when it is closed)
  if (closed) {
    const k = parts.findIndex((p) => !p.seg);
    parts.push(...parts.splice(0, k));
  }
  const out = [];
  let chain = [];
  const flush = () => { if (chain.length) out.push(chainOf(chain, false)); chain = []; };
  for (const p of parts) { if (p.seg) chain.push(p); else { flush(); out.push(p.ent); } }
  flush();
  return out;
}

/** A polyline's outline as points (arc segments followed closely). */
export function flattenPoly(pts, closed) {
  const out = [];
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i], q = pts[(i + 1) % pts.length];
    out.push({ x: p.x, y: p.y });
    if (!p.b || (i === pts.length - 1 && !closed)) continue;
    const theta = 4 * Math.atan(p.b), c = dist(p, q);
    if (!(c > 0)) continue;
    const h = c / (2 * Math.tan(theta / 2)), cx = (p.x + q.x) / 2 - (q.y - p.y) / c * h, cy = (p.y + q.y) / 2 + (q.x - p.x) / c * h;
    const r = Math.hypot(p.x - cx, p.y - cy), a0 = Math.atan2(p.y - cy, p.x - cx), n = Math.max(2, Math.ceil(Math.abs(theta) / (Math.PI / 24)));
    for (let k = 1; k < n; k++) out.push({ x: cx + r * Math.cos(a0 + theta * k / n), y: cy + r * Math.sin(a0 + theta * k / n) });
  }
  return out;
}
