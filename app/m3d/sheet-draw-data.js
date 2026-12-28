/* SPDX-License-Identifier: Apache-2.0 */
/* i18n-ignore-file: file keys. */
/**
 * sheet-draw-data.js: what the file keeps of what is drawn on a sheet's page (sheet-draw.js draws it), every field checked. Its
 * own module so the sheet model can read a file without the drawing code. Page millimeters, y down.
 *   sheet.draw (only when something is drawn) = [item]
 *     { id, kind: 'line',  a: [x, y], b: [x, y], pen, dash? }
 *     { id, kind: 'arc',   a: [x, y], m: [x, y], b: [x, y], pen, dash? }   from a through m to b
 *     { id, kind: 'table', x, y (top left), cols: [mm], rows: [mm], cells: [[text]] (rows x cols), pen }
 */

export const DRAW_KINDS = ['line', 'arc', 'table'];
/** Pen widths in mm (the ISO 128 line widths up to 1 mm). */
export const PENS = [0.13, 0.18, 0.25, 0.35, 0.5, 0.7, 1];
export const DEFAULT_PEN = 0.25;
export const MAX_DRAWN = 2000, MAX_ROWS = 200, MAX_COLS = 30, MAX_CELL = 200;
export const MIN_COL = 4, MAX_COL = 1000, MIN_ROW = 3, MAX_ROW = 500;

const finite = (v, lo, hi, d) => (typeof v === 'number' && Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : d);
const isPt = (p) => Array.isArray(p) && p.length === 2 && p.every((x) => typeof x === 'number' && Number.isFinite(x));
const pt = (p) => p.map((x) => Math.min(5000, Math.max(-5000, x)));
const pen = (w) => (PENS.includes(w) ? w : DEFAULT_PEN);
export const cellText = (s) => (typeof s === 'string' || typeof s === 'number' ? String(s).replace(/[\u0000-\u001f\u007f\ufffe\uffff]/g, ' ').trim().slice(0, MAX_CELL) : '');
const sizes = (list, max, lo, hi, d) => (Array.isArray(list) && list.length ? list.slice(0, max).map((v) => finite(v, lo, hi, d)) : null);

/** True when the three points lie on one line (or two of them are one point), so no arc goes through them. */
export function flat(a, m, b) {
  const x = (m[0] - a[0]) * (b[1] - a[1]) - (m[1] - a[1]) * (b[0] - a[0]);
  const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
  return l < 0.01 || Math.abs(x) / l < 0.01;   // the middle point less than 0.01 mm off the chord
}

function cleanItem(it) {
  if (!it || !DRAW_KINDS.includes(it.kind)) return null;
  if (it.kind === 'table') {
    const cols = sizes(it.cols, MAX_COLS, MIN_COL, MAX_COL, 30), rows = sizes(it.rows, MAX_ROWS, MIN_ROW, MAX_ROW, 7);
    if (!cols || !rows) return null;
    const cells = rows.map((_, r) => cols.map((__, c) => cellText(it.cells?.[r]?.[c])));
    return { kind: 'table', x: finite(it.x, -5000, 5000, 20), y: finite(it.y, -5000, 5000, 20), cols, rows, cells, pen: pen(it.pen) };
  }
  if (!isPt(it.a) || !isPt(it.b)) return null;
  const style = { pen: pen(it.pen), ...(it.dash === true ? { dash: true } : {}) };
  const a = pt(it.a), b = pt(it.b);
  if (it.kind === 'line') return Math.hypot(b[0] - a[0], b[1] - a[1]) < 0.01 ? null : { kind: 'line', a, b, ...style };
  if (!isPt(it.m)) return null;
  const m = pt(it.m);
  return flat(a, m, b) ? null : { kind: 'arc', a, m, b, ...style };
}

/** The drawn items of one sheet, every field checked; bad ones are left out, each has its own id. */
export function cleanDraw(list) {
  const out = [], used = new Set();
  for (const raw of Array.isArray(list) ? list.slice(0, MAX_DRAWN) : []) {
    const it = cleanItem(raw);
    if (!it) continue;
    let id = typeof raw.id === 'string' && /^[a-z0-9]{1,24}$/.test(raw.id) && !used.has(raw.id) ? raw.id : null;
    if (!id) { let k = 1; while (used.has('d' + k)) k++; id = 'd' + k; }
    used.add(id);
    out.push({ id, ...it });
  }
  return out;
}
export function nextDrawId(list) {
  const used = new Set((list || []).map((d) => d.id));
  let k = 1; while (used.has('d' + k)) k++;
  return 'd' + k;
}
