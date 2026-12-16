/* SPDX-License-Identifier: Apache-2.0 */
/**
 * blockplace.js — where each block reference puts a block's 3D content. One rule for the 3D faces that come in from blocks
 * (model3d.js split3d) and for the solids kept in blocks (acis-cad.js). No DOM, no three.js: Node runs it.
 *
 *   walkRefs(entities, blockOf, { has?, skip? }) → a generator, one item per reference, nested ones included:
 *     { ref, block, m, z, zs, layer, layers, by }
 *       m       2D affine [a b c d e f] (x' = a x + c y + e) from the block's coordinates to model space
 *       z, zs   the height the reference puts the block's z = 0 at, and its Z scale (z' = z + zs · z_block)
 *       layer   the layer that layer "0" inside the block stands for (a reference on layer 0 passes on the one above it)
 *       layers  every layer on the way down: the content shows only while all of them are on and thawed, as on the plan
 *       by      the colour that ByBlock means inside: { color } or { layer } (that layer's colour)
 *     has(block) = the block holds something wanted itself (references that lead to nothing wanted are not walked)
 *     skip(ref) = leave this model space reference out (hidden objects)
 */
import { affineMul as mul2 } from './geom-vec.js';

export const MAX_DEPTH = 16;   // references nested deeper (or a block that holds itself) stop here

/** 2D affine of a block reference (attrs.js / geom.js do the same in 2D). */
export function insertMatrix2(e, b) {
  const c = Math.cos(e.rot || 0), s = Math.sin(e.rot || 0), sx = e.sx ?? 1, sy = e.sy ?? 1, bx = b.base?.x || 0, by = b.base?.y || 0;
  const a = c * sx, bb = s * sx, cc = -s * sy, d = c * sy;
  return [a, bb, cc, d, (e.x || 0) - (a * bx + cc * by), (e.y || 0) - (bb * bx + d * by)];
}

/** → a test: does this block, or a block it references, hold something wanted? */
function leadsTo(blockOf, has) {
  const memo = new Map();
  const test = (b, depth) => {
    const known = memo.get(b);
    if (known !== undefined) return known;
    if (depth > MAX_DEPTH) return false;
    memo.set(b, false);   // a block inside itself adds nothing on the second visit
    let r = !!has(b);
    if (!r) for (const e of b.entities || []) {
      if (e?.type !== 'insert') continue;
      const c = blockOf(e.block);
      if (c && test(c, depth + 1)) { r = true; break; }
    }
    memo.set(b, r);
    return r;
  };
  return (b) => test(b, 0);
}

export function* walkRefs(entities, blockOf, { has = null, skip = null } = {}) {
  const wanted = has ? leadsTo(blockOf, has) : null;
  const walk = function* (list, at, depth) {
    if (depth > MAX_DEPTH) return;
    for (const e of list || []) {
      if (e?.type !== 'insert') continue;
      if (depth === 0 && skip && skip(e)) continue;
      const b = blockOf(e.block);
      if (!b || (wanted && !wanted(b))) continue;
      const m = mul2(at.m, insertMatrix2(e, b));
      const zs = at.zs * (Number.isFinite(e.sz) && e.sz !== 0 ? e.sz : 1);
      const z = at.z + at.zs * (Number.isFinite(e.z) ? e.z : 0) - zs * (Number.isFinite(b.base?.z) ? b.base.z : 0);
      const own = e.layer || '0', layer = own === '0' && at.layer ? at.layer : own;
      const layers = at.layers.includes(layer) ? at.layers : [...at.layers, layer];
      const by = e.color === 0 ? at.by || { color: 7 } : e.color === null || e.color === undefined || e.color === 256 ? { layer } : { color: e.color };
      const here = { ref: e, block: b, m, z, zs, layer, layers, by };
      yield here;
      yield* walk(b.entities, here, depth + 1);
    }
  };
  yield* walk(entities, { m: [1, 0, 0, 1, 0, 0], z: 0, zs: 1, layer: null, layers: [], by: null }, 0);
}
