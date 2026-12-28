/* SPDX-License-Identifier: Apache-2.0 */
/**
 * xref-inplace.js — edit a linked drawing in place (MW.1335). DOM-free: xref-edit-ui.js asks the file and writes it,
 * commands.js (REFEDIT, REFCLOSE) calls that.
 *
 * The session is doc.refEdit, as for a block (commands.js openRefEdit), with `link` added. The link's objects are copies placed
 * where the reference shows them. After every step of the session the link's block is made again from them (Doc.editHooks, so the
 * block follows inside the same undo step): every reference shows the change, and Undo takes both back.
 *
 * Writing back never starts from the link's block. It starts from a full read of the linked file (`raw`, the input of doc.load())
 * and changes only what the person changed: matchFile() pairs each object of the link with its object in that read, fileDrawing()
 * applies the edits to the read, and missingFrom() compares the written file with it before anything is replaced.
 */
import { Doc } from './doc.js';
import { insertMatrix, mInverse, txEntity } from './geom.js';
import { stripOverlays, isXrefRoot } from './xref.js';

const copy = (o) => JSON.parse(JSON.stringify(o));
const num = (v) => Math.abs(v ?? 1);

/** Why this reference cannot be edited, before its file is looked at → a text key, or null. */
export function linkRefusal(doc, refId) {
  if (doc.refEdit) return 'cmd.refedit.already';
  if (doc.blockEdit) return 'cmd.refedit.bedit';
  const e = doc.get(refId), blk = e?.type === 'insert' ? doc.blocks.get(e.block) : null;
  if (!blk?.xref) return 'cmd.refedit.noref';
  if (!isXrefRoot(blk)) return 'xref.inplace.nested';
  if (blk.xref.ifc) return 'xref.inplace.ifc';
  if (blk.xref.loaded === false || !blk.entities.length) return 'xref.inplace.unloaded';
  if (Math.abs(num(e.sx) - num(e.sy)) > 1e-9 * Math.max(num(e.sx), num(e.sy))) return 'xref.inplace.nonuniform';
  if (doc.liveHook) return 'xref.inplace.live';
  return null;
}

/** A text for one object that is the same for the file's object and the link's copy of it. */
function sig(e) {
  const o = { ...e, layer: e.layer || '0', color: e.color ?? null };
  delete o.id; delete o.key;
  return JSON.stringify(o, (k, v) => (v && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.keys(v).sort().map((x) => [x, v[x]])) : v));
}
const strip = (root, n) => (typeof n === 'string' && n.startsWith(root + '|') ? n.slice(root.length + 1) : n);
/** A link's object with the names the linked file knows: "Plan|Walls" → "Walls". */
export function toFileNames(root, e) {
  const c = { ...e, layer: strip(root, e.layer || '0') };
  delete c.id; delete c.key;
  if (c.block !== undefined) c.block = strip(root, c.block);
  return c;
}

/**
 * Pair the link's objects with those of the file as read now → [index into raw.entities] in the link's order, or null when the
 * two do not hold the same objects (the link must be reloaded first). Overlay links of the file are not part of the link.
 */
export function matchFile(raw, doc, name) {
  const blk = doc.blocks.get(name);
  const overlay = new Set((raw.blocks || []).filter((b) => b.xref && b.xref.of === undefined && b.xref.overlay).map((b) => b.name));
  const queues = new Map();
  let n = 0;
  (raw.entities || []).forEach((e, i) => {
    if (e.type === 'insert' && overlay.has(e.block)) return;
    const k = sig(e);
    if (!queues.has(k)) queues.set(k, []);
    queues.get(k).push(i); n++;
  });
  if (n !== blk.entities.length) return null;
  const out = [];
  for (const e of blk.entities) {
    const q = queues.get(sig(toFileNames(name, e)));
    if (!q?.length) return null;
    out.push(q.shift());
  }
  return out;
}

/** What the drawing holds that is not the link and not the working set: did anything of the person's own change? */
export function ownState(doc, name, skip = null) {
  const p = name + '|', mine = (n) => n === name || n.startsWith(p);
  const list = (m) => [...m.values()].filter((e) => !skip?.has(e.id)).map(sig);
  return JSON.stringify([list(doc.model), doc.layouts.map((l) => [l.name, l.paper, list(l.entities)]),
    [...doc.layers.values()].filter((l) => !mine(l.name)), [...doc.blocks.values()].filter((b) => !mine(b.name)).map((b) => [b.name, b.base, b.entities.map(sig)])]);
}

/** Start the session (after linkRefusal and matchFile). One undo step, which Undo does not pass while the session runs. */
export function openLinkEdit(doc, refId, { wall = '' } = {}) {
  const ref = doc.get(refId), name = ref.block, blk = doc.blocks.get(name);
  const m = insertMatrix(ref, blk), mark = doc.mark(), ids = new Set(), map = doc.space;
  const items = [];
  const link = { name, items, opening: true, wasDirty: doc.dirty, own: ownState(doc, name), current: doc.layerState().current };
  doc.refEdit = { ref: ref.id, name, map, ids, m, mark, attdefs0: [], link };
  doc.change('REFEDIT', () => {
    for (const orig of blk.entities) {
      const added = doc.add(txEntity({ color: null, ...orig }, m), map);
      items.push({ id: added.id, orig, placed: added });
    }
    // the link's layer of the current layer's name, when it has one, is the current layer while the session runs
    const s = doc.layerState(), want = name + '|' + s.current;
    if (s.list.some((l) => l.name === want)) { s.current = want; doc.setLayerState(s); }
  });
  link.opening = false;
  const step = doc.undoStack[doc.undoStack.length - 1];
  if (step && wall) step.wall = wall;
  link.step = step;
  return { n: ids.size };
}

/** The link's layer of a host layer's name, made with that layer's look when the link has none. Layer 0 is the same in both. */
function linkLayer(doc, root, layer) {
  if (!layer || layer === '0' || layer.startsWith(root + '|')) return layer || '0';
  const want = root + '|' + layer;
  const s = doc.layerState();
  const had = s.list.find((l) => l.name.toUpperCase() === want.toUpperCase());
  if (had) return had.name;
  const look = s.list.find((l) => l.name === layer);
  s.list.push({ color: 7, on: true, frozen: false, locked: false, plot: true, linetype: 'Continuous', lineweight: -3, ...look, name: want });
  doc.setLayerState(s);
  return want;
}
/** A block of this drawing put into the link (as "Plan|Door") when something drawn in the session refers to it. */
function linkBlock(doc, root, block, seen = new Set()) {
  if (!block || block.startsWith(root + '|') || block === root) return block;
  const want = root + '|' + block, b = doc.blocks.get(block);
  if (doc.blocks.has(want)) return want;
  if (!b || b.xref || seen.has(block)) return block;   // another link: saving says so
  seen.add(block);
  const fix = (e) => ({ ...e, layer: linkLayer(doc, root, e.layer), ...(e.block !== undefined ? { block: linkBlock(doc, root, e.block, seen) } : {}) });
  doc.defineBlock({ ...b, name: want, entities: b.entities.map(fix), ...(b.attdefs ? { attdefs: b.attdefs.map((d) => ({ ...d, layer: linkLayer(doc, root, d.layer) })) } : {}), xref: { of: root } });
  return want;
}

/** The working set back in the link's own space: { entities (the link's block, host names), removed, changed, added }. */
export function sessionEdits(doc) {
  const re = doc.refEdit, inv = mInverse(re.m), root = re.name;
  const out = { entities: [], removed: [], changed: [], added: [] };
  const back = (x) => { const c = txEntity(x, inv); delete c.id; delete c.key; return c; };
  const known = new Set();
  re.link.items.forEach((it, i) => {
    known.add(it.id);
    const now = re.map.get(it.id);
    if (!now) { out.removed.push(i); return; }
    if (now === it.placed) { out.entities.push(it.orig); return; }   // untouched: exactly as it was, no rounding
    const c = back(now);
    if (it.orig.handle !== undefined) c.handle = it.orig.handle;
    out.changed.push({ i, entity: c });
    out.entities.push(c);
  });
  for (const id of re.ids) {
    const now = re.map.get(id);
    if (!now || known.has(id)) continue;
    const c = back(now);
    c.layer = c.layer || root;
    out.added.push(c);
    out.entities.push(c);
  }
  return out;
}

/** After each step of the session: names into the link's, then the link's block made again. */
function follow(doc, ops) {
  const re = doc.refEdit, link = re?.link;
  if (!link || link.opening) return;
  const touched = ops.filter((op) => op.map === re.map && re.ids.has(op.id));
  if (!touched.length) return;
  for (const op of touched) {
    const e = re.map.get(op.id);
    if (!e) continue;
    const layer = linkLayer(doc, re.name, e.layer);
    const block = e.block !== undefined ? linkBlock(doc, re.name, e.block) : undefined;
    if (layer !== e.layer || block !== e.block) doc.update(e.id, { ...e, layer, ...(block !== undefined ? { block } : {}) }, re.map);
  }
  doc.defineBlock({ ...doc.blocks.get(re.name), entities: sessionEdits(doc).entities });
}
Doc.editHooks.add(follow);

/** REFCLOSE Discard: the drawing as it was when the session began, the link's block the very same. */
export function discardLinkEdit(doc) {
  const re = doc.refEdit;
  if (!re?.link) return null;
  if (re.link.step) delete re.link.step.wall;
  doc.refEdit = null;
  while (doc.undoStack.length > re.mark && doc.undo() !== null);
  doc.redoStack.length = 0;
  if (!re.link.wasDirty && ownState(doc, re.name) === re.link.own) doc.markSaved();
  return re;
}

/**
 * The link's block (and its own blocks) as the written file reads, so that the two hold the same objects. Links inside the link
 * and what they loaded stay as they are.
 */
function asInFile(doc, root, drawing) {
  const src = stripOverlays(drawing), p = root + '|';
  const own = new Map((src.blocks || []).map((b) => [b.name, p + b.name]));
  const lay = (n) => (!n || n === '0' ? '0' : p + n);
  const map = (e) => { const c = { ...e, layer: lay(e.layer) }; delete c.id; if (c.block !== undefined && own.has(c.block)) c.block = own.get(c.block); return c; };
  for (const b of src.blocks || []) {
    if (b.xref) continue;
    doc.defineBlock({ name: p + b.name, base: b.base || { x: 0, y: 0 }, entities: (b.entities || []).map(map), ...(b.attdefs?.length ? { attdefs: b.attdefs.map((d) => ({ ...d, layer: lay(d.layer) })) } : {}), xref: { of: root } });
  }
  doc.defineBlock({ ...doc.blocks.get(root), entities: (src.entities || []).map(map) });
}

/**
 * The session's end after the file is written: the copies go, the link's block stays edited. The whole session is one step
 * that Undo does not pass (the file is written); the drawing counts as changed only if something of its own changed.
 */
export function keepLinkEdit(doc, { wall, written = null }) {
  const re = doc.refEdit;
  const edits = sessionEdits(doc);
  if (re.link.step) delete re.link.step.wall;
  doc.refEdit = null;
  doc.change('REFEDIT', () => {
    for (const id of re.ids) if (re.map.has(id)) doc.remove(id, re.map);
    doc.defineBlock({ ...doc.blocks.get(re.name), entities: edits.entities });
    if (written) asInFile(doc, re.name, written);
    const s = doc.layerState();
    if (s.list.some((l) => l.name === re.link.current) && s.current !== re.link.current) { s.current = re.link.current; doc.setLayerState(s); }
  });
  doc.squash(re.mark, 'REFEDIT');
  const step = doc.undoStack[doc.undoStack.length - 1];
  if (step) step.wall = wall;
  doc.redoStack.length = 0;
  if (!re.link.wasDirty && ownState(doc, re.name) === re.link.own) doc.markSaved();
  return re;
}

/**
 * The linked file's drawing with the session's edits: `raw` (the full read) is not changed. → { drawing } or { problem: key, what }
 * Layers and blocks the file does not have yet come from the link's own ("Plan|X" → "X"); settings this drawing made on layers the
 * file already has stay here.
 */
export function fileDrawing(raw, doc, match) {
  const re = doc.refEdit, root = re.name, edits = sessionEdits(doc);
  // names as the file spells them: a second spelling of one name would become a second layer (DXF R12 holds capitals)
  const spell = (list) => { const m = new Map((list || []).map((x) => [String(x.name).toUpperCase(), x.name])); return (n) => (n === undefined ? n : m.get(String(n).toUpperCase()) ?? n); };
  const layerName = spell(raw.layers), blockName = spell(raw.blocks);
  const toFile = (e) => { const c = toFileNames(root, e); c.layer = layerName(c.layer); if (c.block !== undefined) c.block = blockName(c.block); return c; };
  const changed = new Map(edits.changed.map((c) => [match[c.i], c.entity]));
  const removed = new Set(edits.removed.map((i) => match[i]));
  const entities = [];
  (raw.entities || []).forEach((e, i) => {
    if (removed.has(i)) return;
    entities.push(changed.has(i) ? toFile(changed.get(i)) : e);
  });
  const added = edits.added.map(toFile);
  entities.push(...added);
  const layers = [...(raw.layers || [])], blocks = [...(raw.blocks || [])];
  const have = new Set(layers.map((l) => String(l.name).toUpperCase()));
  const haveBlock = new Set(blocks.map((b) => String(b.name).toUpperCase()));
  const linetypes = [...(raw.linetypes || [])];
  const haveLt = new Set(linetypes.map((l) => String(l.name).toUpperCase()));
  const needLt = (n) => {
    if (!n || haveLt.has(n.toUpperCase())) return;
    const l = doc.linetypes?.get(n);
    if (l) { linetypes.push(copy(l)); haveLt.add(n.toUpperCase()); }
  };
  const needLayer = (n) => {
    if (!n || n === '0' || have.has(n.toUpperCase())) return;
    const l = doc.layers.get(root + '|' + n);
    layers.push({ ...(l || { color: 7 }), name: n });
    have.add(n.toUpperCase());
    needLt(l?.linetype);
  };
  let problem = null;
  const need = (e) => {
    needLayer(e.layer);
    needLt(e.linetype);
    if (e.block === undefined || haveBlock.has(String(e.block).toUpperCase())) return;
    const b = doc.blocks.get(root + '|' + e.block);
    if (!b || b.xref?.of !== root) { problem = { problem: 'xref.inplace.save.block', what: e.block }; return; }
    haveBlock.add(String(e.block).toUpperCase());
    const inner = b.entities.map((x) => toFileNames(root, x));
    const { xref, ...plain } = b; void xref;
    blocks.push({ ...plain, name: e.block, entities: inner, ...(b.attdefs ? { attdefs: b.attdefs.map((d) => ({ ...d, layer: strip(root, d.layer) })) } : {}) });
    for (const x of inner) need(x);
  };
  for (const e of [...[...changed.values()].map(toFile), ...added]) need(e);
  if (problem) return problem;
  return { drawing: { ...raw, entities, layers, blocks, ...(linetypes.length ? { linetypes } : {}) }, edits };
}

/** What the written file (read again) lacks against the drawing that was meant to be written → [words]; empty = nothing lost. */
export function missingFrom(meant, back) {
  const out = [];
  const up = (s) => String(s).toUpperCase();
  if ((back.entities || []).length < (meant.entities || []).length) out.push('objects ' + (back.entities || []).length + '/' + (meant.entities || []).length);   // i18n-ignore: put into a translated line
  const layouts = new Map((back.layouts || []).map((l) => [up(l.name), l]));
  for (const l of meant.layouts || []) {
    const got = layouts.get(up(l.name));
    if (!got || (got.entities || []).length < (l.entities || []).length) out.push('layout ' + l.name);   // i18n-ignore
  }
  const blocks = new Map((back.blocks || []).map((b) => [up(b.name), b]));
  for (const b of meant.blocks || []) {
    if (b.name.startsWith('*') || (b.xref && !b.entities?.length)) continue;
    const got = blocks.get(up(b.name));
    if (!got || (got.entities || []).length < (b.entities || []).length) out.push('block ' + b.name);   // i18n-ignore
  }
  const layers = new Set((back.layers || []).map((l) => up(l.name)));
  for (const l of meant.layers || []) if (l.name && !layers.has(up(l.name))) out.push('layer ' + l.name);   // i18n-ignore
  return out;
}

/** What the reader could not keep of a file → "TYPE ×n, …" ('' = all of it was read). Such a file is not written over. */
export function notKept(raw) {
  const r = raw.report || {};
  const list = Object.entries(r.skipped || {}).filter(([, n]) => n > 0).map(([k, n]) => k + ' ×' + n);
  if (r.olesSkipped) list.push('OLE ×' + r.olesSkipped);
  if (r.xrecSkipped) list.push('XRECORD ×' + r.xrecSkipped);
  return list.join(', ');
}
