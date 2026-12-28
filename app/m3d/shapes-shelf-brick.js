/* SPDX-License-Identifier: Apache-2.0 */
/**
 * shapes-shelf-brick.js: the maths of the brick building pieces on the Shapes shelf (0.16 MW.906, MW.907). DOM-free.
 *
 * Brick arch: one to three rings of bricks on edge over an opening. Everything is in the x-z plane (x across, z up),
 * pushed through y from -depth/2 to depth/2. The arc's centre is (0, zc); angles are measured from the vertical.
 *   - underside radius Ri from the span and the rise (rise = crown height / half span: 1 = half round);
 *   - ring k lies between the radii Ri + k (brickl + joint) and that + brickl;
 *   - each ring has an odd number of bricks, equal in angle, so the middle one (the key brick) is centred on x = 0; the
 *     joints are radial wedge joints, `joint` wide at the ring's underside;
 *   - joints are set back by `rake` on both faces; the underside, the top and the two ends are plain.
 *
 * The solid is built as cells on one grid: stations along the band (up the left jamb, round the arc, down the right jamb)
 * by the radial bands (ring, joint, ring …) by three layers through the depth. The middle layer is always filled, the two
 * face layers only for brick cells; the surface is the faces between a filled and an empty cell. One closed piece.
 */

import { unionBoxes } from './shapes-shelf-deck.js';

export const BRICK_PIECES = ['archpiece', 'opening'];
export const BRICK_MAX = 199;        // bricks in one ring (and courses in a jamb); beyond that the bricks are widened
const FACETS = 3;                    // at least this many facets to a brick
const FACET_MAX = Math.PI / 60;      // and none longer than 3 degrees of arc
const MERGE = 2e-5;                  // radians: grid lines closer than this are one line
const OVER = 0.001;                  // the opening piece stands this far out of each face of the wall
const THIN = 0.6, THICK = 1.6;       // a brick thinner or thicker than these times brickt is warned about

/** The nearest odd whole number (halfway goes to the larger). */
const nearestOdd = (x) => 2 * Math.floor(x / 2) + 1;

/** The numbers a brick arch of these (already clamped) sizes comes out with. */
export function archLayout(p) {
  const s = p.span / 2, h = p.rise * s;
  const Ri = (s * s + h * h) / (2 * h);
  const zc = p.legs - (Ri - h);
  const phi = Math.atan2(s, Ri - h);      // from the vertical to the springing
  const rings = [];
  for (let k = 0; k < p.rings; k++) {
    const a = Ri + k * (p.brickl + p.joint), b = a + p.brickl, mid = (a + b) / 2;
    let n = Math.max(3, nearestOdd((2 * phi * mid) / (p.brickt + p.joint)));
    let capped = false;
    if (n > BRICK_MAX) { n = BRICK_MAX; capped = true; }
    // the joints may take at most half of the underside (a short underside under long bricks)
    const room = Math.max(3, 2 * Math.floor((phi * a) / p.joint / 2) + 1);
    if (n > room) { n = room; capped = true; }
    const joint = Math.min(p.joint / a, phi / (n - 1));
    const brick = (2 * phi - (n - 1) * joint) / n;
    const edges = [];   // the joints' angle intervals
    for (let i = 1; i < n; i++) { const t = -phi + i * brick + (i - 1) * joint; edges.push([t, t + joint]); }
    rings.push({ a, b, n, joint, brick, edges, capped });
  }
  return { s, h, Ri, zc, phi, rings };
}

/** Every grid line round the arc, from -phi to phi: all rings' joint edges, each brick cut into facets. */
function angleGrid({ phi, rings }) {
  const raw = [-phi, 0, phi];   // 0: a corner exactly at the crown
  for (const q of rings) {
    let t = -phi;
    for (let i = 0; i < q.n; i++) {
      const m = Math.max(FACETS, Math.ceil(q.brick / FACET_MAX));
      for (let f = 0; f <= m; f++) raw.push(t + (q.brick * f) / m);
      t += q.brick + q.joint;
    }
  }
  raw.sort((x, y) => x - y);
  const out = [-phi];
  for (const t of raw) if (t - out[out.length - 1] > MERGE && phi - t > MERGE) out.push(t);
  out.push(phi);
  return out;
}

/** The jamb courses under the springing: heights from 0 to legs, and which of the steps between them are bed joints. */
function courses(p) {
  if (!(p.legs > 1e-9)) return { z: [], joint: [] };
  const n = Math.max(1, Math.min(BRICK_MAX, Math.round(p.legs / (p.brickt + p.joint)))), pitch = p.legs / n, j = Math.min(p.joint, pitch / 2);
  const z = [0], joint = [];
  for (let c = 0; c < n; c++) {
    z.push((c + 1) * pitch - j); joint.push(false);
    z.push(c + 1 === n ? p.legs : (c + 1) * pitch); joint.push(true);
  }
  return { z, joint };
}

function archPiece(p) {
  const L = archLayout(p), { Ri, zc, phi } = L;
  const radii = [];   // ring, joint, ring …: the radial grid lines
  L.rings.forEach((q) => radii.push(q.a, q.b));
  const nr = radii.length;
  const sinP = Math.sin(phi), cosP = Math.max(0, Math.cos(phi));
  // stations: each a list of nr points [x, z] across the band; step[i] says what lies between station i and i + 1
  const stations = [], step = [];
  const J = courses(p);
  const push = (pts, kind) => { if (stations.length) step.push(kind); stations.push(pts); };
  const flat = (z, side) => radii.map((r) => [side * r * sinP, z]);
  const radial = (t) => radii.map((r) => [r * Math.sin(t), zc + r * Math.cos(t)]);
  const angles = angleGrid(L);
  if (J.z.length) {
    J.z.forEach((z, i) => push(flat(z, -1), i ? { jamb: true, joint: J.joint[i - 1] } : null));
    // a segmental arch springs from a sloped bed: the wedge between the top course and that slope belongs to the course
    if (cosP > 1e-9) push(radial(-phi), { jamb: true, joint: false });
    else stations[stations.length - 1] = radial(-phi);
  } else push(radial(-phi), null);
  for (let i = 1; i < angles.length; i++) push(radial(angles[i]), { t: (angles[i - 1] + angles[i]) / 2 });
  if (J.z.length) {
    if (cosP > 1e-9) push(flat(p.legs, 1), { jamb: true, joint: false });
    else stations[stations.length - 1] = flat(p.legs, 1);
    for (let i = J.z.length - 2; i >= 0; i--) push(flat(J.z[i], 1), { jamb: true, joint: J.joint[i] });
  }

  const D = p.depth / 2, rake = Math.min(p.rake, p.depth / 3);
  const ys = [-D, -D + rake, D - rake, D];
  const brickCell = (i, j) => {
    if (j % 2) return false;   // the joint between two rings
    const q = step[i];
    if (q.jamb) return !q.joint;
    return !L.rings[j / 2].edges.some(([a, b]) => q.t > a && q.t < b);
  };
  const ns = step.length, nc = nr - 1, brick = [];
  for (let i = 0; i < ns; i++) for (let j = 0; j < nc; j++) brick.push(brickCell(i, j));
  const full = (i, j, k) => i >= 0 && i < ns && j >= 0 && j < nc && k >= 0 && k < 3 && (k === 1 || brick[i * nc + j]);

  const pts = [], ids = new Map(), faces = [];
  const id = (i, j, k) => {
    const [x, z] = stations[i][j], y = ys[k];
    const key = Math.round(x * 1e9) + ',' + k + ',' + Math.round(z * 1e9);   // the two springing points of a segmental jamb meet
    let v = ids.get(key);
    if (v === undefined) { v = pts.length; ids.set(key, v); pts.push([x, y, z]); }
    return v;
  };
  const face = (...list) => { const f = list.filter((v, n) => v !== list[(n + 1) % list.length]); if (f.length >= 3) faces.push(f.reverse()); };
  // corners are listed by (station, radius, depth) steps; the stations run clockwise in x-z and the radii outwards
  for (let i = 0; i < ns; i++) for (let j = 0; j < nc; j++) for (let k = 0; k < 3; k++) {
    if (!full(i, j, k)) continue;
    const v = (di, dj, dk) => id(i + di, j + dj, k + dk);
    if (!full(i - 1, j, k)) face(v(0, 0, 0), v(0, 0, 1), v(0, 1, 1), v(0, 1, 0));
    if (!full(i + 1, j, k)) face(v(1, 0, 0), v(1, 1, 0), v(1, 1, 1), v(1, 0, 1));
    if (!full(i, j - 1, k)) face(v(0, 0, 0), v(1, 0, 0), v(1, 0, 1), v(0, 0, 1));
    if (!full(i, j + 1, k)) face(v(0, 1, 0), v(0, 1, 1), v(1, 1, 1), v(1, 1, 0));
    if (!full(i, j, k - 1)) face(v(0, 0, 0), v(0, 1, 0), v(1, 1, 0), v(1, 0, 0));
    if (!full(i, j, k + 1)) face(v(0, 0, 1), v(1, 0, 1), v(1, 1, 1), v(0, 1, 1));
  }
  return { pts, faces };
}

/** The solid that fills the opening: jambs to the ground and the arc, a little deeper than the wall. */
function openingPiece(p) {
  const L = archLayout(p), { s, Ri, zc } = L;
  const loop = [[-s, 0], [s, 0]];
  const add = (x, z) => { const q = loop[loop.length - 1]; if (Math.hypot(q[0] - x, q[1] - z) > 1e-9 && Math.hypot(loop[0][0] - x, loop[0][1] - z) > 1e-9) loop.push([x, z]); };
  add(s, p.legs);
  // the same grid lines as the arch's underside, so the two fit facet for facet
  const angles = angleGrid(L);
  for (let i = angles.length - 1; i >= 0; i--) add(Ri * Math.sin(angles[i]), zc + Ri * Math.cos(angles[i]));
  add(-s, p.legs);
  const n = loop.length, D = p.depth / 2 + OVER, pts = [];
  // the loop runs counter-clockwise in x-z
  loop.forEach(([x, z]) => pts.push([x, -D, z]));
  loop.forEach(([x, z]) => pts.push([x, D, z]));
  const faces = [Array.from({ length: n }, (_, i) => i), Array.from({ length: n }, (_, i) => 2 * n - 1 - i)];
  for (let i = 0; i < n; i++) { const j = (i + 1) % n; faces.push([i, n + i, n + j, j]); }
  return { pts, faces };
}

export const brickArchSolid = (p) => (p.piece === 1 ? openingPiece(p) : archPiece(p));

/**
 * What the arch comes out with: {rings: [{bricks, tFoot, tApex}] (brick thickness at the underside and at the top of each
 * ring), radius (of the underside), riseLen, total, capped (some ring got fewer, wider bricks), uneven (ring numbers, from
 * 1, whose bricks are under 60 % or over 160 % of the thickness asked for)}. `p` is already clamped.
 */
export function archPlan(p) {
  const L = archLayout(p);
  const rings = L.rings.map((q) => ({ bricks: q.n, tFoot: q.a * q.brick, tApex: q.b * q.brick }));
  return {
    rings, radius: L.Ri, riseLen: L.h, total: rings.reduce((m, q) => m + q.bricks, 0),
    capped: L.rings.some((q) => q.capped),
    uneven: rings.flatMap((q, i) => (q.tFoot < THIN * p.brickt || q.tApex > THICK * p.brickt ? [i + 1] : [])),
  };
}

/* ---------- 0.16 MW.907: a brick capping for the top of a wall ----------
 *
 * Courses of bricks laid lengthwise (each shifted against the one below) under one course of bricks on edge across the
 * wall. x runs along the wall, y across it. The mortar is a core box set in by `rake` from the two long faces and the top;
 * the bricks reach the outer faces, so the joints show as grooves. Both ends are flat: bricks and core are cut at 0 and at
 * the length. Sizes: length, wall, brickl, brickw, brickh, joint, rake, courses, edge (0/1), bond.
 */

export const CAP_EDGE_MAX = 1500;      // bricks on edge along the wall
export const CAP_STRETCH_MAX = 4000;   // bricks in all the lengthwise courses
const SLIVER = 1e-9;

/** Across the wall: pieces of `size` with joints, from one face to the other; the last one is cut or takes up a sliver. */
function across(total, size, joint) {
  const out = [];
  for (let a = 0; a < total - SLIVER;) {
    let b = Math.min(a + size, total);
    if (total - b < 2 * joint) b = total;
    out.push([a, b]);
    a = b + joint;
  }
  return out;
}

/** Along the wall: {at: [[x0, x1]…], whole, cut} for bricks `size` long, one brick starting at `shift`. */
function along(length, size, joint, shift) {
  const pitch = size + joint, at = [];
  let whole = 0, cut = 0, s = shift % pitch;
  if (pitch - s < SLIVER) s = 0;
  for (let k = -1; s + k * pitch < length - SLIVER; k++) {
    const a = s + k * pitch, x0 = Math.max(0, a), x1 = Math.min(length, a + size);
    if (x1 - x0 < joint - SLIVER) continue;   // too short to lay: the mortar fills it
    at.push([x0, x1]);
    if (x1 - x0 < size - SLIVER) cut++; else whole++;
  }
  return { at, whole, cut };
}

function capLayout(p) {
  const edge = !!p.edge || !p.courses;   // neither would be nothing
  const rows = across(p.wall, p.brickw, p.joint);
  const pitch = p.brickl + p.joint;
  let length = p.length;
  if (edge) length = Math.min(length, CAP_EDGE_MAX * (p.brickh + p.joint) - p.joint);
  if (p.courses) length = Math.min(length, Math.max(1, Math.floor(CAP_STRETCH_MAX / (rows.length * p.courses)) - 1) * pitch);
  const courses = [];
  for (let i = 0; i < p.courses; i++) courses.push({ z: i * (p.brickh + p.joint), ...along(length, p.brickl, p.joint, p.bond * pitch * i) });
  const top = edge ? { z: p.courses * (p.brickh + p.joint), across: across(p.wall, p.brickl, p.joint), ...along(length, p.brickh, p.joint, 0) } : null;
  const height = top ? top.z + p.brickw : p.courses * (p.brickh + p.joint) - p.joint;
  return { length, limited: length < p.length, rows, courses, top, height, rake: Math.min(p.rake, p.wall / 3, p.brickh / 2, p.brickw / 2) };
}

/** The boxes [x0, x1, y0, y1, z0, z1] before joining, corner at 0, 0, 0: the mortar core first. */
export function brickCapBoxes(p) {
  const L = capLayout(p), out = [[0, L.length, L.rake, p.wall - L.rake, 0, L.height - L.rake]];
  for (const c of L.courses) for (const [y0, y1] of L.rows) for (const [x0, x1] of c.at) out.push([x0, x1, y0, y1, c.z, c.z + p.brickh]);
  if (L.top) for (const [y0, y1] of L.top.across) for (const [x0, x1] of L.top.at) out.push([x0, x1, y0, y1, L.top.z, L.height]);
  return out;
}

export function brickCapSolid(p) {
  const s = unionBoxes(brickCapBoxes(p)), length = capLayout(p).length;
  return { pts: s.pts.map(([x, y, z]) => [x - length / 2, y - p.wall / 2, z]), faces: s.faces };
}

/**
 * What the capping comes out with: {courses: [{whole, cut}] (bricks along one face, course by course from the bottom),
 * edge: {whole, cut} (bricks on edge along the wall; zeros when there are none), height, length (as built), limited
 * (shorter than asked, to keep the number of bricks down), total (every brick, across the wall too)}. `p` is clamped.
 */
export function brickCapPlan(p) {
  const L = capLayout(p), count = (c) => ({ whole: c.whole, cut: c.cut });
  return {
    courses: L.courses.map(count), edge: L.top ? count(L.top) : { whole: 0, cut: 0 }, height: L.height, length: L.length, limited: L.limited,
    total: L.courses.reduce((n, c) => n + c.at.length * L.rows.length, 0) + (L.top ? L.top.at.length * L.top.across.length : 0),
  };
}
