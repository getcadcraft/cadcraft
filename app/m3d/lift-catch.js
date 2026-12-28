// SPDX-License-Identifier: Apache-2.0
// Height catches while a selection is lifted along the blue axis, DOM-free. Boxes are {min: [x, y, z], max: [x, y, z]} in the
// open group's own coordinates. The bottom, middle or top of the lifted box catches the bottom, middle or top of another one.
export const LEVELS = ['bottom', 'middle', 'top'];
export const levelZ = (box, level) => (level === 'bottom' ? box.min[2] : level === 'top' ? box.max[2] : (box.min[2] + box.max[2]) / 2);

/**
 * The see-through pane at a caught height: the four corners of a level rectangle at `z` that covers both boxes seen from above,
 * plus a margin of a tenth of its larger side, never less than `margin` (the catch tolerance). Counterclockwise from the low
 * x, low y corner, in the boxes' own coordinates.
 */
export function catchPane(moving, other, z, margin = 0) {
  const lo = [0, 1].map((k) => Math.min(moving.min[k], other.min[k])), hi = [0, 1].map((k) => Math.max(moving.max[k], other.max[k]));
  const m = Math.max(margin, 0.1 * Math.max(hi[0] - lo[0], hi[1] - lo[1]));
  return [[lo[0] - m, lo[1] - m, z], [hi[0] + m, lo[1] - m, z], [hi[0] + m, hi[1] + m, z], [lo[0] - m, hi[1] + m, z]];
}

/** How far apart two boxes are sideways (0 when they overlap seen from above). */
export function sideGap(a, b) {
  const gx = Math.max(0, a.min[0] - b.max[0], b.min[0] - a.max[0]), gy = Math.max(0, a.min[1] - b.max[1], b.min[1] - a.max[1]);
  return Math.hypot(gx, gy);
}
/**
 * The catch for a lift of `dz`: of the nine pairs of levels with every box of `others` ([{id, name, min, max}]) not more than
 * `reach` away sideways, the one that needs the smallest correction, no more than `tol`.
 * → { dz (corrected), mine, theirs, id } or null. Ties keep the first: bottom before middle before top.
 */
export function liftCatch(moving, others, dz, { reach, tol }) {
  let best = null, off = tol;
  for (const o of others) {
    if (sideGap(moving, o) > reach) continue;
    for (const mine of LEVELS) for (const theirs of LEVELS) {
      const c = levelZ(o, theirs) - (levelZ(moving, mine) + dz), a = Math.abs(c);
      if (a <= off && (!best || a < off - 1e-12)) { off = a; best = { dz: dz + c, mine, theirs, id: o.id }; }
    }
  }
  return best;
}
