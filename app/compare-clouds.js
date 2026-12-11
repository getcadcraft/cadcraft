/* SPDX-License-Identifier: Apache-2.0 */
/**
 * compare-clouds.js — where a compare's changes are, and revision clouds round them (MW.230). DOM-free; used by the History
 * panel's compare and by Compare with a file.
 *
 *   changeItems(space, blocksA, blocksB) → [{ kind: 'added' | 'removed' | 'changed', box }]
 *       `space` is one entry of compareDrawings().spaces. A changed object's box holds both its old and its new place; a removed
 *       one is where it was. Objects on the cloud layer and construction lines (no extents) are left out.
 *   groupBoxes(boxes, gap) → [box]        boxes no further than `gap` apart become one, until no two are that close
 *   rectCloud(box, arc) → poly fields     a rectangular revision cloud, corners kept, arcs about `arc` long, bulging outward
 *   textSize(doc) → dimension text height × dimension scale          defaultGap(doc) → 5 × that
 *   drawChangeClouds(doc, result, blocks: { a, b }, { gap, label }) → { clouds, changes, hidden }
 *       one cloud on layer REV-CLOUD (made if missing) round each group of changes of the open space; one undo step.
 */
import { entityBounds, textCorners, emptyBounds, validBounds, growPt, CLOUD_BULGE } from './geom.js';
import { revcloudArc } from './revcloud-scale.js';

export const CLOUD_LAYER = 'REV-CLOUD';
export const CLOUD_COLOR = 6;   // magenta: none of the compare's own colours
const MAX_PER_SIDE = 400;

export function boxOf(e, blocks) {
  if (!e || String(e.layer).toUpperCase() === CLOUD_LAYER) return null;
  let b = emptyBounds();
  try {
    if (e.type === 'text') for (const p of textCorners(e)) growPt(b, p.x, p.y);
    else b = entityBounds(e, blocks);
  } catch { return null; }
  return validBounds(b) && [b.minX, b.minY, b.maxX, b.maxY].every(Number.isFinite) ? { minX: b.minX, minY: b.minY, maxX: b.maxX, maxY: b.maxY } : null;
}
const join = (a, b) => ({ minX: Math.min(a.minX, b.minX), minY: Math.min(a.minY, b.minY), maxX: Math.max(a.maxX, b.maxX), maxY: Math.max(a.maxY, b.maxY) });

export function changeItems(space, blocksA, blocksB) {
  const out = [];
  if (!space) return out;
  for (const c of space.changed) {
    const a = boxOf(c.a, blocksA), b = boxOf(c.b, blocksB);
    if (a || b) out.push({ kind: 'changed', box: a && b ? join(a, b) : a || b });
  }
  for (const e of space.added) { const box = boxOf(e, blocksB); if (box) out.push({ kind: 'added', box }); }
  for (const e of space.removed) { const box = boxOf(e, blocksA); if (box) out.push({ kind: 'removed', box }); }
  return out;
}

export function groupBoxes(boxes, gap) {
  const g = gap > 0 ? gap : 0;
  const near = (a, b) => Math.hypot(Math.max(0, a.minX - b.maxX, b.minX - a.maxX), Math.max(0, a.minY - b.maxY, b.minY - a.maxY)) <= g;
  let list = boxes.map((b) => ({ ...b }));
  for (;;) {   // a sweep along x; a box grown by a join can reach one already passed, so sweep until nothing joins
    list.sort((a, b) => a.minX - b.minX);
    const done = [];
    let open = [], joined = false;
    for (let box of list) {
      const still = [];
      for (const o of open) {
        if (o.maxX + g < box.minX) done.push(o);
        else if (near(o, box)) { box = join(o, box); joined = true; }
        else still.push(o);
      }
      still.push(box);
      open = still;
    }
    list = done.concat(open);
    if (!joined) return list;
  }
}

export function rectCloud(box, arc) {
  const c = [[box.minX, box.minY], [box.maxX, box.minY], [box.maxX, box.maxY], [box.minX, box.maxY]];   // counter-clockwise: a positive bulge goes outward
  const pts = [];
  for (let i = 0; i < 4; i++) {
    const [x1, y1] = c[i], [x2, y2] = c[(i + 1) % 4];
    const n = Math.max(1, Math.min(MAX_PER_SIDE, Math.round(Math.hypot(x2 - x1, y2 - y1) / arc) || 1));
    for (let k = 0; k < n; k++) pts.push({ x: x1 + (x2 - x1) * (k / n), y: y1 + (y2 - y1) * (k / n), b: CLOUD_BULGE });
  }
  return { type: 'poly', closed: true, pts };
}

export const textSize = (doc) => (doc.current.dim?.txt || 2.5) * (doc.current.dim?.scale || 1);
export const defaultGap = (doc) => 5 * textSize(doc);

export function drawChangeClouds(doc, result, blocks, { gap = defaultGap(doc), label = 'clouds round changes' } = {}) {
  const name = doc.layout ? doc.layout.name : '';
  const items = changeItems(result.spaces.find((s) => s.name === name), blocks.a, blocks.b);
  const margin = textSize(doc), arc = revcloudArc(doc);
  const groups = groupBoxes(items.map((x) => x.box), gap);
  if (!groups.length || !(arc > 0)) return { clouds: 0, changes: items.length, hidden: false };
  const layer = [...doc.layers.keys()].find((n) => n.toUpperCase() === CLOUD_LAYER) || CLOUD_LAYER;
  doc.change(label, () => {
    if (!doc.layers.has(layer)) {   // through the layer table's state, so Undo takes the new layer away with the clouds
      const st = doc.layerState();
      st.list.push({ name: layer, color: CLOUD_COLOR, on: true, frozen: false, locked: false, plot: true, linetype: 'Continuous', lineweight: -3 });
      doc.setLayerState(st);
    }
    for (const g of groups) doc.add({ ...rectCloud({ minX: g.minX - margin, minY: g.minY - margin, maxX: g.maxX + margin, maxY: g.maxY + margin }, arc), layer });
  });
  doc.emitLayers();
  const l = doc.layers.get(layer);
  return { clouds: groups.length, changes: items.length, hidden: !!l && (l.on === false || !!l.frozen) };
}
