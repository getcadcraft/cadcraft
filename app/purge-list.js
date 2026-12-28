/* SPDX-License-Identifier: Apache-2.0 */
/**
 * purge-list.js: what a drawing keeps that nothing uses, and its removal (MW.1255). DOM-free.
 *
 *   unused(doc, { sizes }) → [{ kind, count, bytes, items: [{ name, bytes }] }]   kinds with something to remove only
 *   purge(doc, picks | null (all), { nested }) → { removed: [{ kind, name }], freed: n }   one undo step
 *
 * Kinds: block definitions, layers, linetypes, text styles, dimension styles, multileader styles, table styles, materials.
 * Not covered (they are not "used" by objects, or hold nothing): layer states and filters, page setups, views, UCSs, plot styles;
 * groups live on their objects, so there is no group without members.
 *
 * "Used" means named by anything the drawing still has: an object in the model or on a sheet, an object inside any block definition,
 * another style, a layer (its linetype), or the current settings. So a thing named only by an unused block is offered once that block
 * is gone: `freed` counts those, and { nested: true } removes them in the same step. Never offered: layer 0 and Defpoints, the current
 * layer, linetype and styles, every "Standard", the built-in linetypes, linked drawings and the layers they bring, CadCraft's own records.
 * `bytes` is about what the item adds to a DXF: the item alone is written by the DXF writer and compared with an empty drawing.
 */
import { Doc } from './doc.js';
import { writeDxf2000 } from './writers.js';   // PERF.51: sizes need await loadWriters(); without it they are estimated
import { tableOf } from './tables-cad.js';
import { unused as unusedMaterials, removeMaterial, materialOf } from './materials.js';   // MW.1670

export const KINDS = ['block', 'layer', 'linetype', 'textStyle', 'dimStyle', 'mleaderStyle', 'tableStyle', 'material'];
const low = (s) => String(s ?? '').toLowerCase();
const isStandard = (n) => low(n) === 'standard';
const TEXT_TYPES = new Set(['text', 'mtext', 'attdef']);
const MEASURE_LIMIT = 150;   // past this many items of one kind, the rest take the average of the measured ones

/** Every name the drawing still uses, by kind (lower case). */
function used(doc) {
  const u = { block: new Set(), layer: new Set(['0', 'defpoints']), linetype: new Set(['continuous', 'bylayer', 'byblock']), textStyle: new Set(['standard']), dimStyle: new Set(['standard']), mleaderStyle: new Set(['standard']), tableStyle: new Set(['standard']) };
  const put = (kind, v) => { if (typeof v === 'string' && v) u[kind].add(low(v)); };
  const blockNames = new Set([...doc.blocks.keys()].map(low));
  /** A record of any shape (a dynamic block's states, a table's cells, block parameters): every string that is a block's name keeps it. */
  const anyBlock = (v, own, depth = 0) => {
    if (depth > 12 || v === null || v === undefined) return;
    if (typeof v === 'string') { const k = low(v); if (k !== own && blockNames.has(k)) u.block.add(k); return; }
    if (typeof v !== 'object') return;
    for (const x of Array.isArray(v) ? v : Object.values(v)) anyBlock(x, own, depth + 1);
  };
  const style = (st) => { if (!st || typeof st !== 'object') return; put('textStyle', st.txsty); put('textStyle', st.tstyle); for (const k of ['blk1', 'blk2', 'ldrblk', 'block']) put('block', st[k]); for (const k of ['lt', 'ltype', 'ltex1', 'ltex2']) put('linetype', st[k]); };
  const entity = (e, own = null) => {
    if (!e || typeof e !== 'object') return;
    put('layer', e.layer); put('linetype', e.lt);
    if (Array.isArray(e.frz)) for (const n of e.frz) put('layer', n);
    if (e.lov && typeof e.lov === 'object') for (const [n, o] of Object.entries(e.lov)) { put('layer', n); put('linetype', o?.lt ?? o?.linetype); }
    if (e.block !== undefined && low(e.block) !== own) put('block', e.block);
    if (e.blk?.name) put('block', e.blk.name);
    if (TEXT_TYPES.has(e.type) || e.attdef) put('textStyle', e.style);
    put('textStyle', e.textStyle); put('dimStyle', e.dimstyle); put('mleaderStyle', e.mls);
    style(e.st);
    const rec = tableOf(e, doc);
    if (rec) { put('tableStyle', rec.style?.name); deep(rec.style); anyBlock(rec.cells, own); }
  };
  /** A style record of any shape: its text style fields. */
  function deep(v, depth = 0) {
    if (depth > 8 || !v || typeof v !== 'object') return;
    for (const [k, x] of Object.entries(v)) if (typeof x === 'string') { if (/^(textStyle|tstyle|txsty)$/i.test(k)) put('textStyle', x); } else deep(x, depth + 1);
  }
  for (const e of doc.everyEntity()) entity(e);
  if (doc.space !== doc.model && !doc.layouts.some((l) => l.entities === doc.space)) for (const e of doc.space.values()) entity(e);   // the block editor's objects
  for (const b of doc.blocks.values()) {
    const own = low(b.name);
    for (const e of b.entities) entity(e, own);
    for (const d of b.attdefs || []) { put('layer', d.layer); put('textStyle', d.style); put('linetype', d.lt); }
    for (const e of b.constr || []) entity(e, own);
    anyBlock(b.dyn, own); anyBlock(b.bp, own);
    if (b.xref) { u.block.add(own); if (b.xref.of !== undefined) put('block', b.xref.of); }   // a linked drawing and its parts stay
  }
  // linked drawings' layers are named "Link|Layer": in use while the link is
  const links = [...doc.blocks.values()].filter((b) => b.xref && b.xref.of === undefined).map((b) => low(b.name) + '|');
  for (const n of doc.layers.keys()) if (links.some((p) => low(n).startsWith(p))) put('layer', n);
  // current settings
  const c = doc.current;
  put('layer', c.layer); put('linetype', c.linetype); put('textStyle', c.textStyle); put('dimStyle', c.dimstyle); style(c.dim);
  put('tableStyle', doc.meta.tableStyle);
  // styles and layers name other things
  for (const l of doc.layers.values()) put('linetype', l.linetype);
  for (const st of doc.dimStyles.values()) style(st);
  const ml = doc.meta.mleaderStyles;
  if (ml) {
    put('mleaderStyle', ml.cur);
    if (ml.std) { style(ml.std); if (ml.std.content === 'block') put('block', ml.std.block); }
    for (const st of Object.values(ml.list || {})) style(st);
  }
  for (const st of doc.meta.tableStyles || []) deep(st);
  for (const lt of doc.linetypes.values()) for (const q of lt.shapes || []) put('textStyle', q.style);
  // settings that put new objects on a layer of their own (layer by kind) keep that layer
  for (const n of layerWords(doc.meta.kindLayers)) put('layer', n);
  return u;
}
function layerWords(v, out = [], depth = 0) {
  if (typeof v === 'string') out.push(v);
  else if (v && typeof v === 'object' && depth < 5) for (const x of Object.values(v)) layerWords(x, out, depth + 1);
  return out;
}

/** The names of each kind that nothing uses. */
function candidates(doc) {
  const u = used(doc);
  const free = (kind, names) => names.filter((n) => !u[kind].has(low(n)) && !(kind !== 'block' && kind !== 'layer' && isStandard(n)));
  return {
    block: free('block', [...doc.blocks.keys()].filter((n) => !/^\*(model|paper)_space/i.test(n) && !/^cadcraft_/i.test(n))),
    layer: free('layer', [...doc.layers.keys()]),
    linetype: free('linetype', [...doc.linetypes.keys()]),
    textStyle: free('textStyle', [...doc.textStyles.keys()]),
    dimStyle: free('dimStyle', [...doc.dimStyles.keys()]),
    mleaderStyle: free('mleaderStyle', Object.keys(doc.meta.mleaderStyles?.list || {})),
    tableStyle: free('tableStyle', (doc.meta.tableStyles || []).map((s) => s.name)),
    material: unusedMaterials(doc),   // MW.1670
  };
}

/** A drawing holding only this item (with no name: an empty drawing), as the DXF writer sees it. */
function only(doc, kind, name) {
  const d = new Doc();
  d.meta.units = doc.meta.units || '';
  if (kind === 'block') d.blocks.set(name, doc.blocks.get(name));
  else if (kind === 'layer') d.layers.set(name, doc.layers.get(name));
  else if (kind === 'linetype') d.linetypes.set(name, doc.linetypes.get(name));
  else if (kind === 'textStyle') d.textStyles.set(name, doc.textStyles.get(name));
  else if (kind === 'dimStyle') d.dimStyles.set(name, doc.dimStyles.get(name));
  else if (kind === 'mleaderStyle') d.meta.mleaderStyles = { list: { [name]: doc.meta.mleaderStyles.list[name] } };
  else if (kind === 'tableStyle') d.meta.tableStyles = doc.meta.tableStyles.filter((s) => s.name === name);
  else if (kind === 'material') d.meta.materials = { list: [materialOf(doc, name)] };
  return d;
}
const written = (d) => writeDxf2000(d, { noKeep: true }).text.length;
/** About how many bytes each name adds to a DXF. */
function sizer(doc) {
  let empty = null;
  return (kind, names) => {
    const out = [];
    let sum = 0;
    for (let i = 0; i < names.length; i++) {
      if (i >= MEASURE_LIMIT) { out.push(Math.round(sum / MEASURE_LIMIT)); continue; }
      let n = 0;
      try { empty ??= written(new Doc()); n = written(only(doc, kind, names[i])) - empty; } catch { /* the writer cannot take it alone */ }
      if (n <= 0) n = JSON.stringify(kind === 'block' ? doc.blocks.get(names[i]) : kind === 'layer' ? doc.layers.get(names[i]) : names[i])?.length || 0;
      sum += n; out.push(n);
    }
    return out;
  };
}

export function unused(doc, { sizes = true } = {}) {
  const c = candidates(doc), size = sizer(doc), out = [];
  for (const kind of KINDS) {
    const names = c[kind].slice().sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
    if (!names.length) continue;
    const bytes = sizes ? size(kind, names) : names.map(() => 0);
    out.push({ kind, count: names.length, bytes: bytes.reduce((a, b) => a + b, 0), items: names.map((name, i) => ({ name, bytes: bytes[i] })) });
  }
  return out;
}

function remove(doc, kind, names) {
  const gone = new Set(names);
  if (!gone.size) return;
  if (kind === 'block') for (const n of gone) doc.removeBlock(n);
  else if (kind === 'layer') {
    const s = doc.layerState();
    doc.setLayerState({ list: s.list.filter((l) => !gone.has(l.name)), current: s.current });
  } else if (kind === 'linetype') for (const n of gone) doc.setStyle('linetypes', n, null);
  else if (kind === 'textStyle') for (const n of gone) doc.setStyle('textStyles', n, null);
  else if (kind === 'dimStyle') for (const n of gone) doc.setStyle('dimStyles', n, null);
  else if (kind === 'mleaderStyle') {
    const ml = doc.meta.mleaderStyles;
    doc.setMeta({ mleaderStyles: { ...ml, list: Object.fromEntries(Object.entries(ml.list).filter(([n]) => !gone.has(n))) } });
  } else if (kind === 'material') for (const n of gone) removeMaterial(doc, n);
  else if (kind === 'tableStyle') doc.setMeta({ tableStyles: doc.meta.tableStyles.filter((s) => !gone.has(s.name)) });
}

export function purge(doc, picks = null, { nested = false } = {}) {
  const key = (kind, name) => kind + '\u0000' + name;
  const first = candidates(doc);
  const before = new Set(KINDS.flatMap((k) => first[k].map((n) => key(k, n))));
  // a pick that is used now is never removed
  const want = new Set((picks ?? KINDS.flatMap((k) => first[k].map((name) => ({ kind: k, name })))).map((p) => key(p.kind, p.name)).filter((k) => before.has(k)));
  const removed = [];
  const freshOf = () => { const c = candidates(doc); return KINDS.map((k) => [k, c[k].filter((n) => !before.has(key(k, n)))]); };
  let freed = 0;
  doc.change('PURGE', () => {
    for (const kind of KINDS) {
      const names = first[kind].filter((n) => want.has(key(kind, n)));
      remove(doc, kind, names);
      for (const name of names) removed.push({ kind, name });
    }
    if (!nested || !removed.length) return;
    for (let again = true; again;) {   // what the removal freed, and what that frees in turn
      again = false;
      for (const [kind, names] of freshOf()) {
        if (!names.length) continue;
        remove(doc, kind, names);
        for (const name of names) removed.push({ kind, name });
        again = true;
      }
    }
  });
  doc.emitLayers();
  if (!nested && removed.length) freed = freshOf().reduce((a, [, n]) => a + n.length, 0);
  return { removed, freed };
}
