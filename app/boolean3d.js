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
 *                                         of the model (one undo step); throws Error with a plain message when a solid is
 *                                         not closed or the result is empty
 *   solidTriangles(model, iid)            → [[x,y,z]×3 …] in meters (the instance with everything nested in it)
 *
 * Solids are welded and moved near the origin before manifold sees them (its vertices are 32-bit floats), and back after.
 * The result is one group whose coplanar triangles read as one face (m3d meshDef).
 */
import { faceTris, meshDef, solidInfo, tagCurve, edgeBetween } from './m3d/model.js';
import { exactSolid, findRim, isPlanar, refineRound, shapeSig } from './curves/round.js';
import { apply, mmul, translation } from './m3d/vec.js';
import { t } from './i18n.js';

let modulePromise = null;
/** The manifold-3d module, set up once. `load` lets Node tests pass the vendored file. */
export function manifold(load = () => import('manifold-3d')) {
  modulePromise ??= load().then(async (mod) => { const M = await (mod.default || mod)(); M.setup(); return M; });
  return modulePromise;
}

/** Every triangle of a root instance (its definition and the instances inside it), in meters. */
export function solidTriangles(model, iid) {
  const inst = model.root.insts.get(iid);
  if (!inst) return [];
  const out = [];
  const visit = (def, m, depth) => {
    if (!def || depth > 32) return;
    for (const f of def.faces.values()) for (const t of faceTris(def, f)) out.push(t.map((v) => apply(m, def.verts.get(v))));
    for (const sub of def.insts.values()) visit(model.def(sub.def), mmul(m, sub.m), depth + 1);
  };
  visit(model.def(inst.def), inst.m, 0);
  return out;
}

/** The true circles one operand still knows, in world meters; null when it has a curve they do not account for (or is stretched). */
function circlesOf(model, iid) {
  const inst = model.root.insts.get(iid), def = inst && model.def(inst.def), m = inst?.m;
  if (!def || def.insts.size) return null;
  const q0 = exactSolid(def);
  if (!q0?.circles.length) return isPlanar(def) ? [] : null;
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
  const s = Math.hypot(m[0], m[1], m[2]);
  return {
    tris: node.tris.map((t) => t.map((p) => apply(m, p))),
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

/**
 * The true volume (m³) of a boolean that cuts into a circle: the same boolean on the operands with their circles drawn 8 and 16
 * times finer, and the limit of the two (the error falls with the square of the segment count). null: not every curve is known.
 */
function fineVolume(M, node, o) {
  if (!leaves(node).some((x) => x.circles.length)) return null;
  const at = (levels) => {
    const made = [];
    try {
      const run = (x) => {
        if (x.op) return combine(M, x.op, x.a.map(run), x.b.map(run), made);
        const man = toManifold(M, refineRound(x.tris, x.circles, levels), o, '');
        made.push(man);
        return man;
      };
      const g = run(node).getMesh(), P = g.vertProperties, n = g.numProp;
      let v = 0;
      for (let i = 0; i < g.triVerts.length; i += 3) {
        const p = g.triVerts[i] * n, q = g.triVerts[i + 1] * n, s = g.triVerts[i + 2] * n;
        v += (P[p] * (P[q + 1] * P[s + 2] - P[q + 2] * P[s + 1]) - P[p + 1] * (P[q] * P[s + 2] - P[q + 2] * P[s]) + P[p + 2] * (P[q] * P[s + 1] - P[q + 1] * P[s])) / 6;
      }
      return Math.abs(v);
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
  const mesh = new M.Mesh({ numProp: 3, vertProperties: new Float32Array(verts), triVerts: new Uint32Array(idx) });
  mesh.merge();
  const man = new M.Manifold(mesh);
  if (man.status() !== 'NoError' || man.isEmpty()) { man.delete?.(); throw new Error(t('cmd.bool.open', { name: label })); }
  return man;
}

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
    if (r.isEmpty()) throw new Error(t(op === 'intersect' ? 'cmd.bool.empty.intersect' : 'cmd.bool.empty'));
    const g = r.getMesh();
    // back from 32-bit floats: each corner on the 1 µm grid of the drawing (exact sizes stay exact), relative to o again
    const r6 = (v, k) => Math.round((o[k] + v) * 1e6) / 1e6 - o[k];
    const P = (i) => [r6(g.vertProperties[i * g.numProp], 0), r6(g.vertProperties[i * g.numProp + 1], 1), r6(g.vertProperties[i * g.numProp + 2], 2)];
    const polys = [];
    for (let i = 0; i < g.triVerts.length; i += 3) polys.push([P(g.triVerts[i]), P(g.triVerts[i + 1]), P(g.triVerts[i + 2])]);
    const label = { union: 'UNION', subtract: 'SUBTRACT', intersect: 'INTERSECT' }[op];
    const base = names.get(a[0]) || 'Solid';
    let iid = null;
    model.change(label, (m) => {
      const def = meshDef(m, polys, m.uniqueName(base.replace(/\s*\(\d+\)$/, '')), 'group');
      keepCircles(def, all.flatMap((id) => circles.get(id) || []), o);
      // a circle cut into leaves no whole rim: the true volume is worked out now and kept with the shape
      if (!def.insts.size && !exactSolid(def) && solidInfo(def).closed && all.every((id) => nodes.get(id))) {
        const node = { op, a: a.map((id) => nodes.get(id)), b: b.map((id) => nodes.get(id)) };
        const v = fineVolume(M, node, o);
        const keep = leaves(node).reduce((s, x) => s + x.tris.length, 0) <= KEPT_MAX;
        if (v > 0) def.exactCut = { v, sig: shapeSig(def), ...(keep ? { tree: moved(node, translation(o.map((x) => -x))) } : {}) };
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
