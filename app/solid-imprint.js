/* SPDX-License-Identifier: Apache-2.0 */
/**
 * solid-imprint.js — IMPRINT and XEDGES on CadCraft's own solids (MW.1361). No DOM: solid-cmd.js runs the commands,
 * bin/test-cadcraft-3d.mjs runs it in Node.
 *
 *   curvePaths(e, k)                       a 2D object (in drawing units, k = meters per unit) → [{pts: [[x,y,z]] m,
 *                                          closed, kind: 'circle'|'arc'|'curve'|null}], or null when it is not a curve
 *   imprintPaths(model, iid, paths)        splits the solid's flat faces along the paths → {faces: n added} or {error:
 *                                          'curved'|'offface'|'nothing'|'ends'|'mesh'|'open'}; an error leaves the model as it was
 *   imprintSolid(model, iid, otherIid)     the same along the curves where another solid meets this one
 *   solidEdges(model, iid, pick)           the solid's edges (all, or those of the picked faces / edges) → chains in meters
 *   edgeEntities(chains, k)                chains → CadCraft objects (line, arc, circle, ellipse, spline, poly), world placed
 *
 * How a face is split: the path is cut to the faces of the plane it lies on, its pieces are drawn as edges (addEdge) and the
 * plane's faces are worked out again from its edges (reface). The result is kept only when every edge of the solid still
 * has a face on each side, so a curve that ends inside a face is refused (this solid model has no dangling edges).
 */
import { addEdge, reface, facePlane, faceNormal, edgeFaces, tagCurve, faceTris, eRemove, removeLooseVerts } from './m3d/model.js';
import { EPS, add, sub, mul, dot, cross, len, dist, norm, frame, to2, samePlane, apply, invert, mmul, ident } from './m3d/vec.js';
import { ocsAxes } from './ocs.js';
import { points as splinePoints, fitSpline } from './spline.js';
import { ellipsePoints, bulgeArc } from './geom.js';

const TAU = Math.PI * 2;
const PER_TURN = 48;
const ekey = (a, b) => (a < b ? a + '|' + b : b + '|' + a);

// ---------------------------------------------------------------------------
// 2D object → paths in space

/** Points of a 2D object's plane → world (drawing units): its elevation, and its own axes when it lies on a tilted plane. */
function placer(e) {
  const z = Number.isFinite(e.z) ? e.z : 0;
  const a = e.ext ? ocsAxes({ x: e.ext[0], y: e.ext[1], z: e.ext[2] }) : null;
  if (!a) return (x, y) => [x, y, z];
  return (x, y) => [x * a.x.x + y * a.y.x + z * a.z.x, x * a.x.y + y * a.y.y + z * a.z.y, x * a.x.z + y * a.y.z + z * a.z.z];
}
function arcPoints(cx, cy, r, a0, sweep) {
  const n = Math.max(2, Math.ceil(Math.abs(sweep) / (TAU / PER_TURN) - 1e-9)), out = [];
  for (let i = 0; i <= n; i++) { const a = a0 + (sweep * i) / n; out.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]); }
  return out;
}

export function curvePaths(e, k) {
  if (!e) return null;
  if (e.type === 'line') {
    return [{ pts: [[e.x1 * k, e.y1 * k, (e.z1 || 0) * k], [e.x2 * k, e.y2 * k, (e.z2 || 0) * k]], closed: false, kind: null }];
  }
  const at = placer(e);
  const path = (list, closed, kind) => ({ pts: list.map(([x, y]) => at(x, y).map((v) => v * k)), closed, kind });
  if (e.type === 'circle') { const p = arcPoints(e.cx, e.cy, e.r, 0, TAU); p.pop(); return [path(p, true, 'circle')]; }
  if (e.type === 'arc') {
    let sw = e.a1 - e.a0; while (sw <= 1e-12) sw += TAU;
    return [path(arcPoints(e.cx, e.cy, e.r, e.a0, sw), false, 'arc')];
  }
  if (e.type === 'ellipse') {
    const full = e.t1 - e.t0 >= TAU - 1e-9 || (!e.t0 && !e.t1);
    const p = ellipsePoints(full ? { ...e, t0: 0, t1: TAU } : e, 96).map((q) => [q.x, q.y]);
    if (full) p.pop();
    return [path(p, full, 'curve')];
  }
  if (e.type === 'spline') {
    const size = Math.max(...e.ctrl.map((q) => Math.hypot(q.x - e.ctrl[0].x, q.y - e.ctrl[0].y)), 1e-9);
    const p = splinePoints(e, { tol: size / 2000 }).map((q) => [q.x, q.y]);
    if (p.length < 2) return null;
    const closed = p.length > 2 && Math.hypot(p[0][0] - p[p.length - 1][0], p[0][1] - p[p.length - 1][1]) <= size * 1e-7;
    if (closed) p.pop();
    return [path(p, closed || !!e.closed, 'curve')];
  }
  if (e.type === 'poly') {
    const P = e.pts || [], n = P.length;
    if (n < 2) return null;
    const out = [];
    let run = [];
    const flush = () => { if (run.length > 1) out.push(path(run, false, null)); run = []; };
    for (let i = 0; i < (e.closed ? n : n - 1); i++) {
      const p = P[i], q = P[(i + 1) % n], arc = p.b ? bulgeArc(p, q, p.b) : null;
      if (!arc) { if (!run.length) run.push([p.x, p.y]); run.push([q.x, q.y]); continue; }
      flush();
      const pts = arcPoints(arc.cx, arc.cy, arc.r, Math.atan2(p.y - arc.cy, p.x - arc.cx), 4 * Math.atan(p.b));
      pts[0] = [p.x, p.y]; pts[pts.length - 1] = [q.x, q.y];
      out.push(path(pts, false, 'arc'));
    }
    flush();
    return out;
  }
  return null;
}

// ---------------------------------------------------------------------------
// Faces and clipping

function segDist2d(p, a, b) {
  const dx = b[0] - a[0], dy = b[1] - a[1], L2 = dx * dx + dy * dy;
  const t = L2 ? Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / L2)) : 0;
  return Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy);
}
function insideLoops(p, loops) {
  let inside = false;
  for (const l of loops) for (let i = 0, j = l.length - 1; i < l.length; j = i++) {
    const a = l[i], b = l[j];
    if ((a[1] > p[1]) !== (b[1] > p[1]) && p[0] < a[0] + ((p[1] - a[1]) * (b[0] - a[0])) / (b[1] - a[1])) inside = !inside;
  }
  return inside;
}
/** The pieces of segment a–b (2D) strictly inside the face (loops); `on` is set when a piece runs along its outline. */
function clip(a, b, loops, tol) {
  const d = [b[0] - a[0], b[1] - a[1]], L = Math.hypot(d[0], d[1]);
  const out = [];
  let on = false;
  if (!(L > tol)) return { out, on };
  const cuts = [0, 1];
  for (const l of loops) for (let i = 0; i < l.length; i++) {
    const p = l[i], q = l[(i + 1) % l.length], w = [q[0] - p[0], q[1] - p[1]];
    const den = d[0] * w[1] - d[1] * w[0], ap = [p[0] - a[0], p[1] - a[1]];
    if (Math.abs(den) > 1e-12 * L * Math.hypot(w[0], w[1])) {
      const s = (ap[0] * w[1] - ap[1] * w[0]) / den, t = (ap[0] * d[1] - ap[1] * d[0]) / den;
      const et = tol / (Math.hypot(w[0], w[1]) || 1);
      if (s > 0 && s < 1 && t >= -et && t <= 1 + et) cuts.push(s);
    }
    const s = (ap[0] * d[0] + ap[1] * d[1]) / (L * L);   // a corner lying on the segment
    if (s > 0 && s < 1 && Math.hypot(p[0] - a[0] - s * d[0], p[1] - a[1] - s * d[1]) <= tol) cuts.push(s);
  }
  cuts.sort((x, y) => x - y);
  const at = (s) => [a[0] + d[0] * s, a[1] + d[1] * s];
  for (let i = 0; i + 1 < cuts.length; i++) {
    if ((cuts[i + 1] - cuts[i]) * L <= tol) continue;
    const m = at((cuts[i] + cuts[i + 1]) / 2);
    if (loops.some((l) => l.some((p, j) => segDist2d(m, p, l[(j + 1) % l.length]) <= tol))) { on = true; continue; }
    if (insideLoops(m, loops)) out.push([cuts[i], cuts[i + 1]]);
  }
  return { out, on };
}

/** The solid's definition and the way into its own coordinates, or {error}. */
function target(model, iid) {
  const inst = model.root.insts.get(iid), def = inst && model.def(inst.def);
  if (!def) return { error: 'open' };
  if (def.mesh) return { error: 'mesh' };
  if (!def.faces.size || !closedDef(def)) return { error: 'open' };
  return { inst, def, inv: invert(inst.m) };
}
function closedDef(def) {
  const ef = edgeFaces(def);
  for (const e of def.edges.values()) if ((ef.get(ekey(e.a, e.b)) || []).length !== 2) return false;
  return true;
}
const faceSize = (def) => {
  const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
  for (const p of def.verts.values()) for (let i = 0; i < 3; i++) { lo[i] = Math.min(lo[i], p[i]); hi[i] = Math.max(hi[i], p[i]); }
  return Math.max(dist(lo, hi), 0);
};
/** A face that is one facet of a curved surface: a smooth edge leads to a face that turns away from it. */
function curvedFaces(def) {
  const ef = edgeFaces(def), out = new Set();
  for (const e of def.edges.values()) {
    if (!e.soft) continue;
    const fs = ef.get(ekey(e.a, e.b)) || [];
    if (fs.length !== 2) continue;
    const a = facePlane(def, def.faces.get(fs[0])), b = facePlane(def, def.faces.get(fs[1]));
    if (dot(a.n, b.n) < 1 - 1e-6) { out.add(fs[0]); out.add(fs[1]); }
  }
  return out;
}
/** Coplanar faces joined by smooth edges (what a boolean leaves) read as one face: make them one before splitting. */
function joinFlat(def, plane, tol) {
  const ef = edgeFaces(def), drop = [];
  for (const [eid, e] of def.edges) {
    if (!e.soft) continue;
    const fs = ef.get(ekey(e.a, e.b)) || [];
    if (fs.length !== 2) continue;
    if (fs.every((f) => samePlane(facePlane(def, def.faces.get(f)), plane)) && Math.abs(dot(plane.n, def.verts.get(e.a)) - plane.d) <= tol) drop.push(eid);
  }
  if (!drop.length) return;
  for (const eid of drop) eRemove(def, eid);
  reface(def, plane);
  removeLooseVerts(def);
}
function planesOf(def) {
  const out = [];
  for (const f of def.faces.values()) {
    const p = facePlane(def, f);
    if (len(p.n) && !out.some((q) => samePlane(q, p) && dot(q.n, p.n) > 0)) out.push(p);
  }
  return out;
}

/**
 * Split the faces of def along paths given in def coordinates. Segments are matched to planes by `segmentsFor(plane)`.
 * Works on the def itself; the caller restores on error.
 */
function splitDef(def, paths, tol) {
  const curved = curvedFaces(def);
  const planes = planesOf(def);
  const segs = [];
  for (const path of paths) for (let i = 0; i + (path.closed ? 0 : 1) < path.pts.length; i++) segs.push([path.pts[i], path.pts[(i + 1) % path.pts.length]]);
  const onPl = (pl, p) => Math.abs(dot(pl.n, p) - pl.d) <= tol;
  if (segs.some(([a, b]) => !planes.some((pl) => onPl(pl, a) && onPl(pl, b)))) return { error: 'offface' };
  const todo = [];
  let onEdge = false, hitCurved = false;
  for (const pl of planes) {
    const mine = segs.filter(([a, b]) => onPl(pl, a) && onPl(pl, b));
    if (!mine.length) continue;
    const fr = frame(pl.n);
    const faces = [...def.faces].filter(([, f]) => samePlane(facePlane(def, f), pl) && dot(faceNormal(def, f), pl.n) > 0);
    // smooth neighbours in one plane are one face: their shared edges do not stop the curve
    const soft = new Set();
    for (const e of def.edges.values()) if (e.soft) soft.add(ekey(e.a, e.b));
    const half = new Map();
    for (const [fid, f] of faces) for (const l of f.loops) for (let i = 0; i < l.length; i++) half.set(l[i] + '|' + l[(i + 1) % l.length], fid);
    const outline = [];
    for (const [h] of half) {
      const [a, b] = h.split('|').map(Number);
      if (half.has(b + '|' + a) && soft.has(ekey(a, b))) continue;
      outline.push([to2(fr, def.verts.get(a)), to2(fr, def.verts.get(b))]);
    }
    const pieces = [];
    for (const [a, b] of mine) {
      const A = to2(fr, a), B = to2(fr, b);
      const r = clipEdges(A, B, outline, tol);
      onEdge ||= r.on;
      for (const [s0, s1] of r.out) {
        const p = add(a, mul(sub(b, a), s0)), q = add(a, mul(sub(b, a), s1));
        const flat = (v) => sub(v, mul(pl.n, dot(pl.n, v) - pl.d));   // onto the face
        const mid = to2(fr, mul(add(p, q), 0.5));
        if (faces.some(([fid, f]) => curved.has(fid) && insideLoops(mid, f.loops.map((l) => l.map((v) => to2(fr, def.verts.get(v))))))) hitCurved = true;
        pieces.push([flat(p), flat(q)]);
      }
    }
    if (pieces.length) todo.push({ pl, pieces });
  }
  if (hitCurved) return { error: 'curved' };
  if (!todo.length) return { error: onEdge ? 'nothing' : 'offface' };
  const before = def.faces.size;
  const old = new Set([...def.edges.values()].map((e) => ekey(e.a, e.b)));
  for (const { pl, pieces } of todo) {
    joinFlat(def, pl, tol);
    const fresh = new Set();
    for (const [p, q] of pieces) for (const id of addEdge(def, p, q, { faces: false })) fresh.add(id);
    for (const [id, e] of def.edges) if (!old.has(ekey(e.a, e.b)) && onPl(pl, def.verts.get(e.a)) && onPl(pl, def.verts.get(e.b))) fresh.add(id);
    reface(def, pl, { newEdges: fresh });
  }
  if (!closedDef(def)) return { error: 'ends' };
  if (def.faces.size <= before) return { error: 'nothing' };
  // the curve stays a curve: its edges are tagged, so volumes and XEDGES see the true shape
  for (const path of paths) {
    if (!path.kind) continue;
    const n = path.pts.length, m = path.closed ? n : n - 1;
    let whole = true;
    for (let i = 0; i < m && whole; i++) whole = planes.some((pl) => onPl(pl, path.pts[i])) && edgeAlong(def, path.pts[i], path.pts[(i + 1) % n], tol);
    const kind = path.kind === 'circle' && !whole ? 'arc' : path.kind;
    tagCurve(def, path.pts, kind, path.closed);
  }
  return { faces: def.faces.size - before };
}
function edgeAlong(def, a, b, tol) {
  for (const e of def.edges.values()) if ((dist(def.verts.get(e.a), a) <= tol && dist(def.verts.get(e.b), b) <= tol) || (dist(def.verts.get(e.a), b) <= tol && dist(def.verts.get(e.b), a) <= tol)) return true;
  return false;
}
/** clip() against a loose list of outline edges (the faces of one plane taken together): even-odd over all of them. */
function clipEdges(a, b, outline, tol) {
  const d = [b[0] - a[0], b[1] - a[1]], L = Math.hypot(d[0], d[1]);
  const out = [];
  let on = false;
  if (!(L > tol)) return { out, on };
  const cuts = [0, 1];
  for (const [p, q] of outline) {
    const w = [q[0] - p[0], q[1] - p[1]], W = Math.hypot(w[0], w[1]);
    const den = d[0] * w[1] - d[1] * w[0], ap = [p[0] - a[0], p[1] - a[1]];
    if (Math.abs(den) > 1e-12 * L * W) {
      const s = (ap[0] * w[1] - ap[1] * w[0]) / den, t = (ap[0] * d[1] - ap[1] * d[0]) / den;
      if (s > 0 && s < 1 && t >= -tol / W && t <= 1 + tol / W) cuts.push(s);
    }
    const s = (ap[0] * d[0] + ap[1] * d[1]) / (L * L);
    if (s > 0 && s < 1 && Math.hypot(p[0] - a[0] - s * d[0], p[1] - a[1] - s * d[1]) <= tol) cuts.push(s);
  }
  cuts.sort((x, y) => x - y);
  for (let i = 0; i + 1 < cuts.length; i++) {
    if ((cuts[i + 1] - cuts[i]) * L <= tol) continue;
    const s = (cuts[i] + cuts[i + 1]) / 2, m = [a[0] + d[0] * s, a[1] + d[1] * s];
    if (outline.some(([p, q]) => segDist2d(m, p, q) <= tol)) { on = true; continue; }
    let inside = false;
    for (const [p, q] of outline) if ((p[1] > m[1]) !== (q[1] > m[1]) && m[0] < p[0] + ((m[1] - p[1]) * (q[0] - p[0])) / (q[1] - p[1])) inside = !inside;
    if (inside) out.push([cuts[i], cuts[i + 1]]);
  }
  return { out, on };
}

/** Run a split in one model change; a refusal puts everything back. */
function apply1(model, iid, make) {
  const t = target(model, iid);
  if (t.error) return t;
  const tol = Math.max(2 * EPS, faceSize(t.def) * 1e-6);
  const paths = make(t, tol);
  if (paths.error) return paths;
  const keep = model.snapshot();
  let res;
  model.change('IMPRINT', (m) => {
    res = splitDef(m.def(t.inst.def), paths, tol);
    if (res.error) m.restore(keep);
    else { const d = m.def(t.inst.def); d.rev = (d.rev || 0) + 1; }
  });
  return res;
}

export function imprintPaths(model, iid, paths) {
  return apply1(model, iid, ({ inv }) => paths.map((p) => ({ ...p, pts: p.pts.map((q) => apply(inv, q)) })));
}

// ---- the curves where two solids meet ----

/** Where the triangles of another solid cross a plane: segments (def coordinates of the target). */
function sections(tris, pl, tol) {
  const out = [], seen = new Set();
  const K = (p) => p.map((x) => Math.round(x / (tol * 4))).join(',');
  for (const t of tris) {
    const d = t.map((p) => dot(pl.n, p) - pl.d).map((v) => (Math.abs(v) <= tol ? 0 : v));
    if (d[0] === 0 && d[1] === 0 && d[2] === 0) continue;   // lies in the plane: its outline comes from the faces beside it
    const hit = [];
    for (let i = 0; i < 3; i++) {
      const j = (i + 1) % 3;
      if (d[i] === 0) hit.push(t[i]);
      else if (d[i] * d[j] < 0) hit.push(add(t[i], mul(sub(t[j], t[i]), d[i] / (d[i] - d[j]))));
    }
    if (hit.length !== 2 || dist(hit[0], hit[1]) <= tol) continue;
    const a = K(hit[0]), b = K(hit[1]), k = a < b ? a + ' ' + b : b + ' ' + a;
    if (!seen.has(k)) { seen.add(k); out.push(hit); }
  }
  return out;
}
/** Loose segments → paths: joined end to end, straight runs made one segment, round runs named circles. */
function joinSegments(segs, tol) {
  const K = (p) => p.map((x) => Math.round(x / (tol * 4))).join(',');
  const at = new Map(), pos = new Map();
  segs.forEach((s, i) => { for (const p of s) { const k = K(p); pos.set(k, p); (at.get(k) || at.set(k, []).get(k)).push(i); } });
  const used = new Set(), paths = [];
  const walk = (start, i) => {
    const keys = [start];
    let cur = start;
    while (i !== undefined && !used.has(i)) {
      used.add(i);
      const [a, b] = segs[i].map(K);
      cur = a === cur ? b : a;
      keys.push(cur);
      if (at.get(cur).length !== 2) break;
      i = at.get(cur).find((j) => !used.has(j));
    }
    return keys;
  };
  const push = (keys) => {
    const closed = keys.length > 3 && keys[0] === keys[keys.length - 1];
    if (closed) keys.pop();
    let P = keys.map((k) => pos.get(k));
    P = straighten(P, closed);
    const c = P.length >= 8 && closed ? circleFit(P, FIT) : null;
    paths.push({ pts: P, closed, kind: c ? 'circle' : null });
  };
  for (const [k, list] of at) if (list.length !== 2) for (const i of list) if (!used.has(i)) push(walk(k, i));
  segs.forEach((s, i) => { if (!used.has(i)) push(walk(K(s[0]), i)); });
  return paths;
}
export function imprintSolid(model, iid, otherIid) {
  const other = model.root.insts.get(otherIid);
  const tris = [];
  const visit = (def, m, depth) => {
    if (!def || depth > 32) return;
    for (const f of def.faces.values()) for (const t of faceTris(def, f)) tris.push(t.map((v) => apply(m, def.verts.get(v))));
    for (const s of def.insts.values()) visit(model.def(s.def), mmul(m, s.m), depth + 1);
  };
  if (other && otherIid !== iid) visit(model.def(other.def), other.m, 0);
  return apply1(model, iid, ({ def, inv }, tol) => {
    const local = tris.map((t) => t.map((p) => apply(inv, p)));
    const paths = [];
    const done = [];
    for (const pl of planesOf(def)) {
      if (done.some((q) => samePlane(q, pl))) continue;
      done.push(pl);
      // only the parts over this plane's faces count
      const fr = frame(pl.n), faces = [...def.faces.values()].filter((f) => samePlane(facePlane(def, f), pl));
      const loops = faces.map((f) => f.loops.map((l) => l.map((v) => to2(fr, def.verts.get(v)))));
      for (const path of joinSegments(sections(local, pl, tol), tol)) {
        const n = path.pts.length;
        let touches = false;
        for (let i = 0; i + (path.closed ? 0 : 1) < n && !touches; i++) {
          const a = to2(fr, path.pts[i]), b = to2(fr, path.pts[(i + 1) % n]);
          touches = loops.some((l) => clip(a, b, l, tol).out.length > 0);
        }
        if (touches) paths.push(path);
      }
    }
    return paths.length ? paths : { error: 'offface' };
  });
}

// ---------------------------------------------------------------------------
// Edges → objects

/** Points on a straight run are exact splits of it (float noise only): a curve's points are never this close to a chord. */
const STRAIGHT = 5e-9;
/** How far a corner may sit off its curve (a boolean rounds to 1 µm). */
const FIT = 1.5e-6;

/** Drop the points in the middle of a straight run: a run goes on while every point passed stays on its chord. */
function straighten(P0, closed) {
  let P = P0;
  const n0 = P.length;
  if (n0 < 3) return P.slice();
  const onChord = (p, a, b) => { const u = sub(b, a), L = len(u); return L > STRAIGHT && len(cross(u, sub(p, a))) / L <= STRAIGHT && dot(sub(p, a), sub(b, p)) > 0; };
  if (closed) {   // start at a corner, so a run is not cut in two where the loop was opened
    const at = P.findIndex((p, i) => !onChord(p, P[(i + n0 - 1) % n0], P[(i + 1) % n0]));
    if (at > 0) P = [...P.slice(at), ...P.slice(0, at)];
    P = [...P, P[0]];
  }
  const out = [P[0]];
  let a = 0;
  for (let i = 2; i < P.length; i++) {
    let straight = true;
    for (let j = a + 1; j < i && straight; j++) straight = onChord(P[j], P[a], P[i]);
    if (!straight) { a = i - 1; out.push(P[a]); }
  }
  out.push(P[P.length - 1]);
  if (closed) out.pop();
  return out;
}
/** The circle through every point: {c, n, r}, or null. */
function circleFit(P, tol) {
  const m = P.length;
  if (m < 3) return null;
  const a = P[0], b = P[Math.floor(m / 3) || 1], c = P[Math.floor((2 * m) / 3)];
  const ab = sub(b, a), ac = sub(c, a), n = cross(ab, ac), nn = dot(n, n);
  if (!(nn > 1e-24)) return null;
  const cc = add(a, mul(add(mul(cross(n, ab), dot(ac, ac)), mul(cross(ac, n), dot(ab, ab))), 1 / (2 * nn)));
  const r = dist(cc, a), nrm = norm(n), t = Math.max(tol, r * 1e-6);
  if (!P.every((p) => Math.abs(dist(p, cc) - r) <= t && Math.abs(dot(sub(p, cc), nrm)) <= t)) return null;
  return { c: cc, n: nrm, r };
}
/** The turn at b on the way a → b → c (radians). */
const turn = (a, b, c) => { const u = sub(b, a), v = sub(c, b); return Math.atan2(len(cross(u, v)), dot(u, v)); };
const maxTurn = (P, closed) => {
  let m = 0;
  for (let i = closed ? 0 : 1; i < P.length - (closed ? 0 : 1); i++) m = Math.max(m, turn(P[(i + P.length - 1) % P.length], P[i], P[(i + 1) % P.length]));
  return m;
};
const newellN = (P) => {
  const n = [0, 0, 0];
  for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length]; n[0] += (a[1] - b[1]) * (a[2] + b[2]); n[1] += (a[2] - b[2]) * (a[0] + b[0]); n[2] += (a[0] - b[0]) * (a[1] + b[1]); }
  return norm(n);
};

/** Solve a small linear system (Gauss with pivoting), or null. */
function solve(M, v) {
  const n = v.length, A = M.map((r, i) => [...r, v[i]]);
  for (let c = 0; c < n; c++) {
    let p = c;
    for (let r = c + 1; r < n; r++) if (Math.abs(A[r][c]) > Math.abs(A[p][c])) p = r;
    if (Math.abs(A[p][c]) < 1e-12) return null;
    [A[c], A[p]] = [A[p], A[c]];
    for (let r = 0; r < n; r++) if (r !== c) { const f = A[r][c] / A[c][c]; for (let k = c; k <= n; k++) A[r][k] -= f * A[c][k]; }
  }
  return A.map((r, i) => r[n] / r[i]);
}
/** The ellipse through every point of a flat chain: {c, major: [3], n, ratio, params: [t…]}, or null. */
function ellipseFit(P, n) {
  if (P.length < 6) return null;
  const fr = frame(n), Q = P.map((p) => to2(fr, p)), h = dot(n, P[0]);
  const mx = Q.reduce((s, q) => s + q[0], 0) / Q.length, my = Q.reduce((s, q) => s + q[1], 0) / Q.length;
  const sc = Math.max(...Q.map((q) => Math.hypot(q[0] - mx, q[1] - my)));
  if (!(sc > 0)) return null;
  const R = Q.map((q) => [(q[0] - mx) / sc, (q[1] - my) / sc]);
  // A x² + B xy + (1 − A) y² + D x + E y + F = 0, least squares
  const rows = R.map(([x, y]) => [x * x - y * y, x * y, x, y, 1]), rhs = R.map(([, y]) => -y * y);
  const N = [0, 1, 2, 3, 4].map((i) => [0, 1, 2, 3, 4].map((j) => rows.reduce((s, r) => s + r[i] * r[j], 0)));
  const sol = solve(N, [0, 1, 2, 3, 4].map((i) => rows.reduce((s, r, k) => s + r[i] * rhs[k], 0)));
  if (!sol) return null;
  const [A, B, D, E, F] = sol, C = 1 - A, det = 4 * A * C - B * B;
  if (!(det > 1e-9)) return null;
  const x0 = (B * E - 2 * C * D) / det, y0 = (B * D - 2 * A * E) / det;
  const f0 = F + (D * x0 + E * y0) / 2;
  const th = 0.5 * Math.atan2(B, A - C), ct = Math.cos(th), st = Math.sin(th);
  const l1 = A * ct * ct + B * ct * st + C * st * st, l2 = A + C - l1;
  let a = Math.sqrt(-f0 / l1), b = Math.sqrt(-f0 / l2);
  if (!(a > 0 && b > 0)) return null;
  let u = [ct, st];
  if (b > a) { [a, b] = [b, a]; u = [-st, ct]; }
  const params = [];
  for (const [x, y] of R) {
    const px = (x - x0) * u[0] + (y - y0) * u[1], py = -(x - x0) * u[1] + (y - y0) * u[0];
    const t = Math.atan2(py / b, px / a);
    if (Math.hypot(px - a * Math.cos(t), py - b * Math.sin(t)) > 2e-5) return null;
    params.push(t);
  }
  const back = (x, y) => add(add(mul(fr.u, x), mul(fr.v, y)), mul(n, h));
  const c = back(x0 * sc + mx, y0 * sc + my);
  const major = sub(back((x0 + u[0] * a) * sc + mx, (y0 + u[1] * a) * sc + my), c);
  return { c, major, n, ratio: b / a, params };
}

/** One chain of edges (points in meters) → shapes: {type: 'line'|'circle'|'arc'|'ellipse'|'spline', …}. */
function shapesOf(P0, closed, kind) {
  const lines = (P, c) => { const out = []; for (let i = 0; i + (c ? 0 : 1) < P.length; i++) out.push({ type: 'line', a: P[i], b: P[(i + 1) % P.length] }); return out; };
  const P = straighten(P0, closed);
  if (P.length < 3) return [{ type: 'line', a: P[0], b: P[P.length - 1] }];
  const round = kind === 'circle' || kind === 'arc';
  const smooth = maxTurn(P, closed) < (31 * Math.PI) / 180;
  const n = newellN(P);
  const flat = P.every((p) => Math.abs(dot(sub(p, P[0]), n)) <= FIT);
  if (!flat || (!round && kind !== 'curve' && !smooth)) return lines(P, closed);
  const arcOf = (Q, shut, c) => {
    if (shut) return { type: 'circle', c: c.c, r: c.r, n: c.n };
    const onto = (p) => add(c.c, mul(norm(sub(p, c.c)), c.r));
    return { type: 'arc', c: c.c, r: c.r, n: c.n, a: onto(Q[0]), m: onto(Q[Math.floor(Q.length / 2)]), b: onto(Q[Q.length - 1]) };
  };
  const enough = P.length >= (closed ? 8 : round ? 3 : 5);
  let c = enough ? circleFit(P, FIT) : null;
  // an arc cut off part way along a chord: its ends lie just inside the circle
  if (!c && !closed && round && P.length >= 5) {
    const inner = circleFit(P.slice(1, -1), FIT);
    const sag = inner ? inner.r * (1 - Math.cos(Math.PI / PER_TURN)) : 0;
    if (inner && [P[0], P[P.length - 1]].every((p) => dist(p, inner.c) <= inner.r + FIT && dist(p, inner.c) >= inner.r - sag - FIT)) c = inner;
  }
  if (c) return [arcOf(P, closed, c)];
  if (flat && (kind === 'curve' || (closed && P.length >= 12 && smooth))) {
    const el = ellipseFit(P, n);
    if (el) return [{ type: 'ellipse', ...el, closed, pts: P }];
  }
  if (kind === 'curve') return [{ type: 'spline', pts: P, closed, n }];
  if (round) return lines(P, closed);
  // lines and arcs in one smooth run (a filleted outline): take the longest round stretch from each point
  const Q = closed ? [...P, P[0]] : P, out = [];
  for (let i = 0; i + 1 < Q.length;) {
    let j = i + 4, best = null, end = i;
    for (; j < Q.length; j++) {
      const run = Q.slice(i, j + 1), f = circleFit(run, FIT);
      if (!f) break;
      best = f; end = j;
    }
    if (best) { out.push(arcOf(Q.slice(i, end + 1), false, best)); i = end; }
    else { out.push({ type: 'line', a: Q[i], b: Q[i + 1] }); i++; }
  }
  return out;
}

/** The hard edges of one definition as chains: [{ids, pts (def coordinates), closed, kind}]. */
function chains(def) {
  const at = new Map(), hard = [...def.edges].filter(([, e]) => !e.soft);
  for (const [id, e] of hard) for (const v of [e.a, e.b]) (at.get(v) || at.set(v, []).get(v)).push(id);
  const kindOf = (e) => (e.curve ? e.curve.split(':')[0] : null);
  const tag = (e) => (e.curve && kindOf(e) !== 'polygon' ? e.curve : null);
  const other = (e, v) => (e.a === v ? e.b : e.a);
  /** The edge the chain goes on with past vertex v, coming along edge id. */
  const next = (id, v) => {
    const list = at.get(v);
    if (list.length !== 2) return null;
    const n = list[0] === id ? list[1] : list[0];
    const e = def.edges.get(id), f = def.edges.get(n);
    if (tag(e) !== tag(f)) return null;
    if (!tag(e) && turn(def.verts.get(other(e, v)), def.verts.get(v), def.verts.get(other(f, v))) > (31 * Math.PI) / 180) return null;
    return n;
  };
  const used = new Set(), out = [];
  for (const [first, e0] of hard) {
    if (used.has(first)) continue;
    // back to one end of the chain (or all the way round)
    let id = first, v = e0.a, guard = 0;
    for (let p = next(id, v); p !== null && p !== first && guard++ < hard.length; p = next(id, v)) { id = p; v = other(def.edges.get(id), v); }
    const ids = [], verts = [v];
    let cur = id;
    while (cur !== null && !used.has(cur)) {
      used.add(cur); ids.push(cur);
      v = other(def.edges.get(cur), v);
      verts.push(v);
      cur = next(cur, v);
    }
    const closed = verts.length > 3 && verts[0] === verts[verts.length - 1];
    if (closed) verts.pop();
    const t = def.edges.get(ids[0]).curve;
    out.push({ ids, pts: verts.map((x) => def.verts.get(x)), closed, kind: t ? t.split(':')[0] : null });
  }
  return out;
}

/**
 * The edges of a solid as shapes in meters (world). pick = null (all) or {faces: Set, edges: Set} of the solid's own
 * definition; a chain is taken when any of its edges is picked or bounds a picked face, and once however often.
 */
export function solidEdges(model, iid, pick = null) {
  const out = [];
  // an instance id at the top level, or {def, m}: a definition placed by m (a solid inside a group)
  const inst = typeof iid === 'object' ? iid : model.root.insts.get(iid);
  const visit = (def, m, depth, sel) => {
    if (!def || depth > 32) return;
    let want = null;
    if (sel) {
      want = new Set(sel.edges);
      const keys = new Map([...def.edges].map(([id, e]) => [ekey(e.a, e.b), id]));
      for (const fid of sel.faces) for (const l of def.faces.get(fid)?.loops || []) for (let i = 0; i < l.length; i++) want.add(keys.get(ekey(l[i], l[(i + 1) % l.length])));
    }
    const list = def.mesh ? [] : chains(def);
    for (const c of list) {
      if (want && !c.ids.some((id) => want.has(id))) continue;
      out.push(...shapesOf(c.pts.map((p) => apply(m, p)), c.closed, c.kind));
    }
    if (!sel) for (const s of def.insts.values()) visit(model.def(s.def), mmul(m, s.m), depth + 1, null);
  };
  if (inst) visit(model.def(inst.def), inst.m || ident(), 0, pick);
  return out;
}

/** A plane for a flat object with normal n: {ext?, z (elevation), to(p) → [x, y]}, in drawing units. */
function planeFor(n, p, k) {
  if (Math.abs(n[0]) < 1e-7 && Math.abs(n[1]) < 1e-7) return { level: true, normal: [0, 0, 1], z: p[2] / k, to: (q) => [q[0] / k, q[1] / k] };
  const up = n[2] < -1e-7 ? mul(n, -1) : n;
  const a = ocsAxes({ x: up[0], y: up[1], z: up[2] });
  const X = [a.x.x, a.x.y, a.x.z], Y = [a.y.x, a.y.y, a.y.z], Z = [a.z.x, a.z.y, a.z.z];
  return { level: false, normal: Z, ext: Z, z: dot(p, Z) / k, to: (q) => [dot(q, X) / k, dot(q, Y) / k] };
}
const num = (v) => (Math.abs(v) < 1e-9 ? 0 : Math.round(v * 1e9) / 1e9);
const onPlaneOf = (e, pl) => ({ ...e, ...(pl.ext ? { ext: pl.ext.map(num) } : {}), ...(num(pl.z) ? { z: num(pl.z) } : {}) });
const angleOf = (q, c) => { const a = Math.atan2(q[1] - c[1], q[0] - c[0]); return a < 0 ? a + TAU : a; };
const ccwFrom = (a, b) => ((b - a) % TAU + TAU) % TAU;

/** Shapes (meters) → CadCraft objects in drawing units, without layer and colour. Each shared edge is in the list once. */
export function edgeEntities(shapes, k) {
  const out = [], seen = new Set();
  const K = (p) => p.map((x) => Math.round(x * 1e5)).join(',');
  const put = (key, e) => { if (!seen.has(key)) { seen.add(key); out.push(e); } };
  for (const s of shapes) {
    if (s.type === 'line') {
      const [a, b] = [s.a, s.b].map((p) => p.map((v) => num(v / k)));
      const e = { type: 'line', x1: a[0], y1: a[1], x2: b[0], y2: b[1], ...(a[2] ? { z1: a[2] } : {}), ...(b[2] ? { z2: b[2] } : {}) };
      put('l' + [K(s.a), K(s.b)].sort().join(), e);
    } else if (s.type === 'circle' || s.type === 'arc') {
      const pl = planeFor(s.n, s.c, k), c = pl.to(s.c);
      if (s.type === 'circle') { put('c' + K(s.c) + ',' + K([s.r, 0, 0]), onPlaneOf({ type: 'circle', cx: num(c[0]), cy: num(c[1]), r: num(s.r / k) }, pl)); continue; }
      let a0 = angleOf(pl.to(s.a), c), a1 = angleOf(pl.to(s.b), c);
      if (ccwFrom(a0, angleOf(pl.to(s.m), c)) > ccwFrom(a0, a1)) [a0, a1] = [a1, a0];
      put('a' + K(s.c) + [K(s.a), K(s.b)].sort().join() + K(s.m), onPlaneOf({ type: 'arc', cx: num(c[0]), cy: num(c[1]), r: num(s.r / k), a0, a1 }, pl));
    } else {
      const pl = planeFor(s.n, s.pts[0], k);
      const key = 'e' + s.pts.map(K).sort().join(';');
      // an ellipse or spline object lies level; on a slope the edge is kept as a polyline on its plane
      if (!pl.level) { put(key, onPlaneOf({ type: 'poly', closed: s.closed, pts: s.pts.map((p) => { const [x, y] = pl.to(p); return { x: num(x), y: num(y), b: 0 }; }) }, pl)); continue; }
      if (s.type === 'ellipse') {
        const c = pl.to(s.c), M = [s.major[0] / k, s.major[1] / k];
        let t0 = 0, t1 = TAU;
        if (!s.closed) {
          // the parameter seen from above (+Z), whichever way the fit's plane faced
          const param = (p) => { const q = pl.to(p), dx = q[0] - c[0], dy = q[1] - c[1]; return Math.atan2((dy * M[0] - dx * M[1]) / s.ratio, dx * M[0] + dy * M[1]); };
          let a0 = param(s.pts[0]), a1 = param(s.pts[s.pts.length - 1]);
          if (ccwFrom(a0, param(s.pts[Math.floor(s.pts.length / 2)])) > ccwFrom(a0, a1)) [a0, a1] = [a1, a0];
          t0 = ((a0 % TAU) + TAU) % TAU; t1 = t0 + ccwFrom(a0, a1);
        }
        put(key, onPlaneOf({ type: 'ellipse', cx: num(c[0]), cy: num(c[1]), mx: num(M[0]), my: num(M[1]), ratio: num(s.ratio), t0, t1 }, pl));
      } else {
        const step = Math.max(1, Math.ceil(s.pts.length / 64));
        const pick = s.pts.filter((_, i) => i % step === 0 || i === s.pts.length - 1);
        const sp = fitSpline(pick.map((p) => { const [x, y] = pl.to(p); return { x, y }; }), { closed: s.closed });
        if (sp) put(key, onPlaneOf(sp, pl));
      }
    }
  }
  return out;
}
