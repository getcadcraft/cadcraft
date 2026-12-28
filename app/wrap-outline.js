/* SPDX-License-Identifier: Apache-2.0 */
/**
 * wrap-outline.js — the engine of WRAPOUTLINE: closed polylines drawn round picked objects, or in the gaps between them. Pure.
 *   outlines(entities, { mode, dist, blocks }) → { polys, nothing } | { error: 'large' | 'dist' | 'flat' | 'failed' | 'empty' }
 *     tight     the outside outline of each group of objects that close something (arcs stay arcs); nothing = the objects in no outline
 *     gaps      every enclosed area whose edge is made of pieces of two or more objects
 *     distance  round everything that lies within `dist` of an object, one outline per group, round corners
 *     hull      the one convex outline round every line end and curve
 * Text, points, hatches, dimensions, leaders and viewports are never outlined (as in BOUNDARY).
 */
import { prims, txEntity, mTranslate, polyPrims, primPoint, intersect } from './geom.js';
import { planarGraph } from './hatch.js';
import { loopToPoly, circlesOf } from './draft-small.js';
import { insideEdges, chainToPoly } from './region2d.js';

const TAU = Math.PI * 2;
export const MODES = ['tight', 'gaps', 'distance', 'hull'];
export const MAX_DIST_EDGES = 6000;     // lines and half circles the outline is cut from
const MAX_DIST_PIECES = 6000;
const HULL_STEP = TAU / 256;   // arcs and circles: a point at least this often (the hull is within 0.01 % of the radius)
const SKIP = new Set(['text', 'point', 'hatch', 'dim', 'mleader', 'viewport']);

/** The pieces of one object that can bound an outline: no text boxes; `endless` keeps construction lines and rays. */
const piecesOf = (e, blocks, endless = false) => (SKIP.has(e.type) ? [] : prims(e, blocks).filter((p) => !p.box && (endless || !p.inf)));

/** A point near the objects: the work is done round it, so drawings far from 0,0 keep their precision. */
function originOf(entities, blocks) {
  for (const e of entities) {
    const p = piecesOf(e, blocks)[0];
    if (p) return p.k === 'L' ? { x: Math.round(p.x1), y: Math.round(p.y1) } : { x: Math.round(p.cx), y: Math.round(p.cy) };
  }
  return { x: 0, y: 0 };
}

const inRing = (q, ring) => {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const a = ring[i], b = ring[j];
    if ((a.y > q.y) !== (b.y > q.y) && q.x < (b.x - a.x) * (q.y - a.y) / (b.y - a.y) + a.x) inside = !inside;
  }
  return inside;
};

export function outlines(entities, { mode = 'tight', dist = 0, blocks = null } = {}) {
  if (mode === 'distance' && !(dist > 0 && Number.isFinite(dist))) return { error: 'dist' };
  const o = originOf(entities, blocks), m = mTranslate(-o.x, -o.y);
  const local = entities.map((e) => (SKIP.has(e.type) ? e : txEntity(e, m)));
  const r = mode === 'distance' ? around(local, dist, blocks) : mode === 'hull' ? hull(local, blocks) : traced(local, mode === 'gaps', blocks);
  if (r.error) return r;
  return { ...r, polys: r.polys.map((p) => ({ type: 'poly', closed: true, pts: p.pts.map((v) => ({ x: v.x + o.x, y: v.y + o.y, b: v.b || 0 })) })) };
}

// ---------------------------------------------------------------------------
// Tight and Gaps: the faces of the graph BOUNDARY searches

function traced(entities, gaps, blocks) {
  const g = planarGraph(entities, blocks, { noBridges: true });
  if (g.error === 'large') return { error: 'large' };
  if (g.error) return { polys: [], nothing: entities.length };
  const flat = (f) => f.ring.flatMap((p) => [p.x, p.y]);
  let faces;
  if (gaps) faces = g.faces.filter((f) => f.area > 0 && f.owners.size >= 2);
  else {
    const outer = g.faces.filter((f) => f.area < 0);
    faces = outer.filter((f) => !outer.some((h) => h !== f && h.area < f.area && inRing(f.ring[0], h.ring)));
  }
  let ext = 1;
  for (const f of faces) for (const p of f.ring) ext = Math.max(ext, Math.abs(p.x), Math.abs(p.y));
  const circles = circlesOf(entities, blocks);
  const polys = faces.map((f) => loopToPoly(flat(f), circles, ext * 4e-6)).filter(Boolean);
  return { polys, nothing: entities.length - g.used.size };
}

// ---------------------------------------------------------------------------
// Distance: the outline is made of the points exactly `d` from the nearest object. Every object gives its two offset sides and a circle
// at each end; these are cut where they cross, the parts nearer than `d` to anything are thrown away and the rest is chained. Holes are
// dropped, so what is left goes round each group.

const at = (cx, cy, r, a) => ({ x: cx + r * Math.cos(a), y: cy + r * Math.sin(a) });
const sweepOf = (p) => { const s = ((p.a1 - p.a0) % TAU + TAU) % TAU; return p.full || s < 1e-12 ? TAU : s; };
const ends = (p) => (p.k === 'L' ? [{ x: p.x1, y: p.y1 }, { x: p.x2, y: p.y2 }] : [at(p.cx, p.cy, p.r, p.a0), at(p.cx, p.cy, p.r, p.a0 + sweepOf(p))]);
/** Where q is along an arc piece: the angle past its start, 0 … 2π. */
const turn = (p, q) => ((Math.atan2(q.y - p.cy, q.x - p.cx) - p.a0) % TAU + TAU) % TAU;
/** Parameter 0 … 1 of the point of p nearest q. */
function nearT(p, q) {
  if (p.k === 'L') {
    const dx = p.x2 - p.x1, dy = p.y2 - p.y1, L2 = dx * dx + dy * dy;
    return L2 ? Math.max(0, Math.min(1, ((q.x - p.x1) * dx + (q.y - p.y1) * dy) / L2)) : 0;
  }
  const sw = sweepOf(p), t = turn(p, q);
  return t <= sw ? t / sw : t - sw < TAU - t ? 1 : 0;
}
const pointAt = (p, t) => (p.k === 'L' ? { x: p.x1 + (p.x2 - p.x1) * t, y: p.y1 + (p.y2 - p.y1) * t } : at(p.cx, p.cy, p.r, p.a0 + (p.a1 - p.a0) * t));
const gap = (p, q) => { const n = pointAt(p, nearT(p, q)); return Math.hypot(n.x - q.x, n.y - q.y); };
const partOf = (p, t0, t1) => (p.k === 'L'
  ? { k: 'L', x1: p.x1 + (p.x2 - p.x1) * t0, y1: p.y1 + (p.y2 - p.y1) * t0, x2: p.x1 + (p.x2 - p.x1) * t1, y2: p.y1 + (p.y2 - p.y1) * t1 }
  : { ...p, a0: p.a0 + (p.a1 - p.a0) * t0, a1: p.a0 + (p.a1 - p.a0) * t1 });
function boxOf(p, grow = 0) {
  if (p.k === 'L') return [Math.min(p.x1, p.x2) - grow, Math.min(p.y1, p.y2) - grow, Math.max(p.x1, p.x2) + grow, Math.max(p.y1, p.y2) + grow];
  return [p.cx - p.r - grow, p.cy - p.r - grow, p.cx + p.r + grow, p.cy + p.r + grow];
}
const meet = (a, b) => a[0] <= b[2] && b[0] <= a[2] && a[1] <= b[3] && b[1] <= a[3];
/** For every box, the indexes of the boxes that meet it (a sweep along x). */
function neighbours(boxes) {
  const order = boxes.map((_, i) => i).sort((i, j) => boxes[i][0] - boxes[j][0]), out = boxes.map(() => []);
  for (let a = 0; a < order.length; a++) {
    const i = order[a];
    for (let b = a + 1; b < order.length && boxes[order[b]][0] <= boxes[i][2]; b++) {
      const j = order[b];
      if (meet(boxes[i], boxes[j])) { out[i].push(j); out[j].push(i); }
    }
  }
  return out;
}

/** The lines and arcs the outline at distance d can be made of. */
export function sides(source, d) {
  const out = [], caps = new Map(), same = d * 1e-7;
  const circleAt = (x, y) => {
    const gx = Math.round(x / same), gy = Math.round(y / same);
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) if (caps.has((gx + i) + ',' + (gy + j))) return;
    caps.set(gx + ',' + gy, 1);
    out.push({ k: 'A', cx: x, cy: y, r: d, a0: 0, a1: TAU });
  };
  for (const p of source) {
    if (p.k === 'L') {
      const L = Math.hypot(p.x2 - p.x1, p.y2 - p.y1);
      if (L > same) {
        const nx = -(p.y2 - p.y1) / L * d, ny = (p.x2 - p.x1) / L * d;
        out.push({ k: 'L', x1: p.x1 - nx, y1: p.y1 - ny, x2: p.x2 - nx, y2: p.y2 - ny }, { k: 'L', x1: p.x2 + nx, y1: p.y2 + ny, x2: p.x1 + nx, y2: p.y1 + ny });
      }
    } else {
      const a1 = p.a0 + sweepOf(p);
      out.push({ k: 'A', cx: p.cx, cy: p.cy, r: p.r + d, a0: p.a0, a1 });
      if (p.r - d > same) out.push({ k: 'A', cx: p.cx, cy: p.cy, r: p.r - d, a0: p.a0, a1 });
      if (sweepOf(p) >= TAU) continue;
    }
    for (const e of ends(p)) circleAt(e.x, e.y);
  }
  return out;
}

/** The loops of points d away from the pieces in `source`; null when they do not close. */
function levelLoops(source, d) {
  let ext = d;
  for (const p of source) for (const v of boxOf(p)) ext = Math.max(ext, Math.abs(v));
  const eps = Math.max(d * 1e-10, ext * 1e-12), join = Math.max(d * 1e-6, ext * 1e-9);
  const cand = sides(source, d), candBoxes = cand.map((p) => boxOf(p, join)), near = neighbours(candBoxes);
  const srcBoxes = source.map((p) => boxOf(p, d));
  // the source pieces that can come within d of each candidate
  const all = [...candBoxes, ...srcBoxes], reach = neighbours(all).slice(0, cand.length).map((l) => l.filter((j) => j >= cand.length).map((j) => j - cand.length));
  const frags = [], seen = new Map();
  cand.forEach((c, i) => {
    const full = c.k === 'A' && c.a1 - c.a0 >= TAU - 1e-12;
    const ts = full ? [0, 0.5, 1] : [0, 1];
    const cut = (x) => { const t = nearT(c, x), y = pointAt(c, t); if (Math.hypot(y.x - x.x, y.y - x.y) <= join) ts.push(t); };
    for (const j of near[i]) { const q = cand[j]; for (const x of intersect(c, q)) cut(x); for (const x of ends(q)) cut(x); }
    ts.sort((a, b) => a - b);
    const len = c.k === 'L' ? Math.hypot(c.x2 - c.x1, c.y2 - c.y1) : c.r * (c.a1 - c.a0);
    let from = 0;
    for (const t of ts) {
      if ((t - from) * len <= join * 0.5) continue;
      const f = partOf(c, from, t), m = pointAt(c, (from + t) / 2);
      from = t;
      if (reach[i].some((k) => gap(source[k], m) < d - eps)) continue;
      // the same piece met twice (two objects lying along each other)
      const gx = Math.floor(m.x / join), gy = Math.floor(m.y / join);
      let twice = false;
      for (let a = -1; a <= 1 && !twice; a++) for (let b = -1; b <= 1 && !twice; b++) twice = (seen.get((gx + a) + ',' + (gy + b)) || []).some((n) => Math.hypot(n.x - m.x, n.y - m.y) <= join);
      if (twice) continue;
      const k = gx + ',' + gy, l = seen.get(k);
      if (l) l.push(m); else seen.set(k, [m]);
      frags.push(f);
    }
  });
  // chain: each time on to the piece whose end is nearest
  const tips = frags.map((f) => ends(f.k === 'A' ? { ...f, full: false } : f)), cell = join * 4, grid = new Map();
  tips.forEach((t, i) => t.forEach((q, e) => { const k = Math.floor(q.x / cell) + ',' + Math.floor(q.y / cell); const l = grid.get(k); if (l) l.push([i, e]); else grid.set(k, [[i, e]]); }));
  const used = new Array(frags.length).fill(false), loops = [];
  for (let s = 0; s < frags.length; s++) {
    if (used[s]) continue;
    used[s] = true;
    const chain = [{ f: frags[s], rev: false }], start = tips[s][0];
    let cur = tips[s][1], closed = false;
    for (let guard = 0; guard <= frags.length; guard++) {
      let best = null, bd = join * 4;
      const gx = Math.floor(cur.x / cell), gy = Math.floor(cur.y / cell);
      for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (const [i, e] of grid.get((gx + a) + ',' + (gy + b)) || []) {
        if (used[i]) continue;
        const h = Math.hypot(tips[i][e].x - cur.x, tips[i][e].y - cur.y);
        if (h < bd) { bd = h; best = [i, e]; }
      }
      const home = Math.hypot(cur.x - start.x, cur.y - start.y);
      if (home < join * 4 && (!best || home <= bd)) { closed = true; break; }
      if (!best) break;
      const [i, e] = best;
      used[i] = true;
      chain.push({ f: frags[i], rev: e === 1 });
      cur = tips[i][1 - e];
    }
    if (!closed) return null;
    const poly = chainToPoly(chain);
    if (poly && poly.pts.length >= 2) loops.push({ type: 'poly', closed: true, pts: poly.pts });
  }
  return loops;
}

/** Only the loops that lie in no other loop (the loops never cross each other). */
function outerOnly(loops) {
  const set = loops.map((l) => ({ l, ps: polyPrims(l) }));
  for (const s of set) s.b = s.ps.reduce((b, p) => { const c = boxOf(p); return [Math.min(b[0], c[0]), Math.min(b[1], c[1]), Math.max(b[2], c[2]), Math.max(b[3], c[3])]; }, [Infinity, Infinity, -Infinity, -Infinity]);
  const area = (b) => (b[2] - b[0]) * (b[3] - b[1]);
  return set.filter((a) => {
    const q = primPoint(a.ps[0], 0.5);
    return !set.some((c) => c !== a && area(c.b) > area(a.b) && meet(a.b, c.b) && insideEdges(q, c.ps, Math.max(1, ...c.b.map(Math.abs))));
  }).map((s) => s.l);
}

function around(entities, d, blocks) {
  const source = [];
  let nothing = 0;
  for (const e of entities) {
    const ps = piecesOf(e, blocks);
    if (!ps.length) nothing++;
    source.push(...ps);
    if (source.length > MAX_DIST_PIECES) return { error: 'large' };
  }
  if (!source.length) return { error: 'empty' };
  if (sides(source, d).reduce((n, p) => n + (p.k === 'A' ? 2 : 1), 0) > MAX_DIST_EDGES) return { error: 'large' };
  // two edges that only just touch can leave a chain open: the distance a hair larger or smaller settles it
  for (const grow of [0, 3e-6, -7e-6]) {
    const loops = levelLoops(source, d * (1 + grow));
    if (loops) return { polys: outerOnly(loops), nothing };
  }
  return { error: 'failed' };
}

// ---------------------------------------------------------------------------
// Hull

const loop = (pts) => ({ type: 'poly', closed: true, pts: pts.map(([x, y]) => ({ x, y, b: 0 })) });

function hull(entities, blocks) {
  const pts = [];
  let nothing = 0;
  for (const e of entities) {
    const ps = piecesOf(e, blocks);
    if (!ps.length) nothing++;
    for (const p of ps) {
      if (p.k === 'L') { pts.push([p.x1, p.y1], [p.x2, p.y2]); continue; }
      let sweep = ((p.a1 - p.a0) % TAU + TAU) % TAU;
      if (p.full || sweep < 1e-12) sweep = TAU;
      const n = Math.max(1, Math.ceil(sweep / HULL_STEP - 1e-9));
      for (let i = 0; i <= n; i++) { const a = p.a0 + sweep * i / n; pts.push([p.cx + p.r * Math.cos(a), p.cy + p.r * Math.sin(a)]); }
    }
  }
  if (!pts.length) return { error: 'empty' };
  const h = convexOutline(pts);
  return h ? { polys: [loop(h)], nothing } : { error: 'flat' };
}

/** The convex outline of [x, y] points, anticlockwise, without points on a straight side; null when they all lie on one line. */
export function convexOutline(points) {
  const P = [...points].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  let ext = 0;
  for (const p of P) ext = Math.max(ext, Math.abs(p[0] - P[0][0]), Math.abs(p[1] - P[0][1]));
  const flat = ext * ext * 1e-12, near = ext * 1e-9;
  const cross = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const half = (list) => {
    const out = [];
    for (const p of list) {
      const last = out[out.length - 1];
      if (last && Math.abs(last[0] - p[0]) <= near && Math.abs(last[1] - p[1]) <= near) continue;
      while (out.length >= 2 && cross(out[out.length - 2], out[out.length - 1], p) <= flat) out.pop();
      out.push(p);
    }
    out.pop();
    return out;
  };
  const h = [...half(P), ...half([...P].reverse())];
  return h.length >= 3 ? h : null;
}
