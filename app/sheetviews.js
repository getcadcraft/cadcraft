/* SPDX-License-Identifier: Apache-2.0 */
/**
 * sheetviews.js — sheet views of a sheet set (MW.338). DOM-free, drawing-free (only sheetset.js), so fields-cad.js can read it.
 *
 * A sheet view is a viewport on a sheet that the set numbers once: { id, sheet (the sheet's id), vp (the viewport's key), number,
 * title, scale (text, read from the viewport) }. A label under the viewport and every callout that points at it carry
 * fields bound to the view's id (fields.js: viewnumber, viewtitle, viewscale, viewsheet), so renumbering the view or its sheet
 * and refreshing the set changes them all.
 *
 *   set.views = [view…]  (file key `viewsV1`)    set.viewBlocks = { label: { name, file }, callouts: [{ name, file }…], auto }  (`viewBlocksV1`)
 *   set.pageSetup = { file, name }               one named page setup for every plot of the set (`pageSetupV1`)
 * An older build drops these keys when it reads a file (they are unknown to it).
 *
 *   readViews(list) · readViewBlocks(o) · readPageSetup(o)     clean what a file says (untrusted)
 *   addView(set, v) → { set, view } · updateView(set, id, patch) · removeView(set, id) · viewsOfSheet(set, sheetId)
 *   viewInfo(set, id) → { number, title, scale, sheet } | null    what the fields read (sheet = that sheet's number)
 *   scaleText(s) → "1:50" / "2:1" from a viewport's paper-per-model factor
 *   setViewBlocks(set, o) · setPageSetup(set, o)
 */
// sheetset.js reads and writes these keys, so this file does not import it back: a small walk of its own.
function allSheets(set) {
  const out = [];
  const walk = (sheets, subsets) => { for (const s of sheets || []) out.push({ sheet: s }); for (const g of subsets || []) walk(g.sheets, g.subsets); };
  walk(set?.sheets, set?.subsets);
  return out;
}
const findSheet = (set, id) => allSheets(set).find((x) => x.sheet.id === id)?.sheet || null;

const LIM = { views: 4000, callouts: 8, text: 255 };
const clone = (o) => JSON.parse(JSON.stringify(o));
const text = (v, max = LIM.text) => (typeof v === 'string' || typeof v === 'number' ? String(v).replace(/[\u0000-\u001f\u007f]+/g, ' ').trim().slice(0, max) : '');
const ID = /^[A-Za-z0-9_-]{1,40}$/;
const KEY = /^[A-Za-z0-9._-]{1,40}$/;
const BLOCK = /^[^\u0000-\u001f<>/\\":;?*|=`]{1,255}$/;

export const STARTER_LABEL = 'CC_VIEWLABEL';
export const STARTER_CALLOUTS = ['CC_CALLOUT', 'CC_CALLOUT_ARROW'];

/** A viewport's paper-per-model factor as the scale it shows ("1:50", "2:1"). */
export function scaleText(s) {
  if (!(s > 0) || !Number.isFinite(s)) return '';
  const f = (v) => String(Number(v.toPrecision(6)));
  return s <= 1 ? '1:' + f(1 / s) : f(s) + ':1';
}

export function readViews(list, sheetIds = null) {
  const out = [], seen = new Set();
  for (const v of Array.isArray(list) ? list : []) {
    if (!v || typeof v !== 'object' || out.length >= LIM.views) continue;
    if (!ID.test(v.id || '') || seen.has(v.id) || !ID.test(v.sheet || '') || !KEY.test(v.vp || '')) continue;
    if (sheetIds && !sheetIds.has(v.sheet)) continue;
    seen.add(v.id);
    out.push({ id: v.id, sheet: v.sheet, vp: v.vp, number: text(v.number, 64), title: text(v.title), scale: text(v.scale, 32) });
  }
  return out;
}
const cleanBlock = (b) => { const name = text(b?.name); return name && BLOCK.test(name) ? { name, file: text(b?.file, 1024).replace(/\\/g, '/') } : null; };
export function readViewBlocks(o) {
  if (!o || typeof o !== 'object') return null;
  const label = cleanBlock(o.label), callouts = (Array.isArray(o.callouts) ? o.callouts : []).map(cleanBlock).filter(Boolean).slice(0, LIM.callouts);
  if (!label && !callouts.length) return null;
  return { label, callouts, auto: !!o.auto };
}
export function readPageSetup(o) {
  const name = text(o?.name);
  return name ? { file: text(o.file, 1024).replace(/\\/g, '/'), name } : null;
}

export const viewsOf = (set) => (Array.isArray(set?.views) ? set.views : []);
export const viewsOfSheet = (set, sheetId) => viewsOf(set).filter((v) => v.sheet === sheetId);
export const findView = (set, id) => viewsOf(set).find((v) => v.id === id) || null;

/** A view for a viewport of a sheet → { set, view }. */
export function addView(set, { sheet, vp, number = '', title = '', scale = '' }) {
  const n = clone(set);
  n.views = viewsOf(n);
  let k = n.views.length + 1, id;
  do id = 'v' + k++; while (n.views.some((v) => v.id === id));
  const view = { id, sheet, vp, number: text(number, 64), title: text(title), scale: text(scale, 32) };
  n.views.push(view);
  return { set: n, view };
}
export function updateView(set, id, patch) {
  const n = clone(set);
  const v = viewsOf(n).find((x) => x.id === id);
  if (!v) return set;
  for (const k of ['number', 'title', 'scale']) if (k in patch) v[k] = text(patch[k], k === 'number' ? 64 : k === 'scale' ? 32 : LIM.text);
  return n;
}
export function removeView(set, id) {
  const n = clone(set);
  n.views = viewsOf(n).filter((v) => v.id !== id);
  if (!n.views.length) delete n.views;
  return n;
}
/** The view with the viewports it cannot find any more taken out (`gone` = the keys that are in the drawing no more, per sheet id). */
export function dropViews(set, ids) {
  const want = new Set(ids);
  const n = clone(set);
  n.views = viewsOf(n).filter((v) => !want.has(v.id));
  if (!n.views.length) delete n.views;
  return n;
}

/** What a view field reads: the view's number, title, scale and the number of its sheet; null when the view or its sheet is gone. */
export function viewInfo(set, id) {
  const v = findView(set, id);
  if (!v) return null;
  const s = findSheet(set, v.sheet);
  if (!s) return null;
  return { number: v.number, title: v.title, scale: v.scale, sheet: s.number || '' };
}

export function setViewBlocks(set, o) {
  const n = clone(set), b = readViewBlocks(o);
  if (b) n.viewBlocks = b; else delete n.viewBlocks;
  return n;
}
export function setPageSetup(set, o) {
  const n = clone(set), p = readPageSetup(o);
  if (p) n.pageSetup = p; else delete n.pageSetup;
  return n;
}
/** The sheets of the set that have views (for the panel's list). */
export const sheetsWithViews = (set) => allSheets(set).filter((x) => viewsOfSheet(set, x.sheet.id).length);
