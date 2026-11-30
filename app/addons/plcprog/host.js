/* SPDX-License-Identifier: Apache-2.0 */
/**
 * host.js — the PLC programming add-on's adapter for CadCraft (copied from tools/plcprog/src/plcprog/hosts/cadcraft.js by tools/plcprog/sync.mjs). 0.12 EC.18.
 * A ladder or function block diagram is drawn as real CAD entities on PLC- layers (lines, polylines, text), so it saves, plots and goes out as
 * DXF / DWG like anything drawn by hand. One drawing is one undo step. The entities are plain: they do not follow the program if you change it.
 * Each diagram is placed under the ones already drawn. The diagram's own unit (a contact cell is 44 wide) is drawn as millimetres.
 */
const MM = { millimeters: 1, centimeters: 10, meters: 1000, kilometers: 1e6, inches: 25.4, feet: 304.8, yards: 914.4 };
const mmPerUnit = (doc) => MM[String(doc && doc.meta && doc.meta.units || '').toLowerCase()] || 1;
const isMine = (e) => typeof e.layer === 'string' && e.layer.startsWith('PLC-');

/** The neutral entities of lib/plcprog/draw.js as CadCraft entities, scaled by k and moved to `at`. */
export function toCad(ents, { k = 1, at = [0, 0] } = {}) {
  const P = (p) => ({ x: at[0] + p[0] * k, y: at[1] + p[1] * k });
  return ents.map((e) => {
    if (e.type === 'line') { const a = P(e.a), b = P(e.b); return { type: 'line', layer: e.layer, x1: a.x, y1: a.y, x2: b.x, y2: b.y }; }
    if (e.type === 'poly') return { type: 'poly', layer: e.layer, pts: e.pts.map(P), closed: !!e.closed };
    const p = P(e.at); return { type: 'text', layer: e.layer, x: p.x, y: p.y, h: e.h * k, rot: 0, s: e.s, ha: e.ha || 'center', va: 'bottom' };
  });
}
const lowest = (ents) => { let y = Infinity; for (const e of ents) { if (e.type === 'line') y = Math.min(y, e.y1, e.y2); else if (e.type === 'poly') for (const p of e.pts || []) y = Math.min(y, p.y); else if (typeof e.y === 'number') y = Math.min(y, e.y); } return y; };

export function makeHost(api) {
  const t = api.t, doc = () => api.doc;
  return {
    id: 'cadcraft',
    notes: [t('plcprog.cad.note')],
    actions: [
      { id: 'draw', label: t('plcprog.cad.draw'), async run(ctx) {
        const d = doc(); if (!d) throw new Error(t('plcprog.cad.nodoc'));
        const k = 1 / mmPerUnit(d), mine = d.all().filter(isMine), low = mine.length ? lowest(mine) : Infinity;
        const ents = toCad([{ type: 'text', at: [0, 8], h: 5, s: ctx.unit, ha: 'left', layer: 'PLC-TEXT' }, ...ctx.ents], { k, at: [0, Number.isFinite(low) ? low - 30 * k : 0] });
        let n = 0;
        d.change(t('plcprog.cad.draw.label'), () => {
          for (const [name, l] of Object.entries(ctx.layers)) if (!d.layers.has(name)) d.addLayer({ name, ...l });
          for (const e of ents) { d.add(e); n++; }
        });
        if (typeof api.redraw === 'function') api.redraw();
        return t('plcprog.cad.drawn', { n, unit: ctx.unit });
      } },
      { id: 'remove', label: t('plcprog.cad.remove'), async run() {
        const d = doc(); if (!d) throw new Error(t('plcprog.cad.nodoc'));
        const mine = d.all().filter(isMine).map((e) => e.id);
        if (!mine.length) return t('plcprog.cad.none');
        d.change(t('plcprog.cad.remove.label'), () => { for (const id of mine) d.remove(id); });
        if (typeof api.redraw === 'function') api.redraw();
        return t('plcprog.cad.removed', { n: mine.length });
      } },
    ],
  };
}
