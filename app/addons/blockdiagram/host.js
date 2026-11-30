/* SPDX-License-Identifier: Apache-2.0 */
/**
 * host.js — the Block diagram add-on's adapter for CadCraft (copied from tools/blockdiagram/src/blockdiagram/hosts/cadcraft.js by
 * tools/blockdiagram/sync.mjs). 0.12 EC.14.
 *
 * The diagram can be drawn as real CAD entities on BLOCKDIAGRAM-* layers (closed polylines for the blocks, polylines for the wires, text), so
 * it saves, plots and goes out as DXF / DWG like anything drawn by hand. One drawing is one undo step. The entities are plain: they do not
 * follow the diagram if you change it — remove and draw again. One diagram unit is drawn as one millimetre, converted to the drawing's units.
 */
import { LAYERS, sheetEnts } from './lib/blockdiagram/drawing.js';

const MM = { millimeters: 1, centimeters: 10, meters: 1000, kilometers: 1e6, inches: 25.4, feet: 304.8, yards: 914.4 };
const mmPerUnit = (doc) => MM[String(doc && doc.meta && doc.meta.units || '').toLowerCase()] || 1;
const isMine = (e) => typeof e.layer === 'string' && e.layer.startsWith('BLOCKDIAGRAM-');

export function toCad(ents, k = 1) {
  const P = (p) => ({ x: p[0] * k, y: p[1] * k });
  return ents.map((e) => (e.type === 'poly' ? { type: 'poly', layer: e.layer, pts: e.pts.map(P), closed: !!e.closed } : { type: 'text', layer: e.layer, x: P(e.at).x, y: P(e.at).y, h: e.h * k, rot: 0, s: e.s, ha: 'center', va: 'middle' }));
}

export function makeHost(api) {
  const t = api.t, doc = () => api.doc;
  return {
    id: 'cadcraft',
    notes: [t('blockdiagram.cad.note')],
    actions: [
      { id: 'draw', label: t('blockdiagram.cad.draw'), async run(diagram, label) {
        const d = doc(); if (!d) throw new Error(t('blockdiagram.cad.nodoc'));
        const ents = toCad(sheetEnts(diagram, label), 1 / mmPerUnit(d)); let n = 0;
        d.change(t('blockdiagram.cad.draw.label'), () => {
          for (const [name, l] of Object.entries(LAYERS)) if (!d.layers.has(name)) d.addLayer({ name, ...l });
          for (const e of ents) { d.add(e); n++; }
        });
        if (typeof api.redraw === 'function') api.redraw();
        return t('blockdiagram.cad.drawn', { n });
      } },
      { id: 'remove', label: t('blockdiagram.cad.remove'), async run() {
        const d = doc(); if (!d) throw new Error(t('blockdiagram.cad.nodoc'));
        const mine = d.all().filter(isMine).map((e) => e.id);
        if (!mine.length) return t('blockdiagram.cad.none');
        d.change(t('blockdiagram.cad.remove.label'), () => { for (const id of mine) d.remove(id); });
        if (typeof api.redraw === 'function') api.redraw();
        return t('blockdiagram.cad.removed', { n: mine.length });
      } },
    ],
  };
}
