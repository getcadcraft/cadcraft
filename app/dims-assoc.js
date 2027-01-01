/* SPDX-License-Identifier: Apache-2.0 */
/**
 * dims-assoc.js — dimensions tied to the objects they measure (1.0 ORS.6, builder "dims": DIMREASSOCIATE, DIMDISASSOCIATE),
 * and DIMBREAK's automatic gaps kept true. No DOM.
 *
 * DIMREASSOCIATE ties a dimension's points to features of objects: an end or the middle of a line, a polyline corner, the
 * centre or an end of an arc, a circle's centre, a point; a radius, diameter, jogged radius or arc length dimension to a whole
 * circle or arc. The object carries a token (extended data CADCRAFT_DSRC, like a hatch's boundary in hatch-assoc.js) and the
 * dimension lists { point key: { t: token, g: feature } } in `assoc` (kept in the file with its other extras, dims-file.js),
 * so the tie survives DWG and DXF, where object ids do not.
 *
 * A plan wall (a block reference, plan2d/walls.js) offers its centre line (0.12, #1973): its ends 'wa' 'wb', its middle 'wm' and any
 * point along it 'wt<fraction x 1e15>'. A linear or aligned dimension drawn on a centre line is tied as it is made (tieToWalls),
 * so moving or resizing the wall keeps the dimension measuring centre line to centre line.
 *
 *   The object moves or is reshaped → the dimension's tied points follow in the same undo step and it measures again.
 *   The dimension's tied point is moved on its own → that tie ends (the dimension stays where it was put).
 *   The object is erased → the tie ends. A copy of the dimension with its object has its own tie.
 *
 * The same hook works out again the automatic gaps (`brk.auto`) of dimensions whenever objects in their space change.
 *
 *   hostAt(doc, point, exceptId) → { id, g } | null     the feature of an object at a (snapped) point
 *   featurePoint(e, g, blocks) → {x, y} | null   (a block reference needs the drawing's blocks for its corners and holes)
 *   tieToBlocks(doc, dim, refs) → the dimension, tied where its points sit on a block reference's insertion point, outline corners or holes (inside a change)
 *   tieToWalls(doc, dim) → the dimension, tied where its points sit on wall centre lines (inside a change)
 *   reassociate(doc, dimId, picks) → { ok, links }       picks = { p1|p2|c: { id, g, p? } | { solid: link } } or { o: { id } | { solid: link } }; one undo step
 *   tieToSolids(doc, dim, zs, extra) → the dimension, tied to the 3D solids under its points (inside a change; MW.1528, dims-solid.js)
 *   disassociate(doc, ids) → count · linkCount(dim) · installDimAssoc(Doc)
 */
import { dist, polar, angleOf, normAngle, entityBounds, validBounds } from './geom.js';
import { breakCuts, blockHoles } from './dims-ors.js';
import { isWall, model as wallModel } from './plan2d/walls.js';
import { wallsAtPoint, crossingWall } from './walls-snap.js';
import { solidLink, resolve as solidResolve, movement, tieNew, featureAt, blockSolidPoints, blockPoint } from './dims-solid.js';   // MW.1528
import { t } from './i18n.js';

export const DSRC = 'CADCRAFT_DSRC';
const tokenOf = (e) => { const x = e?.xd?.[DSRC]; return Array.isArray(x) && x[0] ? String(x[0][1]) : null; };
const newToken = () => 'd' + Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-3);
const withToken = (e, tok) => ({ ...e, xd: { ...(e.xd || {}), [DSRC]: [[1000, tok]] } });
const tolOf = (p) => 1e-6 * Math.max(1, Math.abs(p.x), Math.abs(p.y));
const same = (a, b) => !!a && !!b && dist(a, b) <= tolOf(a);
export const linkCount = (d) => (d && d.assoc && typeof d.assoc === 'object' ? Object.keys(d.assoc).length : 0);

/** The named features an object offers: [{ g, x, y }]. */
export function features(e, blocks = null) {
  if (!e) return [];
  if (e.type === 'insert' && !isWall(e)) {   // MW.336: a block reference offers its insertion point, its outline corners 'bc0'..'bc3' and its hole centers 'bh0'.. as it stands
    const out = [{ g: 'p', x: e.x, y: e.y }];
    if (blocks && blocks.get && blocks.get(e.block)) {
      const b = entityBounds(e, blocks);
      if (b && [b.minX, b.minY, b.maxX, b.maxY].every(Number.isFinite)) [[b.minX, b.minY], [b.maxX, b.minY], [b.maxX, b.maxY], [b.minX, b.maxY]].forEach((q, i) => out.push({ g: 'bc' + i, x: q[0], y: q[1] }));
      blockHoles(e, blocks).forEach((h, i) => out.push({ g: 'bh' + i, x: h.c.x, y: h.c.y }));
    }
    return out;
  }
  if (isWall(e)) {
    const w = wallModel(e);
    if (w) return [{ g: 'wa', ...w.a }, { g: 'wb', ...w.b }, { g: 'wm', x: (w.a.x + w.b.x) / 2, y: (w.a.y + w.b.y) / 2 }, { g: 'p', x: e.x, y: e.y }];
  }
  switch (e.type) {
    case 'line': return [{ g: 'p1', x: e.x1, y: e.y1 }, { g: 'p2', x: e.x2, y: e.y2 }, { g: 'm', x: (e.x1 + e.x2) / 2, y: (e.y1 + e.y2) / 2 }];
    case 'circle': case 'ellipse': return [{ g: 'c', x: e.cx, y: e.cy }];
    case 'arc': {
      const c = { x: e.cx, y: e.cy }, sw = normAngle(e.a1 - e.a0);
      return [{ g: 'c', ...c }, { g: 'a0', ...polar(c, e.a0, e.r) }, { g: 'a1', ...polar(c, e.a1, e.r) }, { g: 'm', ...polar(c, e.a0 + sw / 2, e.r) }];
    }
    case 'poly': return e.pts.map((p, i) => ({ g: 'v' + i, x: p.x, y: p.y }));
    case 'point': case 'insert': case 'text': return [{ g: 'p', x: e.x, y: e.y }];
    default: return [];
  }
}
const ALONG = /^wt(\d{1,15})$/, PARTS = 1e15;
export const featurePoint = (e, g, blocks = null) => {
  const m = ALONG.exec(g);
  if (m) { const w = isWall(e) ? wallModel(e) : null, k = +m[1] / PARTS; return w ? { x: w.a.x + (w.b.x - w.a.x) * k, y: w.a.y + (w.b.y - w.a.y) * k } : null; }
  const f = features(e, blocks).find((x) => x.g === g);
  return f ? { x: f.x, y: f.y } : null;
};

/** Line or polyline `e` is about to be turned round: dimensions tied to its ends or corners take the names these get, so they stay where they are. Inside the change. */
export function turnTies(doc, e) {
  const tok = tokenOf(e);
  if (!tok) return;
  const turned = (g) => (e.type === 'line' ? { p1: 'p2', p2: 'p1' }[g] : e.type === 'poly' && /^v\d+$/.test(g) ? 'v' + (e.pts.length - 1 - g.slice(1)) : null) || g;
  for (const d of [...doc.space.values()]) {
    if (!linkCount(d) || !Object.values(d.assoc).some((L) => L?.t === tok && turned(L.g) !== L.g)) continue;
    doc.update(d.id, { ...d, assoc: Object.fromEntries(Object.entries(d.assoc).map(([k, L]) => [k, L?.t === tok ? { ...L, g: turned(L.g) } : L])) });
  }
}

/** The centre-line feature of wall model w at point p ('wa' | 'wb' | 'wm' | 'wt…'), or null when p is not on its centre line. */
function axisFeature(w, p) {
  if (same(w.a, p)) return 'wa';
  if (same(w.b, p)) return 'wb';
  const dx = w.b.x - w.a.x, dy = w.b.y - w.a.y, L2 = dx * dx + dy * dy;
  if (!(L2 > 0)) return null;
  const k = ((p.x - w.a.x) * dx + (p.y - w.a.y) * dy) / L2;
  if (!(k > 0 && k < 1) || !same({ x: w.a.x + dx * k, y: w.a.y + dy * k }, p)) return null;
  return same({ x: w.a.x + dx / 2, y: w.a.y + dy / 2 }, p) ? 'wm' : 'wt' + Math.min(PARTS - 1, Math.max(0, Math.round(k * PARTS)));
}

/** A new linear or aligned dimension → itself, its p1 / p2 tied to the wall whose centre line they are on. Inside a change. */
export function tieToWalls(doc, d) {
  if (!d || d.type !== 'dim' || (d.kind !== 'linear' && d.kind !== 'aligned') || !d.p1 || !d.p2) return d;
  const walls = [...doc.entities.values()].filter((e) => isWall(e) && doc.visible(e)).map(wallModel).filter(Boolean);
  if (!walls.length) return d;
  const dx = d.p2.x - d.p1.x, dy = d.p2.y - d.p1.y, L = Math.hypot(dx, dy) || 1;
  const e = d.kind === 'aligned' ? { x: dx / L, y: dy / L } : { x: Math.cos(d.rot || 0), y: Math.sin(d.rot || 0) };
  const assoc = {};
  for (const key of ['p1', 'p2']) {
    const on = wallsAtPoint(walls, d[key], tolOf(d[key]) * 10).filter((c) => axisFeature(c.w, d[key]));
    if (!on.length) continue;
    // at a corner or a T the point is on two centre lines: the wall this dimension measures across is the one it follows
    const w = (crossingWall(on, e) || on[0]).w;
    let host = doc.get(w.id), tok = tokenOf(host);
    if (!tok) { tok = newToken(); host = withToken(host, tok); doc.update(host.id, host); }
    assoc[key] = { t: tok, g: axisFeature(w, d[key]) };
  }
  if (!Object.keys(assoc).length) return d;
  const out = { ...d, assoc };
  if (d.id !== undefined) doc.update(d.id, out);
  return out;
}

/** MW.336: a quick dimension of block references → the dimension, its p1 / p2 tied to the reference feature they sit on. Inside a change. */
export function tieToBlocks(doc, d, refs) {
  if (!d || d.id === undefined || !d.kind || !Array.isArray(refs) || !refs.length) return d;
  const assoc = { ...(d.assoc || {}) };
  for (const key of ['p1', 'p2', 'c']) {
    if (!d[key] || assoc[key]) continue;
    for (const id of refs) {
      const h = doc.get(id);
      if (!h || h.type !== 'insert') continue;
      const f = features(h, doc.blocks).find((x) => same(x, d[key]));
      if (!f) continue;
      let tok = tokenOf(h);
      if (!tok) { tok = newToken(); doc.update(h.id, withToken(h, tok)); }
      assoc[key] = { t: tok, g: f.g };
      break;
    }
  }
  if (!Object.keys(assoc).length) return d;
  const out = { ...d, assoc };
  doc.update(d.id, out);
  return out;
}

/** MW.1528: a new dimension → itself, tied to the corners, edges or round edge of the 3D solids it was made on. Inside a change.
 *  zs = the heights picked for p1 / p2 (the 3D tab knows them); extra = ties the command already has (a round edge picked). */
export function tieToSolids(doc, d, zs = [], extra = null) {
  if (!d || d.type !== 'dim' || d.id === undefined || doc.space !== doc.model) return d;
  const found = extra || (['linear', 'aligned'].includes(d.kind) ? tieNew(doc, d, zs) : {});
  const assoc = { ...(d.assoc || {}) };
  for (const [k, v] of Object.entries(found)) if (v && !assoc[k]) assoc[k] = v;   // a wall tie made first keeps its point
  if (Object.keys(assoc).length === linkCount(d)) return d;
  const out = { ...d, assoc };
  doc.update(d.id, out);
  return out;
}

/** The point a 2D-object tie stands for now ('sk' = a point of another program's solid inside a block reference). */
const tiedPoint = (host, L, blocks) => (L.g === 'sk' ? blockPoint(host, L.p, blocks) : featurePoint(host, L.g, blocks));

/** The object feature at a point (the nearest one within a hair), dimensions and the excepted object aside. */
export function hostAt(doc, p, exceptId = null) {
  let best = null, bd = tolOf(p) * 10;
  for (const e of doc.entities.values()) {
    if (e.id === exceptId || e.type === 'dim' || e.type === 'mleader' || e.type === 'viewport' || !doc.visible(e)) continue;
    for (const f of features(e, doc.blocks)) { const d = dist(f, p); if (d <= bd) { bd = d; best = { id: e.id, g: f.g }; } }
    if (e.type === 'insert' && !isWall(e)) for (const f of blockSolidPoints(e, doc.blocks)) { const d = dist(f, p); if (d <= bd) { bd = d; best = { id: e.id, g: 'sk', p: f.p }; } }   // MW.1528: a solid's own point wins over the block's outline corner (it turns with the reference)
  }
  return best;
}

/** A radial dimension on its circle or arc: centre, the point on the curve at the angle it had, the text carried along. */
function onCurve(d, host) {
  const c = { x: host.cx, y: host.cy }, o = { ...d };
  const mv = (p) => ({ x: p.x + c.x - d.c.x, y: p.y + c.y - d.c.y });
  if (d.kind === 'arc') {
    if (host.type !== 'arc') return null;
    const k = dist(d.c, d.loc) / Math.max(dist(d.c, d.p1), 1e-12), sw = normAngle(host.a1 - host.a0);
    Object.assign(o, { c, p1: polar(c, host.a0, host.r), p2: polar(c, host.a1, host.r), loc: polar(c, host.a0 + sw / 2, host.r * k) });
  } else {
    const a = angleOf(d.c, d.p1);
    Object.assign(o, { c, p1: polar(c, a, host.r), loc: mv(d.loc) });
    if (d.kind === 'jogged' && d.p2) o.p2 = mv(d.p2);
  }
  delete o.block;
  return o;
}
const curveFits = (d, host) => same(d.c, { x: host.cx, y: host.cy }) && Math.abs(dist(d.c, d.p1) - host.r) <= tolOf(d.p1) && (d.kind !== 'arc' || (same(d.p1, polar({ x: host.cx, y: host.cy }, host.a0, host.r)) && same(d.p2, polar({ x: host.cx, y: host.cy }, host.a1, host.r))));

/** Tie a dimension's points to object features (one undo step). The points go to the features at once. */
export function reassociate(doc, dimId, picks) {
  const d = doc.get(dimId);
  if (!d || d.type !== 'dim' || !d.kind) return { error: 'dim' };
  let links = 0;
  doc.change('DIMREASSOCIATE', () => {
    let next = { ...d, assoc: { ...(d.assoc || {}) } };
    const tokFor = (id) => {
      let h = doc.get(id); if (!h) return null;
      let tok = tokenOf(h);
      if (!tok) { tok = newToken(); doc.update(h.id, withToken(h, tok)); }
      return tok;
    };
    if (picks.o && picks.o.solid) {
      const r = solidResolve(doc, picks.o.solid);
      if (r && r.r !== undefined && ['radius', 'diameter', 'jogged'].includes(d.kind)) {
        const moved = onCurve(next, { type: 'circle', cx: r.pt.x, cy: r.pt.y, r: r.r });
        if (moved) { next = { ...moved, assoc: { o: r.link } }; links++; }
      }
    } else if (picks.o) {
      const h = doc.get(picks.o.id);
      if (h && (h.type === 'circle' || h.type === 'arc') && ['radius', 'diameter', 'jogged', 'arc'].includes(d.kind)) {
        const moved = onCurve(next, h);
        if (moved) { next = { ...moved, assoc: { o: { t: tokFor(h.id) } } }; links++; }
      }
    } else {
      for (const key of ['p1', 'p2', 'c']) {
        const pk = picks[key];
        if (!pk || !d[key]) continue;
        if (pk.solid) {
          const r = solidResolve(doc, pk.solid);
          if (r) { next[key] = r.pt; next.assoc[key] = r.link; delete next.assoc.o; links++; }
          continue;
        }
        const h = doc.get(pk.id), fp = h && tiedPoint(h, pk, doc.blocks);
        if (!fp) continue;
        next[key] = fp; next.assoc[key] = { t: tokFor(h.id), g: pk.g, ...(pk.g === 'sk' ? { p: pk.p } : {}) }; delete next.assoc.o; links++;
      }
    }
    if (!Object.keys(next.assoc).length) delete next.assoc;
    if (links) { delete next.block; doc.update(d.id, next); }
  });
  return { ok: true, links };
}
export function disassociate(doc, ids) {
  let n = 0;
  doc.change('DIMDISASSOCIATE', () => {
    for (const id of ids) { const d = doc.get(id); if (!d || !linkCount(d)) continue; const o = { ...d }; delete o.assoc; doc.update(id, o); n++; }
  });
  return n;
}

const MAX_WORK = 4e6;   // dimensions × objects looked at for automatic breaks in one edit

/** Doc.editHooks: runs inside every change before it is recorded. */
export function dimAssocHook(doc, ops) {
  const byMap = new Map();   // map → Map(id → first before)
  for (const op of ops) {
    if (!op.map || op.id === undefined) continue;
    let m = byMap.get(op.map);
    if (!m) byMap.set(op.map, m = new Map());
    if (!m.has(op.id)) m.set(op.id, op.before);
  }
  followSolids(doc, ops, byMap.get(doc.model) || new Map());
  for (const [map, recs] of byMap) syncMap(doc, map, recs);
}

/** MW.1528: dimensions tied to 3D solids, after a change of a solid or of such a dimension (dims-solid.js finds the features). */
function followSolids(doc, ops, recs) {
  const changed = ops.some((op) => op.m3d);
  if (!changed && !recs.size) return;
  const list = [];
  for (const d of changed ? doc.model.values() : [...recs.keys()].map((id) => doc.model.get(id))) {
    if (d && d.type === 'dim' && d.assoc && Object.values(d.assoc).some((L) => solidLink(L.g))) list.push(d);
  }
  let lost = 0;
  for (const d0 of list) {
    let d = d0, touched = false;
    const assoc = { ...d.assoc }, isNew = recs.has(d0.id) && recs.get(d0.id) === null, before = recs.get(d0.id);
    const byHand = (k) => !!before && !same(before[k], d0[k]);   // the dimension's point was moved on its own in this step
    const drop = (k, gone) => { delete assoc[k]; touched = true; if (gone) lost++; };
    const keep = (k, link) => { if (JSON.stringify(link) !== JSON.stringify(assoc[k])) { assoc[k] = link; touched = true; } };
    if (assoc.o && solidLink(assoc.o.g)) {
      let r = solidResolve(doc, assoc.o);
      const circle = (x) => ({ type: 'circle', cx: x.pt.x, cy: x.pt.y, r: x.r });
      if (isNew && d.c && !(r && curveFits(d, circle(r)))) {   // a copy of the dimension: tied to the round edge it now sits on, if any
        const link = featureAt(doc, d.c);
        const alt = link && link.g.startsWith('sc') ? solidResolve(doc, { ...link, g: 'so' + link.g.slice(2), r: assoc.o.r }) : null;
        r = alt && curveFits(d, circle(alt)) ? alt : null;
        if (!r) drop('o');
      }
      if (assoc.o) {
        if (!r) drop('o', true);
        else if (curveFits(d, circle(r))) keep('o', r.link);
        else if (byHand('c') || byHand('p1')) drop('o');
        else { const m = onCurve(d, circle(r)); if (m) { d = m; keep('o', r.link); touched = true; } else drop('o', true); }
      }
    }
    const deltas = [], moves = [];
    for (const k of ['p1', 'p2', 'c']) {
      const L = assoc[k];
      if (!L || !solidLink(L.g) || !d[k]) continue;
      let r = solidResolve(doc, L);
      if (isNew && !(r && same(r.pt, d[k]))) {
        const link = featureAt(doc, d[k], L.w ? L.w[2] / doc.model3d.k : null);
        r = link ? solidResolve(doc, link) : null;
        if (!r) { drop(k); continue; }
      }
      if (!r) { drop(k, true); continue; }
      if (same(r.pt, d[k])) { deltas.push({ x: 0, y: 0 }); keep(k, r.link); continue; }
      if (byHand(k)) { drop(k); continue; }
      deltas.push({ x: r.pt.x - d[k].x, y: r.pt.y - d[k].y });
      const mv = movement(doc, L, r.link);
      if (mv) moves.push(mv);
      d = { ...d, [k]: r.pt }; keep(k, r.link); touched = true;
    }
    // the dimension line comes along: moved, turned or scaled with the solid, or shifted when every tied point moved alike
    const need = d.kind === 'ordinate' ? 1 : ['linear', 'aligned'].includes(d.kind) ? 2 : 3;
    if (d.loc && deltas.length >= need && deltas.some((v) => Math.hypot(v.x, v.y) > 0)) {
      let f = null;
      if (moves.length === deltas.length && moves.every((m) => m.key === moves[0].key)) f = moves[0];
      else if (deltas.every((v) => Math.hypot(v.x - deltas[0].x, v.y - deltas[0].y) <= 1e-9)) f = (q) => ({ x: q.x + deltas[0].x, y: q.y + deltas[0].y });
      if (f) d = { ...d, loc: f(d.loc), ...(d.tp ? { tp: f(d.tp) } : {}) };
    }
    if (!touched) continue;
    const out = { ...d };
    if (Object.keys(assoc).length) out.assoc = assoc; else delete out.assoc;
    delete out.block;
    doc.update(d0.id, out, doc.model);
  }
  if (lost) doc.note(t('dimx.assoc.lost', { n: lost }));
}

function syncMap(doc, map, recs) {
  const dims = [], autos = [];
  for (const e of map.values()) if (e.type === 'dim') { if (linkCount(e)) dims.push(e); if (e.brk && e.brk.auto) autos.push(e); }
  if (!dims.length && !autos.length) return;
  if (dims.length) {
    const hosts = new Map();   // token → [entity]
    for (const e of map.values()) { const tk = tokenOf(e); if (tk) { if (!hosts.has(tk)) hosts.set(tk, []); hosts.get(tk).push(e); } }
    // copies made in this change: a copied object gets a token of its own; a copied dimension is tied to the copy at its point
    const added = (id) => recs.has(id) && recs.get(id) === null;
    const fresh = new Map();   // original token → [copied hosts, with their new tokens]
    for (const [tk, list] of hosts) {
      if (list.length < 2) continue;
      const olds = list.filter((e) => !added(e.id)), news = list.filter((e) => added(e.id));
      const keep = olds.length ? olds[0] : news.shift();
      const renamed = [];
      for (const e of [...olds.slice(1), ...news]) { const n = withToken(e, newToken()); doc.update(e.id, n, map); renamed.push(n); }
      hosts.set(tk, [keep]); fresh.set(tk, renamed);
      for (const n of renamed) hosts.set(tokenOf(n), [n]);
    }
    for (const d0 of dims) {
      let d = d0, changed = false;
      const assoc = { ...d.assoc };
      const drop = (k) => { delete assoc[k]; changed = true; };
      const mine = recs.has(d.id), isNew = added(d.id);
      if (assoc.o && !solidLink(assoc.o.g)) {
        let host = (hosts.get(assoc.o.t) || [])[0];
        if (isNew && fresh.has(assoc.o.t)) { const alt = [host, ...fresh.get(assoc.o.t)].find((h) => h && (h.type === 'circle' || h.type === 'arc') && curveFits(d, h)); if (alt) { host = alt; if (tokenOf(alt) !== assoc.o.t) { assoc.o = { t: tokenOf(alt) }; changed = true; } } }
        if (!host || (host.type !== 'circle' && host.type !== 'arc')) drop('o');
        else if (!curveFits(d, host)) {
          if (recs.has(host.id) && !isNew) { const m = onCurve(d, host); if (m) { d = m; changed = true; } else drop('o'); } else drop('o');
        }
      }
      const deltas = [];
      for (const k of ['p1', 'p2', 'c']) {
        const L = assoc[k];
        if (!L || solidLink(L.g)) continue;   // 3D solids: followSolids
        let host = (hosts.get(L.t) || [])[0];
        if (isNew && fresh.has(L.t)) { const alt = [host, ...fresh.get(L.t)].find((h) => h && same(tiedPoint(h, L, doc.blocks), d[k])); if (alt) { host = alt; if (tokenOf(alt) !== L.t) { assoc[k] = { ...L, t: tokenOf(alt) }; changed = true; } } }
        // a wall cut in two: the point did not move, it is now on the new piece's centre line
        if (host && isWall(host) && fresh.has(L.t) && d[k] && !same(featurePoint(host, L.g, doc.blocks), d[k])) {
          const alt = fresh.get(L.t).map((h) => ({ h, g: isWall(h) ? axisFeature(wallModel(h), d[k]) : null })).find((x) => x.g);
          if (alt) { assoc[k] = { t: tokenOf(alt.h), g: alt.g }; changed = true; deltas.push({ x: 0, y: 0 }); continue; }
        }
        const fp = host && d[k] ? tiedPoint(host, L, doc.blocks) : null;
        if (!fp) { drop(k); continue; }
        if (same(fp, d[k])) { deltas.push({ x: 0, y: 0 }); continue; }
        if (recs.has(host.id) && !isNew && !(mine && !same(recs.get(d.id)?.[k], d[k]))) {   // the object moved (and this point was not moved by hand in the same step): follow
          deltas.push({ x: fp.x - d[k].x, y: fp.y - d[k].y });
          d = { ...d, [k]: fp }; changed = true;
        } else drop(k);
      }
      // everything it is tied by moved the same way: the dimension line (or an ordinate's leader end) comes along
      const need = d.kind === 'ordinate' ? 1 : ['linear', 'aligned'].includes(d.kind) ? 2 : 3;
      if (deltas.length >= need && deltas.every((v) => Math.hypot(v.x - deltas[0].x, v.y - deltas[0].y) <= 1e-9) && Math.hypot(deltas[0].x, deltas[0].y) > 0 && d.loc) d = { ...d, loc: { x: d.loc.x + deltas[0].x, y: d.loc.y + deltas[0].y } };
      if (!changed) continue;
      const out = { ...d };
      if (Object.keys(assoc).length) out.assoc = assoc; else delete out.assoc;
      delete out.block;
      doc.update(d0.id, out, map);
    }
  }
  if (autos.length) {
    if (autos.length * map.size > MAX_WORK) return;
    let boxes = null;
    const boxOf = (e) => { if (!boxes) boxes = new Map(); let b = boxes.get(e.id); if (b === undefined) { b = entityBounds(e, doc.blocks); boxes.set(e.id, validBounds(b) ? b : null); b = boxes.get(e.id); } return b; };
    for (const d0 of autos) {
      const d = map.get(d0.id);
      if (!d) continue;
      const db = entityBounds({ ...d, brk: undefined, block: undefined }, doc.blocks);
      if (!validBounds(db)) continue;
      const near = [];
      for (const e of map.values()) {
        if (e.id === d.id || e.type === 'viewport') continue;
        const l = doc.layers.get(e.layer);
        if (l && (!l.on || l.frozen)) continue;
        const b = boxOf(e);
        if (b && b.maxX >= db.minX && b.minX <= db.maxX && b.maxY >= db.minY && b.minY <= db.maxY) near.push(e);
      }
      const cuts = breakCuts(d, near, doc.blocks);
      if (JSON.stringify(cuts) === JSON.stringify(d.brk.au || [])) continue;
      const brk = { ...d.brk }; if (cuts.length) brk.au = cuts; else delete brk.au;
      const out = { ...d, brk }; delete out.block;
      doc.update(d.id, out, map);
    }
  }
}
export function installDimAssoc(DocClass) { DocClass.editHooks.add(dimAssocHook); return () => DocClass.editHooks.delete(dimAssocHook); }
