/* SPDX-License-Identifier: Apache-2.0 */
/**
 * api-draworder.js — api.draworder for add-ons (VX.4, add-on API 1.8; docs/ADDONS-SPEC.md §5.4). Built on draworder.js (the rules CadCraft's
 * own DRAWORDER command uses); each call is one undo step, or joins the change it is called in.
 *
 *   front(ids) · back(ids)            to the very front / back of the space
 *   forward(ids) · backward(ids)      one step past the next object that OVERLAPS (bounding boxes), as an illustration program does
 *   above(ids, refId) · below(ids, refId)
 *   list(space?) → ids, back to front
 *
 * Every call takes an options object last: { space?: 'model' | a sheet's name (default: the open space), groups?: boolean (members of a
 * CadCraft group move together and are passed over together), label?: string }. → true when the order changed.
 */
import { orderPlan, applyOrder } from '../draworder.js';
import { entityBounds } from '../geom.js';
import { listGroups } from '../groups.js';

const overlaps = (a, b) => a && b && a.minX <= b.maxX && b.minX <= a.maxX && a.minY <= b.maxY && b.minY <= a.maxY;
const usable = (b) => b && Number.isFinite(b.minX) && Number.isFinite(b.maxX);

function mapOf(doc, space) {
  if (space === undefined || space === null) return doc.space;
  if (space === 'model') return doc.model;
  const l = doc.layouts.find((x) => x.name === space);
  if (!l) throw new Error('draworder: no sheet named "' + space + '"');   // i18n-ignore (developer error)
  return l.entities;
}

/** The new order of the space for a one-step move (pure). → [id…] | null when nothing moves. */
export function stepPlan(doc, ids, dir, { map = doc.space, groups = false } = {}) {
  const all = [...map.keys()], pick = new Set(ids.filter((id) => map.has(id)));
  if (!pick.size) return null;
  // units: a group's members travel as one (at the place of its back-most member), everything else alone
  const unitOf = new Map();
  if (groups) for (const g of listGroups(doc, map).values()) { const u = g.ids.filter((id) => map.has(id)); for (const id of u) if (!unitOf.has(id)) unitOf.set(id, u); }
  const idx = new Map(all.map((id, i) => [id, i])), units = [], seen = new Set();
  for (const id of all) {
    if (seen.has(id)) continue;
    const members = (unitOf.get(id) || [id]).filter((m) => !seen.has(m)).sort((a, b) => idx.get(a) - idx.get(b));
    members.forEach((m) => seen.add(m));
    units.push({ ids: members, sel: members.some((x) => pick.has(x)) });
  }
  const box = (u) => { let b = null; for (const id of u.ids) { const e = map.get(id), q = e && entityBounds(e, doc.blocks); if (!usable(q)) continue; b = b ? { minX: Math.min(b.minX, q.minX), minY: Math.min(b.minY, q.minY), maxX: Math.max(b.maxX, q.maxX), maxY: Math.max(b.maxY, q.maxY) } : { ...q }; } return b; };
  const boxes = new Map(units.map((u) => [u, box(u)]));
  const order = units.slice();
  const sel = order.filter((u) => u.sel);
  for (const u of dir > 0 ? sel.slice().reverse() : sel) {   // the front-most first when going forward, so the chosen objects never pass each other
    const i = order.indexOf(u);
    for (let j = i + dir; j >= 0 && j < order.length; j += dir) {
      const o = order[j];
      if (o.sel || !overlaps(boxes.get(u), boxes.get(o))) continue;
      order.splice(i, 1);
      order.splice(j, 0, u);   // lands just past it
      break;
    }
  }
  const out = order.flatMap((u) => u.ids);
  return out.every((id, k) => id === all[k]) ? null : out;
}

export function makeDraworderApi({ ctx }) {
  const doc = () => ctx.doc;
  const idsOf = (v, what) => {
    const list = Array.isArray(v) ? v : v === undefined || v === null ? [] : [v];
    const ids = list.map((x) => (x && typeof x === 'object' ? x.id : x));
    if (!ids.length || ids.some((x) => x === undefined || x === null)) throw new Error('draworder.' + what + ': a list of object ids');   // i18n-ignore (developer error)
    return ids;
  };
  const run = (what, ids, o, plan) => {
    const d = doc(), map = mapOf(d, o?.space);
    const order = plan(map, ids);
    if (!order) return false;
    let moved = false;
    d.change(o?.label || 'DRAWORDER', () => { moved = d.reorder(order, map); });
    return moved;
  };
  const extend = (map, ids, o) => {
    if (!o?.groups) return ids;
    const d = doc(), out = new Set(ids);
    for (const g of listGroups(d, map).values()) if (g.ids.some((id) => out.has(id))) g.ids.forEach((id) => out.add(id));
    return [...out];
  };
  const mode = (what, m) => (ids, o) => { const list = idsOf(ids, what); return run(what, list, o, (map, l) => orderPlan({ entities: map }, extend(map, l, o), m)); };
  const step = (what, dir) => (ids, o) => { const list = idsOf(ids, what); return run(what, list, o, (map, l) => stepPlan(doc(), l, dir, { map, groups: !!o?.groups })); };
  const rel = (what, m) => (ids, refId, o) => {
    const list = idsOf(ids, what), ref = idsOf(refId, what);
    return run(what, list, o, (map, l) => orderPlan({ entities: map }, extend(map, l, o), m, ref));
  };
  return {
    front: mode('front', 'front'),
    back: mode('back', 'back'),
    forward: step('forward', 1),
    backward: step('backward', -1),
    above: rel('above', 'above'),
    below: rel('below', 'under'),
    list(space) { return [...mapOf(doc(), space).keys()]; },
  };
}
