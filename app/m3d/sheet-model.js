/* SPDX-License-Identifier: Apache-2.0 */
/* i18n-ignore-file: SVG markup, size codes and file keys; every word on the page comes from the caller. */
/**
 * sheet-model.js: the sheets of a model: pages with a title block and views of the model. DOM-free.
 * Kept in the file as `sheets` = { project, company, by, checked, date, list: [sheet] } (only when there is a sheet).
 *   sheet { id, size, orient, block, number ('' = automatic), title, views: [view] }
 *   sheet.draw (only when something is drawn): the lines, arcs and tables on the page, see sheet-draw-data.js
 *   view  { id, src: {pid?, name} | {std}, style, scale (1:N), x, y (center, page mm), w, h (perspective box, mm), caption,
 *           detail? (the close-up of a callout), marks? (false = no section marks) }
 *   sheet.notes (only when there are any) and sheets.style: see sheet-notes.js
 * Page units are millimeters, y down, 64-bit.
 */
import { SIZES } from './pagesize.js';
import { validRatio, paperMm, CAP } from './annoscale.js';
import { cleanNotes, cleanStyle } from './sheet-note-data.js';
import { cleanDraw } from './sheet-draw-data.js';

export const SHEET_SIZES = ['A4', 'A3', 'A2', 'A1', 'A0', 'ANSI A', 'ANSI B', 'ANSI C', 'ANSI D', 'ARCH A', 'ARCH B', 'ARCH C', 'ARCH D', 'ARCH E', 'ARCH E1'];
// ARCH E1 (30 x 42 in) is not in the shared size table of pagesize.js
const PAGES = [...SIZES, { name: 'ARCH E1', w: 762, h: 1066.8 }];
export const BLOCKS = ['a', 'us', 'none'];
export const VIEW_STYLES = ['hidden', 'dashed', 'shaded', 'xray', 'wire'];
export const VECTOR_STYLES = ['hidden', 'dashed'];
export const STD_VIEWS = ['front', 'back', 'left', 'right', 'top', 'iso'];
export const PROJECT_KEYS = ['project', 'company', 'by', 'checked', 'date'];
export const MAX_SHEETS = 200, MAX_VIEWS = 40;

const text = (s, max = 120) => (typeof s === 'string' ? s.replace(/[\u0000-\u001f\u007f\ufffe\uffff]/g, ' ').trim().slice(0, max) : '');
const num = (v, lo, hi, d) => (typeof v === 'number' && Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : d);
const isId = (s) => typeof s === 'string' && /^[a-z0-9]{1,24}$/.test(s);

export function emptySheets() { return { project: '', company: '', by: '', checked: '', date: '', list: [] }; }

/** The page size in mm: [width, height] for the sheet's size and orientation. */
export function pageMm(sheet) {
  const s = PAGES.find((x) => x.name === sheet.size) || PAGES.find((x) => x.name === 'A3');
  const a = Math.min(s.w, s.h), b = Math.max(s.w, s.h);
  return sheet.orient === 'portrait' ? [a, b] : [b, a];
}
/** The title block that goes with a size: A-series sizes get 'a', the inch sizes (ANSI and ARCH) 'us'. */
export const blockFor = (size) => (/^(ANSI|ARCH) /.test(String(size)) ? 'us' : 'a');
/** True when the sheets hold what a ModelCraft before the drawing tools would drop on save: drawn items or ARCH paper. */
export const holdsDrawing = (sheets) => sheets.list.some((s) => !!s.draw?.length || String(s.size).startsWith('ARCH'));

function cleanSrc(s) {
  if (s && STD_VIEWS.includes(s.std)) return { std: s.std };
  const name = text(s?.name, 80), pid = typeof s?.pid === 'string' && /^p[a-z0-9]{1,24}$/.test(s.pid) ? s.pid : '';
  return name || pid ? { name, ...(pid ? { pid } : {}) } : null;
}
function cleanView(v, used) {
  const src = cleanSrc(v?.src);
  if (!v || !src) return null;
  let id = isId(v.id) && !used.has(v.id) ? v.id : null;
  if (!id) { let k = 1; while (used.has('v' + k)) k++; id = 'v' + k; }
  used.add(id);
  return {
    id, src, style: VIEW_STYLES.includes(v.style) ? v.style : 'hidden', scale: validRatio(v.scale) ? v.scale : 100,
    x: num(v.x, -5000, 5000, 100), y: num(v.y, -5000, 5000, 100), w: num(v.w, 10, 2000, 160), h: num(v.h, 10, 2000, 100),
    caption: text(v.caption),
    ...(v.detail === true ? { detail: true } : {}), ...(v.marks === false ? { marks: false } : {}),
  };
}
/** Sheets from a file or an undo copy: every field checked; bad entries are left out. */
export function cleanSheets(j) {
  const out = emptySheets();
  if (!j || typeof j !== 'object') return out;
  for (const k of PROJECT_KEYS) out[k] = text(j[k]);
  const ids = new Set();
  for (const s of Array.isArray(j.list) ? j.list.slice(0, MAX_SHEETS) : []) {
    if (!s || typeof s !== 'object') continue;
    let id = isId(s.id) && !ids.has(s.id) ? s.id : null;
    if (!id) { let k = 1; while (ids.has('s' + k)) k++; id = 's' + k; }
    ids.add(id);
    const size = SHEET_SIZES.includes(s.size) ? s.size : 'A3', used = new Set();
    out.list.push({
      id, size, orient: s.orient === 'portrait' ? 'portrait' : 'landscape', block: BLOCKS.includes(s.block) ? s.block : blockFor(size),
      number: text(s.number, 24), title: text(s.title), views: (Array.isArray(s.views) ? s.views.slice(0, MAX_VIEWS) : []).map((v) => cleanView(v, used)).filter(Boolean),
    });
    const made = out.list[out.list.length - 1], notes = cleanNotes(s.notes, new Set(made.views.map((v) => v.id)));
    if (notes.length) made.notes = notes;
    const draw = cleanDraw(s.draw);
    if (draw.length) made.draw = draw;
  }
  if (j.style && typeof j.style === 'object') out.style = cleanStyle(j.style);   // text height and arrow of the set's notes
  return out;
}
/** What the file keeps: null when there is no sheet and no field. */
export const writeSheets = (sh) => (sh && (sh.list.length || PROJECT_KEYS.some((k) => sh[k])) ? structuredClone(sh) : null);

const copy = (sh) => structuredClone(sh);
/** A new sheet at the end; → { sheets, id }. */
export function addSheet(sheets, { size = 'A3', orient = 'landscape' } = {}) {
  const out = copy(sheets);
  let k = 1; while (out.list.some((s) => s.id === 's' + k)) k++;
  const id = 's' + k;
  out.list.push({ id, size, orient, block: blockFor(size), number: '', title: '', views: [] });
  return { sheets: cleanSheets(out), id };
}
export function removeSheet(sheets, id) { const out = copy(sheets); out.list = out.list.filter((s) => s.id !== id); return out; }
export function setSheet(sheets, id, patch) {
  const out = copy(sheets);
  out.list = out.list.map((s) => {
    if (s.id !== id) return s;
    const n = { ...s, ...patch };
    // a new size of the other series takes that series' title block, unless the block was switched off
    if (patch.size && patch.block === undefined && s.block !== 'none') n.block = blockFor(patch.size);
    return n;
  });
  return cleanSheets(out);
}
export const setProject = (sheets, patch) => cleanSheets({ ...copy(sheets), ...patch });
/** A new view on a sheet; → { sheets, id }. */
export function addView(sheets, sheetId, view) {
  const out = copy(sheets), s = out.list.find((x) => x.id === sheetId);
  if (!s || s.views.length >= MAX_VIEWS) return { sheets, id: null };
  let k = 1; while (s.views.some((v) => v.id === 'v' + k)) k++;
  const [pw, ph] = pageMm(s);
  s.views.push({ x: pw / 2, y: ph / 2, ...view, id: 'v' + k });
  return { sheets: cleanSheets(out), id: 'v' + k };
}
export function setView(sheets, sheetId, viewId, patch) {
  const out = copy(sheets), s = out.list.find((x) => x.id === sheetId);
  if (s) s.views = s.views.map((v) => (v.id === viewId ? { ...v, ...patch } : v));
  return cleanSheets(out);
}
export function removeView(sheets, sheetId, viewId) {
  const out = copy(sheets), s = out.list.find((x) => x.id === sheetId);
  if (!s) return out;
  // a detail view goes with its callout; notes of a view that goes, go with it
  const gone = new Set([viewId, ...(s.notes || []).filter((n) => n.kind === 'callout' && n.view === viewId).map((n) => n.target)]);
  s.views = s.views.filter((v) => !gone.has(v.id));
  return cleanSheets(out);
}
/** The sheet's number: its own, else by its place in the set. */
export function sheetNumber(sheets, sheet) {
  if (sheet.number) return sheet.number;
  return 'S-' + String(sheets.list.findIndex((s) => s.id === sheet.id) + 1).padStart(2, '0');
}
/** A scale for a title block: every to-scale view the same → '1:N'; differing → 'mixed'; none → ''. ratios = 1:N numbers or null. */
export function commonScale(ratios) {
  const set = [...new Set(ratios.filter((r) => r !== null))];
  return set.length === 0 ? '' : set.length === 1 ? scaleText(set[0]) : 'mixed';
}
export const scaleText = (n) => '1:' + String(Math.round(n * 1000) / 1000);

export const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const f = (v) => String(Math.round(v * 1000) / 1000 || 0);
const FONT = 'font-family="Helvetica, Arial, sans-serif" fill="#000"';
/** One line of text, squeezed to `max` mm when it would run over. */
function line(x, y, s, size, max, extra = '') {
  const fit = max && String(s).length * size * 0.55 > max ? ' textLength="' + f(max) + '" lengthAdjust="spacingAndGlyphs"' : '';
  return '<text x="' + f(x) + '" y="' + f(y) + '" font-size="' + f(size) + '" ' + FONT + fit + extra + '>' + esc(s) + '</text>';
}
/**
 * The frame and title block of a page. words = field names; values = what goes in them.
 * 'a': a block in the lower right corner (A-series). 'us': a strip along the bottom (inch sizes).
 */
export function titleBlock(sheet, words, values) {
  const [pw, ph] = pageMm(sheet);
  if (sheet.block === 'none') return '';
  const us = sheet.block === 'us', m = us ? 12.7 : 10;
  const bw = us ? pw - 2 * m : Math.min(180, pw - 2 * m), bh = us ? 28 : 42;
  const bx = pw - m - bw, by = ph - m - bh;
  // cells as fractions of the block: [key, x, y, w, h, value size]
  const cells = us
    ? [['company', 0, 0, 0.2, 1, 3.5], ['project', 0.2, 0, 0.27, 0.5, 4], ['title', 0.2, 0.5, 0.27, 0.5, 4], ['by', 0.47, 0, 0.14, 0.5, 3], ['checked', 0.47, 0.5, 0.14, 0.5, 3],
      ['date', 0.61, 0, 0.14, 0.5, 3], ['scale', 0.61, 0.5, 0.14, 0.5, 3], ['number', 0.75, 0, 0.25, 1, 8]]
    : [['company', 0, 0, 1, 0.22, 3.5], ['project', 0, 0.22, 1, 0.26, 4.5], ['title', 0, 0.48, 0.68, 0.26, 4], ['number', 0.68, 0.48, 0.32, 0.52, 7],
      ['by', 0, 0.74, 0.17, 0.26, 3], ['checked', 0.17, 0.74, 0.17, 0.26, 3], ['date', 0.34, 0.74, 0.18, 0.26, 3], ['scale', 0.52, 0.74, 0.16, 0.26, 3]];
  const rect = (x, y, w, h, sw) => '<rect x="' + f(x) + '" y="' + f(y) + '" width="' + f(w) + '" height="' + f(h) + '" fill="none" stroke="#000" stroke-width="' + sw + '"/>';
  let out = rect(m, m, pw - 2 * m, ph - 2 * m, 0.5) + '<g data-block="' + sheet.block + '">' + '<rect x="' + f(bx) + '" y="' + f(by) + '" width="' + f(bw) + '" height="' + f(bh) + '" fill="#fff" stroke="#000" stroke-width="0.5"/>';
  for (const [key, x, y, w, h, size] of cells) {
    const cx = bx + x * bw, cy = by + y * bh, cw = w * bw, ch = h * bh;
    out += rect(cx, cy, cw, ch, 0.18) + line(cx + 1.2, cy + 2.6, words[key] || key, 1.8, cw - 2.4)
      + '<g data-field="' + key + '">' + line(cx + 1.2, cy + ch - 1.8, values[key] || '', Math.min(size, ch - 4), cw - 2.4) + '</g>';
  }
  return out + '</g>';
}
export const CAPTION_MM = paperMm('title') / CAP;   // the caption's font size: the annotation standard's title height, as letters of that cap height
/**
 * The whole page as one SVG in millimeters. views: [{ id, x, y (center), w, h, body (SVG inside its own box) , viewBox, caption }].
 * opts: { words, values, title, over (SVG drawn on top of the views, page millimeters) }
 */
export function sheetSvg(sheet, views, { words = {}, values = {}, title = '', over = '' } = {}) {
  const [pw, ph] = pageMm(sheet);
  let out = '<svg xmlns="http://www.w3.org/2000/svg" xmlns:inkscape="http://www.inkscape.org/namespaces/inkscape" width="' + f(pw) + 'mm" height="' + f(ph) + 'mm" viewBox="0 0 ' + f(pw) + ' ' + f(ph) + '"><title>' + esc(title) + '</title>'
    + '<rect data-paper="" x="0" y="0" width="' + f(pw) + '" height="' + f(ph) + '" fill="#fff"/>' + titleBlock(sheet, words, values);
  for (const v of views) {
    const x = v.x - v.w / 2, y = v.y - v.h / 2;
    out += '<g data-view="' + esc(v.id) + '"><svg x="' + f(x) + '" y="' + f(y) + '" width="' + f(v.w) + '" height="' + f(v.h) + '" viewBox="' + v.viewBox.map(f).join(' ') + '" preserveAspectRatio="xMidYMid meet" overflow="hidden">' + v.body + '</svg>'
      + '<rect data-hit="" x="' + f(x) + '" y="' + f(y) + '" width="' + f(v.w) + '" height="' + f(v.h) + '" fill="transparent" stroke="none"/>'
      + '<g data-caption="">' + line(v.x, Math.max(y + v.h, v.low || 0) + CAPTION_MM * 1.5, v.caption, CAPTION_MM, 0, ' text-anchor="middle"') + '</g>' + (v.over || '') + '</g>';
  }
  return out + over + '</svg>';
}
