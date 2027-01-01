/* SPDX-License-Identifier: Apache-2.0 */
/**
 * records.js — the records of the drawing's tables as objects of a LISP routine (host-cad.js): what tblobjname gives can be read with entget, a layer
 * and a text style changed with entmod, a block walked with entnext, and a layer, a text style or a linetype made with entmake. No DOM.
 *
 * The name of a record is 'T:<table>:<its name>' (tblobjname). Groups are [code, value]; a whole number is { i } (dxflist.js I).
 */
import { I, ownName } from './dxflist.js';
import { findName as findTextStyle, modifyStyle } from '../textstyles.js';
import { linetypeNames, LINEWEIGHTS } from '../linetypes.js';

const num = (v) => (v && typeof v === 'object' && 'i' in v ? v.i : v);
const key = (s) => String(s).toLowerCase();
const linetypeOf = (doc, name) => linetypeNames(doc).find((n) => key(n) === key(name)) ?? null;
const goodName = (n) => typeof n === 'string' && n.trim() === n && n !== '' && n.length <= 255 && !/[<>/\\":;?*|,=`\u0000-\u001f]/.test(n);
/** Group 370 → mm (-3 = the default); undefined = not one of the standard lineweights. */
const weightOf = (n) => (n === -3 || n === -2 || n === -1 ? -3 : LINEWEIGHTS.find((w) => Math.round(w * 100) === n));
const MAX_DASHES = 64;   // as a file's linetypes (doc.js load)
/* i18n-ignore-start: error codes the LISP side turns into nil */
const bad = (error) => ({ error });
/* i18n-ignore-end */

/** 'T:LAYER:Walls' → { table, name }; null for anything else. */
export function tableRecordOf(id) {
  const m = typeof id === 'string' ? /^T:([^:]+):([\s\S]+)$/.exec(id) : null;
  return m ? { table: m[1], name: m[2] } : null;
}

const CLASS = { LAYER: 'AcDbLayerTableRecord', LTYPE: 'AcDbLinetypeTableRecord', STYLE: 'AcDbTextStyleTableRecord', DIMSTYLE: 'AcDbDimStyleTableRecord', VIEW: 'AcDbViewTableRecord', UCS: 'AcDbUCSTableRecord',
  VPORT: 'AcDbViewportTableRecord', APPID: 'AcDbRegAppTableRecord' };
const hex = (n) => '#' + n.toString(16).padStart(6, '0');
const rgbOf = (c) => (typeof c === 'string' && /^#[0-9a-f]{6}$/i.test(c) ? parseInt(c.slice(1), 16) : null);

/** entget of a record: `pairs` = what tblsearch gives for it, with its entity name, its class and a layer's true color. */
export function recordPairs(doc, rec, id, pairs) {
  const head = rec.table === 'BLOCK' ? [[100, 'AcDbEntity'], [8, '0'], [100, 'AcDbBlockBegin']] : [[100, 'AcDbSymbolTableRecord'], [100, CLASS[rec.table] || 'AcDbSymbolTableRecord']];
  const out = [[-1, { e: id }], pairs[0], ...head, ...pairs.slice(1)];
  const rgb = rec.table === 'LAYER' ? rgbOf(doc.layers.get(rec.name)?.color) : null;
  if (rgb !== null) out.splice(out.findIndex(([c]) => c === 62) + 1, 0, [420, I(rgb)]);
  return out;
}

/** The first object in a block (entnext of its record), or null. */
export const firstIn = (doc, rec) => (rec.table === 'BLOCK' && doc.blocks.get(rec.name)?.entities.length ? 'b:' + rec.name + ':0' : null);

/** entmod of a record: only the groups that differ from `now` (recordPairs) are applied; one that cannot be is refused, and nothing is changed. → true | { name: a layer's new name } | { error } */
export function modRecord(doc, rec, pairs, now) {
  const was = (c) => num(now.find(([k]) => k === c)?.[1]), is = (c) => num(pairs.find(([k]) => k === c)?.[1]);
  const changed = (c) => is(c) !== undefined && is(c) !== was(c);
  const can = { LAYER: [2, 6, 62, 70, 290, 370, 420], STYLE: [2, 3, 4, 40, 41, 42, 50] }[rec.table];
  if (can && pairs.some(([c]) => c > 0 && c !== 100 && !can.includes(c) && changed(c))) return bad('group');
  if (rec.table === 'LAYER') return modLayer(doc, rec.name, changed, is, was);
  if (rec.table === 'STYLE') return modTextStyle(doc, rec.name, changed, is);
  const plain = (list) => JSON.stringify(list.filter(([c]) => c > 0 && c !== 100).map(([c, v]) => [c, num(v)]));
  return plain(pairs) === plain(now) ? true : bad('record');   // the other tables cannot be changed yet
}

function modLayer(doc, name, changed, is, was) {
  const l = doc.layers.get(name), patch = {};
  if (!l) return bad('not found');
  if (changed(62)) {
    const c = is(62);
    if (!Number.isInteger(c) || c === 0 || Math.abs(c) > 255) return bad('color');
    if (Math.abs(c) !== Math.abs(was(62))) patch.color = Math.abs(c);
    patch.on = c > 0;
  }
  if (was(420) !== undefined && is(420) === undefined && Number.isInteger(is(62)) && is(62) !== 0) patch.color = Math.abs(is(62));   // the true color was taken out of the list
  if (changed(420)) { const c = is(420); if (!Number.isInteger(c) || c < 0 || c > 0xffffff) return bad('color'); patch.color = hex(c); }
  if (changed(70)) {
    const f = is(70);
    if (!Number.isInteger(f)) return bad('flags');
    patch.frozen = !!(f & 1); patch.locked = !!(f & 4);
    if (patch.frozen && doc.current.layer === name) return bad('current');
  }
  if (changed(6)) { const lt = linetypeOf(doc, is(6)); if (lt === null) return bad('linetype'); patch.linetype = lt; }
  if (changed(290)) patch.plot = is(290) !== 0;
  if (changed(370)) { const w = weightOf(is(370)); if (w === undefined) return bad('lineweight'); patch.lineweight = w; }
  if (changed(2)) {
    const to = is(2), other = goodName(to) ? ownName(doc.layers, to) : null;
    if (name === '0' || !goodName(to) || (other !== null && other !== name)) return bad('name');
    patch.name = to;
  }
  if (Object.keys(patch).length) doc.setLayer(name, patch);
  return patch.name ? { name: patch.name } : true;
}

/** entmake of a LAYER: makes it, or sets one the drawing has. A linetype or lineweight there is none of is left out. → { record } | { error } */
export function makeLayer(doc, pairs) {
  const get = (c) => num(pairs.find(([k]) => k === c)?.[1]), given = get(2);
  if (typeof given !== 'string' || !given) return bad('layer name');
  const name = ownName(doc.layers, given) ?? given, color = get(62) ?? 7, flags = get(70) ?? 0, rgb = get(420), weight = weightOf(get(370)), linetype = get(6) === undefined ? null : linetypeOf(doc, get(6));
  doc.setLayer(name, { color: Number.isInteger(rgb) && rgb >= 0 && rgb <= 0xffffff ? hex(rgb) : Math.abs(color) || 7, on: color >= 0, frozen: !!(flags & 1), locked: !!(flags & 4),
    ...(linetype !== null ? { linetype } : {}), ...(get(290) !== undefined ? { plot: get(290) !== 0 } : {}), ...(weight !== undefined ? { lineweight: weight } : {}) });
  return { record: 'T:LAYER:' + name };
}

const STYLE_FIELDS = { 40: 'h', 41: 'wf', 50: 'obl', 3: 'font', 4: 'big' };
/** What a text style can have (textstyles.js): a height from 0, a width factor of 0.1 to 10, a slant up to 85 degrees. */
const fits = { h: (v) => v >= 0, wf: (v) => v >= 0.1 && v <= 10, obl: (v) => Math.abs(v) <= (85 * Math.PI) / 180 };
const fitsStyle = (f, v) => (f in fits ? typeof v === 'number' && Number.isFinite(v) && fits[f](v) : typeof v === 'string');
function modTextStyle(doc, name, changed, is) {
  if (changed(2)) return bad('name');
  const patch = {};
  for (const [c, f] of Object.entries(STYLE_FIELDS)) if (changed(+c)) { if (!fitsStyle(f, is(+c))) return bad('value'); patch[f] = is(+c); }
  if (!Object.keys(patch).length) return true;
  setTextStyle(doc, name, patch);
  return true;
}

/** Change a text style; its big font (an older Asian font beside the first) stays unless the patch names one. */
function setTextStyle(doc, name, { big = doc.textStyles.get(name)?.big, ...patch }) {
  doc.change('STYLE', () => {
    modifyStyle(doc, name, patch);
    const { big: _, ...now } = doc.textStyles.get(name);
    doc.setStyle('textStyles', name, { ...now, ...(big ? { big: String(big).slice(0, 255) } : {}) });
  });
}

/** entmake of a STYLE or LTYPE record → { record: its entity name } | { error }. A name the drawing has is refused, and the record stays as it is. */
export function makeRecord(doc, type, pairs) {
  const get = (c) => num(pairs.find(([k]) => k === c)?.[1]), name = get(2), flags = get(70) || 0;
  if (!goodName(name)) return bad('name');
  if (type === 'STYLE') {
    if (flags & 5 || get(71)) return bad('kind');   // a shape file, or text written downwards, backwards or upside down
    if (findTextStyle(doc, name) !== null) return bad('exists');
    const number = (c, d) => get(c) ?? d;
    if (Object.entries(STYLE_FIELDS).some(([c, f]) => get(+c) !== undefined && !fitsStyle(f, get(+c)))) return bad('value');
    doc.change('ENTMAKE', () => {
      doc.setStyle('textStyles', name, { font: '', h: 0, wf: 1, obl: 0 });
      setTextStyle(doc, name, { h: number(40, 0), wf: number(41, 1), obl: number(50, 0), font: String(get(3) ?? ''), big: get(4) });
    });
  } else {
    if (/^(continuous|bylayer|byblock)$/i.test(name) || ownName(doc.linetypes, name) !== null) return bad('exists');
    if (pairs.some(([c, v]) => c === 74 && num(v) !== 0)) return bad('shapes');   // dashes with shapes or texts in them need a shape file
    const pattern = pairs.filter(([c]) => c === 49).map(([, v]) => num(v));
    if (pattern.length > MAX_DASHES || !pattern.every((x) => typeof x === 'number' && Number.isFinite(x)) || (pattern.length && !pattern.some((x) => x !== 0))) return bad('pattern');
    doc.change('ENTMAKE', () => doc.setStyle('linetypes', name, { name, description: String(get(3) ?? '').slice(0, 255), pattern }));
  }
  return { record: 'T:' + type + ':' + name };
}
