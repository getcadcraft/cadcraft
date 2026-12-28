/* SPDX-License-Identifier: Apache-2.0 */
/**
 * boundarycut.js — cut objects at a boundary and keep what is inside or outside it (BOUNDARYCUT, 0.16). No DOM:
 * boundarycut-cmd.js has the prompts, bin/test-cadcraft-boundarycut.mjs runs this in Node.
 *
 *   boundaryFromPoints(pts) / boundaryFromObject(e)  → boundary | { error: 'few' | 'cross' | 'area' | 'open' }
 *   insideBoundary(B, p)                             → true when p is inside or on it (arc sides are exact)
 *   cutEntity(e, B, keep, blocks)                    keep 'in' | 'out' →
 *        { state: 'same' } | { state: 'skip' } | { state: 'gone', gone, whole? } | { state: 'cut', pieces, gone, untied? } | { state: 'same', whole: true }
 *   planCut(entities, B, keep, blocks)               → { items: [{ e, r }], cut, erased, wholeKept, wholeErased, untied, skipped }
 *
 * Lines, arcs, circles and polylines are split where geom.intersect says they cross the boundary's lines and arcs; ellipses and
 * splines where they change side (sampled, then bisected), so an elliptical arc stays an elliptical arc and a spline stays the same
 * curve (knot insertion, spline.js). Hatches go through the 2D region boolean (region2d.js), which keeps the boundary's arcs.
 *
 * 3D (points are [x, y, z], metres, `d` a unit direction the boundary is pushed along):
 *   prismPolys(ring, d, half)        → the faces of the closed prism, outward
 *   prismRelation(tris, ring, d)     → 'in' | 'out' | 'cross'
 *   clipTrisByPrism(tris, ring, d, keep) → triangles (open where cut)
 */
import { TAU, dist, prims, polyPrims, primPoint, primParam, distToPrim, intersect, subEntity, arcRange, normAngle, bulgeArc, ellipsePoints, onSweep, entityBounds, validBounds, pathOf } from './geom.js';
import { pointAt, domain, valid as splineValid, insertKnot } from './spline.js';
import { regionBoolean, regionKey } from './region2d.js';
import { isLinked, unlinkHatch } from './hatch-assoc.js';
import { insidePoly } from './xclip.js';
import { earcut } from './m3d/earcut.js';

export { regionKey };
/** What the command needs from commands3d.js (kept here: that file cannot import the command's own without a cycle). */
export const hooks = { select3d: null };

/** Types that stay whole and go or stay by their insertion (or definition) point. */
const WHOLE = new Set(['text', 'mtext', 'dim', 'mleader', 'leader', 'insert', 'image', 'table', 'tolerance', 'attdef', 'point']);

// ---------------------------------------------------------------------------
// The boundary

const segCross = (a, b, c, d) => {
  const o = (p, q, r) => (q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x);
  return o(a, b, c) * o(a, b, d) < 0 && o(c, d, a) * o(c, d, b) < 0;
};

/** The boundary's outline as short straight pieces (arcs finely), for self-crossing checks and the 3D prism. */
export function ringOf(B, perTurn = 180) {
  const out = [];
  for (const q of B.prims) {
    if (q.k === 'L') { out.push({ x: q.x1, y: q.y1 }); continue; }
    const n = Math.max(2, Math.ceil(perTurn * (q.a1 - q.a0) / TAU));
    for (let i = 0; i < n; i++) out.push(primPoint(q, q.rev ? 1 - i / n : i / n));
  }
  return out;
}

const signedArea = (pts) => { let s = 0; for (let i = 0; i < pts.length; i++) { const a = pts[i], b = pts[(i + 1) % pts.length]; s += a.x * b.y - b.x * a.y; } return s / 2; };

/** Closed polyline points { x, y, b } → a boundary, turned counter-clockwise; refused when it crosses itself or encloses nothing. */
export function boundaryFromPoints(points) {
  let pts = points.map((p) => ({ x: p.x, y: p.y, b: p.b || 0 }));
  if (!pts.length || !pts.every((p) => Number.isFinite(p.x) && Number.isFinite(p.y))) return { error: 'few' };
  let ext = 1e-9;
  for (const p of pts) ext = Math.max(ext, Math.abs(p.x - pts[0].x), Math.abs(p.y - pts[0].y));
  const tol = ext * 1e-9;
  pts = pts.filter((p, i, a) => i === a.length - 1 || dist(p, a[i + 1]) > tol);
  if (pts.length > 1 && dist(pts[0], pts[pts.length - 1]) <= tol) pts.pop();
  if (pts.length < 2 || (pts.length === 2 && !pts[0].b && !pts[1].b)) return { error: 'few' };
  const make = (v) => ({ pts: v, poly: { type: 'poly', closed: true, pts: v }, prims: polyPrims({ type: 'poly', closed: true, pts: v }) });
  let B = make(pts);
  const ring = ringOf(B, 48), n = ring.length;
  for (let i = 0; i < n; i++) {
    for (let j = i + 2; j < n; j++) {
      if (i === 0 && j === n - 1) continue;
      if (segCross(ring[i], ring[(i + 1) % n], ring[j], ring[(j + 1) % n])) return { error: 'cross' };
    }
  }
  const area = signedArea(ringOf(B));
  if (!(Math.abs(area) > ext * ext * 1e-9)) return { error: 'area' };
  if (area < 0) B = make(pts.map((_, i) => { const j = (pts.length - i) % pts.length, k = (j - 1 + pts.length) % pts.length; return { x: pts[j].x, y: pts[j].y, b: -pts[k].b || 0 }; }));
  B.ext = ext;
  B.tol = Math.max(ext * 1e-8, 1e-12);
  return B;
}

export function boundaryFromRect(a, b) { return boundaryFromPoints([{ x: a.x, y: a.y }, { x: b.x, y: a.y }, { x: b.x, y: b.y }, { x: a.x, y: b.y }]); }

/** A circle, closed polyline (arcs kept), closed ellipse or closed spline as a boundary. */
export function boundaryFromObject(e) {
  if (!e) return { error: 'open' };
  if (e.type === 'circle' && e.r > 0) return boundaryFromPoints([{ x: e.cx + e.r, y: e.cy, b: 1 }, { x: e.cx - e.r, y: e.cy, b: 1 }]);
  if (e.type === 'poly' && e.closed) return boundaryFromPoints(e.pts);
  if (e.type === 'ellipse' && e.t1 - e.t0 >= TAU - 1e-9) return boundaryFromPoints(ellipsePoints(e, 720).slice(0, -1));
  if (e.type === 'spline' && e.closed) { const p = pathOf(e); return p && p.pts.length >= 3 ? boundaryFromPoints(p.pts) : { error: 'few' }; }
  return { error: 'open' };
}

export function onBoundary(B, p, tol = B.tol) { return B.prims.some((q) => distToPrim(q, p) <= tol); }

export function insideBoundary(B, p) {
  if (onBoundary(B, p)) return true;
  // the chord polygon, flipped once for every arc segment whose cap (between chord and arc) holds p
  let inside = insidePoly(p, B.pts);
  const n = B.pts.length;
  for (let i = 0; i < n; i++) {
    const a = B.pts[i], b = B.pts[(i + 1) % n];
    if (Math.abs(a.b) <= 1e-12) continue;
    const arc = bulgeArc(a, b, a.b);
    if (Math.hypot(p.x - arc.cx, p.y - arc.cy) >= arc.r) continue;
    // a positive bulge swings to the right of a → b
    const side = (b.x - a.x) * (p.y - a.y) - (b.y - a.y) * (p.x - a.x);
    if (side * a.b < 0) inside = !inside;
  }
  return inside;
}

// ---------------------------------------------------------------------------
// Curves: find the crossing parameters, then keep or drop each run between them

/**
 * The runs of a curve. `c` = { max, closed, at(t) → point, cuts: [t] }. → { uniform: true|false (keeps all) } or
 * { kept: [[t0, t1]], gone: [[t0, t1]] } (on a closed curve t1 may run past max).
 */
function runs(c, B, keep) {
  const { max, closed, at } = c;
  const want = keep === 'in';
  const ts = [...c.cuts].map((t) => (closed ? ((t % max) + max) % max : t)).filter((t) => Number.isFinite(t) && t >= 0 && t <= max).sort((a, b) => a - b);
  const uniq = [];
  for (const t of ts) if (!uniq.length || dist(at(t), at(uniq[uniq.length - 1])) > B.tol * 10 || t - uniq[uniq.length - 1] > max / 16) uniq.push(t);
  let marks;
  if (closed) {
    if (uniq.length > 1 && dist(at(uniq[0]), at(uniq[uniq.length - 1])) <= B.tol * 10 && uniq[0] + max - uniq[uniq.length - 1] < max / 16) uniq.pop();
    marks = uniq.length ? [...uniq, uniq[0] + max] : [0, max];
  } else {
    marks = [0, ...uniq.filter((t) => dist(at(t), at(0)) > B.tol * 10 || t > max / 16), max];
    while (marks.length > 2 && dist(at(marks[marks.length - 2]), at(max)) <= B.tol * 10 && max - marks[marks.length - 2] < max / 16) marks.splice(marks.length - 2, 1);
  }
  const parts = [];
  for (let i = 0; i + 1 < marks.length; i++) {
    const t0 = marks[i], t1 = marks[i + 1];
    if (!(t1 - t0 > 0)) continue;
    // three probes: the middle alone could sit where the curve only touches the boundary
    let inN = 0, onN = 0;
    for (const f of [0.5, 0.23, 0.79]) {
      const p = at(t0 + (t1 - t0) * f);
      if (onBoundary(B, p, B.tol * 10)) onN++; else if (insideBoundary(B, p)) inN++;
    }
    const inside = onN === 3 ? true : inN * 2 > 3 - onN;
    const stays = inside === want;
    const last = parts[parts.length - 1];
    if (last && last.stays === stays) last.t1 = t1; else parts.push({ t0, t1, stays });
  }
  if (closed && parts.length > 1 && parts[0].stays === parts[parts.length - 1].stays) {
    const first = parts.shift();
    parts[parts.length - 1].t1 = first.t1 + max;
  }
  if (parts.every((p) => p.stays)) return { uniform: true };
  if (parts.every((p) => !p.stays)) return { uniform: false };
  return { kept: parts.filter((p) => p.stays).map((p) => [p.t0, p.t1]), gone: parts.filter((p) => !p.stays).map((p) => [p.t0, p.t1]) };
}

/** Where a line / arc / circle / polyline crosses the boundary, in its own parameter. */
function exactCuts(e, B) {
  const own = e.type === 'poly' ? polyPrims(e) : prims(e);
  const cuts = [];
  for (const p of own) {
    for (const q of B.prims) {
      const hits = intersect(p, q);
      // ends of a boundary side lying on the object (a side along it gives no crossing point of its own)
      for (const end of [primPoint(q, 0), primPoint(q, 1)]) if (distToPrim(p, end) <= B.tol * 10) hits.push(end);
      for (const x of hits) {
        let u = primParam(p, x);
        if (e.type === 'circle') u = normAngle(Math.atan2(x.y - e.cy, x.x - e.cx)) / TAU;
        else if (e.type === 'poly') u = (p.seg ?? 0) + (p.rev ? 1 - u : u);
        cuts.push(u);
      }
    }
  }
  return cuts;
}

/** Where a smooth curve f(u), sampled at `us`, crosses the boundary: sign changes of the distance to each side, bisected. */
function sampledCuts(f, us, B) {
  const pts = us.map(f), cuts = [];
  for (const q of B.prims) {
    let g;
    if (q.k === 'L') { const dx = q.x2 - q.x1, dy = q.y2 - q.y1, L = Math.hypot(dx, dy) || 1; g = (p) => (dx * (p.y - q.y1) - dy * (p.x - q.x1)) / L; }
    else g = (p) => Math.hypot(p.x - q.cx, p.y - q.cy) - q.r;
    const onSide = (p) => {
      if (q.k === 'L') { const s = primParam(q, p, false), e = B.tol * 10 / (Math.hypot(q.x2 - q.x1, q.y2 - q.y1) || 1); return s >= -e && s <= 1 + e; }
      return onSweep(Math.atan2(p.y - q.cy, p.x - q.cx), q.a0, q.a1, 1e-7);
    };
    let v0 = g(pts[0]);
    for (let i = 0; i + 1 < pts.length; i++) {
      const v1 = g(pts[i + 1]);
      if (v0 === 0 && onSide(pts[i])) cuts.push(us[i]);
      else if (v0 * v1 < 0) {
        let a = us[i], b = us[i + 1], va = v0;
        for (let k = 0; k < 60; k++) {
          const m = (a + b) / 2, vm = g(f(m));
          if (va * vm <= 0) b = m; else { a = m; va = vm; }
        }
        const m = (a + b) / 2;
        if (onSide(f(m))) cuts.push(m);
      }
      v0 = v1;
    }
  }
  return cuts;
}

const lerp = (a, b, t) => a + (b - a) * t;

/** A piece of a polyline from t0 to t1 (segment index + local), with the per-vertex widths and elevations carried. */
function polyPiece(e, t0, t1) {
  const n = e.pts.length;
  const open = e.closed ? { ...e, closed: false, pts: [...e.pts, ...e.pts, { ...e.pts[0] }] } : e;
  const r = subEntity(open, t0, t1);
  if (!r) return null;
  if (e.pts.some((p) => p.sw !== undefined || p.ew !== undefined || p.z !== undefined)) {
    const i0 = Math.floor(t0), i1 = Math.min(Math.ceil(t1) - 1, open.pts.length - 2);
    for (let i = i0; i <= i1; i++) {
      const src = e.pts[i % n], nx = e.pts[(i + 1) % n], out = r.pts[i - i0];
      const ta = i === i0 ? t0 - i : 0, tb = i === i1 ? t1 - i : 1;
      if (src.sw !== undefined || src.ew !== undefined) { out.sw = lerp(src.sw || 0, src.ew || 0, ta); out.ew = lerp(src.sw || 0, src.ew || 0, tb); }
      if (src.z !== undefined) { out.z = lerp(src.z, nx.z ?? src.z, ta); if (i === i1) r.pts[r.pts.length - 1].z = lerp(src.z, nx.z ?? src.z, tb); }
    }
  }
  return r;
}

/**
 * The same curve between parameters a < b as a clamped spline of its own: the ends are raised to full multiplicity by knot
 * insertion and the control points between them taken. Fit points do not survive (the piece is edited by its control points).
 */
export function splinePiece(e, a, b) {
  const p = e.degree, [lo, hi] = domain(e), eps = (hi - lo) * 1e-10;
  const snap = (u) => { for (const k of e.knots) if (Math.abs(k - u) <= eps) return k; return u; };
  a = snap(Math.max(lo, a)); b = snap(Math.min(hi, b));
  if (!(b - a > eps)) return null;
  let s = e;
  for (const u of [a, b]) {
    let have = s.knots.filter((k) => k === u).length;
    for (; have < p; have++) s = insertKnot(s, u, { ends: true });
  }
  const k = s.knots, i = k.indexOf(a), j = k.indexOf(b);
  const ctrl = s.ctrl.slice(i - 1 + (k.filter((x) => x === a).length - p), j).map((q) => ({ x: q.x, y: q.y }));
  const w = s.weights ? s.weights.slice(i - 1 + (k.filter((x) => x === a).length - p), j) : null;
  const inner = k.filter((x) => x > a && x < b);
  const knots = [...Array(p + 1).fill(a), ...inner, ...Array(p + 1).fill(b)];
  const { fit, st, et, periodic, weights, ...rest } = e;
  void fit; void st; void et; void periodic; void weights;
  const out = { ...rest, closed: false, ctrl, knots, ...(w && w.some((x) => Math.abs(x - 1) > 1e-12) ? { weights: w } : {}) };
  return splineValid(out) ? out : null;
}

/** Two pieces of one closed spline that meet where it starts, as one spline. */
function joinSplines(a, b) {
  const p = a.degree, shift = a.knots[a.knots.length - 1] - b.knots[0];
  const out = { ...a, ctrl: [...a.ctrl, ...b.ctrl.slice(1)], knots: [...a.knots.slice(0, -1), ...b.knots.slice(p + 1).map((k) => k + shift)] };
  if (a.weights || b.weights) out.weights = [...(a.weights || a.ctrl.map(() => 1)), ...(b.weights || b.ctrl.map(() => 1)).slice(1)];
  return splineValid(out) ? out : null;
}

/** One curve object as { max, closed, at, cuts, piece(t0, t1) } or null. */
function curveOf(e, B) {
  if (e.type === 'line') {
    const at = (t) => ({ x: lerp(e.x1, e.x2, t), y: lerp(e.y1, e.y2, t) });
    return { max: 1, closed: false, at, cuts: exactCuts(e, B), piece: (a, b) => {
      const r = subEntity(e, a, b);
      if (r && (e.z1 !== undefined || e.z2 !== undefined)) { r.z1 = lerp(e.z1 || 0, e.z2 || 0, a); r.z2 = lerp(e.z1 || 0, e.z2 || 0, b); }
      return r;
    } };
  }
  if (e.type === 'arc') {
    const [a0, a1] = arcRange(e.a0, e.a1);
    return { max: 1, closed: false, at: (t) => { const a = lerp(a0, a1, t); return { x: e.cx + e.r * Math.cos(a), y: e.cy + e.r * Math.sin(a) }; }, cuts: exactCuts(e, B), piece: (a, b) => subEntity(e, a, b) };
  }
  if (e.type === 'circle') {
    return { max: 1, closed: true, at: (t) => ({ x: e.cx + e.r * Math.cos(t * TAU), y: e.cy + e.r * Math.sin(t * TAU) }), cuts: exactCuts(e, B), piece: (a, b) => ({ ...e, type: 'arc', a0: normAngle(a * TAU), a1: normAngle(b * TAU) }) };
  }
  if (e.type === 'poly') {
    if (e.pts.length < 2) return null;
    const n = e.pts.length, max = e.closed ? n : n - 1;
    const at = (t) => {
      let u = e.closed ? ((t % max) + max) % max : t;
      const i = Math.min(max - 1, Math.floor(u));
      u -= i;
      const p = e.pts[i], q = e.pts[(i + 1) % n];
      if (Math.abs(p.b || 0) <= 1e-12 || dist(p, q) <= 1e-12) return { x: lerp(p.x, q.x, u), y: lerp(p.y, q.y, u) };
      const arc = bulgeArc(p, q, p.b);
      return primPoint(arc, arc.rev ? 1 - u : u);
    };
    return { max, closed: !!e.closed, at, cuts: exactCuts(e, B), piece: (a, b) => polyPiece(e, a, b) };
  }
  if (e.type === 'ellipse') {
    const closed = e.t1 - e.t0 >= TAU - 1e-9;
    const [t0, t1] = closed ? [0, TAU] : arcRange(e.t0, e.t1);
    const ma = Math.hypot(e.mx, e.my), mi = ma * e.ratio, c = e.mx / ma, s = e.my / ma;
    const at = (u) => { const t = t0 + (t1 - t0) * u, x = ma * Math.cos(t), y = mi * Math.sin(t); return { x: e.cx + x * c - y * s, y: e.cy + x * s + y * c }; };
    const us = Array.from({ length: 1441 }, (_, i) => i / 1440);
    return { max: 1, closed, at, cuts: sampledCuts(at, us, B), piece: (a, b) => ({ ...e, t0: normAngle(t0 + (t1 - t0) * a), t1: normAngle(t0 + (t1 - t0) * b) }) };
  }
  if (e.type === 'spline') {
    if (!splineValid(e)) return null;
    const [lo, hi] = domain(e);
    const spans = [];
    for (let i = e.degree; i < e.ctrl.length; i++) if (e.knots[i + 1] > e.knots[i]) spans.push([e.knots[i] - lo, e.knots[i + 1] - lo]);
    const per = Math.max(32, Math.min(512, Math.ceil(20000 / (spans.length || 1))));
    const us = [0];
    for (const [a, b] of spans) for (let i = 1; i <= per; i++) us.push(a + (b - a) * (i / per));
    const at = (u) => pointAt(e, lo + u);
    const max = hi - lo, closed = !!e.closed;
    const piece = (a, b) => {
      if (b <= max + max * 1e-12) return splinePiece(e, lo + a, lo + Math.min(b, max));
      const x = splinePiece(e, lo + a, hi), y = splinePiece(e, lo, lo + b - max);
      return x && y ? joinSplines(x, y) : x || y;
    };
    return { max, closed, at, cuts: sampledCuts(at, us, B), piece };
  }
  return null;
}

// ---------------------------------------------------------------------------
// Hatches

function cutHatch(e, B, keep) {
  const loops = (e.loops || []).map((l) => {
    const pts = [];
    for (let i = 0; i + 1 < l.length; i += 2) pts.push({ x: l[i], y: l[i + 1], b: 0 });
    while (pts.length > 1 && dist(pts[0], pts[pts.length - 1]) <= B.tol) pts.pop();
    return pts;
  }).filter((pts) => pts.length >= 3);
  if (!loops.length) return { state: 'skip' };
  const insideHatch = (p) => loops.reduce((v, l) => (insidePoly(p, l) ? !v : v), false);
  // does the boundary touch the hatch's area at all?
  let crosses = B.pts.some((p) => insideHatch(p));
  const sides = new Set();
  for (const l of loops) {
    for (let i = 0; i < l.length && !crosses; i++) {
      const a = l[i], b = l[(i + 1) % l.length];
      const seg = { k: 'L', x1: a.x, y1: a.y, x2: b.x, y2: b.y };
      if (B.prims.some((q) => intersect(seg, q).length)) crosses = true;
      else if (!onBoundary(B, a)) sides.add(insideBoundary(B, a));
    }
  }
  if (!crosses && sides.size < 2) return (sides.has(false) ? 'out' : 'in') === keep ? { state: 'same' } : { state: 'gone', gone: [e] };
  const R = regionBoolean(keep === 'in' ? 'intersect' : 'subtract', loops.map((pts) => ({ type: 'poly', closed: true, pts })), [B.poly]);
  if (R.error === 'apart' || R.error === 'nothing') return { state: 'gone', gone: [e] };
  if (R.error) return { state: 'skip' };
  const flat = (poly) => {
    const out = [];
    for (const q of polyPrims(poly)) {
      if (q.k === 'L') { out.push(q.x1, q.y1); continue; }
      const n = Math.max(2, Math.ceil(256 * (q.a1 - q.a0) / TAU));
      for (let i = 0; i < n; i++) { const p = primPoint(q, q.rev ? 1 - i / n : i / n); out.push(p.x, p.y); }
    }
    out.push(out[0], out[1]);
    return out;
  };
  const cutLoops = R.loops.filter((l) => l.pts.length >= 2).map(flat).filter((l) => l.length >= 8);
  if (!cutLoops.length) return { state: 'gone', gone: [e] };
  const linked = isLinked(e) || !!e.assoc;
  const piece = { ...(linked ? unlinkHatch(e) : e), loops: cutLoops };
  // what goes, for the preview: the outline of the other part
  const O = regionBoolean(keep === 'in' ? 'subtract' : 'intersect', loops.map((pts) => ({ type: 'poly', closed: true, pts })), [B.poly]);
  const gone = (O.loops || []).map((l) => ({ type: 'poly', closed: true, pts: l.pts }));
  return { state: 'cut', pieces: [piece], gone, ...(linked ? { untied: true } : {}) };
}

// ---------------------------------------------------------------------------
// Regions (the REGION command's result: closed polylines in one named group) are cut as areas, holes kept

/** `members` = every loop of one region → { state: 'same' | 'skip' } | { state: 'gone', gone } | { state: 'cut', loops, gone } */
export function cutRegion(members, B, keep) {
  const loops = members.map((e) => e.pts);
  const insideRegion = (p) => members.reduce((v, e) => (insideBoundary(boundaryFromPoints(e.pts), p) ? !v : v), false);
  if (members.some((e) => boundaryFromPoints(e.pts).error)) return { state: 'skip' };
  let crosses = B.pts.some((p) => insideRegion(p) && !members.some((e) => onBoundary(boundaryFromPoints(e.pts), p)));
  const sides = new Set();
  for (const e of members) {
    for (const s of polyPrims({ ...e, closed: true })) {
      if (crosses) break;
      for (const t of [0, 0.25, 0.5, 0.75]) { const p = primPoint(s, t); if (!onBoundary(B, p, B.tol * 10)) sides.add(insideBoundary(B, p)); }
      if (B.prims.some((q) => intersect(s, q).length)) crosses = true;
    }
  }
  if (!crosses && sides.size === 1) return sides.has(keep === 'in') ? { state: 'same' } : { state: 'gone', gone: members };
  const poly = (pts) => ({ type: 'poly', closed: true, pts });
  const R = regionBoolean(keep === 'in' ? 'intersect' : 'subtract', loops.map(poly), [B.poly]);
  if (R.error === 'apart' || R.error === 'nothing') return { state: 'gone', gone: members };
  if (R.error) return { state: 'skip' };
  const O = regionBoolean(keep === 'in' ? 'subtract' : 'intersect', loops.map(poly), [B.poly]);
  return { state: 'cut', loops: R.loops.map((l) => l.pts), gone: (O.loops || []).map((l) => poly(l.pts)) };
}

// ---------------------------------------------------------------------------
// The plan

export function refPoint(e, blocks) {
  if (Number.isFinite(e.x) && Number.isFinite(e.y)) return { x: e.x, y: e.y };
  for (const p of [e.p1, e.c, e.center, e.p, e.pts?.[0]]) if (p && Number.isFinite(p.x) && Number.isFinite(p.y)) return p;
  const b = entityBounds(e, blocks);
  return validBounds(b) ? { x: (b.minX + b.maxX) / 2, y: (b.minY + b.maxY) / 2 } : null;
}

export function cutEntity(e, B, keep, blocks = null) {
  if (WHOLE.has(e.type)) {
    const p = refPoint(e, blocks);
    if (!p) return { state: 'skip' };
    return insideBoundary(B, p) === (keep === 'in') ? { state: 'same', whole: true } : { state: 'gone', gone: [e], whole: true };
  }
  if (e.type === 'hatch') return cutHatch(e, B, keep);
  if (e.ext) return { state: 'skip' };   // an add-on's or another program's own object: never taken apart
  const c = curveOf(e, B);
  if (!c) return { state: 'skip' };
  const R = runs(c, B, keep);
  if (R.uniform === true) return { state: 'same' };
  if (R.uniform === false) return { state: 'gone', gone: [e] };
  const make = (list) => list.map(([a, b]) => c.piece(a, b)).filter(Boolean);
  const pieces = make(R.kept);
  return pieces.length ? { state: 'cut', pieces, gone: make(R.gone) } : { state: 'gone', gone: [e] };
}

export function planCut(entities, B, keep, blocks = null) {
  const out = { items: [], cut: 0, erased: 0, wholeKept: 0, wholeErased: 0, untied: 0, skipped: 0, regions: 0 };
  const regions = new Map();
  for (const e of entities) { const k = regionKey(e); if (k) (regions.get(k) || regions.set(k, []).get(k)).push(e); }
  for (const members of regions.values()) {
    const r = cutRegion(members, B, keep);
    if (r.state === 'skip') out.skipped += members.length;
    else if (r.state === 'gone') out.erased += members.length;
    else if (r.state === 'cut') out.regions++;
    out.items.push({ e: members[0], members, r });
  }
  for (const e of entities) {
    if (regionKey(e)) continue;
    const r = cutEntity(e, B, keep, blocks);
    if (r.state === 'skip') out.skipped++;
    else if (r.whole) { if (r.state === 'gone') out.wholeErased++; else out.wholeKept++; }
    else if (r.state === 'gone') out.erased++;
    else if (r.state === 'cut') out.cut++;
    if (r.untied) out.untied++;
    out.items.push({ e, r });
  }
  return out;
}

// ---------------------------------------------------------------------------
// 3D: the boundary pushed straight through along d

const sub3 = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot3 = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross3 = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit3 = (a) => { const L = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / L, a[1] / L, a[2] / L]; };

/** Two axes across d, and the ring seen along it (null when the boundary is seen edge-on). */
export function acrossView(ring, d) {
  const u = unit3(cross3(Math.abs(d[2]) > 0.9 ? [0, 1, 0] : [0, 0, 1], d)), v = cross3(d, u);
  const flat = ring.map((p) => ({ x: dot3(p, u), y: dot3(p, v) }));
  let per = 0;
  for (let i = 0; i < flat.length; i++) per += dist(flat[i], flat[(i + 1) % flat.length]);
  const area = signedArea(flat);
  return Math.abs(area) > per * per * 1e-6 ? { u, v, flat, area } : null;
}

export function prismPolys(ring, d, half) {
  const F = acrossView(ring, d);
  if (!F) return null;
  const R = F.area > 0 ? ring : [...ring].reverse();   // counter-clockwise seen from the end d points to
  const hi = R.map((p) => [p[0] + d[0] * half, p[1] + d[1] * half, p[2] + d[2] * half]);
  const lo = R.map((p) => [p[0] - d[0] * half, p[1] - d[1] * half, p[2] - d[2] * half]);
  // the cap corners: all in one plane across d, so each cap is flat even when the ring's points are not
  const level = (p, h) => { const k = h - dot3(sub3(p, R[0]), d); return [p[0] + d[0] * k, p[1] + d[1] * k, p[2] + d[2] * k]; };
  const top = hi.map((p) => level(p, half)), bot = lo.map((p) => level(p, -half));
  const faces = [top, [...bot].reverse()];
  for (let i = 0; i < R.length; i++) { const j = (i + 1) % R.length; faces.push([bot[i], bot[j], top[j], top[i]]); }
  return faces;
}

export function prismRelation(tris, ring, d) {
  const F = acrossView(ring, d);
  if (!F) return 'cross';
  const { u, v, flat } = F, at = (p) => ({ x: dot3(p, u), y: dot3(p, v) });
  let size = 0;
  for (const p of flat) size = Math.max(size, Math.abs(p.x - flat[0].x), Math.abs(p.y - flat[0].y));
  const tol = size * 1e-7;
  const near = (p) => flat.some((a, i) => distToPrim({ k: 'L', x1: a.x, y1: a.y, x2: flat[(i + 1) % flat.length].x, y2: flat[(i + 1) % flat.length].y }, p) <= tol);
  let sawIn = false, sawOut = false;
  const note = (p) => { if (near(p)) return; if (insidePoly(p, flat)) sawIn = true; else sawOut = true; };
  for (const t of tris) {
    const q = t.map(at);
    for (let i = 0; i < 3; i++) {
      for (let j = 0; j < flat.length; j++) if (segCross(q[i], q[(i + 1) % 3], flat[j], flat[(j + 1) % flat.length])) return 'cross';
      note(q[i]);
      note({ x: (q[i].x + q[(i + 1) % 3].x) / 2, y: (q[i].y + q[(i + 1) % 3].y) / 2 });
    }
    note({ x: (q[0].x + q[1].x + q[2].x) / 3, y: (q[0].y + q[1].y + q[2].y) / 3 });
    if (Math.abs(signedArea(q)) > size * size * 1e-12 && flat.some((p) => !near(p) && insidePoly(p, q))) return 'cross';
    if (sawIn && sawOut) return 'cross';
  }
  return sawOut ? 'out' : 'in';
}

/** A flat convex polygon split by the plane n·p = c → [the part with n·p ≥ c, the part below] (either may be null). */
function splitPoly(poly, n, c, eps) {
  const s = poly.map((p) => dot3(n, p) - c);
  if (s.every((x) => x >= -eps)) return [poly, null];
  if (s.every((x) => x <= eps)) return [null, poly];
  const front = [], back = [];
  for (let i = 0; i < poly.length; i++) {
    const j = (i + 1) % poly.length, p = poly[i], q = poly[j];
    if (s[i] >= -eps) front.push(p);
    if (s[i] <= eps) back.push(p);
    if ((s[i] > eps && s[j] < -eps) || (s[i] < -eps && s[j] > eps)) {
      const t = s[i] / (s[i] - s[j]), x = [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t, p[2] + (q[2] - p[2]) * t];
      front.push(x); back.push(x);
    }
  }
  return [front.length >= 3 ? front : null, back.length >= 3 ? back : null];
}

export function clipTrisByPrism(tris, ring, d, keep) {
  const F = acrossView(ring, d);
  if (!F) return [];
  const R = F.area > 0 ? ring : [...ring].reverse();
  const flat = F.area > 0 ? F.flat : [...F.flat].reverse();
  const idx = earcut(flat.flatMap((p) => [p.x, p.y]), [], 2);
  let size = 0;
  for (const p of flat) size = Math.max(size, Math.abs(p.x - flat[0].x), Math.abs(p.y - flat[0].y));
  const eps = size * 1e-9;
  // one convex piece of the prism per ear: three planes that hold the direction d, normals pointing in
  const ears = [];
  for (let i = 0; i < idx.length; i += 3) {
    let tri = [R[idx[i]], R[idx[i + 1]], R[idx[i + 2]]];
    const a = signedArea([flat[idx[i]], flat[idx[i + 1]], flat[idx[i + 2]]]);
    if (Math.abs(a) <= size * size * 1e-14) continue;
    if (a < 0) tri = [tri[0], tri[2], tri[1]];
    ears.push(tri.map((p, k) => { const n = unit3(cross3(d, sub3(tri[(k + 1) % 3], p))); return { n, c: dot3(n, p) }; }));
  }
  const out = [];
  const emit = (poly) => {
    for (let i = 1; i + 1 < poly.length; i++) {
      const c = cross3(sub3(poly[i], poly[0]), sub3(poly[i + 1], poly[0]));
      if (Math.hypot(c[0], c[1], c[2]) > eps * eps) out.push([poly[0], poly[i], poly[i + 1]]);
    }
  };
  for (const t of tris) {
    let rest = [t];
    for (const ear of ears) {
      const next = [];
      for (let poly of rest) {
        const outside = [];
        for (const { n, c } of ear) {
          const [front, back] = splitPoly(poly, n, c, eps);
          if (back) outside.push(back);
          poly = front;
          if (!poly) break;
        }
        if (poly) { if (keep === 'in') emit(poly); next.push(...outside); }
        else next.push(...(outside.length ? outside : []));
      }
      rest = next;
    }
    if (keep === 'out') for (const poly of rest) emit(poly);
  }
  return out;
}
