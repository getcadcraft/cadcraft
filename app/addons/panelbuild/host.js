/* SPDX-License-Identifier: Apache-2.0 */
/**
 * host.js — the Control panel layout adapter for CadCraft (copied from tools/panels/src/panelbuild/hosts/cadcraft.js by tools/panels/sync.mjs). 0.12 EC.2.2.
 * CadCraft adds three things. It reads a schematic drawn with the Electrical add-on: the cabinet devices (to place them) and the terminal strips (their
 * numbers). It puts the cabinet's front view into the drawing as ordinary lines, circles and text on PANEL-3D- layers (one undo step, below what is
 * there already; millimetres converted to the drawing's own units). An add-on may not import another add-on, so the schematic reader is a small one of the
 * drawing format Electrical writes: a symbol is a block reference whose block has a constant attribute EL ("v=1;sym=…;role=…"); its TAG and P1 attributes
 * name it. It never edits the schematic. Wires are not read: terminal wires are typed or read from a from-to list.
 */
import { LAYERS } from './lib/layout.js';

const MM = { millimeters: 1, centimeters: 10, meters: 1000, kilometers: 1e6, inches: 25.4, feet: 304.8, yards: 914.4 };
const mmPerUnit = (doc) => MM[String((doc && doc.meta && doc.meta.units) || '').toLowerCase()] || 1;
const IN_CABINET = /^(breaker|rcd|rcbo|fuse|disconnector|overload|transformer|coil|plc\.)/;

function metaOf(blk) {
  const d = blk && (blk.attdefs || []).find((a) => a.tag === 'EL' && a.constant);
  if (!d || typeof d.def !== 'string' || !d.def.startsWith('v=1')) return null;
  const sym = /(?:^|;)sym=([^;]{1,60})/.exec(d.def), role = /(?:^|;)role=([^;]{1,30})/.exec(d.def);
  return sym ? { sym: sym[1], role: role ? role[1] : '' } : null;
}
function inserts(doc) {
  if (!doc || !(doc.model instanceof Map)) return [];
  const blocks = doc.blocks instanceof Map ? doc.blocks : new Map(), out = [];
  for (const map of [doc.model, ...(doc.layouts || []).map((l) => l.entities)]) for (const e of map.values()) { if (e.type !== 'insert') continue; const m = metaOf(blocks.get(e.block)); if (m) out.push({ e, ...m }); }
  return out;
}
/** The cabinet devices of a schematic: [{ tag, sym, name }], one per tag, in tag order. */
export function schematicDevices(doc) {
  const by = new Map();
  for (const { e, sym } of inserts(doc)) {
    if (!IN_CABINET.test(sym)) continue;
    const a = e.attrs || {}, tag = String(a.TAG || '').trim();
    if (!tag) continue;
    const cur = by.get(tag) || { tag, sym, desc: '', part: '' };
    if (!cur.desc && a.DESC) cur.desc = String(a.DESC).slice(0, 60);
    if (!cur.part && (a.MFR || a.PART)) cur.part = [a.MFR, a.PART].filter(Boolean).join(' ').slice(0, 60);
    by.set(tag, cur);
  }
  return [...by.values()].sort((x, y) => x.tag.localeCompare(y.tag, 'en', { numeric: true })).map((d) => ({ tag: d.tag, sym: d.sym, name: [d.tag, d.part || d.desc].filter(Boolean).join(' ') }));
}
/** The terminal strips of a schematic: [{ id (the strip's tag), nums: [terminal numbers in order] }]. */
export function schematicTerminals(doc) {
  const by = new Map();
  for (const { e, role } of inserts(doc)) {
    if (role !== 'terminal') continue;
    const a = e.attrs || {}, tag = String(a.TAG || '').trim() || '-X', num = String(a.P1 || '').trim();
    if (!num) continue;
    const s = by.get(tag) || by.set(tag, new Set()).get(tag);
    s.add(num);
  }
  return [...by].sort((x, y) => x[0].localeCompare(y[0], 'en', { numeric: true })).map(([id, set]) => ({ id, nums: [...set].sort((p, q) => p.localeCompare(q, 'en', { numeric: true })) }));
}

/** The neutral entities of lib/layout.js as CadCraft entities, scaled by k and moved to `at`. */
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
    id: 'cadcraft', notes: [t('panelbuild.cad.note')],
    devices: () => schematicDevices(api.doc),
    terminals: () => schematicTerminals(api.doc),
    async drawFront(ents, name) {
      const d = api.doc; if (!d) throw new Error(t('panelbuild.cad.nodoc'));
      const k = 1 / mmPerUnit(d);
      let low = 0;
      for (const e of d.all()) if (typeof e.layer === 'string' && e.layer.startsWith('PANEL-3D-')) { const y = e.type === 'line' ? Math.min(e.y1, e.y2) : e.type === 'text' ? e.y : e.type === 'circle' ? e.cy - e.r : e.type === 'poly' ? Math.min(...e.pts.map((p) => p.y)) : null; if (y !== null && y < low) low = y; }
      const top = Math.max(...ents.flatMap((e) => (e.type === 'poly' ? e.pts.map((p) => p.y) : e.type === 'line' ? [e.y1, e.y2] : e.type === 'circle' ? [e.cy + e.r] : [e.y])));
      const made = toCad(ents, { k, at: [0, low - 20 * k - top * k] });
      d.change(t('panelbuild.cad.draw.label'), () => {
        for (const [layer, l] of Object.entries(LAYERS)) if (!d.layers.has(layer)) d.addLayer({ name: layer, ...l });
        for (const e of made) d.add(e);
      });
      if (typeof api.redraw === 'function') api.redraw();
      return t('panelbuild.cad.drawn', { name, n: made.length });
    },
  };
}
