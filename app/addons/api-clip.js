/* SPDX-License-Identifier: Apache-2.0 */
/**
 * api-clip.js — api.clip for add-ons (VX.6, add-on API 1.8; docs/ADDONS-SPEC.md §5.4): clipping masks.
 *
 *   api.clip.make(shapeId, memberIds, { showShape?, space? }) → maskId     closed shape clips the members; throws a plain message when it cannot
 *   api.clip.release(maskId | objectId) → [ids released]                    the mask (or the one the object is directly in); objects stay, the shape shows again
 *   api.clip.of(id) → { mask, shape, shapes, members, showShape, parent, depth } | null     id = a mask id or an object of it
 *   api.clip.list(space?) → [of …]                                          space: 'model' | a sheet's name | none = the open space
 *   api.clip.setMembers(maskId, ids) → { added, removed }                   the new full member list
 *   api.clip.edit(maskId | null)                                            edit-contents: everything of the mask shows faintly unclipped; null leaves it
 *
 * Each change is one undo step, or joins the change you are in. A shape is any closed object (circle, closed polyline with arcs, ellipse,
 * spline, a hatch with its holes); an object that is in a group stands for its group's outline (the group's hatches, else its closed objects: see
 * clip-cad.js shapeSet). Members keep their own draw order; the masked set sits where the shape is. A mask inside a mask: make a mask whose members
 * include an existing mask's objects (the whole set comes along). DXF and DWG keep the record; other programs show the members unclipped.
 */
import { makeMask, releaseMask, maskOf, listMasks, setMembers, setEdit, shapeSet } from '../clip-cad.js';

const WHY = { shape: 'the shape is not a closed object', members: 'there is nothing to clip', cycle: 'the shape is inside the objects it would clip', mask: 'no such mask', };
export function makeClipApi({ ctx }) {
  const mapOf = (space) => { const d = ctx.doc; return space === undefined ? d.space : space === 'model' ? d.model : d.layouts.find((l) => l.name === space)?.entities || (() => { throw new Error('clip: no sheet ' + String(space).slice(0, 60)); })(); };   // i18n-ignore (developer error)
  const ids = (x, what) => { if (!Array.isArray(x)) throw new Error('clip.' + what + ': an array of object ids'); return x; };   // i18n-ignore (developer error)
  return {
    make(shapeId, memberIds, o = {}) {
      const map = mapOf(o.space);
      if (!map.has(shapeId)) throw new Error('clip.make: no object with id ' + shapeId);   // i18n-ignore (developer error)
      const r = makeMask(ctx.doc, shapeId, ids(memberIds, 'make'), { showShape: !!o.showShape, map });
      if (r.error) throw new Error('clip.make: ' + WHY[r.error]);   // i18n-ignore (developer error)
      return r.id;
    },
    release(ref, o = {}) { return releaseMask(ctx.doc, ref, mapOf(o.space)); },
    of(ref, o = {}) { return maskOf(ctx.doc, ref, mapOf(o.space)); },
    list(space) { return listMasks(ctx.doc, mapOf(space)); },
    setMembers(maskId, list, o = {}) {
      const r = setMembers(ctx.doc, maskId, ids(list, 'setMembers'), mapOf(o.space));
      if (r.error) throw new Error('clip.setMembers: ' + (r.error === 'shape' ? 'the shape cannot be a member' : WHY[r.error]));   // i18n-ignore (developer error)
      return r;
    },
    edit(maskId) { setEdit(ctx.doc, maskId || null); },
    shapeSet(id, o = {}) { return shapeSet(ctx.doc, id, mapOf(o.space)); },
  };
}
