/* SPDX-License-Identifier: Apache-2.0 */
/**
 * host.js — the Safety and requirements add-on's adapter for CadCraft (copied from tools/safety/src/safety/hosts/cadcraft.js by
 * tools/safety/sync.mjs). 0.12 EC.22.
 *
 * Where the safety file lives: IN THE DRAWING. It is one JSON text cut into pieces, each piece the add-on's own data (api.data, §7 of the
 * add-ons spec: xdata under this add-on's APPID) on a point of a block that is never inserted, SAFETY_FILE_DATA. So Save, Open, DXF and DWG
 * carry it, another program opens the drawing unchanged, and every change is ONE undo step of the drawing. The block shows in the block list:
 * leave it alone (erasing or purging it removes the safety file; Undo brings it back).
 * The fault tree can also be drawn as ordinary lines, polylines and text on SAFETY-FT- layers; that drawing does not follow the tree: draw again.
 */
import { LAYERS, extent } from './lib/safety/ftdraw.js';

export const BLOCK = 'SAFETY_FILE_DATA';
const PIECE = 5000, MAX_PIECES = 900;
const MM = { millimeters: 1, centimeters: 10, meters: 1000, kilometers: 1e6, inches: 25.4, feet: 304.8, yards: 914.4 };
const mmPerUnit = (doc) => MM[String(doc && doc.meta && doc.meta.units || '').toLowerCase()] || 1;
const ascii = (s) => s.replace(/[\u007f-￿]/g, (c) => '\\u' + c.charCodeAt(0).toString(16).padStart(4, '0'));
const isMine = (e) => typeof e.layer === 'string' && e.layer.startsWith('SAFETY-FT-');

/** The neutral entities of lib/safety/ftdraw.js as CadCraft entities, scaled by k and moved to `at`. */
export function toCad(ents, { k = 1, at = [0, 0] } = {}) {
  const P = (p) => ({ x: at[0] + p[0] * k, y: at[1] + p[1] * k });
  return ents.map((e) => {
    if (e.type === 'line') { const a = P(e.a), b = P(e.b); return { type: 'line', layer: e.layer, x1: a.x, y1: a.y, x2: b.x, y2: b.y }; }
    if (e.type === 'poly') return { type: 'poly', layer: e.layer, pts: e.pts.map(P), closed: !!e.closed };
    const p = P(e.at); return { type: 'text', layer: e.layer, x: p.x, y: p.y, h: e.h * k, rot: 0, s: e.s, ha: e.ha || 'center', va: 'middle' };
  });
}

export function makeHost(api) {
  const t = api.t, doc = () => api.doc;
  function load() {
    const d = doc(), b = d && d.blocks.get(BLOCK);
    if (!b) return null;
    const parts = [];
    for (const e of b.entities) { let v = null; try { v = api.data.get(e); } catch { v = null; } if (v && Number.isInteger(v.i) && Number.isInteger(v.n) && typeof v.s === 'string') parts.push(v); }
    if (!parts.length) return null;
    parts.sort((a, c) => a.i - c.i);
    if (parts.length !== parts[0].n || parts.some((p, i) => p.i !== i)) throw new Error(t('safety.cad.broken'));
    try { return JSON.parse(parts.map((p) => p.s).join('')); } catch { throw new Error(t('safety.cad.broken')); }
  }
  function save(value, label) {
    const d = doc(); if (!d) throw new Error(t('safety.cad.nodoc'));
    const text = ascii(JSON.stringify(value)), n = Math.ceil(text.length / PIECE) || 1;
    if (n > MAX_PIECES) throw new Error(t('safety.cad.large'));
    const ents = [];
    for (let i = 0; i < n; i++) ents.push(api.data.set({ type: 'point', layer: '0', x: 0, y: i }, { i, n, s: text.slice(i * PIECE, (i + 1) * PIECE) }));
    d.change(label, () => { d.defineBlock({ name: BLOCK, base: { x: 0, y: 0 }, entities: ents }); });
  }
  return {
    id: 'cadcraft',
    file: { kept: true, where: t('safety.cad.where'), load, save, onChange: (fn) => { const d = doc(); return d && typeof d.on === 'function' ? d.on(() => fn()) : null; } },
    notes: [],
    actions: [
      { id: 'draw', tab: 'tree', icon: 'pencil', label: t('safety.cad.draw'), async run(ctx) {
        const d = doc(); if (!d) throw new Error(t('safety.cad.nodoc'));
        if (!ctx.drawing || !ctx.drawing.ents.length) throw new Error(t('safety.tree.empty'));
        const k = 1 / mmPerUnit(d);
        // beside what is already drawn on the SAFETY-FT- layers, so a second tree does not land on the first
        let x0 = 0; for (const e of d.all().filter(isMine)) { const xs = e.type === 'line' ? [e.x1, e.x2] : e.type === 'poly' ? e.pts.map((p) => p.x) : [e.x]; for (const x of xs) if (x > x0) x0 = x; }
        const b = extent(ctx.drawing.ents), ents = toCad(ctx.drawing.ents, { k, at: [(x0 ? x0 + 30 * k : 0) - b[0] * k, 0] });
        let n = 0;
        d.change(t('safety.cad.draw.label'), () => { for (const [name, l] of Object.entries(LAYERS)) if (!d.layers.has(name)) d.addLayer({ name, ...l }); for (const e of ents) { d.add(e); n++; } });
        if (typeof api.redraw === 'function') api.redraw();
        return t('safety.cad.drawn', { n });
      } },
      { id: 'undraw', tab: 'tree', icon: 'eraser', label: t('safety.cad.remove'), async run() {
        const d = doc(); if (!d) throw new Error(t('safety.cad.nodoc'));
        const mine = d.all().filter(isMine).map((e) => e.id);
        if (!mine.length) return t('safety.cad.none');
        d.change(t('safety.cad.remove.label'), () => { for (const id of mine) d.remove(id); });
        if (typeof api.redraw === 'function') api.redraw();
        return t('safety.cad.removed', { n: mine.length });
      } },
    ],
  };
}
