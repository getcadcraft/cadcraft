/* SPDX-License-Identifier: Apache-2.0 */
/**
 * section-layers.js (0.16 MW.1442): a build-up of layers on a solid, each drawn with its own material where a section cuts it.
 * DOM-free, 64-bit. The model keeps named build-ups; a placement (inst.buildUp) or a definition (def.buildUp, the default of
 * all its copies) names one and the face it is measured from:
 *
 *   model.buildUps = [{ name, layers: [{ material: 'mat:<id>'|null, thickness: meters | 'rest', name? }] }]   (2 to 12, at most one 'rest')
 *   buildUp = { name, from: { p: [x,y,z], n: [x,y,z] } | null, flip? }   p and n are in the definition's own coordinates
 *
 * The depth of a point is its distance inward from the surface of the reference face: a plane distance for a flat face; for a
 * face that is part of a curved wall (faces joined by soft edges) the distance to its triangles, rounded out with the vertex
 * normals so that the bands are arcs. Where a section cuts the solid, the cap (view-cut.js) is split by those depths into one
 * region per layer. Without 'rest' the layers end where their thicknesses end and what is left takes the solid's own material
 * (a band with material null).
 */
import { earcut } from './earcut.js';
import { cutPolys, vkey } from './view-cut.js';
import { resolveStyle, tagStyleId } from './section-styles.js';

export const LAYERS_MIN = 2, LAYERS_MAX = 12, BUILDUPS_MAX = 200, NAME_MAX = 60;
export const THICK_MIN = 1e-5, THICK_MAX = 1000;
const MAT = /^mat:[a-z0-9][a-z0-9-]{0,39}$/;

const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const len = (a) => Math.hypot(a[0], a[1], a[2]);
const unit = (a) => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const isPt = (p) => Array.isArray(p) && p.length === 3 && p.every((x) => Number.isFinite(x) && Math.abs(x) < 1e9);
const text = (s) => (typeof s === 'string' ? s.replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, NAME_MAX) : '');

// ---------------------------------------------------------------------------
// data

/** One list of layers from anywhere (untrusted), or null when it is not a usable build-up. */
export function cleanLayers(list) {
  if (!Array.isArray(list)) return null;
  const out = [];
  let rest = false;
  for (const l of list.slice(0, LAYERS_MAX)) {
    if (!l || typeof l !== 'object') continue;
    let thickness = l.thickness;
    if (thickness === 'rest') { if (rest) continue; rest = true; }
    else if (!(Number.isFinite(thickness) && thickness >= THICK_MIN && thickness <= THICK_MAX)) continue;
    const name = text(l.name);
    out.push({ material: typeof l.material === 'string' && MAT.test(l.material) ? l.material : null, thickness, ...(name ? { name } : {}) });
  }
  return out.length >= LAYERS_MIN ? out : null;
}

export function cleanBuildUps(list) {
  const out = [], seen = new Set();
  for (const b of Array.isArray(list) ? list.slice(0, BUILDUPS_MAX) : []) {
    const name = text(b && b.name), layers = name && !seen.has(name) ? cleanLayers(b.layers) : null;
    if (layers) { seen.add(name); out.push({ name, layers }); }
  }
  return out;
}

/** The assignment a placement or a definition carries (untrusted), or null. */
export function cleanAssign(a) {
  if (!a || typeof a !== 'object') return null;
  const name = text(a.name);
  if (!name) return null;
  const from = a.from && isPt(a.from.p) && isPt(a.from.n) && len(a.from.n) > 1e-9 ? { p: a.from.p.slice(), n: unit(a.from.n) } : null;
  return { name, from, ...(a.flip === true ? { flip: true } : {}) };
}

export const writeAssign = (a) => ({ name: a.name, ...(a.from ? { from: { p: a.from.p.slice(), n: a.from.n.slice() } } : {}), ...(a.flip ? { flip: true } : {}) });
export const writeBuildUps = (list) => list.map((b) => ({ name: b.name, layers: b.layers.map((l) => ({ ...(l.material ? { material: l.material } : {}), thickness: l.thickness, ...(l.name ? { name: l.name } : {}) })) }));

export const buildUpByName = (model, name) => (model.buildUps || []).find((b) => b.name === name) || null;
/** What applies to a placement: its own assignment, else its definition's. */
export const assignOf = (def, inst) => (inst && inst.buildUp) || (def && def.buildUp) || null;

export function freeName(model, base) {
  const have = new Set((model.buildUps || []).map((b) => b.name));
  let name = text(base) || 'Build-up';   // i18n-ignore: a fallback only when the caller gives no name
  for (let n = 2; have.has(name); n++) name = (text(base) || 'Build-up').slice(0, NAME_MAX - 5) + ' ' + n;   // i18n-ignore
  return name;
}

/** A new named build-up (call inside model.change). Returns it, or null when the list is full or the layers are not usable. */
export function addBuildUp(model, name, layers) {
  model.buildUps ||= [];
  const clean = cleanLayers(layers);
  if (!clean || model.buildUps.length >= BUILDUPS_MAX) return null;
  const b = { name: freeName(model, name), layers: clean };
  model.buildUps.push(b);
  return b;
}
/** New layers for a named build-up: every object that names it follows (call inside model.change). */
export function setLayers(model, name, layers) {
  const b = buildUpByName(model, name), clean = cleanLayers(layers);
  if (!b || !clean) return false;
  b.layers = clean;
  return true;
}
/** Rename, and point every object that used the old name at the new one (call inside model.change). */
export function renameBuildUp(model, from, to) {
  const b = buildUpByName(model, from), name = text(to);
  if (!b || !name || name === from || buildUpByName(model, name)) return false;
  b.name = name;
  for (const d of model.defs.values()) {
    if (d.buildUp?.name === from) d.buildUp.name = name;
    for (const i of d.insts.values()) if (i.buildUp?.name === from) i.buildUp.name = name;
  }
  return true;
}

/**
 * The placement at `path` (placement ids from the root) and what its layers come from: → {def, inst, assign, style} or null when
 * the path is gone. assign = null when it has no build-up, or when its section style has Show layers off (or draws no fill).
 */
export function placementLayers(model, path) {
  let def = model.root, inst = null, own, tag;
  for (const iid of path) {
    inst = def && def.insts.get(iid);
    if (!inst) return null;
    def = model.def(inst.def);
    own = inst.secStyle || own;
    tag = (inst.tag && tagStyleId(model, inst.tag)) || tag;
  }
  if (!def || !inst) return null;
  const style = resolveStyle(model, own, tag);
  const assign = style && (style.layers === false || !style.fill) ? null : assignOf(def, inst);
  return { def, inst, assign, style };
}

// ---------------------------------------------------------------------------
// the solid and its reference surface (world coordinates)

const apply = (m, p) => [m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12], m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13], m[2] * p[0] + m[6] * p[1] + m[10] * p[2] + m[14]];
const det3 = (m) => m[0] * (m[5] * m[10] - m[9] * m[6]) - m[4] * (m[1] * m[10] - m[9] * m[2]) + m[8] * (m[1] * m[6] - m[5] * m[2]);

function newell(pts) {
  let x = 0, y = 0, z = 0;
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i], b = pts[(i + 1) % pts.length];
    x += (a[1] - b[1]) * (a[2] + b[2]); y += (a[2] - b[2]) * (a[0] + b[0]); z += (a[0] - b[0]) * (a[1] + b[1]);
  }
  return [x, y, z];
}

/** Triangles of a face with holes (lists of points), facing as the outer loop does. */
function faceTriangles(loops) {
  const n = newell(loops[0]), a = n.map(Math.abs);
  const [u, v] = a[0] >= a[1] && a[0] >= a[2] ? [1, 2] : a[1] >= a[2] ? [0, 2] : [0, 1];
  const pts = [], flat = [], holes = [];
  loops.forEach((l, i) => { if (i) holes.push(pts.length); for (const p of l) { pts.push(p); flat.push(p[u], p[v]); } });
  const idx = earcut(flat, holes), out = [];
  for (let k = 0; k + 2 < idx.length; k += 3) {
    const t = [pts[idx[k]], pts[idx[k + 1]], pts[idx[k + 2]]];
    if (dot(cross(sub(t[1], t[0]), sub(t[2], t[0])), n) < 0) t.reverse();
    out.push(t);
  }
  return out;
}

/** Is the definition's own geometry a closed solid (every edge between two faces)? */
export function isSolid(def) {
  if (!def || !def.faces || !def.faces.size) return false;
  const n = new Map();
  for (const f of def.faces.values()) for (const l of f.loops) for (let i = 0; i < l.length; i++) {
    const a = l[i], b = l[(i + 1) % l.length], k = a < b ? a + '|' + b : b + '|' + a;
    n.set(k, (n.get(k) || 0) + 1);
  }
  return [...n.values()].every((c) => c === 2);
}

/** The outward triangles of a definition placed by the 4x4 matrix wm, and the sign that turns a face's loop normal outward. */
export function worldTris(def, wm) {
  const W = new Map(), at = (v) => W.get(v) || W.set(v, apply(wm, def.verts.get(v))).get(v);
  const mirrored = det3(wm) < 0, tris = [];
  for (const f of def.faces.values()) for (const t of faceTriangles(f.loops.map((l) => l.map(at)))) tris.push(mirrored ? [t[0], t[2], t[1]] : t);
  let sign = mirrored ? -1 : 1;
  if (signedVolume(tris) < 0) { sign = -sign; for (const t of tris) t.reverse(); }
  return { tris, at, sign };
}

function signedVolume(tris) {
  if (!tris.length) return 0;
  const o = tris[0][0];
  let v = 0;
  for (const t of tris) v += dot(sub(t[0], o), cross(sub(t[1], o), sub(t[2], o)));
  return v / 6;
}

/** The face of the definition that `from` (a point and a normal, definition coordinates) lies on, or null when it is gone. */
export function findFace(def, from) {
  if (!from) return null;
  let best = null, bestScore = -Infinity;
  for (const [fid, f] of def.faces) {
    const pts = f.loops[0].map((v) => def.verts.get(v)), nw = newell(pts), area = len(nw) / 2;
    if (!(area > 0)) continue;
    const n = unit(nw), c = Math.abs(dot(n, from.n));
    if (c < 0.999) continue;
    const tol = 1e-6 + 1e-7 * len(from.p);
    if (Math.abs(dot(n, sub(from.p, pts[0]))) > tol) continue;
    // the face that holds the point wins; else the one on that plane nearest to it
    const ex = unit(sub(pts[1], pts[0])), ey = cross(n, ex);
    const to2 = (p) => [dot(sub(p, pts[0]), ex), dot(sub(p, pts[0]), ey)];
    const q = to2(from.p);
    let inside = false, near = Infinity;
    for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
      const a = to2(pts[i]), b = to2(pts[j]);
      if ((a[1] > q[1]) !== (b[1] > q[1]) && q[0] < a[0] + ((q[1] - a[1]) / (b[1] - a[1])) * (b[0] - a[0])) inside = !inside;
      const dx = b[0] - a[0], dy = b[1] - a[1], s = Math.max(0, Math.min(1, ((q[0] - a[0]) * dx + (q[1] - a[1]) * dy) / (dx * dx + dy * dy || 1)));
      near = Math.min(near, Math.hypot(q[0] - a[0] - dx * s, q[1] - a[1] - dy * s));
    }
    const score = inside ? 1e9 + area : -near;
    if (score > bestScore) { best = fid; bestScore = score; }
  }
  return best;
}

/** The faces joined to fid across soft edges: the whole surface of a curved wall; a flat face alone. */
export function surfaceFaces(def, fid) {
  const soft = new Set();
  for (const e of def.edges.values()) if (e.soft) soft.add(e.a < e.b ? e.a + '|' + e.b : e.b + '|' + e.a);
  const byEdge = new Map(), keys = (f) => f.loops.flatMap((l) => l.map((a, i) => { const b = l[(i + 1) % l.length]; return a < b ? a + '|' + b : b + '|' + a; }));
  if (soft.size) for (const [id, f] of def.faces) for (const k of keys(f)) if (soft.has(k)) (byEdge.get(k) || byEdge.set(k, []).get(k)).push(id);
  const seen = new Set([fid]), todo = [fid];
  while (todo.length) for (const k of keys(def.faces.get(todo.pop()))) for (const g of byEdge.get(k) || []) if (!seen.has(g)) { seen.add(g); todo.push(g); }
  return [...seen];
}

/** The largest surface of the solid (a curved wall counts whole): where a new build-up is measured from until a face is picked. → {p, n} or null */
export function defaultFrom(def) {
  let best = null, area = 0;
  const seen = new Set();
  for (const fid of def.faces.keys()) {
    if (seen.has(fid)) continue;
    let sum = 0, big = null, most = 0;
    for (const id of surfaceFaces(def, fid)) {
      seen.add(id);
      const f = def.faces.get(id), a = len(newell(f.loops[0].map((v) => def.verts.get(v))));
      sum += a;
      if (a > most) { most = a; big = f; }
    }
    if (sum > area + 1e-12) { area = sum; best = big; }
  }
  return best ? { p: pointOn(def, best), n: unit(newell(best.loops[0].map((v) => def.verts.get(v)))) } : null;
}
/** A point inside a face (the middle of its largest triangle), for a reference. */
export function pointOn(def, f) {
  let best = null, area = -1;
  for (const t of faceTriangles(f.loops.map((l) => l.map((v) => def.verts.get(v))))) {
    const a = len(cross(sub(t[1], t[0]), sub(t[2], t[0])));
    if (a > area) { area = a; best = t; }
  }
  return best ? [0, 1, 2].map((i) => (best[0][i] + best[1][i] + best[2][i]) / 3) : def.verts.get(f.loops[0][0]).slice();
}

/**
 * The face of a placed definition that a ray {o, d} (world) meets first, leaving out points keep() refuses (what a section has cut
 * away). → {p, n} in the definition's coordinates (the reference a build-up keeps), or null when the ray misses it.
 */
export function hitFace(def, wm, ray, keep = null) {
  let best = null, near = Infinity;
  for (const f of def.faces.values()) {
    const local = f.loops.map((l) => l.map((v) => def.verts.get(v)));
    for (const t of faceTriangles(local)) {
      const [a, b, c] = t.map((q) => apply(wm, q)), ab = sub(b, a), ac = sub(c, a), pv = cross(ray.d, ac), det = dot(ab, pv);
      if (Math.abs(det) < 1e-14) continue;
      const tv = sub(ray.o, a), u = dot(tv, pv) / det, qv = cross(tv, ab), v = dot(ray.d, qv) / det, s = dot(ac, qv) / det;
      if (u < -1e-9 || v < -1e-9 || u + v > 1 + 1e-9 || !(s > 0) || s >= near) continue;
      if (keep && !keep([0, 1, 2].map((k) => ray.o[k] + ray.d[k] * s))) continue;
      near = s;
      // the point on the face itself, in the definition's own numbers
      const p = [0, 1, 2].map((k) => t[0][k] * (1 - u - v) + t[1][k] * u + t[2][k] * v);
      best = { p, n: unit(newell(local[0])) };
    }
  }
  return best;
}

/**
 * The reference surface of a placed solid. → null when the face cannot be found, else
 * {flat: {p, n} | null, tris: [{v: [3 points], n: [3 outward normals]}], total: the deepest point of the solid}
 */
export function refSurface(def, wm, from) {
  const fid = findFace(def, from);
  if (fid === null) return null;
  const solid = worldTris(def, wm), at = solid.at, ids = surfaceFaces(def, fid);
  const faceN = (id) => { const n = unit(newell(def.faces.get(id).loops[0].map(at))); return solid.sign < 0 ? [-n[0], -n[1], -n[2]] : n; };
  const normals = new Map(ids.map((id) => [id, faceN(id)]));
  const n0 = normals.get(fid), p0 = at(def.faces.get(fid).loops[0][0]);
  const flat = ids.every((id) => dot(normals.get(id), n0) > 1 - 1e-10 && def.faces.get(id).loops[0].every((v) => Math.abs(dot(n0, sub(at(v), p0))) < 1e-7));
  const ref = { flat: flat ? { p: p0, n: n0 } : null, tris: [], total: 0 };
  if (!flat) {
    // vertex normals of the surface alone (sharp edges at its ends stay out), angle weighted
    const sum = new Map(), count = new Map();
    for (const id of ids) {
      const l = def.faces.get(id).loops[0];
      for (let i = 0; i < l.length; i++) {
        const v = l[i], a = unit(sub(at(l[(i + 1) % l.length]), at(v))), b = unit(sub(at(l[(i + l.length - 1) % l.length]), at(v)));
        const w = Math.acos(Math.max(-1, Math.min(1, dot(a, b)))), n = normals.get(id), s = sum.get(v) || sum.set(v, [0, 0, 0]).get(v);
        for (let k = 0; k < 3; k++) s[k] += n[k] * w;
        count.set(v, (count.get(v) || 0) + 1);
      }
    }
    for (const id of ids) {
      const f = def.faces.get(id), l = f.loops[0], nf = normals.get(id);
      const own = new Map(f.loops.flat().map((v) => [v, sum.has(v) ? unit(sum.get(v)) : nf]));
      // where the surface ends (a quarter round), the normal is carried on as the arc would: the next one mirrored in this facet's
      for (let i = 0; i < l.length; i++) {
        if (count.get(l[i]) !== 1) continue;
        let w = null, far = -1;
        for (const o of [l[(i + 1) % l.length], l[(i + l.length - 1) % l.length]]) {
          if (count.get(o) < 2) continue;
          const d = 1 - dot(unit(sum.get(o)), nf);
          if (d > far) { far = d; w = unit(sum.get(o)); }
        }
        if (w) { const c = 2 * dot(w, nf); own.set(l[i], unit([c * nf[0] - w[0], c * nf[1] - w[1], c * nf[2] - w[2]])); }
      }
      const P = new Map(f.loops.flat().map((v) => [at(v), own.get(v)]));
      for (const t of faceTriangles(f.loops.map((lp) => lp.map(at)))) ref.tris.push({ v: t, n: t.map((p) => P.get(p)) });
    }
  }
  // the deepest point: the corners. Under a curved surface, the middles of the faces and points across them too, taken only when
  // they are clearly deeper (the axis of a round column has no corner); else the small sag of a chord would count as depth
  const done = new Set();
  const deepest = (pts, from) => { let d = from; for (const p of pts) { const k = vkey(p); if (!done.has(k)) { done.add(k); d = Math.max(d, depthAt(ref, p)); } } return d; };
  ref.total = deepest(solid.tris.flat(), 0);
  if (!flat) {
    let diag = 0;
    for (let k = 0; k < 3; k++) { let lo = Infinity, hi = -Infinity; for (const t of solid.tris) for (const p of t) { lo = Math.min(lo, p[k]); hi = Math.max(hi, p[k]); } diag += (hi - lo) ** 2; }
    const middles = [...def.faces.values()].flatMap((f) => {
      const l = f.loops[0].map(at), c = [0, 1, 2].map((k) => l.reduce((a, p) => a + p[k], 0) / l.length);
      // the middle counts only where it is on the face (a bent strip's middle is not)
      return faceTriangles(f.loops.map((lp) => lp.map(at))).some((t) => len(sub(c, nearest(c, ...t).x)) < 1e-9) ? [c] : [];
    });
    const inner = deepest([...middles, ...refine(solid.tris, Math.max(Math.sqrt(diag) / 16, 0.001)).flat()], ref.total);
    if (inner > ref.total * 1.25 + 1e-9) ref.total = inner;
  }
  return ref;
}

/** Barycentric weights of the point of triangle abc nearest to p, and that point. */
function nearest(p, a, b, c) {
  const ab = sub(b, a), ac = sub(c, a), ap = sub(p, a);
  const d1 = dot(ab, ap), d2 = dot(ac, ap);
  const out = (u, v, w) => ({ w: [u, v, w], x: [a[0] * u + b[0] * v + c[0] * w, a[1] * u + b[1] * v + c[1] * w, a[2] * u + b[2] * v + c[2] * w] });
  if (d1 <= 0 && d2 <= 0) return out(1, 0, 0);
  const bp = sub(p, b), d3 = dot(ab, bp), d4 = dot(ac, bp);
  if (d3 >= 0 && d4 <= d3) return out(0, 1, 0);
  const vc = d1 * d4 - d3 * d2;
  if (vc <= 0 && d1 >= 0 && d3 <= 0) { const v = d1 / (d1 - d3); return out(1 - v, v, 0); }
  const cp = sub(p, c), d5 = dot(ab, cp), d6 = dot(ac, cp);
  if (d6 >= 0 && d5 <= d6) return out(0, 0, 1);
  const vb = d5 * d2 - d1 * d6;
  if (vb <= 0 && d2 >= 0 && d6 <= 0) { const w = d2 / (d2 - d6); return out(1 - w, 0, w); }
  const va = d3 * d6 - d5 * d4;
  if (va <= 0 && d4 - d3 >= 0 && d5 - d6 >= 0) { const w = (d4 - d3) / (d4 - d3 + (d5 - d6)); return out(0, 1 - w, w); }
  const den = va + vb + vc;
  return out(va / den, vb / den, vc / den);
}

/** The depth of q below the reference surface (positive inward). */
export function depthAt(ref, q) {
  if (ref.flat) return dot(sub(ref.flat.p, q), ref.flat.n);
  let best = null, tri = null, bd = Infinity;
  for (const t of ref.tris) {
    const h = nearest(q, t.v[0], t.v[1], t.v[2]), d = len(sub(q, h.x));
    if (d < bd) { bd = d; best = h; tri = t; }
  }
  // the nearest point, moved half way onto the tangent planes of the corners (a chord of an arc then reads as the arc)
  const x = best.x, S = x.slice(), N = [0, 0, 0];
  for (let i = 0; i < 3; i++) {
    const n = tri.n[i], w = best.w[i], off = dot(sub(x, tri.v[i]), n);
    for (let k = 0; k < 3; k++) { S[k] -= 0.5 * w * off * n[k]; N[k] += w * n[k]; }
  }
  return dot(sub(S, q), unit(N));
}

// ---------------------------------------------------------------------------
// the layers and the bands

/** The depth ranges of a build-up on a solid `total` deep: [{d0, d1, material, name, thickness, layer}] (layer -1 = what is left over). */
export function intervals(buildUp, total, flip = false) {
  const L = buildUp.layers.map((l, layer) => ({ ...l, layer }));
  if (flip) L.reverse();
  const r = L.findIndex((l) => l.thickness === 'rest');
  const out = [];
  let at = 0;
  const push = (l, d0, d1) => out.push({ d0, d1, material: l.material, name: l.name || '', layer: l.layer });
  if (r < 0) {
    for (const l of L) { push(l, at, at + l.thickness); at += l.thickness; }
    if (at < total - 1e-9) push({ material: null, layer: -1 }, at, total);
  } else {
    for (const l of L.slice(0, r)) { push(l, at, at + l.thickness); at += l.thickness; }
    let back = Math.max(at, total - L.slice(r + 1).reduce((s, l) => s + l.thickness, 0));
    push(L[r], at, back);
    for (const l of L.slice(r + 1)) { push(l, back, back + l.thickness); back += l.thickness; }
  }
  const live = out.filter((i) => Math.min(i.d1, total) - i.d0 > 1e-9);
  for (const i of live) i.thickness = Math.min(i.d1, total) - i.d0;
  if (live.length) { live[0].d0 = -Infinity; live[live.length - 1].d1 = Infinity; }
  return live;
}

const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2];
/** Split triangles until no edge is longer than L; an edge is split by its own length, so neighbours stay joined. */
function refine(tris, L) {
  const out = [], todo = tris.slice(), L2 = L * L;
  const long = (a, b) => (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2 > L2;
  while (todo.length) {
    const t = todo.pop();
    const s = [long(t[0], t[1]), long(t[1], t[2]), long(t[2], t[0])], n = s[0] + s[1] + s[2];
    if (!n || out.length + todo.length > 60000) { out.push(t); continue; }
    if (n === 3) {
      const [a, b, c] = t, ab = mid(a, b), bc = mid(b, c), ca = mid(c, a);
      todo.push([a, ab, ca], [ab, b, bc], [ca, bc, c], [ab, bc, ca]);
    } else {
      // turn the triangle so that edge ab is split, and bc too when two are
      const r = n === 1 ? s.indexOf(true) : (s.indexOf(false) + 1) % 3;
      const a = t[r], b = t[(r + 1) % 3], c = t[(r + 2) % 3], ab = mid(a, b);
      if (n === 1) todo.push([a, ab, c], [ab, b, c]);
      else { const bc = mid(b, c); todo.push([ab, b, bc], [a, ab, bc], [a, bc, c]); }
    }
  }
  return out;
}

/** Keep the part of a polygon [{p, d}] with sign*(d - at) >= 0. */
function clipDepth(poly, at, sign) {
  const out = [];
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i], b = poly[(i + 1) % poly.length], sa = sign * (a.d - at), sb = sign * (b.d - at);
    if (sa >= 0) out.push(a);
    if ((sa > 0 && sb < 0) || (sa < 0 && sb > 0)) {
      const [x, y] = vkey(a.p) < vkey(b.p) ? [a, b] : [b, a], t = (at - x.d) / (y.d - x.d);
      out.push({ p: [x.p[0] + (y.p[0] - x.p[0]) * t, x.p[1] + (y.p[1] - x.p[1]) * t, x.p[2] + (y.p[2] - x.p[2]) * t], d: at });
    }
  }
  return out;
}

/** The area of flat polygons that share the unit normal n. */
export const polysArea = (polys, n) => polys.reduce((s, p) => s + dot(newell(p), n) / 2, 0);

/**
 * A flat cap (triangles facing n) split by the depth ranges. → {bands: [{iv, polys: [[points]]}], lines: [ax,ay,az,bx,by,bz, …]}
 * (the lines are where one band meets the next).
 */
export function splitCap(tris, ref, ivs, n) {
  let work = tris;
  if (!ref.flat) {
    let area = 0;
    for (const t of tris) area += len(cross(sub(t[1], t[0]), sub(t[2], t[0]))) / 2;
    const thin = Math.min(...ivs.map((i) => (Number.isFinite(i.d0) && Number.isFinite(i.d1) ? i.d1 - i.d0 : Infinity)));
    work = refine(tris, Math.max(Math.min(0.08, Number.isFinite(thin) ? Math.max(thin, 0.02) * 2 : 0.08), Math.sqrt(area / 4000)));
  }
  const bands = ivs.map((iv) => ({ iv, polys: [] })), lines = [], memo = new Map();
  const depth = (p) => { const k = vkey(p); let d = memo.get(k); if (d === undefined) memo.set(k, d = depthAt(ref, p)); return d; };
  for (const t of work) {
    const P = t.map((p) => ({ p, d: depth(p) }));
    const lo = Math.min(P[0].d, P[1].d, P[2].d), hi = Math.max(P[0].d, P[1].d, P[2].d);
    for (const b of bands) {
      if (b.iv.d0 > hi || b.iv.d1 < lo) continue;
      let poly = P;
      if (Number.isFinite(b.iv.d0) && lo < b.iv.d0) poly = clipDepth(poly, b.iv.d0, 1);
      if (Number.isFinite(b.iv.d1) && hi > b.iv.d1) poly = clipDepth(poly, b.iv.d1, -1);
      if (poly.length < 3) continue;
      const pts = poly.map((q) => q.p);
      if (!(Math.abs(dot(newell(pts), n)) > 1e-12)) continue;
      b.polys.push(pts);
      if (Number.isFinite(b.iv.d1)) for (let i = 0; i < poly.length; i++) {
        const a = poly[i], c = poly[(i + 1) % poly.length];
        if (Math.abs(a.d - b.iv.d1) < 1e-9 && Math.abs(c.d - b.iv.d1) < 1e-9 && vkey(a.p) !== vkey(c.p)) lines.push(...a.p, ...c.p);
      }
    }
  }
  return { bands: bands.filter((b) => b.polys.length), lines };
}

/** The boundary loops of polygons that share edges (holes run the other way): the closed outline of a band. */
export function outline(polys) {
  const dir = new Map(), at = new Map();
  for (const p of polys) for (let k = 0; k < p.length; k++) {
    const a = p[k], b = p[(k + 1) % p.length], ka = vkey(a), kb = vkey(b);
    if (ka === kb) continue;
    at.set(ka, a); at.set(kb, b);
    dir.set(ka + '>' + kb, (dir.get(ka + '>' + kb) || 0) + 1);
  }
  const out = new Map();
  for (const [k, c] of dir) {
    const [a, b] = k.split('>'), net = c - (dir.get(b + '>' + a) || 0);
    for (let r = 0; r < net; r++) (out.get(a) || out.set(a, []).get(a)).push(b);
  }
  const loops = [];
  for (const [start, list] of out) while (list.length) {
    const loop = [at.get(start)];
    let cur = list.pop(), guard = 0;
    while (cur !== start && guard++ < 200000) {
      loop.push(at.get(cur));
      const nxt = out.get(cur);
      if (!nxt || !nxt.length) break;
      cur = nxt.pop();
    }
    if (loop.length >= 3) loops.push(loop);
  }
  return loops;
}

/**
 * Everything a placed solid with a build-up needs. → null when it names no known build-up or is no solid, {lost: true} when the
 * face it is measured from is gone (the object then shows one fill), else {buildUp, ref, ivs, tris}.
 */
export function layered(model, def, wm, assign) {
  const buildUp = assign && buildUpByName(model, assign.name);
  if (!buildUp || !isSolid(def)) return null;
  const ref = refSurface(def, wm, assign.from);
  if (!ref) return { lost: true, buildUp };
  return { buildUp, ref, ivs: intervals(buildUp, ref.total, !!assign.flip), tris: worldTris(def, wm).tris };
}

/** The caps of a layered solid cut by planes [{n, d}] (kept: n·q <= d), split into bands. → [{plane, n, bands, lines}] */
export function capBands(info, planes) {
  const polys = cutPolys(info.tris.map((pts) => ({ obj: 0, pts, col: null })), planes);
  const by = new Map();
  for (const p of polys) if (p.cap !== undefined) (by.get(p.cap) || by.set(p.cap, []).get(p.cap)).push(p.pts);
  return [...by].map(([plane, tris]) => ({ plane, n: planes[plane].n, ...splitCap(tris, info.ref, info.ivs, planes[plane].n) }));
}

const volumeOfPolys = (polys, o) => {
  let v = 0;
  for (const p of polys) for (let i = 1; i + 1 < p.pts.length; i++) v += dot(sub(p.pts[0], o), cross(sub(p.pts[i], o), sub(p.pts[i + 1], o)));
  return v / 6;
};

/**
 * The volume of each depth range. Flat reference: the solid clipped by the two planes (view-cut.js), exact. Curved: the band
 * areas of level slices added up (two Gauss points between the heights of the corners). → {vols: [m³ per interval], total, about}
 */
export function volumes(info) {
  const solid = info.tris.map((pts) => ({ obj: 0, pts, col: null })), o = info.tris[0][0];
  const total = volumeOfPolys(solid, o);
  let vols;
  if (info.ref.flat) {
    const { p, n } = info.ref.flat, c = dot(p, n);
    vols = info.ivs.map((iv) => {
      const planes = [];
      if (Number.isFinite(iv.d0)) planes.push({ n, d: c - iv.d0 });
      if (Number.isFinite(iv.d1)) planes.push({ n: [-n[0], -n[1], -n[2]], d: iv.d1 - c });
      return volumeOfPolys(cutPolys(solid, planes), o);
    });
  } else {
    let zs = [...new Set(info.tris.flat().map((q) => Math.round(q[2] * 1e7) / 1e7))].sort((a, b) => a - b);
    const lo = zs[0], hi = zs[zs.length - 1];
    if (zs.length > 9) zs = Array.from({ length: 9 }, (_, i) => lo + ((hi - lo) * i) / 8);
    vols = info.ivs.map(() => 0);
    for (let i = 0; i + 1 < zs.length; i++) {
      const h = zs[i + 1] - zs[i];
      for (const g of [0.5 - Math.sqrt(3) / 6, 0.5 + Math.sqrt(3) / 6]) {
        for (const cap of capBands(info, [{ n: [0, 0, 1], d: zs[i] + h * g }])) for (const b of cap.bands) vols[info.ivs.indexOf(b.iv)] += polysArea(b.polys, cap.n) * (h / 2);
      }
    }
  }
  const sum = vols.reduce((a, b) => a + b, 0);
  return { vols, total, about: !info.ref.flat || Math.abs(sum - total) > 0.001 * Math.abs(total) };
}
