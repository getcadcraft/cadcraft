/* SPDX-License-Identifier: Apache-2.0 */
/**
 * host.js — the Low-voltage calculation's adapter for CadCraft (copied from tools/lowvolt/src/lowvolt/hosts/cadcraft.js by tools/lowvolt/sync.mjs). 0.12 EC.12, EC.5.
 *
 * Draws the single-line diagram as real entities on LV- layers (lines, closed polylines, text), one undo step, plain entities that do not follow
 * the calculation (remove and draw again). Reads boards and circuits from the Electrical add-on when it is on (its window.ccElectricalExchange, the
 * exchange format of lib/elecx) and shows them as differences; sends breaker ratings and cable sizes back through window.ccElectricalExchangeApply.
 */
import { diagram, LAYERS } from './lib/diagram.js';

const MM = { millimeters: 1, centimeters: 10, meters: 1000, kilometers: 1e6, inches: 25.4, feet: 304.8, yards: 914.4 };
const mmPerUnit = (doc) => MM[String(doc && doc.meta && doc.meta.units || '').toLowerCase()] || 1;
const isMine = (e) => typeof e.layer === 'string' && e.layer.startsWith('LV-');
/** What the Electrical add-on's drawings carry (its lib/exchange.js): the rest of a circuit stays as this calculation has it. */
export const ELECTRICAL_FIELDS = { panels: ['name', 'tag'], circuits: ['panel', 'number', 'name', 'poles', 'phase', 'device.ratingA', 'loads'], cables: ['sizeMm2', 'lengthM'], loads: ['name', 'watts'] };

/** The neutral entities of lib/diagram.js as CadCraft entities: paper millimetres times `scale`, in drawing units, moved to `at`. */
export function toCad(ents, { k = 1, at = [0, 0] } = {}) {
  const P = (p) => ({ x: at[0] + p[0] * k, y: at[1] + p[1] * k });
  return ents.map((e) => {
    if (e.type === 'line') { const a = P(e.a), b = P(e.b); return { type: 'line', layer: e.layer, x1: a.x, y1: a.y, x2: b.x, y2: b.y }; }
    if (e.type === 'poly') return { type: 'poly', layer: e.layer, pts: e.pts.map(P), closed: !!e.closed };
    const p = P(e.at); return { type: 'text', layer: e.layer, x: p.x, y: p.y, h: e.h * k, rot: 0, s: e.s, ha: e.ha || 'left', va: 'bottom' };
  });
}

export function makeHost(api) {
  const t = api.t;
  const doc = () => api.doc;
  return {
    id: 'cadcraft',
    notes: [t('lowvolt.cad.note')],
    actions: [
      { id: 'fromElectrical', icon: 'diagram-3', label: t('lowvolt.cad.fromElectrical'), async run(panel) {
        if (typeof window.ccElectricalExchange !== 'function') throw new Error(t('lowvolt.cad.noElectrical'));
        const x = await window.ccElectricalExchange();
        if (!x || !Array.isArray(x.panels) || !x.panels.length) throw new Error(t('lowvolt.cad.noBoards'));
        const diffs = panel.offer(x, ELECTRICAL_FIELDS, t('lowvolt.cad.electrical'));
        return t('lowvolt.x.diffs', { n: diffs.length, from: t('lowvolt.cad.electrical') });
      } },
      { id: 'toElectrical', icon: 'box-arrow-right', label: t('lowvolt.cad.toElectrical'), async run(panel) {
        if (typeof window.ccElectricalExchangeApply !== 'function') throw new Error(t('lowvolt.cad.noElectrical'));
        const said = await window.ccElectricalExchangeApply(panel.exchange());
        return said || t('lowvolt.cad.sent');
      } },
      { id: 'draw', icon: 'pencil-square', label: t('lowvolt.cad.draw'), async run(panel) {
        const d = doc(); if (!d) throw new Error(t('lowvolt.cad.nodoc'));
        const k = 1 / mmPerUnit(d);
        const ents = toCad(diagram(panel.result(), { ik: t('lowvolt.w.ik'), ikmin: t('lowvolt.w.ikmin') }), { k });
        let n = 0;
        d.change(t('lowvolt.cad.draw.label'), () => {
          for (const [name, l] of Object.entries(LAYERS)) if (!d.layers.has(name)) d.addLayer({ name, ...l });
          for (const e of ents) { d.add(e); n++; }
        });
        if (typeof api.redraw === 'function') api.redraw();
        return t('lowvolt.cad.drawn', { n });
      } },
      { id: 'remove', icon: 'eraser', label: t('lowvolt.cad.remove'), async run() {
        const d = doc(); if (!d) throw new Error(t('lowvolt.cad.nodoc'));
        const mine = d.all().filter(isMine).map((e) => e.id);
        if (!mine.length) return t('lowvolt.cad.none');
        d.change(t('lowvolt.cad.remove.label'), () => { for (const id of mine) d.remove(id); });
        if (typeof api.redraw === 'function') api.redraw();
        return t('lowvolt.cad.removed', { n: mine.length });
      } },
    ],
  };
}
