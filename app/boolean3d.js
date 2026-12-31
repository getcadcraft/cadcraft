/* SPDX-License-Identifier: Apache-2.0 */
/**
 * boolean3d.js — union, subtract and intersect solids on the 3D tab (0.4 C12; owner: cad-files). DOM-free: the 3D
 * commands (commands3d.js) and bin/test-cadcraft-3d.mjs use it. The work is done by manifold-3d (Apache-2.0, vendored;
 * the app's import map names it), loaded the first time a boolean runs.
 *
 *   manifold(load?)                       → Promise<the manifold module> (once)
 *   booleanSolids(M, model, op, a, b)     op 'union' | 'subtract' | 'intersect'; a, b = root instance ids (b: the ones
 *                                         taken away, for subtract; for the others a holds every solid and b is []).
 *                                         → { iid, faces, volume, curve } — one new solid in place of all of them, in one change
 *                                         of the model (one undo step); throws Error with a plain message, the model left as it
 *                                         was, when a solid is not closed or the engine reads it wrongly, or the result is empty
 *                                         (or a sheet) or does not close
 *   solidTriangles(model, iid)            → [[x,y,z]×3 …] in meters (the instance with everything nested in it)
 *
 * Solids are welded and moved near the origin before manifold sees them (its vertices are 32-bit floats), and back after.
 * The result is one group whose coplanar triangles read as one face (m3d meshDef).
 */
import { faceTris, meshDef, solidInfo, tagCurve, edgeBetween, edgeFaces, vAdd, fAdd, faceNormal } from './m3d/model.js';
import { exactSolid, findRim, isPlanar, refineRound, shapeSig } from './curves/round.js';
import { EPS, apply, cross, det3, dist, dot, len, lerp, mmul, norm, perp, sub, translation } from './m3d/vec.js';
import { t } from './i18n.js';

let modulePromise = null;
/** The manifold-3d module, set up once. `load` lets Node tests pass the vendored file. */
export function manifold(load = () => import('manifold-3d')) {
  modulePromise ??= load().then(async (mod) => { const M = await (mod.default || mod)(); M.setup(); return M; });
  return modulePromise;
}

/** A mirrored matrix (a negative scale) turns a surface inside out: → what makes a triangle moved by m face outward again. */
const outward = (m) => (det3(m) < 0 ? (tri) => tri.reverse() : (tri) => tri);

/** Every triangle of a root instance (its definition and the instances inside it), in meters. */
export function solidTriangles(model, iid) {
  const inst = model.root.insts.get(iid);
  if (!inst) return [];
  const out = [];
  const visit = (def, m, depth) => {
    if (!def || depth > 32) return;
    const facing = outward(m);
    for (const f of def.faces.values()) for (const t of faceTris(def, f)) out.push(facing(t.map((v) => apply(m, def.verts.get(v)))));
    for (const sub of def.insts.values()) visit(model.def(sub.def), mmul(m, sub.m), depth + 1);
  };
  visit(model.def(inst.def), inst.m, 0);
  return out;
}

/** isPlanar, except that a soft edge inside a flat face (a boolean leaves its faces in triangles) does not count as a curve. */
function flatFaced(def) {
  const edges = new Map([...def.edges].map(([id, e]) => [id, { ...e, soft: false }]));
  if (!isPlanar({ verts: def.verts, faces: def.faces, edges })) return false;
  const soft = (k) => def.edges.get(edgeBetween(def, ...k.split('|').map(Number)))?.soft, normal = (fid) => faceNormal(def, def.faces.get(fid));
  return [...edgeFaces(def)].every(([k, [f, g]]) => !soft(k) || (g !== undefined && dot(normal(f), normal(g)) > 1 - 1e-6));   // as meshDef marks them
}

/** The true circles one operand still knows, in world meters; null when it has a curve they do not account for (or is stretched). */
function circlesOf(model, iid) {
  const inst = model.root.insts.get(iid), def = inst && model.def(inst.def), m = inst?.m;
  if (!def || def.insts.size) return null;
  const q0 = exactSolid(def);
  if (!q0?.circles.length) return (def.exactCut ? isPlanar(def) : flatFaced(def)) ? [] : null;   // exactCut: a curve went into it
  const s = [0, 4, 8].map((c) => Math.hypot(m[c], m[c + 1], m[c + 2]));
  if (s.some((x) => Math.abs(x - s[0]) > 1e-9 * s[0])) return null;
  return q0.circles.map((q) => ({ c: apply(m, q.c), axis: [0, 1, 2].map((i) => (m[i] * q.axis[0] + m[4 + i] * q.axis[1] + m[8 + i] * q.axis[2]) / s[0]), r: q.r * s[0], n: q.n }));
}

/*
 * A boolean that cuts into a circle keeps how it was made, so that a further boolean can still draw its circles finer: a node is
 * {tris, circles} (an operand as it was) or {op, a: [node…], b: [node…]}, in meters.
 */
const KEPT_MAX = 6000;   // triangles kept with one solid at most (a saved file carries them)

/** A node moved by the matrix m (uniform scale). */
function moved(node, m, depth = 0) {
  if (depth > 40) throw new Error('deep');
  if (node.op) return { op: node.op, a: node.a.map((x) => moved(x, m, depth + 1)), b: node.b.map((x) => moved(x, m, depth + 1)) };
  const s = Math.hypot(m[0], m[1], m[2]), facing = outward(m);
  return {
    tris: node.tris.map((t) => facing(t.map((p) => apply(m, p)))),
    circles: node.circles.map((q) => ({ c: apply(m, q.c), axis: [0, 1, 2].map((i) => (m[i] * q.axis[0] + m[4 + i] * q.axis[1] + m[8 + i] * q.axis[2]) / s), r: q.r * s, n: q.n })),
  };
}

/** One operand as a node; null when it has a curve nothing accounts for (or is stretched). */
function nodeOf(model, iid, tris) {
  const inst = model.root.insts.get(iid), def = inst && model.def(inst.def), m = inst?.m;
  if (!def || def.insts.size) return null;
  const kept = def.exactCut?.tree;
  if (kept && def.exactCut.sig === shapeSig(def)) {
    const s = [0, 4, 8].map((c) => Math.hypot(m[c], m[c + 1], m[c + 2]));
    if (s.some((x) => Math.abs(x - s[0]) > 1e-9 * s[0])) return null;
    try { return moved(kept, m); } catch { return null; }
  }
  const circles = circlesOf(model, iid);
  return circles && { tris, circles };
}

const leaves = (node, out = []) => { if (node.op) for (const x of [...node.a, ...node.b]) leaves(x, out); else out.push(node); return out; };

/** Do the boxes round two nodes keep clear of each other? */
function clear(x, y) {
  const [p, q] = [x, y].map((node) => {
    const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
    for (const leaf of leaves(node)) for (const tri of leaf.tris) for (const c of tri) for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], c[k]); hi[k] = Math.max(hi[k], c[k]); }
    return { lo, hi };
  });
  return [0, 1, 2].some((k) => p.lo[k] - q.hi[k] > EPS || q.lo[k] - p.hi[k] > EPS);
}

/**
 * One operation on nodes, as a node, with all its cuts made at once where that is the same solid: the engine, with circles drawn
 * fine, is many times faster at one cut than at a row of them, and the node stays shallow. (A − B) − C = A − (B ∪ C), and
 * (A − B) ∪ C = (A ∪ C) − B when B keeps clear of C.
 */
function nodeFor(op, a, b = []) {
  if (op === 'intersect') return { op, a, b };
  let add = a.flatMap((x) => (x.op === 'union' ? x.a : [x])), cut = b;
  for (const x of add) {
    if (x.op !== 'subtract' || !add.every((y) => y === x || x.b.every((c) => clear(c, y)))) continue;
    add = add.flatMap((y) => (y === x ? x.a : [y]));
    cut = [...x.b, ...cut];
  }
  return cut.length ? { op: 'subtract', a: add, b: cut } : { op: 'union', a: add, b: [] };
}

/** The signed volume of an engine mesh. */
function meshVolume({ vertProperties: P, numProp: n, triVerts }) {
  let v = 0;
  for (let i = 0; i < triVerts.length; i += 3) {
    const p = triVerts[i] * n, q = triVerts[i + 1] * n, s = triVerts[i + 2] * n;
    v += (P[p] * (P[q + 1] * P[s + 2] - P[q + 2] * P[s + 1]) - P[p + 1] * (P[q] * P[s + 2] - P[q + 2] * P[s]) + P[p + 2] * (P[q] * P[s + 1] - P[q + 1] * P[s])) / 6;
  }
  return v;
}

/**
 * The true volume (m³) of a boolean that cuts into a circle: the same boolean on the operands with their circles drawn 8 and 16
 * times finer, and the limit of the two (the error falls with the square of the segment count). The engine's 32-bit coordinates
 * are read back as the ones it was given, where they are the same. null: not every curve is known.
 */
function fineVolume(M, node, o) {
  if (!leaves(node).some((x) => x.circles.length)) return null;
  const at = (levels) => {
    const made = [], given = [new Map(), new Map(), new Map()];   // x, y, z: as 32 bits → as given
    try {
      const run = (x) => {
        if (x.op) return combine(M, x.op, x.a.map(run), x.b.map(run), made);
        const tris = refineRound(x.tris, x.circles, levels), man = toManifold(M, tris, o, '');
        made.push(man);
        for (const tri of tris) for (const p of tri) for (let k = 0; k < 3; k++) given[k].set(Math.fround(p[k] - o[k]), p[k] - o[k]);
        return man;
      };
      const { vertProperties, numProp, triVerts } = run(node).getMesh();
      return Math.abs(meshVolume({ vertProperties: Float64Array.from(vertProperties, (v, i) => given[i % numProp].get(v) ?? v), numProp, triVerts }));
    } finally {
      for (const m of made) m.delete?.();
    }
  };
  try {
    const coarse = at(3), fine = at(4);
    return fine + (fine - coarse) / 3;
  } catch { return null; }
}

function combine(M, op, A, B, made) {
  let r;
  if (op === 'union') r = M.Manifold.union(A);
  else if (op === 'intersect') r = M.Manifold.intersection(A);
  else r = M.Manifold.union(A).subtract(M.Manifold.union(B));
  made.push(r);
  return r;
}

/** Mark the rims that came through a boolean whole as circles again (a boolean makes new edges). A rim cut into is left unmarked. */
function keepCircles(def, circles, o) {
  for (const q of circles) {
    const c = q.c.map((v, i) => v - o[i]);
    for (const ring of findRim(def.verts, { ...q, c })) {
      const whole = ring.every((v, i) => { const e = edgeBetween(def, v, ring[(i + 1) % ring.length]); return e !== null && !def.edges.get(e).curve; });
      if (!whole) continue;
      for (const id of ring) {   // the boolean rounds corners to 1 µm: put them back on their circle
        const p = def.verts.get(id), h = (p[0] - c[0]) * q.axis[0] + (p[1] - c[1]) * q.axis[1] + (p[2] - c[2]) * q.axis[2];
        const out = p.map((v, i) => v - c[i] - h * q.axis[i]), k = q.r / Math.hypot(out[0], out[1], out[2]);
        def.verts.set(id, out.map((v, i) => c[i] + h * q.axis[i] + v * k));
      }
      tagCurve(def, ring.map((v) => def.verts.get(v)), 'circle', true);
    }
  }
}

const sides = (tri) => [0, 1, 2].map((k) => [tri[k], tri[(k + 1) % 3], tri[(k + 2) % 3]]);   // [from, to, opposite]

/**
 * Where a welded surface touches itself, a side has four triangles or more, and the engine, given that, moves corners. Round
 * such a side each triangle goes with the one that bounds the same wedge of material, and a corner is copied for each fan of
 * triangles round it; where one fan holds both ends, a pair gets a corner of its own half way along. → {verts, tris}, two
 * triangles to a side again; as given when no side had more.
 */
function pulledApart(verts, tris) {
  const edges = new Map();
  tris.forEach((tri, n) => {
    for (const [a, b, r] of sides(tri)) {
      const k = a < b ? a + ' ' + b : b + ' ' + a;
      if (!edges.has(k)) edges.set(k, []);
      edges.get(k).push({ n, r, runs: a < b });
    }
  });
  if (![...edges.values()].some((uses) => uses.length > 2)) return { verts, tris };
  const up = Array.from({ length: 3 * tris.length }, (_, i) => i), pairs = [];   // the triangles' corners, joined across a pair
  const top = (i) => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; };
  for (const [k, uses] of edges) {
    const [p, q] = k.split(' ').map(Number);
    const join = (x, y) => { for (const end of [p, q]) up[top(3 * x.n + tris[x.n].indexOf(end))] = top(3 * y.n + tris[y.n].indexOf(end)); };
    if (uses.length <= 2) { if (uses.length === 2) join(uses[0], uses[1]); continue; }
    // by angle round p→q: a triangle running q→p opens a wedge of material, and the first one round from it that runs p→q
    // closes it; one in the same plane, within the rounding of the corners, closed the wedge before
    const d = norm(sub(verts[q], verts[p])), u = perp(d), v = cross(d, u);
    for (const x of uses) { const w = sub(verts[x.r], verts[p]), a = dot(w, u), b = dot(w, v); x.at = Math.atan2(b, a); x.far = Math.hypot(a, b); }
    const turn = (x, y) => (y.at - x.at - 1.5 * EPS / Math.min(x.far, y.far) + 4 * Math.PI) % (2 * Math.PI);
    const closing = new Set(uses.filter((x) => x.runs));
    for (const x of uses.filter((y) => !y.runs)) {
      const y = [...closing].sort((m, n) => turn(x, m) - turn(x, n))[0];
      if (!y) continue;
      closing.delete(y);
      join(x, y);
      pairs.push([x.n, y.n, p, q]);
    }
  }
  const ids = new Map(), out = [];
  const vid = (c, p) => { if (!ids.has(c)) { ids.set(c, out.length); out.push(verts[p]); } return ids.get(c); };
  const own = tris.map((tri, n) => tri.map((p, j) => vid(top(3 * n + j), p)));
  const seen = new Set(), cuts = [];
  for (const [x, y, p, q] of pairs) {
    const [a, b] = [p, q].map((end) => own[x][tris[x].indexOf(end)]);
    if (!seen.has(a + ' ' + b)) { seen.add(a + ' ' + b); continue; }
    const mid = out.push(lerp(verts[p], verts[q], 0.5)) - 1;
    for (const n of [x, y]) (cuts[n] ??= []).push([a, b, mid]);
  }
  const cut = (tri, marks = []) => {
    for (const [a, b, mid] of marks) for (const [p, q, r] of sides(tri)) if ((p === a && q === b) || (p === b && q === a)) return [...cut([p, mid, r], marks), ...cut([mid, q, r], marks)];
    return [tri];
  };
  return { verts: out, tris: own.flatMap((tri, n) => cut(tri, cuts[n])) };
}

/** Triangles (meters) → a manifold Manifold near the origin `o`; throws when they do not close a volume. */
function toManifold(M, tris, o, label) {
  const key = new Map(), verts = [], idx = [];
  const vid = (p) => {
    const q = [p[0] - o[0], p[1] - o[1], p[2] - o[2]];
    const k = q.map((x) => Math.round(x * 1e7)).join(',');   // weld to 0.1 µm
    let i = key.get(k);
    if (i === undefined) { i = verts.length / 3; key.set(k, i); verts.push(q[0], q[1], q[2]); }
    return i;
  };
  for (const t of tris) {
    const a = vid(t[0]), b = vid(t[1]), c = vid(t[2]);
    if (a !== b && b !== c && a !== c) idx.push(a, b, c);
  }
  // a solid that touches itself has two corners at one place, welded just now: a side then runs twice the same way
  const n = verts.length / 3, run = new Set();
  let twice = false;
  for (let i = 0; i < idx.length; i++) { const k = idx[i] * n + idx[i - (i % 3) + ((i + 1) % 3)]; twice ||= run.has(k); run.add(k); }
  let apart = null;
  if (twice) {
    const at = (list, i) => [list[3 * i], list[3 * i + 1], list[3 * i + 2]];
    const points = Array.from({ length: n }, (_, i) => at(verts, i));
    const made = pulledApart(points, Array.from({ length: idx.length / 3 }, (_, i) => at(idx, i)));
    if (made.verts !== points) apart = made;
  }
  const mesh = new M.Mesh({ numProp: 3, vertProperties: new Float32Array(apart ? apart.verts.flat() : verts), triVerts: new Uint32Array(apart ? apart.tris.flat() : idx) });
  mesh.merge();
  let man;
  try { man = new M.Manifold(mesh); } catch (err) {   // the engine throws, in its own words, for a surface it cannot take
    if (err.code !== 'NotManifold') throw err;
    throw new Error(t(twice ? 'cmd.bool.misread' : 'cmd.bool.open', { name: label }));
  }
  if (man.status() !== 'NoError' || man.isEmpty()) { man.delete?.(); throw new Error(t('cmd.bool.open', { name: label })); }
  // the engine tidies what it reads and can move corners doing it: refused then, rather than a wrong result
  if (!sameVolume(meshVolume(mesh), man)) { man.delete?.(); throw new Error(t('cmd.bool.misread', { name: label })); }
  return man;
}

/** Is `v` the engine solid's volume, to within its corners' rounding to 1 µm? */
const sameVolume = (v, man) => Math.abs(v - man.volume()) <= man.surfaceArea() * EPS + Math.abs(man.volume()) * 1e-6;

/** Under half a µm thick on average: a sheet (all that solids sharing only a face have "in common"), not a solid. */
const flat = (r) => Math.abs(r.volume()) <= r.surfaceArea() * (EPS / 4);

/**
 * The engine's triangles as one closed surface, for a result meshDef does not take as it is: the engine can keep several
 * corners at one place, with triangles of no area between them (many overlapping solids). Corners at one place become one,
 * flat triangles go, and the neighbour across the long side of one takes its middle corner.
 * `corners` points, `faces` triples of them → triples with as many sides each way; null when it does not come to that.
 */
function closedTris(corners, faces) {
  const TOL = EPS / 10, at = new Map(), first = corners.map((p, i) => { const k = p.join(); if (!at.has(k)) at.set(k, i); return at.get(k); });
  const height = (a, b, p) => len(cross(sub(b, a), sub(p, a))) / dist(a, b);   // of p over the line a b
  const inside = (a, b, p) => { const u = sub(b, a), s = dot(sub(p, a), u) / dot(u, u); return s > 0 && s < 1 && height(a, b, p) <= TOL; };
  const tris = faces.map((f) => f.map((i) => first[i])).filter((f) => {
    const [a, b, c] = f.map((i) => corners[i]);
    return new Set(f).size === 3 && len(cross(sub(b, a), sub(c, a))) > TOL * Math.max(dist(a, b), dist(b, c), dist(c, a));
  });
  for (;;) {
    const uses = new Map(), ends = new Set();
    for (const tri of tris) for (const [p, q] of sides(tri)) uses.set(p + ' ' + q, (uses.get(p + ' ' + q) || 0) + 1);
    const open = (p, q) => uses.get(p + ' ' + q) > (uses.get(q + ' ' + p) || 0);
    for (const tri of tris) for (const [p, q] of sides(tri)) if (open(p, q)) ends.add(p).add(q);
    if (!ends.size) return tris.length ? tris : null;
    const loose = [...ends];
    let split = false;
    for (let i = 0, n = tris.length; i < n; i++) {
      for (const [p, q, r] of sides(tris[i])) {
        if (!open(p, q)) continue;
        const w = loose.find((v) => v !== p && v !== q && v !== r && inside(corners[p], corners[q], corners[v]));
        if (w === undefined) continue;
        tris[i] = [p, w, r]; tris.push([w, q, r]); split = true;
        break;
      }
    }
    if (!split) return null;
  }
}

/** A definition with exactly these corners, so that two at one place stay two (meshDef would weld them). */
function defApart(model, corners, tris, name) {
  const def = model.newDef('group', name), ids = new Map(), normals = new Map();
  const vid = (i) => ids.get(i) ?? ids.set(i, vAdd(def, corners[i])).get(i);
  for (const tri of tris) {
    const loop = tri.map(vid), n = faceNormal(def, def.faces.get(fAdd(def, [loop])));
    for (let k = 0; k < 3; k++) {   // edges inside a flat area are soft, as meshDef makes them
      const e = edgeBetween(def, loop[k], loop[(k + 1) % 3]), was = normals.get(e);
      if (was && dot(was, n) > 1 - 1e-6) def.edges.get(e).soft = true;
      else normals.set(e, n);
    }
  }
  return def;
}

/** Did a curve go into this shape as flat steps that pass for flat faces (a very shallow arc)? */
const shallow = (def) => !!def.exactCut && !exactSolid(def)?.circles.length && isPlanar({ verts: def.verts, faces: def.faces, edges: new Map() });

export function booleanSolids(M, model, op, a, b = []) {
  const all = [...a, ...b];
  if (op === 'subtract' ? !(a.length && b.length) : all.length < 2) throw new Error(t(op === 'subtract' ? 'cmd.bool.need.subtract' : 'cmd.bool.need.two'));
  const tris = new Map(all.map((iid) => [iid, solidTriangles(model, iid)]));
  // the origin: the middle of everything, so the 32-bit vertices keep their precision
  let lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
  for (const ts of tris.values()) for (const t of ts) for (const p of t) for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], p[k]); hi[k] = Math.max(hi[k], p[k]); }
  const o = lo.map((v, k) => (v + hi[k]) / 2);
  const names = new Map([...model.root.insts].map(([iid, inst]) => [iid, model.def(inst.def)?.name || 'Solid']));
  const made = [];
  const circles = new Map(all.map((iid) => [iid, circlesOf(model, iid)]));
  const nodes = new Map(all.map((iid) => [iid, nodeOf(model, iid, tris.get(iid))]));
  try {
    const of = (iid) => { const m = toManifold(M, tris.get(iid), o, names.get(iid) || t('cmd.bool.asolid')); made.push(m); return m; };
    const A = a.map(of), B = b.map(of);
    const r = combine(M, op, A, B, made);
    if (r.isEmpty() || flat(r)) throw new Error(t(op === 'intersect' ? 'cmd.bool.empty.intersect' : 'cmd.bool.empty'));
    const g = r.getMesh();
    // back from 32-bit floats: each corner on the 1 µm grid of the drawing (exact sizes stay exact), relative to o again
    const r6 = (v, k) => Math.round((o[k] + v) * 1e6) / 1e6 - o[k];
    const P = (i) => [r6(g.vertProperties[i * g.numProp], 0), r6(g.vertProperties[i * g.numProp + 1], 1), r6(g.vertProperties[i * g.numProp + 2], 2)];
    const polys = [];
    for (let i = 0; i < g.triVerts.length; i += 3) polys.push([P(g.triVerts[i]), P(g.triVerts[i + 1]), P(g.triVerts[i + 2])]);
    /** The result's definition, a closed solid with the engine's volume, or an error (the change is then undone). */
    const solidDef = (m, name) => {
      const welded = meshDef(m, polys, name, 'group'), info = solidInfo(welded);
      // meshDef welds corners up to 10 µm apart: that opens a solid that touches itself, and flattens a thinner one
      if (info.closed && sameVolume(info.volume, r) && Math.abs(info.volume - r.volume()) <= r.volume() / 100) return welded;
      m.defs.delete(welded.id);
      const corners = Array.from({ length: g.vertProperties.length / g.numProp }, (_, i) => P(i));
      const tris = closedTris(corners, Array.from({ length: g.triVerts.length / 3 }, (_, i) => [0, 1, 2].map((k) => g.triVerts[3 * i + k])));
      const whole = tris && pulledApart(corners, tris), def = whole && defApart(m, whole.verts, whole.tris, name);
      if (!def || !solidInfo(def).closed || !sameVolume(solidInfo(def).volume, r)) throw new Error(t('cmd.bool.invalid'));
      return def;
    };
    const label = { union: 'UNION', subtract: 'SUBTRACT', intersect: 'INTERSECT' }[op];
    const base = names.get(a[0]) || 'Solid';
    let iid = null;
    model.change(label, (m) => {
      const def = solidDef(m, m.uniqueName(base.replace(/\s*\(\d+\)$/, '')));
      // with such steps in it the result would read as exact but for its circles: it gets a mark instead (the sig fits no shape)
      if (all.some((id) => shallow(model.def(m.root.insts.get(id).def)))) def.exactCut = { v: Math.abs(solidInfo(def).volume), sig: '' };
      else keepCircles(def, all.flatMap((id) => circles.get(id) || []), o);
      // a circle cut into leaves no whole rim: the true volume is worked out now and kept with the shape
      if (!def.insts.size && !exactSolid(def) && solidInfo(def).closed) {
        const known = all.every((id) => nodes.get(id)), node = known && nodeFor(op, a.map((id) => nodes.get(id)), b.map((id) => nodes.get(id)));
        const v = node && fineVolume(M, node, o), own = Math.abs(solidInfo(def).volume);
        if (v > 0) {
          let tree = null;
          if (leaves(node).reduce((s, x) => s + x.tris.length, 0) <= KEPT_MAX) {
            try { tree = moved(node, translation(o.map((x) => -x))); } catch { /* too many steps one in another to keep */ }
          }
          // nothing of a circle left (a cut that only touched): the solid's own faces say its volume
          if (Math.abs(v - own) > own * 1e-12 || !flatFaced(def)) def.exactCut = { v, sig: shapeSig(def), ...(tree ? { tree } : {}) };
        } else if (!known || leaves(node).some((x) => x.circles.length)) {
          def.exactCut = { v: own, sig: '' };   // a curve went in that is not known: what is left of it can look flat. Only a mark: the sig fits no shape
        }
      }
      for (const id of all) m.root.insts.delete(id);
      iid = m.place(m.root, def.id, translation(o));
    });
    const def = model.def(model.root.insts.get(iid).def);
    const info = solidInfo(def);
    const exact = info.closed ? exactSolid(def) : null;
    return { iid, faces: info.faces, volume: exact ? exact.volume : Math.abs(info.volume), closed: info.closed, curve: !!exact };
  } finally {
    for (const m of made) m.delete?.();
  }
}
