/* SPDX-License-Identifier: Apache-2.0 */
/**
 * panelsdata.js — the data side of the palettes around the main drawing (0.12 CL.10). DOM-free, tested in Node (test/test-panels.mjs).
 *
 *   readDrawing(doc)                 → { sheet, problems, info, entityOf: Map sheet symbol id → entity id }   the drawing's circuit, read now
 *   selectedPart(doc, ids, read?)    → { entity, symbol } when exactly one selected object is a circuit part, else null
 *   writeSymbolAttrs(doc, read, symId, label) → how many attributes changed; writes the typed values and the picked-component attributes of one part into its
 *                                      block's attributes in ONE undo step (the part's TAG is never touched)
 *   propDefs(ents, doc, t)           → the descriptors the Properties panel shows for selected circuit blocks (api.props.section)
 *   clearCircuit(doc)                → how many objects were removed (parts, wires, net names, junction dots), ONE undo step
 *   boxOf(doc, ids)                  → { x0, y0, x1, y1 } round the given objects (for zoom)
 */
import { PARTS, prefixOf } from './parts.js';
import { readSheet, scanDrawing } from './fromdrawing.js';
import { readMeta, attTag, PICK_TAGS } from './drawblocks.js';

const srcOf = (doc) => ({ map: doc.space, blocks: doc.blocks });

export function readDrawing(doc, opts = {}) {
  const r = readSheet(srcOf(doc), { name: opts.name ?? (doc.meta?.name || '') });
  const entityOf = new Map();
  for (const [ent, sym] of r.info.symOfEntity) entityOf.set(sym, ent);
  return { ...r, entityOf };
}

/** The one circuit part among the selected ids (a wire, a net name or two objects give null). */
export function selectedPart(doc, ids, read = null) {
  const list = [...(ids || [])];
  if (list.length !== 1) return null;
  const e = doc.get(list[0]);
  if (!e || e.type !== 'insert') return null;
  const meta = readMeta(doc.blocks.get(e.block));
  if (!meta || meta.role !== 'part' || !PARTS[meta.part]) return null;
  const r = read || readDrawing(doc);
  const symbol = r.info.symOfEntity.get(e.id);
  return symbol ? { entity: e.id, symbol, type: meta.part } : null;
}

/** Write the typed values and picked-component attributes of sheet symbol `symId` onto its block. One undo step; the TAG is left as the drawing has it. */
export function writeSymbolAttrs(doc, read, symId, label = 'CRPICK') {
  const sym = read.sheet.symbol(symId), ent = read.entityOf.get(symId), cur = ent !== undefined ? doc.get(ent) : null;
  if (!sym || !cur) return 0;
  const want = {};
  for (const p of PARTS[sym.type].params) want[attTag(p.key)] = String(sym.attrs[p.key] ?? '');
  for (const k of PICK_TAGS) want[k] = String(sym.attrs[k.toLowerCase()] ?? '');
  const had = cur.attrs || {}, diff = {};
  for (const k of Object.keys(want)) if (String(had[k] ?? '') !== want[k]) diff[k] = want[k];
  const n = Object.keys(diff).length;
  if (!n) return 0;
  doc.change(label, () => { doc.update(cur.id, { ...cur, attrs: { ...had, ...diff } }); });
  return n;
}

/** Properties panel fields for selected circuit blocks of one part type: the name (tag) and each typed value with its unit. */
export function propDefs(ents, doc, t) {
  if (!ents.length || !doc) return [];
  let type = null;
  for (const e of ents) {
    if (e.type !== 'insert') return [];
    const meta = readMeta(doc.blocks.get(e.block));
    if (!meta || meta.role !== 'part' || !PARTS[meta.part]) return [];
    if (type && type !== meta.part) return [];
    type = meta.part;
  }
  const def = PARTS[type], out = [];
  const put = (e, K, v) => ({ ...e, attrs: { ...(e.attrs || {}), [K]: String(v ?? '').replace(/[\r\n]+/g, ' ').slice(0, 40) } });
  out.push({ key: 'type', kind: 'ro', label: t('circuit.pal.props.part'), get: () => t('part.' + type) });
  if (prefixOf(type) && ents.length === 1) out.push({ key: 'tag', kind: 'text', max: 20, label: t('param.tag'), get: (e) => String(e.attrs?.TAG ?? ''), set: (e, v) => put(e, 'TAG', String(v).replace(/\s+/g, '')) });
  for (const p of def.params) {
    const K = attTag(p.key), label = t('param.' + p.key) + (p.unit ? ' (' + p.unit + ')' : '');
    if (p.kind === 'bool') out.push({ key: p.key, kind: 'bool', label, get: (e) => String(e.attrs?.[K] ?? p.def) === 'yes', set: (e, v) => put(e, K, v ? 'yes' : 'no') });
    else out.push({ key: p.key, kind: 'text', max: 40, label, get: (e) => String(e.attrs?.[K] ?? ''), set: (e, v) => put(e, K, String(v).trim()) });
  }
  for (const k of ['MPN', 'MAKER', 'PACKAGE']) if (ents.length === 1 && String(ents[0].attrs?.[k] ?? '') !== '') out.push({ key: k.toLowerCase(), kind: 'ro', label: t('circuit.pal.props.' + k.toLowerCase()), get: (e) => String(e.attrs?.[k] ?? '') });
  return out;
}

/** Remove every circuit part, wire, net name and junction dot of the current space, in ONE undo step. */
export function clearCircuit(doc, label = 'CRNEW') {
  const sc = scanDrawing(srcOf(doc));
  const ids = [...sc.parts.map((p) => p.id), ...sc.wires.map((w) => w.id), ...sc.names.map((n) => n.id)];
  if (!ids.length) return 0;
  doc.change(label, () => { for (const id of ids) doc.remove(id, doc.space); });
  return ids.length;
}

/** A box round the entities with these ids: insert point, line / poly points (a part is about two grid cells each way). */
export function boxOf(doc, ids, pad = 60) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  const add = (x, y, p = 0) => { if (Number.isFinite(x) && Number.isFinite(y)) { x0 = Math.min(x0, x - p); y0 = Math.min(y0, y - p); x1 = Math.max(x1, x + p); y1 = Math.max(y1, y + p); } };
  for (const id of ids) {
    const e = doc.get(id); if (!e) continue;
    if (e.type === 'insert') add(e.x, e.y, pad);
    else if (Array.isArray(e.pts)) for (const q of e.pts) add(q.x, q.y, pad / 3);
    else { add(e.x1, e.y1, pad / 3); add(e.x2, e.y2, pad / 3); }
  }
  return Number.isFinite(x0) ? { x0, y0, x1, y1 } : null;
}
