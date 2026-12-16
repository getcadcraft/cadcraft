/* SPDX-License-Identifier: Apache-2.0 */
/**
 * api-blend.js — api.blend for add-ons (VX.6, add-on API 1.8; docs/ADDONS-SPEC.md §5.4): blend modes of objects and layers.
 *
 *   api.blend.modes() → ['normal', 'multiply', 'screen', 'overlay', 'darken', 'lighten', 'color-dodge', 'color-burn', 'hard-light', 'soft-light',
 *                        'difference', 'exclusion', 'hue', 'saturation', 'color', 'luminosity']
 *   api.blend.get(entityOrId) → a mode name ('normal' when the object has none of its own: it follows its layer) | 'ByBlock'
 *   api.blend.set(entityOrId, mode | null) → entity     null or 'normal' takes the object's own mode away; 'ByBlock' follows the block reference
 *   api.blend.getLayer(name) → mode name              api.blend.setLayer(name, mode | null) → true
 *
 * `entityOrId` as api.fills: an id (or an object of the drawing) changes the drawing, one undo step or joining the change you are in, and returns the
 * changed object; a plain object you are still building comes back as a changed copy. The data is lib/vectorfx/blend.js's (extended data
 * CADCRAFT_BLEND); an add-on never writes it by hand. A mode names how the object's colors combine with what is drawn under it (draw order).
 */
import { BLEND_MODES, BY_BLOCK, blendOf, withBlend, cleanMode } from '../vectorfx/blend.js';

export function makeBlendApi({ ctx }) {
  const find = (x, o) => {
    const d = ctx.doc;
    const id = x && typeof x === 'object' ? x.id : x;
    const map = o?.space === undefined ? d.space : o.space === 'model' ? d.model : d.layouts.find((l) => l.name === o.space)?.entities;
    if (id !== undefined && id !== null && map?.has(id)) return { map, e: map.get(id), inDoc: true };
    if (x && typeof x === 'object') return { map: null, e: x, inDoc: false };
    throw new Error('blend: no object with id ' + id);   // i18n-ignore (developer error)
  };
  const word = (mode, what) => {
    if (mode === null || mode === undefined || mode === 'normal') return null;
    if (mode === BY_BLOCK) return BY_BLOCK;
    const m = cleanMode(mode);
    if (!m) throw new Error('blend.' + what + ': a mode from api.blend.modes(), or null');   // i18n-ignore (developer error)
    return m;
  };
  return {
    modes() { return BLEND_MODES.slice(); },
    get(x, o) { const { e } = find(x, o); return blendOf(e) || 'normal'; },
    set(x, mode, o) {
      const m = word(mode, 'set');
      const { map, e, inDoc } = find(x, o);
      const next = withBlend(e, m);
      if (!inDoc) return next;
      let out = e;
      ctx.doc.change('BLENDMODE', () => { out = ctx.doc.update(e.id, next, map) || e; });
      return out;
    },
    getLayer(name) { const l = ctx.doc.layers.get(String(name)); return cleanMode(l && l.bm) || 'normal'; },
    setLayer(name, mode) {
      const m = word(mode, 'setLayer');
      if (m === BY_BLOCK) throw new Error('blend.setLayer: a layer has no ByBlock');   // i18n-ignore (developer error)
      if (!ctx.doc.layers.has(String(name))) throw new Error('blend.setLayer: no layer ' + String(name).slice(0, 60));   // i18n-ignore (developer error)
      ctx.doc.setLayer(String(name), { bm: m || undefined });
      return true;
    },
  };
}
