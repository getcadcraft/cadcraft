/* SPDX-License-Identifier: Apache-2.0 */
/**
 * layer-rename.js — everywhere a drawing names a layer beside the layer table itself, for a layer that is renamed (doc.js setLayer), merged into
 * another (layertools.js, and laytrans.js through it) or moved to the office's layer (standards.js). DOM-free; only moveLayers changes its input.
 *
 *   layerNames(pairs, { layers, merge, stands }) pairs [old name, new name] → the `names` the others take. Capitals do not count, unless the
 *                                    other spelling is a layer of its own (layers: doc.layers). merge: the new name is a layer of
 *                                    its own already, and what a setting says of that one stays; without it the renamed layer's own counts.
 *                                    stands (LAYTRANS): merged, but the new layer takes the old one's place in a group, and the caller sees to frz and lov
 *   withLayers(entity, names)        the object's own layer, that of each attribute placed on its own (attloc), and a viewport's frozen and
 *                                    overridden layers (frz, lov; a merged layer leaves them)
 *   blockWithLayers(block, names)    the objects, attribute definitions, construction lines and kept solids of a block
 *   settingsWithLayers(meta, names)  the layer for each kind of new object, layer groups, saved layer states, each layer's own scale and height,
 *                                    Quick select filters and the Laser panel's settings → a patch for doc.setMeta
 * Each gives back what it got (settingsWithLayers: null) when none of the names is in it.
 *   moveLayers(doc, names, { linked, rest }) all of these in a drawing, inside a change → { objects, other }: how many objects, and how many attribute
 *                                    definitions and construction lines of blocks, are on another layer now. linked: false leaves the blocks
 *                                    of linked drawings alone; rest: false leaves the kept solids and the settings
 */
export function layerNames(pairs, { layers = null, merge = false, stands = false } = {}) {
  const exact = new Map(pairs), by = new Map([...exact].map(([from, to]) => [String(from).toLowerCase(), to])), known = new Map();
  const get = (name) => {
    if (known.has(name)) return known.get(name);
    const to = exact.get(name) ?? (typeof name === 'string' && !layers?.has(name) ? by.get(name.toLowerCase()) : undefined), r = to === name ? undefined : to;
    known.set(name, r);
    return r;
  };
  return { merge, stands, get, has: (name) => get(name) !== undefined };
}

/** A list whose items name layers, each once: of two that end up with one name, one stays (see merge above). */
function relabel(list, names, of, as) {
  const moves = (x) => names.has(of(x));
  if (!list.some(moves)) return list;
  const to = (x) => names.get(of(x)) ?? of(x), first = (x) => moves(x) !== names.merge;
  const have = new Set(list.filter(first).map(to)), out = [];
  for (const x of list) {
    if (!first(x)) { if (have.has(to(x))) continue; have.add(to(x)); }
    out.push(moves(x) ? as(x, to(x)) : x);
  }
  return out;
}
const named = (x, name) => ({ ...x, name }), onLayer = (x, layer) => ({ ...x, layer }), self = (x) => x;
const keyed = (o, names) => { const a = Object.entries(o), b = relabel(a, names, (x) => x[0], (x, name) => [name, x[1]]); return a === b ? o : Object.fromEntries(b); };
/** The same list when no item changes. */
const each = (list, fn) => { let same = true; const out = list.map((x) => { const y = fn(x); if (y !== x) same = false; return y; }); return same ? list : out; };
const moved = (list, names) => each(list, (x) => (names.has(x?.layer) ? onLayer(x, names.get(x.layer)) : x));

export function withLayers(e, names) {
  const layer = names.get(e.layer);
  let out = layer === undefined ? e : { ...e, layer };
  if (e.attloc) {
    let attloc = null;
    for (const [tag, a] of Object.entries(e.attloc)) if (a && names.has(a.layer)) (attloc ||= { ...e.attloc })[tag] = { ...a, layer: names.get(a.layer) };
    if (attloc) out = { ...out, attloc };
  }
  if (names.stands) return out;
  if (Array.isArray(e.frz) && e.frz.some(names.has)) out = { ...out, frz: names.merge ? e.frz.filter((n) => !names.has(n)) : relabel(e.frz, names, self, (x, name) => name) };
  if (e.lov && Object.keys(e.lov).some(names.has)) out = { ...out, lov: names.merge ? Object.fromEntries(Object.entries(e.lov).filter(([n]) => !names.has(n))) : keyed(e.lov, names) };
  return out;
}

export function blockWithLayers(b, names) {
  const entities = each(b.entities, (e) => withLayers(e, names)), out = entities === b.entities ? {} : { entities };
  for (const k of ['attdefs', 'constr', 'solids']) if (Array.isArray(b[k])) { const list = moved(b[k], names); if (list !== b[k]) out[k] = list; }
  return Object.keys(out).length ? { ...b, ...out } : b;
}

/** The Laser panel's job (laser/laser-model.js): a layer's operations, the order, and the starts, tabs and texts set by hand on its shapes. */
function laserWithLayers(job, names) {
  const out = {};
  if (Array.isArray(job.layers)) out.layers = relabel(job.layers, names, (l) => l?.name, named);
  if (Array.isArray(job.order)) out.order = relabel(job.order, names, self, (x, name) => name);
  for (const k of ['starts', 'tabAt']) if (Array.isArray(job[k])) out[k] = moved(job[k], names);
  if (Array.isArray(job.vtext?.marks)) { const marks = moved(job.vtext.marks, names); out.vtext = marks === job.vtext.marks ? job.vtext : { ...job.vtext, marks }; }
  return Object.keys(out).some((k) => out[k] !== job[k]) ? { ...job, ...out } : job;
}

export function settingsWithLayers(meta, names) {
  const out = {}, put = (key, next) => { if (next !== meta[key]) out[key] = next; };
  if (!meta) return null;
  const kinds = meta.kindLayers;
  if (kinds && Object.values(kinds).some((k) => names.has(k?.layer))) out.kindLayers = Object.fromEntries(Object.entries(kinds).map(([kind, k]) => [kind, names.has(k?.layer) ? onLayer(k, names.get(k.layer)) : k]));
  if (Array.isArray(meta.layerGroups)) {   // a layer is in one group at most
    const own = new Set(meta.layerGroups.flatMap((g) => g.layers || []).filter((n) => !names.has(n)));
    const place = (n) => {
      const to = names.get(n);
      if ((names.merge && !names.stands) || own.has(to)) return [];
      own.add(to);
      return [to];
    };
    put('layerGroups', each(meta.layerGroups, (g) => (g.layers?.some(names.has) ? { ...g, layers: g.layers.flatMap((n) => (names.has(n) ? place(n) : [n])) } : g)));
  }
  if (Array.isArray(meta.layerStates)) put('layerStates', each(meta.layerStates, (s) => {
    const layers = Array.isArray(s.layers) ? relabel(s.layers, names, (l) => l?.name, named) : s.layers;
    return layers === s.layers && !names.has(s.current) ? s : { ...s, current: names.get(s.current) ?? s.current, layers };
  }));
  if (meta.designLayers) put('designLayers', keyed(meta.designLayers, names));
  if (Array.isArray(meta.selFilters)) put('selFilters', each(meta.selFilters, (f) => (f?.prop === 'layer' && f.op !== '*' && names.has(f.value) ? { ...f, value: names.get(f.value) } : f)));
  if (meta.laser) put('laser', laserWithLayers(meta.laser, names));
  return Object.keys(out).length ? out : null;
}

export function moveLayers(doc, names, { linked = true, rest = true } = {}) {
  let objects = 0, other = 0;
  const count = (list = [], next = []) => (list === next ? 0 : list.reduce((n, e, i) => n + (e.layer !== next[i].layer ? 1 : 0), 0));
  for (const map of [doc.model, ...doc.layouts.map((l) => l.entities)]) for (const e of [...map.values()]) {
    const next = withLayers(e, names);
    if (next === e) continue;
    if (next.layer !== e.layer) objects++;
    doc.update(e.id, next, map);
  }
  for (const b of [...doc.blocks.values()]) {
    const next = !linked && b.xref ? b : blockWithLayers(b, names);
    if (next === b) continue;
    objects += count(b.entities, next.entities);
    other += count(b.attdefs, next.attdefs) + count(b.constr, next.constr);
    doc.defineBlock(next);
  }
  if (rest) {
    const solids = moved(doc.solids, names);
    if (solids !== doc.solids) doc.setSolids(solids);
    const settings = settingsWithLayers(doc.meta, names);
    if (settings) doc.setMeta(settings);
  }
  return { objects, other };
}
