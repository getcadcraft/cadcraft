/* SPDX-License-Identifier: Apache-2.0 */
/**
 * shapes-shelf-resize.js (0.16 MW.1265): a placed shape whose recipe has whole counts (the studded brick: studs and
 * plates) is made again when it is scaled or a size is typed, never stretched. DOM-free.
 *
 *   wholeShape(model, def, iid)              {inst, d, id, sizes} when the placement is such a shape and its mesh is still
 *                                            the one the recipe made, else null
 *   wholeScale(model, def, iid, m4)          m4 = a scale in def's coordinates → {made: sizes} (made again, the placement's
 *                                            own scale back to 1), {plain: true} (the scale turns or shears the shape: the
 *                                            recipe is dropped and the caller scales it as any mesh), or null (not such a shape)
 *   wholeType(model, def, iid, axis, size)   a typed size (axis 0, 1, 2 = the shape's x, y, z; size in metres, as Entity
 *                                            info shows it) → {made: sizes} or null
 *   wholeLine(sizes, t)                      the status line for a remade brick
 *   groupScale(model, def, iids, m4)         0.16 MW.1438: groups and components scaled as a whole that hold such shapes,
 *                                            at any depth → {done: Set of iids placed here, bricks: [results]}
 *   groupScope(model, def, iids)             the definitions groupScale may change
 *   wholeSay(results, t)                     the status line after a scale
 *   studBricks(model)                        0.16 MW.1691: every placement of a studded brick in the design, at any depth →
 *                                            [{def, iid, n (times seen in the design), locked}]
 *   fitAll(model, fit)                       (inside model.change) each made again with this fit → {given, edited, locked}
 */
import { wholeSizes, wholeScaled, makeShape, clampSizes } from './shapes-shelf.js';
import { shapeMesh, meshSig, recipeOf } from './shapes-shelf-place.js';
import { isStacked } from './model.js';
import { STUD_IDS } from './shapes-shelf-stud.js';
import { shWord } from './shapes-shelf-words.js';
import { mmul, translation, invert, apply } from './vec.js';
import { transformSel } from './model.js';

export function wholeShape(model, def, iid) {
  const inst = def?.insts.get(iid), d = inst && model.def(inst.def), sh = d?.shape;
  if (!sh || !d.mesh || !wholeSizes(sh.id) || isStacked(d) || d.mods?.length || d.curve || meshSig(d.mesh) !== sh.sig) return null;
  return { inst, d, id: sh.id, sizes: sh.sizes };
}

const shared = (model, id) => (model.instanceCounts().get(id) || 0) > 1;

/** 0.16 MW.1438: which side of a mesh a face is on: the way it looks, and whether it lies on the outside of the box. */
function sideKey(mesh, f, box, n) {
  mesh.faceNormalRaw(f, n);
  const l = Math.hypot(n[0], n[1], n[2]) || 1, a = [0, 1, 2].find((i) => Math.abs(n[i]) / l > 0.999);
  if (a === undefined) return { key: 'round', area: l };
  const up = n[a] > 0, edge = up ? box.max[a] : box.min[a];
  const at = mesh.pos(mesh.faceVerts(f, [])[0])[a];
  return { key: a + (up ? '+' : '-') + (Math.abs(at - edge) < 1e-9 ? 'out' : 'in'), area: l };
}

/** Paint follows the side it was on: a side mostly of one paint keeps it on the shape made again. */
function carryPaint(from, to) {
  if (!from.paints?.length) return;
  const n = [0, 0, 0], sides = new Map(), fb = from.bounds(), tb = to.bounds();
  for (let f = 0; f < from.nf; f++) {
    if (from.faceDead(f)) continue;
    const { key, area } = sideKey(from, f, fb, n), p = from.facePaint(f);
    const s = sides.get(key) || sides.set(key, new Map()).get(key);
    s.set(p, (s.get(p) || 0) + area);
  }
  const pick = new Map();
  for (const [key, s] of sides) {
    const [p, area] = [...s].sort((a, b) => b[1] - a[1])[0], total = [...s.values()].reduce((a, b) => a + b, 0);
    if (p !== null && area >= total / 2) pick.set(key, p);
  }
  if (!pick.size) return;
  for (let f = 0; f < to.nf; f++) {
    if (to.faceDead(f)) continue;
    const p = pick.get(sideKey(to, f, tb, n).key);
    if (p) to.setFaceMat(f, to.paintIndex(p));
  }
}

/** Point the placement at a mesh of the new sizes; other placements of the old one keep it. */
export function remake(model, q, sizes, m, carry = carryPaint) {
  const old = q.d, md = model.newMeshDef(shapeMesh(makeShape(q.id, sizes)), old.name);
  carry(old.mesh, md.mesh);
  md.shape = recipeOf(q.id, sizes, md.mesh);
  if (old.starter) md.starter = old.starter;   // 0.16 MW.1718: a cutter stays a hole
  const keep = shared(model, old.id);
  q.inst.def = md.id;
  q.inst.m = m;
  if (!keep) model.defs.delete(old.id);
  return md;
}

/** The placement matrix with its axes at length 1. */
const unscaled = (M) => {
  const out = M.slice(), len = [0, 1, 2].map((j) => Math.hypot(M[4 * j], M[4 * j + 1], M[4 * j + 2]) || 1);
  for (let j = 0; j < 3; j++) for (let i = 0; i < 3; i++) out[4 * j + i] = M[4 * j + i] / len[j];
  return { m: out, len };
};

export function wholeScale(model, def, iid, m4, { inGroup = false } = {}) {
  const q = wholeShape(model, def, iid);
  if (!q) return null;
  const M = q.inst.m, factor = [m4[0], m4[5], m4[10]], f = {};
  for (let j = 0; j < 3; j++) {
    const c = [M[4 * j], M[4 * j + 1], M[4 * j + 2]], s = [0, 1, 2].map((i) => m4[i] * c[0] + m4[4 + i] * c[1] + m4[8 + i] * c[2]);
    const nc = Math.hypot(...c), ns = Math.hypot(...s);
    const cross = Math.hypot(s[1] * c[2] - s[2] * c[1], s[2] * c[0] - s[0] * c[2], s[0] * c[1] - s[1] * c[0]);
    if (!(nc > 0 && ns > 0) || cross > 1e-6 * nc * ns || s[0] * c[0] + s[1] * c[1] + s[2] * c[2] <= 0) {
      if (shared(model, q.d.id)) model.makeUnique(def, iid);
      delete model.def(q.inst.def).shape;
      return { plain: true };
    }
    f['xyz'[j]] = ns;   // the length wanted, in lengths of the recipe: the placement's own scale counts too
  }
  const sizes = wholeScaled(q.id, q.sizes, f);
  const before = model.bbox(q.d, M);
  const md = remake(model, q, sizes, unscaled(M).m);
  const after = model.bbox(md, q.inst.m);
  // the point that stays put stays put: each side keeps its share of the distance to it
  // 0.16 MW.1438: in a scaled group the corner nearest the fixed point stays where the group's scale puts it
  const want = inGroup && before && boxThrough(m4, before);
  const move = [0, 1, 2].map((i) => {
    if (!before || !after) return 0;
    if (want) {
      const d = 1 - m4[5 * i], a = Math.abs(d) > 1e-12 ? m4[12 + i] / d : null;
      if (a !== null && before.min[i] >= a - 1e-9) return want.min[i] - after.min[i];
      if (a !== null && before.max[i] <= a + 1e-9) return want.max[i] - after.max[i];
      return (want.min[i] + want.max[i] - after.min[i] - after.max[i]) / 2;
    }
    if (!before || !after || Math.abs(factor[i] - 1) < 1e-12) return 0;
    const a = m4[12 + i] / (1 - factor[i]), was = before.max[i] - before.min[i];
    if (!(was > 0)) return 0;
    return a + (before.min[i] - a) * ((after.max[i] - after.min[i]) / was) - after.min[i];
  });
  q.inst.m = mmul(translation(move), q.inst.m);
  return { made: sizes };
}

export function wholeType(model, def, iid, axis, size) {
  const q = wholeShape(model, def, iid);
  if (!q) return null;
  const w = wholeSizes(q.id), k = Object.keys(w).find((key) => (key === 'plates' ? 2 : key === 'ny' ? 0 : 1) === axis);
  if (!k) return null;
  const b = q.d.mesh.bounds(), extent = b.max[axis] - b.min[axis], step = w[k].step(q.sizes);
  // what stands beyond the counted length (the studs on top) is not counted
  const beyond = Math.max(0, extent - q.sizes[k] * step);
  const count = Math.max(1, Math.round((size - beyond) / step));
  const want = { x: 1, y: 1, z: 1 };
  want['xyz'[axis]] = count / q.sizes[k];
  const sizes = wholeScaled(q.id, q.sizes, want);
  const { m, len } = unscaled(q.inst.m);
  const was = model.bbox(q.d, q.inst.m);
  const md = remake(model, q, sizes, m);
  // the middle of the base stays where it is, as a typed size keeps the middle
  const now = model.bbox(md, q.inst.m);
  if (was && now) q.inst.m = mmul(translation([(was.min[0] + was.max[0] - now.min[0] - now.max[0]) / 2, (was.min[1] + was.max[1] - now.min[1] - now.max[1]) / 2, was.min[2] - now.min[2]]), q.inst.m);
  return { made: sizes, len };
}

const boxThrough = (m, b) => {
  const out = { min: [Infinity, Infinity, Infinity], max: [-Infinity, -Infinity, -Infinity] };
  for (let k = 0; k < 8; k++) {
    const p = apply(m, [0, 1, 2].map((i) => (k >> i & 1 ? b.max[i] : b.min[i])));
    for (let i = 0; i < 3; i++) { out.min[i] = Math.min(out.min[i], p[i]); out.max[i] = Math.max(out.max[i], p[i]); }
  }
  return out;
};

/* ---------- 0.16 MW.1438: a group scaled as a whole ---------- */

/** The groups and components under placements `iids` of `def` that hold such a shape somewhere below. */
function holders(model, def, iids) {
  const memo = new Map();
  const holds = (d, depth) => {
    if (memo.has(d.id)) return memo.get(d.id);
    memo.set(d.id, false);
    let yes = false;
    if (depth < 32) for (const [cid, i] of d.insts) {
      const c = model.def(i.def);
      if (!c) continue;
      if (c.mesh ? !!wholeShape(model, d, cid) : holds(c, depth + 1)) yes = true;
    }
    memo.set(d.id, yes);
    return yes;
  };
  const tops = [], nodes = new Map();
  for (const iid of iids) {
    const i = def.insts.get(iid), d = i && model.def(i.def);
    if (d && !d.mesh && holds(d, 1)) tops.push({ parent: def, iid, d });
  }
  const walk = (d) => {
    if (nodes.has(d.id)) return;
    nodes.set(d.id, d);
    for (const i of d.insts.values()) { const c = model.def(i.def); if (c && !c.mesh && memo.get(c.id)) walk(c); }
  };
  for (const q of tops) walk(q.d);
  return { tops, nodes };
}

export function groupScope(model, def, iids) {
  const ids = new Set();
  for (const d of holders(model, def, iids).nodes.values()) {
    ids.add(d.id);
    for (const [cid, i] of d.insts) if (wholeShape(model, d, cid)) ids.add(i.def);
  }
  return [...ids];
}

const bricksUnder = (model, d, depth = 0) => [...d.insts.keys()].reduce((n, cid) => {
  const c = model.def(d.insts.get(cid).def);
  return n + (!c ? 0 : c.mesh ? (wholeShape(model, d, cid) ? 1 : 0) : depth < 32 ? bricksUnder(model, c, depth + 1) : 0);
}, 0);
const linearSame = (a, b) => [0, 1, 2, 4, 5, 6, 8, 9, 10].every((k) => Math.abs(a[k] - b[k]) <= 1e-9 * Math.max(1, Math.abs(a[k])));
const workedOut = (d) => !!(d.dyn || isStacked(d) || d.mods?.length || d.cuts?.length || d.drawing || d.made || d.stands);

/**
 * The scale m4 (in def's coordinates) of the groups among placements `iids` that hold bricks: the scale goes into their
 * contents, where each brick is made again in whole studs and plates, and their own placements stay unscaled by it.
 * A component takes it only when every one of its copies is being scaled alike; else its bricks stretch with the copy.
 */
export function groupScale(model, def, iids, m4) {
  const done = new Set(), bricks = [];
  if ([...def.insts.values()].some((i) => i.zone)) return { done, bricks };
  const { tops, nodes } = holders(model, def, iids.filter((id) => !def.insts.get(id)?.zone));
  if (!tops.length || [...nodes.values()].some((d) => [...d.insts.values()].some((i) => i.zone))) return { done, bricks };
  const counts = model.instanceCounts(), places = new Map([...nodes.keys()].map((id) => [id, []])), waiting = new Map([...nodes.keys()].map((id) => [id, 0]));
  for (const d of nodes.values()) for (const i of d.insts.values()) if (nodes.has(i.def)) waiting.set(i.def, waiting.get(i.def) + 1);
  // T = the change the placement has to make in its parent's coordinates (null: its parent is left alone)
  for (const q of tops) { places.get(q.d.id).push({ parent: q.parent, iid: q.iid, T: m4 }); done.add(q.iid); }
  const ready = [...nodes.keys()].filter((id) => !waiting.get(id));
  let copies = 0, worked = 0;
  while (ready.length) {
    const d = nodes.get(ready.shift()), list = places.get(d.id);
    const Ls = list.map((p) => p.T && mmul(invert(p.parent.insts.get(p.iid).m), mmul(p.T, p.parent.insts.get(p.iid).m)));
    const alike = list.length === counts.get(d.id) && Ls.every((L) => L && linearSame(Ls[0], L));
    const L = alike && !workedOut(d) ? Ls[0] : null;
    // said once per component, and only where a scale reaches it
    if (!L && Ls.some(Boolean)) { if (alike) worked += bricksUnder(model, d); else copies += bricksUnder(model, d); }
    const inner = [];
    if (L) {
      for (const [cid, i] of [...d.insts]) {
        if (nodes.has(i.def)) { places.get(i.def).push({ parent: d, iid: cid, T: L }); continue; }
        const r = wholeScale(model, d, cid, L, { inGroup: true });
        if (r?.made) bricks.push({ ...r, group: true });
        else { if (r) bricks.push({ ...r, group: true }); inner.push(cid); }
      }
    } else for (const [cid, i] of d.insts) if (nodes.has(i.def)) places.get(i.def).push({ parent: d, iid: cid, T: null });
    for (const i of d.insts.values()) if (nodes.has(i.def)) { waiting.set(i.def, waiting.get(i.def) - 1); if (!waiting.get(i.def)) ready.push(i.def); }
    if (L) {
      transformSel(d, [...[...d.faces.keys()].map((id) => ({ t: 'f', id })), ...[...d.edges.keys()].map((id) => ({ t: 'e', id }))], L);
      for (const cid of inner) { const i = d.insts.get(cid); i.m = mmul(L, i.m); }
    }
    // this definition's own placements: what the scale did not go into stays on them
    for (const p of list) {
      if (!p.T) continue;
      const i = p.parent.insts.get(p.iid);
      i.m = L ? mmul(p.T, mmul(i.m, invert(L))) : mmul(p.T, i.m);
    }
  }
  if (copies) bricks.push({ left: copies, why: 'copies' });
  if (worked) bricks.push({ left: worked, why: 'worked' });
  return { done, bricks };
}

export function wholeSay(results, t) {
  if (!results.some((q) => q.group || q.left)) { const q = results.at(-1); return q.made ? wholeLine(q.made, t) : t('sh.stud.plain'); }
  const made = results.filter((q) => q.group && q.made).length, out = [];
  if (made) out.push(t('sh.stud.group', { n: made }));
  if (results.some((q) => q.plain)) out.push(t('sh.stud.plain'));
  for (const q of results) if (q.left) out.push(t(q.why === 'copies' ? 'sh.stud.copies' : 'sh.stud.worked', { n: q.left }));
  return out.join(' ');
}

export const wholeLine = (sizes, t) => (sizes.plates === undefined ? shWord('sh.stud.made-pieces', { across: sizes.nx, along: sizes.ny }) : t('sh.stud.made', { across: sizes.nx, along: sizes.ny, n: sizes.plates }));

/* ---------- 0.16 MW.1691: one fit for every studded brick of the design ---------- */

export function studBricks(model) {
  const found = new Map();
  const walk = (def, locked, depth) => {
    for (const [iid, inst] of def.insts) {
      const d = model.def(inst.def);
      if (!d) continue;
      const held = locked || !!model.lockOf(def, iid);
      if (d.mesh) {
        if (!STUD_IDS.includes(d.shape?.id)) continue;
        const key = def.id + ':' + iid, q = found.get(key) || found.set(key, { def, iid, n: 0, locked: false }).get(key);
        q.n++;
        if (held) q.locked = true;
      } else if (depth < 32) walk(d, held, depth + 1);
    }
  };
  walk(model.root, false, 0);
  return [...found.values()];
}

/**
 * The mesh is still, point for point, what its recipe makes. meshSig (counts and box) alone would miss a stud or an inner
 * point moved by hand, and making such a brick again would throw the edit away.
 */
function asMade(d) {
  const sh = d.shape, mesh = d.mesh;
  if (isStacked(d) || d.mods?.length || d.curve || meshSig(mesh) !== sh.sig) return false;
  const solid = makeShape(sh.id, sh.sizes);
  if (mesh.vertexCount !== solid.pts.length || mesh.faceCount !== solid.faces.length) return false;
  let k = 0;
  for (let v = 0; v < mesh.nv; v++) {
    if (mesh.vertDead(v)) continue;
    const p = mesh.pos(v), q = solid.pts[k++];
    if (!q || Math.abs(p[0] - q[0]) > 1e-6 || Math.abs(p[1] - q[1]) > 1e-6 || Math.abs(p[2] - q[2]) > 1e-6) return false;
  }
  return true;
}

/** A change of fit keeps the faces, so each face keeps its own paint; with other faces, paint goes by side as in a resize. */
function samePaint(from, to) {
  if (from.nf !== to.nf) return carryPaint(from, to);
  for (let f = 0; f < from.nf; f++) {
    if (from.faceDead(f)) continue;
    const p = from.facePaint(f);
    if (p) to.setFaceMat(f, to.paintIndex(p));
  }
}

export function fitAll(model, fit) {
  const out = { given: 0, edited: 0, locked: 0 }, copies = new Map(), good = new Map();
  for (const q of studBricks(model)) {
    const inst = q.def.insts.get(q.iid), d = model.def(inst.def);
    if (q.locked) { out.locked += q.n; continue; }
    if (!good.has(d.id)) good.set(d.id, asMade(d));
    if (!good.get(d.id)) { out.edited += q.n; continue; }
    out.given += q.n;
    (copies.get(d) || copies.set(d, []).get(d)).push(inst);
  }
  // copies of one brick share its mesh: it is made again once and they all take the new one
  for (const [d, insts] of copies) {
    const sizes = clampSizes(d.shape.id, { ...d.shape.sizes, fit });
    if (Math.abs(sizes.fit - d.shape.sizes.fit) < 1e-12) continue;
    const md = remake(model, { inst: insts[0], d, id: d.shape.id }, sizes, insts[0].m, samePaint);
    for (const i of insts.slice(1)) i.def = md.id;
    if (!model.instanceCounts().get(d.id)) model.defs.delete(d.id);
  }
  return out;
}
