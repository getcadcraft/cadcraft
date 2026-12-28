/* SPDX-License-Identifier: Apache-2.0 */
/**
 * shapes-shelf-place.js: what puts a Shapes shelf recipe into the model (0.14 MW.445, lane 2). DOM-free.
 *
 *   shapeMesh(solid)                    a Mesh from a recipe's {pts, faces} (outward polygon faces, closed)
 *   placeMatrix(p, n, hintX)            column-major 4x4 that stands a shape on point p with its up (z) along n: the shape's
 *                                       x follows hintX as far as n allows
 *   iconFaces(solid)                    the faces to draw as a small picture, far to near, each {loop:[[x,y]], shade}: looked
 *                                       at from the front right and above, back faces left out, the box fitted to 0..1
 *   meshSig(mesh)                       a short text of what a mesh looks like (counts and box): a shape's recipe is kept with it,
 *                                       and the handles show only while the mesh still looks like that (0.15 MW.608)
 *   recipeOf(id, sizes, mesh)           {id, sizes, sig} for MeshDef.shape
 *   typedSizes(id, fields, parse)       {sizes, errors}: each typed text read by parse(text, param) (null = not a number),
 *                                       the result forced into its limits by clampSizes
 *   meshMiddle(mesh)                    the middle of a mesh's box in the shape's own axes
 *   keepMiddle(local, oldMesh, newMesh) the placement matrix that puts the new mesh's middle where the old one's was
 *                                       ("From the middle": resizing keeps the middle of the shape in place)
 *   middleRate(id, sizes, k)            how far the handle of size k moves away from the middle per unit of that size
 *   loadFromMiddle(storage) / saveFromMiddle(storage, on)   the "From the middle" switch, kept in this browser
 */
import { Mesh, FL_SHARP } from './mesh.js';
import { clampSizes, shapeSizes, makeShape, wholeSizes } from './shapes-shelf.js';
import { mmul, translation } from './vec.js';

export function shapeMesh(solid) {
  const m = new Mesh();
  const p = new Float64Array(solid.pts.length * 3);
  solid.pts.forEach((q, i) => { p[i * 3] = q[0]; p[i * 3 + 1] = q[1]; p[i * 3 + 2] = q[2]; });
  m._bulk(p, solid.pts.length, new Int32Array(solid.faces.map((f) => f.length)), new Int32Array(solid.faces.flat()));
  if (solid.sharp) markSharp(m);
  return m;
}
/** 0.16 MW.1265: edges between faces more than 30 degrees apart are sharp, so they are not shaded round. */
function markSharp(m) {
  const n = [], t = [0, 0, 0];
  for (let f = 0; f < m.nf; f++) { m.faceNormalRaw(f, t); const l = Math.hypot(t[0], t[1], t[2]) || 1; n.push([t[0] / l, t[1] / l, t[2] / l]); }
  for (let h = 0; h < m.nh; h++) {
    const o = m.hTw[h];
    if (o <= h) continue;
    const a = n[m.hF[h]], b = n[m.hF[o]];
    if (a[0] * b[0] + a[1] * b[1] + a[2] * b[2] < Math.cos(Math.PI / 6)) m.setEdgeFlag(h, FL_SHARP);
  }
}

export function meshSig(mesh) {
  const b = mesh.bounds();
  const r = (x) => Math.round(x * 1e6);
  return mesh.vertexCount + ':' + mesh.faceCount + ':' + (b ? [...b.min, ...b.max].map(r).join(',') : '');
}
export const recipeOf = (id, sizes, mesh) => ({ id, sizes: { ...sizes }, sig: meshSig(mesh) });

const unit = (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
export function placeMatrix(p, n, hintX = [1, 0, 0]) {
  const N = unit(n), d = hintX[0] * N[0] + hintX[1] * N[1] + hintX[2] * N[2];
  let U = [hintX[0] - d * N[0], hintX[1] - d * N[1], hintX[2] - d * N[2]];
  if (Math.hypot(U[0], U[1], U[2]) < 1e-9) { const alt = Math.abs(N[2]) < 0.9 ? [0, 0, 1] : [0, 1, 0], da = alt[0] * N[0] + alt[1] * N[1] + alt[2] * N[2]; U = [alt[0] - da * N[0], alt[1] - da * N[1], alt[2] - da * N[2]]; }
  U = unit(U);
  const V = [N[1] * U[2] - N[2] * U[1], N[2] * U[0] - N[0] * U[2], N[0] * U[1] - N[1] * U[0]];
  return [U[0], U[1], U[2], 0, V[0], V[1], V[2], 0, N[0], N[1], N[2], 0, p[0], p[1], p[2], 1];
}

const VIEW = unit([1, -1.2, 0.9]), LIGHT = unit([0.4, -0.6, 1]);
export function iconFaces(solid) {
  // screen axes: right = along the ground at right angles to the view, up = the model's z leaning with the view
  const R = unit([VIEW[1], -VIEW[0], 0]), Up = [VIEW[1] * R[2] - VIEW[2] * R[1], VIEW[2] * R[0] - VIEW[0] * R[2], VIEW[0] * R[1] - VIEW[1] * R[0]];
  const sc = (q) => [q[0] * R[0] + q[1] * R[1] + q[2] * R[2], q[0] * Up[0] + q[1] * Up[1] + q[2] * Up[2]];
  const out = [];
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  for (const q of solid.pts) { const s = sc(q); x0 = Math.min(x0, s[0]); x1 = Math.max(x1, s[0]); y0 = Math.min(y0, s[1]); y1 = Math.max(y1, s[1]); }
  const k = 1 / (Math.max(x1 - x0, y1 - y0) || 1), ox = (1 - (x1 - x0) * k) / 2, oy = (1 - (y1 - y0) * k) / 2;
  for (const f of solid.faces) {
    // Newell normal, so a concave face still has one
    let nx = 0, ny = 0, nz = 0, cx = 0, cy = 0, cz = 0;
    for (let i = 0; i < f.length; i++) {
      const a = solid.pts[f[i]], b = solid.pts[f[(i + 1) % f.length]];
      nx += (a[1] - b[1]) * (a[2] + b[2]); ny += (a[2] - b[2]) * (a[0] + b[0]); nz += (a[0] - b[0]) * (a[1] + b[1]);
      cx += a[0]; cy += a[1]; cz += a[2];
    }
    const N = unit([nx, ny, nz]);
    if (N[0] * VIEW[0] + N[1] * VIEW[1] + N[2] * VIEW[2] <= 0) continue;
    const depth = (cx * VIEW[0] + cy * VIEW[1] + cz * VIEW[2]) / f.length;
    const shade = 0.4 + 0.6 * Math.max(0, N[0] * LIGHT[0] + N[1] * LIGHT[1] + N[2] * LIGHT[2]);
    out.push({ depth, shade, loop: f.map((i) => { const s = sc(solid.pts[i]); return [ox + (s[0] - x0) * k, oy + (y1 - s[1]) * k]; }) });
  }
  return out.sort((a, b) => a.depth - b.depth).map(({ loop, shade }) => ({ loop, shade }));
}

export function typedSizes(id, fields, parse) {
  const list = shapeSizes(id) || [], raw = {}, errors = [];
  for (const p of list) {
    if (!(p.k in fields)) continue;
    const v = parse(String(fields[p.k]), p);
    if (v === null || !Number.isFinite(v)) errors.push(p.k); else raw[p.k] = v;
  }
  return { sizes: clampSizes(id, raw), errors };
}

/* ---------- size handles (0.15 MW.608): the maths only; the view draws and drags them ---------- */

const AX = { x: 0, y: 1, z: 2 };
/** The sizes of recipe `id` that have a direction: [{k, dir, half, param}] in recipe order (the others stay in the panel). */
export const handleSizes = (id) => { const w = wholeSizes(id) || {}; return (shapeSizes(id) || []).filter((q) => q.dir && (!q.int || w[q.k])).map((q) => ({ k: q.k, dir: q.dir, half: !!q.half, whole: w[q.k] || null, param: q })); };
/** Where the handle of size `k` sits in the shape's own axes (x across, y deep, z up): at the end of that size. */
export function handlePoint(id, sizes, k) {
  const h = handleSizes(id).find((q) => q.k === k);
  if (!h) return null;
  if (h.param.at) return h.param.at(clampSizes(id, sizes));
  const v = sizes[k], f = h.half ? v / 2 : v, up = Number.isFinite(sizes.height) && h.dir !== 'z' ? sizes.height / 2 : 0;
  if (h.dir === 'z') return [0, 0, f];
  if (h.dir === 'y') return [0, f, up];
  return [f, 0, up];   // x and radial
}
/** A world vector in the axes of a placement matrix (column-major 4x4; a scaled placement is allowed). */
export function localDrag(drag, M) {
  const c = (i) => [M[i * 4], M[i * 4 + 1], M[i * 4 + 2]], d = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  return [0, 1, 2].map((i) => { const a = c(i), l = d(a, a) || 1; return d(drag, a) / l; });
}
/* ---------- From the middle: resizing that keeps the middle of the shape where it is ---------- */

export const FROM_MIDDLE_KEY = 'cc-mc-size-from-middle';
export function loadFromMiddle(storage) { try { return storage?.getItem(FROM_MIDDLE_KEY) === '1'; } catch { return false; } }
export function saveFromMiddle(storage, on) { try { storage.setItem(FROM_MIDDLE_KEY, on ? '1' : '0'); return true; } catch { return false; } }

export function meshMiddle(mesh) {
  const b = mesh.bounds();
  return b ? [0, 1, 2].map((i) => (b.min[i] + b.max[i]) / 2) : [0, 0, 0];
}
export function keepMiddle(local, oldMesh, newMesh) {
  const a = meshMiddle(oldMesh), b = meshMiddle(newMesh);
  return mmul(local, translation([a[0] - b[0], a[1] - b[1], a[2] - b[2]]));
}
/**
 * A whole count dragged without "From the middle": the far end of the brick stays where it is, so its studs keep their
 * places. The shape is centred on its own origin, so the placement moves by half the change along that axis.
 */
export function keepFarEnd(local, id, from, to, k) {
  const h = handleSizes(id).find((q) => q.k === k);
  if (!h?.whole || h.dir === 'z') return local;
  const d = [0, 0, 0];
  d[AX[h.dir]] = ((to[k] - from[k]) * h.whole.step(clampSizes(id, from))) / 2;
  return mmul(local, translation(d));
}
export function middleRate(id, sizes, k) {
  const h = handleSizes(id).find((q) => q.k === k);
  if (!h) return null;
  const i = h.dir === 'r' ? 0 : AX[h.dir];
  // a whole count: the handle of a size centred on the middle moves half a step per count, the top one too
  if (h.whole) return h.whole.step(clampSizes(id, sizes)) / 2;
  const at = (v) => {
    const s = clampSizes(id, { ...sizes, [k]: v }), solid = makeShape(id, s);
    if (!solid) return null;
    let lo = Infinity, hi = -Infinity;
    for (const p of solid.pts) { lo = Math.min(lo, p[i]); hi = Math.max(hi, p[i]); }
    return { v: s[k], off: handlePoint(id, s, k)[i] - (lo + hi) / 2 };
  };
  const v = sizes[k], step = Math.max(Math.abs(v) * 0.01, 1e-6);
  const a = at(v), up = at(v + step), b = up && up.v !== v ? up : at(v - step);
  if (!a || !b || a.v === b.v) return null;
  const rate = (b.off - a.off) / (b.v - a.v);
  return rate > 0.05 ? rate : null;
}

/**
 * The size `k` of recipe `id` after the handle is dragged by `drag` (a vector in the shape's own axes) from sizes `from`:
 * moved by the part of the drag along the handle's direction (twice for a size measured across the middle; with `rate`,
 * from middleRate, by drag / rate so the handle stays under the pointer while the middle stays put), snapped to
 * `step` (0 = no snap), forced into the limits. → the new value (a number) or null for a size without a direction.
 */
export function sizeFromDrag(id, k, from, drag, step = 0, rate = null) {
  const h = handleSizes(id).find((q) => q.k === k);
  if (!h) return null;
  const comp = h.dir === 'r' ? drag[0] : drag[AX[h.dir]];
  // a size that is not a length along its handle (a pitch) says itself what the drag makes of it
  if (h.param.fromDrag) {
    let v = h.param.fromDrag(clampSizes(id, from), comp);
    if (step > 0) v = Math.round(v / h.param.step) * h.param.step;
    return Math.max(h.param.min, Math.min(h.param.max, v));
  }
  if (h.whole) {
    // whole counts whatever `step` says. Without `rate` the far end (or the ground) stays put and the handle moves one
    // step of length per count; with it the middle stays put.
    const v = Math.round(from[k] + (rate ? comp / rate : comp / h.whole.step(clampSizes(id, from))));
    return Math.max(h.param.min, Math.min(h.param.max, v));
  }
  let v = from[k] + comp * (rate ? 1 / rate : h.half ? 2 : 1);
  if (step > 0) v = Math.round(v / step) * step;
  return Math.max(h.param.min, Math.min(h.param.max, v));
}
