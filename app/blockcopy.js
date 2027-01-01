/* SPDX-License-Identifier: Apache-2.0 */
/**
 * blockcopy.js — bring block definitions from another drawing into this one (INSERT, option File).
 * No DOM: bin/test-cadcraft.mjs runs it in Node.
 *
 *   const src = readDxf(text) | importDwg(model)              the other drawing, as doc.load() takes it
 *   const plan = planCopy(doc, src, { block: 'Name' })        one of its blocks …
 *   const plan = planCopy(doc, src, { whole: 'File name' })   … or its whole model space as one block
 *   const plan = planCopy(doc, src, { refs: true })           … or just the blocks its entities use (PASTECLIP)
 *     → { root, needed: [names, nested first], clashes: [names already in this drawing], scale, note }
 *   doc.change('INSERT', () => applyCopy(doc, src, plan, 'keep' | 'rename'))
 *     → { name (the block to place), copied, renamed: Map old → new, names: Map old → the name here (renamed, or kept in other capitals), layers }
 *
 * Nested blocks come along (inserts and dimensions that use them). Anonymous blocks (*D…, *U…)
 * never ask: they always get a name of their own here. A clash keeps this drawing's definition
 * ('keep') or brings the incoming one in under a new name ('rename': "Name (2)"). Layers the copied
 * objects use are added when this drawing lacks them. `scale` is the insertion scale that turns the
 * other drawing's units into this one's (1 when either has no units).
 *
 * A name in other capitals is the same name (`WALLS` and `Walls`), as -LAYER, -INSERT and every drawing file have it: the incoming objects
 * go on this drawing's layer, and such a block is a clash.
 */
import { t } from './i18n.js';

const MM_PER = { millimeters: 1, centimeters: 10, meters: 1000, kilometers: 1e6, inches: 25.4, feet: 304.8, yards: 914.4, miles: 1609344, mils: 0.0254, microinches: 0.0000254, ussurveyfeet: 1200000 / 3937 };

/** mm per drawing unit (null when the units are not set or unknown). */
export const mmPerUnit = (units) => MM_PER[units] ?? null;

/** A drawing's unit name as a message writes it (the US survey foot by its own words; the others as stored). */
export const unitWord = (units) => (units === 'ussurveyfeet' ? t('props.units.ussurveyfeet') : units);

/** A block name made from a file name: no extension, no characters block names refuse. */
export function blockNameFromFile(file) {
  const base = String(file || 'Drawing').replace(/^.*[\\/]/, '').replace(/\.[^.]+$/, '');
  const n = base.replace(/[<>/\\":;?*|=`]/g, '_').replace(/^\*+/, '').trim().slice(0, 255);
  return n || 'Drawing';
}

const key = (n) => String(n).toLowerCase();   // not upper case: that makes `Straße` and `STRASSE` one name

/**
 * The names of this drawing (`map` = doc.layers, doc.blocks) as they are now → a function: a name of the other drawing → the name this drawing
 * has for it, which is the same one or one that differs only in capitals; null when it has none. Two names that the other drawing
 * (`theirs` = its names) itself keeps apart stay two: then only the same spelling counts.
 */
export function namesHere(map, theirs = null) {
  let low = null, twice = null;   // built at the first name that is not here letter by letter; twice: what the other drawing has in two spellings
  return (name) => {
    if (map.has(name)) return name;
    if (!low) {
      low = new Map(); for (const k of map.keys()) if (!low.has(key(k))) low.set(key(k), k);
      const seen = new Set(); twice = new Set(); for (const k of theirs?.keys() || []) { if (seen.has(key(k))) twice.add(key(k)); seen.add(key(k)); }
    }
    const k = low.get(key(name));
    return k === undefined || twice.has(key(name)) ? null : k;
  };
}

/**
 * A function: an object or attribute definition of the other drawing → the same with this drawing's names for its layer and its block
 * (`names`: Map old → new for the blocks; without it, the names as they are here).
 */
export function spelledHere(doc, src, names = null) {
  const layerOf = namesHere(doc.layers, new Set((src.layers || []).map((l) => l.name)));
  const blockOf = names ? (n) => names.get(n) : namesHere(doc.blocks, new Set((src.blocks || []).map((b) => b.name)));
  return (e) => {
    const layer = (e.layer && layerOf(e.layer)) || e.layer, block = (e.block && !(names === null && e.block.startsWith('*')) && blockOf(e.block)) || e.block;
    return layer === e.layer && block === e.block ? e : { ...e, ...(layer !== e.layer && { layer }), ...(block !== e.block && { block }) };
  };
}

/** Blocks the entities use directly (inserts and dimensions drawn from a block). */
function refsOf(entities) {
  const out = new Set();
  for (const e of entities || []) if ((e.type === 'insert' || e.type === 'dim') && e.block) out.add(e.block);
  return out;
}

export function planCopy(doc, src, { block = null, whole = null, refs = false } = {}) {
  const srcBlocks = new Map((src.blocks || []).map((b) => [b.name, b]));
  let rootRefs, root;
  if (refs) {
    root = null;
    rootRefs = refsOf(src.entities);
  } else if (whole) {
    root = blockNameFromFile(whole);
    rootRefs = refsOf(src.entities);
  } else {
    if (!srcBlocks.has(block)) throw new Error(t('blockcopy.noblock', { name: block }));
    root = block;
    rootRefs = new Set([block]);
  }
  // every block reachable from the root, nested ones first
  const needed = [], seen = new Set();
  const visit = (name, depth) => {
    if (seen.has(name) || depth > 32) return;
    seen.add(name);
    const b = srcBlocks.get(name);
    if (!b) return;
    for (const r of refsOf(b.entities)) visit(r, depth + 1);
    needed.push(name);
  };
  for (const r of rootRefs) visit(r, 0);
  const named = (n) => !n.startsWith('*');
  const here = namesHere(doc.blocks, srcBlocks);
  const clashes = needed.filter((n) => named(n) && here(n) !== null);
  const stem = root;
  if (whole) {   // a file chair.dwg with a block `Chair` in it: the block keeps the name and the file is `chair (2)`, each time it is inserted
    const inside = new Set(needed.map(key));
    for (let k = 2; inside.has(key(root)); k++) root = stem + ' (' + k + ')';
  }
  if (whole && namesHere(doc.blocks)(root) !== null) clashes.push(root);
  const a = mmPerUnit(src.meta?.units), b = mmPerUnit(doc.meta?.units);
  const scale = a && b ? a / b : 1;
  const note = a && b && a !== b ? t('blockcopy.units', { from: unitWord(src.meta.units), to: unitWord(doc.meta.units), scale: Number(scale.toPrecision(6)) }) : '';
  return { root, stem, whole: !!whole, needed, clashes, scale, note, base: whole ? (src.meta?.insbase || { x: 0, y: 0 }) : null };
}

/** Copy the planned definitions into doc (inside doc.change). */
export function applyCopy(doc, src, plan, onClash = 'rename') {
  const srcBlocks = new Map((src.blocks || []).map((b) => [b.name, b]));
  const renamed = new Map(), names = new Map();
  const keep = new Set();
  const blockHere = namesHere(doc.blocks, srcBlocks), anyHere = namesHere(doc.blocks), used = new Map(), rootHere = plan.whole ? anyHere(plan.root) : null;   // rootHere: looked up before the file's own blocks come in. used: the names given so far, by key
  const free = (name, stem = name) => {
    const taken = (n) => anyHere(n) !== null || used.has(key(n));
    const by = used.get(key(name));
    if (blockHere(name) === null && (by === undefined || (by !== name && srcBlocks.has(by) && srcBlocks.has(name)))) return name;
    if (name.startsWith('*')) {
      const p = (name.match(/^\*[A-Za-z]*/) || ['*U'])[0];
      let k = 1; while (taken(p + k)) k++;
      return p + k;
    }
    let k = 2; while (taken(stem + ' (' + k + ')')) k++;
    return stem + ' (' + k + ')';
  };
  for (const n of plan.needed) {
    const mine = n.startsWith('*') ? null : blockHere(n);
    if (mine !== null && onClash === 'keep') { keep.add(n); if (mine !== n) names.set(n, mine); continue; }
    const to = free(n);
    used.set(key(to), to);
    if (to !== n) { renamed.set(n, to); names.set(n, to); }
  }
  const rename = spelledHere(doc, src, names);
  const layers = new Set();
  const useLayers = (list) => { for (const e of list) if (e.layer) layers.add(e.layer); };
  let copied = 0;
  for (const n of plan.needed) {
    if (keep.has(n)) continue;
    const b = srcBlocks.get(n);
    const ents = b.entities.map(rename);
    const attdefs = b.attdefs?.map(rename);
    useLayers(ents); for (const d of attdefs || []) layers.add(d.layer || '0');
    // the whole definition (doc.defineBlock keeps only what it knows and cleans `bp`): a parametric block keeps its parameters, actions and grips (0.12 PB.1 review P2)
    doc.defineBlock({ ...b, name: renamed.get(n) || n, base: b.base, entities: ents, attdefs });
    copied++;
  }
  let name = plan.root;
  if (plan.whole) {
    if (rootHere !== null && onClash === 'keep') name = rootHere;   // use this drawing's block of that name
    else {
      name = free(name, plan.stem);
      const ents = (src.entities || []).filter((e) => e.type !== 'viewport').map(rename);
      useLayers(ents);
      doc.defineBlock({ name, base: plan.base || { x: 0, y: 0 }, entities: ents });
      copied++;
    }
  } else if (name !== null) name = names.get(name) || name;
  // layers the copied objects use, with the other drawing's settings
  const srcLayers = new Map((src.layers || []).map((l) => [l.name, l]));
  const added = [];
  for (const l of layers) if (!doc.layers.has(l)) { doc.addLayer(srcLayers.get(l) || { name: l }); added.push(l); }
  return { name, copied, renamed, names, layers: added };
}
