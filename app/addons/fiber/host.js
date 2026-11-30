/* SPDX-License-Identifier: Apache-2.0 */
/**
 * host.js — the Fiber networks adapter for CadCraft (copied from tools/panels/src/fiber/hosts/cadcraft.js by tools/panels/sync.mjs). 0.12 EC.3.
 * A closure's splice plan is drawn as real CAD entities on FIBER- layers (lines, circles, closed polylines, text), so it saves, plots and
 * goes out as DXF / DWG like anything drawn by hand. One drawing is one undo step. The plan is laid out in millimetres at paper size and
 * converted to the drawing's own units; each new plan goes below the ones already drawn. The entities are plain: draw again after a change.
 */
import { LAYERS } from './lib/draw.js';
import { MAP_LAYERS } from './lib/inventory.js';

const MM = { millimeters: 1, centimeters: 10, meters: 1000, kilometers: 1e6, inches: 25.4, feet: 304.8, yards: 914.4 };
const mmPerUnit = (doc) => MM[String((doc && doc.meta && doc.meta.units) || '').toLowerCase()] || 1;

/** The neutral entities of lib/draw.js as CadCraft entities, scaled by k and moved to `at`. */
export function toCad(ents, { k = 1, at = [0, 0] } = {}) {
  const X = (x) => at[0] + x * k, Y = (y) => at[1] + y * k;
  return ents.map((e) => {
    if (e.type === 'line') return { type: 'line', layer: e.layer, x1: X(e.x1), y1: Y(e.y1), x2: X(e.x2), y2: Y(e.y2) };
    if (e.type === 'circle') return { type: 'circle', layer: e.layer, cx: X(e.cx), cy: Y(e.cy), r: e.r * k };
    if (e.type === 'poly') return { type: 'poly', layer: e.layer, closed: !!e.closed, pts: e.pts.map((p) => ({ x: X(p.x), y: Y(p.y), b: 0 })) };
    return { type: 'text', layer: e.layer, x: X(e.x), y: Y(e.y), h: e.h * k, rot: 0, s: e.s, ha: e.ha || 'left', va: 'middle' };
  });
}

export function makeHost(api) {
  const t = api.t;
  return {
    id: 'cadcraft',
    notes: [t('fiber.cad.note')],
    async drawPlan(plan, name) {
      const d = api.doc; if (!d) throw new Error(t('fiber.cad.nodoc'));
      const k = 1 / mmPerUnit(d);
      // below whatever is on the FIBER- layers already
      let low = 0;
      for (const e of d.all()) if (typeof e.layer === 'string' && e.layer.startsWith('FIBER-')) { const y = e.type === 'line' ? Math.min(e.y1, e.y2) : e.type === 'text' ? e.y : e.type === 'circle' ? e.cy - e.r : null; if (y !== null && y < low) low = y; }
      const ents = toCad(plan.ents, { k, at: [0, low - (plan.h + 15) * k] });
      d.change(t('fiber.cad.draw.label'), () => {
        for (const [layer, l] of Object.entries(LAYERS)) if (!d.layers.has(layer)) d.addLayer({ name: layer, ...l });
        for (const e of ents) d.add(e);
      });
      if (typeof api.redraw === 'function') api.redraw();
      return t('fiber.cad.drawn', { name, n: ents.length });
    },
    /** The inventory's map (EC.3.2): entities in metres, put in the drawing at the drawing's own scale (a metre is 1000 / mm-per-unit units), below what is on the FIBER- layers. */
    async drawMap(ents, name) {
      const d = api.doc; if (!d) throw new Error(t('fiber.cad.nodoc'));
      const k = 1000 / mmPerUnit(d);
      const xs = [], ys = [];
      for (const e of ents) { if (e.type === 'poly') for (const p of e.pts) { xs.push(p.x); ys.push(p.y); } else if (e.type === 'circle') { xs.push(e.cx - e.r, e.cx + e.r); ys.push(e.cy - e.r, e.cy + e.r); } }
      if (!xs.length) throw new Error(t('fiber.cad.nomap'));
      let low = 0;
      for (const e of d.all()) if (typeof e.layer === 'string' && e.layer.startsWith('FIBER-')) { const y = e.type === 'line' ? Math.min(e.y1, e.y2) : e.type === 'text' ? e.y : e.type === 'circle' ? e.cy - e.r : null; if (y !== null && y < low) low = y; }
      const x0 = Math.min(...xs), y1 = Math.max(...ys);
      const cad = toCad(ents, { k, at: [-x0 * k, low - 15 - y1 * k] });
      d.change(t('fiber.cad.map.label'), () => {
        for (const [layer, l] of Object.entries(MAP_LAYERS)) if (!d.layers.has(layer)) d.addLayer({ name: layer, ...l });
        for (const e of cad) d.add(e);
      });
      if (typeof api.redraw === 'function') api.redraw();
      return t('fiber.cad.mapdrawn', { name, n: cad.length });
    },
  };
}
