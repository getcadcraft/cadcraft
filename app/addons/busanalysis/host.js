/* SPDX-License-Identifier: Apache-2.0 */
/**
 * host.js — the Bus analysis add-on's adapter for CadCraft (copied from tools/buslab/src/busanalysis/hosts/cadcraft.js by tools/buslab/sync.mjs). 0.12 EC.20.
 * The one thing CadCraft adds: the plotted channels drawn into the open drawing as ordinary entities on BUS-PLOT-* layers (a frame, the
 * trace as a polyline, the name and the range as text), so the plot saves, plots and goes out as DXF / DWG. One drawing is one undo
 * step. The entities are plain: they do not follow the data — remove and draw again. Millimetres are converted to the drawing's units.
 */
import { plotEnts } from './lib/buslab/plotents.js';

const MM = { millimeters: 1, centimeters: 10, meters: 1000, kilometers: 1e6, inches: 25.4, feet: 304.8, yards: 914.4 };
const mmPerUnit = (doc) => MM[String(doc && doc.meta && doc.meta.units || '').toLowerCase()] || 1;
const PREFIX = 'BUS-PLOT';
const isMine = (e) => typeof e.layer === 'string' && e.layer.startsWith(PREFIX + '-');

export function makeHost(api) {
  const t = api.t, doc = () => api.doc;
  return {
    id: 'cadcraft',
    notes: [],
    actions: [
      { id: 'draw', label: t('busanalysis.cad.draw'), async run({ series, t0 = 0 }) {
        const d = doc(); if (!d) throw new Error(t('busanalysis.cad.nodoc'));
        if (!series || !series.length) throw new Error(t('busanalysis.cad.nothing'));
        const k = 1 / mmPerUnit(d), { ents, layers } = plotEnts(series.slice(0, 6), { prefix: PREFIX, t0 }), P = (p) => ({ x: p[0] * k, y: p[1] * k });
        let n = 0;
        d.change(t('busanalysis.cad.draw.label'), () => {
          for (const [name, l] of Object.entries(layers)) if (!d.layers.has(name)) d.addLayer({ name, ...l });
          for (const e of ents) {
            if (e.type === 'poly') d.add({ type: 'poly', layer: e.layer, pts: e.pts.map(P), closed: !!e.closed });
            else if (e.type === 'text') { const p = P(e.at); d.add({ type: 'text', layer: e.layer, x: p.x, y: p.y, h: e.h * k, rot: 0, s: e.s, ha: e.ha || 'left', va: 'middle' }); }
            n++;
          }
        });
        if (typeof api.redraw === 'function') api.redraw();
        return t('busanalysis.cad.drawn', { n });
      } },
      { id: 'remove', label: t('busanalysis.cad.remove'), async run() {
        const d = doc(); if (!d) throw new Error(t('busanalysis.cad.nodoc'));
        const mine = d.all().filter(isMine).map((e) => e.id);
        if (!mine.length) return t('busanalysis.cad.none');
        d.change(t('busanalysis.cad.remove.label'), () => { for (const id of mine) d.remove(id); });
        if (typeof api.redraw === 'function') api.redraw();
        return t('busanalysis.cad.removed', { n: mine.length });
      } },
    ],
  };
}
