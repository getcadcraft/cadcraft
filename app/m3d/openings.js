/* SPDX-License-Identifier: Apache-2.0 */
/**
 * openings.js — components that cut their own opening in the face they stand on (0.16). DOM-free:
 * tools/modelcraft-test/test-stands-on.mjs runs it.
 *
 * A component says so in its "stands on" setting: `stands.cut` is
 *   'back'                      the outline of its back side (the box of its size, so a size attribute changes the hole), or
 *   {loop, min, size}           a face of it that was marked: its outline and the component's box then, in the component's
 *                               coordinates; at another size the margins to the sides of the box stay.
 * After every change (Model.change, a committed preview) the holes are made to agree with the placements: a placement whose
 * back is on a flat face (or pokes through it) holds one hole there and in the parallel face behind it, lined with side faces.
 * The hole is only inner loops added to those two faces plus the side faces, so taking it away leaves every other vertex,
 * face and color as it was. What was made is kept on the definition that holds the wall: `def.cuts = [{at, front, back, jambs}]`
 * (`at` the outline in the definition's coordinates; front/back vertex ids; jamb face ids). The vertices, edges and side faces
 * of a hole are not picked while it is owned (ownedOf).
 * Limits: the outline lies wholly inside one face (not touching its edges or another hole); the wall is at most 2 m thick.
 */
import { add, sub, mul, dot, len, norm, newell, apply, applyDir, invert, mmul, ident, frame, to2 } from './vec.js';
import { eAdd, eRemove, fAdd, vAdd, edgeBetween, faceNormal, copyOwnGeometry, isStacked } from './model.js';
import { standsOf, STAND_BACK } from './stands-on.js';

const TOL = 1e-6;          // in the wall definition's coordinates
const ON = 1e-5;           // how near the face the component's back counts as on it
export const MAX_DEPTH = 2;   // m: the thickest wall cut through
const AX = { x: 0, y: 1, z: 2 };

/** The setting made clean (a file is untrusted): 'back', {loop, min, size} or null. */
export function cleanCut(c) {
  if (c === 'back') return 'back';
  const pt = (p) => Array.isArray(p) && p.length === 3 && p.every((x) => Number.isFinite(x) && Math.abs(x) < 1e7);
  if (!c || typeof c !== 'object' || !Array.isArray(c.loop) || c.loop.length < 3 || c.loop.length > 400 || !c.loop.every(pt) || !pt(c.min) || !pt(c.size)) return null;
  return { loop: c.loop.map((p) => p.slice()), min: c.min.slice(), size: c.size.slice() };
}

/** A definition's records from a file, checked against its geometry; bad ones are left out. */
export function cleanCuts(raw, def) {
  const out = [];
  const ids = (a, has, min) => Array.isArray(a) && a.length >= min && a.length <= 400 && a.every((x) => has.has(x));
  for (const r of Array.isArray(raw) ? raw.slice(0, 2000) : []) {
    if (!r || !ids(r.front, def.verts, 3) || !Array.isArray(r.at) || r.at.length !== r.front.length) continue;
    if (!r.at.every((p) => Array.isArray(p) && p.length === 3 && p.every(Number.isFinite))) continue;
    const back = ids(r.back, def.verts, 3) && r.back.length === r.front.length ? r.back.slice() : [];
    out.push({ at: r.at.map((p) => p.slice()), front: r.front.slice(), back, jambs: back.length && ids(r.jambs, def.faces, 1) ? r.jambs.slice() : [] });
  }
  return out;
}

/** → {verts, edges, faces} (sets of ids) that belong to a definition's holes, or null when it has none. */
export function ownedOf(def) {
  if (!def?.cuts?.length) return null;
  const verts = new Set(), faces = new Set(), edges = new Set();
  for (const r of def.cuts) {
    for (const v of r.front) verts.add(v);
    for (const v of r.back) verts.add(v);
    for (const f of r.jambs) faces.add(f);
  }
  for (const [id, e] of def.edges) if (verts.has(e.a) && verts.has(e.b)) edges.add(id);
  return { verts, edges, faces };
}

/** The box a component's opening is measured in: {min, size} in its coordinates, or null. */
export function boxOf(model, d) {
  const src = d.dyn ? model.def(d.dyn.src) || d : d;
  const b = model.bbox(src);
  if (!b) return null;
  if (d.dyn && src !== d) return { min: b.min.slice(), size: d.dyn.size.slice() };
  return { min: b.min.slice(), size: [0, 1, 2].map((k) => b.max[k] - b.min[k]) };
}

/** The opening's outline in the coordinates of component definition `d`, on the plane of its back side; or null. */
export function outlineOf(model, d, st) {
  const box = st?.cut && boxOf(model, d);
  if (!box) return null;
  const a = AX[STAND_BACK.includes(st.back) ? st.back : 'z'], b = a === 0 ? 1 : 0, c = 3 - a - b;
  const at = (vb, vc) => { const p = [0, 0, 0]; p[a] = box.min[a]; p[b] = vb; p[c] = vc; return p; };
  if (st.cut === 'back') {
    if (!(box.size[b] > 1e-4) || !(box.size[c] > 1e-4)) return null;
    const x = box.min[b], y = box.min[c], w = box.size[b], h = box.size[c];
    return [at(x, y), at(x + w, y), at(x + w, y + h), at(x, y + h)];
  }
  const { loop, min, size } = st.cut;
  const map = [b, c].map((k) => {
    const lo = Math.min(...loop.map((p) => p[k])), hi = Math.max(...loop.map((p) => p[k]));
    const lo2 = box.min[k] + (lo - min[k]), hi2 = box.min[k] + box.size[k] - (min[k] + size[k] - hi);
    return hi - lo > 1e-9 && hi2 - lo2 > 1e-4 ? (v) => lo2 + ((v - lo) / (hi - lo)) * (hi2 - lo2) : null;
  });
  if (!map[0] || !map[1]) return null;
  return loop.map((p) => at(map[0](p[b]), map[1](p[c])));
}

// ---- the walk ----
const startsWith = (p, q) => q.length <= p.length && q.every((x, i) => p[i] === x);

/** Every placement under the top: the components that cut, and every definition a wall face could be in. */
function survey(model) {
  const hosts = [], wanting = [], refs = new Map();
  const seen = new Set();   // placements are counted in what is placed only: a definition nothing shows shares nothing
  const visit = (def, m, path, chain, inCutter) => {
    if (!seen.has(def)) { seen.add(def); for (const i of def.insts.values()) refs.set(i.def, (refs.get(i.def) || 0) + 1); }
    if (!inCutter && !def.mesh && !isStacked(def)) hosts.push({ def, m, path, chain });
    if (path.length > 24) return;
    for (const [iid, inst] of def.insts) {
      const d = model.def(inst.def);
      if (!d || isStacked(def)) continue;
      const W = mmul(m, inst.m), p = [...path, iid], st = standsOf(model, d);
      if (st?.cut) wanting.push({ d, st, m: W, path: p });
      visit(d, W, p, [...chain, d], inCutter || !!st?.cut);
    }
  };
  visit(model.root, ident(), [], [], false);
  return { hosts, wanting, refs };
}

/** A wanted opening in world coordinates: {loop, n (out of the wall), depth, path} or null. */
function wanted(model, w) {
  const loop = outlineOf(model, w.d, w.st);
  if (!loop) return null;
  const a = AX[STAND_BACK.includes(w.st.back) ? w.st.back : 'z'];
  const axis = applyDir(w.m, [a === 0 ? 1 : 0, a === 1 ? 1 : 0, a === 2 ? 1 : 0]);
  const box = boxOf(model, w.d);
  if (!(len(axis) > 1e-12)) return null;
  return { loop: loop.map((p) => apply(w.m, p)), n: norm(axis), depth: len(axis) * Math.max(0, box.size[a]), path: w.path };
}

// ---- 2D ----
function inPoly(p, poly) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i], b = poly[j];
    if ((a[1] > p[1]) !== (b[1] > p[1]) && p[0] < ((b[0] - a[0]) * (p[1] - a[1])) / (b[1] - a[1]) + a[0]) inside = !inside;
  }
  return inside;
}
function segDist(p, a, b) {
  const ux = b[0] - a[0], uy = b[1] - a[1], L = ux * ux + uy * uy;
  const s = L > 0 ? Math.max(0, Math.min(1, ((p[0] - a[0]) * ux + (p[1] - a[1]) * uy) / L)) : 0;
  return Math.hypot(p[0] - a[0] - s * ux, p[1] - a[1] - s * uy);
}
const side = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
const crosses = (a, b, c, d) => side(a, b, c) * side(a, b, d) < 0 && side(c, d, a) * side(c, d, b) < 0;
const nearRing = (p, ring) => ring.some((q, i) => segDist(p, q, ring[(i + 1) % ring.length]) <= TOL);

/** Face loops (2D) against an outline: 'in' (wholly inside), 'hole' (it is one of the face's holes), 'over' (partly), 'out'. */
function relation(loops, out) {
  for (let i = 1; i < loops.length; i++) {
    if (loops[i].length === out.length && out.every((p) => loops[i].some((q) => Math.hypot(p[0] - q[0], p[1] - q[1]) <= TOL))) return 'hole';
  }
  let meets = false, inside = 0;
  for (const p of out) {
    if (loops.some((l) => nearRing(p, l))) meets = true;
    else if (inPoly(p, loops[0]) && !loops.slice(1).some((h) => inPoly(p, h))) inside++;
  }
  for (let i = 0; i < out.length; i++) for (const l of loops) for (let j = 0; j < l.length; j++) if (crosses(out[i], out[(i + 1) % out.length], l[j], l[(j + 1) % l.length])) meets = true;
  const holds = loops.some((l, i) => (i ? l : []).some((q) => inPoly(q, out) && !nearRing(q, out)));
  if (!meets && !holds && inside === out.length) return 'in';
  const mid = [out.reduce((s, p) => s + p[0], 0) / out.length, out.reduce((s, p) => s + p[1], 0) / out.length];
  return inside || holds || (inPoly(mid, loops[0]) && !loops.slice(1).some((h) => inPoly(mid, h))) ? 'over' : 'out';
}
const loops2 = (def, f, fr) => f.loops.map((l) => l.map((v) => to2(fr, def.verts.get(v))));

/**
 * The wall face for a wanted opening `z`. → {host, fid, loop (host coordinates, counter-clockwise about the face normal), n,
 * rel: 'in' | 'hole'} or {why: 'none' | 'edge'}.
 */
function findFace(S, z) {
  let best = null, why = 'none';
  const zl = [0, 1, 2].map((k) => Math.min(...z.loop.map((p) => p[k])) - z.depth - ON), zh = [0, 1, 2].map((k) => Math.max(...z.loop.map((p) => p[k])) + z.depth + ON);
  for (const host of S.hosts) {
    if (startsWith(host.path, z.path) || !host.def.faces.size) continue;
    // a definition whose own corners are nowhere near the outline is passed over (worked out once a survey)
    if (!host.box) {
      host.box = [[Infinity, Infinity, Infinity], [-Infinity, -Infinity, -Infinity]];
      for (const v of host.def.verts.values()) { const q = apply(host.m, v); for (let k = 0; k < 3; k++) { host.box[0][k] = Math.min(host.box[0][k], q[k]); host.box[1][k] = Math.max(host.box[1][k], q[k]); } }
    }
    if ([0, 1, 2].some((k) => host.box[1][k] < zl[k] || host.box[0][k] > zh[k])) continue;
    const inv = invert(host.m);
    const nl = z.loop.map((p) => apply(inv, p));
    for (const [fid, f] of host.def.faces) {
      if (f.hidden) continue;
      const wl = f.loops[0].map((v) => apply(host.m, host.def.verts.get(v)));
      let wn = newell(wl);
      if (!(len(wn) > 1e-12)) continue;
      wn = norm(wn);
      const facing = dot(wn, z.n);
      if (Math.abs(facing) < 1 - 1e-6) continue;
      const h = dot(z.n, sub(wl[0], z.loop[0]));
      // the back is on the face, or the component pokes through it (then the face must look the way the component does)
      if (h < -ON || h > z.depth + ON || (facing < 0 && Math.abs(h) > ON)) continue;
      const n = norm(faceNormal(host.def, f)), P = host.def.verts.get(f.loops[0][0]);
      let loop = nl.map((p) => add(p, mul(n, dot(n, sub(P, p)))));
      if (dot(newell(loop), n) < 0) loop = loop.reverse();
      const fr = frame(n);
      const rel = relation(loops2(host.def, f, fr), loop.map((p) => to2(fr, p)));
      if (rel === 'over') { why = 'edge'; continue; }
      if (rel === 'out') continue;
      const rank = [facing > 0 ? 1 : 0, h];
      if (!best || rank[0] > best.rank[0] || (rank[0] === best.rank[0] && rank[1] > best.rank[1])) best = { host, fid, loop, n, rel, rank };
    }
  }
  return best || { why };
}

/** The parallel face behind: {fid, loop} | {why} | null (a single sheet: nothing behind). */
function findBack(def, fid, loop, n) {
  let best = null;
  const fr = frame(n), out = loop.map((p) => to2(fr, p));
  for (const [gid, g] of def.faces) {
    if (gid === fid || g.hidden) continue;
    const gn = norm(faceNormal(def, g));
    if (dot(gn, n) > -1 + 1e-6) continue;
    const t = dot(n, sub(loop[0], def.verts.get(g.loops[0][0])));
    if (!(t > ON)) continue;
    const rel = relation(loops2(def, g, fr), out);
    if (rel === 'out') continue;
    if (!best || t < best.t) best = { fid: gid, t, rel };
  }
  if (!best) {
    // a face of a closed shape with nothing parallel behind it: there is no way through that could be lined
    const f = def.faces.get(fid), used = new Map();
    for (const [id, g] of def.faces) if (id !== fid) for (const l of g.loops) for (let i = 0; i < l.length; i++) used.set(edgeBetween(def, l[i], l[(i + 1) % l.length]), true);
    return f.loops[0].every((v, i) => used.has(edgeBetween(def, v, f.loops[0][(i + 1) % f.loops[0].length]))) ? { why: 'back' } : null;
  }
  if (best.t > MAX_DEPTH) return { why: 'deep' };
  if (best.rel !== 'in') return { why: 'back' };
  return { fid: best.fid, loop: loop.map((p) => sub(p, mul(n, best.t))) };
}

// ---- making and taking away ----
function cut(def, hit, back) {
  const front = hit.loop.map((p) => vAdd(def, p)), ring = (ids) => { for (let i = 0; i < ids.length; i++) eAdd(def, ids[i], ids[(i + 1) % ids.length]); };
  const f = def.faces.get(hit.fid);
  f.loops = [...f.loops, front.slice().reverse()];
  ring(front);
  const rec = { at: hit.loop.map((p) => p.slice()), front, back: [], jambs: [] };
  if (back) {
    const b = back.loop.map((p) => vAdd(def, p)), g = def.faces.get(back.fid);
    g.loops = [...g.loops, b.slice()];
    ring(b);
    rec.back = b;
    for (let i = 0; i < front.length; i++) {
      const j = (i + 1) % front.length;
      rec.jambs.push(fAdd(def, [[front[i], front[j], b[j], b[i]]], f.color));
    }
    if (front.length > 8) for (let i = 0; i < front.length; i++) { const e = def.edges.get(edgeBetween(def, front[i], b[i])); if (e) e.soft = true; }   // a round opening reads as one surface
  }
  (def.cuts ||= []).push(rec);
}

/** Take a hole away: its inner loops, side faces, edges and vertices; what else was drawn stays. */
function heal(def, rec) {
  const owned = new Set([...rec.front, ...rec.back].filter((v) => def.verts.has(v)));
  // vertices added on the hole's edges since (a line drawn onto its rim)
  const segs = [];
  for (const l of [rec.front, rec.back]) for (let i = 0; i < l.length; i++) segs.push([l[i], l[(i + 1) % l.length]]);
  for (let i = 0; i < rec.back.length; i++) segs.push([rec.front[i], rec.back[i]]);
  for (const [v, p] of def.verts) {
    if (owned.has(v)) continue;
    for (const [a, b] of segs) {
      const A = def.verts.get(a), B = def.verts.get(b);
      if (!A || !B) continue;
      const d = sub(B, A), L = dot(d, d), s = L > 0 ? dot(sub(p, A), d) / L : 0;
      if (s > 0 && s < 1 && len(sub(p, add(A, mul(d, s)))) <= TOL) { owned.add(v); break; }
    }
  }
  for (const [fid, f] of [...def.faces]) {
    if (f.loops[0].every((v) => owned.has(v))) def.faces.delete(fid);
    else if (f.loops.length > 1) f.loops = f.loops.filter((l, i) => !i || !l.every((v) => owned.has(v)));
  }
  const used = new Set();
  for (const f of def.faces.values()) for (const l of f.loops) for (let i = 0; i < l.length; i++) used.add(edgeBetween(def, l[i], l[(i + 1) % l.length]));
  for (const [eid, e] of [...def.edges]) if (owned.has(e.a) && owned.has(e.b) && !used.has(eid)) eRemove(def, eid);
  const live = new Set();
  for (const e of def.edges.values()) { live.add(e.a); live.add(e.b); }
  for (const v of owned) if (!live.has(v)) def.verts.delete(v);
}

/** Is the hole still there as it was made (the faces still have it)? */
function intact(def, rec) {
  if (![...rec.front, ...rec.back].every((v) => def.verts.has(v)) || !rec.jambs.every((f) => def.faces.has(f))) return false;
  return [rec.front, rec.back].every((ids) => {
    if (!ids.length) return true;
    const s = new Set(ids);
    for (const f of def.faces.values()) for (let i = 1; i < f.loops.length; i++) if (f.loops[i].length === ids.length && f.loops[i].every((v) => s.has(v))) return true;
    return false;
  });
}
const sameLoop = (a, b) => a.length === b.length && a.every((p) => b.some((q) => len(sub(p, q)) <= TOL));
const recLoop = (def, r) => r.front.map((v) => def.verts.get(v));

/** A group with several copies gets its own definition before it is cut; a component shared like that is left alone. */
function ownHost(model, S, hit, z) {
  const { path, chain } = hit.host;
  let common = 0;
  while (common < path.length && path[common] === z.path[common]) common++;
  for (let i = common; i < path.length; i++) {
    if ((S.refs.get(chain[i].id) || 0) <= 1) continue;
    if (i !== path.length - 1 || chain[i].kind !== 'group') return null;
    const old = chain[i], parent = i ? chain[i - 1] : model.root;
    const nd = model.newDef('group', model.uniqueName(old.name.replace(/#\d+$/, '') || 'Group'));
    copyOwnGeometry(old, nd);
    for (const [id, inst] of old.insts) nd.insts.set(id, { ...inst, m: inst.m.slice() });
    nd.next = Math.max(nd.next, old.next);
    parent.insts.get(path[i]).def = nd.id;
    S.refs.set(old.id, S.refs.get(old.id) - 1);
    S.refs.set(nd.id, 1);
    hit.host.def = nd;
    return nd;
  }
  return hit.host.def;
}

export const anyCuts = (model) => { for (const d of model.defs.values()) if (d.cuts?.length || d.stands?.cut) return true; return false; };

/**
 * Make the holes agree with the placements. Call inside an edit. → true when geometry changed.
 */
export function syncOpenings(model) {
  if (!anyCuts(model)) return false;
  let S = survey(model), changed = false;
  const zs = S.wanting.map((w) => wanted(model, w)).filter(Boolean);
  const found = zs.map((z) => findFace(S, z));
  const claimed = new Set(), lost = [];
  const done = new Set();   // definitions already looked through
  for (const { def, m } of S.hosts) {
    if (!def.cuts?.length || done.has(def)) continue;
    done.add(def);
    const keep = [];
    for (const r of def.cuts) {
      const ok = intact(def, r);
      const i = ok ? found.findIndex((h, k) => !claimed.has(k) && h.host?.def === def && sameLoop(h.loop, recLoop(def, r))) : -1;
      if (i >= 0) {
        claimed.add(i); keep.push(r);
        found.forEach((h, k) => { if (h.host?.def === def && sameLoop(h.loop, found[i].loop)) claimed.add(k); });
        continue;
      }
      if (r.front.every((v) => def.verts.has(v))) heal(def, r); else lost.push(r.at.map((p) => apply(m, p)));   // lost: the faces moved to another definition (group, explode)
      changed = true;
    }
    if (keep.length) def.cuts = keep; else delete def.cuts;
  }
  const made = [];
  for (let k = 0; k < zs.length; k++) {
    if (claimed.has(k)) continue;
    const z = zs[k], hit = findFace(S, z);
    if (!hit.host) continue;
    if (made.some((q) => q.def === hit.host.def && sameLoop(q.loop, hit.loop))) continue;
    if (hit.rel === 'hole') {
      // a hole that moved with its faces (grouped, exploded) is taken over; a hand-made one is left alone
      const world = hit.loop.map((p) => apply(hit.host.m, p));
      if (lost.some((l) => sameLoop(l, world)) && adopt(hit.host.def, hit)) { changed = true; made.push({ def: hit.host.def, loop: hit.loop }); }
      continue;
    }
    const back = findBack(hit.host.def, hit.fid, hit.loop, hit.n);
    if (back?.why) continue;
    const def = ownHost(model, S, hit, z);
    if (!def) continue;
    cut(def, hit, back);
    made.push({ def, loop: hit.loop });
    changed = true;
  }
  if (changed) model.version++;
  return changed;
}

/** Take over an existing hole that matches the outline as this definition's own. */
function adopt(def, hit) {
  const at = (p) => { for (const [v, q] of def.verts) if (len(sub(p, q)) <= TOL) return v; return null; };
  const front = hit.loop.map(at);
  if (front.includes(null)) return false;
  const depth = [...def.faces.values()].filter((f) => f.loops.length === 1 && f.loops[0].length === 4);
  const back = [], jambs = [];
  for (let i = 0; i < front.length; i++) {
    const j = (i + 1) % front.length;
    const q = depth.find((f) => f.loops[0].includes(front[i]) && f.loops[0].includes(front[j]));
    if (!q) break;
    const other = q.loops[0];
    const k = other.indexOf(front[i]), prev = other[(k + 3) % 4], next = other[(k + 1) % 4];
    back.push(next === front[j] ? prev : next);
  }
  if (back.length === front.length) for (const [fid, f] of def.faces) if (f.loops[0].every((v) => front.includes(v) || back.includes(v)) && f.loops[0].some((v) => back.includes(v)) && f.loops[0].some((v) => front.includes(v))) jambs.push(fid);
  const ok = jambs.length === front.length;
  (def.cuts ||= []).push({ at: hit.loop.map((p) => p.slice()), front, back: ok ? back : [], jambs: ok ? jambs : [] });
  return true;
}

/**
 * What the opening of placement `path` is now: {state: 'off'} (it cuts nothing by its setting), 'cut', or why not:
 * 'none' (not on a flat face), 'edge' (reaches the face's edge or another opening), 'back', 'deep', 'shared'.
 */
export function openingState(model, path) {
  const S = survey(model);
  const w = S.wanting.find((x) => x.path.length === path.length && startsWith(x.path, path));
  if (!w) return { state: 'off' };
  const z = wanted(model, w);
  if (!z) return { state: 'none' };
  const hit = findFace(S, z);
  if (!hit.host) return { state: hit.why };
  if (hit.rel === 'hole') return { state: hit.host.def.cuts?.some((r) => sameLoop(hit.loop, recLoop(hit.host.def, r))) ? 'cut' : 'edge' };
  const back = findBack(hit.host.def, hit.fid, hit.loop, hit.n);
  return { state: back?.why || 'shared' };
}

/**
 * The outline a marked face gives: {loop, min, size} in component definition `d`'s coordinates, from face `fid` of
 * definition `def` standing at matrix `m` inside it, laid on the component's back; or null (the face is not parallel to the back).
 */
export function markFrom(model, d, st, def, fid, m = ident()) {
  const f = def.faces.get(fid), box = boxOf(model, d);
  if (!f || !box) return null;
  const a = AX[STAND_BACK.includes(st?.back) ? st.back : 'z'];
  const loop = f.loops[0].map((v) => apply(m, def.verts.get(v)));
  const n = norm(newell(loop));
  if (!(Math.abs(n[a]) > 1 - 1e-6)) return null;
  for (const p of loop) p[a] = box.min[a];
  return cleanCut({ loop, min: box.min, size: box.size });
}
