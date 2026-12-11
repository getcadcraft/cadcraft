/* SPDX-License-Identifier: Apache-2.0 */
/**
 * catalog.js — a parts catalog kept in the drawing: the maker, part number, order number and description of a device type set
 * once, picked on every device of that type. DOM-free.
 *
 * A catalog is an array of lines { id, type, maker, partNo, orderNo, description, extra: {name: value} }. A device points at a
 * line with its attribute CATALOG (the line's id). The typed MFR, PART, ORDER and DESC stay on the device: they come back when the
 * pick is cleared or the line is deleted. `partOf(device, catalog)` is the one place the lists read the part from.
 * A catalog is kept as data on the sheet frames (`stored` / `shards`), spread over them to stay inside the host's limit.
 * No prices are known here: a column with such a name is plain extra text.
 */

import { devicesByTag } from './devices.js';

export const KEY = 'cat';
export const ATTR = 'CATALOG';
export const MAX_LINES = 600;
export const MAX_TEXT = 200;
export const MAX_DESC = 400;
export const MAX_EXTRA = 12;
export const MAX_FILE = 400000;
/** Characters one frame may carry for the catalog (the host keeps 12,000 per entity, the columns take up to 10,000 of them when set). */
export const FRAME_ROOM = 11500;

const plain = (o) => !!o && typeof o === 'object' && !Array.isArray(o);
const clean = (s, n = MAX_TEXT) => String(s ?? '').replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, n);
/** Case, space and punctuation-insensitive form, for matching and near-duplicates. */
export const norm = (s) => String(s ?? '').toLowerCase().replace(/[\s\-_./]+/g, '');
const same = (a, b) => String(a ?? '').trim().toLowerCase() === String(b ?? '').trim().toLowerCase();
const natural = (a, b) => String(a).localeCompare(String(b), 'en', { numeric: true, sensitivity: 'base' });

/** A line from whatever came in (a file, the drawing): known fields cut to size, extra fields kept, or null when it has no type. */
export function cleanLine(o) {
  if (!plain(o)) return null;
  const type = clean(o.type);
  if (!type) return null;
  const extra = {};
  if (plain(o.extra)) for (const [k, v] of Object.entries(o.extra)) { const name = clean(k, 40); if (name && !(name in extra) && Object.keys(extra).length < MAX_EXTRA) extra[name] = clean(v, MAX_TEXT); }
  return { id: clean(o.id, 20), type, maker: clean(o.maker), partNo: clean(o.partNo), orderNo: clean(o.orderNo), description: clean(o.description, MAX_DESC), extra };
}

const nextId = (cat) => 'c' + (cat.reduce((n, l) => Math.max(n, parseInt(String(l.id).slice(1), 10) || 0), 0) + 1);

/** Make a catalog from lines of unknown quality: bad lines dropped, ids made unique. */
export function sanitize(lines) {
  const out = [], ids = new Set();
  for (const raw of Array.isArray(lines) ? lines : []) {
    const l = cleanLine(raw);
    if (!l || out.length >= MAX_LINES) continue;
    if (!l.id || ids.has(l.id)) l.id = nextId(out.concat([{ id: [...ids].sort(natural).pop() || 'c0' }]));
    ids.add(l.id); out.push(l);
  }
  return out;
}

export const findByType = (cat, type) => (cat || []).find((l) => same(l.type, type)) || null;
export const byId = (cat, id) => (id ? (cat || []).find((l) => l.id === id) || null : null);

/** Lines that match a search word in the type, maker, part number, order number or description (all words must match). */
export function find(cat, query) {
  const words = String(query ?? '').toLowerCase().split(/\s+/).filter(Boolean);
  if (!words.length) return [...(cat || [])];
  return (cat || []).filter((l) => { const hay = [l.type, l.maker, l.partNo, l.orderNo, l.description].join('\u0001').toLowerCase(); return words.every((w) => hay.includes(w)); });
}

/** Add a line. → { ok, cat, line } or { ok: false, key } (err.catalog-type / -dup / -full). */
export function add(cat, fields) {
  const l = cleanLine({ ...fields, id: '' });
  if (!l) return { ok: false, key: 'err.catalog-type' };
  if (findByType(cat, l.type)) return { ok: false, key: 'err.catalog-dup', vars: { type: l.type } };
  if ((cat || []).length >= MAX_LINES) return { ok: false, key: 'err.catalog-full', vars: { n: MAX_LINES } };
  l.id = nextId(cat || []);
  return { ok: true, cat: [...(cat || []), l], line: l };
}

/** Change a line (its type stays unique). → { ok, cat, line } or { ok: false, key }. */
export function edit(cat, id, patch) {
  const old = byId(cat, id);
  if (!old) return { ok: false, key: 'err.catalog-gone' };
  const l = cleanLine({ ...old, ...patch, extra: patch.extra ?? old.extra, id });
  if (!l) return { ok: false, key: 'err.catalog-type' };
  const clash = findByType(cat, l.type);
  if (clash && clash.id !== id) return { ok: false, key: 'err.catalog-dup', vars: { type: l.type } };
  return { ok: true, cat: cat.map((x) => (x.id === id ? l : x)), line: l };
}

export const remove = (cat, id) => (cat || []).filter((l) => l.id !== id);

// ------------------------------------------------------------------------------------------------ the part of a device

/** The part a device (or terminal) stands for: from its catalog line when it has one, else what is typed on it. */
export function partOf(d, cat) {
  const a = d?.attrs || {}, val = (k) => String(a[k] ?? '').trim();
  const line = byId(cat, val(ATTR));
  if (line) return { maker: line.maker, partNo: line.partNo, orderNo: line.orderNo, description: line.description || val('DESC'), fromCatalog: true, line };
  return { maker: val('MFR'), partNo: val('PART'), orderNo: val('ORDER'), description: val('DESC'), fromCatalog: false, line: null };
}

/** Does this part say which part it is (a maker or a part number, typed or from the catalog)? */
export const hasPart = (d, cat) => { const p = partOf(d, cat); return !!(p.maker || p.partNo || p.fromCatalog); };

/** The part of a device that carries its data: a coil, else a device, else a contact (the first that names a part; contactor rule). */
export function sourceOf(g, cat) {
  const parts = [...g.coils, ...g.others, ...g.contacts];
  return parts.find((d) => hasPart(d, cat)) || parts.find((d) => d.role !== 'contact') || null;
}

/** Parts that carry data (terminals one by one, other devices by their designation): [{ part, tag }]. */
function carriers(model) {
  const out = [];
  for (const g of devicesByTag(model).values()) {
    const src = sourceOf(g, []);
    if (!src || src.role === 'terminal') continue;
    out.push({ part: src, group: g, tag: g.fullTag });
  }
  for (const d of model.devices) if (d.role === 'terminal' && !d.rep && d.fullTag) out.push({ part: d, group: null, tag: d.fullTag });
  return out;
}

/** How many devices use each line: Map id → n. */
export function usage(model, cat) {
  const use = new Map((cat || []).map((l) => [l.id, 0]));
  for (const g of devicesByTag(model).values()) {
    const src = sourceOf(g, cat);
    const id = String(src?.attrs?.[ATTR] ?? '').trim();
    if (src && src.role !== 'terminal' && use.has(id)) use.set(id, use.get(id) + 1);
  }
  for (const d of model.devices) { const id = String(d.attrs?.[ATTR] ?? '').trim(); if (d.role === 'terminal' && !d.rep && use.has(id)) use.set(id, use.get(id) + 1); }
  return use;
}

// ------------------------------------------------------------------------------------------------ take over from the drawing

/**
 * One line per group of devices with the same typed maker, part number and order number (blank part: the symbol's type name),
 * and the devices to link. Devices that already have a catalog line are left. A line already in the catalog with the same three
 * values is used, not made twice. → { cat, assign: [{ part, id }], added: [line], near: [{ order, ids: [id…] }] }.
 * near: lines of the whole catalog whose order numbers are the same when case, spaces and dashes are ignored, and that are not
 * one line: for the person to merge.
 */
export function takeOver(model, cat = [], symName = (s) => s) {
  let out = [...cat];
  const added = [], assign = [], byKey = new Map();
  const typed = (d, k) => String(d.attrs?.[k] ?? '').trim();
  const keyOf = (maker, partNo, orderNo) => [maker, partNo, orderNo].join('\u0001');
  for (const l of cat) byKey.set(keyOf(l.maker, l.partNo, l.orderNo), l);
  const list = carriers(model).filter((c) => !byId(cat, typed(c.part, ATTR)));
  list.sort((a, b) => natural(a.tag, b.tag));
  for (const { part } of list) {
    const maker = typed(part, 'MFR'), partNo = typed(part, 'PART'), orderNo = typed(part, 'ORDER');
    const key = keyOf(maker, partNo, orderNo);
    let line = byKey.get(key);
    if (!line) {
      if (out.length >= MAX_LINES) break;
      let type = clean(partNo) || clean(symName(part.sym)) || part.sym || '?';
      if (findByType(out, type) && orderNo) type = clean(type + ' ' + orderNo);
      for (let n = 2; findByType(out, type); n++) type = clean(partNo || symName(part.sym) || '?') + ' ' + n;
      const r = add(out, { type, maker, partNo, orderNo, description: typed(part, 'DESC') });
      if (!r.ok) continue;
      out = r.cat; line = r.line; added.push(line); byKey.set(key, line);
    }
    assign.push({ part, id: line.id });
  }
  return { cat: out, assign, added, near: nearDuplicates(out) };
}

/** Lines whose order numbers match when case, spaces and dashes are ignored: [{ order, ids }] (only where there are two or more lines). */
export function nearDuplicates(cat) {
  const by = new Map();
  for (const l of cat || []) { const n = norm(l.orderNo); if (!n) continue; if (!by.has(n)) by.set(n, []); by.get(n).push(l); }
  return [...by.values()].filter((ls) => ls.length > 1).map((ls) => ({ order: ls[0].orderNo, ids: ls.map((l) => l.id) }));
}

/** Merge line `from` into `into`: the devices that pointed at `from` are given back for the caller to re-point. → { cat, id }. */
export const merge = (cat, from, into) => ({ cat: remove(cat, from), id: into });

// ------------------------------------------------------------------------------------------------ check

/** → { noPart: [part…], unused: [line…] }. A drawing with an empty catalog has no "no part" findings: the typed parts still stand. */
export function check(model, cat) {
  const use = usage(model, cat);
  const noPart = [];
  if (cat && cat.length) for (const c of carriers(model)) if (!hasPart(c.group ? sourceOf(c.group, cat) : c.part, cat)) noPart.push({ tag: c.tag, part: c.group ? sourceOf(c.group, cat) : c.part });
  return { noPart, unused: cat.filter((l) => !use.get(l.id)) };
}

// ------------------------------------------------------------------------------------------------ CSV

export const CSV_HEAD = ['Type', 'Maker', 'Part number', 'Order number', 'Description'];
const FIELD_OF = new Map(Object.entries({
  type: 'type', typ: 'type', devicetype: 'type',
  maker: 'maker', manufacturer: 'maker', mfr: 'maker', mfg: 'maker', make: 'maker',
  partno: 'partNo', partnumber: 'partNo', part: 'partNo', partnr: 'partNo',
  orderno: 'orderNo', ordernumber: 'orderNo', order: 'orderNo', ordercode: 'orderNo', ordernr: 'orderNo',
  description: 'description', desc: 'description', text: 'description',
}));
const headKey = (s) => String(s ?? '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '');

const cell = (v) => {
  let s = String(v ?? '');
  if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
  return /[",;\r\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
};

/** The catalog as CSV (comma, CRLF; the caller adds the byte order mark). The extra names of all lines follow the five columns. */
export function toCsv(cat) {
  const names = [];
  for (const l of cat || []) for (const k of Object.keys(l.extra || {})) if (!names.includes(k)) names.push(k);
  const rows = [[...CSV_HEAD, ...names], ...(cat || []).map((l) => [l.type, l.maker, l.partNo, l.orderNo, l.description, ...names.map((k) => l.extra?.[k] ?? '')])];
  return rows.map((r) => r.map(cell).join(',')).join('\r\n') + '\r\n';
}

/** Rows of cells from CSV text, with quotes ("" inside), any of CR LF / LF, and the delimiter found in the first line. */
export function parseCsv(text) {
  let s = String(text ?? '');
  if (s.charCodeAt(0) === 0xfeff) s = s.slice(1);
  const first = (() => { let q = false, c = { ',': 0, ';': 0, '\t': 0 }; for (const ch of s) { if (ch === '"') q = !q; else if (!q && (ch === '\n' || ch === '\r')) break; else if (!q && ch in c) c[ch]++; } return c; })();
  const delim = [';', '\t', ','].reduce((best, d) => (first[d] > first[best] ? d : best), ',');
  const rows = [];
  let row = [], cur = '', q = false, any = false;
  const endCell = () => { row.push(cur); cur = ''; };
  const endRow = () => { endCell(); if (row.some((v) => v !== '') || any) rows.push(row); row = []; any = false; };
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (q) { if (ch === '"') { if (s[i + 1] === '"') { cur += '"'; i++; } else q = false; } else cur += ch; continue; }
    if (ch === '"') { q = true; any = true; }
    else if (ch === delim) endCell();
    else if (ch === '\r') { if (s[i + 1] === '\n') i++; endRow(); }
    else if (ch === '\n') endRow();
    else cur += ch;
  }
  if (cur !== '' || row.length) endRow();
  return rows;
}

/**
 * Read CSV into a catalog: the header row names the columns in any order (Type, Maker, Part number, Order number, Description and
 * the usual other spellings); any other column becomes an extra field; a line whose type is already in the catalog updates it.
 * → { ok, cat, added, updated, skipped, extraNames } or { ok: false, key } (err.csv-empty / err.csv-type / err.csv-big).
 */
export function fromCsv(text, cat = []) {
  if (String(text ?? '').length > MAX_FILE) return { ok: false, key: 'err.csv-big' };
  const rows = parseCsv(text);
  if (!rows.length) return { ok: false, key: 'err.csv-empty' };
  const head = rows[0].map((h) => FIELD_OF.get(headKey(h)) || null);
  const typeCol = head.indexOf('type');
  if (typeCol < 0) return { ok: false, key: 'err.csv-type' };
  const seenField = new Set();
  const cols = rows[0].map((h, i) => {
    const f = head[i];
    if (f && !seenField.has(f)) { seenField.add(f); return { field: f }; }
    const name = clean(h, 40);
    return name ? { extra: name } : null;
  });
  let out = [...cat], added = 0, updated = 0, skipped = 0;
  const extraNames = new Set();
  for (const r of rows.slice(1)) {
    const f = { extra: {} };
    cols.forEach((c, i) => {
      if (!c) return;
      let v = r[i] ?? '';
      if (/^'[=+\-@\t\r]/.test(v)) v = v.slice(1);   // our own guard against a spreadsheet formula
      if (c.field) f[c.field] = v; else if (clean(v)) { f.extra[c.extra] = v; extraNames.add(c.extra); }
    });
    if (!clean(f.type)) { skipped++; continue; }
    const old = findByType(out, f.type);
    if (old) { const e = edit(out, old.id, { ...f, extra: { ...old.extra, ...f.extra } }); if (e.ok) { out = e.cat; updated++; } else skipped++; }
    else { const a = add(out, f); if (a.ok) { out = a.cat; added++; } else skipped++; }
  }
  return { ok: true, cat: out, added, updated, skipped, extraNames: [...extraNames] };
}

// ------------------------------------------------------------------------------------------------ kept in the drawing

/** The catalog kept on the sheet frames: lines of every frame that has them, in frame order. `io.get(entity)` gives an entity's data. */
export function stored(model, io) {
  const lines = [];
  let any = false;
  for (const s of model.sheets) {
    const d = s.frame ? io.get(s.frame) : null;
    if (!d || !Array.isArray(d[KEY])) continue;
    any = true;
    lines.push(...d[KEY]);
  }
  return any ? sanitize(lines) : null;
}

/** Split lines over frames with the room each has left: → array (one per room) of lines, or null when they do not fit. */
export function shards(cat, rooms) {
  const out = rooms.map(() => []);
  let i = 0, used = rooms.map(() => 0);
  for (const l of cat) {
    const n = JSON.stringify(l).length + 1;
    while (i < rooms.length && used[i] + n > rooms[i]) i++;
    if (i >= rooms.length) return null;
    out[i].push(l); used[i] += n;
  }
  return out;
}

/** Keep the catalog in the drawing (inside a change). → false when there is no sheet frame to keep it on, or it does not fit. */
export function write(doc, model, io, cat) {
  const frames = model.sheets.filter((s) => s.frame);
  if (!frames.length) return false;
  const datas = frames.map((s) => { const e = s.space.map.get(s.frame.id) || s.frame; const d = { ...(io.get(e) || {}) }; delete d[KEY]; return { e, s, d }; });
  const rooms = datas.map(({ d }) => Math.max(0, FRAME_ROOM - JSON.stringify(d).length - 20));
  const parts = shards(cat, rooms);
  if (!parts) return false;
  datas.forEach(({ e, s, d }, i) => {
    const next = { ...d };
    if (parts[i].length) next[KEY] = parts[i];
    const had = !!io.get(e)?.[KEY];
    if (!parts[i].length && !had) return;
    doc.update(e.id, io.set(e, Object.keys(next).length ? next : null), s.space.map);
  });
  return true;
}

/** A drawing made before the catalog: the symbol's block gets the CATALOG attribute (invisible) so the pick is saved with the file. */
export function ensureAttdef(doc, blockName) {
  const blk = doc?.blocks?.get(blockName);
  if (!blk || !Array.isArray(blk.attdefs) || blk.attdefs.some((x) => x.tag === ATTR)) return;
  const like = blk.attdefs.find((x) => x.tag === 'REP') || blk.attdefs.find((x) => x.tag === 'MFR');
  if (like) blk.attdefs.push({ ...like, tag: ATTR, prompt: ATTR, def: '', invisible: true });
}

/** Point devices at lines (inside a change): [{ part, id }] → ATTR set ('' clears). */
export function link(doc, assign) {
  let n = 0;
  for (const { part, id } of assign) {
    const map = part.space.map, e = map.get(part.id) || part.e;
    if (!e || String(e.attrs?.[ATTR] ?? '') === id) continue;
    ensureAttdef(doc, e.block);
    doc.update(e.id, { ...e, attrs: { ...(e.attrs || {}), [ATTR]: id } }, map);
    n++;
  }
  return n;
}
