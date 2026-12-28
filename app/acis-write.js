/* SPDX-License-Identifier: Apache-2.0 */
/**
 * acis-write.js — CadCraft's own 3D solids as ACIS SAT, so that a DWG holds a real 3DSOLID (s-3341). No DOM: Node runs it.
 * The record layout is docs/ACIS-READER.md § 2–4, the one cc-acis reads and tools/acis/fixtures.mjs writes.
 *
 *   solidSat(def, matrix, k) → { sat, faces, curved } | null      def: a model group; matrix: its placement; k: metres per drawing unit
 *   cc3dSolids(model, k, { maxFaces }) → { solids: [{ iid, sat, faces, curved }], done: Set of instance ids }
 *
 * A whole cylinder (its two circles still say so, curves/round.js) is written with its true curved surface. Every other solid is
 * written exactly as CadCraft holds it: flat faces and straight edges (a sphere, a cone, a hole or a cut cylinder stays faceted). null = not a closed solid this can write truthfully; the caller keeps its 3DFACEs.
 */
import { exactSolid } from './curves/round.js';
import { apply } from './m3d/vec.js';

const VERSION = 700;
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const len = (a) => Math.hypot(a[0], a[1], a[2]);
const unit = (a) => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const newell = (P) => {
  const n = [0, 0, 0];
  for (let i = 0; i < P.length; i++) {
    const a = P[i], b = P[(i + 1) % P.length];
    n[0] += (a[1] - b[1]) * (a[2] + b[2]); n[1] += (a[2] - b[2]) * (a[0] + b[0]); n[2] += (a[0] - b[0]) * (a[1] + b[1]);
  }
  return n;
};

// ---- the records ----------------------------------------------------------------------------------------------------

const num = (x) => (Math.abs(x) < 1e-12 ? '0' : String(+x.toPrecision(15)));
const vec = (v) => v.map(num).join(' ');
const ref = (i) => '$' + i;

function writer() {
  const recs = [];   // [name, fields]
  const add = (name, fields = '') => { recs.push([name, fields]); return recs.length - 1; };
  const set = (i, fields) => { recs[i][1] = fields; };
  const text = () => {
    const L = (s) => s.length + ' ' + s;
    const lines = [VERSION + ' 0 1 0', [L('CadCraft'), L('ACIS ' + (VERSION / 100).toFixed(1)), L('Thu Jan 01 00:00:00 1970')].join(' '), '1 9.9999999999999995e-007 1e-010'];
    for (const [name, fields] of recs) lines.push(name + ' $-1 -1 $-1 ' + fields + ' #');
    return lines.join('\n') + '\nEnd-of-ACIS-data\n';
  };
  return { add, set, text };
}

/**
 * The topology: lumps (connected pieces) of faces, each face { surface: [name, fields], loops: [[{ e, rev }]] }; edges
 * Map(key → { v0, v1, curve: [name, fields], t0, t1 }); points Map(key → [x, y, z]).
 */
function brep(lumps, edges, points) {
  const B = writer();
  const body = B.add('body');
  const lumpRec = lumps.map(() => B.add('lump'));
  B.set(body, `${ref(lumpRec[0])} $-1 $-1`);
  const vRec = new Map(), eRec = new Map(), eCurve = new Map(), uses = new Map(), vEdge = new Map();
  for (const [k, p] of points) { const pt = B.add('point', vec(p)); vRec.set(k, { pt, v: B.add('vertex') }); }
  for (const [k, e] of edges) {
    eCurve.set(k, B.add(e.curve[0], e.curve[1]));
    eRec.set(k, B.add('edge'));
    uses.set(k, []);
    for (const v of [e.v0, e.v1]) if (!vEdge.has(v)) vEdge.set(v, k);
  }
  lumps.forEach((faces, li) => {
    const shell = B.add('shell');
    const fRec = faces.map(() => B.add('face'));
    B.set(lumpRec[li], `${ref(li + 1 < lumps.length ? lumpRec[li + 1] : -1)} ${ref(shell)} ${ref(body)}`);
    B.set(shell, `$-1 $-1 ${ref(fRec[0])} $-1 ${ref(lumpRec[li])}`);
    faces.forEach((f, fi) => {
      const surf = B.add(f.surface[0], f.surface[1]);
      const loops = f.loops.map(() => B.add('loop'));
      f.loops.forEach((L, i) => {
        const co = L.map(() => B.add('coedge'));
        L.forEach((c, j) => uses.get(c.e).push({ at: co[j], next: co[(j + 1) % co.length], prev: co[(j - 1 + co.length) % co.length], loop: loops[i], rev: c.rev }));
        B.set(loops[i], `${ref(i + 1 < loops.length ? loops[i + 1] : -1)} ${ref(co[0])} ${ref(fRec[fi])}`);
      });
      B.set(fRec[fi], `${ref(fi + 1 < faces.length ? fRec[fi + 1] : -1)} ${ref(loops[0])} ${ref(shell)} $-1 ${ref(surf)} forward single`);
    });
  });
  for (const [k, e] of edges) {
    const cs = uses.get(k);
    cs.forEach((c, j) => B.set(c.at, `${ref(c.next)} ${ref(c.prev)} ${ref(cs.length > 1 ? cs[(j + 1) % cs.length].at : -1)} ${ref(eRec.get(k))} ${c.rev ? 'reversed' : 'forward'} ${ref(c.loop)} $-1`));
    B.set(eRec.get(k), `${ref(vRec.get(e.v0).v)} ${num(e.t0)} ${ref(vRec.get(e.v1).v)} ${num(e.t1)} ${ref(cs[0].at)} ${ref(eCurve.get(k))} forward @7 unknown`);
  }
  for (const [k, r] of vRec) B.set(r.v, `${ref(vEdge.has(k) ? eRec.get(vEdge.get(k)) : -1)} ${ref(r.pt)}`);
  return B.text();
}

const INF = 'I I';
const plane = (root, normal, udir) => ['plane-surface', `${vec(root)} ${vec(normal)} ${vec(udir)} forward_v ${INF} ${INF}`];
const straight = (root, dir) => ['straight-curve', `${vec(root)} ${vec(dir)} ${INF}`];
const circle = (centre, normal, major) => ['ellipse-curve', `${vec(centre)} ${vec(normal)} ${vec(major)} 1 ${INF}`];
const cylinder = (centre, axis, major) => ['cone-surface', `${vec(centre)} ${vec(axis)} ${vec(major)} 1 ${INF} 0 1 ${num(len(major))} forward ${INF} ${INF}`];   // ACIS: a cone of no slope

// ---- a whole cylinder ------------------------------------------------------------------------------------------------

/** The true cylinder when `def` (world corners, metres) is one whole cylinder and nothing else, else null. */
function round(def, verts) {
  if (def.faces.size < 5) return null;
  const x = exactSolid({ verts, faces: def.faces, edges: def.edges });
  if (!x || x.bands !== 1 || x.circles.length !== 2) return null;
  const [a, b] = x.circles;
  if (a.n !== b.n || def.faces.size !== a.n + 2 || verts.size !== 2 * a.n || Math.abs(a.r - b.r) > 2e-6) return null;
  const h = len(sub(b.c, a.c));
  if (!(h > 1e-9)) return null;
  const axis = unit(sub(b.c, a.c));
  if (Math.abs(Math.abs(dot(axis, a.axis)) - 1) > 1e-9 || Math.abs(Math.abs(dot(axis, b.axis)) - 1) > 1e-9) return null;   // leaning
  // a corner of the first rim gives the seam's direction
  let major = null;
  for (const p of verts.values()) { const d = sub(p, a.c); if (Math.abs(dot(d, axis)) < 1e-6 * Math.max(1, a.r) && Math.abs(len(d) - a.r) < 1e-5) { major = unit(sub(d, axis.map((v) => v * dot(d, axis)))); break; } }
  if (!major) return null;
  return { c0: a.c, c1: b.c, r: a.r, axis, major };
}

function roundSat({ c0, c1, r, axis, major }) {
  const m = major.map((v) => v * r), turn = 2 * Math.PI;
  const points = new Map([['b', c0.map((v, i) => v + m[i])], ['t', c1.map((v, i) => v + m[i])]]);
  const edges = new Map([['eb', { v0: 'b', v1: 'b', curve: circle(c0, axis, m), t0: 0, t1: turn }], ['et', { v0: 't', v1: 't', curve: circle(c1, axis, m), t0: 0, t1: turn }]]);
  const faces = [
    { surface: plane(c0, axis.map((v) => -v), major), loops: [[{ e: 'eb', rev: true }]] },
    { surface: cylinder(c0, axis, m), loops: [[{ e: 'eb', rev: false }], [{ e: 'et', rev: true }]] },
    { surface: plane(c1, axis, major), loops: [[{ e: 'et', rev: false }]] },
  ];
  return brep([faces], edges, points);
}

// ---- any closed solid, as its flat faces -----------------------------------------------------------------------------

function flatSat(def, verts) {
  const faces = [...def.faces.values()];
  // two faces on every edge, running opposite ways
  const used = new Map();
  for (let i = 0; i < faces.length; i++) for (const l of faces[i].loops) for (let j = 0; j < l.length; j++) {
    const key = l[j] + '>' + l[(j + 1) % l.length];
    if (used.has(key)) return null;
    used.set(key, i);
  }
  const up = faces.map((_, i) => i), find = (i) => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; };
  for (const [key, i] of used) {
    const [a, b] = key.split('>'), o = used.get(b + '>' + a);
    if (o === undefined) return null;
    up[find(i)] = find(o);
  }
  const edges = new Map(), points = new Map(), lumps = new Map(), volume = new Map();
  for (let i = 0; i < faces.length; i++) {
    const f = faces[i], P0 = f.loops[0].map((v) => verts.get(v));
    const n = unit(newell(P0)), root = P0[0];
    if (!(len(newell(P0)) > 1e-18)) return null;
    let vol = 0;
    const loops = f.loops.map((l) => {
      const P = l.map((v) => verts.get(v));
      for (let j = 1; j + 1 < P.length; j++) vol += dot(P[0], cross(P[j], P[j + 1])) / 6;
      return l.map((a, j) => {
        const b = l[(j + 1) % l.length], key = String(a) < String(b) ? a + '_' + b : b + '_' + a, v0 = String(a) < String(b) ? a : b, v1 = v0 === a ? b : a;
        const pa = verts.get(v0), pb = verts.get(v1), d = sub(pb, pa), L = len(d);
        if (!points.has(v0)) points.set(v0, pa);
        if (!points.has(v1)) points.set(v1, pb);
        if (!edges.has(key)) edges.set(key, { v0, v1, curve: straight(pa, unit(d)), t0: 0, t1: L });
        return { e: key, rev: v0 !== a };
      });
    });
    // a face that is not flat cannot be a plane: keep the faces
    for (const l of f.loops) for (const v of l) if (Math.abs(dot(sub(verts.get(v), root), n)) > 1e-6) return null;
    const g = find(i);
    (lumps.get(g) || lumps.set(g, []).get(g)).push({ surface: plane(root, n, unit(sub(P0[1], P0[0]))), loops });
    volume.set(g, (volume.get(g) || 0) + vol);
  }
  if ([...volume.values()].some((v) => !(v > 0))) return null;   // a hollow inside (a second shell) or an inside-out piece
  return brep([...lumps.values()], edges, points);
}

/** One group as ACIS SAT in drawing units, or null. */
export function solidSat(def, matrix, k) {
  if (!def || !def.faces.size || (def.insts && def.insts.size)) return null;
  const verts = new Map();
  for (const [id, p] of def.verts) { const q = apply(matrix, p); verts.set(id, [q[0] / k, q[1] / k, q[2] / k]); }
  // only the corners the faces use
  const used = new Set();
  for (const f of def.faces.values()) for (const l of f.loops) for (const v of l) used.add(v);
  for (const id of [...verts.keys()]) if (!used.has(id)) verts.delete(id);
  // a mirrored placement turns every face inside out: turn the loops back
  const m = matrix, det = m[0] * (m[5] * m[10] - m[9] * m[6]) - m[4] * (m[1] * m[10] - m[9] * m[2]) + m[8] * (m[1] * m[6] - m[5] * m[2]);
  const faces = det < 0 ? new Map([...def.faces].map(([id, f]) => [id, { ...f, loops: f.loops.map((l) => l.slice().reverse()) }])) : def.faces;
  const world = { faces, edges: def.edges };
  // curves/round.js works in metres: ask it there, then scale
  const metres = new Map();
  for (const [id, p] of verts) metres.set(id, [p[0] * k, p[1] * k, p[2] * k]);
  const r = round(world, metres);
  if (r) return { sat: roundSat({ ...r, c0: r.c0.map((v) => v / k), c1: r.c1.map((v) => v / k), r: r.r / k }), faces: 3, curved: true };
  const sat = flatSat(world, verts);
  return sat ? { sat, faces: faces.size, curved: false } : null;
}

/** Every solid at the top of the model that can go out as a 3DSOLID; `maxFaces` bounds the file (the rest stay as faces). */
export function cc3dSolids(model, k, { maxFaces = 100000 } = {}) {
  const solids = [], done = new Set();
  let total = 0, over = 0;
  for (const [iid, inst] of model.root.insts) {
    const def = model.def(inst.def);
    if (!def || !def.faces.size || def.insts.size) continue;
    if (total + def.faces.size > maxFaces) { over++; continue; }
    const s = solidSat(def, inst.m, k);
    if (!s) continue;
    total += def.faces.size;
    solids.push({ iid, ...s });
    done.add(iid);
  }
  return { solids, done, over };
}
