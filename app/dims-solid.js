/* SPDX-License-Identifier: Apache-2.0 */
/**
 * dims-solid.js — dimensions tied to the corners, edges and round edges of 3D solids (MW.1528). No DOM.
 *
 * The drafting view snaps to our own solids (doc.model3d, seen in plan: world X and Y in drawing units) and a dimension made on
 * those points ties itself to them, the way dims-assoc.js ties dimensions to 2D objects. The hook there calls follow() here.
 *
 * A solid tie is kept in the dimension's `assoc` as { t: 'i<instance id>', g, p, w, m, d, r }:
 *   g  'sv<vertex>' corner · 'se<edge>:m|a|b' middle or end of an edge · 'sc<curve>' centre of a round edge ·
 *      'so<curve>' the round edge itself (radius, diameter) · 'sp' a point of a solid nested inside the solid (position only)
 *   p  the feature in the solid's own coordinates (metres) · w where it was in the model (metres) · m the solid's placement
 *      then · d the definition then · r the radius (metres, 'so' only)
 * The instance id is kept with the solid (block CADCRAFT_3D), so the tie survives save and reopen. When the id is gone (join,
 * cut, intersect, imprint, a rebuilt body) the feature is found again by kind and position, within 0.01 mm.
 *
 * Solids of other programs inside a block: the block reference is the host object (its token, as for a 2D tie) and the feature
 * is 'sk' with p = the point in the reference's block coordinates, so it follows MOVE, ROTATE, SCALE and MIRROR.
 *
 *   solidLink(g) → boolean                      a link to one of our own solids
 *   solidSnaps(doc, p, r, kinds) → [{kind, x, y, z, pr}]
 *   featureAt(doc, p, z?) → link | null         the solid feature at a point of the drawing plane (the highest, or nearest z)
 *   rimAt(doc, p, tol) → {link, c: {x, y}, r} | null   the round edge (in a plane parallel to the drawing's) nearest p
 *   resolve(doc, link) → {pt: {x, y}, r, link} | null    where a tied feature is now, and the link brought up to date
 *   placement(link) / moved(was, now)           the movement of a solid between two links (for the dimension line)
 *   tieNew(doc, dim, zs) → {p1?, p2?}           the ties a new linear or aligned dimension gets
 *   blockSolidPoints(e, blocks) → [{x, y, p: [x, y]}]    the points of the solids a block reference shows
 *   blockPoint(e, p, blocks) → {x, y} | null
 */
import { curveInfo, findVert } from './m3d/model.js';
import { apply, mmul, invert, dist, dot, norm, applyDir } from './m3d/vec.js';
import { walkRefs, insertMatrix2 } from './blockplace.js';
import { wireOf, readerReady } from './acis-plan.js';

const TOL_M = 1e-5;   // 0.01 mm: how near a feature must be to count as the same one
export const solidLink = (g) => /^s[vecop]/.test(String(g));

/** The model, without waiting on a big file's loose faces (they are not solids). */
const modelOf = (doc) => (doc && doc._m3d && !doc._m3d.facesWaiting ? doc._m3d : null);
/** Meters per drawing unit. */
const kOf = (m3) => m3.k;

/** The features a definition offers, in its own coordinates. */
function localFeatures(def) {
  const out = [];
  if (!def || def.mesh || !def.verts) return out;
  const cids = new Set();
  for (const e of def.edges.values()) if (e.curve) cids.add(e.curve);
  const onRound = new Set();   // edges of a circle, arc or curve: their facet corners are not corners of the solid
  for (const cid of cids) {
    const ci = curveInfo(def, cid);
    if (!ci || !ci.round) continue;
    out.push({ g: 'sc' + cid, kind: 'cen', p: ci.center });
    const radius = ci.radius;
    out.push({ g: 'so' + cid, kind: 'rim', p: ci.center, r: radius, n: ci.normal, pts: ci.verts.map((v) => def.verts.get(v)), closed: ci.closed });
    if (ci.kind === 'polygon') continue;   // a polygon's corners and sides are real ones
    for (const id of ci.edges) onRound.add(id);
    for (const v of ci.verts) {   // the quarter points a person aims at, and an arc's ends
      const q = def.verts.get(v), dx = q[0] - ci.center[0], dy = q[1] - ci.center[1];
      const quarter = Math.abs(dx) <= radius * 1e-6 || Math.abs(dy) <= radius * 1e-6;
      const end = !ci.closed && (v === ci.verts[0] || v === ci.verts[ci.verts.length - 1]);
      if (quarter || end) out.push({ g: 'sv' + v, kind: end ? 'end' : 'qua', p: q });
    }
  }
  const ends = new Set();
  for (const [id, e] of def.edges) {
    if (e.soft || e.hidden || onRound.has(id)) continue;
    const a = def.verts.get(e.a), b = def.verts.get(e.b);
    ends.add(e.a); ends.add(e.b);
    out.push({ g: 'se' + id + ':m', kind: 'mid', p: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2] });
  }
  for (const v of ends) out.push({ g: 'sv' + v, kind: 'end', p: def.verts.get(v) });
  return out;
}

const defCache = new WeakMap();   // definition → { v, list }
function featuresOfDef(m3, def) {
  const c = defCache.get(def);
  if (c && c.v === m3.version) return c.list;
  const list = localFeatures(def);
  defCache.set(def, { v: m3.version, list });
  return list;
}

const lengthScale = (m) => Math.hypot(m[0], m[1], m[2]) || 1;

/**
 * One top-level solid: its plan box, and (worked out only when something is asked near it) every feature in model
 * coordinates (metres), nested parts included (position only).
 */
function solidAt(m3, iid, inst, off) {
  const def = m3.defs.get(inst.def);
  if (!def) return null;
  const box = [Infinity, Infinity, -Infinity, -Infinity];
  const each = (fn) => {
    const walk = (d, m, depth) => {
      fn(d, m, depth);
      if (depth < 16) for (const child of d.insts.values()) { const cd = m3.defs.get(child.def); if (cd && !child.hidden && !(child.tag && off.has(child.tag))) walk(cd, mmul(m, child.m), depth + 1); }
    };
    walk(def, inst.m, 0);
  };
  each((d, m) => { if (d.verts) for (const q of d.verts.values()) grow(box, apply(m, q)); });
  let list = null;
  const make = () => {
    const out = [];
    each((d, m, depth) => {
      for (const f of featuresOfDef(m3, d)) {
        const w = apply(m, f.p);
        const it = { g: depth ? 'sp' : f.g, kind: f.kind, p: depth ? apply(invert(inst.m), w) : f.p, w, iid, def: inst.def, m: inst.m };
        if (f.kind === 'rim') {
          if (depth) continue;
          it.r = f.r * lengthScale(m); it.n = norm(applyDir(m, f.n)); it.pts = f.pts.map((q) => apply(m, q)); it.closed = f.closed;
        }
        out.push(it);
      }
    });
    return out;
  };
  return { iid, m: inst.m, box, get list() { return (list ??= make()); } };
}
const grow = (b, w) => { if (w[0] < b[0]) b[0] = w[0]; if (w[1] < b[1]) b[1] = w[1]; if (w[0] > b[2]) b[2] = w[0]; if (w[1] > b[3]) b[3] = w[1]; };
/** Is a place (metres) inside a solid's plan box, within tol? A round edge's centre lies inside it too. */
const inBox = (s, w, tol) => w[0] >= s.box[0] - tol && w[0] <= s.box[2] + tol && w[1] >= s.box[1] - tol && w[1] <= s.box[3] + tol;

const sceneCache = new WeakMap();   // model → { key, solids }
function solids(doc) {
  const m3 = modelOf(doc);
  if (!m3 || !m3.root.insts.size) return [];
  const key = m3.version + '|' + doc.version;
  const c = sceneCache.get(m3);
  if (c && c.key === key && !doc.pending) return c.solids;
  const off = m3.hiddenTags(), out = [];
  for (const [iid, inst] of m3.root.insts) {
    if (inst.hidden || (inst.tag && off.has(inst.tag))) continue;
    const s = solidAt(m3, iid, inst, off);
    if (s) out.push(s);
  }
  if (!doc.pending) sceneCache.set(m3, { key, solids: out });
  return out;
}

const PRIORITY = { end: 0.5, mid: 1.5, cen: 2.5, qua: 3.5 };   // a 2D object's snap at the same spot wins

export function solidSnaps(doc, p, r, kinds) {
  const list = solids(doc);
  if (!list.length || !['end', 'mid', 'cen', 'qua'].some((x) => kinds.has(x))) return [];
  const k = kOf(doc._m3d), x = p.x * k, y = p.y * k, rm = r * k, out = [];
  for (const s of list) {
    if (x < s.box[0] - rm || x > s.box[2] + rm || y < s.box[1] - rm || y > s.box[3] + rm) continue;
    for (const f of s.list) {
      if (!kinds.has(f.kind) || Math.abs(f.w[0] - x) > rm || Math.abs(f.w[1] - y) > rm) continue;
      out.push({ kind: f.kind, x: f.w[0] / k, y: f.w[1] / k, z: f.w[2] / k, pr: PRIORITY[f.kind] });
    }
  }
  return out;
}

const linkOf = (f) => ({ t: 'i' + f.iid, g: f.g, p: f.p.slice(), w: f.w.slice(), m: f.m.slice(), d: f.def, ...(f.kind === 'rim' ? { r: f.r } : {}) });
const tolM = (k, x, y) => Math.max(TOL_M * 0.1, 1e-6 * Math.max(1, Math.abs(x), Math.abs(y)) * k);

export function featureAt(doc, p, z = null) {
  const list = solids(doc);
  if (!list.length) return null;
  const k = kOf(doc._m3d), x = p.x * k, y = p.y * k, tol = tolM(k, p.x, p.y);
  let best = null, bs = null;
  const rank = { end: 0, qua: 0, cen: 1, mid: 2 };
  for (const s of list) {
    if (x < s.box[0] - tol || x > s.box[2] + tol || y < s.box[1] - tol || y > s.box[3] + tol) continue;
    for (const f of s.list) {
      if (f.kind === 'rim' || Math.abs(f.w[0] - x) > tol || Math.abs(f.w[1] - y) > tol) continue;
      // the height first (the one asked for, else the top one: that is what is seen from above), then corner before centre before middle
      const score = [Number.isFinite(z) ? Math.abs(f.w[2] - z * k) : -f.w[2], rank[f.kind] ?? 3];
      if (!bs || score[0] < bs[0] - TOL_M || (Math.abs(score[0] - bs[0]) <= TOL_M && score[1] < bs[1])) { best = f; bs = score; }
    }
  }
  return best && linkOf(best);
}

const flatCircle = (f) => Math.abs(f.n[2]) > 1 - 1e-9;
function segDist(x, y, a, b) {
  const dx = b[0] - a[0], dy = b[1] - a[1], L2 = dx * dx + dy * dy;
  const t = L2 ? Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / L2)) : 0;
  return Math.hypot(x - a[0] - dx * t, y - a[1] - dy * t);
}
const curveOut = (f, k) => ({ link: linkOf(f), c: { x: f.w[0] / k, y: f.w[1] / k }, r: f.r / k });

export function rimAt(doc, p, tol, z = null) {
  const list = solids(doc);
  if (!list.length) return null;
  const k = kOf(doc._m3d), x = p.x * k, y = p.y * k, tm = tol * k;
  let best = null, bd = Infinity, bz = -Infinity;
  for (const s of list) {
    if (x < s.box[0] - tm || x > s.box[2] + tm || y < s.box[1] - tm || y > s.box[3] + tm) continue;
    for (const f of s.list) {
      if (f.kind !== 'rim' || !flatCircle(f)) continue;
      let d = Infinity;
      for (let i = 0; i + 1 < f.pts.length + (f.closed ? 1 : 0); i++) d = Math.min(d, segDist(x, y, f.pts[i], f.pts[(i + 1) % f.pts.length]));
      const h = Number.isFinite(z) ? -Math.abs(f.w[2] - z * k) : f.w[2];
      if (d <= tm && (d < bd - TOL_M || (Math.abs(d - bd) <= TOL_M && h > bz))) { best = f; bd = d; bz = h; }
    }
  }
  return best && curveOut(best, k);
}

const same3 = (a, b, tol) => dist(a, b) <= tol;
const kindFits = (g, f) => {
  if (g.startsWith('so')) return f.kind === 'rim';
  if (g.startsWith('sc')) return f.kind === 'cen';
  if (g.startsWith('se')) return f.kind === 'mid' || (!g.endsWith(':m') && (f.kind === 'end' || f.kind === 'qua'));
  return f.kind === 'end' || f.kind === 'qua' || g === 'sp';
};

/** The feature a link names by its ids in a solid that still has the same definition, or null. */
function byIds(m3, iid, inst, g) {
  const def = m3.defs.get(inst.def);
  if (!def || def.mesh) return null;
  const made = (p, kind, extra) => ({ g, kind, p, w: apply(inst.m, p), iid, def: inst.def, m: inst.m, ...extra });
  let m;
  if ((m = /^sv(\d+)$/.exec(g))) { const q = def.verts.get(+m[1]); return q ? made(q, 'end') : null; }
  if ((m = /^se(\d+):([abm])$/.exec(g))) {
    const e = def.edges.get(+m[1]);
    if (!e) return null;
    const a = def.verts.get(e.a), b = def.verts.get(e.b);
    return made(m[2] === 'a' ? a : m[2] === 'b' ? b : [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2], m[2] === 'm' ? 'mid' : 'end');
  }
  if ((m = /^s([co])(.+)$/.exec(g))) {
    const ci = curveInfo(def, m[2]);
    if (!ci || !ci.round) return null;
    return made(ci.center, m[1] === 'o' ? 'rim' : 'cen', m[1] === 'o' ? { r: ci.radius * lengthScale(inst.m) } : {});
  }
  return null;
}

export function resolve(doc, link) {
  const m3 = modelOf(doc);
  if (!m3) return null;
  const k = kOf(m3), g = String(link.g), iid = +String(link.t).slice(1);
  const done = (f) => ({ pt: { x: f.w[0] / k, y: f.w[1] / k }, ...(f.kind === 'rim' ? { r: f.r / k } : {}), link: linkOf(f) });
  const inst = m3.root.insts.get(iid);
  if (inst && inst.def === link.d) {
    const f = byIds(m3, iid, inst, g);
    if (f) return done(f);
  }
  // the ids are gone: the same kind of feature at the same place — in the same solid (which may have moved), then on any solid
  const list = solids(doc);
  const own = list.find((s) => s.iid === iid);
  if (own && Array.isArray(link.p)) {
    const want = apply(own.m, link.p);
    const f = own.list.find((x) => kindFits(g, x) && same3(x.w, want, TOL_M) && (!g.startsWith('so') || link.r === undefined || Math.abs(x.r - link.r) <= TOL_M));
    if (f) return done(f);
  }
  if (Array.isArray(link.w)) {
    for (const s of list) {
      if (!inBox(s, link.w, TOL_M * 100)) continue;
      const f = s.list.find((x) => kindFits(g, x) && same3(x.w, link.w, TOL_M) && (!g.startsWith('so') || link.r === undefined || Math.abs(x.r - link.r) <= TOL_M));
      if (f) return done(f);
    }
  }
  return null;
}

/**
 * The movement between two links of the same feature of a solid that was only moved, turned, scaled or mirrored (its own
 * coordinates did not change) → a function of a drawing point, or null when the solid was reshaped or replaced.
 */
export function movement(doc, was, now) {
  if (was.t !== now.t || was.d !== now.d || !Array.isArray(was.m) || !Array.isArray(was.p) || dist(was.p, now.p) > 1e-9) return null;
  const k = kOf(doc._m3d), D = mmul(now.m, invert(was.m));
  const fn = (q) => { const v = apply(D, [q.x * k, q.y * k, was.w[2]]); return { x: v[0] / k, y: v[1] / k }; };
  fn.key = D.map((v) => Math.round(v * 1e7)).join(',');
  return fn;
}

export function tieNew(doc, d, zs = []) {
  const assoc = {};
  if (!modelOf(doc) || !d.p1 || !d.p2) return assoc;
  ['p1', 'p2'].forEach((key, i) => { const link = featureAt(doc, d[key], zs[i]); if (link) assoc[key] = link; });
  return assoc;
}

/* ---- solids of other programs inside blocks ---- */
const apply2 = (m, x, y) => ({ x: m[0] * x + m[2] * y + m[4], y: m[1] * x + m[3] * y + m[5] });
function invert2(m) {
  const det = m[0] * m[3] - m[1] * m[2];
  if (!det) return null;
  const a = m[3] / det, b = -m[1] / det, c = -m[2] / det, e = m[0] / det;
  return [a, b, c, e, -(a * m[4] + c * m[5]), -(b * m[4] + e * m[5])];
}
const MAX_POINTS = 20000;
export function blockSolidPoints(e, blocks) {
  const out = [];
  const b = e?.type === 'insert' && blocks?.get?.(e.block);
  if (!b) return out;
  const M = insertMatrix2(e, b), inv = invert2(M);
  if (!inv) return out;
  const holds = (blk) => !!blk.solids?.length;
  for (const r of walkRefs([e], (n) => blocks.get(n), { has: holds })) {
    for (const s of r.block.solids || []) {
      const wire = wireOf(s);
      if (!wire) continue;
      for (let i = 0; i < wire.segs.length && out.length < MAX_POINTS; i += 2) {
        const w = apply2(r.m, wire.segs[i], wire.segs[i + 1]), q = apply2(inv, w.x, w.y);
        out.push({ x: w.x, y: w.y, p: [q.x, q.y] });
      }
    }
  }
  return out;
}
export function blockPoint(e, p, blocks) {
  const b = e?.type === 'insert' && blocks?.get?.(e.block);
  if (!b || !Array.isArray(p)) return null;
  const q = apply2(insertMatrix2(e, b), p[0], p[1]);
  // the block was redefined and the point is gone: no tie. Until the solid reader has loaded nothing can be said: it is kept.
  const pts = readerReady() ? blockSolidPoints(e, blocks) : [];
  if (pts.length && !pts.some((x) => Math.hypot(x.x - q.x, x.y - q.y) <= 1e-6 * Math.max(1, Math.abs(q.x), Math.abs(q.y)))) return null;
  return q;
}
