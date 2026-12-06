/* SPDX-License-Identifier: Apache-2.0 */
/**
 * todrawing.js: put fluid power content on the main drawing (FX.760). DOM-free, no CadCraft import: it works on a Doc through the same calls the commands use
 * (doc.change, doc.addLayer, doc.defineBlock, doc.add, doc.update, doc.remove).
 *
 *   partInsert(PARTS, type, { x, y, turns, tag, values })  -> { block, entity }
 *   buildContent(PARTS, spec)                              -> { inserts: [...], lines: [...], settings, ... }    a circuit spec (the examples) as drawing content
 *   placeContent(doc, PARTS, content, { map })             one change: layers, blocks, entities
 *   clearCircuit(doc)                                      remove every part, line, net name, dot and settings of the current space (ONE undo step)
 *   ensureDefs(doc, PARTS, types)                          layers and blocks (every variant) for these types
 * A spec part is { id, type, at: [x, y], turns, params: { SI }, sched: [[t, v]], mass, force: [[t, F]], inertia, torque: [[t, T]] }; a spec line is
 * { pts: ['V1.P', [x, y], 'RV.P', ...], pilot }: a port name is resolved to its place on the drawing, and a point that differs in both x and y from
 * the one before gets an orthogonal corner (horizontal first).
 */
import { partBlock, allBlocks, partAttrs, LAYER_DEFS, LAYER_PART, LAYER_LINE, LAYER_PILOT, LAYER_NET, siText, blockName, netNameBlock, dotBlock, settingsBlock, readMeta, SETTINGS_TAGS, SCHED, LOAD_MASS, LOAD_FORCE, LOAD_INERTIA, LOAD_TORQUE, attTag } from './blocks.js';
import { symbolOf, variantFor, GRID } from './symbols.js';
import { scanDrawing, tableText, mediumOptText } from './fromdrawing.js';

export const snap = (p) => ({ x: Math.round(p.x / GRID) * GRID, y: Math.round(p.y / GRID) * GRID });

/** the insert of one part; `values` are SI numbers by catalogue name (and SCHED / LMASS ... text by their attribute names) */
export function partInsert(PARTS, type, { x = 0, y = 0, turns = 0, tag = '', values = {} } = {}) {
  const attrs = partAttrs(PARTS, type, { tag, values });
  const va = { CENTRE: attrs.CENTRE, NORMALLYOPEN: attrs.NORMALLYOPEN };
  const block = partBlock(PARTS, type, va, turns);   // the block is drawn turned (text upright); the insert itself is not turned
  return { block, entity: { type: 'insert', block: block.name, x, y, sx: 1, sy: 1, rot: 0, layer: LAYER_PART, color: null, attrs } };
}
/** a port's place in the drawing for an insert at (x, y) turned `turns` quarter turns counter-clockwise */
export function portAt(type, name, { x = 0, y = 0, turns = 0 } = {}, attrs = {}) {
  const sym = symbolOf(type, attrs, turns), p = sym.ports.find((q) => q.name === name);
  return p ? { x: x + p.x, y: y + p.y } : null;
}

/** a spec -> drawing content */
export function buildContent(PARTS, spec) {
  const inserts = [], where = new Map();
  for (const p of spec.parts) {
    const values = { ...(p.params || {}) };
    if (p.sched) values[SCHED] = tableText(p.sched);
    if (p.mass !== undefined) values[p.type === 'motor' ? LOAD_INERTIA : LOAD_MASS] = siText(p.mass);
    if (p.inertia !== undefined) values[LOAD_INERTIA] = siText(p.inertia);
    if (p.force) values[LOAD_FORCE] = tableText(p.force);
    if (p.torque) values[LOAD_TORQUE] = tableText(p.torque);
    const attrsForVariant = { CENTRE: values.centre, NORMALLYOPEN: values.normallyOpen === undefined ? undefined : String(values.normallyOpen) };
    const ins = partInsert(PARTS, p.type, { x: p.at[0], y: p.at[1], turns: p.turns || 0, tag: p.id, values });
    inserts.push(ins);
    where.set(p.id, { type: p.type, at: { x: p.at[0], y: p.at[1], turns: p.turns || 0 }, attrs: attrsForVariant });
  }
  const resolve = (r) => {
    if (Array.isArray(r)) return { x: r[0], y: r[1] };
    const [id, port] = String(r).split('.'), w = where.get(id);
    if (!w) throw new Error('spec: no part ' + id);   // i18n-ignore (a programming error in an example)
    const q = portAt(w.type, port, w.at, w.attrs);
    if (!q) throw new Error('spec: ' + id + ' has no port ' + port);   // i18n-ignore
    return q;
  };
  const lines = [];
  for (const ln of spec.lines || []) {
    const pts = [];
    for (const ref of ln.pts) {
      const q = resolve(ref), prev = pts[pts.length - 1];
      if (prev && prev.x !== q.x && prev.y !== q.y) pts.push({ x: q.x, y: prev.y });
      if (!prev || prev.x !== q.x || prev.y !== q.y) pts.push(q);
    }
    if (pts.length >= 2) lines.push({ pts, pilot: !!ln.pilot });
  }
  const names = (spec.names || []).map((n) => ({ at: resolve(n.at), name: n.name }));
  return { inserts, lines, names, settings: spec.settings || null, tags: spec.parts.map((p) => p.id), types: [...new Set(spec.parts.map((p) => p.type))], spec };
}

/** the layers, and the blocks of these types as drawn upright and unturned; a turned or variant block is defined when a part of it is placed */
export function ensureDefs(doc, PARTS, types) {
  for (const [name, d] of Object.entries(LAYER_DEFS)) if (!doc.layers.has(name)) doc.addLayer({ name, ...d });
  for (const t of types) { const b = partBlock(PARTS, t); if (!doc.blocks.has(b.name)) doc.defineBlock(b); }
}
const lineEntity = (pts, pilot) => (pts.length === 2
  ? { type: 'line', layer: pilot ? LAYER_PILOT : LAYER_LINE, color: null, x1: pts[0].x, y1: pts[0].y, x2: pts[1].x, y2: pts[1].y }
  : { type: 'poly', layer: pilot ? LAYER_PILOT : LAYER_LINE, color: null, closed: false, pts: pts.map((q) => ({ x: q.x, y: q.y, b: 0 })) });
export const lineEntityOf = lineEntity;

/** the settings insert attributes from { medium, tEnd, maxStep, rtol, init, mediumOpt } */
export function settingsAttrs(s = {}) {
  return { MEDIUM: s.medium || '', TEND: s.tEnd !== undefined ? siText(s.tEnd) : '', MAXSTEP: s.maxStep !== undefined ? siText(s.maxStep) : '', RTOL: s.rtol !== undefined ? siText(s.rtol) : '', INIT: s.init || '', MEDIUMOPT: mediumOptText(s.mediumOpt || {}) };
}
/** Add content in ONE change (the caller wraps it in doc.change or passes `own: true`). */
export function placeContent(doc, PARTS, content, { map = doc.space, offset = { x: 0, y: 0 }, label = 'FPEXAMPLE' } = {}) {
  const ids = [];
  const body = () => {
    ensureDefs(doc, PARTS, content.types);
    for (const i of content.inserts) if (!doc.blocks.has(i.block.name)) doc.defineBlock(i.block);
    for (const i of content.inserts) ids.push(doc.add({ ...i.entity, x: i.entity.x + offset.x, y: i.entity.y + offset.y }, map).id);
    for (const ln of content.lines) ids.push(doc.add(lineEntity(ln.pts.map((q) => ({ x: q.x + offset.x, y: q.y + offset.y })), ln.pilot), map).id);
    if (content.names.length) {
      const nb = netNameBlock(); if (!doc.blocks.has(nb.name)) doc.defineBlock(nb);
      for (const n of content.names) ids.push(doc.add({ type: 'insert', block: nb.name, x: n.at.x + offset.x, y: n.at.y + offset.y, sx: 1, sy: 1, rot: 0, layer: LAYER_NET, color: null, attrs: { NET: n.name } }, map).id);
    }
    if (content.settings) ids.push(putSettings(doc, content.settings, map, { x: offset.x, y: offset.y + (content.settingsY ?? -120) }));
  };
  doc.change(label, body);
  return ids;
}
/** add or update the settings insert */
export function putSettings(doc, s, map = doc.space, at = { x: 0, y: -160 }) {
  const sc = scanDrawing({ map, blocks: doc.blocks }, {});
  const attrs = settingsAttrs(s);
  const blk = settingsBlock();
  if (!doc.blocks.has(blk.name)) doc.defineBlock(blk);
  for (const [name, d] of Object.entries(LAYER_DEFS)) if (!doc.layers.has(name)) doc.addLayer({ name, ...d });
  if (sc.settings) { const e = sc.settings.e; doc.update(e.id, { ...e, attrs: { ...(e.attrs || {}), ...attrs } }, map); return e.id; }
  return doc.add({ type: 'insert', block: blk.name, x: at.x, y: at.y, sx: 1, sy: 1, rot: 0, layer: LAYER_NET, color: null, attrs }, map).id;
}
/** the circuit-owned entities of the current space (parts, lines, names, dots, settings) */
export function circuitIds(doc, PARTS) {
  const sc = scanDrawing({ map: doc.space, blocks: doc.blocks }, PARTS);
  return [...sc.parts.map((p) => p.id), ...sc.lines.map((w) => w.id), ...sc.names.map((n) => n.id), ...sc.dots.map((d) => d.id), ...(sc.settings ? [sc.settings.id] : [])];
}
export function clearCircuit(doc, PARTS, label = 'FPNEW') {
  const ids = circuitIds(doc, PARTS);
  if (!ids.length) return 0;
  doc.change(label, () => { for (const id of ids) doc.remove(id, doc.space); });
  return ids.length;
}
/** does the drawing hold a circuit, and where (bounds of its parts and lines) */
export function holdsCircuit(doc, PARTS) {
  const sc = scanDrawing({ map: doc.space, blocks: doc.blocks }, PARTS);
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  const add = (x, y) => { if (Number.isFinite(x) && Number.isFinite(y)) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); } };
  for (const p of sc.parts) add(p.e.x, p.e.y);
  for (const w of sc.lines) for (const q of w.pts) add(q.x, q.y);
  return { holds: sc.parts.length > 0, parts: sc.parts.length, lines: sc.lines.length, box: Number.isFinite(x0) ? { x0, y0, x1, y1 } : null };
}
export { readMeta, SETTINGS_TAGS, attTag, variantFor };
