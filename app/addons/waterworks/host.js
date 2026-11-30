/* SPDX-License-Identifier: Apache-2.0 */
/**
 * host.js — WaterWorks' adapter for CadCraft (copied from tools/waternet-engine/hosts/src/cadcraft.js by tools/waternet-engine/hosts/sync.mjs). 0.12 WN.16.
 *
 * The network is read from the drawing: LINES and POLYLINES on the layers the mapping names are the mains (their ends that meet, or that lie on another main, are
 * one node; the diameter and roughness come from the layer line), and BLOCK REFERENCES are the points (a block name pattern says what it is; its attributes carry the
 * numbers). Results are drawn back as real entities on WW-* layers (coloured lines, circles, text), one undo step; the drawing keeps them like anything drawn by hand.
 *
 *   layer WATER*  d=12  c=130            # layer glob; d = diameter in the network's small unit (in for US, mm for SI)
 *   block HYD*    hydrant demand=DEMAND elev=ELEV
 *   block RES*    reservoir head=HEAD elev=ELEV
 *   block TANK*   tank level=LEVEL min=MIN max=MAX diameter=DIA elev=ELEV
 *   block VALVE*  valve status=STATUS vkind=KIND
 *   block NODE*   junction demand=DEMAND elev=ELEV
 *   (a value that is a number is used as it is; a name is an attribute tag of the block. Elevations, heads, levels and tank diameters are in the drawing's units, demand in gpm or L/s.)
 */
import { parseMap, globRe, toMetres } from './lib/hosts/hostnet.js';

const MM = { millimeters: 1, centimeters: 10, meters: 1000, kilometers: 1e6, inches: 25.4, feet: 304.8, yards: 914.4 };
const mmPerUnit = (doc) => MM[String(doc && doc.meta && doc.meta.units || '').toLowerCase()] || 1;
export const LAYERS = { 'WW-PIPES': 7, 'WW-NODES': 7, 'WW-TEXT': 7 };
const isMine = (e) => typeof e.layer === 'string' && /^WW-/.test(e.layer);
export const DEFAULT_MAP = ['layer WATER* d=12 c=130', 'block HYD* hydrant demand=DEMAND elev=ELEV', 'block RES* reservoir head=HEAD elev=ELEV', 'block TANK* tank level=LEVEL min=MIN max=MAX diameter=DIA elev=ELEV', 'block VALVE* valve status=STATUS vkind=KIND', 'block NODE* junction demand=DEMAND elev=ELEV'].join('\n');

export function makeHost(api) {
  const t = api.t;
  const doc = () => api.doc;
  const need = () => { const d = doc(); if (!d) throw new Error(t('wnh.cad.nodoc')); return d; };
  return {
    id: 'cadcraft', objects: true, inheritZ: true,
    mapping: DEFAULT_MAP, notes: [t('wnh.cad.note')],
    defaultUnits() { const d = doc(); const u = String(d && d.meta && d.meta.units || '').toLowerCase(); return u === 'feet' || u === 'inches' || u === 'yards' ? 'ft' : 'm'; },
    read({ units, mapping }) {
      const d = need(), k = mmPerUnit(d) / 1000;
      const rules = parseMap(mapping), layers = rules.filter((r) => r.head === 'layer' && r.args[0]).map((r) => ({ re: globRe(r.args[0]), d: Number(r.kv.d), c: Number(r.kv.c) || null, minor: Number(r.kv.minor) || 0 }));
      const blocks = rules.filter((r) => r.head === 'block' && r.args[0]).map((r) => ({ re: globRe(r.args[0]), kind: r.args[1] || 'junction', kv: r.kv }));
      if (!layers.length) throw new Error(t('wnh.cad.nolayer'));
      const lines = [], marks = [], notes = [];
      let n = 0;
      for (const e of d.all()) {
        if (isMine(e)) continue;
        const L = layers.find((l) => typeof e.layer === 'string' && l.re.test(e.layer));
        if (L && (e.type === 'line' || e.type === 'poly')) {
          const pts = e.type === 'line' ? [[e.x1 * k, e.y1 * k, 0], [e.x2 * k, e.y2 * k, 0]] : (e.pts || []).map((p) => [p.x * k, p.y * k, 0]);
          if (e.type === 'poly' && e.closed && pts.length > 2) pts.push(pts[0]);
          lines.push({ id: 'E' + e.id, name: '', pts, d: L.d, c: L.c, minor: L.minor });
          n++;
          continue;
        }
        if (e.type === 'insert') {
          const B = blocks.find((b) => b.re.test(String(e.block)));
          if (!B) continue;
          const attrs = {}; for (const [a, v] of Object.entries(e.attrs || {})) attrs[String(a).toUpperCase()] = v;
          const val = (key) => { const s = B.kv[key]; if (s == null) return null; const x = Number(s); if (Number.isFinite(x)) return x; const a = attrs[String(s).toUpperCase()]; const y = a == null ? NaN : Number(a); return Number.isFinite(y) ? y : (a == null ? null : a); };
          const len = (v) => (v == null || typeof v !== 'number' ? undefined : v * k);
          marks.push({ id: 'B' + e.id, name: attrs.NAME || attrs.TAG || attrs.ID || '', x: e.x * k, y: e.y * k, kind: B.kind, demand: typeof val('demand') === 'number' ? val('demand') : 0,
            z: len(val('elev')), head: len(val('head')), level: len(val('level')), minLevel: len(val('min')), maxLevel: len(val('max')), diameter: len(val('diameter')),
            status: /clos/i.test(String(val('status') ?? '')) ? 'closed' : 'open', vkind: String(val('vkind') ?? 'gate').toLowerCase() });
        }
      }
      if (!lines.length) notes.push(t('wnh.cad.nolines'));
      return { lines, marks, notes };
    },
    async draw(p, { units }) {
      const d = need(), k = 1000 / mmPerUnit(d) * (units === 'm' ? 1 : 0.3048), size = (() => { let m = 1; for (const q of p.pipes) m = Math.max(m, Math.hypot(q.b.x - q.a.x, q.b.y - q.a.y)); return m; })();
      const th = Math.max(size * k * 0.06, 1 / (mmPerUnit(d) || 1)) * 0.5;
      let n = 0;
      d.change(t('wnh.cad.draw.label'), () => {
        for (const e of d.all().filter(isMine)) d.remove(e.id);
        for (const [name, color] of Object.entries(LAYERS)) if (!d.layers.has(name)) d.addLayer({ name, color });
        for (const q of p.pipes) {
          d.add({ type: 'line', layer: 'WW-PIPES', color: q.color, x1: q.a.x * k, y1: q.a.y * k, x2: q.b.x * k, y2: q.b.y * k }); n++;
          if (q.text) { d.add({ type: 'text', layer: 'WW-TEXT', x: (q.a.x + q.b.x) * k / 2, y: (q.a.y + q.b.y) * k / 2, h: th, rot: 0, s: q.text, ha: 'center', va: 'middle' }); n++; }
        }
        for (const q of p.nodes) {
          d.add({ type: 'circle', layer: 'WW-NODES', color: q.color, cx: q.x * k, cy: q.y * k, r: th * 0.7 }); n++;
          if (q.text) { d.add({ type: 'text', layer: 'WW-TEXT', x: q.x * k, y: q.y * k + th * 1.2, h: th, rot: 0, s: q.text, ha: 'center', va: 'bottom' }); n++; }
        }
      });
      if (typeof api.redraw === 'function') api.redraw();
      return t('wnh.cad.drawn', { n });
    },
    async clear() {
      const d = need();
      const mine = d.all().filter(isMine).map((e) => e.id);
      if (!mine.length) return t('wnh.cad.none');
      d.change(t('wnh.cad.remove.label'), () => { for (const id of mine) d.remove(id); });
      if (typeof api.redraw === 'function') api.redraw();
      return t('wnh.cad.removed', { n: mine.length });
    },
    count() { const d = doc(); return d ? d.all().filter(isMine).length : 0; },
  };
}
