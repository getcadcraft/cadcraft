/* SPDX-License-Identifier: Apache-2.0 */
/* i18n-ignore-file — hatch data fields and pattern names; nothing here is read by a person. */
/**
 * pdfimport-fills.js — PDFIMPORT's shaded and patterned fills. DOM-free, tested in Node.
 *
 *   hatchFromShading(shading, m, loops)  an axial or radial shading (pdf-vector.js) → the fields of a gradient hatch over `loops`
 *                                        (drawing units; `m` maps page points to the drawing): two colors, angle, centered; a ramp with
 *                                        more colors, a shorter axis or an off-center circle is kept as color stops. null when unusable.
 *   hatchFromCell(pattern, m, loops, n)  a tiling pattern that is not a set of unbroken lines, by what its cell holds: dots → DOTS at
 *                                        their spacing; lines and curves → a pattern of its own made from the cell's pieces; a small
 *                                        picture → DOTS. → { kind: 'dots' | 'custom' | 'picture', fields } or null (too dense, unknown).
 */
import { gradFields } from './hatch-gradient.js';
import { tileLines } from './hatch.js';

const DOT_PITCH = 1.5875;   // the DOTS pattern's spacing (mm) at scale 1
const GRID = 16, MAX_EDGES = 40, MAX_DRAWN = 4000;

const boxOf = (loops) => {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const l of loops) for (let i = 0; i + 1 < l.length; i += 2) { x0 = Math.min(x0, l[i]); x1 = Math.max(x1, l[i]); y0 = Math.min(y0, l[i + 1]); y1 = Math.max(y1, l[i + 1]); }
  return { x0, y0, x1, y1, diag: Math.hypot(x1 - x0, y1 - y0) };
};
const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const mix = (a, b, k) => '#' + rgb(a).map((v, i) => Math.round(v + (rgb(b)[i] - v) * k).toString(16).padStart(2, '0')).join('');

/** The ramp as few stops as hold it within 8 levels of 255 (at most 16). */
function fewStops(stops) {
  const off = (keep) => {
    let worst = 0, at = -1;
    for (let i = 0; i < stops.length; i++) {
      let k = 1;
      while (k < keep.length - 1 && stops[keep[k]][0] < stops[i][0]) k++;
      const a = stops[keep[k - 1]], b = stops[keep[k]], u = b[0] > a[0] ? Math.max(0, Math.min(1, (stops[i][0] - a[0]) / (b[0] - a[0]))) : 0;
      const d = Math.max(...rgb(mix(a[1], b[1], u)).map((v, j) => Math.abs(v - rgb(stops[i][1])[j])));
      if (d > worst) { worst = d; at = i; }
    }
    return { worst, at };
  };
  const keep = [0, stops.length - 1];
  for (;;) {
    const { worst, at } = off(keep);
    if (worst <= 8 || at < 0 || keep.length >= 16 || keep.includes(at)) break;
    keep.push(at); keep.sort((a, b) => a - b);
  }
  return keep.map((i) => stops[i]);
}

export function hatchFromShading(shading, m, loops) {
  if (!shading || !loops.length) return null;
  const P = (p) => [m[0] * p[0] + m[2] * p[1] + m[4], m[1] * p[0] + m[3] * p[1] + m[5]];
  const k = Math.sqrt(Math.abs(m[0] * m[3] - m[1] * m[2]));
  const a = P(shading.p0), b = P(shading.p1), ramp = fewStops(shading.stops);
  const first = ramp[0][1], last = ramp[ramp.length - 1][1];
  const box = boxOf(loops);
  if (!(box.x1 > box.x0) || !(box.y1 > box.y0)) return null;
  if (shading.kind === 'radial') {
    // drawn from the smaller circle out to the bigger one
    const grows = shading.r1 >= shading.r0;
    const c = grows ? b : a, r = Math.max(shading.r0, shading.r1) * k, r0 = Math.min(shading.r0, shading.r1) * k;
    if (!(r > 0)) return null;
    const out = grows ? ramp : ramp.map(([t, col]) => [1 - t, col]).reverse();
    const inner = out[0][1], rim = out[out.length - 1][1];
    const centred = Math.hypot(c[0] - (box.x0 + box.x1) / 2, c[1] - (box.y0 + box.y1) / 2) <= 0.03 * box.diag;
    if (centred && out.length === 2 && r0 <= 0.05 * r && r >= 0.45 * box.diag) return gradFields({ n: 'SPHERICAL', a: 0, c: 1, o: 0, t: 1, c1: rim, c2: inner });
    const s = out.map(([t, col]) => [(r0 + (r - r0) * t) / r, col]);
    if (s[0][0] > 1e-6) s.unshift([0, inner]);
    return gradFields({ f: 'radial', s: s.slice(0, 16), a: 0, rad: { cx: (c[0] - box.x0) / (box.x1 - box.x0), cy: (c[1] - box.y0) / (box.y1 - box.y0), r: r / (box.diag / 2) } });
  }
  const dx = b[0] - a[0], dy = b[1] - a[1], len = Math.hypot(dx, dy);
  if (!(len > 0)) return null;
  const ux = dx / len, uy = dy / len;
  let u0 = Infinity, u1 = -Infinity;
  for (const l of loops) for (let i = 0; i + 1 < l.length; i += 2) { const u = l[i] * ux + l[i + 1] * uy; u0 = Math.min(u0, u); u1 = Math.max(u1, u); }
  const span = u1 - u0, ua = a[0] * ux + a[1] * uy;
  const whole = Math.abs(ua - u0) <= 0.08 * span && Math.abs(ua + len - u1) <= 0.08 * span;
  if (whole && ramp.length === 2) return gradFields({ n: 'LINEAR', a: Math.atan2(uy, ux), c: 1, o: 0, t: 1, c1: first, c2: last });
  // the ramp as the box sees it: each stop's place along the box's own extent, the ends held
  const colorAtU = (u) => {
    const t = (u - ua) / len;
    if (t <= ramp[0][0]) return first;
    for (let i = 1; i < ramp.length; i++) if (t <= ramp[i][0]) return mix(ramp[i - 1][1], ramp[i][1], (t - ramp[i - 1][0]) / ((ramp[i][0] - ramp[i - 1][0]) || 1));
    return last;
  };
  const s = [[0, colorAtU(u0)]];
  for (const [t, col] of ramp) { const at = (ua + t * len - u0) / span; if (at > 1e-6 && at < 1 - 1e-6) s.push([at, col]); }
  s.push([1, colorAtU(u1)]);
  return gradFields({ f: 'linear', s: s.length > 16 ? s.slice(0, 15).concat([s[s.length - 1]]) : s, a: Math.atan2(uy, ux) });
}

/** The cell's short pieces with as little detail as the grid can hold. */
function gridEdges(segs, box, xs, ys, flip) {
  const gx = xs / GRID, gy = ys / GRID, seen = new Set(), edges = [];
  const snap = (x, y) => [Math.round((x - box[0]) / gx), Math.round((y - box[1]) / gy) * (flip ? -1 : 1)];
  // follow each run of joined pieces and keep a corner only where it matters (half a grid step)
  const runs = [];
  for (const [ax, ay, bx, by] of segs) {
    const r = runs[runs.length - 1];
    if (r && Math.hypot(r[r.length - 1][0] - ax, r[r.length - 1][1] - ay) < 1e-6) r.push([bx, by]); else runs.push([[ax, ay], [bx, by]]);
  }
  const thin = (pts) => {
    if (pts.length < 3) return pts;
    const a = pts[0], b = pts[pts.length - 1], dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy);
    let worst = 0, at = 0;
    for (let i = 1; i < pts.length - 1; i++) {
      const d = L > 1e-9 ? Math.abs((pts[i][0] - a[0]) * dy - (pts[i][1] - a[1]) * dx) / L : Math.hypot(pts[i][0] - a[0], pts[i][1] - a[1]);
      if (d > worst) { worst = d; at = i; }
    }
    return worst <= 0.6 * Math.min(gx, gy) ? [a, b] : thin(pts.slice(0, at + 1)).slice(0, -1).concat(thin(pts.slice(at)));
  };
  for (const r of runs) {
    const q = thin(r).map((p) => snap(p[0], p[1]));
    for (let i = 1; i < q.length; i++) {
      const [x1, y1] = q[i - 1], [x2, y2] = q[i], key = x1 < x2 || (x1 === x2 && y1 < y2) ? [x1, y1, x2, y2].join() : [x2, y2, x1, y1].join();
      if ((x1 === x2 && y1 === y2) || seen.has(key)) continue;
      seen.add(key); edges.push([x1, y1, x2, y2]);
    }
  }
  return edges;
}

/** About how many lines the families would draw over a box of diagonal `diag`. */
const linesOver = (fams, diag) => fams.reduce((s, f) => s + diag / (Math.abs(f.dy) || diag), 0);

export function hatchFromCell(pattern, m, loops, n = 1) {
  const cell = pattern?.cell;
  if (!cell || !loops.length) return null;
  const M = cell.m;
  // cell space → drawing: m ∘ M
  const T = [m[0] * M[0] + m[2] * M[1], m[1] * M[0] + m[3] * M[1], m[0] * M[2] + m[2] * M[3], m[1] * M[2] + m[3] * M[3], m[0] * M[4] + m[2] * M[5] + m[4], m[1] * M[4] + m[3] * M[5] + m[5]];
  const sx = Math.hypot(T[0], T[1]), sy = Math.hypot(T[2], T[3]);
  if (!(sx > 0) || !(sy > 0) || !(cell.xs > 0) || !(cell.ys > 0)) return null;
  const { diag } = boxOf(loops);
  const dots = (count) => {
    const gap = Math.max(Math.sqrt(cell.xs * sx * cell.ys * sy / count), diag / 200);
    return { solid: false, pattern: 'DOTS', pscale: +(gap / DOT_PITCH).toPrecision(6), pangle: 0, piso: true, ox: loops[0][0], oy: loops[0][1] };
  };
  if (cell.marks === 'dots') return { kind: 'dots', fields: dots(Math.max(1, cell.at.length)) };
  if (cell.marks === 'picture') return null;
  if (!cell.segs?.length || Math.abs(T[0] * T[2] + T[1] * T[3]) > 1e-3 * sx * sy) return null;   // a sheared cell is not followed
  const flip = T[0] * T[3] - T[1] * T[2] < 0;
  const edges = gridEdges(cell.segs, cell.box, cell.xs, cell.ys, flip);
  if (!edges.length || edges.length > MAX_EDGES) return null;
  const gx = cell.xs * sx / GRID, gy = cell.ys * sy / GRID;
  const fams = tileLines({ U: [GRID, 0], V: [0, GRID], strokes: edges, scale: gx, aspect: gy / gx });
  if (linesOver(fams, diag) > MAX_DRAWN) return null;
  const turn = Math.atan2(T[1], T[0]), c = Math.cos(turn), s = Math.sin(turn);
  // the grid's origin (the cell box's lower-left corner) in the drawing
  const bx = cell.box[0], by = cell.box[1], ox = T[0] * bx + T[2] * by + T[4], oy = T[1] * bx + T[3] * by + T[5];
  const patlines = fams.map((f) => ({ angle: f.angle + turn * 180 / Math.PI, x: ox + f.x * c - f.y * s, y: oy + f.x * s + f.y * c, dx: f.dx, dy: f.dy, dashes: f.dashes.slice() }));
  return { kind: 'custom', fields: { solid: false, pattern: 'PDF-CELL' + n, pscale: 1, pangle: 0, patlines } };
}
