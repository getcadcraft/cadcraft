/* SPDX-License-Identifier: Apache-2.0 */
/**
 * fx-cad.js — what the view and the pointer ask about blend modes and clipping masks (VX.6). No DOM.
 *
 *   docUsesFx(doc)                 does any object, block or layer of the drawing use a blend mode or a clipping mask? (the graphics card
 *                                  draws neither: view.glOn() is false for such a drawing and the canvas draws it). Cached per version.
 *   maskPlan(doc, map)             lib/vectorfx planMasks of one space, cached per version | null
 *   selectionClips(doc, ents, map) → { plain, clipped: [{ key, masks: [rings per mask, outer first], ents }] }: the selected objects that are members of a mask
 *                                  (outlined only inside it) apart from the rest (a mask's own shape is plain)
 *   maskedOut(doc, map, e, p)      is the point p on an object of a mask outside its clip (so a click or a snap there misses it), or on a
 *                                  mask's hidden shape?
 */
import { BLEND_APP } from './vectorfx/blend.js';
import { CLIP_APP, planMasks, pointInLoops } from './vectorfx/clipmask.js';
import { clipLoopsOf } from './clip-geom.js';

const FX = new WeakMap();   // doc → { key, on }
export function docUsesFx(doc) {
  if (!doc || !doc.model) return false;
  const key = doc.version + ':' + (doc.modelVersion || 0) + ':' + (doc.blocks ? doc.blocks.size : 0) + ':' + (doc.layersVersion || 0);
  const hit = FX.get(doc);
  if (hit && hit.key === key) return hit.on;
  let on = false;
  for (const l of doc.layers.values()) if (l.bm) { on = true; break; }
  const scan = (it) => { for (const e of it) if (e.xd && (e.xd[BLEND_APP] || e.xd[CLIP_APP])) return true; return false; };
  if (!on) on = scan(doc.model.values());
  if (!on) for (const l of doc.layouts || []) if (scan(l.entities.values())) { on = true; break; }
  if (!on) for (const b of doc.blocks.values()) if (scan(b.entities || [])) { on = true; break; }
  FX.set(doc, { key, on });
  return on;
}

const PLANS = new WeakMap();   // map → { v, plan }
export function maskPlan(doc, map = doc.entities) {
  const v = doc.version + ':' + (doc.modelVersion || 0);
  const hit = PLANS.get(map);
  if (hit && hit.v === v && !doc.pending) return hit.plan;
  const plan = planMasks(map.values());
  if (!doc.pending) PLANS.set(map, { v, plan });
  return plan;
}

export function maskedOut(doc, map, e, p) {
  if (!e.xd || !e.xd[CLIP_APP]) return false;
  const plan = maskPlan(doc, map);
  if (!plan) return false;
  for (const M of plan.shapeOf(e)) if (!M.show && doc.clipEdit !== M.id) return true;   // a hidden shape cannot be clicked
  for (const M of plan.chain(e)) {
    if (doc.clipEdit === M.id) continue;   // edit contents: everything of the mask can be reached
    const loops = clipLoopsOf(M.shapes);
    if (loops.length && !pointInLoops(loops, p.x, p.y)) return true;
  }
  return false;
}

/** VX.6: split objects (a selection or a hover) into the ones outlined as they are and the members of masks, grouped by the masks they are in. */
export function selectionClips(doc, ents, map = doc.entities) {
  const plan = ents.some((e) => e.xd && e.xd[CLIP_APP]) ? maskPlan(doc, map) : null;
  if (!plan) return { plain: ents, clipped: [] };
  const plain = [], by = new Map();
  for (const e of ents) {
    const chain = e.xd && e.xd[CLIP_APP] ? plan.chain(e).filter((m) => doc.clipEdit !== m.id) : [];
    if (!chain.length) { plain.push(e); continue; }
    const key = chain.map((m) => m.id).join('+');
    let g = by.get(key);
    if (!g) by.set(key, (g = { key, masks: chain.map((m) => clipLoopsOf(m.shapes)).filter((l) => l.length), ents: [] }));
    g.ents.push(e);
  }
  return { plain, clipped: [...by.values()] };
}
