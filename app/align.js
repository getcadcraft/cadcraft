/* SPDX-License-Identifier: Apache-2.0 */
/**
 * align.js — ALIGN and Align and distribute (0.6 DF.2; sbfreddie on Discord: "Align Objects command/window for general 2D
 * work"). No DOM: bin/test-cadcraft.mjs runs it in Node; commands.js holds the commands, cadcraft.js the panel.
 *
 *   alignMatrix(pairs, { scale })  pairs [{ s, d }] (1–3 source → destination points) → a geom.js matrix:
 *       1 pair: moved;  2 pairs: moved and turned so s1→s2 lies along d1→d2, and scaled to |d1d2| / |s1s2| when `scale`;
 *       3 pairs: as 2 (never scaled), then mirrored across the line d1d2 when the third points sit on opposite sides
 *       → null when a pair of source points is the same point
 *   bestFit(pairs, { method, unit, use })  MW.853: least-squares fit over any number of pairs [{ s, d }]. method 'helmert'
 *       (move, turn, one scale; `unit` holds the scale at 1) | 'affine' (six parameters); use[i] false leaves pair i out.
 *       → { matrix, rotation, scale | scaleX, scaleY, shear, residuals: [{ dx, dy, d, used }] (destination − fitted), rms,
 *       count } or { error: 'few' | 'same' | 'line' | 'flat', pair? }. Summed about the centroids, so survey coordinates in the
 *       millions keep their precision.
 *   affineExact(e)                 true for the objects an affine transform reproduces exactly (txEntity assumes a similarity)
 *   boxes(doc, ids, ucs)           → [{ id, minX, minY, maxX, maxY }] each object's bounding box in the UCS in force (DR.8)
 *   alignMoves(doc, ids, { side, to, point, ucs })   side left | center | right | top | middle | bottom; to selection
 *       (the selection's bounds) | first | last (the first / last object picked: the selection keeps pick order) | point
 *       → Map(id → world vector to move by)
 *   distributeMoves(doc, ids, { axis, mode, ucs })   axis h | v; mode centers (equal steps between centres) | gaps (equal
 *       space between boxes); the first and last objects along the axis stay → Map(id → world vector); fewer than 3 → empty
 */

import { mTranslate, mRotate, mScale, mMul, mMirror, emptyBounds, entityBounds, validBounds, txEntity, dist } from './geom.js';
import { toUcs, vecToWorld } from './ucs.js';

export const SIDES = ['left', 'center', 'right', 'top', 'middle', 'bottom'];
export const TARGETS = ['selection', 'first', 'last', 'point'];

export function alignMatrix(pairs, { scale = false } = {}) {
  const [a, b, c] = pairs;
  if (!a) return null;
  if (!b) return mTranslate(a.d.x - a.s.x, a.d.y - a.s.y);
  const ls = dist(a.s, b.s), ld = dist(a.d, b.d);
  if (ls < 1e-12 || ld < 1e-12) return null;
  const turn = Math.atan2(b.d.y - a.d.y, b.d.x - a.d.x) - Math.atan2(b.s.y - a.s.y, b.s.x - a.s.x);
  const k = scale && !c ? ld / ls : 1;
  // about the first source point: scale, turn, then onto the first destination point
  let m = mMul(mTranslate(a.d.x, a.d.y), mMul(mRotate(turn), mMul(mScale(k, k), mTranslate(-a.s.x, -a.s.y))));
  if (c) {
    const side = (p, q, r) => Math.sign((q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x));
    const ss = side(a.s, b.s, c.s), sd = side(a.d, b.d, c.d);
    if (ss && sd && ss !== sd) m = mMul(mMirror(a.d, b.d), m);
  }
  return m;
}

const ucsMatrix = (u) => (u ? mMul(mRotate(-u.ang), mTranslate(-u.x, -u.y)) : null);

export function boxes(doc, ids, ucs = null) {
  const m = ucsMatrix(ucs), out = [];
  for (const id of ids) {
    const e = doc.get(id);
    if (!e) continue;
    const b = entityBounds(m ? txEntity(e, m) : e, doc.blocks);
    if (validBounds(b)) out.push({ id, minX: b.minX, minY: b.minY, maxX: b.maxX, maxY: b.maxY });
  }
  return out;
}

const along = (side) => (['left', 'center', 'right'].includes(side) ? 'x' : 'y');
const edge = (b, side) => {
  switch (side) {
    case 'left': return b.minX;
    case 'right': return b.maxX;
    case 'center': return (b.minX + b.maxX) / 2;
    case 'bottom': return b.minY;
    case 'top': return b.maxY;
    default: return (b.minY + b.maxY) / 2;   // middle
  }
};

export function alignMoves(doc, ids, { side = 'left', to = 'selection', point = null, ucs = null } = {}) {
  const list = boxes(doc, ids, ucs), out = new Map();
  if (!list.length || !SIDES.includes(side)) return out;
  let ref;
  if (to === 'point') {
    if (!point) return out;
    const p = ucs ? toUcs(ucs, point) : point;
    ref = along(side) === 'x' ? p.x : p.y;
  } else if (to === 'first' || to === 'last') {
    ref = edge(to === 'first' ? list[0] : list[list.length - 1], side);
  } else {
    const all = emptyBounds();
    for (const b of list) { all.minX = Math.min(all.minX, b.minX); all.minY = Math.min(all.minY, b.minY); all.maxX = Math.max(all.maxX, b.maxX); all.maxY = Math.max(all.maxY, b.maxY); }
    ref = edge(all, side);
  }
  for (const b of list) {
    const d = ref - edge(b, side);
    if (Math.abs(d) < 1e-12) continue;
    const v = along(side) === 'x' ? { x: d, y: 0 } : { x: 0, y: d };
    out.set(b.id, ucs ? vecToWorld(ucs, v) : v);
  }
  return out;
}

export function distributeMoves(doc, ids, { axis = 'h', mode = 'gaps', ucs = null } = {}) {
  const out = new Map();
  const list = boxes(doc, ids, ucs);
  if (list.length < 3) return out;
  const lo = axis === 'h' ? 'minX' : 'minY', hi = axis === 'h' ? 'maxX' : 'maxY';
  const mid = (b) => (b[lo] + b[hi]) / 2;
  list.sort((a, b) => mid(a) - mid(b) || a[lo] - b[lo]);
  const n = list.length, first = list[0], last = list[n - 1];
  const want = new Map();
  if (mode === 'centers') {
    const step = (mid(last) - mid(first)) / (n - 1);
    list.forEach((b, i) => want.set(b.id, mid(first) + step * i - mid(b)));
  } else {
    const span = last[hi] - first[lo], sizes = list.reduce((s, b) => s + (b[hi] - b[lo]), 0);
    const gap = (span - sizes) / (n - 1);
    let at = first[lo];
    for (const b of list) { want.set(b.id, at - b[lo]); at += b[hi] - b[lo] + gap; }
  }
  for (const [id, d] of want) {
    if (Math.abs(d) < 1e-12) continue;
    const v = axis === 'h' ? { x: d, y: 0 } : { x: 0, y: d };
    out.set(id, ucs ? vecToWorld(ucs, v) : v);
  }
  return out;
}

// ---- best fit over any number of point pairs (MW.853) ----

export const samePoint = (a, b) => dist(a, b) <= 1e-9;

export function bestFit(pairs, { method = 'helmert', unit = false, use = null } = {}) {
  const on = pairs.map((_, i) => !use || use[i] !== false);
  const list = pairs.filter((_, i) => on[i]);
  const affine = method === 'affine';
  if (list.length < (affine ? 3 : 2)) return { error: 'few' };
  for (let i = 0; i < pairs.length; i++) {
    for (let j = i + 1; on[i] && j < pairs.length; j++) if (on[j] && samePoint(pairs[i].s, pairs[j].s)) return { error: 'same', pair: [i, j] };
  }
  const n = list.length;
  // centroids, summed as offsets from the first point so that large coordinates do not eat the digits
  const centre = (key) => {
    const o = list[0][key];
    let x = 0, y = 0;
    for (const p of list) { x += p[key].x - o.x; y += p[key].y - o.y; }
    return { x: o.x + x / n, y: o.y + y / n };
  };
  const sc = centre('s'), dc = centre('d');
  let xx = 0, xy = 0, yy = 0, xX = 0, yX = 0, xY = 0, yY = 0;   // lower case: source, upper case: destination
  for (const p of list) {
    const x = p.s.x - sc.x, y = p.s.y - sc.y, X = p.d.x - dc.x, Y = p.d.y - dc.y;
    xx += x * x; xy += x * y; yy += y * y; xX += x * X; yX += y * X; xY += x * Y; yY += y * Y;
  }
  const spread = xx + yy;
  if (!(spread > 0)) return { error: 'same' };
  let a, b, c, d;   // X = a·x + c·y, Y = b·x + d·y (geom.js matrix order)
  const info = {};
  if (affine) {
    const det = xx * yy - xy * xy;
    if (!(det > 1e-12 * spread * spread)) return { error: 'line' };
    a = (xX * yy - yX * xy) / det; c = (yX * xx - xX * xy) / det;
    b = (xY * yy - yY * xy) / det; d = (yY * xx - xY * xy) / det;
    const area = a * d - b * c;
    if (!(Math.abs(area) > 1e-12 * (a * a + b * b + c * c + d * d))) return { error: 'flat' };
    info.rotation = Math.atan2(b, a);
    info.scaleX = Math.hypot(a, b);
    info.scaleY = area / info.scaleX;              // negative: mirrored
    info.shear = Math.atan2(a * c + b * d, area);  // how far the Y axis leans from square
  } else {
    const along = xX + yY, across = xY - yX, len = Math.hypot(along, across);
    if (!(len > 1e-12 * spread)) return { error: 'flat' };
    const k = unit ? 1 : len / spread;
    a = d = k * along / len; b = k * across / len; c = -b;
    info.rotation = Math.atan2(across, along);
    info.scale = k;
  }
  const matrix = [a, b, c, d, dc.x - (a * sc.x + c * sc.y), dc.y - (b * sc.x + d * sc.y)];
  let sum = 0;
  const residuals = pairs.map((p, i) => {
    const x = p.s.x - sc.x, y = p.s.y - sc.y;
    const dx = (p.d.x - dc.x) - (a * x + c * y), dy = (p.d.y - dc.y) - (b * x + d * y);
    if (on[i]) sum += dx * dx + dy * dy;
    return { dx, dy, d: Math.hypot(dx, dy), used: on[i] };
  });
  return { ...info, matrix, residuals, rms: Math.sqrt(sum / n), count: n };
}

export function affineExact(e) {
  if (e.ext) return false;   // on a tilted plane: txEntity takes its plan shadow
  if (e.type === 'line' || e.type === 'point' || e.type === 'xline' || e.type === 'ray') return true;
  return e.type === 'poly' && !(e.w > 0) && e.pts.every((p) => !p.b && !(p.sw > 0) && !(p.ew > 0));
}
