/* SPDX-License-Identifier: Apache-2.0 */
/**
 * view-cut.js (0.16): cut the shown polygons of the model by section planes and close each cut solid with flat caps. DOM-free, 64-bit.
 * Our own method: each plane in turn clips every polygon to its kept side; the edges left open on the plane are chained into loops
 * (outer loops and holes), and the loops are triangulated into cap faces. Only closed parts of an object are capped, so an open box
 * is cut but not filled, as in the 3D view. A later plane clips the earlier caps like any other face, so a box leaves clean corners.
 *
 *   cutPolys(polys, planes) → polys
 *     polys   [{obj, pts:[[x,y,z]…], col}] (not changed)
 *     planes  [{n: unit normal pointing at what is cut away, d}] : what is kept has n·p <= d
 *   the result adds caps as triangles {obj, pts, col: null, cap: <plane index>, n}
 */
import { earcut } from './earcut.js';

const EPS = 1e-7;
const q = (v) => Math.round(v * 1e6);
export const vkey = (p) => q(p[0]) + ',' + q(p[1]) + ',' + q(p[2]);
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
function newell(pts) {
  let x = 0, y = 0, z = 0;
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i], b = pts[(i + 1) % pts.length];
    x += (a[1] - b[1]) * (a[2] + b[2]); y += (a[2] - b[2]) * (a[0] + b[0]); z += (a[0] - b[0]) * (a[1] + b[1]);
  }
  return [x, y, z];
}
/** The two axes of a plane with normal n, with ex × ey = n. */
export function planeBasis(n) {
  const up = Math.abs(n[2]) > 0.99 ? [0, 1, 0] : [0, 0, 1];
  let ex = cross(up, n);
  const l = Math.hypot(...ex) || 1; ex = ex.map((v) => v / l);
  return { ex, ey: cross(n, ex) };
}
const area2 = (lp) => { let s = 0; for (let i = 0; i < lp.length; i++) { const a = lp[i], b = lp[(i + 1) % lp.length]; s += a[0] * b[1] - b[0] * a[1]; } return s / 2; };
export function insideLoop(lp, p) {
  let c = false;
  for (let i = 0, j = lp.length - 1; i < lp.length; j = i++) {
    const a = lp[i], b = lp[j];
    if ((a[1] > p[1]) !== (b[1] > p[1]) && p[0] < a[0] + ((p[1] - a[1]) / (b[1] - a[1])) * (b[0] - a[0])) c = !c;
  }
  return c;
}

/** Triangles of a polygon, as corner lists. */
function triangulate(pts) {
  if (pts.length === 3) return [pts];
  const n = newell(pts), a = n.map(Math.abs);
  const [u, v] = a[0] >= a[1] && a[0] >= a[2] ? [1, 2] : a[1] >= a[2] ? [0, 2] : [0, 1];
  const flat = []; for (const p of pts) flat.push(p[u], p[v]);
  const idx = earcut(flat, []);
  const out = [];
  for (let k = 0; k + 2 < idx.length; k += 3) {
    const t = [pts[idx[k]], pts[idx[k + 1]], pts[idx[k + 2]]];
    if (dot(newell(t), n) < 0) t.reverse();   // keep the polygon's own facing
    out.push(t);
  }
  return out;
}

/** The connected parts of each object, and whether each part is closed (every edge met the same number of times both ways). */
function parts(polys) {
  const parent = Int32Array.from({ length: polys.length }, (_, i) => i);
  const find = (i) => { while (parent[i] !== i) { parent[i] = parent[parent[i]]; i = parent[i]; } return i; };
  const edges = new Map();
  polys.forEach((p, i) => {
    for (let k = 0; k < p.pts.length; k++) {
      const a = vkey(p.pts[k]), b = vkey(p.pts[(k + 1) % p.pts.length]);
      if (a === b) continue;
      const key = p.obj + '#' + (a < b ? a + '>' + b : b + '>' + a);
      let e = edges.get(key);
      if (!e) edges.set(key, e = { first: i, balance: 0 });
      else parent[find(i)] = find(e.first);
      e.balance += a < b ? 1 : -1;
    }
  });
  const open = new Set();
  for (const e of edges.values()) if (e.balance !== 0) open.add(find(e.first));
  return polys.map((p, i) => { const r = find(i); return { part: r, closed: !open.has(r) }; });
}

/** Clip one convex polygon to n·p <= d. */
function clipConvex(pts, dist) {
  const out = [];
  for (let i = 0; i < pts.length; i++) {
    const j = (i + 1) % pts.length, a = pts[i], b = pts[j], da = dist[i], db = dist[j];
    if (da <= 0) out.push(a);
    if ((da < 0 && db > 0) || (da > 0 && db < 0)) {
      // worked from the same end whichever way the edge is walked, so two faces sharing it get the same point to the bit
      const [p, r, dp, dr] = vkey(a) < vkey(b) ? [a, b, da, db] : [b, a, db, da];
      const t = dp / (dp - dr);
      out.push([p[0] + (r[0] - p[0]) * t, p[1] + (r[1] - p[1]) * t, p[2] + (r[2] - p[2]) * t]);
    }
  }
  return out;
}

/** The loops left open on the plane by the kept polygons of one part, turned to face the cut-away side. */
function openLoops(kept, onPlane) {
  const dir = new Map(), at = new Map();
  for (const p of kept) {
    for (let k = 0; k < p.pts.length; k++) {
      const a = p.pts[k], b = p.pts[(k + 1) % p.pts.length];
      if (!onPlane(a) || !onPlane(b)) continue;
      const ka = vkey(a), kb = vkey(b);
      if (ka === kb) continue;
      at.set(ka, a); at.set(kb, b);
      dir.set(ka + '>' + kb, (dir.get(ka + '>' + kb) || 0) + 1);
    }
  }
  const out = new Map();
  for (const [k, c] of dir) {
    const [a, b] = k.split('>');
    const net = c - (dir.get(b + '>' + a) || 0);
    if (net <= 0) continue;
    if (!out.has(b)) out.set(b, []);
    for (let r = 0; r < net; r++) out.get(b).push(a);   // reversed: the cap runs the other way along the edge
  }
  const loops = [];
  for (const [start, list] of out) {
    while (list.length) {
      const loop = [at.get(start)];
      let cur = list.pop(), guard = 0, closed = false;
      while (guard++ < 200000) {
        if (cur === start) { closed = true; break; }
        loop.push(at.get(cur));
        const nxt = out.get(cur);
        if (!nxt || !nxt.length) break;
        cur = nxt.pop();
      }
      if (closed && loop.length >= 3) loops.push(loop);
    }
  }
  return loops;
}

/** Outer loops and their holes → cap triangles facing n. */
function capTriangles(loops, n) {
  const { ex, ey } = planeBasis(n);
  const L = loops.map((pts) => { const flat = pts.map((p) => [dot(p, ex), dot(p, ey)]); return { pts, flat, area: area2(flat), holes: [] }; })
    .filter((l) => Math.abs(l.area) > 1e-12);
  const outers = L.filter((l) => l.area > 0).sort((a, b) => a.area - b.area);
  for (const h of L.filter((l) => l.area < 0)) {
    // a point just off the middle of the hole's first edge, on the solid's side
    const a = h.flat[0], b = h.flat[1], len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const probe = [(a[0] + b[0]) / 2 - ((b[1] - a[1]) / len) * 1e-6, (a[1] + b[1]) / 2 + ((b[0] - a[0]) / len) * 1e-6];
    const o = outers.find((x) => x.area > -h.area && insideLoop(x.flat, probe));
    if (o) o.holes.push(h);
  }
  const tris = [];
  for (const o of outers) {
    const pts = o.pts.slice(), flat = o.flat.flat(), holeAt = [];
    for (const h of o.holes) { holeAt.push(pts.length); pts.push(...h.pts); flat.push(...h.flat.flat()); }
    const idx = earcut(flat, holeAt);
    for (let k = 0; k + 2 < idx.length; k += 3) {
      const t = [pts[idx[k]], pts[idx[k + 1]], pts[idx[k + 2]]];
      if (dot(newell(t), n) < 0) t.reverse();
      tris.push(t);
    }
  }
  return tris;
}

export function cutPolys(input, planes) {
  if (!planes || !planes.length) return input;
  const info = parts(input);
  let polys = input.map((p, i) => ({ ...p, part: info[i].part, closed: info[i].closed }));
  planes.forEach((pl, pi) => {
    const n = pl.n, kept = [], touched = new Map();   // part → {obj} for the parts the plane passes through
    const scale = Math.max(1, Math.abs(pl.d));
    const distOf = (p) => { const v = dot(n, p) - pl.d; return Math.abs(v) <= EPS * scale ? 0 : v; };
    const crossing = new Set(), away = new Set();
    for (const p of polys) {
      for (const v of p.pts) { const s = distOf(v); if (s > 0) away.add(p.part); else if (s < 0) crossing.add(p.part); }
    }
    for (const p of polys) {
      if (!away.has(p.part)) { kept.push(p); continue; }   // nothing of this part is beyond the plane
      if (!crossing.has(p.part)) continue;                 // all of it is
      const dist = p.pts.map(distOf);
      if (!touched.has(p.part)) touched.set(p.part, { obj: p.obj, closed: p.closed });
      if (dist.every((v) => v === 0)) { if (dot(newell(p.pts), n) > 0) kept.push(p); continue; }   // lies in the plane: kept when it faces the cut-away side
      if (dist.every((v) => v <= 0)) { kept.push(p); continue; }
      if (dist.every((v) => v >= 0)) continue;
      for (const tri of triangulate(p.pts)) {
        const c = clipConvex(tri, tri.map(distOf));
        if (c.length >= 3) kept.push({ ...p, pts: c });
      }
    }
    const byPart = new Map();
    for (const p of kept) if (touched.has(p.part)) { if (!byPart.has(p.part)) byPart.set(p.part, []); byPart.get(p.part).push(p); }
    const onPlane = (v) => distOf(v) === 0;
    for (const [part, list] of byPart) {
      const t = touched.get(part);
      if (!t.closed) continue;
      for (const tri of capTriangles(openLoops(list, onPlane), n)) kept.push({ obj: t.obj, pts: tri, col: null, cap: pi, n, part, closed: true });
    }
    polys = kept;
  });
  return polys;
}
