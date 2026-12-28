/* SPDX-License-Identifier: Apache-2.0 */
/**
 * align-catch.js — sides and centers that catch while a selection is dragged with Move, DOM-free. Boxes are
 * {min: [x, y, z], max: [x, y, z]} in the open group's own coordinates. On each axis the near side, center or far side of the
 * moving box catches the near side, center or far side of another box.
 */
export const CATCH_MAX = 200;   // boxes looked at: the nearest to the moved box first
const PLACES = ['min', 'mid', 'max'];
const at = (box, k, place) => (place === 'mid' ? (box.min[k] + box.max[k]) / 2 : box[place][k]);
const middle = (box) => [0, 1, 2].map((k) => (box.min[k] + box.max[k]) / 2);

/**
 * The catch for a move by `delta`: {delta (corrected), axes: [{k, mine, theirs, at, id, a, b}]} or null when nothing is within
 * `tol`. Only axes in `axes` are corrected (by default those the move goes along). On each axis the smallest correction wins; a
 * side to a side or a center to a center wins over a side to a center that needs the same. a and b are the ends of the line
 * that shows the match: it lies at `at` on axis k and runs past both boxes.
 */
export function alignCatch(moving, others, delta, { tol, axes = null, limit = CATCH_MAX } = {}) {
  const use = axes || [0, 1, 2].filter((k) => Math.abs(delta[k]) > 1e-9);
  if (!use.length || !(tol > 0) || !others.length) return null;
  const moved = { min: moving.min.map((v, k) => v + delta[k]), max: moving.max.map((v, k) => v + delta[k]) };
  const c = middle(moved);
  let near = others;
  if (others.length > limit) near = others.map((o) => { const m = middle(o); return [Math.hypot(m[0] - c[0], m[1] - c[1], m[2] - c[2]), o]; }).sort((p, q) => p[0] - q[0]).slice(0, limit).map((p) => p[1]);
  const found = [];
  for (const k of use) {
    let best = null;
    for (const o of near) for (const mine of PLACES) for (const theirs of PLACES) {
      const fix = at(o, k, theirs) - at(moved, k, mine), size = Math.abs(fix);
      if (size > tol) continue;
      const mixed = (mine === 'mid') !== (theirs === 'mid') ? 1 : 0;
      if (!best || size < best.size - 1e-9 || (size < best.size + 1e-9 && mixed < best.mixed)) best = { k, mine, theirs, fix, size, mixed, o };
    }
    if (best) found.push(best);
  }
  if (!found.length) return null;
  const out = delta.slice();
  for (const f of found) out[f.k] += f.fix;
  const end = { min: moving.min.map((v, k) => v + out[k]), max: moving.max.map((v, k) => v + out[k]) };
  return {
    delta: out,
    axes: found.map(({ k, mine, theirs, o }) => {
      const value = at(o, k, theirs), j = k === 0 ? 1 : 0, m = 3 - k - j;
      const lo = Math.min(end.min[j], o.min[j]), hi = Math.max(end.max[j], o.max[j]), pad = (hi - lo) * 0.1;
      const a = [0, 0, 0], b = [0, 0, 0];
      a[k] = b[k] = value;
      a[m] = b[m] = m === 2 ? end.min[2] : (end.min[m] + end.max[m]) / 2;
      a[j] = lo - pad; b[j] = hi + pad;
      return { k, mine, theirs, at: value, id: o.id, a, b };
    }),
  };
}
