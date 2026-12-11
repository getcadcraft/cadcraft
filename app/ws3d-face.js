/* SPDX-License-Identifier: Apache-2.0 */
/**
 * ws3d-face.js — the flat face of a solid under the pointer on the 3D tab, for UCS Face (MW.280). No DOM, no three.js.
 *
 * It reads both kinds of solid the tab draws: CadCraft's own (m3d scene faces, meters) and the kept solids of other
 * programs (acis-cad.js meshes, drawing units). Frames and outlines come out in drawing units (ucs-face.js).
 *
 *   faceUnder(ws, ev) → null (no face there) | { flat: false } (curved) |
 *                       { flat: true, segs, count, at(i) → { frame, segs } }   i = 0 the face clicked, then its neighbors
 */
import { rayTri } from './m3d/vec.js';
import { outlineOf, frameFromFace } from './ucs-face.js';

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const len = (a) => Math.hypot(a[0], a[1], a[2]);

/** The area-weighted unit normal of triangles. */
function normalOf(tris) {
  const n = [0, 0, 0];
  for (const [a, b, c] of tris) { const k = cross(sub(b, a), sub(c, a)); n[0] += k[0]; n[1] += k[1]; n[2] += k[2]; }
  const l = len(n);
  return l > 0 ? n.map((v) => v / l) : null;
}
function sizeOf(tris) {
  const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
  for (const t of tris) for (const p of t) for (let i = 0; i < 3; i++) { if (p[i] < lo[i]) lo[i] = p[i]; if (p[i] > hi[i]) hi[i] = p[i]; }
  return len(sub(hi, lo));
}
const samePath = (a, b) => a.length === b.length && a.every((x, i) => x === b[i]);

/** The solid a hit belongs to: its faces as { tris (drawing units), n }, made when asked for. */
function m3dBody(ws, sc, f) {
  const k = ws.k;
  const faces = sc.faces.filter((g) => g.def === f.def && samePath(g.path, f.path));
  const soft = sc.edges.filter((e) => e.soft && !e.flat2d && e.def === f.def && samePath(e.path, f.path)).map((e) => [e.a.map((v) => v / k), e.b.map((v) => v / k)]);
  return {
    count: faces.length, first: faces.indexOf(f), soft,
    face: (i) => ({ tris: faces[i].tris.map((t) => t.map((p) => p.map((v) => v / k))), n: faces[i].n }),
  };
}
const acisIndex = new WeakMap();   // body → [triangle numbers of each of its faces]
function acisBody(body, tri) {
  let groups = acisIndex.get(body);
  if (!groups) {
    const by = new Map();
    for (let i = 0; i < body.faceOf.length; i++) { let g = by.get(body.faceOf[i]); if (!g) by.set(body.faceOf[i], (g = [])); g.push(i); }
    acisIndex.set(body, (groups = [...by.values()]));
  }
  const P = body.positions, T = body.triangles;
  const pt = (v) => [P[v * 3], P[v * 3 + 1], P[v * 3 + 2]];
  return {
    count: groups.length, first: groups.findIndex((g) => g.includes(tri)), soft: [],
    face: (i) => { const tris = groups[i].map((t) => [pt(T[t * 3]), pt(T[t * 3 + 1]), pt(T[t * 3 + 2])]); return { tris, n: normalOf(tris) }; },
  };
}

/** The nearest face under the ray: { body, point (drawing units), dir } or null. */
function hitAt(ws, ev) {
  const k = ws.k, ray = ws.cam.ray(ev.x, ev.y);
  const sc = ws.th.scene();
  const h = sc.hit(ray);
  let best = h ? h.t : Infinity, acis = null;
  const sm = ws.solidMeshes?.();
  for (const x of sm?.list || []) {
    const l = ws.doc.layers.get(x.layer);
    if (l && (!l.on || l.frozen)) continue;
    const P = x.body.positions, T = x.body.triangles;
    const pt = (v) => [P[v * 3] * k, P[v * 3 + 1] * k, P[v * 3 + 2] * k];
    for (let i = 0; i * 3 < T.length; i++) {
      const t = rayTri(ray.o, ray.d, pt(T[i * 3]), pt(T[i * 3 + 1]), pt(T[i * 3 + 2]));
      if (t !== null && t < best) { best = t; acis = { body: x.body, tri: i }; }
    }
  }
  if (best === Infinity) return null;
  const point = [0, 1, 2].map((i) => (ray.o[i] + ray.d[i] * best) / k);
  return { body: acis ? acisBody(acis.body, acis.tri) : m3dBody(ws, sc, h.f), point, dir: ray.d };
}

/** One face of a body: its outline, or null when it is curved (a face of many points off one plane, or a facet of one). */
function read(body, i) {
  const f = body.face(i);
  if (!f.n) return null;
  const tol = Math.max(sizeOf(f.tris) * 1e-6, 1e-9);
  const o = outlineOf(f.tris, f.n, tol);
  if (!o.flat) return null;
  if (body.soft.length) {   // a facet of a round side: a soft edge of its outline leads to a face turned another way
    const near = (a, b) => len(sub(a, b)) <= tol * 4;
    const onSoft = o.segs.filter(([a, b]) => body.soft.some(([p, q]) => (near(a, p) && near(b, q)) || (near(a, q) && near(b, p))));
    for (const s of onSoft) {
      for (const j of sharing(body, i, [s], tol)) { const g = body.face(j); if (g.n && Math.abs(dot(f.n, g.n)) < 1 - 1e-7) return null; }
    }
  }
  return { outline: o, n: f.n, tol };
}
/** The faces of the body that hold both ends of one of these sides. */
function sharing(body, i, segs, tol) {
  const out = [];
  const near = (a, b) => len(sub(a, b)) <= tol * 4;
  for (let j = 0; j < body.count; j++) {
    if (j === i) continue;
    const pts = body.face(j).tris.flat();
    if (segs.some(([a, b]) => pts.some((p) => near(p, a)) && pts.some((p) => near(p, b)))) out.push(j);
  }
  return out;
}
function segDist(p, [a, b]) {
  const d = sub(b, a), l2 = dot(d, d), s = l2 > 0 ? Math.max(0, Math.min(1, dot(sub(p, a), d) / l2)) : 0;
  return len(sub(p, [a[0] + d[0] * s, a[1] + d[1] * s, a[2] + d[2] * s]));
}

export function faceUnder(ws, ev) {
  const hit = hitAt(ws, ev);
  if (!hit || hit.body.first < 0) return null;
  const { body, point } = hit;
  const first = read(body, body.first);
  if (!first) return { flat: false };
  // Z is the side that was clicked: a visible face of a solid faces outwards. Its neighbors are turned the same way.
  const sign = dot(first.n, hit.dir) > 0 ? -1 : 1;
  const made = (r) => ({ segs: r.outline.segs, frame: frameFromFace(r.outline, r.n.map((v) => v * sign), point) });
  const list = [made(first)];
  let rest = null;
  const neighbors = () => {
    if (rest) return rest;
    const side = (r) => Math.min(...r.outline.segs.map((s) => segDist(point, s)));
    rest = sharing(body, body.first, first.outline.segs, first.tol).map((j) => read(body, j)).filter(Boolean)
      .sort((a, b) => side(a) - side(b)).map(made).filter((x) => x.frame);
    list.push(...rest);
    return rest;
  };
  if (!list[0].frame) return { flat: false };
  return { flat: true, segs: first.outline.segs, get count() { neighbors(); return list.length; }, at: (i) => { if (i > 0) neighbors(); return list[i % list.length]; } };
}
