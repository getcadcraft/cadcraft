/* SPDX-License-Identifier: Apache-2.0 */
/**
 * records.js — the records of the drawing's tables as objects of a LISP routine (host-cad.js): what tblobjname gives can be read with entget, a layer
 * and a text style changed with entmod, a block walked with entnext, and a text style or a linetype made with entmake. No DOM.
 *
 * The name of a record is 'T:<table>:<its name>' (tblobjname). Groups are [code, value]; a whole number is { i } (dxflist.js I).
 */
import { I } from './dxflist.js';
import { findName as findTextStyle, modifyStyle } from '../textstyles.js';
import { linetypeNames } from '../linetypes.js';

const num = (v) => (v && typeof v === 'object' && 'i' in v ? v.i : v);
const key = (s) => String(s).toLowerCase();
const named = (names, name) => { for (const n of names) if (key(n) === key(name)) return n; return null; };
const goodName = (n) => typeof n === 'string' && n.trim() === n && n !== '' && n.length <= 255 && !/[<>/\\":;?*|,=`\u0000-\u001f]/.test(n);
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
const aci = (c) => (typeof c === 'string' && /^#[0-9a-f]{6}$/i.test(c) ? parseInt(c.slice(1), 16) : null);

/** entget of a record: `pairs` = what tblsearch gives for it, with its entity name, its class and a layer's true color. */
export function recordPairs(doc, rec, id, pairs) {
  const head = rec.table === 'BLOCK' ? [[100, 'AcDbEntity'], [8, '0'], [100, 'AcDbBlockBegin']] : [[100, 'AcDbSymbolTableRecord'], [100, CLASS[rec.table] || 'AcDbSymbolTableRecord']];
  const out = [[-1, { e: id }], pairs[0], ...head, ...pairs.slice(1)];
  const rgb = rec.table === 'LAYER' ? aci(doc.layers.get(rec.name)?.color) : null;
  if (rgb !== null) out.splice(out.findIndex(([c]) => c === 62) + 1, 0, [420, I(rgb)]);
  return out;
}

/** The first object in a block (entnext of its record), or null. */
export const firstIn = (doc, rec) => (rec.table === 'BLOCK' && doc.blocks.get(rec.name)?.entities.length ? 'b:' + rec.name + ':0' : null);

/** entmod of a record: only the groups that differ from `now` (recordPairs) are applied. → true | { error } */
export function modRecord(doc, rec, pairs, now) {
  const was = (c) => num(now.find(([k]) => k === c)?.[1]), is = (c) => num(pairs.find(([k]) => k === c)?.[1]);
  const changed = (c) => is(c) !== undefined && is(c) !== was(c);
  if (rec.table === 'LAYER') return modLayer(doc, rec.name, changed, is, was);
  if (rec.table === 'STYLE') return modTextStyle(doc, rec.name, changed, is);
  return pairs.some(([c]) => c > 0 && c !== 100 && changed(c)) ? bad('record') : true;   // the other tables: nothing to change yet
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
  if (changed(420)) { const c = is(420); if (!Number.isInteger(c) || c < 0 || c > 0xffffff) return bad('color'); patch.color = '#' + c.toString(16).padStart(6, '0'); }
  if (changed(70)) {
    const f = is(70);
    if (!Number.isInteger(f)) return bad('flags');
    patch.frozen = !!(f & 1); patch.locked = !!(f & 4);
    if (patch.frozen && doc.current.layer === name) return bad('current');
  }
  if (changed(6)) { const lt = named(linetypeNames(doc), is(6)); if (lt === null) return bad('linetype'); patch.linetype = lt; }
  if (changed(290)) patch.plot = is(290) !== 0;
  if (changed(370)) { const w = is(370); if (!Number.isInteger(w)) return bad('lineweight'); patch.lineweight = w < 0 ? -3 : w / 100; }
  if (changed(2)) {
    const to = is(2), other = named(doc.layers.keys(), to);
    if (name === '0' || !goodName(to) || (other !== null && other !== name)) return bad('name');
    patch.name = to;
  }
  if (Object.keys(patch).length) doc.setLayer(name, patch);
  return true;
}

const STYLE_FIELDS = { 40: 'h', 41: 'wf', 50: 'obl', 3: 'font' };
function modTextStyle(doc, name, changed, is) {
  if (changed(2)) return bad('name');
  const patch = {};
  for (const [c, f] of Object.entries(STYLE_FIELDS)) if (changed(+c)) { const v = is(+c); if (typeof v !== (f === 'font' ? 'string' : 'number')) return bad('value'); patch[f] = v; }
  if (!Object.keys(patch).length) return true;
  const r = modifyStyle(doc, name, patch);
  return r.error ? r : true;
}

/** entmake of a STYLE or LTYPE record → { record: its entity name } | { error }. A name the drawing has is refused, and the record stays as it is. */
export function makeRecord(doc, type, pairs) {
  const get = (c) => num(pairs.find(([k]) => k === c)?.[1]), name = get(2), flags = get(70) || 0;
  if (!goodName(name)) return bad('name');
  if (type === 'STYLE') {
    if (flags & 1) return bad('shape file');
    if (findTextStyle(doc, name) !== null) return bad('exists');
    const number = (c, d) => (typeof get(c) === 'number' ? get(c) : d), big = get(4);
    doc.change('ENTMAKE', () => {
      doc.setStyle('textStyles', name, { font: '', h: 0, wf: 1, obl: 0, ...(typeof big === 'string' && big ? { big: big.slice(0, 255) } : {}) });
      modifyStyle(doc, name, { h: number(40, 0), wf: number(41, 1), obl: number(50, 0), font: String(get(3) ?? '') });
    });
  } else {
    if (named([...linetypeNames({ linetypes: doc.linetypes }), 'ByLayer', 'ByBlock'].filter((n) => !isStandardOnly(doc, n)), name) !== null) return bad('exists');
    if (pairs.some(([c, v]) => c === 74 && num(v) !== 0)) return bad('shapes');   // dashes with shapes or texts in them need a shape file
    const pattern = pairs.filter(([c]) => c === 49).map(([, v]) => num(v));
    if (pattern.length > MAX_DASHES || !pattern.every((x) => typeof x === 'number' && Number.isFinite(x)) || (pattern.length && !pattern.some((x) => x !== 0))) return bad('pattern');
    doc.change('ENTMAKE', () => doc.setStyle('linetypes', name, { name, description: String(get(3) ?? '').slice(0, 255), pattern }));
  }
  return { record: 'T:' + type + ':' + name };
}
/** One of the usual linetypes that the drawing itself does not have yet: a routine may bring its own pattern for it. */
const isStandardOnly = (doc, n) => !/^(continuous|bylayer|byblock)$/i.test(n) && named(doc.linetypes.keys(), n) === null;
