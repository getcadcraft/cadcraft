/* SPDX-License-Identifier: Apache-2.0 */
/**
 * drawkeep.js — what the add-on keeps up to date on the drawing after every change, inside the SAME undo step (0.12 CL.8). DOM-free.
 * Run from api.drawing.afterChange (core/drawing.js); the Node tests run it on CadCraft's own Doc through Doc.editHooks.
 *   1. Junction dots: a junction part with AUTO = 1 sits where a wire end meets two other ends or the middle of another wire and no
 *      pin is there; one is added where it is missing and removed where it no longer marks a junction. A junction part the person
 *      placed (no AUTO) is never touched.
 *   2. A switch shows its state: CR_SW_CLOSED / CR_SW_OPEN follows the CLOSED attribute.
 * A drawing without circuit content is left alone at once.
 */
import { scanDrawing, connectivity } from './fromdrawing.js';
import { readMeta, partBlock, partAttrs, blockName, LAYER_PART, LAYER_COLORS, isWireLayer } from './drawblocks.js';

const isAuto = (p) => p.type === 'JUNCTION' && String(p.attrs.AUTO ?? '') === '1';

/** Does a change touch circuit content? */
export function relevant(doc, ops) {
  for (const o of ops) {
    if (o.block && /^CR_/.test(o.block)) return true;
    for (const e of [o.before, o.after]) {
      if (!e) continue;
      if (e.type === 'insert' && (/^CR_/.test(e.block) || readMeta(doc.blocks.get(e.block)))) return true;
      if ((e.type === 'line' || e.type === 'poly') && isWireLayer(e.layer)) return true;
    }
  }
  return false;
}

/** The spaces (Maps) a change touched with circuit content. */
function mapsOf(doc, ops) {
  const out = new Set();
  for (const o of ops) {
    if (!o.map) continue;
    for (const e of [o.before, o.after]) {
      if (!e) continue;
      if ((e.type === 'insert' && (/^CR_/.test(e.block) || readMeta(doc.blocks.get(e.block)))) || ((e.type === 'line' || e.type === 'poly') && isWireLayer(e.layer))) out.add(o.map);
    }
  }
  return out;
}

/** The hook body: (doc, ops) inside a change. → { added, removed, switched }. */
export function keepUp(doc, ops) {
  const r = { added: 0, removed: 0, switched: 0 };
  if (doc.blockEdit && ops.every((o) => o.map === doc.blockEdit.map)) return r;   // editing a block definition: not a circuit
  for (const map of mapsOf(doc, ops)) keepMap(doc, map, r);
  return r;
}

function keepMap(doc, map, r) {
  const sc = scanDrawing({ map, blocks: doc.blocks });
  if (!sc.parts.length && !sc.wires.length) return;
  for (const p of sc.parts) {   // switch state
    if (p.type !== 'SW') continue;
    const want = blockName('SW', { closed: p.attrs.CLOSED });
    if (p.e.block === want) continue;
    if (!doc.blocks.has(want)) doc.defineBlock(partBlock('SW', { closed: p.attrs.CLOSED }));
    doc.update(p.id, { ...p.e, block: want }, map); r.switched++;
  }
  const cn = connectivity(sc, { ignorePart: isAuto });
  const have = sc.parts.filter(isAuto), left = cn.junctions.map((j) => ({ ...j, used: false }));
  const t2 = 0.5 * 0.5;
  for (const p of have) {
    const at = p.e, hit = left.find((j) => !j.used && (j.x - at.x) ** 2 + (j.y - at.y) ** 2 <= t2);
    if (hit) hit.used = true; else { doc.remove(p.id, map); r.removed++; }
  }
  const missing = left.filter((j) => !j.used);
  if (!missing.length) return;
  const blk = partBlock('JUNCTION');
  if (!doc.blocks.has(blk.name)) doc.defineBlock(blk);
  for (const [name, color] of Object.entries(LAYER_COLORS)) if (!doc.layers.has(name)) doc.addLayer({ name, color });
  for (const j of missing) { doc.add({ type: 'insert', block: blk.name, x: j.x, y: j.y, sx: 1, sy: 1, rot: 0, layer: LAYER_PART, color: null, attrs: partAttrs('JUNCTION', { values: { auto: '1' } }) }, map); r.added++; }
}

/** Install the hook on the Doc class (Node tests, and the add-on through api.drawing.afterChange). Returns remove(). */
export function installOn(Doc) {
  const h = (doc, ops) => { if (relevant(doc, ops)) keepUp(doc, ops); };
  Doc.editHooks.add(h);
  return () => Doc.editHooks.delete(h);
}
