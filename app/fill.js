/* SPDX-License-Identifier: Apache-2.0 */
/**
 * fill.js — a closed shape that carries its own fill or hatch (0.12 PLAN2D.6, part 3 and 5). DOM-free.
 *
 * The decision: no new kind of object. A shape's fill IS an associative hatch (hatch-assoc.js, PLAN2D.1) whose link carries the
 * flag f: 1, "this shape owns me". That is all the files hold: a closed polyline, circle or ellipse, and a hatch linked to it (the
 * link is extended data, so DXF and DWG keep it). On top of the link's rules (the hatch follows the shape through move, turn, scale
 * and reshape, and a hatch moved alone brings its shape) the flag adds:
 *   selecting either one selects both (expandGroups hook, installFillSelect)
 *   erasing the shape erases its fill (hatch-assoc.js), and since selecting the fill selects the shape, ERASE takes both
 *   a shape that no longer closes (cut by TRIM) keeps its fill as a plain hatch with the link ended, as for any hatch
 *
 *   isFillable(e)                       a closed polyline (or rectangle), circle or ellipse
 *   fillOf(doc, shape, map?) → spec | null        the shape's own fill as the Fill panel shows it
 *   ownedHatch(doc, shape, map?) → hatch | null     ownerOf(doc, hatch, map?) → the shape that owns a fill hatch | null
 *   setFill(doc, shape, spec, map?)     inside doc.change: make, change or remove the fill; spec = { kind: 'none' | 'solid' | 'pattern' |
 *                                       'real', pattern, scale, angle (radians), color, real (hatch-real.js sizes), patdef }
 *   addShapeWithFill(doc, shape, spec)  one undo step: the shape and its fill together (RECTANG / PLINE / WALL's fill option)
 *   fillMates(doc, ids, map?) → ids     the ids plus each one's partner (the expandGroups hook)
 *   installFillSelect()                 adds fillMates to groups.js expandHooks
 */
import { loopsOf, hatchIsMetric, PATTERNS } from './hatch.js';
import { linkHatch, linkOf, tokenOf, isLinked } from './hatch-assoc.js';
import { realProps, realOf, withReal } from './hatch-real.js';
import { expandHooks } from './groups.js';

export const isFillable = (e) => !!e && e.type !== 'hatch' && !!loopsOf(e);

/** The hatch a shape owns (null when it has none). */
export function ownedHatch(doc, shape, map = doc.space) {
  const k = shape && tokenOf(shape);
  if (!k) return null;
  for (const e of map.values()) {
    if (e.type !== 'hatch' || !isLinked(e)) continue;
    const l = linkOf(e);
    if (l?.f && l.o.includes(k)) return e;
  }
  return null;
}

/** The shape that owns a fill hatch (null when the hatch is not an owned fill). */
export function ownerOf(doc, hatch, map = doc.space) {
  if (hatch?.type !== 'hatch' || !isLinked(hatch)) return null;
  const l = linkOf(hatch);
  if (!l?.f || l.o.length !== 1) return null;
  for (const e of map.values()) if (e.type !== 'hatch' && tokenOf(e) === l.o[0]) return e;
  return null;
}

export function fillOf(doc, shape, map = doc.space) {
  const h = ownedHatch(doc, shape, map);
  if (!h) return null;
  if (h.solid) return { kind: 'solid', color: h.color ?? null };
  const real = realOf(h);
  if (real) return { kind: 'real', real, angle: h.pangle || 0, color: h.color ?? null };
  return { kind: 'pattern', pattern: String(h.pattern || 'ANSI31').toUpperCase(), scale: h.pscale > 0 ? h.pscale : 1, angle: h.pangle || 0, color: h.color ?? null, ...(Array.isArray(h.patdef) ? { patdef: h.patdef } : {}) };
}

const PATTERN_KEYS = ['pattern', 'pscale', 'pangle', 'patdef', 'patlines', 'piso', 'solid'];

function fieldsFor(spec, doc, base = {}) {
  if (spec.kind === 'solid') return { solid: true };
  if (spec.kind === 'real') {
    const p = realProps(spec.real);
    if (!p) return null;
    return { ...p, pangle: Number.isFinite(spec.angle) ? spec.angle : 0 };
  }
  const name = String(spec.pattern || 'ANSI31').toUpperCase();
  if (!PATTERNS[name] && !(Array.isArray(spec.patdef) && spec.patdef.length)) return null;
  return {
    solid: false, pattern: name, pscale: spec.scale > 0 ? spec.scale : 1, pangle: Number.isFinite(spec.angle) ? spec.angle : 0,
    piso: hatchIsMetric(base, doc), ...(Array.isArray(spec.patdef) && spec.patdef.length ? { patdef: spec.patdef } : {}),
  };
}

/** Inside a doc.change. Returns the hatch made or changed, or null (none / refused). */
export function setFill(doc, shape, spec, map = doc.space) {
  const cur = ownedHatch(doc, shape, map);
  if (!spec || spec.kind === 'none') { if (cur) doc.remove(cur.id, map); return null; }
  const loops = loopsOf(shape);
  if (!loops) return null;
  const f = fieldsFor(spec, doc, cur || {});
  if (!f) return null;
  const color = spec.color === undefined ? (cur ? cur.color ?? null : null) : spec.color;
  if (cur) {
    const base = { ...cur };
    for (const k of PATTERN_KEYS) delete base[k];
    if (base.xd) { const xd = { ...base.xd }; delete xd.CADCRAFT_PATREAL; if (Object.keys(xd).length) base.xd = xd; else delete base.xd; }
    const next = { ...base, ...f, color, loops };
    if (f.xd) next.xd = { ...(base.xd || {}), ...f.xd };
    return doc.update(cur.id, next, map);
  }
  const h = doc.add({ type: 'hatch', layer: shape.layer, color, ...f, loops }, map);
  (doc.pending.freshLinks ??= new Set()).add(shape.id);   // a shape drawn in this same change keeps its token
  return linkHatch(doc, h, [{ ids: [shape.id] }], map, true);
}

/** One undo step: the shape and its fill (spec null or kind none = the shape alone). Returns the shape as added. */
export function addShapeWithFill(doc, shape, spec, label = 'ADD') {
  let out = null;
  doc.change(label, () => {
    out = doc.add(shape);
    if (spec && spec.kind !== 'none' && isFillable(out)) setFill(doc, out, spec);
  });
  return out;
}

/** The ids plus each one's partner: a shape brings the fill it owns, an owned fill brings its shape. */
export function fillMates(doc, ids, map = doc.entities) {
  const list = [...ids];
  let tokened = null;
  const need = () => {
    if (tokened) return tokened;
    tokened = { byToken: new Map(), owned: new Map() };
    for (const e of map.values()) {
      const k = tokenOf(e);
      if (k) tokened.byToken.set(k, e);
      if (e.type === 'hatch') { const l = isLinked(e) ? linkOf(e) : null; if (l?.f) for (const t of l.o) tokened.owned.set(t, e); }
    }
    return tokened;
  };
  const out = new Set(list);
  for (const id of list) {
    const e = map.get(id);
    if (!e) continue;
    if (e.type === 'hatch') {
      if (!e.xd?.CADCRAFT_HATCH) continue;
      const l = linkOf(e);
      if (!l?.f) continue;
      for (const t of l.o) { const s = need().byToken.get(t); if (s && doc.editable(s)) out.add(s.id); }
    } else if (e.xd?.CADCRAFT_HSRC) {
      const h = need().owned.get(tokenOf(e));
      if (h && doc.editable(h)) out.add(h.id);
    }
  }
  return [...out];
}

let selectInstalled = false;
export function installFillSelect() {
  if (selectInstalled) return;
  selectInstalled = true;
  expandHooks.add((doc, ids, map) => fillMates(doc, ids, map));
}
installFillSelect();

export { withReal };
