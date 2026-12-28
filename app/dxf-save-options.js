/* SPDX-License-Identifier: Apache-2.0 */
/**
 * dxf-save-options.js: the choices a DXF save takes (MW.1255): decimals, which objects, the preview picture. DOM-free.
 *
 *   cleanOptions(o) → { decimals: 0..16, scope: 'all' | 'selection', preview: true | false | null }   (null = as Settings › Files says)
 *   rounder(decimals) → null (16: nothing changes, the writers' output is what it always was) or (code, value) → value
 *   selectionDoc(doc, ids) → { doc, count } | { error }     the drawing holding only the chosen objects and what they need
 *
 * The rounder sees every group the DXF writers put out (dxf.js, dxf2000.js) and rounds only real-number COORDINATES and LENGTHS
 * of objects, in the BLOCKS and ENTITIES sections:
 *   points          10-18, 20-28, 30-37, and 38 (elevation), 39 (thickness)
 *   CIRCLE, ARC     40 (radius)
 *   TEXT, ATTRIB, ATTDEF, SHAPE    40 (height)
 *   MTEXT           40 (height), 41 (width of the box)
 *   LWPOLYLINE, POLYLINE, VERTEX   40, 41, 43 (widths)
 *   DIMENSION       42 (the measurement), when it is not an angle (dimension type 2 or 5)
 *   INSERT          44, 45 (array spacing)
 *   HATCH           43-46, 49 (pattern offsets and dashes)
 * Everything else keeps full precision: angles (50-58), scale factors (41-43 of INSERT, 40 of ELLIPSE), bulges (42), knots and weights,
 * direction vectors (MTEXT, XLINE and RAY 11/21/31, SPLINE tangents 12/13, the extrusion 210-230), handles (5, 1xx, 3xx), extended data
 * (1000 and up), and everything in the header and the tables.
 */
import { wblockDoc } from './wblock.js';

export const MAX_DECIMALS = 16;

export function cleanOptions(o = {}) {
  const d = o.decimals === '' || o.decimals === null || o.decimals === undefined ? NaN : Number(o.decimals);
  return {
    decimals: Number.isFinite(d) ? Math.max(0, Math.min(MAX_DECIMALS, Math.round(d))) : MAX_DECIMALS,
    scope: o.scope === 'selection' ? 'selection' : 'all',
    preview: typeof o.preview === 'boolean' ? o.preview : null,
  };
}

const LENGTHS = {
  CIRCLE: [40], ARC: [40], TEXT: [40], ATTRIB: [40], ATTDEF: [40], SHAPE: [40], MTEXT: [40, 41],
  LWPOLYLINE: [40, 41, 43], POLYLINE: [40, 41], VERTEX: [40, 41], DIMENSION: [42], INSERT: [44, 45], HATCH: [43, 44, 45, 46, 49],
};
const DIRECTIONS = { MTEXT: [11, 21, 31], XLINE: [11, 21, 31], RAY: [11, 21, 31], SPLINE: [12, 22, 32, 13, 23, 33] };

export function rounder(decimals) {
  const d = cleanOptions({ decimals }).decimals;
  if (d >= MAX_DECIMALS) return null;
  let section = '', opening = false, type = '', angular = false;
  return (code, v) => {
    if (code === 0) { opening = v === 'SECTION'; if (v === 'ENDSEC') section = ''; type = String(v); angular = false; return v; }
    if (opening && code === 2) { section = String(v); opening = false; return v; }
    if (section !== 'ENTITIES' && section !== 'BLOCKS') return v;
    if (type === 'DIMENSION' && code === 70) angular = [2, 5].includes(Number(v) & 7);
    const point = (code >= 10 && code <= 18) || (code >= 20 && code <= 28) || (code >= 30 && code <= 39);
    if (point) { if (DIRECTIONS[type]?.includes(code)) return v; }
    else if (!LENGTHS[type]?.includes(code) || (type === 'DIMENSION' && angular)) return v;
    const n = Number(v);
    if (!Number.isFinite(n) || Math.abs(n) >= 1e21) return v;
    const r = Number(n.toFixed(d));
    if (r === n) return v;   // already that short: the writer's own text stays
    return r === 0 ? '0.0' : String(r);
  };
}

/** The drawing with only the objects `ids` (of the open space), their layers, blocks (nested too) and styles. */
export function selectionDoc(doc, ids) {
  const r = wblockDoc(doc, { ids: new Set(ids), base: { x: 0, y: 0 } });
  if (r.error) return r;
  const out = r.doc;
  const all = [...out.model.values(), ...[...out.blocks.values()].flatMap((b) => b.entities)];
  // multileader and table styles the chosen objects name (their definitions live in the drawing's settings)
  const ml = doc.meta.mleaderStyles;
  if (ml?.list) {
    const used = new Set(all.filter((e) => e.type === 'mleader' && e.mls).map((e) => e.mls));
    const list = Object.fromEntries(Object.entries(ml.list).filter(([n]) => used.has(n)));
    if (Object.keys(list).length) {
      out.meta.mleaderStyles = { ...ml, list, cur: used.has(ml.cur) ? ml.cur : undefined };
      for (const s of Object.values(list)) if (s.tstyle && doc.textStyles.has(s.tstyle)) out.textStyles.set(s.tstyle, doc.textStyles.get(s.tstyle));
    }
  }
  // a dimension style's own text style
  for (const st of out.dimStyles.values()) if (st.txsty && doc.textStyles.has(st.txsty)) out.textStyles.set(st.txsty, doc.textStyles.get(st.txsty));
  for (const k of ['lunits', 'luprec', 'aunits', 'auprec', 'ltscale', 'dxfVersion', 'version', 'fillmode']) if (doc.meta[k] !== undefined) out.meta[k] = doc.meta[k];
  return { doc: out, count: r.count };
}
