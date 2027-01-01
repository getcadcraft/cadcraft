/* SPDX-License-Identifier: Apache-2.0 */
/* i18n-ignore-file — the keys of the map file are for programs; the words a person sees go through t() in laytrans-ui.js. */
/**
 * laytrans.js — LAYTRANS (MW.371): bring a drawing that came with someone else's layer names to your own. DOM-free.
 * The layers of the drawing are paired, by hand or by equal names, with the layers of a standard; Translate moves every object (model, sheets,
 * blocks, the layers frozen in a viewport) to its new layer, takes the emptied layers away and gives the new layers the color, linetype and
 * lineweight of the standard. One undo step.
 *
 *   MAP_FORMAT · cleanMap(v) → { pairs: [{ from, to }], standard: [{ name, color, linetype, lineweight }] } | null    the map file (untrusted)
 *   mapFile(pairs, standard) → the JSON text of a map file (our own format; a map of another program is not read)
 *   autoPair(fromNames, toNames, taken?) → [{ from, to }]      equal names (any case) pair by themselves
 *   standardOf(layers) → [{ name, color, linetype, lineweight }]    from layer records (a drawing or a template)
 *   countByLayer(doc) → Map(name → objects)                    objects in the model, on the sheets and in the blocks
 *   translate(doc, pairs, standard) → { ok, moved, layers, created, skipped: [{ from, why }] } | { ok: false, error }
 */
import { mergeLayers } from './layertools.js';

export const MAP_FORMAT = 'cadcraft-laytrans';
const MAX = 5000;
const CTRL = /[\u0000-\u001f\u007f]/g;
const nm = (s) => (typeof s === 'string' ? s.replace(CTRL, '').trim() : '');
const goodName = (s) => s !== '' && s.length <= 255 && !/[<>/\\":;?*|=`]/.test(s);
const low = (s) => String(s).toLowerCase();

const cleanLayer = (l) => {
  const name = nm(l?.name);
  if (!goodName(name)) return null;
  const c = l.color, color = (Number.isInteger(c) && c >= 1 && c <= 255) || (typeof c === 'string' && /^#[0-9a-f]{6}$/i.test(c)) ? (typeof c === 'string' ? c.toLowerCase() : c) : 7;
  const lt = nm(l.linetype), lw = l.lineweight;
  return { name, color, linetype: lt && lt.length <= 255 ? lt : 'Continuous', lineweight: Number.isFinite(lw) && lw >= -3 && lw <= 2.11 ? lw : -3 };
};
export const standardOf = (layers) => (Array.isArray(layers) ? layers : []).slice(0, MAX).map(cleanLayer).filter(Boolean);

export function cleanMap(v) {
  if (!v || typeof v !== 'object' || v.format !== MAP_FORMAT || v.version !== 1) return null;
  const seen = new Set(), pairs = [];
  for (const p of (Array.isArray(v.pairs) ? v.pairs : []).slice(0, MAX)) {
    const from = nm(p?.from), to = nm(p?.to);
    if (!goodName(from) || !goodName(to) || seen.has(low(from))) continue;
    seen.add(low(from)); pairs.push({ from, to });
  }
  return { pairs, standard: standardOf(v.standard) };
}
export const mapFile = (pairs, standard) => JSON.stringify({ format: MAP_FORMAT, version: 1, pairs: pairs.map((p) => ({ from: p.from, to: p.to })), standard: standardOf(standard) }, null, 1);

export function autoPair(fromNames, toNames, taken = new Set()) {
  const byLow = new Map(toNames.map((n) => [low(n), n]));
  const out = [];
  for (const f of fromNames) {
    if (taken.has(f) || f === '0' || low(f) === 'defpoints') continue;
    const to = byLow.get(low(f));
    if (to !== undefined) out.push({ from: f, to });
  }
  return out;
}

export function countByLayer(doc) {
  const out = new Map(), add = (e) => { if (e && typeof e.layer === 'string') out.set(e.layer, (out.get(e.layer) || 0) + 1); };
  for (const e of doc.model.values()) add(e);
  for (const l of doc.layouts) for (const e of l.entities.values()) add(e);
  for (const b of doc.blocks.values()) for (const e of b.entities) add(e);
  return out;
}

/** Pairs → one target each: [{ to (the drawing's own spelling when the layer exists), from: [names], standard record | null, exists }], and what is skipped. */
function plan(doc, pairs, standard) {
  const std = new Map(standardOf(standard).map((l) => [low(l.name), l])), have = new Map([...doc.layers.keys()].map((n) => [low(n), n]));
  const used = new Set(), skipped = [], targets = new Map(), renames = [];
  for (const p of pairs || []) {
    const from = have.get(low(p?.from)), to = nm(p?.to);
    if (!from) { skipped.push({ from: String(p?.from), why: 'missing' }); continue; }
    if (used.has(from)) { skipped.push({ from, why: 'twice' }); continue; }
    if (from === '0' || low(from) === 'defpoints') { skipped.push({ from, why: 'fixed' }); continue; }
    if (!goodName(to)) { skipped.push({ from, why: 'name' }); continue; }
    used.add(from);
    const own = have.get(low(to)), key = low(to);
    if (own === from) { if (to === from) skipped.push({ from, why: 'same' }); else renames.push({ from, to }); continue; }   // the same layer in other capitals: it takes the standard's spelling
    if (!targets.has(key)) targets.set(key, { to: own || to, from: [], std: std.get(key) || null, exists: !!own });
    targets.get(key).from.push(from);
  }
  // a layer that is a target and also a source (A -> B and B -> C) is moved in the order given; refuse a chain that would lose objects
  return { targets: [...targets.values()], skipped, renames };
}

export function translate(doc, pairs, standard) {
  const { targets, skipped, renames } = plan(doc, pairs, standard);
  const chain = targets.find((t) => t.from.some((f) => targets.some((o) => o !== t && low(o.to) === low(f))) || t.from.some((f) => low(f) === low(t.to)));
  if (chain) return { ok: false, error: 'chain', layer: chain.to };
  if (!targets.length && !renames.length) return { ok: false, error: 'nothing', skipped };
  let moved = 0, layers = 0, created = 0;
  const before = countByLayer(doc);
  try { doc.change('LAYTRANS', () => {
    const s = doc.layerState();
    for (const t of targets) {
      if (t.exists) continue;
      const src = doc.layers.get(t.from[0]) || {};
      const base = t.std ? { color: t.std.color, linetype: t.std.linetype, lineweight: t.std.lineweight } : { color: src.color ?? 7, ...(src.bookColor ? { bookColor: src.bookColor } : {}), linetype: src.linetype || 'Continuous', lineweight: src.lineweight ?? -3 };
      s.list.push({ name: t.to, on: true, frozen: false, locked: false, plot: true, ...base });
      created++;
    }
    if (created) doc.setLayerState(s);
    for (const r of renames) { doc.setLayer(r.from, { name: r.to }); layers++; }
    const map = new Map();
    for (const t of targets) {
      const r = mergeLayers(doc, t.from, t.to, { stands: true });   // layer-rename.js
      if (r.error) throw new Error(r.error);
      for (const f of t.from) { moved += before.get(f) || 0; map.set(f, t.to); }
      layers += r.layers;
    }
    // the layers frozen in a viewport, and its layer overrides, follow the names
    for (const l of doc.layouts) for (const e of [...l.entities.values()]) {
      if (e.type !== 'viewport' || (!e.frz && !e.lov)) continue;
      const next = { ...e };
      if (Array.isArray(e.frz)) { next.frz = [...new Set(e.frz.map((n) => map.get(n) ?? n))]; }
      if (e.lov && typeof e.lov === 'object') { next.lov = {}; for (const [k, v] of Object.entries(e.lov)) next.lov[map.get(k) ?? k] = next.lov[map.get(k) ?? k] || v; }
      if (JSON.stringify(next.frz) !== JSON.stringify(e.frz) || JSON.stringify(next.lov) !== JSON.stringify(e.lov)) doc.update(e.id, next, l.entities);
    }
  }); } catch (err) { return { ok: false, error: 'failed', message: String(err && err.message || err) }; }   // the whole step is taken back
  doc.emitLayers?.();
  return { ok: true, moved, layers, created, skipped };
}
