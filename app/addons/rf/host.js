/* SPDX-License-Identifier: Apache-2.0 */
/**
 * host.js — the RF add-on's adapter for CadCraft (copied from tools/rf/src/rf/hosts/cadcraft.js by tools/rf/sync.mjs). 0.12 EC.8.
 *
 * Reads wall lines for the indoor coverage tool from the open drawing (lines, and the sides of polylines, on layers whose name contains the text the person types),
 * converted to meters from the drawing's units, and draws the coverage result back as plain closed polylines on RF-COVERAGE-* layers, one undo step.
 * The campus coverage tool reads building footprints from closed polylines the same way (readBuildings) and uses the same drawing-back action.
 * The drawn cells do not follow later changes: draw again ("Remove the coverage drawing" first). Nothing is drawn in 3D.
 */
const MM = { millimeters: 1, centimeters: 10, meters: 1000, kilometers: 1e6, inches: 25.4, feet: 304.8, yards: 914.4 };
const mmPerUnit = (doc) => MM[String(doc && doc.meta && doc.meta.units || '').toLowerCase()] || 1;
const LAYER_PREFIX = 'RF-COVERAGE-';
const isMine = (e) => typeof e.layer === 'string' && e.layer.startsWith(LAYER_PREFIX);
export const BANDS = [{ name: LAYER_PREFIX + '1', color: 1, from: -Infinity }, { name: LAYER_PREFIX + '2', color: 30, from: -10 }, { name: LAYER_PREFIX + '3', color: 2, from: 0 }, { name: LAYER_PREFIX + '4', color: 3, from: 10 }, { name: LAYER_PREFIX + '5', color: 5, from: 20 }];

/** Band index of a power relative to the threshold (dB above it). */
export const bandOf = (dbm, thr) => { let b = 0; for (let i = 0; i < BANDS.length; i++) if (dbm - thr >= BANDS[i].from) b = i; return b; };
/** Merge horizontal runs of cells in one band into rectangles: [{ band, x0, y0, x1, y1 }] in the grid's own units. */
export function rects(cov, thr) {
  const out = [], dx = (cov.x[1] ?? cov.x[0] + 1) - cov.x[0] || 1, dy = (cov.y[1] ?? cov.y[0] + 1) - cov.y[0] || 1;
  cov.y.forEach((yy, j) => { let i = 0; while (i < cov.x.length) { const b = bandOf(cov.grid[j][i], thr); let k = i; while (k + 1 < cov.x.length && bandOf(cov.grid[j][k + 1], thr) === b) k++; out.push({ band: b, x0: cov.x[i] - dx / 2, x1: cov.x[k] + dx / 2, y0: yy - dy / 2, y1: yy + dy / 2 }); i = k + 1; } });
  return out;
}

export function makeHost(api) {
  const t = api.t, doc = () => api.doc;
  return {
    id: 'cadcraft',
    notes: [t('rf.cad.note')],
    async readWalls({ filter = '' } = {}) {
      const d = doc(); if (!d) throw new Error('noDrawing');
      const k = mmPerUnit(d) / 1000, want = String(filter || '').toUpperCase(), out = [];
      for (const e of d.all()) {
        if (isMine(e)) continue;
        const layer = String(e.layer || ''); if (want && !layer.toUpperCase().includes(want)) continue;
        if (e.type === 'line') out.push({ a: [e.x1 * k, e.y1 * k], b: [e.x2 * k, e.y2 * k], layer });
        else if (e.type === 'poly' && Array.isArray(e.pts)) { const p = e.pts, n = e.closed ? p.length : p.length - 1; for (let i = 0; i < n; i++) { const a = p[i], b = p[(i + 1) % p.length]; out.push({ a: [a.x * k, a.y * k], b: [b.x * k, b.y * k], layer }); } }
        if (out.length > 4000) break;
      }
      return out;
    },
    /** Building footprints for the campus coverage tool: closed polylines (3 or more corners) on layers whose name contains the text typed, converted to meters. */
    async readBuildings({ filter = '' } = {}) {
      const d = doc(); if (!d) throw new Error('noDrawing');
      const k = mmPerUnit(d) / 1000, want = String(filter || '').toUpperCase(), out = [];
      for (const e of d.all()) {
        if (isMine(e)) continue;
        const layer = String(e.layer || ''); if (want && !layer.toUpperCase().includes(want)) continue;
        if (e.type === 'poly' && e.closed && Array.isArray(e.pts) && e.pts.length >= 3) out.push({ poly: e.pts.map((p) => [p.x * k, p.y * k]), layer });
        if (out.length > 400) break;
      }
      return out;
    },
    actions: [
      { id: 'draw', async run(ctx) {
        const d = doc(); if (!d) throw new Error(t('rf.err.noDrawing'));
        const k = 1000 / mmPerUnit(d), rs = rects(ctx.cov, ctx.cov.thresholdDbm);
        if (rs.length > 4000) throw new Error(t('rf.cad.tooMany', { n: rs.length }));
        let n = 0;
        d.change(t('rf.cad.draw.label'), () => {
          for (const b of BANDS) if (!d.layers.has(b.name)) d.addLayer({ name: b.name, color: b.color });
          for (const r of rs) { d.add({ type: 'poly', layer: BANDS[r.band].name, pts: [{ x: r.x0 * k, y: r.y0 * k }, { x: r.x1 * k, y: r.y0 * k }, { x: r.x1 * k, y: r.y1 * k }, { x: r.x0 * k, y: r.y1 * k }], closed: true }); n++; }
        });
        if (typeof api.redraw === 'function') api.redraw();
        return t('rf.cad.drawn', { n });
      } },
      { id: 'remove', async run() {
        const d = doc(); if (!d) throw new Error(t('rf.err.noDrawing'));
        const mine = d.all().filter(isMine).map((e) => e.id);
        if (!mine.length) return t('rf.cad.none');
        d.change(t('rf.cad.remove.label'), () => { for (const id of mine) d.remove(id); });
        if (typeof api.redraw === 'function') api.redraw();
        return t('rf.cad.removed', { n: mine.length });
      } },
    ],
  };
}
