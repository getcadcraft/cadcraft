/* SPDX-License-Identifier: Apache-2.0 */
/**
 * boundarycut-faces.js — BOUNDARYCUT on open surfaces (0.16): face sheets, polygon / polyface meshes and tessellated surfaces
 * cut at the boundary pushed along `d`. No DOM. Points are [x, y, z] in metres; a face is { loops: [outer, ...holes], color? }.
 *
 *   faceTriangles(face)                  → triangles [[a, b, c], …]
 *   cutFaces(faces, ring, d, keep)       → { faces, clipped, removed }   keep 'in' | 'out'. A face wholly kept is returned as it
 *        is (the same object); one the boundary crosses is clipped to flat faces (in its own plane, so no inner edges are made);
 *        nothing is ever capped.
 *   meshItemFaces(item, k)               → faces of a kept POLYLINE_MESH / POLYLINE_PFACE (vertices in drawing units × k)
 *   acisTriangles(bodies, k)             → triangles of cc-acis' tessellated bodies
 */
import { acrossView, clipTrisByPrism, prismRelation } from './boundarycut.js';
import { regionBoolean } from './region2d.js';
import { insidePoly } from './xclip.js';
import { earcut } from './m3d/earcut.js';

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (a) => { const L = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / L, a[1] / L, a[2] / L]; };

/** Newell normal (unit) of a ring. */
function normal(ring) {
  const n = [0, 0, 0], o = ring[0];
  for (let i = 0; i < ring.length; i++) {
    const a = sub(ring[i], o), b = sub(ring[(i + 1) % ring.length], o);
    n[0] += (a[1] - b[1]) * (a[2] + b[2]); n[1] += (a[2] - b[2]) * (a[0] + b[0]); n[2] += (a[0] - b[0]) * (a[1] + b[1]);
  }
  return unit(n);
}

/** Axes u, v in the plane with normal n, u × v = n. */
function axes(n) { const u = unit(cross(Math.abs(n[2]) > 0.9 ? [0, 1, 0] : [0, 0, 1], n)); return [u, cross(n, u)]; }

export function faceTriangles(face) {
  const outer = face.loops[0], n = normal(outer), [u, v] = axes(n), o = outer[0];
  const all = [], flat = [], holes = [];
  face.loops.forEach((l, i) => { if (i) holes.push(all.length); for (const p of l) { all.push(p); const q = sub(p, o); flat.push(dot(q, u), dot(q, v)); } });
  const idx = earcut(flat, holes, 2), out = [];
  for (let i = 0; i < idx.length; i += 3) out.push([all[idx[i]], all[idx[i + 1]], all[idx[i + 2]]]);
  return out;
}

const isFlat = (face, n) => {
  const o = face.loops[0][0];
  let size = 0;
  for (const p of face.loops[0]) size = Math.max(size, Math.hypot(...sub(p, o)));
  const tol = Math.max(1e-9, size * 1e-6);
  return face.loops.every((l) => l.every((p) => Math.abs(dot(n, sub(p, o))) <= tol));
};

const area2 = (pts) => { let s = 0; for (let i = 0; i < pts.length; i++) { const a = pts[i], b = pts[(i + 1) % pts.length]; s += a.x * b.y - b.x * a.y; } return s / 2; };

/** Loops in one plane → [[outer, ...holes]] by containment (even depth = outer), outer counter-clockwise, holes clockwise. */
function nest(loops) {
  const list = loops.map((pts) => ({ pts, a: Math.abs(area2(pts)) })).filter((l) => l.pts.length >= 3 && l.a > 0).sort((a, b) => b.a - a.a);
  list.forEach((l, i) => {
    const m = { x: (l.pts[0].x + l.pts[1].x) / 2, y: (l.pts[0].y + l.pts[1].y) / 2 };
    const around = list.slice(0, i).filter((o) => insidePoly(m, o.pts));
    l.depth = around.length;
    l.parent = around.length ? around[around.length - 1] : null;
    l.rings = null;
  });
  const out = [];
  for (const l of list) {
    const ccw = area2(l.pts) > 0, hole = l.depth % 2 === 1;
    const pts = ccw === hole ? [...l.pts].reverse() : l.pts;
    if (!hole) { l.rings = [pts]; out.push(l.rings); } else l.parent.rings?.push(pts);
  }
  return out;
}

/** A flat face the boundary crosses, cut in its own plane → faces, or null when that cannot be done (seen edge-on). */
function cutFlat(face, n, ring, d, keep) {
  const nd = dot(n, d);
  if (Math.abs(nd) < 1e-3 || !isFlat(face, n)) return null;
  const [u, v] = axes(n), o = face.loops[0][0];
  // the 2D region boolean has tolerances sized for drawing units: a face a few millimetres across (given in metres) is scaled up
  let size = 0;
  for (const p of face.loops[0]) size = Math.max(size, Math.hypot(...sub(p, o)));
  const S = 1000 / (size || 1);
  const to2d = (p) => { const q = sub(p, o); return { x: dot(q, u) * S, y: dot(q, v) * S, b: 0 }; };
  const along = ring.map((p) => { const s = dot(n, sub(o, p)) / nd; return to2d([p[0] + d[0] * s, p[1] + d[1] * s, p[2] + d[2] * s]); });
  const poly = (pts) => ({ type: 'poly', closed: true, pts });
  const R = regionBoolean(keep === 'in' ? 'intersect' : 'subtract', face.loops.map((l) => poly(l.map(to2d))), [poly(along)]);
  if (R.error === 'apart' || R.error === 'nothing') return [];
  if (R.error) return null;
  const back = (p) => [0, 1, 2].map((i) => o[i] + (u[i] * p.x + v[i] * p.y) / S);
  return nest(R.loops.map((l) => l.pts)).map((rings) => ({ loops: rings.map((r) => r.map(back)), ...(face.color ? { color: face.color } : {}) }));
}

export function cutFaces(faces, ring, d, keep) {
  const out = { faces: [], clipped: 0, removed: 0 };
  if (!acrossView(ring, d)) { out.faces = faces.slice(); return out; }
  for (const face of faces) {
    const tris = faceTriangles(face);
    if (!tris.length) { out.faces.push(face); continue; }
    const rel = prismRelation(tris, ring, d);
    if (rel === keep) { out.faces.push(face); continue; }
    if (rel !== 'cross') { out.removed++; continue; }
    const flat = cutFlat(face, normal(face.loops[0]), ring, d, keep)
      || clipTrisByPrism(tris, ring, d, keep).map((t) => ({ loops: [t], ...(face.color ? { color: face.color } : {}) }));
    if (!flat.length) { out.removed++; continue; }
    out.clipped++;
    out.faces.push(...flat);
  }
  return out;
}

export function meshItemFaces(item, k) {
  const m = item.mesh, v = m.vertices, nv = (v.length / 3) | 0;
  const at = (i) => [v[3 * i] * k, v[3 * i + 1] * k, v[3 * i + 2] * k];
  const faces = [];
  const add = (idx) => {
    const pts = [];
    for (const i of idx) { const p = at(i); if (!pts.length || Math.hypot(...sub(p, pts[pts.length - 1])) > 1e-9) pts.push(p); }
    if (pts.length > 1 && Math.hypot(...sub(pts[0], pts[pts.length - 1])) <= 1e-9) pts.pop();
    if (pts.length < 3) return;
    // a warped quad goes as its two triangles
    if (pts.length === 4 && !isFlat({ loops: [pts] }, normal(pts))) faces.push({ loops: [[pts[0], pts[1], pts[2]]] }, { loops: [[pts[0], pts[2], pts[3]]] });
    else faces.push({ loops: [pts] });
  };
  if (item.type === 'POLYLINE_PFACE') {
    for (const f of m.faces || []) {
      const idx = [];
      for (const x of (f.indices || f).slice(0, 4)) { if (!x) break; const i = Math.abs(x) - 1; if (i < nv) idx.push(i); }
      add(idx);
    }
    return faces;
  }
  const M = m.m | 0, N = m.n | 0, closedM = !!(m.flags & 1), closedN = !!(m.flags & 32);
  if (M < 2 || N < 2 || M * N !== nv) return faces;
  for (let i = 0; i < (closedM && M > 2 ? M : M - 1); i++) {
    for (let j = 0; j < (closedN && N > 2 ? N : N - 1); j++) {
      const i1 = (i + 1) % M, j1 = (j + 1) % N;
      add([i * N + j, i1 * N + j, i1 * N + j1, i * N + j1]);
    }
  }
  return faces;
}

export function acisTriangles(bodies, k) {
  const out = [];
  for (const b of bodies) {
    const P = b.positions, T = b.triangles;
    const at = (i) => [P[3 * i] * k, P[3 * i + 1] * k, P[3 * i + 2] * k];
    for (let i = 0; i + 2 < T.length; i += 3) out.push([at(T[i]), at(T[i + 1]), at(T[i + 2])]);
  }
  return out;
}
