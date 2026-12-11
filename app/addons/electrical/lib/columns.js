/* SPDX-License-Identifier: Apache-2.0 */
/**
 * columns.js — a person's own choice of columns for each list (MW.250). DOM-free.
 *
 * A column set is { <list>: [ { key, show?: false, label?, width? }, … ] } in the order the person wants. A list that is not
 * named keeps our columns. `width` is in characters (absent = fitted to the cells); `label` is the person's own heading (absent =
 * ours, in the app's language). It is kept in the drawing, as data on a sheet frame, and saved to or read from a small JSON file:
 *   { "format": "cadcraft-electrical-columns", "version": 1, "lists": { … } }
 * A file is a person's input: every name in it must be one we know, or the whole file is refused with a message that says which.
 * `defaults` is a Map list → our columns [{ key, label, … }] (reports.js listColumns).
 */

import { t } from './text.js';

export const FORMAT = 'cadcraft-electrical-columns';
export const VERSION = 1;
export const MAX_LABEL = 60;
export const MIN_WIDTH = 3;
export const MAX_WIDTH = 120;
export const MAX_FILE = 100000;
/** What fits in a frame's add-on data (the host keeps 12,000 characters), with room for the add-on's other setting there. */
export const MAX_STORED = 10000;
const KEY = 'cols';

const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
const plain = (o) => !!o && typeof o === 'object' && !Array.isArray(o);
export const cleanLabel = (s) => String(s ?? '').replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, MAX_LABEL);
export const cleanWidth = (w) => (Number.isFinite(w) && w > 0 ? Math.max(MIN_WIDTH, Math.min(MAX_WIDTH, Math.round(w))) : 0);

/** Every column of a list in the set's order: [{ key, show, label ('' = ours), width (0 = fitted), ours }]. */
export function columnChoice(defs, entries) {
  const byKey = new Map(defs.map((c) => [c.key, c]));
  const out = [];
  for (const x of entries || []) {
    const c = byKey.get(x.key);
    if (!c) continue;
    byKey.delete(x.key);
    out.push({ key: c.key, show: x.show !== false, label: cleanLabel(x.label), width: cleanWidth(x.width), ours: c.label });
  }
  for (const c of byKey.values()) out.push({ key: c.key, show: true, label: '', width: 0, ours: c.label });   // a column the set does not name comes last
  return out;
}

/** A choice (from columnChoice) → the entries to keep, or null when it is simply ours. */
export function entriesOf(defs, choice) {
  const out = choice.map((c) => ({ key: c.key, ...(c.show ? {} : { show: false }), ...(cleanLabel(c.label) && cleanLabel(c.label) !== c.ours ? { label: cleanLabel(c.label) } : {}), ...(cleanWidth(c.width) ? { width: cleanWidth(c.width) } : {}) }));
  const same = out.length === defs.length && out.every((x, i) => x.key === defs[i].key && Object.keys(x).length === 1);
  return same ? null : out;
}

/** A report (with `id`) with its columns as the set says. Rows that show nothing in the chosen columns are left out. */
export function applyColumns(report, set) {
  const entries = report && set && own(set, report.id) ? set[report.id] : null;
  if (!entries) return report;
  const byKey = new Map(report.columns.map((c) => [c.key, c]));
  const columns = columnChoice(report.columns, entries).filter((c) => c.show)
    .map((c) => ({ ...byKey.get(c.key), ...(c.label ? { label: c.label } : {}), ...(c.width ? { width: c.width } : {}) }));
  if (!columns.length) return report;
  return { ...report, columns, rows: report.rows.filter((r) => columns.some((c) => String(r[c.key] ?? '') !== '')) };
}

class Refused extends Error {
  constructor(key, vars) { super(key); this.key = key; this.vars = vars || {}; }
}
const only = (obj, allowed, where) => { for (const k of Object.keys(obj)) if (!allowed.includes(k)) throw new Refused('columns.bad.key', { key: cleanLabel(k), where }); };

function checkLists(lists, defaults) {
  if (!plain(lists)) throw new Refused('columns.bad.shape');
  const set = {};
  for (const id of Object.keys(lists)) {
    const defs = defaults.get(id);
    if (!defs) throw new Refused('columns.bad.list', { list: cleanLabel(id) });
    const arr = lists[id];
    if (!Array.isArray(arr) || arr.length > defs.length) throw new Refused('columns.bad.shape');
    const seen = new Set();
    for (const x of arr) {
      if (!plain(x)) throw new Refused('columns.bad.shape');
      only(x, ['key', 'show', 'label', 'width'], id);
      if (!defs.some((c) => c.key === x.key)) throw new Refused('columns.bad.column', { column: cleanLabel(x.key), list: id });
      if (seen.has(x.key)) throw new Refused('columns.bad.twice', { column: x.key, list: id });
      seen.add(x.key);
      if (own(x, 'show') && typeof x.show !== 'boolean') throw new Refused('columns.bad.value', { key: 'show', list: id });
      if (own(x, 'label') && typeof x.label !== 'string') throw new Refused('columns.bad.value', { key: 'label', list: id });
      if (own(x, 'width') && !(typeof x.width === 'number' && Number.isFinite(x.width) && x.width >= 0)) throw new Refused('columns.bad.value', { key: 'width', list: id });
    }
    const choice = columnChoice(defs, arr);
    if (!choice.some((c) => c.show)) throw new Refused('columns.bad.none', { list: id });
    const entries = entriesOf(defs, choice);
    if (entries) set[id] = entries;
  }
  return set;
}

/** Text of a column file → { ok: true, set } or { ok: false, message }. */
export function readColumnsFile(text, defaults) {
  try {
    if (String(text).length > MAX_FILE) throw new Refused('columns.bad.big');
    let o;
    try { o = JSON.parse(String(text).replace(/^﻿/, '')); } catch { throw new Refused('columns.bad.json'); }
    if (!plain(o) || o.format !== FORMAT) throw new Refused('columns.bad.format');
    if (o.version !== VERSION) throw new Refused('columns.bad.version', { version: cleanLabel(o.version) });
    only(o, ['format', 'version', 'lists'], 'file');
    return { ok: true, set: checkLists(o.lists, defaults) };
  } catch (err) {
    if (!(err instanceof Refused)) throw err;
    return { ok: false, message: t(err.key, err.vars) };
  }
}

export const columnsFile = (set) => JSON.stringify({ format: FORMAT, version: VERSION, lists: set || {} }, null, 1) + '\n';

/** The set kept in the drawing (an entry this version does not know is passed over), or null when none is kept. */
export function storedColumns(model, io, defaults) {
  for (const s of model.sheets) {
    const d = s.frame ? io.get(s.frame) : null;
    if (!d || !plain(d[KEY])) continue;
    const set = {};
    for (const [id, arr] of Object.entries(d[KEY])) {
      const defs = defaults.get(id);
      if (!defs || !Array.isArray(arr)) continue;
      const entries = entriesOf(defs, columnChoice(defs, arr.filter(plain)));
      if (entries) set[id] = entries;
    }
    return set;
  }
  return null;
}

/** Keep a set in the drawing (inside a change). → false when there is no sheet frame to keep it on, or it is too large. */
export function writeColumns(doc, model, io, set) {
  if (JSON.stringify(set).length > MAX_STORED) return false;
  const framed = model.sheets.filter((s) => s.frame);
  const sh = framed.find((s) => io.get(s.frame)?.[KEY]) || framed.find((s) => s.attrs.SHTYPE !== 'cover') || framed[0];
  if (!sh) return false;
  const e = sh.space.map.get(sh.frame.id) || sh.frame;
  const next = { ...(io.get(e) || {}) };
  if (Object.keys(set).length) next[KEY] = set; else delete next[KEY];
  doc.update(e.id, io.set(e, Object.keys(next).length ? next : null), sh.space.map);
  return true;
}
