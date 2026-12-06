/* SPDX-License-Identifier: Apache-2.0 */
/**
 * keep.js: what the add-on keeps up to date on the drawing after every change, inside the SAME undo step (FX.760). DOM-free.
 * Run from api.drawing.afterChange (main.js); the Node test runs it on CadCraft's own Doc through Doc.editHooks.
 *   1. Junction dots: a dot (FP_DOT, AUTO = 1) sits where a line end meets two other ends or the middle of another line and no port is there;
 *      one is added where it is missing and removed where it no longer marks a junction. A crossing has no dot. A dot the person placed (no AUTO) is never touched.
 *   2. A valve's picture follows its parameter: the 4/3 valve's centre (closed, open, tandem, float) and a 2/2 or 3/2 valve that is open at rest.
 * A drawing without fluid power content is left alone at once.
 */
import { scanDrawing, connectivity } from './fromdrawing.js';
import { readMeta, partBlock, dotBlock, LAYER_PART, LAYER_DEFS, isLineLayer, blockName, variantOfAttrs, turnsOfName } from './blocks.js';

const isFp = (doc, e) => e && ((e.type === 'insert' && (/^FP_/.test(e.block) || readMeta(doc.blocks.get(e.block)))) || ((e.type === 'line' || e.type === 'poly') && isLineLayer(e.layer)));

export function relevant(doc, ops) {
  for (const o of ops) {
    if (o.block && /^FP_/.test(o.block)) return true;
    if (isFp(doc, o.before) || isFp(doc, o.after)) return true;
  }
  return false;
}
function mapsOf(doc, ops) {
  const out = new Set();
  for (const o of ops) { if (o.map && (isFp(doc, o.before) || isFp(doc, o.after))) out.add(o.map); }
  return out;
}
/** the hook body: (doc, ops, PARTS) inside a change -> { added, removed, switched } */
export function keepUp(doc, ops, PARTS) {
  const r = { added: 0, removed: 0, switched: 0 };
  if (doc.blockEdit && ops.every((o) => o.map === doc.blockEdit.map)) return r;   // editing a block definition: not a circuit
  for (const map of mapsOf(doc, ops)) keepMap(doc, map, r, PARTS);
  return r;
}
function keepMap(doc, map, r, PARTS) {
  const sc = scanDrawing({ map, blocks: doc.blocks }, PARTS);
  if (!sc.parts.length && !sc.lines.length) return;
  for (const p of sc.parts) {   // the picture follows the parameter
    const suffix = variantOfAttrs(p.type, p.attrs);
    const turns = turnsOfName(p.e.block), want = blockName(p.type, suffix, turns);
    if (p.e.block === want) continue;
    if (!doc.blocks.has(want)) doc.defineBlock(partBlock(PARTS, p.type, { CENTRE: p.attrs.CENTRE, NORMALLYOPEN: p.attrs.NORMALLYOPEN }, turns));
    if (!doc.blocks.has(want)) continue;
    doc.update(p.id, { ...p.e, block: want }, map); r.switched++;
  }
  const cn = connectivity(sc);
  const have = sc.dots.filter((d) => d.auto), left = cn.junctions.map((j) => ({ ...j, used: false }));
  const t2 = 0.5 * 0.5;
  for (const d of have) {
    const at = d.e, hit = left.find((j) => !j.used && (j.x - at.x) ** 2 + (j.y - at.y) ** 2 <= t2);
    if (hit) hit.used = true; else { doc.remove(d.id, map); r.removed++; }
  }
  const missing = left.filter((j) => !j.used);
  if (!missing.length) return;
  const blk = dotBlock();
  if (!doc.blocks.has(blk.name)) doc.defineBlock(blk);
  for (const [name, d] of Object.entries(LAYER_DEFS)) if (!doc.layers.has(name)) doc.addLayer({ name, ...d });
  for (const j of missing) { doc.add({ type: 'insert', block: blk.name, x: j.x, y: j.y, sx: 1, sy: 1, rot: 0, layer: LAYER_PART, color: null, attrs: { AUTO: '1' } }, map); r.added++; }
}
export function installOn(Doc, PARTS) {
  const h = (doc, ops) => { if (relevant(doc, ops)) keepUp(doc, ops, PARTS); };
  Doc.editHooks.add(h);
  return () => Doc.editHooks.delete(h);
}
