/* SPDX-License-Identifier: Apache-2.0 */
/**
 * layer-rename.js — everywhere a drawing names a layer beside the layer table itself, for a layer that is renamed (doc.js setLayer), merged
 * (layertools.js) or translated (laytrans.js). `names` is a Map: the old name → the new one. DOM-free; nothing here changes its input.
 *
 *   withLayers(entity, names)        the object's own layer, and the layer of each attribute placed on its own (attloc)
 *   blockWithLayers(block, names)    the objects and the attribute definitions of a block
 *   settingsWithLayers(meta, names)  the layer for each kind of new object (kindLayers) and the saved layer states → a patch for doc.setMeta
 * Each gives back what it got (settingsWithLayers: null) when none of the names is in it.
 */
export function withLayers(e, names) {
  const layer = names.get(e.layer);
  let attloc = null;
  for (const [tag, a] of Object.entries(e.attloc || {})) if (a && names.has(a.layer)) (attloc ||= { ...e.attloc })[tag] = { ...a, layer: names.get(a.layer) };
  return layer === undefined && !attloc ? e : { ...e, ...(layer !== undefined ? { layer } : {}), ...(attloc ? { attloc } : {}) };
}

export function blockWithLayers(b, names) {
  const entities = b.entities.map((e) => withLayers(e, names)), attdefs = (b.attdefs || []).map((d) => withLayers(d, names));
  const same = entities.every((e, i) => e === b.entities[i]) && attdefs.every((d, i) => d === b.attdefs[i]);
  return same ? b : { ...b, entities, ...(b.attdefs ? { attdefs } : {}) };
}

export function settingsWithLayers(meta, names) {
  const out = {}, kinds = Object.entries(meta?.kindLayers || {});
  if (kinds.some(([, k]) => names.has(k?.layer))) out.kindLayers = Object.fromEntries(kinds.map(([kind, k]) => [kind, names.has(k?.layer) ? { ...k, layer: names.get(k.layer) } : k]));
  const states = Array.isArray(meta?.layerStates) ? meta.layerStates : [];
  if (states.some((s) => names.has(s.current) || s.layers?.some((l) => names.has(l.name)))) {
    out.layerStates = states.map((s) => {
      const have = new Set((s.layers || []).filter((l) => !names.has(l.name)).map((l) => l.name)), layers = [];   // a state that has the target already keeps what it says of it
      for (const l of s.layers || []) {
        const name = names.get(l.name) ?? l.name;
        if (names.has(l.name) && have.has(name)) continue;
        have.add(name); layers.push(name === l.name ? l : { ...l, name });
      }
      return { ...s, current: names.get(s.current) ?? s.current, layers };
    });
  }
  return Object.keys(out).length ? out : null;
}
