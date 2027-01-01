/* SPDX-License-Identifier: Apache-2.0 */
/* i18n-ignore-file — rules only; the words a person sees are in selsets-cmd.js and selsets-ui.js. */
/**
 * selsets.js — saved Quick select filters and named selection sets. DOM-free.
 *
 * A filter is Quick select's rule under a name (doc.meta.selFilters). A set is a name some objects share: each member carries it
 * in extended data, e.xd.CADCRAFT_SELSET = [[1000, name]…], so it follows undo and erase by itself and DXF and DWG keep it as
 * they keep any extended data; the list of names is doc.meta.selSets (selsets-file.js). Copies do not join (setCopyHook).
 * Hide, Show and Isolate are objhide.js's session state: there is no second one here.
 * Every function that changes the drawing must be called inside doc.change (it is then one undo step).
 *
 *   listFilters(doc) · findFilter(doc, name) · saveFilter(doc, filter) · renameFilter(doc, from, to) · deleteFilter(doc, name)
 *   filterSpec(filter, current) → quickSelect's spec · runFilter(doc, filter, current) → Set of ids that can be selected
 *   listSets(doc) → [{ name, ids }] (every space) · findSet(doc, name) → set | null
 *   saveSet(doc, name, ids) → how many members (a set of that name gets exactly these) · renameSet · deleteSet
 *   addToSet(doc, name, ids) → how many were new members, or -1 (no such set) · removeFromSet(doc, name, ids) → how many left, or -1
 *   pickable(doc, set) → ids of the open space that can be selected · here(doc, set) → ids of the open space
 *   outOfReach(doc, set) → { hidden: [ids], off: [ids], locked: [ids] } (open space; each object once)
 */
import { Doc } from './doc.js';
import { quickSelect } from './qselect.js';
import { cleanFilter, cleanFilters, cleanSetNames, cleanSelName, MAX_ITEMS } from './selsets-file.js';

export const APP = 'CADCRAFT_SELSET';
const same = (a, b) => a.toLowerCase() === b.toLowerCase();
const spaces = (doc) => [doc.model, ...doc.layouts.map((l) => l.entities)];

// ---- filters ----
export const listFilters = (doc) => cleanFilters(doc.meta.selFilters);
export const findFilter = (doc, name) => { const n = cleanSelName(name); return listFilters(doc).find((f) => same(f.name, n)) || null; };
const putFilters = (doc, list) => doc.setMeta({ selFilters: list });
/** → the filter kept, or null (no name, a number that is not one, or the list is full). One of the same name is replaced. */
export function saveFilter(doc, filter) {
  const f = cleanFilter(filter);
  if (!f) return null;
  const list = listFilters(doc), i = list.findIndex((x) => same(x.name, f.name));
  if (i >= 0) list[i] = f; else if (list.length >= MAX_ITEMS) return null; else list.push(f);
  putFilters(doc, list);
  return f;
}
/** → true, or false: no such filter, no new name, or another one has it. */
export function renameFilter(doc, from, to) {
  const list = listFilters(doc), name = cleanSelName(to), i = list.findIndex((x) => same(x.name, cleanSelName(from)));
  if (i < 0 || !name || list.some((x, k) => k !== i && same(x.name, name))) return false;
  list[i] = { ...list[i], name };
  putFilters(doc, list);
  return true;
}
export function deleteFilter(doc, name) {
  const list = listFilters(doc), next = list.filter((x) => !same(x.name, cleanSelName(name)));
  if (next.length === list.length) return false;
  putFilters(doc, next);
  return true;
}
export const filterSpec = (f, current = new Set()) => ({ type: f.type, prop: f.prop, op: f.op, value: f.value, exclude: f.exclude, within: f.apply === 'sel' ? current : null, append: false });
export function runFilter(doc, f, current = new Set()) {
  return quickSelect(doc.all().filter((e) => doc.editable(e)), filterSpec(f, current), doc);
}

// ---- sets ----
/** DXF writes characters outside its code page as \U+XXXX in extended data and reads them back as written (as classes.js). */
const unescapeDxf = (v) => String(v ?? '').replace(/\\U\+([0-9A-Fa-f]{4})/g, (m, h) => String.fromCharCode(parseInt(h, 16)));
export function setsOf(e) {
  const rows = e?.xd?.[APP];
  if (!Array.isArray(rows)) return [];
  const out = [];
  for (const r of rows) if (Array.isArray(r) && r[0] === 1000) { const n = cleanSelName(unescapeDxf(r[1])); if (n && !out.some((o) => same(o, n))) out.push(n); }
  return out;
}
function withSets(e, names) {
  const xd = { ...(e.xd || {}) };
  if (names.length) xd[APP] = names.map((n) => [1000, n]); else delete xd[APP];
  const o = { ...e };
  if (Object.keys(xd).length) o.xd = xd; else delete o.xd;
  return o;
}
export function listSets(doc) {
  const by = new Map();   // lower-case name → { name, ids }
  for (const name of cleanSetNames(doc.meta.selSets)) by.set(name.toLowerCase(), { name, ids: [] });
  for (const map of spaces(doc)) {
    for (const e of map.values()) {
      if (!e.xd || !e.xd[APP]) continue;
      for (const n of setsOf(e)) {
        let s = by.get(n.toLowerCase());
        if (!s) by.set(n.toLowerCase(), (s = { name: n, ids: [] }));   // a file whose name list was purged still has its sets
        s.ids.push(e.id);
      }
    }
  }
  return [...by.values()];
}
export const findSet = (doc, name) => { const n = cleanSelName(name); return listSets(doc).find((s) => same(s.name, n)) || null; };

function retag(doc, name, fn) {
  for (const map of spaces(doc)) {
    for (const e of [...map.values()]) {
      const have = setsOf(e);
      if (!have.some((n) => same(n, name))) continue;
      const next = fn(e, have);
      if (next) doc.update(e.id, withSets(e, next), map);
    }
  }
}
export function saveSet(doc, name, ids) {
  const old = findSet(doc, name), n = old ? old.name : cleanSelName(name);
  const keep = new Set([...ids].filter((id) => { const e = doc.get(id); return e && e.type !== 'viewport'; }));
  if (!n || !keep.size || (!old && listSets(doc).length >= MAX_ITEMS)) return 0;
  retag(doc, n, (e, have) => (keep.has(e.id) ? null : have.filter((x) => !same(x, n))));
  for (const id of keep) {
    const e = doc.get(id), have = setsOf(e);
    if (!have.some((x) => same(x, n))) doc.update(id, withSets(e, [...have, n]));
  }
  const names = cleanSetNames(doc.meta.selSets);
  if (!names.some((x) => same(x, n))) doc.setMeta({ selSets: [...names, n] });
  return keep.size;
}
/** Adds objects to a set that exists, without saving it again. → how many joined (already in it or not found do not count), -1: no such set. */
export function addToSet(doc, name, ids) {
  const s = findSet(doc, name);
  if (!s) return -1;
  let n = 0;
  for (const id of new Set(ids)) {
    const e = doc.get(id);
    if (!e || e.type === 'viewport') continue;
    const have = setsOf(e);
    if (have.some((x) => same(x, s.name))) continue;
    doc.update(id, withSets(e, [...have, s.name]));
    n++;
  }
  return n;
}
/** Takes objects out of a set (the set stays, even empty). → how many left it, -1: no such set. */
export function removeFromSet(doc, name, ids) {
  const s = findSet(doc, name);
  if (!s) return -1;
  const drop = new Set(ids);
  let n = 0;
  retag(doc, s.name, (e, have) => { if (!drop.has(e.id)) return null; n++; return have.filter((x) => !same(x, s.name)); });
  return n;
}
export function renameSet(doc, from, to) {
  const s = findSet(doc, from), name = cleanSelName(to);
  if (!s || !name || (!same(s.name, name) && findSet(doc, name))) return false;
  retag(doc, s.name, (e, have) => have.map((x) => (same(x, s.name) ? name : x)));
  const names = cleanSetNames(doc.meta.selSets);
  doc.setMeta({ selSets: names.some((x) => same(x, s.name)) ? names.map((x) => (same(x, s.name) ? name : x)) : [...names, name] });
  return true;
}
export function deleteSet(doc, name) {
  const s = findSet(doc, name);
  if (!s) return false;
  retag(doc, s.name, (e, have) => have.filter((x) => !same(x, s.name)));
  doc.setMeta({ selSets: cleanSetNames(doc.meta.selSets).filter((x) => !same(x, s.name)) });
  return true;
}
export const here = (doc, set) => set.ids.filter((id) => doc.entities.has(id));
export const pickable = (doc, set) => set.ids.filter((id) => { const e = doc.get(id); return e && doc.editable(e); });
export function outOfReach(doc, set) {
  const out = { hidden: [], off: [], locked: [] };
  for (const id of set.ids) {
    const e = doc.get(id);
    if (!e) continue;
    const l = doc.layers.get(e.layer);
    if (doc.orsHidden && doc.orsHidden.has(id)) out.hidden.push(id);
    else if (l && (!l.on || l.frozen)) out.off.push(id);
    else if (!doc.visible(e)) out.hidden.push(id);   // its class or floor is off
    else if (l && l.locked) out.locked.push(id);
  }
  return out;
}

/**
 * Copies do not join: an object ADDED with set names (COPY, ARRAY, MIRROR, paste, explode of a block that held members) loses
 * them, except as many as the same change took away (an object replaced by another, or moved to another space, keeps them).
 */
export function setCopyHook(doc, ops) {
  const freed = new Map();
  for (const op of ops) {
    if (!op.map || !op.before || op.after || !op.before.xd?.[APP]) continue;
    for (const n of setsOf(op.before)) freed.set(n.toLowerCase(), (freed.get(n.toLowerCase()) || 0) + 1);
  }
  for (const op of ops) {
    if (!op.map || op.before || !op.after?.xd?.[APP] || doc.pending?.restored?.has(op.id)) continue;
    if (op.map !== doc.model && !doc.layouts.some((l) => l.entities === op.map)) continue;
    const e = op.map.get(op.id);
    if (!e) continue;
    const have = setsOf(e);
    const keep = have.filter((n) => { const k = n.toLowerCase(), left = freed.get(k) || 0; if (left) freed.set(k, left - 1); return left > 0; });
    if (keep.length !== have.length) doc.update(op.id, withSets(e, keep), op.map);
  }
}
Doc.editHooks.add(setCopyHook);
