/* SPDX-License-Identifier: Apache-2.0 */
/**
 * layermove.js: moving and copying objects between layers (0.15 VX.2). DOM-free: the commands (layermove-cmds.js), the Layers
 * list (cadui-layers.js, layermove-ui.js) and add-ons (api.layers, addons/api-layers.js) all call these, so there is one
 * implementation of "put these objects on that layer".
 *
 *   findLayer(doc, name)                  → the layer's own spelling (case ignored) or null
 *   layerNameProblem(name)                → null | 'empty' | 'chars' | 'long'
 *   layerIndex(doc, map?)                 → { byLayer: Map name → ids (bottom of the draw order first), sums: Map name → id sum }; built once per
 *                                           change of the drawing (cached on doc.version), never per row
 *   selectionByLayer(doc, ids, map?)      → Map name → how many of these objects are on it
 *   withGroupMates(doc, ids, map?)        → ids plus every other member of each group they belong to (CADCRAFT_GROUP, groups.js)
 *   moveToLayer(doc, ids, layer, opts)    → { moved, copied, locked, held, same, layer, ids, created, error? }; one undo step, or part of the open one
 *       opts: { create, copy, groups, map, label }
 *   layerLines(doc, name, opts)           → { lines: [{ id, ids, label, sub, group }], more } top of the draw order first, capped
 *   describe(doc, e)                      → { label, sub } for a line of the Layers list
 */
import { t } from './i18n.js';
import { typeName } from './doc.js';
import { groupsOf, listGroups } from './groups.js';

const BAD_CHARS = /[<>/\\":;?*|,=`]/;

/** The layer called `name` (case ignored), spelled as the drawing has it; null when there is none. */
export function findLayer(doc, name) {
  const s = String(name ?? '').trim();
  if (doc.layers.has(s)) return s;
  const u = s.toLowerCase();   // not upper case: that makes `Straße` and `STRASSE` one name
  for (const k of doc.layers.keys()) if (k.toLowerCase() === u) return k;
  return null;
}

export function layerNameProblem(name) {
  const s = String(name ?? '').trim();
  if (!s) return 'empty';
  if (s.length > 255) return 'long';
  if (BAD_CHARS.test(s)) return 'chars';
  return null;
}

const cache = new WeakMap();   // Map (a space) → { version, size, index }
/** Which object is on which layer, counted once per change. ids are in draw order (bottom first); `sums` tells two layers' contents apart cheaply. */
export function layerIndex(doc, map = doc.entities) {
  const hit = cache.get(map);
  if (hit && hit.version === doc.version && hit.size === map.size && !doc.pending) return hit.index;
  const byLayer = new Map(), sums = new Map();
  for (const [id, e] of map) {
    const k = e.layer ?? '0';
    const l = byLayer.get(k);
    if (l) { l.push(id); sums.set(k, sums.get(k) + id); } else { byLayer.set(k, [id]); sums.set(k, id); }
  }
  const index = { byLayer, sums };
  if (!doc.pending) cache.set(map, { version: doc.version, size: map.size, index });
  return index;
}

/** How many of `ids` are on each layer. */
export function selectionByLayer(doc, ids, map = doc.entities) {
  const out = new Map();
  for (const id of ids) { const e = map.get(id); if (e) out.set(e.layer ?? '0', (out.get(e.layer ?? '0') || 0) + 1); }
  return out;
}

/** The ids plus every other member of each group they are in. Unlike a click's group pick this does not depend on PICKSTYLE. */
export function withGroupMates(doc, ids, map = doc.entities) {
  const out = new Set(ids);
  let groups = null;
  for (const id of ids) {
    const e = map.get(id);
    if (!e?.xd) continue;
    for (const g of groupsOf(e)) {
      groups ||= listGroups(doc, map);
      const G = groups.get(g.name);
      if (G) for (const m of G.ids) out.add(m);
    }
  }
  return [...out];
}

/**
 * Put the objects on a layer (or, with copy, put copies of them there, in place). `layer` is a name; one that does not exist is made
 * when opts.create, else → { error }. Objects on a locked layer, or whose layer is off or frozen, stay as they are and are counted
 * (`locked`, `held`); objects already there are `same`. Nothing to do changes nothing and starts no undo step. Everything is one undo
 * step, or part of the change that is already open.
 */
export function moveToLayer(doc, ids, layer, { create = false, copy = false, groups = false, map = doc.entities, label = null } = {}) {
  const out = { moved: 0, copied: 0, locked: 0, held: 0, same: 0, layer: null, ids: [], created: false };
  const given = String(layer ?? '').trim();
  let to = findLayer(doc, given);
  if (!to) {
    if (!create) { out.error = t('cmd.layer.none', { layer: given }); return out; }
    if (layerNameProblem(given)) { out.error = t('layermove.badname', { name: given.slice(0, 60) }); return out; }
    to = given;
  }
  out.layer = to;
  let list = [...new Set([...ids])].filter((id) => map.has(id));
  if (groups) list = withGroupMates(doc, list, map);
  const todo = [];
  for (const id of list) {
    const e = map.get(id);
    if (!e) continue;
    const l = doc.layers.get(e.layer);
    if (!doc.editable(e)) { if (l?.locked) out.locked++; else out.held++; continue; }
    if (e.layer === to && !copy) { out.same++; continue; }
    todo.push(id);
  }
  if (!todo.length) return out;
  out.created = !doc.layers.has(to);
  doc.change(label || t(copy ? 'layermove.undo.copy' : 'layermove.undo'), () => {
    if (out.created) doc.setLayer(to, {});   // inside this step: undo takes the new layer away again
    for (const id of todo) {
      const e = map.get(id);
      if (copy) { const c = { ...e, layer: to }; delete c.id; const made = doc.add(c, map); if (made) { out.copied++; out.ids.push(made.id); } }
      else { doc.update(id, { ...e, layer: to }, map); out.moved++; out.ids.push(id); }
    }
  });
  return out;
}

/** The sentences for a result of moveToLayer (what the command line and the Layers list say). */
export function moveSaid(r, copy = false) {
  if (r.error) return [r.error];
  const out = [];
  const n = copy ? r.copied : r.moved;
  if (n) out.push(t(copy ? 'layermove.copied' : 'layermove.moved', { n, layer: r.layer }));
  else if (r.same && !r.locked && !r.held) out.push(t('layermove.same', { layer: r.layer }));
  else if (!r.locked && !r.held) out.push(t('layermove.nothing'));
  if (r.locked) out.push(t('layermove.locked', { n: r.locked }));
  if (r.held) out.push(t('layermove.held', { n: r.held }));
  return out;
}

/** What a line of the Layers list says about one object: a name, and something that tells two of a kind apart. */
export function describe(doc, e) {
  const name = typeName(e) || e.type;
  if (e.type === 'text' || e.type === 'mleader') {
    const s = String(e.text ?? e.content ?? '').replace(/\s+/g, ' ').trim();
    return { label: name, sub: s.length > 40 ? s.slice(0, 39) + '…' : s };
  }
  if (e.type === 'insert') return { label: name, sub: e.block && !String(e.block).startsWith('*') && !String(e.block).startsWith('$') && name !== e.block ? String(e.block).slice(0, 40) : '' };
  return { label: name, sub: '' };
}

/**
 * The objects of one layer, as lines for the Layers list: top of the draw order first, one line per object or per group (a group
 * is one line holding all its members, wherever they are). Capped: `more` = how many objects are not listed.
 */
export function layerLines(doc, name, { map = doc.entities, cap = 300 } = {}) {
  const ids = layerIndex(doc, map).byLayer.get(name) || [];
  const lines = [], seen = new Set();
  let used = 0, i = ids.length - 1;
  let groups = null;
  for (; i >= 0 && lines.length < cap; i--) {
    const id = ids[i];
    if (seen.has(id)) continue;
    const e = map.get(id);
    if (!e) continue;
    const g = e.xd ? groupsOf(e)[0] : null;
    if (g) {
      groups ||= listGroups(doc, map);
      const G = groups.get(g.name);
      if (G && G.ids.length > 1) {
        for (const m of G.ids) seen.add(m);
        const top = G.ids.find((m) => map.get(m)?.layer === name) ?? id;
        const first = describe(doc, map.get(top) || e);
        const named = !g.name.startsWith('*');
        lines.push({ id: top, ids: [...G.ids], group: g.name, label: named ? g.name : t('layermove.group', { n: G.ids.length }), sub: named ? t('layermove.group.n', { n: G.ids.length }) : first.label });
        used += G.ids.filter((m) => map.get(m)?.layer === name).length;
        continue;
      }
    }
    seen.add(id);
    used++;
    const d = describe(doc, e);
    lines.push({ id, ids: [id], group: null, label: d.label, sub: d.sub });
  }
  return { lines, more: Math.max(0, ids.length - used), total: ids.length };
}
