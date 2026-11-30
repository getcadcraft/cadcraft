/* SPDX-License-Identifier: Apache-2.0 */
/**
 * layerfilters.js — ORS2.2: saved layer filters by rule. DOM-free. A filter is a name and a rule; the Layers panel and the Layer manager list
 * the layers a chosen filter matches. A rule is looked at again whenever the list is drawn, so a new layer, or a layer whose name or switches
 * change, joins or leaves by itself (a layer group, layergroups.js, is a fixed list instead).
 *
 *   rule { pattern: "WALL*, *-DIM" (names, * and ? wild, comma or semicolon between, case does not matter; "" = any),
 *          color: null (any) | ACI number | '#rrggbb',  linetype: pattern | null,
 *          on, frozen, locked, plot: true | false | null (any) }
 *   cleanRule(r) · cleanFilters(v) · filtersOf(doc) · layerMatches(layer, rule, doc?) · matchingLayers(doc, filterOrName) → [names]
 *   saveFilter(doc, name, rule) · deleteFilter(doc, name) · renameFilter(doc, from, to)   one undo step each; doc.meta.layerFilters
 *   getActive(doc) · setActive(doc, name | null) · onActive(fn) → off      the filter in use now (not saved with the drawing)
 * Saved with the drawing in CadCraft's own record (the classes block, classes-file.js): other programs' layer-filter records are not
 * read or written.
 */

const CTRL = /[\u0000-\u001f\u007f]/g, MAX = 200;
const nameOf = (s) => String(s ?? '').replace(CTRL, '').trim().slice(0, 64);
const tri = (v) => (v === true || v === false ? v : null);

/** "WALL*, *-DIM" → one test for a name (case-insensitive; * any run, ? one character). */
export function wildcard(pattern) {
  const parts = String(pattern ?? '').split(/[,;]/).map((s) => s.trim()).filter(Boolean);
  if (!parts.length) return () => true;
  const res = parts.map((p) => new RegExp('^' + p.replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*').replace(/\?/g, '.') + '$', 'i'));
  return (name) => res.some((r) => r.test(String(name)));
}

export function cleanRule(r) {
  const o = r && typeof r === 'object' ? r : {};
  let color = null;
  if (typeof o.color === 'string' && /^#[0-9a-f]{6}$/i.test(o.color.trim())) color = o.color.trim().toLowerCase();
  else if (Number.isInteger(o.color) && o.color >= 0 && o.color <= 256) color = o.color;
  return {
    pattern: String(o.pattern ?? '').replace(CTRL, '').slice(0, 255),
    color,
    linetype: o.linetype ? String(o.linetype).replace(CTRL, '').slice(0, 255) : null,
    on: tri(o.on), frozen: tri(o.frozen), locked: tri(o.locked), plot: tri(o.plot),
  };
}

export function cleanFilters(v) {
  if (!Array.isArray(v)) return [];
  const out = [], seen = new Set();
  for (const f of v.slice(0, MAX)) {
    const name = nameOf(f?.name);
    if (!name || seen.has(name.toLowerCase())) continue;
    seen.add(name.toLowerCase());
    out.push({ name, rule: cleanRule(f.rule) });
  }
  return out;
}

export const filtersOf = (doc) => (Array.isArray(doc?.meta?.layerFilters) ? doc.meta.layerFilters : []);
const byName = (doc, name) => filtersOf(doc).find((f) => f.name.toLowerCase() === String(name ?? '').toLowerCase());

const sameColor = (a, b) => a === b || (typeof a === 'string' && typeof b === 'string' && a.toLowerCase() === b.toLowerCase());

/** Does one layer match a rule? `color` compares the layer's own colour (by number or #rrggbb). */
export function layerMatches(layer, rule) {
  const r = cleanRule(rule);
  if (r.pattern && !wildcard(r.pattern)(layer.name)) return false;
  if (r.color !== null && !sameColor(layer.color ?? 7, r.color)) return false;
  if (r.linetype && !wildcard(r.linetype)(layer.linetype || 'Continuous')) return false;
  if (r.on !== null && (layer.on !== false) !== r.on) return false;
  if (r.frozen !== null && !!layer.frozen !== r.frozen) return false;
  if (r.locked !== null && !!layer.locked !== r.locked) return false;
  if (r.plot !== null && (layer.plot !== false) !== r.plot) return false;
  return true;
}

export function matchingLayers(doc, filter) {
  const f = typeof filter === 'string' ? byName(doc, filter) : filter;
  const all = [...doc.layers.values()];
  return (f ? all.filter((l) => layerMatches(l, f.rule || f)) : all).map((l) => l.name);
}

const put = (doc, label, next) => doc.change(label, () => doc.setMeta({ layerFilters: next.length ? next : null }));

/** Add a filter, or replace the one with that name (any case). → { ok, error? } */
export function saveFilter(doc, name, rule) {
  const n = nameOf(name);
  if (!n) return { ok: false, error: 'name' };
  const list = filtersOf(doc), at = list.findIndex((f) => f.name.toLowerCase() === n.toLowerCase());
  const next = list.slice();
  const f = { name: at >= 0 ? list[at].name : n, rule: cleanRule(rule) };
  if (at >= 0) next[at] = f; else { if (list.length >= MAX) return { ok: false, error: 'many' }; next.push(f); }
  put(doc, 'LAYER FILTER', next);
  return { ok: true, name: f.name };
}

export function deleteFilter(doc, name) {
  const list = filtersOf(doc), next = list.filter((f) => f.name.toLowerCase() !== String(name).toLowerCase());
  if (next.length === list.length) return false;
  put(doc, 'LAYER FILTER', next);
  if (String(getActive(doc)).toLowerCase() === String(name).toLowerCase()) setActive(doc, null);
  return true;
}

export function renameFilter(doc, from, to) {
  const n = nameOf(to), list = filtersOf(doc);
  if (!n || list.some((f) => f.name.toLowerCase() === n.toLowerCase() && f.name.toLowerCase() !== String(from).toLowerCase())) return false;
  const at = list.findIndex((f) => f.name.toLowerCase() === String(from).toLowerCase());
  if (at < 0) return false;
  const next = list.slice(); next[at] = { ...list[at], name: n };
  put(doc, 'LAYER FILTER', next);
  if (String(getActive(doc)).toLowerCase() === String(from).toLowerCase()) setActive(doc, n);
  return true;
}

const ACTIVE = new WeakMap(), LISTEN = new Set();
export const getActive = (doc) => ACTIVE.get(doc) || null;
export function setActive(doc, name) {
  const f = name ? byName(doc, name) : null;
  if (f) ACTIVE.set(doc, f.name); else ACTIVE.delete(doc);
  for (const fn of [...LISTEN]) { try { fn(); } catch { /* a listener's mistake */ } }
}
export function onActive(fn) { LISTEN.add(fn); return () => LISTEN.delete(fn); }

/** The layer names the filter in use lets through (all of them when none is chosen). */
export function visibleByFilter(doc, names) {
  const a = getActive(doc);
  if (!a) return names;
  const ok = new Set(matchingLayers(doc, a));
  return names.filter((n) => ok.has(n));
}
