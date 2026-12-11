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
 *   saveFilter(doc, name, rule, parent?) · deleteFilter(doc, name) · renameFilter(doc, from, to)   one undo step each; doc.meta.layerFilters
 *   MW.371, filters inside filters: a filter may have a `parent` (the name of another filter); it lists only the layers that pass its own rule
 *   AND every rule above it. filterTree(doc) → [{ name, depth }] parents first; parentOf(doc, name); setParent(doc, name, parent | null) → { ok, error? }
 *   (a filter cannot be inside itself or inside one of its own children; deleting a filter moves its children up one level).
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
    const parent = nameOf(f?.parent);
    out.push({ name, rule: cleanRule(f.rule), ...(parent && parent.toLowerCase() !== name.toLowerCase() ? { parent } : {}) });
  }
  // a parent that is not in the list, or that leads back to the filter itself, is dropped (a drawing from outside is never trusted)
  const names = new Map(out.map((f) => [f.name.toLowerCase(), f]));
  for (const f of out) {
    if (!f.parent) continue;
    let up = names.get(f.parent.toLowerCase()), n = 0, bad = !up;
    while (up && !bad) { if (up === f || ++n > 64) bad = true; else up = up.parent ? names.get(up.parent.toLowerCase()) : null; }
    if (bad) delete f.parent;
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

/** The rules of a filter and of every filter above it (the filter's own first). */
function chainRules(doc, f) {
  const out = [f.rule || f];
  let up = f.parent ? byName(doc, f.parent) : null, n = 0;
  while (up && ++n <= 64) { out.push(up.rule); up = up.parent ? byName(doc, up.parent) : null; }
  return out;
}
export function matchingLayers(doc, filter) {
  const f = typeof filter === 'string' ? byName(doc, filter) : filter;
  const all = [...doc.layers.values()];
  if (!f) return all.map((l) => l.name);
  const rules = chainRules(doc, f);
  return all.filter((l) => rules.every((r) => layerMatches(l, r))).map((l) => l.name);
}

export const parentOf = (doc, name) => byName(doc, name)?.parent || null;
/** The filters as a tree, parents first, each followed by the filters inside it: [{ name, depth }]. */
export function filterTree(doc) {
  const list = filtersOf(doc), out = [], seen = new Set();
  const kids = (p) => list.filter((f) => (p ? f.parent && f.parent.toLowerCase() === p.toLowerCase() : !f.parent || !byName(doc, f.parent)));
  const walk = (p, depth) => { for (const f of kids(p)) { if (seen.has(f.name)) continue; seen.add(f.name); out.push({ name: f.name, depth }); walk(f.name, depth + 1); } };
  walk(null, 0);
  for (const f of list) if (!seen.has(f.name)) out.push({ name: f.name, depth: 0 });
  return out;
}
const below = (doc, name, maybe) => { let up = byName(doc, maybe), n = 0; while (up && ++n <= 64) { if (up.name.toLowerCase() === String(name).toLowerCase()) return true; up = up.parent ? byName(doc, up.parent) : null; } return false; };

const put = (doc, label, next) => doc.change(label, () => doc.setMeta({ layerFilters: next.length ? next : null }));

/** Add a filter, or replace the one with that name (any case). → { ok, error? } */
export function saveFilter(doc, name, rule, parent = undefined) {
  const n = nameOf(name);
  if (!n) return { ok: false, error: 'name' };
  const list = filtersOf(doc), at = list.findIndex((f) => f.name.toLowerCase() === n.toLowerCase());
  const next = list.slice();
  const f = { name: at >= 0 ? list[at].name : n, rule: cleanRule(rule) };
  const want = parent === undefined ? (at >= 0 ? list[at].parent : null) : parent;
  if (want) {
    const pf = byName(doc, want);
    if (!pf || pf.name.toLowerCase() === f.name.toLowerCase() || below(doc, f.name, pf.name)) return { ok: false, error: 'parent' };
    f.parent = pf.name;
  }
  if (at >= 0) next[at] = f; else { if (list.length >= MAX) return { ok: false, error: 'many' }; next.push(f); }
  put(doc, 'LAYER FILTER', next);
  return { ok: true, name: f.name };
}

export function deleteFilter(doc, name) {
  const gone = byName(doc, name);
  const list = filtersOf(doc), next = list.filter((f) => f.name.toLowerCase() !== String(name).toLowerCase()).map((f) => {
    if (!f.parent || !gone || f.parent.toLowerCase() !== gone.name.toLowerCase()) return f;
    const o = { ...f }; if (gone.parent) o.parent = gone.parent; else delete o.parent; return o;   // its filters move up one level
  });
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
  const next = list.map((f) => (f.parent && f.parent.toLowerCase() === String(from).toLowerCase() ? { ...f, parent: n } : f)); next[at] = { ...list[at], name: n };   // the filters inside it follow the new name
  put(doc, 'LAYER FILTER', next);
  if (String(getActive(doc)).toLowerCase() === String(from).toLowerCase()) setActive(doc, n);
  return true;
}

/** Put a filter inside another (parent = its name) or at the top (null). One undo step. → { ok, error? } */
export function setParent(doc, name, parent) {
  const list = filtersOf(doc), at = list.findIndex((f) => f.name.toLowerCase() === String(name).toLowerCase());
  if (at < 0) return { ok: false, error: 'missing' };
  if (parent) { const pf = byName(doc, parent); if (!pf || pf.name.toLowerCase() === list[at].name.toLowerCase() || below(doc, list[at].name, pf.name)) return { ok: false, error: 'parent' }; }
  const next = list.slice(), f = { ...list[at] };
  if (parent) f.parent = byName(doc, parent).name; else delete f.parent;
  next[at] = f;
  put(doc, 'LAYER FILTER', next);
  return { ok: true };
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
