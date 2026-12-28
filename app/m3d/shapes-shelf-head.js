/* SPDX-License-Identifier: Apache-2.0 */
/**
 * shapes-shelf-head.js: the Head form of the Shapes shelf (0.16 MW.998). DOM-free; units are meters, Z up, the face side -y.
 *
 * A smooth, faceless head on a short neck: a stack of level rings (superellipses, all with the same exponent and the same
 * number of points) joined by triangles. The widest ring is at the brow; above it the skull closes as a quarter ellipse
 * (or is cut flat); below it the width and depth ease down to the chin, then into the neck. The rings under the brow sit a
 * little forward, so the back of the skull overhangs the neck. The box in x is exactly `width`, in y exactly `depth`.
 *
 *   headPlan(sizes)    {neck, flat, browZ, total, round}: the neck and flat top really used, the height of the brow ring and
 *                      of the whole form, and the way round the head at the brow ring (the length of that ring's sides)
 *   headSolid(sizes)   {pts, faces}: outward counter-clockwise faces, closed
 */

const POINTS = 48;       // points in every ring (a multiple of 4: the sides, front and back are corners)
const EXPONENT = 2.3;    // 2 is an ellipse; a little more squares the skull
const CRANIUM = 24;      // ring steps from the brow to the crown
const JAW = 14;          // ring steps from the brow down to the chin
const BLEND = 8;         // ring steps from the chin into the neck
const CHIN_DEPTH = 0.8;  // the depth at the chin, as a share of the full depth
const FORWARD = 0.08;    // how far forward the chin's ring sits, as a share of the depth
const LEAST = 0.001;     // a neck shorter than this (1 mm), or a flat top under this share, is none

const power = (v) => Math.sign(v) * Math.abs(v) ** (2 / EXPONENT);
const UNIT = Array.from({ length: POINTS }, (_, i) => { const a = (2 * Math.PI * i) / POINTS; return [power(Math.cos(a)), power(Math.sin(a))]; });
const ease = (u) => (1 - Math.cos(Math.PI * u)) / 2;

/** The neck, the flat top and the two heights these sizes come to. The flat cut stays above the widest ring. */
function levels(p) {
  const neck = p.neck < LEAST ? 0 : p.neck;
  let flat = Math.min(p.flat, p.brow - 0.02);
  if (flat < LEAST) flat = 0;
  const browZ = neck + p.height * (1 - p.brow);
  return { neck, flat, browZ, total: neck + p.height * (1 - flat) };
}

/** The rings from the bottom up: {z, a (half width), b (half depth), s (how far forward)}; a crown point closes a round top. */
function rings(p) {
  const { neck, flat, browZ, total } = levels(p);
  const A = p.width / 2, B = p.depth / 2, chin = browZ - neck, above = neck + p.height - browZ;
  const forward = (s, b) => Math.min(s, B - b);   // never past the front of the box
  const list = [];
  // the chin ring and the jaw above it, up to just under the brow
  const jawRing = (i) => {
    const e = ease(i / JAW), b = B - B * (1 - CHIN_DEPTH) * e;
    return { z: browZ - chin * (i / JAW), a: A - A * (1 - p.jaw) * e, b, s: forward(FORWARD * p.depth * e, b) };
  };
  if (neck > 0) {
    const na = A * p.neckw, nb = B * p.neckw, blend = Math.min(neck, p.height * 0.15), at = jawRing(JAW);
    const into = (i) => {
      const u = i / BLEND, e = ease(u), b = at.b + (nb - at.b) * e;
      return { z: neck - blend * u, a: at.a + (na - at.a) * e, b, s: forward(FORWARD * p.depth, b) };
    };
    if (neck - blend > LEAST / 10) list.push({ ...into(BLEND), z: 0 });
    for (let i = BLEND; i >= 1; i--) list.push(into(i));
    list[0].z = 0;
    list.push({ ...at, z: neck });
  } else list.push({ ...jawRing(JAW), z: 0 });
  for (let i = JAW - 1; i >= 1; i--) list.push(jawRing(i));
  // the cranium: the brow ring, then the quarter ellipse up to the crown or to the flat cut
  const top = flat ? Math.asin((total - browZ) / above) : Math.PI / 2;
  const last = flat ? CRANIUM : CRANIUM - 1;
  for (let i = 0; i <= last; i++) {
    const f = top * (i / CRANIUM), k = Math.cos(f);
    list.push({ z: flat && i === CRANIUM ? total : browZ + above * Math.sin(f), a: A * k, b: B * k, s: 0, brow: i === 0 });
  }
  return { list, crown: flat ? null : total };
}

const ringPoints = (r) => UNIT.map(([c, s]) => [r.a * c, r.b * s - r.s, r.z]);

export function headPlan(p) {
  const L = levels(p), brow = ringPoints({ a: p.width / 2, b: p.depth / 2, s: 0, z: L.browZ });
  const round = brow.reduce((n, q, i) => { const w = brow[(i + 1) % POINTS]; return n + Math.hypot(w[0] - q[0], w[1] - q[1]); }, 0);
  return { ...L, round };
}

export function headSolid(p) {
  const { list, crown } = rings(p), pts = [], faces = [];
  for (const r of list) pts.push(...ringPoints(r));
  const at = (ring, i) => ring * POINTS + (i % POINTS), n = list.length;
  faces.push(Array.from({ length: POINTS }, (_, i) => POINTS - 1 - i));   // bottom, facing down
  for (let r = 0; r + 1 < n; r++) for (let i = 0; i < POINTS; i++) {
    const a = at(r, i), b = at(r, i + 1), c = at(r + 1, i + 1), d = at(r + 1, i);
    // the diagonal turns with the quarter, so left and right are cut alike
    if (Math.floor((4 * i) / POINTS) % 2 === 0) faces.push([a, b, c], [a, c, d]); else faces.push([a, b, d], [b, c, d]);
  }
  if (crown === null) faces.push(Array.from({ length: POINTS }, (_, i) => at(n - 1, i)));
  else {
    const apex = pts.length;
    pts.push([0, 0, crown]);
    for (let i = 0; i < POINTS; i++) faces.push([at(n - 1, i), at(n - 1, i + 1), apex]);
  }
  return { pts, faces };
}
