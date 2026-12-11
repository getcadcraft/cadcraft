/* SPDX-License-Identifier: Apache-2.0 */
/**
 * drawing-content.js — Content from a drawing (command CONTENT): what another drawing holds, and bringing the ticked items
 * into this one. No DOM: tools/cadcraft-test/test-drawing-content.mjs runs it in Node. The panel is content-ui.js.
 *
 * `src` is the other drawing as the app's readers give it (readDxf / importDwg: what doc.load() takes). It is data from
 * outside: names and plain values only are taken from it.
 *
 *   listContent(src, doc?)  → { blocks: [{ name, objects, hasAttributes, exists }], layers: [{ name, color, linetype, lineweight, exists }],
 *                               linetypes: [{ name, description, exists }], textStyles: [{ name, font, exists }],
 *                               dimStyles: [{ name, textStyle, exists }], more: { blocks: n, … } (rows past the cap) }
 *   bringIn(doc, src, picks, { replace, fontMissing })
 *        picks = { blocks: [names], layers: […], linetypes: […], textStyles: […], dimStyles: […] }
 *        → { added: [{ kind, name }], kept: [{ kind, name }], replaced: [{ kind, name, inserts? }],
 *            fonts: [{ style, font }] (fonts this computer lacks), note (other units), scale }
 *   One doc.change: one Undo takes all of it back.
 *
 * What an item needs comes with it when this drawing lacks it (never overwritten): a layer's linetype; a dimension style's
 * text style and arrowhead blocks; a block's layers, linetypes, text and dimension styles and nested blocks. "Replace what
 * exists" works on the ticked items, and on the blocks nested inside a ticked block (they are part of its definition).
 * Block definitions keep their own numbers; a drawing in other units gives the same insertion scale INSERT, File uses
 * (blockcopy.js planCopy).
 */
import { Doc } from './doc.js';
import { planCopy } from './blockcopy.js';
import { DIM_DEFAULTS } from './dims.js';
import * as DS from './dimstyles.js';
import * as TS from './textstyles.js';
import { STANDARD as STD_LINETYPES, patternOf } from './linetypes.js';
import { ccDimFrom } from './dwg-props.js';

export const KINDS = Object.freeze(['blocks', 'layers', 'linetypes', 'textStyles', 'dimStyles']);
export const LIST_CAP = 5000;

const low = (s) => String(s).toLowerCase();
const byName = (a, b) => a.name.localeCompare(b.name, undefined, { numeric: true });
const goodName = (n) => typeof n === 'string' && n !== '' && n.length <= 255;
const isSystemBlock = (n) => n.startsWith('*') || /^CCLAYOUT_\d+$/i.test(n);
const isSystemLayer = (n) => n === '0' || low(n) === 'defpoints';
const isBuiltLinetype = (n) => /^(continuous|bylayer|byblock)$/i.test(n);
const findKey = (map, name) => {
  if (map.has(name)) return name;
  const l = low(name);
  for (const k of map.keys()) if (low(k) === l) return k;
  return null;
};

const cleanText = (v) => ({ font: String(v.font || '').slice(0, 255), ...(v.big ? { big: String(v.big).slice(0, 255) } : {}), h: Number.isFinite(v.h) && v.h >= 0 ? v.h : 0, wf: Number.isFinite(v.wf) && v.wf > 0 ? v.wf : 1, obl: Number.isFinite(v.obl) ? v.obl : 0 });
const cleanDim = (v) => Object.fromEntries(Object.entries(v).filter(([, x]) => x === null || ['number', 'string', 'boolean'].includes(typeof x)).filter(([, x]) => typeof x !== 'number' || Number.isFinite(x)));
const layerShape = (l) => Doc.prototype.addLayer.call({ layers: new Map() }, l);   // the same fields a loaded layer has

/** The other drawing's tables as Maps (name → value), cleaned. */
export function tablesOf(src) {
  const pairs = (m) => (m instanceof Map ? [...m] : Array.isArray(m) ? m : []).filter((p) => Array.isArray(p) && goodName(p[0]) && p[1] && typeof p[1] === 'object');
  const blocks = new Map();
  for (const b of src?.blocks || []) if (b && goodName(b.name) && Array.isArray(b.entities)) blocks.set(b.name, b);
  const layers = new Map();
  for (const l of src?.layers || []) if (l && goodName(l.name)) layers.set(l.name, layerShape(l));
  const linetypes = new Map();
  for (const l of src?.linetypes || []) {
    if (l && goodName(l.name) && !isBuiltLinetype(l.name) && Array.isArray(l.pattern) && l.pattern.length <= 64 && l.pattern.every(Number.isFinite)) linetypes.set(l.name, { name: l.name, description: String(l.description || '').slice(0, 255), pattern: l.pattern.slice() });
  }
  // a linetype a layer names that the file does not define but CadCraft knows (DASHED, CENTER, …) is content too
  for (const l of layers.values()) {
    const n = l.linetype;
    if (!isBuiltLinetype(n) && findKey(linetypes, n) === null && STD_LINETYPES[n.toUpperCase()]) linetypes.set(n, { name: n, description: '', pattern: null });
  }
  const textStyles = new Map(pairs(src?.textStyles).map(([n, v]) => [n, cleanText(v)]));
  if (findKey(textStyles, TS.STANDARD) === null) textStyles.set(TS.STANDARD, cleanText({}));
  const dimStyles = new Map(pairs(src?.dimStyles).map(([n, v]) => [n, cleanDim(v)]));
  if (findKey(dimStyles, DS.STANDARD) === null) dimStyles.set(DS.STANDARD, cleanDim(src?.dimStyle || {}));
  // arrowheads, text style and colors CadCraft keeps beside the DIMSTYLE table (session-file.js), as opening the file does
  for (const [n, strs] of Object.entries(src?.session?.dim || {})) {
    const k = findKey(dimStyles, n);
    if (k !== null && Array.isArray(strs)) ccDimFrom(strs, dimStyles.get(k));
  }
  return { blocks, layers, linetypes, textStyles, dimStyles };
}

/** Does this drawing have that name already? (The two standard styles are in every drawing.) */
function has(doc, kind, name) {
  if (!doc) return (kind === 'textStyles' || kind === 'dimStyles') && low(name) === 'standard';
  if (kind === 'textStyles') return TS.findName(doc, name) !== null;
  if (kind === 'dimStyles') return DS.findName(doc, name) !== null;
  return findKey(doc[kind], name) !== null;
}

export function listContent(src, doc = null) {
  const tb = tablesOf(src);
  const more = {};
  const cap = (kind, rows) => {
    rows.sort(byName);
    if (rows.length > LIST_CAP) { more[kind] = rows.length - LIST_CAP; rows.length = LIST_CAP; }
    return rows.map((r) => ({ ...r, exists: has(doc, kind, r.name) }));
  };
  return {
    blocks: cap('blocks', [...tb.blocks.values()].filter((b) => !isSystemBlock(b.name) && !b.xref).map((b) => ({ name: b.name, objects: b.entities.length, hasAttributes: !!b.attdefs?.length }))),
    layers: cap('layers', [...tb.layers.values()].filter((l) => !isSystemLayer(l.name)).map((l) => ({ name: l.name, color: l.color, linetype: l.linetype, lineweight: l.lineweight }))),
    linetypes: cap('linetypes', [...tb.linetypes.values()].map((l) => ({ name: l.name, description: l.description }))),
    textStyles: cap('textStyles', [...tb.textStyles].map(([name, v]) => ({ name, font: v.font }))),
    dimStyles: cap('dimStyles', [...tb.dimStyles].map(([name, v]) => ({ name, textStyle: typeof v.txsty === 'string' && v.txsty ? v.txsty : TS.STANDARD }))),
    more,
  };
}

export function bringIn(doc, src, picks = {}, { replace = false, fontMissing = null } = {}) {
  const tb = tablesOf(src);
  const unit = planCopy(doc, src, { refs: true });   // the units rule of INSERT, File
  const out = { added: [], kept: [], replaced: [], fonts: [], note: unit.note, scale: unit.scale };
  const done = new Map();   // "kind/lower name" → the name this drawing knows it by
  const picked = new Set();
  for (const k of KINDS) for (const n of picks[k] || []) picked.add(k + '/' + low(n));
  const anonymous = new Map();   // *D… / *U… in the other drawing → the name it got here

  let layers = null;   // the layer table being built (written once, so it is one undo record)
  const layerTable = () => (layers ||= doc.layerState());
  const curDim = doc.current.dim, curName = DS.currentName(doc);

  /** Keep, replace or add: → 'keep' | 'replace' | 'add'. Only a ticked item (or a nested block of one) is replaced or reported as kept. */
  const decide = (kind, name, exists, ticked) => {
    const how = !exists ? 'add' : replace && ticked ? 'replace' : 'keep';
    if (how === 'add') out.added.push({ kind, name });
    else if (how === 'keep' && ticked) out.kept.push({ kind, name });
    else if (how === 'replace') out.replaced.push({ kind, name });
    return how;
  };

  function linetype(name) {
    if (typeof name !== 'string' || !name || isBuiltLinetype(name)) return name;
    const key = 'linetypes/' + low(name);
    if (done.has(key)) return done.get(key);
    const from = findKey(tb.linetypes, name);
    const mine = findKey(doc.linetypes, name);
    if (from === null) { done.set(key, mine ?? name); return mine ?? name; }
    const as = mine ?? from;
    done.set(key, as);
    const how = decide('linetypes', as, mine !== null, picked.has(key));
    if (how !== 'keep') {
      const l = tb.linetypes.get(from);
      // CadCraft's own linetypes follow the drawing's units: a file in other units must not bring its numbers for them
      const own = STD_LINETYPES[from.toUpperCase()] && (!l.pattern || unit.scale !== 1);
      const pattern = own ? patternOf({ linetypes: new Map(), meta: doc.meta }, from) : l.pattern;
      if (pattern) doc.setStyle('linetypes', as, { name: as, description: l.description, pattern: pattern.slice() });
    }
    return as;
  }

  function textStyle(name) {
    if (typeof name !== 'string' || !name) return name;
    const key = 'textStyles/' + low(name);
    if (done.has(key)) return done.get(key);
    const from = findKey(tb.textStyles, name);
    const mine = TS.findName(doc, name);
    if (from === null) { done.set(key, mine ?? name); return mine ?? name; }
    const as = mine ?? from;
    done.set(key, as);
    const how = decide('textStyles', as, mine !== null, picked.has(key));
    if (how === 'keep') return as;
    const v = tb.textStyles.get(from);
    if (how === 'replace') TS.modifyStyle(doc, as, v);   // text that uses the style follows, as in STYLE
    doc.setStyle('textStyles', as, v);                    // every field, the big-font file too
    if (v.font && fontMissing && fontMissing(v.font)) out.fonts.push({ style: as, font: v.font });
    return as;
  }

  function dimStyle(name) {
    if (typeof name !== 'string' || !name) return name;
    const key = 'dimStyles/' + low(name);
    if (done.has(key)) return done.get(key);
    const from = findKey(tb.dimStyles, name);
    const mine = DS.findName(doc, name);
    if (from === null) { done.set(key, mine ?? name); return mine ?? name; }
    const as = mine ?? from;
    done.set(key, as);
    const how = decide('dimStyles', as, mine !== null, picked.has(key));
    if (how === 'keep') return as;
    const st = { ...DIM_DEFAULTS, ...tb.dimStyles.get(from) };
    if (st.txsty) st.txsty = textStyle(st.txsty);
    for (const k of ['blk1', 'blk2', 'ldrblk']) if (typeof st[k] === 'string' && st[k] && tb.blocks.has(st[k])) st[k] = block(st[k], false);
    if (how === 'add') doc.setStyle('dimStyles', as, st);
    else {
      const before = DS.styleOf(doc, as) || {};
      const patch = { ...st };
      for (const k of Object.keys(before)) if (!(k in st)) patch[k] = undefined;
      DS.modifyStyle(doc, as, patch);   // its dimensions follow, as in DIMSTYLE
      doc.setStyle('dimStyles', as, st);
      if (as === DS.currentName(doc)) doc.current.dim = { ...st };
    }
    return as;
  }

  function layer(name) {
    if (typeof name !== 'string' || !name) return name;
    const key = 'layers/' + low(name);
    if (done.has(key)) return done.get(key);
    const table = layerTable();
    const at = table.list.findIndex((l) => low(l.name) === low(name));
    const from = findKey(tb.layers, name);
    const as = at >= 0 ? table.list[at].name : from ?? name;
    done.set(key, as);
    if (from === null && at >= 0) return as;
    const theirs = from === null ? layerShape({ name: as }) : tb.layers.get(from);
    const how = decide('layers', as, at >= 0, picked.has(key));
    if (how === 'keep') return as;
    const lt = linetype(theirs.linetype);
    if (how === 'add') table.list.push({ ...theirs, name: as, linetype: lt });
    else {   // the look and plotting come from the other drawing; on / frozen / locked stay as they are here
      const mine = { ...table.list[at], color: theirs.color, linetype: lt, lineweight: theirs.lineweight, plot: theirs.plot };
      if (theirs.pstyle) mine.pstyle = theirs.pstyle; else delete mine.pstyle;
      table.list[at] = mine;
    }
    return as;
  }

  /** An object of a block, its needs brought in and its names spelled as this drawing spells them. */
  function entity(e) {
    const c = { ...e };
    c.layer = layer(c.layer || '0');
    if (c.lt) c.lt = linetype(c.lt);
    if (c.type === 'text' && c.style) c.style = textStyle(c.style);
    if (c.type === 'dim' && c.dimstyle) c.dimstyle = dimStyle(c.dimstyle);
    if (c.type === 'dim' && c.st?.txsty) c.st = { ...c.st, txsty: textStyle(c.st.txsty) };
    if ((c.type === 'insert' || c.type === 'dim') && c.block) c.block = anonymous.get(c.block) ?? done.get('blocks/' + low(c.block)) ?? c.block;
    return c;
  }

  function block(name, ticked, depth = 0) {
    const key = 'blocks/' + low(name);
    if (done.has(key)) return done.get(key);
    const b = tb.blocks.get(name);
    const anon = name.startsWith('*');
    const mine = anon ? null : findKey(doc.blocks, name);
    if (!b || depth > 32) return mine ?? name;
    let as = mine ?? name;
    if (anon) {   // anonymous blocks never ask: a free name of their own here
      const p = (name.match(/^\*[A-Za-z]*/) || ['*U'])[0];
      let k = 1; while (doc.blocks.has(p + k)) k++;
      as = doc.blocks.has(name) ? p + k : name;
      anonymous.set(name, as);
    }
    done.set(key, as);
    // a linked drawing of this drawing is never overwritten by a definition of the same name
    const linked = mine !== null && !!doc.blocks.get(mine)?.xref;
    let how = 'add';
    if (!anon) {
      how = linked ? 'keep' : decide('blocks', as, mine !== null, ticked || picked.has(key));
      if (linked && (ticked || picked.has(key))) out.kept.push({ kind: 'blocks', name: as });
    }
    if (how === 'keep') return as;
    const nested = ticked || picked.has(key);
    for (const e of b.entities) if ((e.type === 'insert' || e.type === 'dim') && e.block) block(e.block, nested, depth + 1);
    const entities = b.entities.map(entity);
    const attdefs = b.attdefs?.map((d) => ({ ...d, layer: layer(d.layer || '0'), ...(d.style ? { style: textStyle(d.style) } : {}) }));
    for (const e of b.constr || []) layer(e.layer || '0');
    doc.defineBlock({ ...b, name: as, entities, attdefs });
    return as;
  }

  try {
    doc.change('CONTENT', () => {
      for (const n of picks.linetypes || []) linetype(n);
      for (const n of picks.textStyles || []) textStyle(n);
      for (const n of picks.layers || []) layer(n);
      for (const n of picks.dimStyles || []) dimStyle(n);
      for (const n of picks.blocks || []) block(n, true);
      if (layers && (out.added.some((x) => x.kind === 'layers') || out.replaced.some((x) => x.kind === 'layers'))) doc.setLayerState(layers);
      for (const r of out.replaced) if (r.kind === 'blocks') { r.inserts = doc.blockUses(r.name); checkNoLoop(doc, r.name); }
      for (const r of out.added) if (r.kind === 'blocks') checkNoLoop(doc, r.name);
    });
  } catch (err) { doc.current.dim = curDim; throw err; }
  if (doc.current.dim !== curDim) followUndo(doc, curName, curDim, doc.current.dim);
  return out;
}

/** A definition that would hold itself (a kept inner block that names the outer one) refuses the whole bring-in. */
function checkNoLoop(doc, root) {
  const seen = new Set();
  const walk = (name) => {
    for (const e of doc.blocks.get(name)?.entities || []) {
      if (e.type !== 'insert' || !e.block) continue;
      if (e.block === root) { const err = new Error('content.loop'); err.block = root; throw err; }
      if (!seen.has(e.block)) { seen.add(e.block); walk(e.block); }
    }
  };
  walk(root);
}

/**
 * The settings for new dimensions (doc.current.dim) are not part of the undo history. When bring-in replaced the current
 * style they must still go back with its Undo, and come again with Redo: watch where that one step sits.
 */
function followUndo(doc, name, before, after) {
  const step = doc.undoStack[doc.undoStack.length - 1];
  if (!step) return;
  let undone = false;
  doc.on((kind) => {
    if (kind !== 'change') return;
    const now = doc.redoStack.includes(step) ? true : doc.undoStack.includes(step) ? false : undone;
    if (now === undone) return;
    undone = now;
    if (DS.currentName(doc) === name) doc.current.dim = { ...(undone ? before : after) };
  });
}
