/* SPDX-License-Identifier: Apache-2.0 */
/* i18n-ignore-file — data rules only; the words a person sees are in selsets-cmd.js and selsets-ui.js. */
/**
 * selsets-file.js — what saved Quick select filters and selection sets keep with the drawing besides the objects themselves.
 * DOM-free; no import of doc.js (doc.js imports this).
 *
 *   doc.meta.selFilters  [{ name, apply: 'all' | 'sel', type, prop, op, value, exclude }]
 *   doc.meta.selSets     [name]   the sets, in the order made (so a set whose objects were all erased stays listed)
 * Which objects are in a set rides on the objects (selsets.js, xdata CADCRAFT_SELSET).
 *
 * In the file this is kept as tables-file.js keeps its lists: an unused block CADCRAFT_SELECTION whose POINTs carry one JSON
 * text as CADCRAFT xdata strings ("CCSEL:<n>:<part>", ASCII only), so DWG and DXF both keep it.
 */
export const SELSETS_BLOCK = 'CADCRAFT_SELECTION';
export const isSelsetsBlock = (name) => String(name || '').toUpperCase() === SELSETS_BLOCK;
export const NAME_MAX = 64, MAX_ITEMS = 500;
const PAYLOAD = 'cadcraft-selection', CHUNK = 200, PER_POINT = 40, MAX_TEXT = 2_000_000;
const OPS = ['=', '<>', '>', '<', '*', 'all'];

/** A filter's or set's name: no control characters, single spaces, at most NAME_MAX. '' = no name. */
export const cleanSelName = (v) => String(v ?? '').replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, NAME_MAX).trim();

/** One filter, or null when it cannot be run as it stands. */
export function cleanFilter(f) {
  const name = cleanSelName(f?.name);
  const op = f?.op;
  if (!name || !OPS.includes(op)) return null;
  const word = (v) => (typeof v === 'string' && /^[a-z0-9_]{1,32}$/i.test(v) ? v : '');
  const type = word(f.type) || 'any', prop = word(f.prop);
  if (!prop && op !== 'all') return null;
  let value = null;
  if (op !== 'all') {
    if (typeof f.value === 'number') { if (!Number.isFinite(f.value)) return null; value = f.value; }
    else if (typeof f.value === 'string') value = f.value.slice(0, 1000);
  }
  return { name, apply: f.apply === 'sel' ? 'sel' : 'all', type, prop, op, value, exclude: !!f.exclude };
}
const unique = (list, nameOf) => {
  const seen = new Set();
  return list.filter((x) => { if (!x) return false; const k = nameOf(x).toLowerCase(); if (!k || seen.has(k)) return false; seen.add(k); return true; });
};
export const cleanFilters = (v) => unique((Array.isArray(v) ? v : []).slice(0, MAX_ITEMS).map(cleanFilter), (f) => f.name);
export const cleanSetNames = (v) => unique((Array.isArray(v) ? v : []).slice(0, MAX_ITEMS).map(cleanSelName), (n) => n);

/** One POINT's strings each, or null when the drawing has nothing of this to keep. */
export function selsetsPayload(doc) {
  const filters = cleanFilters(doc?.meta?.selFilters), sets = cleanSetNames(doc?.meta?.selSets);
  if (!filters.length && !sets.length) return null;
  const json = JSON.stringify({ format: PAYLOAD, version: 1, filters, sets })
    .replace(/[^\x20-\x7e]/g, (c) => '\\u' + c.charCodeAt(0).toString(16).padStart(4, '0')).replace(/ (?= )|(?<= ) /g, '\\u0020');
  if (json.length > MAX_TEXT) return null;
  const parts = [];
  for (let i = 0; i < json.length;) {
    let end = Math.min(json.length, i + CHUNK);
    while (end < json.length && end > i + 1 && (json[end - 1] === ' ' || json[end] === ' ')) end--;   // a DXF reader trims a string's spaces
    parts.push('CCSEL:' + (parts.length + 1) + ':' + json.slice(i, end));
    i = end;
  }
  const out = [];
  for (let i = 0; i < parts.length; i += PER_POINT) out.push(parts.slice(i, i + PER_POINT));
  return out;
}
/** ents = [{ cc: [string…] }] (each POINT's CADCRAFT strings) → { filters, sets } | null */
export function selsetsFromPayload(ents) {
  const parts = [];
  for (const e of ents || []) for (const s of e?.cc || []) { const m = /^CCSEL:(\d{1,7}):(.*)$/s.exec(String(s ?? '')); if (m) parts.push([+m[1], m[2]]); }
  if (!parts.length) return null;
  parts.sort((a, b) => a[0] - b[0]);
  const json = parts.map((p) => p[1]).join('');
  if (json.length > MAX_TEXT) return null;
  try {
    const o = JSON.parse(json);
    if (!o || o.format !== PAYLOAD || o.version !== 1) return null;
    return { filters: cleanFilters(o.filters), sets: cleanSetNames(o.sets) };
  } catch { return null; }
}
/** doc.load: what the file's block said, else what the drawing's own meta already holds (the browser copy). Untrusted. */
export function applySelsetsData(doc, data) {
  const filters = cleanFilters(data?.filters ?? doc.meta.selFilters), sets = cleanSetNames(data?.sets ?? doc.meta.selSets);
  delete doc.meta.selFilters; delete doc.meta.selSets;
  if (filters.length) doc.meta.selFilters = filters;
  if (sets.length) doc.meta.selSets = sets;
}
