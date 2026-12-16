/* SPDX-License-Identifier: Apache-2.0 */
/**
 * layernames.js: the names a new or copied layer gets, and the copy itself (0.15 VX.3, owner 2026-12-15). DOM-free: the Layers list, the Layer
 * manager, the LAYDUP command and add-ons (api.layers.nextName / duplicate, addons/api-layers.js) all call these, so there is one rule.
 *
 *   nextLayerName(names, fmt?)         "Layer N" with N = how many layers there are + 1, raised until no layer has that name (case ignored)
 *   copyLayerName(name, names, word?)  "<name> copy", then "<name> copy (2)", "(3)" ...; a copy of a copy is a copy of the original (no "copy copy")
 *   newLayerName(doc)                  nextLayerName for a drawing, with the words from the language file
 *   duplicateLayer(doc, name, opts)    → { name } | { error }: the layer's settings and (opts.objects, default true) its objects, one undo step
 */
import { t } from './i18n.js';
import { findLayer, layerIndex } from './layermove.js';

const lower = (names) => new Set([...names].map((n) => String(n).toLowerCase()));

/** names: the layer names in the drawing. fmt(n) → the name for number n (default "Layer n"). */
export function nextLayerName(names, fmt = (n) => 'Layer ' + n) {
  const list = [...names], have = lower(list);
  for (let n = list.length + 1; ; n++) { const s = fmt(n); if (!have.has(s.toLowerCase())) return s; }
}

const esc = (s) => String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** The word is "copy" in English; the language file may give another. */
export function copyLayerName(name, names, word = 'copy') {
  const have = lower(names);
  const base = String(name).replace(new RegExp('\\s+' + esc(word) + '(?:\\s+\\(\\d+\\))?$', 'i'), '') || String(name);
  const first = base + ' ' + word;
  if (!have.has(first.toLowerCase())) return first;
  for (let n = 2; ; n++) { const s = first + ' (' + n + ')'; if (!have.has(s.toLowerCase())) return s; }
}

export const newLayerName = (doc) => nextLayerName(doc.layers.keys(), (n) => t('layer.new.name', { n }));

const STATES = ['on', 'frozen', 'locked'];

/**
 * Copy a layer: its color, linetype, lineweight, blend, plot and the rest of its settings, and with opts.objects (default true) a copy of every
 * object on it in every space, in place. One undo step. The copy is made before its on / frozen / locked states are set, so those never stop it.
 */
export function duplicateLayer(doc, name, { objects = true } = {}) {
  const from = findLayer(doc, name);
  if (!from) return { error: t('cmd.layer.none', { layer: String(name).slice(0, 60) }) };
  const src = doc.layers.get(from);
  const to = copyLayerName(from, doc.layers.keys(), t('layer.copy.word'));
  const props = { ...src }; delete props.name;
  const states = {}; for (const k of STATES) if (k in props) { states[k] = props[k]; delete props[k]; }
  let copied = 0;
  doc.change(t('layer.dup.undo', { name: from }), () => {
    doc.setLayer(to, { ...props, on: true, frozen: false, locked: false });
    if (objects) {
      const spaces = [doc.model, ...doc.layouts.map((l) => l.entities)];
      for (const map of spaces) {
        const ids = layerIndex(doc, map).byLayer.get(from) || [];
        for (const id of ids) { const e = map.get(id); if (!e) continue; const c = { ...e, layer: to }; delete c.id; if (doc.add(c, map)) copied++; }   // a locked or frozen layer's objects are copied too: it is a copy of the layer, not an edit of it
      }
    }
    if (Object.keys(states).length) doc.setLayer(to, states);
  });
  return { name: to, copied };
}
