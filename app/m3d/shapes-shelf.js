/* SPDX-License-Identifier: Apache-2.0 */
/**
 * shapes-shelf.js — the recipes behind the Shapes shelf (0.14 MW.445, lane 1). DOM-free; the grated deck's maths is in
 * shapes-shelf-deck.js (0.15 MW.865).
 *
 * A recipe is a small pure function from sizes to a closed solid, with the list of its sizes (name, default, limits).
 * Units are the model's (metres in ModelCraft), Z up. A shape stands on the ground: lowest point at z = 0, centred on
 * x = 0 and y = 0 (a recipe that is long in one direction says so in its sizes).
 *
 *   SHAPES                         [{id, group, params:[{k, def, min, max, int}], make(p)}] in shelf order
 *   GROUPS                         group ids in shelf order: basic, flat, signs, building
 *   shapeSizes(id)                 the size list of one recipe (a copy), or null; `word` = its lang key where k is taken
 *   defaultSizes(id)               {k: default}
 *   clampSizes(id, sizes)          every size forced into its limits (a missing or non-number size takes the default)
 *   entryStairPlan(sizes)          the entry stair's steps and lengths (0.15 MW.682)
 *   brickArchPlan(sizes)           the brick arch's bricks in each ring (0.16 MW.906; shapes-shelf-brick.js)
 *   brickCapPlan(sizes)            the brick capping's bricks in each course (0.16 MW.907; shapes-shelf-brick.js)
 *   headFormPlan(sizes)            the head form's heights and the way round it at the brow (0.16 MW.998; shapes-shelf-head.js)
 *   makeShape(id, sizes)           {pts:[[x,y,z]], faces:[[i,…]]} outward counter-clockwise polygon faces, closed; faces may
 *                                  be concave (the caller triangulates); null for an unknown id
 *   solidCheck(solid)              {closed, volume, bbox, errors:[codes]} — every edge shared by two faces in opposite
 *                                  directions, volume (signed, outward = positive), no collapsed face
 *
 * Sizes are named by code (width, height, depth, size, thickness, points, sides …); the app words them through its lang
 * files. Letters and digits go through text3d.js and are not here.
 */

import { deckSolid, deckPlan, deckThin } from './shapes-shelf-deck.js';
import { brickArchSolid, archPlan, BRICK_PIECES, brickCapSolid, brickCapPlan as capPlan } from './shapes-shelf-brick.js';
import { headSolid, headPlan as headLevels } from './shapes-shelf-head.js';
import { studBrick, studBrickPlan as studPlan, studFix, STUD_KINDS, STUD_SCALES, piecePlan, studHoles, studUnder, studsOnly } from './shapes-shelf-stud.js';
import { eggSolid, eggPlan, eggPlain } from './shapes-shelf-egg.js';
import { houseRoofSolid, houseRoofPlan as roofPlan, houseRoofPitch, ROOF_FORMS } from './shapes-shelf-roof.js';

const TAU = Math.PI * 2;
const L = (k, def, min = 0.001, max = 1000) => ({ k, def, min, max });
const N = (k, def, min, max) => ({ k, def, min, max, int: true });
const R = (k, def, min, max) => ({ k, def, min, max });   // a ratio

/* ---------- building blocks ---------- */

const area2 = (loop) => { let a = 0; for (let i = 0; i < loop.length; i++) { const p = loop[i], q = loop[(i + 1) % loop.length]; a += p[0] * q[1] - q[0] * p[1]; } return a; };
const ccw = (loop) => (area2(loop) < 0 ? loop.slice().reverse() : loop);
const arc = (cx, cy, rx, ry, a0, a1, n) => Array.from({ length: n + 1 }, (_, i) => { const a = a0 + ((a1 - a0) * i) / n; return [cx + rx * Math.cos(a), cy + ry * Math.sin(a)]; });
const circle = (r, n, phase = 0) => Array.from({ length: n }, (_, i) => [r * Math.cos(phase + (TAU * i) / n), r * Math.sin(phase + (TAU * i) / n)]);

/** Scale and move a 2D outline so its box is w x h, centred on x = 0, lowest y = 0. */
function fit(loop, w, h) {
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  for (const [x, y] of loop) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  const sx = w / (x1 - x0 || 1), sy = h / (y1 - y0 || 1), cx = (x0 + x1) / 2;
  return loop.map(([x, y]) => [(x - cx) * sx, (y - y0) * sy]);
}

/** A closed outline (any simple polygon) pushed up from z = 0 to z = h. */
function extrude(loop, h) {
  const P = ccw(loop), n = P.length, pts = [], faces = [];
  P.forEach(([x, y]) => pts.push([x, y, 0]));
  P.forEach(([x, y]) => pts.push([x, y, h]));
  faces.push(Array.from({ length: n }, (_, i) => n - 1 - i));   // bottom, facing down
  faces.push(Array.from({ length: n }, (_, i) => n + i));       // top
  for (let i = 0; i < n; i++) { const j = (i + 1) % n; faces.push([i, j, n + j, n + i]); }
  return { pts, faces };
}

/** An outline drawn in x (across) and z (up), pushed through y from -d/2 to d/2: its lowest point at z = 0. */
function extrudeXZ(loop, d) {
  const s = extrude(loop, d);
  // (x, y, z) from the z-extrusion becomes (x, z - d/2, y): a mirror, so every face is turned round
  return { pts: s.pts.map(([x, y, z]) => [x, z - d / 2, y]), faces: s.faces.map((f) => f.slice().reverse()) };
}

/**
 * A solid of revolution about the z axis. `prof` is the outline in (r, z), walked counter-clockwise with r >= 0 (up on the
 * outside); with `closed` false it starts and ends on the axis (r = 0), with `closed` true it is a ring (a tube, a torus).
 */
function revolve(prof, n, { closed = false, phase = 0 } = {}) {
  const pts = [], idx = [];
  for (const [r, z] of prof) {
    if (r <= 1e-12) { idx.push(pts.length); pts.push([0, 0, z]); } else {
      const base = pts.length;
      for (let k = 0; k < n; k++) pts.push([r * Math.cos(phase + (TAU * k) / n), r * Math.sin(phase + (TAU * k) / n), z]);
      idx.push(base);
    }
  }
  const ring = (i) => prof[i][0] > 1e-12, faces = [];
  const at = (i, k) => (ring(i) ? idx[i] + (k % n) : idx[i]);
  const seg = (a, b) => {
    for (let k = 0; k < n; k++) {
      if (ring(a) && ring(b)) faces.push([at(a, k), at(a, k + 1), at(b, k + 1), at(b, k)]);
      else if (ring(a)) faces.push([at(a, k), at(a, k + 1), at(b, 0)]);
      else if (ring(b)) faces.push([at(a, 0), at(b, k + 1), at(b, k)]);
    }
  };
  for (let i = 0; i + 1 < prof.length; i++) seg(i, i + 1);
  if (closed) seg(prof.length - 1, 0);
  return { pts, faces };
}

/** A flat frame between an outer and an inner outline of the same number of corners (both counter-clockwise), height h. */
function frame(outer, inner, h) {
  const O = ccw(outer), I = ccw(inner), n = O.length, pts = [], faces = [];
  O.forEach(([x, y]) => pts.push([x, y, 0]));
  I.forEach(([x, y]) => pts.push([x, y, 0]));
  O.forEach(([x, y]) => pts.push([x, y, h]));
  I.forEach(([x, y]) => pts.push([x, y, h]));
  const o0 = 0, i0 = n, o1 = 2 * n, i1 = 3 * n;
  for (let k = 0; k < n; k++) {
    const j = (k + 1) % n;
    faces.push([o1 + k, o1 + j, i1 + j, i1 + k]);   // top
    faces.push([o0 + k, i0 + k, i0 + j, o0 + j]);   // bottom
    faces.push([o0 + k, o0 + j, o1 + j, o1 + k]);   // outside
    faces.push([i0 + j, i0 + k, i1 + k, i1 + j]);   // the hole's wall, facing in
  }
  return { pts, faces };
}

const frameXZ = (outer, inner, d) => {
  const s = frame(outer, inner, d);
  return { pts: s.pts.map(([x, y, z]) => [x, z - d / 2, y]), faces: s.faces.map((f) => f.slice().reverse()) };
};

const rrect = (w, h, r, seg = 8) => {   // a rectangle with round corners, centred on x = 0, lowest y = 0
  r = Math.min(r, w / 2, h / 2);
  if (r <= 1e-9) return [[-w / 2, 0], [w / 2, 0], [w / 2, h], [-w / 2, h]];
  return [...arc(w / 2 - r, r, r, r, -Math.PI / 2, 0, seg), ...arc(w / 2 - r, h - r, r, r, 0, Math.PI / 2, seg), ...arc(-w / 2 + r, h - r, r, r, Math.PI / 2, Math.PI, seg), ...arc(-w / 2 + r, r, r, r, Math.PI, 1.5 * Math.PI, seg)];
};

const SEG = 48;   // sides of a round shape

/** Kite faces (four corners, flat) around two points. The box in x and y is exactly width by depth. */
function trapezohedron({ sides: n, width, depth, height }) {
  const c = Math.cos(Math.PI / n), mid = height / 2, h = mid * ((1 - c) / (1 + c));
  // even counts are as wide as deep already, mirrored about x-z; odd counts need the mirror on the diagonal for that, so
  // that equal width and depth keep all faces the same
  const phase = n % 2 ? Math.PI / 4 : 0;
  const up = circle(1, n, phase), low = circle(1, n, phase + Math.PI / n), all = [...up, ...low];
  const span = (k) => Math.max(...all.map((q) => q[k])) - Math.min(...all.map((q) => q[k]));
  const mean = (k) => (Math.max(...all.map((q) => q[k])) + Math.min(...all.map((q) => q[k]))) / 2;
  const sx = width / span(0), sy = depth / span(1), mx = mean(0), my = mean(1);
  const ring = (loop, z) => loop.map(([x, y]) => [(x - mx) * sx, (y - my) * sy, z]);
  const pts = [[0, 0, 0], [0, 0, height], ...ring(up, mid + h), ...ring(low, mid - h)];
  // the apexes stay on the axis of the rings
  pts[0] = [-mx * sx, -my * sy, 0]; pts[1] = [-mx * sx, -my * sy, height];
  const U = (i) => 2 + (i % n), D = (i) => 2 + n + (i % n), faces = [];
  for (let i = 0; i < n; i++) faces.push([1, U(i), D(i), U(i + 1)], [0, D(i + 1), U(i + 1), D(i)]);
  return { pts, faces };
}

/* ---------- the recipes ---------- */

const defs = [];
/* A size with a direction can be dragged in the view (MW.608): dir 'x' | 'y' | 'z' | 'r' (outwards from the shape's own
 * axis) and `half`: true when the size is measured across the middle (a width is twice the way the handle is from the middle). */
const DIRS = { width: ['x', 1], size: ['x', 1], run: ['x', 1], depth: ['y', 1], length: ['y', 1], height: ['z', 0], thickness: ['z', 0], radius: ['r', 0] };
const withDir = (q) => { const d = DIRS[q.k]; return d && !q.dir ? { ...q, dir: d[0], half: !!d[1] } : q; };
const add = (id, group, params, make, extra = {}) => defs.push({ ...extra, id, group, params: params.map(withDir), make });

// basic
add('box', 'basic', [L('width', 1), L('depth', 1), L('height', 1)], (p) => extrude([[-p.width / 2, -p.depth / 2], [p.width / 2, -p.depth / 2], [p.width / 2, p.depth / 2], [-p.width / 2, p.depth / 2]], p.height));
add('cylinder', 'basic', [L('radius', 0.5), L('height', 1)], (p) => revolve([[0, 0], [p.radius, 0], [p.radius, p.height], [0, p.height]], SEG));
add('cone', 'basic', [L('radius', 0.5), L('height', 1)], (p) => revolve([[0, 0], [p.radius, 0], [0, p.height]], SEG));
add('sphere', 'basic', [L('radius', 0.5)], (p) => revolve(arc(0, p.radius, p.radius, p.radius, -Math.PI / 2, Math.PI / 2, 24).map(([x, z], i, a) => [i === 0 || i === a.length - 1 ? 0 : x, z]), SEG));
add('halfSphere', 'basic', [L('radius', 0.5)], (p) => revolve([[0, 0], ...arc(0, 0, p.radius, p.radius, 0, Math.PI / 2, 12).map(([x, z], i, a) => [i === a.length - 1 ? 0 : x, z])], SEG));
add('pyramid', 'basic', [L('width', 1), L('height', 1)], (p) => revolve([[0, 0], [p.width / Math.SQRT2, 0], [0, p.height]], 4, { phase: Math.PI / 4 }));
add('wedge', 'basic', [L('width', 1), L('depth', 1), L('height', 1)], (p) => extrudeXZ([[-p.width / 2, 0], [p.width / 2, 0], [p.width / 2, p.height]], p.depth));
add('tube', 'basic', [L('radius', 0.5), R('wall', 0.2, 0.02, 0.9), L('height', 1)], (p) => frame(circle(p.radius, SEG), circle(p.radius * (1 - p.wall), SEG), p.height));
add('torus', 'basic', [L('radius', 0.5), R('ratio', 0.25, 0.05, 0.95)], (p) => { const r = p.radius * p.ratio, Rr = p.radius - r; return revolve(arc(Rr, r, r, r, -Math.PI / 2, 1.5 * Math.PI, 16).slice(0, -1), SEG, { closed: true }); });
add('prism', 'basic', [N('sides', 6, 3, 64), L('radius', 0.5), L('height', 1)], (p) => extrude(circle(p.radius, p.sides, Math.PI / 2), p.height));
add('capsule', 'basic', [L('radius', 0.25), L('length', 1, 0.002, 1000)], (p) => {
  const r = p.radius, len = Math.max(p.length, 2 * r + 1e-6);
  const top = arc(0, len - r, r, r, 0, Math.PI / 2, 10).map(([x, z], i, a) => [i === a.length - 1 ? 0 : x, z]);
  const bot = arc(0, r, r, r, -Math.PI / 2, 0, 10).map(([x, z], i) => [i === 0 ? 0 : x, z]);
  return revolve([...bot, ...top], SEG);
});
add('frustum', 'basic', [L('radius', 0.5), R('top', 0.5, 0.05, 0.95), L('height', 1)], (p) => revolve([[0, 0], [p.radius, 0], [p.radius * p.top, p.height], [0, p.height]], SEG));
add('bipyramid', 'basic', [N('sides', 4, 3, 64), L('radius', 0.5), L('height', 1)], (p) => revolve([[0, 0], [p.radius, p.height / 2], [0, p.height]], p.sides));
// 0.16 MW.997: the many-sided die. Two points on the axis, a ring of n corners above the middle and one below it turned by
// half a step. The kites are flat when each ring is h = height/2 * (1 - c) / (1 + c) from the middle, c = cos(pi/n).
add('trapezohedron', 'basic', [N('sides', 5, 3, 24), L('width', 1), L('depth', 1), L('height', 1)], (p) => trapezohedron(p));
add('bowl', 'basic', [L('radius', 0.5), R('wall', 0.1, 0.02, 0.5)], (p) => {
  const ro = p.radius, ri = ro * (1 - p.wall), outer = arc(0, ro, ro, ro, -Math.PI / 2, 0, 12), inner = arc(0, ro, ri, ri, 0, -Math.PI / 2, 12);
  // out along the underside, up the outer wall to the rim, down the inside to the centre of the floor
  return revolve([[0, 0], ...outer.slice(1), ...inner.slice(0, -1), [0, ro - ri]], SEG);
});
add('spindle', 'basic', [L('radius', 0.3), L('height', 1)], (p) => revolve([[0, 0], ...arc(0, 0, p.radius, p.height / 2, -Math.PI / 2, Math.PI / 2, 14).slice(1, -1).map(([x, z]) => [x, z + p.height / 2]), [0, p.height]], SEG));

// flat-based (an outline pushed up by a thickness)
const flat = (id, params, loop) => add(id, 'flat', [...params, L('thickness', 0.2)], (p) => extrude(loop(p), p.thickness));
flat('star', [N('points', 5, 3, 24), L('size', 1), R('inner', 0.45, 0.15, 0.9)], (p) => {
  const pts = [], R0 = p.size / 2;
  for (let i = 0; i < p.points * 2; i++) { const a = Math.PI / 2 + (Math.PI * i) / p.points, r = i % 2 ? R0 * p.inner : R0; pts.push([r * Math.cos(a), r * Math.sin(a)]); }
  return pts;
});
add('ring', 'flat', [L('size', 1), R('wall', 0.25, 0.03, 0.9), L('thickness', 0.2)], (p) => frame(circle(p.size / 2, SEG), circle((p.size / 2) * (1 - p.wall), SEG), p.thickness));
add('ovalRing', 'flat', [L('width', 1.4), L('height', 1), R('wall', 0.25, 0.03, 0.9), L('thickness', 0.2)], (p) => frame(arc(0, 0, p.width / 2, p.height / 2, 0, TAU, SEG).slice(0, -1), arc(0, 0, (p.width / 2) * (1 - p.wall), (p.height / 2) * (1 - p.wall), 0, TAU, SEG).slice(0, -1), p.thickness));
flat('heart', [L('width', 1), L('height', 0.9)], (p) => fit(Array.from({ length: 72 }, (_, i) => { const t = (TAU * i) / 72; return [16 * Math.sin(t) ** 3, 13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)]; }), p.width, p.height));
flat('arrow', [L('width', 1.4), L('height', 0.8), R('shaft', 0.4, 0.1, 0.8)], (p) => {
  const w = p.width, h = p.height, s = (h * p.shaft) / 2;   // the head starts 60% of the way along
  const neck = w * 0.1;
  return fit([[-w / 2, h / 2 - s], [neck, h / 2 - s], [neck, 0], [w / 2, h / 2], [neck, h], [neck, h / 2 + s], [-w / 2, h / 2 + s]], w, h);
});

/* 0.16 MW.1565: an arrow that runs round a circle. The shaft is the band between radius - shaft/2 and radius + shaft/2; a head is
 * a curved triangle: its base the head width across the middle line, its tip on the middle circle, its sides closing in evenly
 * along the arc. The sweep is the whole shape, heads included, spread evenly about +x; the box is centred. */
const CHORD_TOL = 0.00005;   // no chord is further off its curve than 0.05 mm
const HEAD_STEP = 0.0005;    // a head is at least 0.5 mm wider than the shaft
const curvedArrowFix = (o) => {
  o.headw = Math.min(Math.max(o.headw, o.shaft + HEAD_STEP), o.radius * 1.98);   // half the head stays short of the centre
  o.shaft = Math.min(o.shaft, o.headw - HEAD_STEP);
  o.headl = Math.min(o.headl, (0.9 * o.radius * (o.sweep * Math.PI) / 180) / (o.heads ? 2 : 1));   // a tenth of the arc stays shaft
  return o;
};
/** Points of a curve round the origin from angle a0 to a1, its distance going evenly from r0 to r1; both ends included. */
function curve(a0, a1, r0, r1) {
  const da = Math.abs(a1 - a0), slope = da ? (r1 - r0) / da : 0, r = Math.max(r0, r1);
  // the sag of a chord over the angle d is at most (r² + 2r'²) / sqrt(r² + r'²) · d² / 8
  const d = Math.sqrt((8 * CHORD_TOL * Math.hypot(r, slope)) / (r * r + 2 * slope * slope));
  const n = Math.min(20000, Math.max(8, Math.ceil(da / d)));
  const at = Array.from({ length: n + 1 }, (_, i) => i / n);
  // a point at every quarter turn passed, so the box is the true one
  for (let k = -2; k <= 2; k++) { const u = a1 === a0 ? -1 : ((k * Math.PI) / 2 - a0) / (a1 - a0); if (u > 0 && u < 1 && Math.abs(u * n - Math.round(u * n)) > 1e-3) at.push(u); }
  return at.sort((x, y) => x - y).map((u) => { const a = a0 + (a1 - a0) * u, q = r0 + (r1 - r0) * u; return [q * Math.cos(a), q * Math.sin(a)]; });
}
/** The outline round the circle's centre, counter-clockwise. */
function curvedArrowLoop(p) {
  const R0 = p.radius, s = p.shaft / 2, h = p.headw / 2, half = (p.sweep * Math.PI) / 360, head = p.headl / R0;
  const a0 = p.heads ? -half + head : -half, a1 = half - head;
  return [
    ...curve(a0, a1, R0 + s, R0 + s),
    ...curve(a1, half, R0 + h, R0),                                   // out to the head's outer corner and in to the tip
    ...curve(half, a1, R0, R0 - h).slice(1),                          // back along the inside of the head
    ...curve(a1, a0, R0 - s, R0 - s),
    ...(p.heads ? [...curve(a0, -half, R0 - h, R0), ...curve(-half, a0, R0, R0 + h).slice(1)] : []),
  ];
}
const boxMiddle = (loop) => { let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity; for (const [x, y] of loop) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); } return [(x0 + x1) / 2, (y0 + y1) / 2]; };
/** Where a handle sits, in the shape's own axes: at angle 0, `out` outwards from the middle line, on top. */
const curvedArrowAt = (p, out) => { const [cx, cy] = boxMiddle(curvedArrowLoop(p)); return [p.radius + out(p) - cx, -cy, p.thickness]; };
/** The half width of the shape at angle 0 (the shaft, or a head where one head takes most of the sweep). */
const curvedArrowHalf = (p) => { const half = (p.sweep * Math.PI) / 360, head = p.headl / p.radius, t = (head - half) / head; return t > 0 ? (p.headw / 2) * (1 - t) : p.shaft / 2; };
const len = (k, def, min, max, more) => ({ k, def, min, max, len: true, exact: true, ...more });
add('curvedArrow', 'flat', [
  len('radius', 0.6, 0.002, 1000, { dir: 'r', at: (p) => curvedArrowAt(p, curvedArrowHalf) }),
  N('sweep', 240, 10, 340),
  len('shaft', 0.16, 0.0005, 1000, { word: 'shaftwidth' }), len('headw', 0.4, 0.001, 1000, { word: 'headwidth' }), len('headl', 0.36, 0.0005, 1000, { word: 'headlength' }),
  { ...L('thickness', 0.2), at: (p) => curvedArrowAt(p, () => 0) },
  { k: 'heads', def: 0, min: 0, max: 1, int: true, choices: ['oneend', 'bothends'] },
], (p) => { const loop = curvedArrowLoop(p), [cx, cy] = boxMiddle(loop); return { ...extrude(loop.map(([x, y]) => [x - cx, y - cy]), p.thickness), sharp: true }; }, { fix: curvedArrowFix, limits: true });
flat('cross', [L('size', 1), R('arm', 0.33, 0.1, 0.8)], (p) => {
  const a = (p.size * p.arm) / 2, s = p.size / 2;
  return [[-a, 0], [a, 0], [a, s - a], [s, s - a], [s, s + a], [a, s + a], [a, 2 * s], [-a, 2 * s], [-a, s + a], [-s, s + a], [-s, s - a], [-a, s - a]];
});
flat('gear', [N('teeth', 12, 6, 60), L('size', 1), R('tooth', 0.18, 0.05, 0.4)], (p) => {
  const pts = [], ro = p.size / 2, rr = ro * (1 - p.tooth), pitch = TAU / p.teeth;
  for (let i = 0; i < p.teeth; i++) { const a = i * pitch; for (const [f, r] of [[0, rr], [0.15, ro], [0.45, ro], [0.6, rr]]) pts.push([r * Math.cos(a + f * pitch), r * Math.sin(a + f * pitch)]); }
  return pts;
});
flat('drop', [L('width', 0.7), L('height', 1)], (p) => fit(Array.from({ length: 64 }, (_, i) => { const t = (TAU * i) / 64; return [Math.sin(t) * Math.sin(t / 2), Math.cos(t)]; }), p.width, p.height));
flat('crescent', [L('size', 1), R('thickness_ratio', 0.55, 0.45, 0.9)], (p) => {
  const Ro = 1, rho = 0.8, t = p.thickness_ratio, d = rho - Ro * (1 - t);
  const xs = (d * d + Ro * Ro - rho * rho) / (2 * d), ys = Math.sqrt(Math.max(0, Ro * Ro - xs * xs));
  const a0 = Math.atan2(ys, xs), pb = Math.atan2(ys, xs - d), pa = -pb;
  const outer = arc(0, 0, Ro, Ro, a0, TAU - a0, 40), inner = arc(d, 0, rho, rho, pa, pb - TAU, 40);
  return fit([...outer.slice(0, -1), ...inner.slice(0, -1)], p.size, p.size);
});
flat('bubble', [L('width', 1.2), L('height', 0.9), R('tail', 0.25, 0.1, 0.5)], (p) => {
  const th = p.height * p.tail, bh = p.height - th, body = rrect(p.width, bh, bh * 0.3, 6).map(([x, y]) => [x, y + th]);
  // the tail drops from the bottom edge near the left; the bottom edge runs left to right in a counter-clockwise outline
  const bottom = body.filter(([, y]) => Math.abs(y - th) < 1e-9);
  const xL = bottom.reduce((m, [x]) => Math.min(m, x), Infinity), xR = bottom.reduce((m, [x]) => Math.max(m, x), -Infinity);
  const t0 = xL + (xR - xL) * 0.18, t1 = t0 + (xR - xL) * 0.16, out = [];
  let done = false;
  for (let i = 0; i < body.length; i++) {
    out.push(body[i]);
    const nx = body[(i + 1) % body.length];
    if (!done && Math.abs(body[i][1] - th) < 1e-9 && Math.abs(nx[1] - th) < 1e-9 && nx[0] > body[i][0] && body[i][0] <= t0 && nx[0] >= t1) { out.push([t0, th], [t0 - (t1 - t0) * 0.2, 0], [t1, th]); done = true; }
  }
  return out;
});
flat('roundedRect', [L('width', 1.2), L('height', 0.8), R('corner', 0.25, 0.02, 0.5)], (p) => rrect(p.width, p.height, Math.min(p.width, p.height) * p.corner));
flat('ellipse', [L('width', 1.4), L('height', 1)], (p) => arc(0, p.height / 2, p.width / 2, p.height / 2, 0, TAU, SEG).slice(0, -1));
flat('semicircle', [L('width', 1)], (p) => arc(0, 0, p.width / 2, p.width / 2, 0, Math.PI, 32));
flat('trapezoid', [L('width', 1.2), L('height', 0.7), R('top', 0.5, 0.05, 0.95)], (p) => [[-p.width / 2, 0], [p.width / 2, 0], [(p.width * p.top) / 2, p.height], [(-p.width * p.top) / 2, p.height]]);
flat('lShape', [L('width', 1), L('height', 1), R('arm', 0.35, 0.1, 0.9)], (p) => { const a = p.width * p.arm, b = p.height * p.arm; return [[-p.width / 2, 0], [p.width / 2, 0], [p.width / 2, b], [-p.width / 2 + a, b], [-p.width / 2 + a, p.height], [-p.width / 2, p.height]]; });
flat('tShape', [L('width', 1), L('height', 1), R('arm', 0.3, 0.1, 0.8)], (p) => { const a = (p.width * p.arm) / 2, b = p.height * p.arm; return [[-a, 0], [a, 0], [a, p.height - b], [p.width / 2, p.height - b], [p.width / 2, p.height], [-p.width / 2, p.height], [-p.width / 2, p.height - b], [-a, p.height - b]]; });
flat('uShape', [L('width', 1), L('height', 1), R('arm', 0.3, 0.1, 0.45)], (p) => { const a = p.width * p.arm, b = p.height * p.arm; return [[-p.width / 2, 0], [p.width / 2, 0], [p.width / 2, p.height], [p.width / 2 - a, p.height], [p.width / 2 - a, b], [-p.width / 2 + a, b], [-p.width / 2 + a, p.height], [-p.width / 2, p.height]]; });
flat('chevron', [L('width', 1), L('height', 1), R('arm', 0.3, 0.1, 0.6)], (p) => { const a = p.height * p.arm; return [[-p.width / 2, 0], [0, p.height - a], [p.width / 2, 0], [p.width / 2, a], [0, p.height], [-p.width / 2, a]]; });
flat('bolt', [L('width', 0.6), L('height', 1)], (p) => fit([[0.1, 1], [-0.45, 0.1], [-0.05, 0.1], [-0.2, -1], [0.45, -0.05], [0.05, -0.05], [0.25, 1]], p.width, p.height));
flat('diamond', [L('width', 0.8), L('height', 1.2)], (p) => [[0, 0], [p.width / 2, p.height / 2], [0, p.height], [-p.width / 2, p.height / 2]]);

// building
add('stairs', 'building', [N('steps', 5, 2, 40), L('width', 1), L('run', 2), L('height', 1)], (p) => {
  const loop = [[-p.run / 2, 0]], dx = p.run / p.steps, dz = p.height / p.steps;
  for (let i = 0; i < p.steps; i++) loop.push([-p.run / 2 + i * dx, (i + 1) * dz], [-p.run / 2 + (i + 1) * dx, (i + 1) * dz]);
  loop.push([p.run / 2, 0]);
  return extrudeXZ(loop.filter((q, i, a) => i === 0 || Math.hypot(q[0] - a[i - 1][0], q[1] - a[i - 1][1]) > 1e-12), p.width);
});
/* ---------- 0.15 MW.682: an entry stair up to a raised door ---------- */

/* `height` is the door threshold; the flight climbs along x to a landing `deck` deep at that height, `width` across y.
 * A step is one rise: the last one is onto the landing, so n steps have n - 1 treads. `steps` 0 = from `rise`, the highest
 * step allowed. `style` 0 solid, 1 open (treads on two stringers, legs under the landing). `rails` 0 none, 1 left, 2 right,
 * 3 both (left and right as seen climbing). A solid stair without handrails is one closed shell; anything more is a few
 * closed shells that run into each other (never only touching), which a slicer joins. */
export const STAIR_STYLES = ['solid', 'open'];
export const STAIR_RAILS = ['none', 'left', 'right', 'both'];
const STAIR_MAX_STEPS = 200;
function stairPlan(p) {
  const steps = p.steps > 0 ? p.steps : Math.min(STAIR_MAX_STEPS, Math.max(1, Math.ceil(p.height / p.rise - 1e-9)));
  const treads = steps - 1, rise = p.height / steps, run = treads * p.tread;
  return { steps, treads, rise, run, length: run + p.deck };
}
/** The steps an entry stair of these sizes has: {steps, treads (under the landing), rise (each), run (of the flight), length}. */
export const entryStairPlan = (sizes) => stairPlan(clampSizes('entryStair', sizes));

const joined = (parts) => {
  const pts = [], faces = [];
  for (const s of parts) { const at = pts.length; for (const q of s.pts) pts.push(q); for (const f of s.faces) faces.push(f.map((i) => i + at)); }
  return { pts, faces };
};
const moved = (s, dx, dy, dz) => ({ pts: s.pts.map(([x, y, z]) => [x + dx, y + dy, z + dz]), faces: s.faces });
const block = (x0, x1, y0, y1, z0, z1) => moved(extrude([[x0, y0], [x1, y0], [x1, y1], [x0, y1]], z1 - z0), 0, 0, z0);
const slab = (loop, y0, y1) => moved(extrudeXZ(loop.filter((q, i, a) => i === 0 || Math.hypot(q[0] - a[i - 1][0], q[1] - a[i - 1][1]) > 1e-12), y1 - y0), 0, (y0 + y1) / 2, 0);

/**
 * The solid stair as one closed shell: a column under each tread and one under the landing, `w` half the width. The sides are
 * cut into convex pieces column by column: a single sawtooth face would have corners in a line, which leaves zero-width
 * triangles and so open edges in the print check.
 */
function stairSolid(xs, hs, w) {
  const pts = [], faces = [], seen = new Map();
  const v = (x, y, z) => { const k = x + ' ' + y + ' ' + z; if (!seen.has(k)) { seen.set(k, pts.length); pts.push([x, y, z]); } return seen.get(k); };
  const across = (x0, z0, x1, z1) => faces.push([v(x0, -w, z0), v(x1, -w, z1), v(x1, w, z1), v(x0, w, z0)]);   // a strip over the width
  const sides = (loop) => { faces.push(loop.map(([x, z]) => v(x, -w, z))); faces.push(loop.map(([x, z]) => v(x, w, z)).reverse()); };
  hs.forEach((h, i) => {
    const a = xs[i], b = xs[i + 1], low = i ? hs[i - 1] : 0;
    if (i) { sides([[a, 0], [b, 0], [b, h], [a, low]]); sides([[a, low], [b, h], [a, h]]); } else sides([[a, 0], [b, 0], [b, h], [a, h]]);
    across(b, 0, a, 0);       // underneath
    across(a, h, b, h);       // the tread (or the landing)
    across(a, low, a, h);     // the riser
  });
  across(xs[hs.length], hs[hs.length - 1], xs[hs.length], 0);   // the back, at the door
  return { pts, faces };
}

/** A round bar of radius r along the points [[x, z]] in the plane at y, mitred at the bends, both ends closed. */
function bar(path, y, r, n = 12) {
  const dirs = path.slice(1).map((q, i) => { const dx = q[0] - path[i][0], dz = q[1] - path[i][1], l = Math.hypot(dx, dz); return [dx / l, dz / l]; });
  const pts = [], faces = [];
  path.forEach(([x, z], k) => {
    const a = dirs[Math.max(0, k - 1)], b = dirs[Math.min(dirs.length - 1, k)];
    const na = [-a[1], a[0]], nb = [-b[1], b[0]], d = 1 + na[0] * nb[0] + na[1] * nb[1];
    const m = [(na[0] + nb[0]) / d, (na[1] + nb[1]) / d];   // the ring's "up", stretched so both sides keep the radius
    for (let j = 0; j < n; j++) { const t = (TAU * j) / n; pts.push([x + r * Math.cos(t) * m[0], y + r * Math.sin(t), z + r * Math.cos(t) * m[1]]); }
  });
  const last = (path.length - 1) * n;
  faces.push(Array.from({ length: n }, (_, j) => j));
  faces.push(Array.from({ length: n }, (_, j) => last + n - 1 - j));
  for (let k = 0; k + 1 < path.length; k++) for (let j = 0; j < n; j++) { const i = (j + 1) % n, a = k * n, b = a + n; faces.push([a + j, b + j, b + i, a + i]); }
  return { pts, faces };
}

function entryStair(p) {
  const { treads: T, rise: r, run, length: L } = stairPlan(p);
  const g = p.tread, H = p.height, w = p.width / 2, s = r / g, open = p.style === 1;
  const sw = Math.min(0.05, p.width * 0.1);   // stringer thickness
  const lip = Math.min(0.02, r * 0.15);       // the stringer's top edge above the treads' front corners
  const parts = [];
  if (!open) {
    parts.push(stairSolid([...Array.from({ length: T + 1 }, (_, i) => i * g), L], [...Array.from({ length: T }, (_, i) => (i + 1) * r), H], w));
  } else {
    const thick = Math.min(0.04, r * 0.5), deep = r + thick + lip + 0.03, under = H + lip - deep;
    const side = [[0, 0], [0, T ? r + lip : H + lip], [run, H + lip], [L, H + lip]];
    if (under > 1e-9) side.push([L, under], [run, under], [(deep - r - lip) / s, 0]);
    else side.push([L, 0]);
    parts.push(slab(side, w - sw, w), slab(side, -w, -w + sw));
    const e = sw * 0.1, in_ = w - sw / 2;   // treads run half way into the stringers
    for (let i = 1; i <= T; i++) parts.push(block((i - 1) * g + e, i * g + e, -in_, in_, i * r - thick, i * r));
    parts.push(block(run + e, L - e, -in_, in_, H - thick, H));
    if (under > 1e-9) {
      const leg = sw * 0.8, x1 = L - sw * 0.15;
      for (const y of [w - sw / 2, -w + sw / 2]) parts.push(block(x1 - leg, x1, y - leg / 2, y + leg / 2, 0, under + deep / 2));
    }
  }
  if (p.rails) {
    const dia = Math.min(p.raildia, p.width / 4), pr = dia * 0.4, hr = p.handrail;
    const a = Math.min(Math.max(dia, 0.06), p.deck / 4), first = T ? Math.min(a, g / 2) : a;
    const axis = (x) => (x < run ? s * x + r : H) + hr;
    const foot = (x) => {   // where a post starts: a little inside what it stands on
      const top = x < run ? (open ? s * x + r + lip : (Math.floor(x / g) + 1) * r) : open ? H + lip : H;
      return top - Math.min(0.03, r / 2);
    };
    const marks = T ? [first, run + a, L - a] : [first, L - a], at = [marks[0]];
    for (let k = 1; k < marks.length; k++) {
      const from = marks[k - 1], gap = marks[k] - from, n = Math.max(1, Math.ceil(gap / 1.2));
      for (let i = 1; i <= n; i++) at.push(from + (gap * i) / n);
    }
    const path = [[first - pr * 1.6, axis(first - pr * 1.6)], ...(T ? [[run, H + hr]] : []), [L - a + pr * 1.6, H + hr]];
    const yc = w - Math.max(sw, dia) / 2;
    const sides = [p.rails === 1 || p.rails === 3 ? yc : null, p.rails === 2 || p.rails === 3 ? -yc : null].filter((y) => y !== null);
    for (const y of sides) {
      parts.push(bar(path, y, dia / 2));
      for (const x of at) { const z = foot(x); parts.push(moved(extrude(circle(pr, 12).map(([u, v]) => [u + x, v + y]), axis(x) - z), 0, 0, z)); }
    }
  }
  return moved(joined(parts), -L / 2, 0, 0);
}

/* A handle sits where `at` says (in the shape's own axes); `half`: the edge moves half as far as the size changes. */
const deckCentre = (p) => { const q = stairPlan(p); return q.length / 2 - p.deck / 2; };
const M = (k, def, min, max) => ({ k, def, min, max, len: true });   // a length that may stay under 1
const C = (k, def, choices) => ({ k, def, min: 0, max: choices.length - 1, int: true, choices });
add('entryStair', 'building', [
  { ...L('height', 0.6, 0.02, 20), dir: 'z', at: (p) => [deckCentre(p), 0, p.height] },
  { ...L('width', 1.2, 0.3, 20), dir: 'y', half: true, at: (p) => [deckCentre(p), p.width / 2, p.height] },
  { ...L('deck', 1.2, 0.2, 20), dir: 'x', half: true, at: (p) => [stairPlan(p).length / 2, 0, p.height] },
  M('rise', 0.175, 0.05, 0.5), { ...N('steps', 0, 0, STAIR_MAX_STEPS), auto: true }, M('tread', 0.28, 0.1, 1),
  C('style', 0, STAIR_STYLES), C('rails', 3, STAIR_RAILS), M('handrail', 0.9, 0.3, 1.5), M('raildia', 0.05, 0.02, 0.2),
], entryStair);

add('arch', 'building', [L('width', 2), L('height', 2.5), L('depth', 0.4), R('opening', 0.5, 0.1, 0.9)], (p) => {
  const ri = Math.min((p.width * p.opening) / 2, p.height * 0.8), c = p.height * 0.8 - ri;   // the opening's crown stays under the top
  const loop = [[-p.width / 2, 0], [-ri, 0], [-ri, c], ...arc(0, c, ri, ri, Math.PI, 0, 20).slice(1, -1), [ri, c], [ri, 0], [p.width / 2, 0], [p.width / 2, p.height], [-p.width / 2, p.height]];
  return extrudeXZ(loop, p.depth);
});
add('roof', 'building', [L('width', 2), L('length', 3), L('height', 1)], (p) => extrudeXZ([[-p.width / 2, 0], [p.width / 2, 0], [0, p.height]], p.length));
add('wallOpening', 'building', [L('width', 3), L('height', 2.5), L('depth', 0.2), R('opening', 0.35, 0.1, 0.8)], (p) => {
  const ow = p.width * p.opening, oh = p.height * 0.5, ox0 = -ow / 2, oz0 = p.height * 0.3;
  return frameXZ([[-p.width / 2, 0], [p.width / 2, 0], [p.width / 2, p.height], [-p.width / 2, p.height]], [[ox0, oz0], [ox0 + ow, oz0], [ox0 + ow, oz0 + oh], [ox0, oz0 + oh]], p.depth);
});
add('column', 'building', [L('radius', 0.25), L('height', 3)], (p) => {
  const r = p.radius, h = p.height, b = Math.min(h * 0.08, r), c = Math.min(h * 0.08, r);
  return revolve([[0, 0], [r * 1.5, 0], [r * 1.5, b], [r, b * 1.6], [r, h - c * 1.6], [r * 1.5, h - c], [r * 1.5, h], [0, h]], SEG);
});
add('ziggurat', 'building', [N('levels', 4, 2, 20), L('width', 2), L('height', 1.5)], (p) => steppedPyramid(p.levels, p.width, p.height));
add('iBeam', 'building', [L('width', 0.3), L('height', 0.5), L('length', 3), R('web', 0.2, 0.05, 0.6)], (p) => {
  const f = p.height * 0.12, w = (p.width * p.web) / 2;
  return extrudeXZ([[-p.width / 2, 0], [p.width / 2, 0], [p.width / 2, f], [w, f], [w, p.height - f], [p.width / 2, p.height - f], [p.width / 2, p.height], [-p.width / 2, p.height], [-p.width / 2, p.height - f], [-w, p.height - f], [-w, f], [-p.width / 2, f]], p.length);
});

// 0.15 MW.608: 22 more ready shapes (egg … squareFrustum); the plain outlines in the new group "signs"
const centred = (loop) => { let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity; for (const [x, y] of loop) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); } return loop.map(([x, y]) => [x - (x0 + x1) / 2, y - (y0 + y1) / 2]); };
const flatIn = (group, id, params, loop) => add(id, group, [...params, L('thickness', 0.2)], (p) => extrude(loop(p), p.thickness));
// 0.16 MW.1719: the egg as a shell, two halves (shapes-shelf-egg.js); the plain egg is the old mesh, point for point
const eggMesh = (p) => revolve(Array.from({ length: 25 }, (_, i) => { const t = -Math.PI / 2 + (Math.PI * i) / 24; return [i === 0 || i === 24 ? 0 : p.radius * Math.cos(t) * (1 - 0.22 * Math.sin(t)), (p.height * (1 + Math.sin(t))) / 2]; }), SEG);
const eggFine = (k, def, min, max) => ({ ...M(k, def, min, max), fine: true });
const eggYes = (k) => C(k, 0, ['no', 'yes']);
const eggShell = (p) => !!(p.make || p.hollow);
add('egg', 'basic', [L('radius', 0.35), L('height', 1),
  { ...C('make', 0, ['whole', 'halves']), word: 'eggmake' },
  { ...eggYes('hollow'), word: 'egghollow', show: (p) => !p.make },
  { ...eggFine('wall', 0.0016, 0.0004, 1), show: eggShell },
  { k: 'split', def: 0, min: 0, max: 0.95, auto: true, word: 'splitheight', show: (p) => !!p.make },
  { ...C('joint', 0, ['slipfit', 'clickbead', 'thread']), word: 'eggjoint', show: (p) => !!p.make },
  { ...eggFine('clearance', 0.0002, 0, 0.002), zero: true, word: 'eggclear', show: (p) => !!p.make },
  { ...C('edge', 0, ['straightedge', 'cracked']), word: 'eggedge', show: (p) => !!p.make },
  { ...N('teeth', 12, 5, 40), show: (p) => !!(p.make && p.edge) },
  { ...eggFine('toothd', 0.004, 0.0005, 1), word: 'toothdepth', show: (p) => !!(p.make && p.edge) },
  { ...eggYes('base'), word: 'flatbase' },
  { ...R('basew', 0.4, 0.1, 0.9), word: 'basewidth', show: (p) => !!p.base },
  { ...eggYes('hole'), word: 'stringhole' },
  { ...eggFine('holed', 0.003, 0.0005, 1), word: 'holediameter', show: (p) => !!p.hole },
], (p) => (eggPlain(p) || eggPlan(p).problem ? eggMesh(p) : eggSolid(p)), { problem: (p) => eggPlan(p).problem });
/** The measures of the egg of these sizes, and what is refused (if anything). */
export const eggPlanOf = (sizes) => eggPlan(clampSizes('egg', sizes));
add('paraboloid', 'basic', [L('radius', 0.5), L('height', 1)], (p) => revolve([[0, 0], ...Array.from({ length: 16 }, (_, i) => [p.radius * Math.sqrt((i + 1) / 16), (p.height * (i + 1)) / 16]), [0, p.height]], SEG));
add('halfTube', 'basic', [L('radius', 0.5), R('wall', 0.2, 0.02, 0.9), L('height', 1)], (p) => extrude(centred([...arc(0, 0, p.radius, p.radius, 0, Math.PI, 24), ...arc(0, 0, p.radius * (1 - p.wall), p.radius * (1 - p.wall), Math.PI, 0, 24)]), p.height));
add('roundWedge', 'basic', [L('width', 1), L('depth', 1), L('height', 1)], (p) => extrudeXZ([[-p.width / 2, 0], [p.width / 2, 0], ...arc(-p.width / 2, 0, p.width, p.height, 0, Math.PI / 2, 16).slice(1)], p.depth));
add('pencil', 'basic', [L('radius', 0.15), L('height', 1.5), R('tip', 0.2, 0.05, 0.6)], (p) => revolve([[0, 0], [p.radius, 0], [p.radius, p.height * (1 - p.tip)], [0, p.height]], 6));
add('hourglass', 'basic', [L('radius', 0.5), L('height', 1)], (p) => revolve([[0, 0], ...Array.from({ length: 17 }, (_, i) => { const u = i / 16; return [p.radius * (0.3 + 0.7 * (2 * Math.abs(u - 0.5)) ** 2), p.height * u]; }), [0, p.height]], SEG));
add('vase', 'basic', [L('radius', 0.4), L('height', 1.2)], (p) => revolve([[0, 0], ...Array.from({ length: 21 }, (_, i) => { const u = i / 20; return [p.radius * (0.6 + 0.4 * Math.sin(Math.PI * u * 1.6 + 0.4)), p.height * u]; }), [0, p.height]], SEG));
add('squareFrustum', 'basic', [L('width', 1), R('top', 0.5, 0.05, 0.95), L('height', 1)], (p) => revolve([[0, 0], [p.width / Math.SQRT2, 0], [(p.width * p.top) / Math.SQRT2, p.height], [0, p.height]], 4, { phase: Math.PI / 4 }));
add('domeShell', 'basic', [L('radius', 0.5), R('wall', 0.1, 0.02, 0.5)], (p) => { const ro = p.radius, ri = ro * (1 - p.wall); return revolve([...arc(0, 0, ri, ri, Math.PI / 2, 0, 12).map(([x, z], i) => [i === 0 ? 0 : x, z]), ...arc(0, 0, ro, ro, 0, Math.PI / 2, 12).map(([x, z], i, a) => [i === a.length - 1 ? 0 : x, z])], SEG); });
add('squareRing', 'flat', [L('size', 1), R('wall', 0.25, 0.03, 0.9), L('thickness', 0.2)], (p) => { const s = p.size / 2, i = s * (1 - p.wall); return frame([[-s, -s], [s, -s], [s, s], [-s, s]], [[-i, -i], [i, -i], [i, i], [-i, i]], p.thickness); });
add('gearBlank', 'flat', [N('teeth', 12, 6, 60), L('size', 1), R('tooth', 0.18, 0.05, 0.4), R('bore', 0.25, 0.05, 0.6), L('thickness', 0.2)], (p) => {
  const outer = [], ro = p.size / 2, rr = ro * (1 - p.tooth), pitch = TAU / p.teeth;
  for (let i = 0; i < p.teeth; i++) for (const [f, r] of [[0, rr], [0.15, ro], [0.45, ro], [0.6, rr]]) outer.push([r * Math.cos(i * pitch + f * pitch), r * Math.sin(i * pitch + f * pitch)]);
  return frame(outer, circle(rr * p.bore * 2 > 0 ? rr * p.bore : 0.01, outer.length), p.thickness);
});
add('hexNut', 'flat', [L('size', 1), R('bore', 0.5, 0.1, 0.8), L('thickness', 0.5)], (p) => {
  const R0 = p.size / 2, hex = circle(R0, 6, 0), outer = [];
  for (let i = 0; i < 6; i++) for (let k = 0; k < 4; k++) { const a = hex[i], b = hex[(i + 1) % 6], u = k / 4; outer.push([a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u]); }
  return frame(outer, circle((R0 * Math.sqrt(3) / 2) * p.bore, outer.length), p.thickness);
});
flatIn('signs', 'plus', [L('width', 1), L('height', 1), R('arm', 0.33, 0.1, 0.8)], (p) => { const a = (p.width * p.arm) / 2, b = (p.height * p.arm) / 2, X = p.width / 2, Y = p.height / 2; return [[-a, -Y], [a, -Y], [a, -b], [X, -b], [X, b], [a, b], [a, Y], [-a, Y], [-a, b], [-X, b], [-X, -b], [-a, -b]]; });
flatIn('signs', 'doubleArrow', [L('width', 1.6), L('height', 0.8), R('shaft', 0.4, 0.1, 0.8)], (p) => { const w = p.width / 2, h = p.height / 2, s = h * p.shaft, n = p.width * 0.25; return [[-w, 0], [-w + n, -h], [-w + n, -s], [w - n, -s], [w - n, -h], [w, 0], [w - n, h], [w - n, s], [-w + n, s], [-w + n, h]]; });
flatIn('signs', 'slot', [L('width', 1.4), L('height', 0.5)], (p) => rrect(p.width, p.height, p.height / 2, 10).map(([x, y]) => [x, y - p.height / 2]));
flatIn('signs', 'triangle', [L('width', 1), L('height', 0.9)], (p) => [[-p.width / 2, -p.height / 2], [p.width / 2, -p.height / 2], [0, p.height / 2]]);
flatIn('signs', 'rightTriangle', [L('width', 1), L('height', 0.9)], (p) => [[-p.width / 2, -p.height / 2], [p.width / 2, -p.height / 2], [-p.width / 2, p.height / 2]]);
flatIn('signs', 'parallelogram', [L('width', 1.4), L('height', 0.7), R('skew', 0.2, 0.02, 0.4)], (p) => { const k = p.width * p.skew; return [[-p.width / 2, -p.height / 2], [p.width / 2 - k, -p.height / 2], [p.width / 2, p.height / 2], [-p.width / 2 + k, p.height / 2]]; });
flatIn('flat', 'arcBand', [L('size', 1.4), R('wall', 0.25, 0.05, 0.9), N('angle', 180, 30, 330)], (p) => { const a = (p.angle * Math.PI) / 360, ro = p.size / 2, ri = ro * (1 - p.wall); return centred([...arc(0, 0, ro, ro, -a, a, 32), ...arc(0, 0, ri, ri, a, -a, 32)]); });
add('ramp', 'building', [L('width', 1), L('run', 2), L('height', 0.8), R('landing', 0.25, 0.05, 0.6)], (p) => extrudeXZ([[-p.run / 2, 0], [p.run / 2, 0], [p.run / 2, p.height], [p.run / 2 - p.run * p.landing, p.height]], p.width));
add('gable', 'building', [L('width', 1.5), L('length', 2), L('height', 1.6), R('wall', 0.6, 0.1, 0.9)], (p) => extrudeXZ([[-p.width / 2, 0], [p.width / 2, 0], [p.width / 2, p.height * p.wall], [0, p.height], [-p.width / 2, p.height * p.wall]], p.length));
add('quarterPipe', 'building', [L('width', 1.5), L('depth', 1), L('height', 1)], (p) => extrudeXZ([[-p.width / 2, 0], [p.width / 2, 0], [p.width / 2, p.height], ...arc(-p.width / 2, p.height, p.width, p.height, 0, -Math.PI / 2, 16).slice(1, -1)], p.depth));

/* ---------- 0.15 MW.865: a grated deck with railings, toe plates and a ladder opening (shapes-shelf-deck.js) ---------- */

export const DECK_DIRS = ['along', 'across'];
export const DECK_STYLES = ['grating', 'relief'];
export const DECK_LADDER = ['noladder', 'front', 'back', 'leftside', 'rightside'];
const Y = (k, on) => C(k, on, ['no', 'yes']);
const F = (k, def, min, max) => ({ ...M(k, def, min, max), fine: true });   // shown in mm when the model's unit would round it
add('gratedDeck', 'building', [
  { ...L('length', 2, 0.05, 100), dir: 'x', half: true, at: (p) => [p.length / 2, 0, p.thickness] },
  { ...L('width', 1, 0.05, 100), dir: 'y', half: true, at: (p) => [0, p.width / 2, p.thickness] },
  F('thickness', 0.03, 0.001, 1), F('frame', 0.05, 0.001, 1), F('bar', 0.008, 0.0001, 1), F('gap', 0.03, 0.0001, 1),
  C('bars', 0, DECK_DIRS), C('deckstyle', 0, DECK_STYLES),
  Y('railfront', 1), Y('railback', 0), Y('railleft', 1), Y('railright', 1),
  M('railh', 1, 0.02, 3), M('spacing', 1, 0.05, 10), F('railsize', 0.04, 0.0001, 0.5),
  Y('toefront', 1), Y('toeback', 0), Y('toeleft', 1), Y('toeright', 1), M('toeh', 0.1, 0.001, 0.5),
  C('ladder', 1, DECK_LADDER), M('ladderw', 0.6, 0.02, 20), F('minprint', 0.0008, 0.00001, 0.1),
], deckSolid);
/** The bars a grated deck of these sizes has: {bars, gap, capped, frame, span}. */
export const gratedDeckPlan = (sizes) => deckPlan(clampSizes('gratedDeck', sizes));
/** The parts of it thinner than its smallest printable size: [{part, size}]. */
export const gratedDeckThin = (sizes) => deckThin(clampSizes('gratedDeck', sizes));

/* ---------- 0.16 MW.906: a brick arch and the piece for its opening (shapes-shelf-brick.js) ---------- */

add('brickArch', 'building', [
  { ...L('span', 1, 0.05, 20), dir: 'x', half: true }, { ...R('rise', 1, 0.2, 1), word: 'archrise' }, N('rings', 2, 1, 3),
  M('brickl', 0.215, 0.02, 1), M('brickt', 0.065, 0.005, 0.5), { ...L('depth', 0.1025, 0.005, 5), exact: true },
  F('joint', 0.01, 0.001, 0.1), F('rake', 0.004, 0.0005, 0.05), { ...M('legs', 0, 0, 20), zero: true },
  C('piece', 0, BRICK_PIECES),
], brickArchSolid);
/** The bricks a brick arch of these sizes has, ring by ring. */
export const brickArchPlan = (sizes) => archPlan(clampSizes('brickArch', sizes));

/* ---------- 0.16 MW.907: a brick capping for the top of a wall (shapes-shelf-brick.js) ---------- */

const capTop = (p) => capPlan(p).height;
add('brickCap', 'building', [
  { ...L('length', 2, 0.05, 100), dir: 'x', half: true, at: (p) => [capPlan(p).length / 2, 0, capTop(p)] },
  { ...L('wall', 0.215, 0.02, 2), exact: true, dir: 'y', half: true, word: 'wallthick', at: (p) => [0, p.wall / 2, capTop(p)] },
  M('brickl', 0.215, 0.05, 1), { ...M('brickw', 0.1025, 0.02, 0.5), exact: true }, M('brickh', 0.065, 0.02, 0.5),
  F('joint', 0.01, 0.001, 0.1), F('rake', 0.004, 0.0005, 0.05),
  { ...N('courses', 2, 0, 6), zero: true }, { ...C('edge', 1, ['no', 'yes']), word: 'capedge' }, { ...R('bond', 0.5, 0, 0.5), zero: true },
], brickCapSolid);
/** The bricks a capping of these sizes has, course by course. */
export const brickCapPlan = (sizes) => capPlan(clampSizes('brickCap', sizes));

/* ---------- 0.16 MW.998: a plain head form without a face, for helmets, masks and display heads (shapes-shelf-head.js) ---------- */

// sizes are a real head's; shown in mm when the model's unit would round them. The handles sit on the form, above the neck.
const H = (k, def, min, max) => ({ ...M(k, def, min, max), exact: true });
add('headForm', 'basic', [
  { ...H('width', 0.155, 0.05, 2), at: (p) => [p.width / 2, 0, headLevels(p).browZ] },
  { ...H('depth', 0.195, 0.05, 2), at: (p) => [0, p.depth / 2, headLevels(p).browZ] },
  { ...H('height', 0.23, 0.05, 2), at: (p) => [0, 0, headLevels(p).total] },
  R('brow', 0.38, 0.2, 0.6), R('jaw', 0.6, 0.3, 1), { ...H('neck', 0.06, 0, 0.5), zero: true }, R('neckw', 0.7, 0.3, 0.95), { ...R('flat', 0, 0, 0.3), zero: true },
], headSolid);
/** The heights of a head form of these sizes and the way round it at the brow: {neck, flat, browZ, total, round}. */
export const headFormPlan = (sizes) => headLevels(clampSizes('headForm', sizes));

/* ---------- 0.16 MW.1265: a studded building brick in whole studs and plates (shapes-shelf-stud.js) ---------- */

// `whole`: sizes that are counts. Their handles step by whole ones (Alt does not free them), and a scale or a typed size
// is turned into the nearest count. `step` is the length of one, `fixed` says the kind decides it.
const studFactor = (p) => [1, 2, 4][p.bscale] || 1;
const studStep = (p) => p.pitch * studFactor(p);
add('studBrick', 'building', [
  { ...C('kind', 0, STUD_KINDS), word: 'brickkind' },
  { ...N('nx', 2, 1, 16), word: 'across', dir: 'y', half: true, at: (p) => { const q = studPlan(p); return [0, q.W / 2, q.H / 2]; } },
  { ...N('ny', 4, 1, 48), word: 'along', dir: 'x', half: true, at: (p) => { const q = studPlan(p); return [q.L / 2, 0, q.H / 2]; } },
  { ...N('plates', 3, 1, 36), dir: 'z', at: (p) => [0, 0, studPlan(p).H] },
  { ...F('fit', 0.0001, 0, 0.0005), zero: true, mm: true }, { ...C('bscale', 0, STUD_SCALES), word: 'brickscale' },
  F('pitch', 0.008, 0.002, 0.05), F('plateh', 0.0032, 0.001, 0.02), F('studd', 0.0048, 0.001, 0.04),
  F('studh', 0.0017, 0.0005, 0.02), F('swall', 0.0015, 0.0003, 0.01),
], studBrick, {
  fix: studFix,
  whole: {
    nx: { step: studStep, word: 'studs', fixed: (p) => p.kind === 4 },
    ny: { step: studStep, word: 'studs', fixed: (p) => p.kind === 4 },
    plates: { step: (p) => p.plateh * studFactor(p), word: 'plates', fixed: (p) => p.kind === 1 },
  },
});
/** The studs, tubes and outer size of a studded brick of these sizes. */
export const studBrickPlan = (sizes) => studPlan(clampSizes('studBrick', sizes));

/* ---------- 0.16 MW.1718: stud holes, a brick underside and studs alone, as pieces for one's own shapes ---------- */

// every size is the brick's own: its parameter, with its default and limits; what a piece does not show is the brick's default
const ofBrick = (k) => defs.find((d) => d.id === 'studBrick').params.find((q) => q.k === k);
const pieceSizes = (p) => ({ ...defaultSizes('studBrick'), hollow: 0, ...p });
const piece = (p) => piecePlan(pieceSizes(p));
const addPiece = (id, keys, make, cutter) => add(id, 'building', keys.map((k) => {
  if (typeof k !== 'string') return k;
  if (k === 'nx') return { ...ofBrick(k), at: (p) => { const q = piece(p); return [0, q.W / 2, 0]; } };
  if (k === 'ny') return { ...ofBrick(k), at: (p) => { const q = piece(p); return [q.L / 2, 0, 0]; } };
  return ofBrick(k);
}), (p) => make(pieceSizes(p)), { cutter, whole: { nx: ofBrickWhole('nx'), ny: ofBrickWhole('ny') } });
const ofBrickWhole = (k) => ({ step: defs.find((d) => d.id === 'studBrick').whole[k].step, word: 'studs' });
addPiece('studHoles', ['nx', 'ny', 'fit', 'bscale', 'pitch', 'studd', 'studh'], studHoles, true);
addPiece('studUnder', ['nx', 'ny', { ...F('hollow', 0, 0, 0.1), auto: true }, 'fit', 'bscale', 'pitch', 'studd', 'plateh', 'swall'], studUnder, true);
// the fit does not change a stud: it travels with the sizes (one kept fit) but has no box
addPiece('studsOnly', ['nx', 'ny', { k: 'fit', def: 0.0001, min: 0, max: 0.0005, len: true, fine: true, mm: true, zero: true, show: () => false }, 'bscale', 'pitch', 'studd', 'studh'], studsOnly, false);
/** Is this shelf shape a piece to cut with? */
export const isCutter = (id) => !!byId.get(id)?.cutter;
/** The studs, tubes, hole size and depth of a stud piece of these sizes. */
export const studPiecePlan = (id, sizes) => piece(clampSizes(id, sizes));


/* ---------- 0.16 MW.1717: a model house roof in six forms (shapes-shelf-roof.js) ---------- */

// an angle in degrees: typed and shown with a degree sign; `step` is what a handle drag snaps to
const A = (k, def, min, max) => ({ k, def, min, max, angle: true, step: 1 });
const roofZ = (p) => p.eaves + roofPlan(p).rise;
const broken = (p) => p.form === 3 || p.form === 4;
add('houseRoof', 'building', [
  C('form', 0, ROOF_FORMS),
  { ...L('walllength', 1.2, 0.001, 1000), dir: 'x', half: true, at: (p) => [p.walllength / 2 + p.overhang, 0, p.eaves] },
  { ...L('wallwidth', 0.8, 0.001, 1000), dir: 'y', half: true, at: (p) => [0, p.wallwidth / 2 + p.overhang, p.eaves] },
  { ...M('overhang', 0.08, 0, 100), zero: true, dir: 'x', at: (p) => [p.walllength / 2 + p.overhang, p.wallwidth / 2 + p.overhang, p.eaves] },
  { ...A('roofpitch', 35, 5, 75), dir: 'z', at: (p) => [0, roofPlan(p).ridgeY, roofZ(p)], fromDrag: houseRoofPitch },
  F('eaves', 0.03, 0.0001, 10),
  { ...A('upperpitch', 20, 5, 75), show: broken },
  { ...R('breakat', 0.4, 0.1, 0.9), show: broken },
  { ...R('hipped', 0.4, 0.1, 0.9), show: (p) => p.form === 2 },
  Y('seat', 0),
  { ...F('seatdepth', 0.002, 0.0001, 10), show: (p) => !!p.seat },
  { ...F('seatclear', 0.0002, 0, 1), zero: true, show: (p) => !!p.seat },
], houseRoofSolid, { problem: (p) => roofPlan(p).problem });
/** The size over the eaves, the ridge height and what is refused (if anything) of a house roof of these sizes. */
export const houseRoofPlan = (sizes) => roofPlan(clampSizes('houseRoof', sizes));

/** Stacked square slabs, each smaller than the one under it, as one closed solid (side faces, a ledge at each step). */
function steppedPyramid(levels, width, height) {
  const pts = [], faces = [], dz = height / levels, inset = width / 2 / levels;
  const ring = (z, half) => { const b = pts.length; [[-half, -half], [half, -half], [half, half], [-half, half]].forEach(([x, y]) => pts.push([x, y, z])); return b; };
  // for each level: bottom ring (outer of this level) and top ring; the ledge joins the top ring to the next level's bottom ring
  const rows = [];
  for (let i = 0; i < levels; i++) { const half = width / 2 - i * inset; rows.push([ring(i * dz, half), ring((i + 1) * dz, half)]); }
  faces.push([rows[0][0] + 3, rows[0][0] + 2, rows[0][0] + 1, rows[0][0]]);   // bottom
  for (let i = 0; i < levels; i++) {
    const [b, t] = rows[i];
    for (let k = 0; k < 4; k++) faces.push([b + k, b + (k + 1) % 4, t + (k + 1) % 4, t + k]);
    if (i + 1 < levels) { const nb = rows[i + 1][0]; for (let k = 0; k < 4; k++) faces.push([t + k, t + (k + 1) % 4, nb + (k + 1) % 4, nb + k]); }
  }
  const top = rows[levels - 1][1];
  faces.push([top, top + 1, top + 2, top + 3]);
  return { pts, faces };
}

/* ---------- the public side ---------- */

export const SHAPES = defs;
export const GROUPS = ['basic', 'flat', 'signs', 'building'];
const byId = new Map(defs.map((d) => [d.id, d]));

export const shapeSizes = (id) => (byId.has(id) ? byId.get(id).params.map((q) => ({ ...q })) : null);
export const defaultSizes = (id) => { const d = byId.get(id); return d ? Object.fromEntries(d.params.map((q) => [q.k, q.def])) : null; };
export function clampSizes(id, sizes = {}) {
  const d = byId.get(id);
  if (!d) return null;
  const out = {};
  for (const q of d.params) {
    let v = Number(sizes?.[q.k]);
    if (!Number.isFinite(v)) v = q.def;
    if (q.int) v = Math.round(v);
    out[q.k] = Math.max(q.min, Math.min(q.max, v));
  }
  return d.fix ? d.fix(out) : out;
}
/** The sizes of recipe `id` that are whole counts, {k: {step, word, fixed}}, or null. */
export const wholeSizes = (id) => byId.get(id)?.whole || null;
/**
 * The sizes after the shape is made `f` times as long along its own axes, f = {x, y, z} (a missing axis is 1): each whole
 * count becomes the nearest whole number, at least one. Other sizes are kept.
 */
export function wholeScaled(id, sizes, f) {
  const d = byId.get(id);
  if (!d?.whole) return null;
  const out = clampSizes(id, sizes);
  for (const q of d.params) {
    const w = d.whole[q.k], k = w && f[q.dir];
    if (w && Number.isFinite(k) && !w.fixed?.(out)) out[q.k] = Math.round(out[q.k] * k);
  }
  return clampSizes(id, out);
}
/** Why recipe `id` refuses these sizes (a code its words are keyed by), or null. */
export const shapeProblem = (id, sizes) => byId.get(id)?.problem?.(clampSizes(id, sizes)) || null;
export function makeShape(id, sizes) {
  const d = byId.get(id);
  return d ? d.make(clampSizes(id, sizes)) : null;
}

export function solidCheck(s) {
  const errors = [], E = new Map();
  for (const f of s.faces) {
    if (f.length < 3 || new Set(f).size !== f.length) { errors.push('collapsedFace'); continue; }
    for (let i = 0; i < f.length; i++) { const a = f[i], b = f[(i + 1) % f.length], k = a + '>' + b; E.set(k, (E.get(k) || 0) + 1); }
  }
  let closed = true;
  for (const [k, n] of E) { const [a, b] = k.split('>'); if (n !== 1 || E.get(b + '>' + a) !== 1) { closed = false; break; } }
  if (!closed) errors.push('notClosed');
  let vol = 0;
  for (const f of s.faces) for (let i = 1; i + 1 < f.length; i++) {
    const A = s.pts[f[0]], B = s.pts[f[i]], C = s.pts[f[i + 1]];
    vol += (A[0] * (B[1] * C[2] - B[2] * C[1]) - A[1] * (B[0] * C[2] - B[2] * C[0]) + A[2] * (B[0] * C[1] - B[1] * C[0])) / 6;
  }
  if (!(vol > 0)) errors.push('notOutward');
  const bbox = { min: [Infinity, Infinity, Infinity], max: [-Infinity, -Infinity, -Infinity] };
  for (const p of s.pts) for (let a = 0; a < 3; a++) { if (!Number.isFinite(p[a])) errors.push('notFinite'); bbox.min[a] = Math.min(bbox.min[a], p[a]); bbox.max[a] = Math.max(bbox.max[a], p[a]); }
  return { closed, volume: vol, bbox, errors: [...new Set(errors)] };
}
