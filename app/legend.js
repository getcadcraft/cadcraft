/* SPDX-License-Identifier: Apache-2.0 */
/**
 * legend.js — LEGEND: a table of the blocks and layers a drawing uses. No DOM; legend-cmd.js is the command.
 *
 * A legend is an ordinary table (tables.js) whose record says it is one (`rec.legend`: the options it was made with) and whose
 * description cells say which block or layer their row is for (`lk`: 'b:<block>' | 'l:<layer>'), so Update can count again and
 * keep what was typed. The pictures are ordinary block references and the sample lines ordinary lines on their layer, placed
 * over the picture cells and grouped with the table; each carries extended data of the application CADCRAFT_LEGEND, so a
 * legend never counts itself.
 *
 *   legendRows(doc, { blocks, layers, count, ids, window, space }) → [{ kind, key, name, text, n }]  blocks first, then layers
 *   legendTable(rows, { style, opts, prev, measure, title }) → table record
 *   legendPictures(doc, ent, rec) → objects (without ids) for a placed legend table
 *   isLegendMark(e) · scopeSpaces(doc)
 */
import { entityBounds, emptyBounds, validBounds, mApply, mMul, mTranslate, mRotate, mScale } from './geom.js';
import { newTable, cleanTable, fitColumns, layout, defaultStyle, cleanStyle } from './tables.js';
import { tableOf } from './tables-cad.js';

export const LEGEND_APP = 'CADCRAFT_LEGEND';
export const isLegendMark = (e) => !!e?.xd?.[LEGEND_APP];
const LINE_SPACING = 5 / 3;
const natural = (a, b) => a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' });
const NOT_LISTED = /^\*/;          // anonymous blocks: dimensions, tables, hatches
const NOT_WALKED = /^\*[DT]/i;     // a dimension's or a table's drawing is not the drawing's own content

export const scopeSpaces = (doc) => [doc.model, ...doc.layouts.map((l) => l.entities).filter((m) => m !== doc.model)];

/** The objects a legend looks at: the ones named (`ids`, in the open space), the ones inside a window of a space, or all. */
function scopeEntities(doc, { ids = null, window: win = null, space = null }) {
  if (ids) return [...ids].map((id) => doc.entities.get(id)).filter(Boolean);
  if (win) {
    const sheet = doc.layouts.find((l) => l.name === space);
    const map = sheet ? sheet.entities : doc.model;
    const [x0, y0, x1, y1] = win;
    return [...map.values()].filter((e) => {
      const b = entityBounds(e, doc.blocks);
      return validBounds(b) && b.minX >= x0 - 1e-9 && b.maxX <= x1 + 1e-9 && b.minY >= y0 - 1e-9 && b.maxY <= y1 + 1e-9;
    });
  }
  return scopeSpaces(doc).flatMap((m) => [...m.values()]);
}

/**
 * The blocks placed and the layers used by the objects in scope, sorted by name. A block inside a block counts once for every
 * placement of its parent. Anonymous blocks, dimensions and tables, linked drawings and legends themselves are left out.
 */
export function legendRows(doc, { blocks = true, layers = false, ids = null, window: win = null, space = null } = {}) {
  const counts = new Map(), used = new Set();
  const walk = (e, inherited, seen) => {
    const layer = (e.layer === '0' || !e.layer) && inherited ? inherited : e.layer || '0';
    if (e.type === 'insert') {
      const blk = doc.blocks.get(e.block);
      if (blk?.xref || String(e.block).includes('|')) return;
      used.add(layer);
      if (!blk || NOT_WALKED.test(e.block) || seen.includes(e.block) || seen.length > 16) return;
      if (!NOT_LISTED.test(e.block)) counts.set(e.block, (counts.get(e.block) || 0) + 1);
      for (const c of blk.entities) walk(c, layer, [...seen, e.block]);
    } else used.add(layer);
  };
  for (const e of scopeEntities(doc, { ids, window: win, space })) {
    if (isLegendMark(e) || (e.type === 'insert' && tableOf(e, doc)?.legend)) continue;
    walk(e, null, []);
  }
  const out = [];
  if (blocks) for (const name of [...counts.keys()].sort(natural)) out.push({ kind: 'block', key: 'b:' + name, name, text: String(doc.blocks.get(name).description || '').trim() || name, n: counts.get(name) });
  if (layers) for (const name of [...used].filter((n) => doc.layers.has(n) && !n.includes('|')).sort(natural)) out.push({ kind: 'layer', key: 'l:' + name, name, text: name, n: null });
  return out;
}

const rowHeights = (st) => {
  const base = st.data.h * LINE_SPACING + st.margin;
  return { block: base * 2.5, layer: base * 1.25, title: st.title.h * LINE_SPACING + st.margin, pic: base * 4 };
};

/**
 * The legend as a table record: a title row, then a row per block and layer: picture cell, description, and the count when
 * asked. With `prev` (the legend as it is now) the title, the description cells and row heights a person changed are kept.
 */
export function legendTable(rows, { style = null, opts = {}, prev = null, measure = null, title = 'Legend' } = {}) {
  const st = cleanStyle(style || defaultStyle(2.5), 2.5), count = opts.count !== false, nc = count ? 3 : 2, H = rowHeights(st);
  const had = new Map();
  if (prev) prev.cells.forEach((row, r) => row.forEach((x) => { if (typeof x === 'object' && x.lk) had.set(x.lk, { cell: x, height: prev.rows[r] }); }));
  const titleCell = prev && prev.kinds[0] === 't' ? prev.cells[0][0] : title;
  const cells = [[titleCell]], heights = [prev && prev.kinds[0] === 't' ? prev.rows[0] : H.title];
  for (const row of rows) {
    const old = had.get(row.key);
    const desc = old ? old.cell : { s: row.text, lk: row.key };
    cells.push(['', desc, ...(count ? [{ s: row.n === null ? '' : String(row.n), a: 'MC' }] : [])]);
    heights.push(old ? old.height : H[row.kind]);
  }
  const blank = newTable({ rows: Math.max(1, rows.length), cols: nc, h: st.data.h, style: st, title: true, header: false });
  let rec = cleanTable({ ...blank, rows: heights.length > 1 ? heights : [H.title, H.layer], kinds: 't' + 'd'.repeat(Math.max(1, rows.length)), cells: rows.length ? cells : [[titleCell], []], legend: opts });
  if (!rec) return null;
  const fit = fitColumns(rec, { measure });
  const cols = fit.cols.slice();
  cols[0] = H.pic;
  cols[1] = Math.max(cols[1], st.data.h * 14);
  if (count) cols[2] = Math.max(cols[2], st.data.h * 5);
  if (prev && prev.cols.length === nc) for (let c = 0; c < nc; c++) cols[c] = Math.max(prev.cols[c], c === 1 ? cols[c] : 0) || cols[c];
  return { ...rec, cols };
}

/** The pictures and sample lines of a placed legend (objects ready for doc.add). */
export function legendPictures(doc, ent, rec) {
  const geo = layout(rec, { measure: (s, h) => String(s).length * h * 0.75 });
  const sx = ent.sx ?? 1, sy = ent.sy ?? 1, rot = ent.rot || 0;
  const m = mMul(mTranslate(ent.x, ent.y), mMul(mRotate(rot), mScale(sx, sy)));
  const out = [], mark = (key) => ({ [LEGEND_APP]: [[1000, key.slice(0, 250)]] });
  rec.cells.forEach((row, r) => {
    const key = row.map((x) => (typeof x === 'object' && x.lk) || '').find(Boolean);
    if (!key) return;
    const cell = geo.cells.find((k) => k.r === r && k.c === 0);
    if (!cell) return;
    const cw = Math.abs(cell.x1 - cell.x0), ch = Math.abs(cell.y1 - cell.y0), cx = (cell.x0 + cell.x1) / 2, cy = (cell.y0 + cell.y1) / 2;
    const name = key.slice(2);
    if (key.startsWith('b:')) {
      if (!doc.blocks.has(name)) return;
      // the block's own extents, not its base point, fill the cell
      let b = entityBounds({ type: 'insert', block: name, x: 0, y: 0, sx: 1, sy: 1, rot: 0, layer: ent.layer }, doc.blocks);
      if (!validBounds(b)) b = emptyBounds();
      const w = validBounds(b) ? b.maxX - b.minX : 0, h = validBounds(b) ? b.maxY - b.minY : 0;
      const s = Math.min(w > 0 ? (cw * 0.8) / w : Infinity, h > 0 ? (ch * 0.8) / h : Infinity);
      const k = Number.isFinite(s) && s > 0 ? s : 1;
      const mid = validBounds(b) ? { x: (b.minX + b.maxX) / 2, y: (b.minY + b.maxY) / 2 } : { x: 0, y: 0 };
      const at = mApply(m, { x: cx - k * mid.x, y: cy - k * mid.y });
      out.push({ type: 'insert', block: name, x: at.x, y: at.y, sx: k * sx, sy: k * sy, rot, layer: ent.layer, color: null, xd: mark(key) });
    } else {
      if (!doc.layers.has(name)) return;
      const a = mApply(m, { x: cell.x0 + cw * 0.12, y: cy }), z = mApply(m, { x: cell.x1 - cw * 0.12, y: cy });
      out.push({ type: 'line', x1: a.x, y1: a.y, x2: z.x, y2: z.y, layer: name, color: null, xd: mark(key) });
    }
  });
  return out;
}
