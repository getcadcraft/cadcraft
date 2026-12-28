/* SPDX-License-Identifier: Apache-2.0 */
/**
 * dim-cover.js: which parts of a dimension or a leader text the model covers (MW.1168). No DOM, no three.js.
 * A point test, not a hidden-line renderer: points along each drawn line are asked "is something in front of you?",
 * and each change of answer is halved three times.
 *
 *   coverOf(layout, eye, hitDistance, {samples, halvings}) → {lines, tips, text}
 *     layout       what infer.js dimLayout() gives
 *     eye          the eye [x, y, z], or (p) → the start of the sight line to p (parallel views: one per point)
 *     hitDistance  (p) → the distance from the eye to something the sight line to p meets first, or Infinity
 *     lines        for coverLines(layout)[i]: the runs in the clear, [[t0, t1], …] as fractions of that world segment
 *     tips         for coverTips(layout)[i]: is the end mark (tick, arrow, dot) there in the clear
 *     text         is the words' spot in the clear
 *
 *   const s = new Occluders(items, planes)     items: [{pos, index, matrix (16, column major), solid}], planes: [{n, c}]
 *   s.hit(origin, dir, tmax) → t | Infinity     a triangle the ray (dir of length 1) meets before tmax, not on a cut away side
 */
import { BoxTree } from './bvh.js';

/** How far in front of a point something must be to cover it: a measured point lies ON the model and counts as in the clear. */
export const coverTolerance = (dist) => 1e-4 + dist * 5e-4;

/** The world segments a layout is drawn with: [[a, b], …]. The order is the one view3d.js draws in. */
export function coverLines(l) {
  if (l.kind === 'len') return [[l.pa, l.qa], [l.pb, l.qb], [l.qa, l.qb]];
  if (l.kind === 'lead') return [[l.pa, l.T]];
  const out = [...(l.lines || [])];
  const arc = l.arc || [];
  for (let i = 0; i + 1 < arc.length; i++) out.push([arc[i], arc[i + 1]]);
  return out;
}
/** The points that carry an end mark. */
export function coverTips(l) {
  if (l.kind === 'len') return [l.qa, l.qb];
  if (l.kind === 'lead') return [l.pa];
  return (l.arrows || []).map(([tip]) => tip);
}
/** The point in the model the words stand for, or null. */
export function coverTextPoint(l) {
  if (l.kind === 'len') return [(l.qa[0] + l.qb[0]) / 2, (l.qa[1] + l.qb[1]) / 2, (l.qa[2] + l.qb[2]) / 2];
  if (l.kind === 'lead' || l.kind === 'rad' || l.kind === 'dia') return l.T || null;
  const arc = l.arc;
  if (!arc?.length) return null;
  const m = (arc.length - 1) / 2, a = arc[Math.floor(m)], b = arc[Math.ceil(m)];
  return [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2];
}
export const lerp3 = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

export function coverOf(l, eye, hitDistance, { samples = 23, halvings = 3 } = {}) {
  const from = typeof eye === 'function' ? eye : () => eye;
  const clear = (p) => {
    const o = from(p), d = Math.hypot(p[0] - o[0], p[1] - o[1], p[2] - o[2]);
    return hitDistance(p) >= d - coverTolerance(d);
  };
  const runs = (a, b) => {
    // `samples` steps (a number, or (a, b) → a number): at most 24 points, then each change is halved
    const n = Math.max(1, Math.min(23, Math.ceil(typeof samples === 'function' ? samples(a, b) : samples)));
    const at = (t) => clear(lerp3(a, b, t));
    const out = [];
    let prevT = 0, prev = at(0), start = prev ? 0 : null;
    for (let i = 1; i <= n; i++) {
      const t = i / n, c = at(t);
      if (c !== prev) {
        let lo = prevT, hi = t;
        for (let k = 0; k < halvings; k++) { const m = (lo + hi) / 2; if (at(m) === prev) lo = m; else hi = m; }
        const cut = (lo + hi) / 2;
        if (c) start = cut; else out.push([start, cut]);
        prev = c;
      }
      prevT = t;
    }
    if (prev) out.push([start, 1]);
    return out;
  };
  // a layout of many short pieces (an arc) shares the points out
  const lines = coverLines(l);
  const arcN = l.arc?.length ? l.arc.length - 1 : 0;
  const first = (l.lines || []).length;
  const tp = coverTextPoint(l);
  return {
    lines: lines.map(([a, b], i) => {
      if (arcN && i >= first) { const x = clear(a), y = clear(b); return x && y ? [[0, 1]] : x ? [[0, 0.5]] : y ? [[0.5, 1]] : []; }
      return runs(a, b);
    }),
    tips: coverTips(l).map(clear),
    text: tp ? clear(tp) : true,
  };
}

const invert4 = (m) => {
  // an affine matrix (column major): the inverse of its 3 × 3 part and the moved origin
  const a = m[0], b = m[4], c = m[8], d = m[1], e = m[5], f = m[9], g = m[2], h = m[6], i = m[10];
  const A = e * i - f * h, B = f * g - d * i, C = d * h - e * g, det = a * A + b * B + c * C;
  if (!det) return null;
  const r = [A / det, (c * h - b * i) / det, (b * f - c * e) / det, B / det, (a * i - c * g) / det, (c * d - a * f) / det, C / det, (b * g - a * h) / det, (a * e - b * d) / det];   // row major
  return { r, t: [m[12], m[13], m[14]] };
};

const TREES = new WeakMap();   // positions array → {index, version, tree, tri}
/** A box tree over one mesh's triangles, kept with its positions array. */
function treeOf(pos, index, version) {
  let c = TREES.get(pos);
  if (c && c.index === index && c.version === version) return c;
  const n = Math.floor((index ? index.length : pos.length / 3) / 3);
  const tri = new Uint32Array(n * 3);
  for (let k = 0; k < n * 3; k++) tri[k] = index ? index[k] : k;
  const boxes = new Float64Array(n * 6);
  for (let i = 0; i < n; i++) {
    for (let a = 0; a < 3; a++) {
      const x = pos[tri[i * 3] * 3 + a], y = pos[tri[i * 3 + 1] * 3 + a], z = pos[tri[i * 3 + 2] * 3 + a];
      boxes[i * 6 + a] = Math.min(x, y, z); boxes[i * 6 + 3 + a] = Math.max(x, y, z);
    }
  }
  c = { index, version, tree: new BoxTree(boxes), tri };
  TREES.set(pos, c);
  return c;
}

/** Does the ray (o + t·d, 0 ≤ t ≤ tmax) pass the box at nb[b…b+5]? inv = 1 / d. */
function slab(nb, b, o, inv, tmax) {
  let t0 = 0, t1 = tmax;
  for (let a = 0; a < 3; a++) {
    let n = (nb[b + a] - o[a]) * inv[a], f = (nb[b + 3 + a] - o[a]) * inv[a];
    if (n !== n || f !== f) continue;   // along a side of the box: that axis says nothing
    if (n > f) { const s = n; n = f; f = s; }
    if (n > t0) t0 = n;
    if (f < t1) t1 = f;
    if (t0 > t1) return false;
  }
  return true;
}

export class Occluders {
  constructor(items, planes = []) {
    this.planes = planes;
    this.rays = 0;
    this.items = [];
    for (const it of items) {
      const inv = invert4(it.matrix);
      if (!inv) continue;
      const c = treeOf(it.pos, it.index || null, it.version || 0);
      if (c.tree.n) this.items.push({ pos: it.pos, inv, solid: !!it.solid, c, m: it.matrix });
    }
    this.stack = new Int32Array(128);
    this.last = null;   // what covered last is likely to cover the next point
    // many placements: a tree over their boxes, so a sight line asks only the ones it passes
    this.top = null;
    if (this.items.length > 8) {
      const boxes = new Float64Array(this.items.length * 6).fill(0);
      this.items.forEach((it, i) => {
        const { min, max } = it.c.tree, m = it.m, o = i * 6;
        for (let a = 0; a < 3; a++) {
          let lo = m[12 + a], hi = m[12 + a];
          for (let k = 0; k < 3; k++) { const x = m[k * 4 + a] * min[k], y = m[k * 4 + a] * max[k]; lo += Math.min(x, y); hi += Math.max(x, y); }
          boxes[o + a] = lo; boxes[o + 3 + a] = hi;
        }
      });
      this.top = new BoxTree(boxes);
    }
  }
  /** cb(item) → true stops, for every item the ray may meet before tmax. */
  near(o, d, tmax, cb) {
    if (this.top) { this.top.ray(o, d, (i) => cb(this.items[i]), tmax); return; }
    for (const it of this.items) if (cb(it)) return;
  }
  /** Every triangle of one item the local ray meets with t in (0, tmax): cb(t) → true stops. */
  walkItem(it, o, d, tmax, cb) {
    const { nb, kid, idx, boxes } = it.c.tree, tri = it.c.tri, pos = it.pos, st = this.stack;
    const inv = [1 / d[0], 1 / d[1], 1 / d[2]];
    let sp = 0;
    st[sp++] = 0;
    while (sp) {
      const id = st[--sp];
      if (!slab(nb, id * 6, o, inv, tmax)) continue;
      const a = kid[id * 2], n = kid[id * 2 + 1];
      if (a >= 0) { st[sp++] = a; st[sp++] = n; continue; }
      for (let k = -1 - a, end = k + n; k < end; k++) {
        const i = idx[k];
        if (!slab(boxes, i * 6, o, inv, tmax)) continue;
        const p = tri[i * 3] * 3, q = tri[i * 3 + 1] * 3, r = tri[i * 3 + 2] * 3;
        const ux = pos[q] - pos[p], uy = pos[q + 1] - pos[p + 1], uz = pos[q + 2] - pos[p + 2];
        const vx = pos[r] - pos[p], vy = pos[r + 1] - pos[p + 1], vz = pos[r + 2] - pos[p + 2];
        const hx = d[1] * vz - d[2] * vy, hy = d[2] * vx - d[0] * vz, hz = d[0] * vy - d[1] * vx;
        const det = ux * hx + uy * hy + uz * hz;
        if (det === 0) continue;
        const sx = o[0] - pos[p], sy = o[1] - pos[p + 1], sz = o[2] - pos[p + 2];
        const u = (sx * hx + sy * hy + sz * hz) / det;
        if (u < -1e-9 || u > 1 + 1e-9) continue;
        const wx = sy * uz - sz * uy, wy = sz * ux - sx * uz, wz = sx * uy - sy * ux;
        const v = (d[0] * wx + d[1] * wy + d[2] * wz) / det;
        if (v < -1e-9 || u + v > 1 + 1e-9) continue;
        const t = (vx * wx + vy * wy + vz * wz) / det;
        if (t > 0 && t < tmax && cb(t)) return true;
      }
    }
    return false;
  }
  local(it, o, d) {
    const { r, t } = it.inv, x = o[0] - t[0], y = o[1] - t[1], z = o[2] - t[2];
    return [
      [r[0] * x + r[1] * y + r[2] * z, r[3] * x + r[4] * y + r[5] * z, r[6] * x + r[7] * y + r[8] * z],
      [r[0] * d[0] + r[1] * d[1] + r[2] * d[2], r[3] * d[0] + r[4] * d[1] + r[5] * d[2], r[6] * d[0] + r[7] * d[1] + r[8] * d[2]],
    ];
  }
  kept(o, d, t) {
    for (const pl of this.planes) if (pl.n[0] * (o[0] + d[0] * t) + pl.n[1] * (o[1] + d[1] * t) + pl.n[2] * (o[2] + d[2] * t) + pl.c < -1e-6) return false;
    return true;
  }
  /** The filled face of a section cut: where the sight line comes into what is kept through a cut inside a solid. */
  capAt(o, d, tmax) {
    let enter = 0;
    for (const pl of this.planes) {
      const s = pl.n[0] * o[0] + pl.n[1] * o[1] + pl.n[2] * o[2] + pl.c, k = pl.n[0] * d[0] + pl.n[1] * d[1] + pl.n[2] * d[2];
      if (s < 0 && k > 0) enter = Math.max(enter, -s / k);
    }
    if (!enter || enter >= tmax || !this.kept(o, d, enter + 1e-5)) return Infinity;
    let n = 0;
    this.near(o, d, Infinity, (it) => {
      if (it.solid) {
        const [lo, ld] = this.local(it, o, d);
        this.walkItem(it, lo, ld, Infinity, (t) => { if (t > enter) n++; return false; });
      }
      return false;
    });
    return n % 2 ? enter : Infinity;
  }
  hit(o, d, tmax) {
    this.rays++;
    let found = Infinity;
    const test = (it) => {
      const [lo, ld] = this.local(it, o, d);
      this.walkItem(it, lo, ld, tmax, (t) => { if (!this.planes.length || this.kept(o, d, t)) { found = t; return true; } return false; });
      if (found === Infinity) return false;
      this.last = it;
      return true;
    };
    if (!(this.last && test(this.last))) this.near(o, d, tmax, test);
    if (found < Infinity) return found;
    return this.planes.length ? this.capAt(o, d, tmax) : Infinity;
  }
}
