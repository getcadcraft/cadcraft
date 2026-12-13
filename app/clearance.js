/* SPDX-License-Identifier: Apache-2.0 */
/* i18n-ignore-file — results are read by the assistant program, not shown to the person. */
/**
 * clearance.js — the smallest gap between objects (MW.351), DOM-free. Our own geometry over the line and arc primitives that
 * geom.js `prims` gives every object (polyline bulges, circles, ellipses and splines already sampled by it, hatch boundaries,
 * block contents transformed and nested; text, dimensions and attribute text as their boxes, marked `box`):
 *   clearanceBetween(entA, entB, blocks)         → {distance, point_a, point_b, touching, box} (one pair, exact for lines and arcs)
 *   clearancePairs(setA, setB|null, {blocks, minGap, limit}) → {pairs, looked_at, truncated, box_measured, candidates}
 *   cloudAround(pa, pb, size)                    → a closed polyline outline for a revision cloud round the pair
 * A grid index on the boxes picks the candidates; no pair is compared blindly. Splines and ellipses are measured on the
 * polyline geom.js draws them with (its own flattening tolerance), so their gap is that of the drawn curve.
 */
import { prims, primBounds, emptyBounds, validBounds, entityBounds } from './geom.js';

const TAU = Math.PI * 2;
const TOUCH = 1e-9;
const norm = (a) => { a %= TAU; return a < 0 ? a + TAU : a; };

const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);

function onArc(p, x, y) {
  if (p.full) return true;
  const sweep = p.a1 - p.a0;
  if (sweep >= TAU - 1e-12) return true;
  return norm(Math.atan2(y - p.cy, x - p.cx) - p.a0) <= sweep + 1e-12;
}
const arcEnd = (p, t) => { const a = p.a0 + (p.a1 - p.a0) * t; return { x: p.cx + p.r * Math.cos(a), y: p.cy + p.r * Math.sin(a) }; };

/** Closest point of segment p to q. */
function nearOnSeg(p, q) {
  const dx = p.x2 - p.x1, dy = p.y2 - p.y1, L = dx * dx + dy * dy;
  const t = L < 1e-30 ? 0 : Math.max(0, Math.min(1, ((q.x - p.x1) * dx + (q.y - p.y1) * dy) / L));
  return { x: p.x1 + dx * t, y: p.y1 + dy * t };
}
/** Closest point of arc p to q. */
function nearOnArc(p, q) {
  const vx = q.x - p.cx, vy = q.y - p.cy, m = Math.hypot(vx, vy);
  if (m > 1e-15 && onArc(p, q.x, q.y)) return { x: p.cx + (vx / m) * p.r, y: p.cy + (vy / m) * p.r };
  const s = arcEnd(p, 0), e = arcEnd(p, 1);
  if (p.full || m <= 1e-15) return m <= 1e-15 && !p.full ? (dist(q, s) <= dist(q, e) ? s : e) : { x: p.cx + p.r, y: p.cy };
  return dist(q, s) <= dist(q, e) ? s : e;
}
const near = (p, q) => (p.k === 'L' ? nearOnSeg(p, q) : nearOnArc(p, q));

function segSeg(a, b) {
  const rx = a.x2 - a.x1, ry = a.y2 - a.y1, sx = b.x2 - b.x1, sy = b.y2 - b.y1;
  const den = rx * sy - ry * sx;
  if (Math.abs(den) > 1e-18) {
    const t = ((b.x1 - a.x1) * sy - (b.y1 - a.y1) * sx) / den, u = ((b.x1 - a.x1) * ry - (b.y1 - a.y1) * rx) / den;
    if (t >= -1e-12 && t <= 1 + 1e-12 && u >= -1e-12 && u <= 1 + 1e-12) { return { x: a.x1 + rx * t, y: a.y1 + ry * t }; }
  }
  return null;
}
/** Where a segment meets a circle's arc: a point, or null. */
function segArcHit(s, c) {
  const dx = s.x2 - s.x1, dy = s.y2 - s.y1, fx = s.x1 - c.cx, fy = s.y1 - c.cy;
  const A = dx * dx + dy * dy, B = 2 * (fx * dx + fy * dy), C = fx * fx + fy * fy - c.r * c.r;
  if (A < 1e-30) return null;
  const D = B * B - 4 * A * C;
  if (D < 0) return null;
  const sq = Math.sqrt(D);
  for (const t of [(-B - sq) / (2 * A), (-B + sq) / (2 * A)]) {
    if (t < -1e-12 || t > 1 + 1e-12) continue;
    const x = s.x1 + dx * t, y = s.y1 + dy * t;
    if (onArc(c, x, y)) return { x, y };
  }
  return null;
}
function arcArcHit(a, b) {
  const dx = b.cx - a.cx, dy = b.cy - a.cy, d = Math.hypot(dx, dy);
  if (d < 1e-15 || d > a.r + b.r + 1e-12 || d < Math.abs(a.r - b.r) - 1e-12) return null;
  const x = (a.r * a.r - b.r * b.r + d * d) / (2 * d), h2 = a.r * a.r - x * x, h = h2 > 0 ? Math.sqrt(h2) : 0;
  const mx = a.cx + (dx * x) / d, my = a.cy + (dy * x) / d;
  for (const sg of [1, -1]) {
    const px = mx - (sg * dy * h) / d, py = my + (sg * dx * h) / d;
    if (onArc(a, px, py) && onArc(b, px, py)) return { x: px, y: py };
  }
  return null;
}

/** Nearest pair of points of two primitives (lines {k:'L'}, arcs and circles {k:'A'}): {d, a, b}. */
export function primDistance(p, q) {
  let hit = null;
  if (p.k === 'L' && q.k === 'L') hit = segSeg(p, q);
  else if (p.k === 'L') hit = segArcHit(p, q);
  else if (q.k === 'L') hit = segArcHit(q, p);
  else hit = arcArcHit(p, q);
  if (hit) return { d: 0, a: hit, b: hit };
  // no meeting: the nearest is at one of the stationary points — an end of either, or the foot of a centre on a line, or the line of centres
  const cands = [];   // each: a point on p
  const ends = (r) => (r.k === 'L' ? [{ x: r.x1, y: r.y1 }, { x: r.x2, y: r.y2 }] : r.full ? [] : [arcEnd(r, 0), arcEnd(r, 1)]);
  for (const e of ends(p)) cands.push([e, null]);
  for (const e of ends(q)) cands.push([null, e]);
  if (p.k === 'L' && q.k === 'A') cands.push([nearOnSeg(p, { x: q.cx, y: q.cy }), null]);
  if (q.k === 'L' && p.k === 'A') cands.push([null, nearOnSeg(q, { x: p.cx, y: p.cy })]);
  if (p.k === 'A' && q.k === 'A') {
    const dx = q.cx - p.cx, dy = q.cy - p.cy, d = Math.hypot(dx, dy);
    if (d > 1e-15) for (const s of [1, -1]) { cands.push([{ x: p.cx + (s * dx / d) * p.r, y: p.cy + (s * dy / d) * p.r }, null]); cands.push([null, { x: q.cx - (s * dx / d) * q.r, y: q.cy - (s * dy / d) * q.r }]); }
    else cands.push([{ x: p.cx + p.r, y: p.cy }, null]);   // concentric: the gap is the radii's difference everywhere both sweep
  }
  let best = { d: Infinity, a: null, b: null };
  for (const [pa, qb] of cands) {
    const a = pa ? (p.k === 'A' && !onArc(p, pa.x, pa.y) ? null : pa) : null, b = qb ? (q.k === 'A' && !onArc(q, qb.x, qb.y) ? null : qb) : null;
    if (a) { const b2 = near(q, a); const d = dist(a, b2); if (d < best.d) best = { d, a, b: b2 }; }
    if (b) { const a2 = near(p, b); const d = dist(a2, b); if (d < best.d) best = { d, a: a2, b }; }
  }
  return best;
}

const pbox = (p) => primBounds(p, emptyBounds());
const boxGap = (a, b) => Math.hypot(Math.max(0, a.minX - b.maxX, b.minX - a.maxX), Math.max(0, a.minY - b.maxY, b.minY - a.maxY));

/** An object as primitives with their boxes. */
function shapeOf(e, blocks) {
  const ps = prims(e, blocks);
  const items = [], box = emptyBounds();
  let byBox = false;
  for (const p of ps) {
    const b = pbox(p);
    if (!validBounds(b)) continue;
    if (p.box) byBox = true;
    items.push({ p, b });
    box.minX = Math.min(box.minX, b.minX); box.minY = Math.min(box.minY, b.minY); box.maxX = Math.max(box.maxX, b.maxX); box.maxY = Math.max(box.maxY, b.maxY);
  }
  if (!items.length && e.type === 'point') { const q = { x: e.x, y: e.y }; return { e, items: [{ p: { k: 'L', x1: q.x, y1: q.y, x2: q.x, y2: q.y }, b: { minX: q.x, minY: q.y, maxX: q.x, maxY: q.y } }], box: { minX: q.x, minY: q.y, maxX: q.x, maxY: q.y }, byBox: false }; }
  return { e, items, box, byBox };
}

function between(sa, sb, cap) {
  let best = { d: Infinity, a: null, b: null };
  for (const x of sa.items) {
    if (boxGap(x.b, sb.box) >= Math.min(best.d, cap)) continue;
    for (const y of sb.items) {
      if (boxGap(x.b, y.b) >= Math.min(best.d, cap)) continue;
      const r = primDistance(x.p, y.p);
      if (r.d < best.d) { best = r; if (best.d <= TOUCH) return best; }
    }
  }
  return best;
}
const pt = (p) => ({ x: Math.round(p.x * 1e9) / 1e9, y: Math.round(p.y * 1e9) / 1e9 });
const out = (sa, sb, r) => { const d = r.d <= TOUCH ? 0 : Math.round(r.d * 1e9) / 1e9; return { a: sa.e.id, b: sb.e.id, distance: d, point_a: pt(r.a), point_b: pt(r.b), touching: d === 0, box: sa.byBox || sb.byBox }; };

/** One pair: {a, b, distance, point_a, point_b, touching}; distance null when one has nothing to measure. */
export function clearanceBetween(ea, eb, blocks) {
  const sa = shapeOf(ea, blocks), sb = shapeOf(eb, blocks);
  if (!sa.items.length || !sb.items.length) return null;
  return out(sa, sb, between(sa, sb, Infinity));
}

/**
 * Every pair (a in A, b in B; or inside A when B is null) no farther apart than `minGap`, nearest first. Without `minGap` the
 * search widens until `limit` pairs are found or the drawing is covered. {pairs, looked_at, truncated, box_measured, candidates}
 */
export function clearancePairs(A, B, { blocks, minGap = null, limit = 200 } = {}) {
  const sa = A.map((e) => shapeOf(e, blocks)).filter((s) => s.items.length);
  const sbAll = B ? B.map((e) => shapeOf(e, blocks)).filter((s) => s.items.length) : sa;
  const lookedAt = sa.length + (B ? sbAll.length : 0);
  const boxed = new Set();
  let candidates = 0;
  const run = (t) => {
    const all = [];
    // grid over the B boxes (cell about t, or the typical size when t is 0)
    const bb = emptyBounds();
    for (const s of sbAll) { bb.minX = Math.min(bb.minX, s.box.minX); bb.minY = Math.min(bb.minY, s.box.minY); bb.maxX = Math.max(bb.maxX, s.box.maxX); bb.maxY = Math.max(bb.maxY, s.box.maxY); }
    if (!validBounds(bb)) return all;
    const avg = sbAll.reduce((n, s) => n + Math.max(s.box.maxX - s.box.minX, s.box.maxY - s.box.minY), 0) / sbAll.length;
    const span = Math.max(bb.maxX - bb.minX, bb.maxY - bb.minY, 1e-9);
    const cell = Math.max(t, avg, span / 512, 1e-9);
    const grid = new Map(), big = [];
    const key = (i, j) => i + ',' + j;
    sbAll.forEach((s, idx) => {
      const i0 = Math.floor((s.box.minX - t) / cell), i1 = Math.floor((s.box.maxX + t) / cell), j0 = Math.floor((s.box.minY - t) / cell), j1 = Math.floor((s.box.maxY + t) / cell);
      if ((i1 - i0 + 1) * (j1 - j0 + 1) > 400) { big.push(idx); return; }
      for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) { const k = key(i, j); let l = grid.get(k); if (!l) grid.set(k, l = []); l.push(idx); }
    });
    sa.forEach((a, ia) => {
      const seen = new Set(big);
      const i0 = Math.floor(a.box.minX / cell), i1 = Math.floor(a.box.maxX / cell), j0 = Math.floor(a.box.minY / cell), j1 = Math.floor(a.box.maxY / cell);
      if ((i1 - i0 + 1) * (j1 - j0 + 1) > 4000) for (let i = 0; i < sbAll.length; i++) seen.add(i);
      else for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) for (const idx of grid.get(key(i, j)) || []) seen.add(idx);
      for (const ib of seen) {
        const b = sbAll[ib];
        if (b.e.id === a.e.id) continue;
        if (!B && ib <= ia) continue;   // inside one set: each pair once
        if (B && sbAll === sa) continue;
        if (boxGap(a.box, b.box) > t) continue;
        candidates++;
        const r = between(a, b, t);
        if (r.d <= t + 1e-12 && r.a) all.push([a, b, r]);
      }
    });
    return all;
  };
  let found;
  if (minGap != null) found = run(Math.max(0, minGap));
  else {
    const bb = emptyBounds();
    for (const s of sa) { bb.minX = Math.min(bb.minX, s.box.minX); bb.minY = Math.min(bb.minY, s.box.minY); bb.maxX = Math.max(bb.maxX, s.box.maxX); bb.maxY = Math.max(bb.maxY, s.box.maxY); }
    for (const s of sbAll) { bb.minX = Math.min(bb.minX, s.box.minX); bb.minY = Math.min(bb.minY, s.box.minY); bb.maxX = Math.max(bb.maxX, s.box.maxX); bb.maxY = Math.max(bb.maxY, s.box.maxY); }
    const diag = validBounds(bb) ? Math.hypot(bb.maxX - bb.minX, bb.maxY - bb.minY) : 0;
    let t = Math.max(diag / Math.sqrt(Math.max(1, lookedAt)), diag * 1e-6);
    found = run(t);
    while (found.length < limit && t < diag * 1.0000001) { t *= 2; found = run(t); }
  }
  // the unordered pair of two sets that share objects is one pair
  const seenPair = new Set(), res = [];
  found.sort((p, q) => p[2].d - q[2].d || p[0].e.id - q[0].e.id || p[1].e.id - q[1].e.id);
  for (const [a, b, r] of found) {
    const k = Math.min(a.e.id, b.e.id) + ':' + Math.max(a.e.id, b.e.id);
    if (seenPair.has(k)) continue;
    seenPair.add(k); res.push([a, b, r]);
  }
  const truncated = res.length > limit;
  const pairs = res.slice(0, limit).map(([a, b, r]) => { if (a.byBox) boxed.add(a.e.id); if (b.byBox) boxed.add(b.e.id); return out(a, b, r); });
  for (const s of [...sa, ...sbAll]) if (s.byBox) boxed.add(s.e.id);
  return { pairs, looked_at: lookedAt, truncated, box_measured: [...boxed].sort((x, y) => x - y), candidates };
}

/** A closed polyline outline (rounded square) of half-size `h` round the middle of two points, big enough to hold both. */
export function cloudFrame(pa, pb, minHalf) {
  const cx = (pa.x + pb.x) / 2, cy = (pa.y + pb.y) / 2;
  const h = Math.max(minHalf, Math.hypot(pa.x - pb.x, pa.y - pb.y) / 2 * 1.5);
  return [{ x: cx - h, y: cy - h }, { x: cx + h, y: cy - h }, { x: cx + h, y: cy + h }, { x: cx - h, y: cy + h }];
}

export { entityBounds };
