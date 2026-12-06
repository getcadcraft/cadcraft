/* SPDX-License-Identifier: Apache-2.0 */
/**
 * laywalk.js — LAYWALK (MW.24): step through the layers of a drawing, one at a time. DOM-free engine; the window is laywalk-ui.js,
 * the command is installed by installLayerWalk (called from installLayerTools).
 *
 *   layerCounts(doc)            → Map(layer → { model, blocks, sheets }) objects per layer; a layer used only inside block
 *                                  definitions is counted in `blocks` (not "empty")
 *   matchLayers(names, pattern) → the names a filter matches: `*` and `?`, case-blind, several patterns split by comma; '' = all
 *   walkSet(shown)              → the Set of upper-case names the view draws while walked (view.setPeek)
 *   keepPlan(doc, shown)        → { on, off, current } the layer-table edit for "keep on close"
 *   applyKeep(doc, shown)       → that edit as one undo step ('LAYWALK')
 *   purgeable(doc)              → the layers with no object anywhere, never 0, Defpoints, the current layer or a linked drawing's
 *   purgeLayers(doc, names)     → delete the empty ones named, ONE undo step
 *
 * The walk is a view override only: no doc.change, no undo step, plots and saved files never see it.
 */
import { t } from './i18n.js';
import { changeLayers } from './layertools.js';
import { isXrefRoot } from './xref.js';

/** Objects per layer: the model, the sheets and the block definitions apart. Layers of a block's parts count where they are written. */
export function layerCounts(doc) {
  const m = new Map();
  const at = (name) => { let r = m.get(name); if (!r) m.set(name, r = { model: 0, blocks: 0, sheets: 0 }); return r; };
  for (const name of doc.layers.keys()) at(name);
  for (const e of doc.model.values()) at(e.layer ?? '0').model++;
  for (const l of doc.layouts) for (const e of l.entities.values()) at(e.layer ?? '0').sheets++;
  for (const b of doc.blocks.values()) for (const e of b.entities) at(e.layer ?? '0').blocks++;
  return m;
}

const rx = (p) => new RegExp('^' + p.replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*').replace(/\?/g, '.') + '$', 'i');
export function matchLayers(names, pattern) {
  const pats = String(pattern ?? '').split(',').map((s) => s.trim()).filter(Boolean);
  if (!pats.length) return [...names];
  const res = pats.map(rx);
  return [...names].filter((n) => res.some((r) => r.test(n)));
}

export const walkSet = (shown) => new Set([...shown].map((n) => String(n).toUpperCase()));

/** Which layers turn on and off when the walk is kept; the current layer is never turned off (the first shown one becomes current). */
export function keepPlan(doc, shown) {
  const keep = new Set([...shown]);
  const names = [...doc.layers.keys()];
  const on = names.filter((n) => keep.has(n)), off = names.filter((n) => !keep.has(n));
  const cur = doc.current.layer;
  const current = !keep.has(cur) && on.length ? on[0] : null;
  return { on, off, current };
}

export function applyKeep(doc, shown) {
  const plan = keepPlan(doc, shown);
  if (!plan.on.length) return { changed: false, plan };
  const { changed } = changeLayers(doc, 'LAYWALK', (s) => {
    for (const l of s.list) {
      if (plan.on.includes(l.name)) { l.on = true; if (l.name === (plan.current ?? s.current)) l.frozen = false; }
      else l.on = false;
    }
    if (plan.current) s.current = plan.current;
  });
  doc.layIso = null;
  return { changed, plan };
}

const ownedByLink = (doc, name) => {
  const i = name.indexOf('|');
  if (i < 1) return false;
  const root = name.slice(0, i);
  return isXrefRoot(doc.blocks.get(root)) || [...doc.blocks.values()].some((b) => b.xref && (b.xref.of === root || b.name === root));
};

/** Can the layer be deleted by Purge? (nothing on it anywhere; not 0, Defpoints, the current layer or one a linked drawing owns) */
export function isPurgeable(doc, name, counts = layerCounts(doc)) {
  if (name === '0' || /^defpoints$/i.test(name) || name === doc.current.layer || !doc.layers.has(name) || ownedByLink(doc, name)) return false;
  const c = counts.get(name);
  return !c || (c.model + c.blocks + c.sheets === 0);
}
export function purgeable(doc) {
  const counts = layerCounts(doc);
  return [...doc.layers.keys()].filter((n) => isPurgeable(doc, n, counts));
}

/** Delete the empty layers in `names` as one undo step. → { purged: [names], skipped: [names] } */
export function purgeLayers(doc, names) {
  const ok = new Set(purgeable(doc));
  const purged = [...new Set(names)].filter((n) => ok.has(n)), skipped = names.filter((n) => !ok.has(n));
  if (!purged.length) return { purged, skipped };
  doc.change('LAYWALK', () => {
    const s = doc.layerState();
    s.list = s.list.filter((l) => !purged.includes(l.name));
    doc.setLayerState(s);
  });
  doc.emitLayers();
  return { purged, skipped };
}

export function installLayerWalk(def) {
  // the "Select objects" button of the window: pick objects, the window marks their layers (walk shows them)
  def('LAYWALKSEL', [], async (c) => {
    const ids = await c.select(t('laywalk.select.prompt'));
    if (!ids.size) return;
    const layers = [...new Set([...ids].map((id) => c.doc.get(id)?.layer).filter((n) => n != null))];
    c.host.layerWalkMark?.(layers);
    c.print(t('laywalk.select.done', { n: layers.length }));
  }, { noRepeat: true, hidden: true });
  def('LAYWALK', [], async (c) => {
    if (c.host.layerWalk) { c.host.layerWalk(); return; }
    const counts = layerCounts(c.doc), empty = new Set(purgeable(c.doc));
    for (const [name, r] of counts) {
      c.print('  ' + name + '  ' + t('laywalk.count', { n: r.model, blocks: r.blocks, sheets: r.sheets }) + (empty.has(name) ? '  ' + t('laywalk.empty') : ''));
    }
  }, { noRepeat: true, keepSelection: true, help: () => t('cmd.laywalk.help') });
}
