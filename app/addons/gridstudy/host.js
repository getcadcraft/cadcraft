/* SPDX-License-Identifier: Apache-2.0 */
/**
 * host.js — the Grid study add-on's adapter for CadCraft (copied from tools/gridstudy/src/gridstudy/hosts/cadcraft.js by tools/gridstudy/sync.mjs). 0.12 EC.11.
 *
 * The single-line drawing and the time-current chart are drawn as real CAD entities on GRID- layers (polylines, lines, circles, text), so they
 * save, plot and go out as DXF / DWG like anything drawn by hand. One drawing is one undo step. The entities are plain: they do not follow
 * the network when you change it — remove and draw again. Paper millimetres are converted to the drawing's own units.
 */
import { LAYERS } from './lib/sld.js';

const MM = { millimeters: 1, centimeters: 10, meters: 1000, kilometers: 1e6, inches: 25.4, feet: 304.8, yards: 914.4 };
const mmPerUnit = (doc) => MM[String(doc && doc.meta && doc.meta.units || '').toLowerCase()] || 1;
const isMine = (e) => typeof e.layer === 'string' && e.layer.startsWith('GRID-');

/** The neutral entities of lib/grid as CadCraft entities, scaled by k and moved to `at`. */
export function toCad(ents, { k = 1, at = [0, 0] } = {}) {
  const P = (p) => ({ x: at[0] + p[0] * k, y: at[1] + p[1] * k });
  return ents.map((e) => {
    if (e.type === 'line') { const a = P(e.a), b = P(e.b); return { type: 'line', layer: e.layer, x1: a.x, y1: a.y, x2: b.x, y2: b.y }; }
    if (e.type === 'poly') return { type: 'poly', layer: e.layer, pts: e.pts.map(P), closed: !!e.closed };
    if (e.type === 'circle') { const c = P(e.c); return { type: 'circle', layer: e.layer, cx: c.x, cy: c.y, r: e.r * k }; }
    const p = P(e.at); return { type: 'text', layer: e.layer, x: p.x, y: p.y, h: e.h * k, rot: 0, s: e.s, ha: e.ha || 'center', va: 'middle' };
  });
}

export function makeHost(api) {
  const t = api.t, doc = () => api.doc;
  const put = (ents, label, at) => {
    const d = doc(); if (!d) throw new Error(t('gridstudy.cad.nodoc'));
    const list = toCad(ents, { k: 1 / mmPerUnit(d), at }); let n = 0;
    d.change(label, () => { for (const [name, l] of Object.entries(LAYERS)) if (!d.layers.has(name)) d.addLayer({ name, color: l.color }); for (const e of list) { d.add(e); n++; } });
    if (typeof api.redraw === 'function') api.redraw();
    return n;
  };
  return {
    id: 'cadcraft',
    notes: [t('gridstudy.cad.note')],
    actions: [
      { id: 'draw', label: t('gridstudy.cad.draw'), icon: 'pencil', run(ctx) { if (!ctx.net.buses.length) throw new Error(t('gridstudy.net.empty')); return t('gridstudy.cad.drawn', { n: put(ctx.ents, t('gridstudy.cad.draw.label'), [0, 0]) }); } },
      { id: 'draw-tcc', where: 'prot', label: t('gridstudy.cad.tcc'), icon: 'pencil', run(ctx) { if (!ctx.tccEnts) throw new Error(t('gridstudy.cad.notcc')); return t('gridstudy.cad.drawn', { n: put(ctx.tccEnts, t('gridstudy.cad.tcc.label'), [0, 40 * 1 / mmPerUnit(doc())]) }); } },
      { id: 'remove', label: t('gridstudy.cad.remove'), icon: 'eraser', run() {
        const d = doc(); if (!d) throw new Error(t('gridstudy.cad.nodoc'));
        const mine = d.all().filter(isMine).map((e) => e.id);
        if (!mine.length) return t('gridstudy.cad.none');
        d.change(t('gridstudy.cad.remove.label'), () => { for (const id of mine) d.remove(id); });
        if (typeof api.redraw === 'function') api.redraw();
        return t('gridstudy.cad.removed', { n: mine.length });
      } },
    ],
  };
}
