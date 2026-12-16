/* SPDX-License-Identifier: Apache-2.0 */
/**
 * api-fills.js — api.fills for add-ons (VX.4, add-on API 1.8; docs/ADDONS-SPEC.md §5.4): gradients with several color stops, and a finer opacity.
 *
 *   api.fills.gradient.get(entity) → spec | null           the gradient a filled object (a hatch) carries, as a spec
 *   api.fills.gradient.set(entity, spec | null) → entity   gives the object that gradient (null: back to a plain solid fill)
 *   api.fills.opacity.get(entity) → 0..1 | null            null = by layer / by block
 *   api.fills.opacity.set(entity, 0..1) → entity
 *
 * `entity` is an object of the drawing (or its id: then it is changed in the drawing, one undo step or joining the change you are in, and the
 * changed object is returned) or a plain object you are still building (a copy with the change is returned, nothing is written). The spec is
 * hatch-gradient.js specToGradient's; storage and file rules are in that file's header. An add-on never writes CADCRAFT_GRAD by hand.
 */
import { gradOf, withGradient, specToGradient, gradientToSpec } from '../hatch-gradient.js';

export function makeFillsApi({ ctx }) {
  const find = (x, o) => {
    const d = ctx.doc;
    const id = x && typeof x === 'object' ? x.id : x;
    const map = o?.space === undefined ? d.space : o.space === 'model' ? d.model : d.layouts.find((l) => l.name === o.space)?.entities;
    if (id !== undefined && id !== null && map?.has(id)) return { map, e: map.get(id), inDoc: true };
    if (x && typeof x === 'object') return { map: null, e: x, inDoc: false };
    throw new Error('fills: no object with id ' + id);   // i18n-ignore (developer error)
  };
  /** Apply fn(e) → new entity: written to the drawing when e lives there. */
  const change = (x, o, label, fn) => {
    const { map, e, inDoc } = find(x, o);
    const next = fn(e);
    if (!inDoc) return next;
    let out = e;
    ctx.doc.change(label, () => { out = ctx.doc.update(e.id, next, map) || e; });
    return out;
  };
  const isHatch = (e, what) => { if (e?.type !== 'hatch') throw new Error('fills.' + what + ': a filled object (a hatch)'); };   // i18n-ignore (developer error)
  const gradient = {
    get(x, o) { const { e } = find(x, o); return e?.type === 'hatch' ? gradientToSpec(gradOf(e), e.loops) : null; },
    set(x, spec, o) {
      return change(x, o, 'GRADIENT', (e) => {
        isHatch(e, 'gradient.set');
        if (spec === null || spec === undefined) return withGradient(e, null);
        return withGradient(e, specToGradient(spec, e.loops));
      });
    },
  };
  const opacity = {
    get(x, o) { const { e } = find(x, o); return Number.isFinite(e?.tr) ? Math.round((1 - e.tr / 100) * 1e4) / 1e4 : null; },
    set(x, value, o) {
      if (!Number.isFinite(value) || value < 0 || value > 1) throw new Error('fills.opacity.set: a number from 0 to 1');   // i18n-ignore (developer error)
      return change(x, o, 'OPACITY', (e) => ({ ...e, tr: Math.round((1 - value) * 1e4) / 100 }));
    },
  };
  return { gradient, opacity };
}
