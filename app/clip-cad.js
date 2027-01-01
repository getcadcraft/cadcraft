/* SPDX-License-Identifier: Apache-2.0 */
/**
 * clip-cad.js — clipping masks in a CadCraft drawing (VX.6). No DOM. The record and the rules are lib/vectorfx/clipmask.js; the shape's outline is
 * clip-geom.js; walk.js draws the masked set clipped, plot.js writes it as a clip path. This file makes, releases and asks about masks, and
 * keeps the set together: a click or a window on any member or shape selects the whole set (an expandGroups hook), a copy is a new mask.
 *
 * What counts as a shape: any closed object (circle, closed polyline with arcs, closed ellipse, closed spline, a hatch: its loops, a loop
 * inside an odd number of the others is a hole). An object that is in a GROUP (groups.js; an add-on's vector object is a hatch and its splines tied by a
 * group) stands for the group's outline: the group's hatches when it has any, else its closed objects: the clip is their union. `shapeSet` says which.
 *
 *   shapeSet(doc, id, map?) → [ids]            the objects that stand for `id` as a mask's shape ([] = not a shape)
 *   makeMask(doc, shapeId, memberIds, { showShape, map }) → { id } | { error }   inside doc.change (joins the open one)
 *   releaseMask(doc, ref, map?) → [ids]        ref = a mask id, or an object id (its own mask)
 *   maskOf(doc, ref, map?) → { mask, shape, shapes, members, showShape, parent, depth } | null
 *   listMasks(doc, map?) → [maskOf …]          setMembers(doc, maskId, ids, map?) → { added, removed } | { error }
 *   setShowShape(doc, maskId, on, map?)        setEdit(doc, maskId | null) · editing(doc)
 *   outermostMasks(doc, ids, map?) → [mask ids]   the masks a selection holds that are not inside another one of them (RELEASE takes these)
 *   maskMates(doc, ids, map?) → ids            the whole set of every mask an object is in (the expandGroups hook)
 */
import { Doc } from './doc.js';
import { expandHooks, groupsOf, listGroups, pickStyle } from './groups.js';
import { shapeLoops } from './clip-geom.js';
import { CLIP_APP, clipsOf, withClips, setClip, dropClip, newMaskId } from './vectorfx/clipmask.js';
import { maskPlan } from './fx-cad.js';

const space = (doc, map) => map || doc.entities;

export function shapeSet(doc, id, map = doc.entities) {
  const e = map.get(id);
  if (!e || e.type === 'viewport') return [];
  const mates = [];
  for (const g of groupsOf(e)) {
    if (g.name.startsWith('*R')) continue;
    const G = listGroups(doc, map).get(g.name);
    if (G && G.ids.length > 1) for (const m of G.ids) if (!mates.includes(m)) mates.push(m);
  }
  const shapeable = (m) => !!shapeLoops(map.get(m));
  if (mates.length) {
    const hatches = mates.filter((m) => map.get(m)?.type === 'hatch' && shapeable(m));
    if (hatches.length) return hatches;
    const closed = mates.filter(shapeable);
    if (closed.length) return closed;
  }
  return shapeable(id) ? [id] : [];
}

function setOf(plan, maskId) { const M = plan?.masks.get(maskId); return M ? [...M.shapes, ...M.members].map((x) => x.id) : []; }

/** Every object of every mask the given objects are in (and the masks those are in, and so on). */
export function maskMates(doc, ids, map = doc.entities) {
  const out = new Set(ids);
  let todo = [...ids];
  const plan = ids.some((id) => map.get(id)?.xd?.[CLIP_APP]) ? maskPlan(doc, map) : null;
  if (!plan) return [...out];
  const seen = new Set();
  while (todo.length) {
    const next = [];
    for (const id of todo) {
      const e = map.get(id);
      if (!e || !e.xd || !e.xd[CLIP_APP]) continue;
      for (const c of clipsOf(e)) {
        if (seen.has(c.id) || !plan.masks.has(c.id)) continue;
        seen.add(c.id);
        for (const m of setOf(plan, c.id)) { const o = map.get(m); if (o && doc.editable(o) && !out.has(m)) { out.add(m); next.push(m); } }
      }
    }
    todo = next;
  }
  // the groups of what came with it (an add-on object is a hatch and splines tied by a group: its shape comes with its whole outline)
  if (pickStyle() & 1) {
    for (const id of [...out]) {
      const e = map.get(id);
      if (!e || !e.xd || !e.xd.CADCRAFT_GROUP || ids.includes(id)) continue;
      const groups = listGroups(doc, map);
      for (const g of groupsOf(e)) { const G = groups.get(g.name); if (G && G.selectable) for (const m of G.ids) { const o = map.get(m); if (o && doc.editable(o)) out.add(m); } }
    }
  }
  return [...out];
}
expandHooks.add((doc, ids, map) => maskMates(doc, ids, map));

export function makeMask(doc, shapeId, memberIds, { showShape = false, map = doc.entities } = {}) {
  const shapes = shapeSet(doc, shapeId, map);
  if (!shapes.length) return { error: 'shape' };
  let members = [...new Set(memberIds)].filter((id) => !shapes.includes(id) && map.get(id) && map.get(id).type !== 'viewport');
  if (!members.length) return { error: 'members' };
  members = maskMates(doc, members, map);   // a member that is already in a mask brings its whole set (a mask inside a mask)
  if (members.some((id) => shapes.includes(id))) return { error: 'cycle' };   // the new shape is inside a set that would become its member
  const taken = new Set(); for (const e of map.values()) for (const c of clipsOf(e)) taken.add(c.id);
  const id = newMaskId(taken);
  doc.change('CLIPMASK', () => {
    for (const s of shapes) doc.update(s, setClip(map.get(s), id, 'S', showShape), map);
    for (const m of members) doc.update(m, setClip(map.get(m), id, 'M'), map);
  });
  return { id, shapes, members };
}

/** The mask an object belongs to directly: the innermost it is a member of, else the one it is a shape of. */
function directMask(plan, e) { const lv = plan.level(e); if (lv) return lv; const s = plan.shapeOf(e); return s.length ? s[0] : null; }
const asMask = (doc, map, ref) => {
  const plan = maskPlan(doc, map);
  if (!plan) return null;
  if (typeof ref === 'string' && plan.masks.has(ref)) return plan.masks.get(ref);
  const e = map.get(ref);
  return e ? directMask(plan, e) : null;
};

export function releaseMask(doc, ref, map = doc.entities) {
  const M = asMask(doc, map, ref);
  if (!M) return [];
  const ids = [...M.shapes, ...M.members].map((x) => x.id);
  doc.change('CLIPMASK', () => { for (const id of ids) { const e = map.get(id); if (e) doc.update(id, dropClip(e, M.id), map); } });
  if (doc.clipEdit === M.id) setEdit(doc, null);
  return ids;
}

export function maskOf(doc, ref, map = doc.entities) {
  const M = asMask(doc, map, ref);
  if (!M) return null;
  return { mask: M.id, shape: M.shapes[0].id, shapes: M.shapes.map((x) => x.id), members: M.members.map((x) => x.id), showShape: M.show, parent: M.parent, depth: M.depth };
}
export function listMasks(doc, map = doc.entities) {
  const plan = maskPlan(doc, map);
  return plan ? [...plan.masks.keys()].map((id) => maskOf(doc, id, map)) : [];
}

export function setMembers(doc, maskId, ids, map = doc.entities) {
  const M = asMask(doc, map, maskId);
  if (!M) return { error: 'mask' };
  const want = new Set(ids.filter((id) => map.get(id) && map.get(id).type !== 'viewport'));
  for (const s of M.shapes) if (want.has(s.id)) return { error: 'shape' };
  const have = new Set(M.members.map((x) => x.id));
  const add = [...want].filter((id) => !have.has(id)), drop = [...have].filter((id) => !want.has(id));
  doc.change('CLIPMASK', () => {
    for (const id of add) doc.update(id, setClip(map.get(id), M.id, 'M'), map);
    for (const id of drop) { const e = map.get(id); if (e) doc.update(id, dropClip(e, M.id), map); }
  });
  return { added: add, removed: drop };
}

export function setShowShape(doc, maskId, on, map = doc.entities) {
  const M = asMask(doc, map, maskId);
  if (!M) return false;
  doc.change('CLIPMASK', () => { for (const s of M.shapes) doc.update(s.id, setClip(map.get(s.id), M.id, 'S', !!on), map); });
  return true;
}

export function setEdit(doc, maskId) {
  const v = maskId || null;
  if ((doc.clipEdit || null) === v) return false;
  doc.clipEdit = v;
  doc.emit('clipedit');
  return true;
}
export const editing = (doc) => doc.clipEdit || null;

export function outermostMasks(doc, ids, map = doc.entities) {
  const plan = maskPlan(doc, map);
  if (!plan) return [];
  const found = new Map();
  for (const id of ids) { const e = map.get(id); if (!e) continue; for (const M of [...plan.chain(e), ...plan.shapeOf(e)]) found.set(M.id, M); }
  const set = new Set(found.keys());
  return [...found.values()].filter((M) => !M.parent || !set.has(M.parent)).map((M) => M.id);
}

/**
 * Copies: a change that adds as many objects of a mask as the mask had (a COPY, a paste, an array) gives each full set a mask id of its own, so the copy
 * is a new independent mask. A lone object added with the id (a copy of one member through the add-on API) stays in the mask.
 */
export function clipCopyHook(doc, ops) {
  const added = new Map();   // map → mask id → [entity]
  for (const op of ops) {
    if (!op.map || op.before || !op.after || !op.after.xd || !op.after.xd[CLIP_APP] || doc.pending?.restored?.has(op.id)) continue;
    if (op.map.get(op.id) !== op.after) continue;
    let by = added.get(op.map);
    if (!by) added.set(op.map, (by = new Map()));
    for (const c of clipsOf(op.after)) { if (!by.has(c.id)) by.set(c.id, []); by.get(c.id).push(op.after); }
  }
  for (const [map, by] of added) {
    if (!(map === doc.model || doc.layouts.some((l) => l.entities === map))) continue;
    const have = new Map();
    for (const e of map.values()) if (e.xd && e.xd[CLIP_APP]) for (const c of clipsOf(e)) have.set(c.id, (have.get(c.id) || 0) + 1);
    const taken = new Set(have.keys());
    for (const [id, ents] of by) {
      const before = (have.get(id) || 0) - ents.length;   // objects the mask had before this change
      if (before < 1 || ents.length % before !== 0) continue;
      for (let k = 0; k < ents.length; k += before) {
        const fresh = newMaskId(taken); taken.add(fresh);
        for (const e of ents.slice(k, k + before)) {
          const cur = map.get(e.id);
          if (cur) doc.update(e.id, withClips(cur, clipsOf(cur).map((c) => (c.id === id ? { ...c, id: fresh } : c))), map);
        }
      }
    }
  }
}
Doc.editHooks.add(clipCopyHook);
