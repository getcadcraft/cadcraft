/* SPDX-License-Identifier: Apache-2.0 */
/**
 * acis-plan.js — the plan-view wireframe of other programs' 3D objects (suggestion #2323; 0.12 sg-2323). No DOM: Node tests run it.
 *
 * What a drawing keeps beside its 2D objects (acis-cad.js) — 3DSOLID / REGION / BODY, SURFACE objects, polygon / polyface
 * meshes — is drawn read-only on the plan as the lines seen from above (the XY projection): the edges between faces, the edges
 * of open faces, and the outline of curved faces that turn from facing up to facing down (a sphere's equator). Nothing becomes a
 * 2D object and nothing saved changes. An item is { type, layer, color, acis } (an ACIS solid or surface) or
 * { type: 'POLYLINE_MESH' | 'POLYLINE_PFACE', layer, color, mesh } (a mesh; vertices flat [x, y, z, …]).
 *
 *   SURFACE_TYPES, MESH_TYPES               the kinds besides SOLID_TYPES (acis-cad.js)
 *   loadReader() → Promise                  loads cc-acis (./acis/, 98 KB, the same copy the 3D tab uses) the first time it is needed
 *   setReader(cc)                           give the reader (tests); readerReady() → bool; onReader(fn) → fn runs when it arrives
 *   wireOf(item) → { segs: Float64Array [x1, y1, x2, y2, …], n, box: [x0, y0, x1, y1] | null } | null
 *                                           the item's plan lines, made once and kept (null: an ACIS item before the reader is here)
 *   wireBoxPrims(items) → [{ k: 'L', … box: true }]   the boxes of their wireframes, for bounds and picking (geom.js)
 *   planBoxOf(items) → { minX, minY, maxX, maxY } | null
 *   meshWire(mesh) → wire                   a mesh's edges (an M×N mesh with its closed flags; a polyface without its invisible edges)
 *   acisChoice() / setAcisChoice(choice) / acisQuality() / onAcisChoice(fn)   how finely curved faces are drawn (MW.88; plan lines made again on a change)
 *   planCounts(items) → { solids, surfaces, meshes }
 */

export const SURFACE_TYPES = new Set(['SURFACE', 'PLANESURFACE', 'EXTRUDEDSURFACE', 'LOFTEDSURFACE', 'REVOLVEDSURFACE', 'SWEPTSURFACE', 'NURBSURFACE']);
export const MESH_TYPES = new Set(['POLYLINE_MESH', 'POLYLINE_PFACE']);

let cc = null, loading = null;
const listeners = new Set();
export const readerReady = () => !!cc;
export function setReader(m) { cc = m; }
export function onReader(fn) { listeners.add(fn); return () => listeners.delete(fn); }
export function loadReader() {
  if (cc) return Promise.resolve(cc);
  return loading ||= import('./acis/index.js').then((m) => { cc = m; for (const f of [...listeners]) { try { f(); } catch (err) { console.error(err); } } return m; }).catch((err) => { loading = null; console.warn(err); return null; });   // i18n-ignore (developer message)
}

const EMPTY = { segs: new Float64Array(0), n: 0, box: null };
let wires = new WeakMap();

// MW.88: how finely the curved faces of solids are drawn: the person's choice (Settings › CadCraft, lib/acis/ui.js cleanChoice
// shape), never written into a drawing. Plan lines, hidden-line views and the 3D tab (and its STL / OBJ / GLB export) all read it.
let choice = { preset: 'normal', angle: 7.5, sag: 0, maxEdge: 0 };
const choiceListeners = new Set();
export const acisChoice = () => choice;
/** the choice as readAcis' `quality`: 'coarse' | 'normal' | 'fine' | { angle, sag, maxEdge } */
export function acisQuality() { return choice.preset === 'custom' ? { angle: choice.angle, sag: choice.sag, maxEdge: choice.maxEdge } : choice.preset; }
export function setAcisChoice(c) {
  const next = { preset: ['coarse', 'normal', 'fine', 'custom'].includes(c?.preset) ? c.preset : 'normal', angle: Number.isFinite(+c?.angle) && +c.angle >= 0.5 && +c.angle <= 90 ? +c.angle : 7.5, sag: Number.isFinite(+c?.sag) && +c.sag > 0 ? +c.sag : 0, maxEdge: Number.isFinite(+c?.maxEdge) && +c.maxEdge > 0 ? +c.maxEdge : 0 };
  if (JSON.stringify(next) === JSON.stringify(choice)) return false;
  choice = next;
  wires = new WeakMap();   // plan lines are made again at the new fineness
  for (const f of [...choiceListeners]) { try { f(choice); } catch (err) { console.error(err); } }
  return true;
}
export function onAcisChoice(fn) { choiceListeners.add(fn); return () => choiceListeners.delete(fn); }

/** Segments collected once: duplicates (and the ones that fall to a point) dropped, ends matched within `q`. */
class Segs {
  constructor(q) { this.q = q; this.pt = new Map(); this.have = new Map(); this.out = []; }
  id(x, y) { const k = Math.round(x / this.q) + '_' + Math.round(y / this.q); let i = this.pt.get(k); if (i === undefined) { i = this.pt.size; this.pt.set(k, i); } return i; }
  add(ax, ay, bx, by) {
    if (!(Number.isFinite(ax) && Number.isFinite(ay) && Number.isFinite(bx) && Number.isFinite(by))) return;
    const a = this.id(ax, ay), b = this.id(bx, by);
    if (a === b) return;
    const k = a < b ? a * 67108864 + b : b * 67108864 + a;
    if (this.have.has(k)) return;
    this.have.set(k, 1);
    this.out.push(ax, ay, bx, by);
  }
  done() {
    const segs = Float64Array.from(this.out);
    if (!segs.length) return EMPTY;
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (let i = 0; i < segs.length; i += 2) { const x = segs[i], y = segs[i + 1]; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    return { segs, n: segs.length / 4, box: [x0, y0, x1, y1] };
  }
}

/** The plan lines of tessellated bodies (cc-acis): shared edges of different faces, free edges, silhouettes of curved faces. */
function bodiesWire(bodies) {
  let big = 0;
  for (const b of bodies) if (b.box) big = Math.max(big, Math.hypot(b.box[3] - b.box[0], b.box[4] - b.box[1], b.box[5] - b.box[2]));
  const S = new Segs(Math.max((big || 1) * 1e-9, 1e-12));
  for (const body of bodies) {
    const P = body.positions, T = body.triangles, F = body.faceOf;
    const nv = (P.length / 3) | 0, nt = (T.length / 3) | 0;
    if (!nv || !nt) continue;
    const bx = body.box ? body.box[0] : 0, by = body.box ? body.box[1] : 0, bz = body.box ? body.box[2] : 0;
    const diag = body.box ? Math.hypot(body.box[3] - bx, body.box[4] - by, body.box[5] - bz) : 1;
    const q = Math.max((diag || 1) * 1e-9, 1e-12);
    // the same corner in several faces' vertices is one point
    const canon = new Uint32Array(nv), rep = [], seen = new Map();
    for (let v = 0; v < nv; v++) {
      const k = Math.round((P[3 * v] - bx) / q) + '_' + Math.round((P[3 * v + 1] - by) / q) + '_' + Math.round((P[3 * v + 2] - bz) / q);
      let c = seen.get(k);
      if (c === undefined) { c = rep.length; rep.push(v); seen.set(k, c); }
      canon[v] = c;
    }
    const nc = rep.length;
    // per edge: the first triangle (face, which way it faces) → then -1 free/between faces, -2 inside a face, -3 turning inside a face
    const edges = new Map();
    const touch = (a, b, code) => {
      if (a === b) return;
      const k = a < b ? a * nc + b : b * nc + a, was = edges.get(k);
      if (was === undefined) { edges.set(k, code); return; }
      if (was < 0) return;
      const f1 = (was >> 2) - 1, s1 = (was & 3) - 1, f2 = (code >> 2) - 1, s2 = (code & 3) - 1;
      edges.set(k, f1 !== f2 ? -1 : s1 * s2 < 0 ? -3 : -2);
    };
    for (let t = 0; t < nt; t++) {
      const i = T[3 * t], j = T[3 * t + 1], l = T[3 * t + 2];
      const ux = P[3 * j] - P[3 * i], uy = P[3 * j + 1] - P[3 * i + 1], vx = P[3 * l] - P[3 * i], vy = P[3 * l + 1] - P[3 * i + 1];
      const nz = ux * vy - uy * vx, scale = Math.hypot(ux, uy) * Math.hypot(vx, vy);
      const sgn = Math.abs(nz) > 1e-7 * scale && scale > 0 ? (nz > 0 ? 1 : -1) : 0;
      const code = ((F ? F[t] : 0) + 1) * 4 + sgn + 1;
      const a = canon[i], b = canon[j], c = canon[l];
      touch(a, b, code); touch(b, c, code); touch(c, a, code);
    }
    for (const [k, val] of edges) {
      if (val === -2) continue;
      const a = Math.floor(k / nc), b = k - a * nc, va = rep[a], vb = rep[b];
      S.add(P[3 * va], P[3 * va + 1], P[3 * vb], P[3 * vb + 1]);
    }
  }
  return S.done();
}

/** An M×N polygon mesh or a polyface mesh as plan lines (vertices flat [x, y, z, …]). */
export function meshWire(mesh, type) {
  const v = mesh?.vertices;
  if (!Array.isArray(v) && !(v instanceof Float64Array)) return EMPTY;
  const nv = (v.length / 3) | 0;
  let big = 0;
  for (let i = 0; i < nv; i++) big = Math.max(big, Math.abs(v[3 * i]), Math.abs(v[3 * i + 1]));
  const S = new Segs(Math.max(big * 1e-9, 1e-12));
  const at = (i, j) => i * 3 * 0 + j * 3;   // (kept for clarity: a vertex's offset)
  void at;
  const seg = (i, j) => { if (i >= 0 && j >= 0 && i < nv && j < nv) S.add(v[3 * i], v[3 * i + 1], v[3 * j], v[3 * j + 1]); };
  if (type === 'POLYLINE_PFACE') {
    for (const f of mesh.faces || []) {
      const idx = [];
      for (const x of (f.indices || f).slice(0, 4)) { if (!x) break; idx.push(x); }
      for (let k = 0; k < idx.length; k++) {
        if (idx[k] < 0) continue;   // a negative index: the edge that starts at this vertex is not drawn
        seg(Math.abs(idx[k]) - 1, Math.abs(idx[(k + 1) % idx.length]) - 1);
      }
    }
  } else {
    const m = mesh.m | 0, n = mesh.n | 0, fl = mesh.flags | 0;
    if (m < 1 || n < 1 || m * n !== nv) return EMPTY;
    const cm = !!(fl & 1), cn = !!(fl & 32);
    for (let i = 0; i < m; i++) for (let j = 0; j < n; j++) {
      const a = i * n + j;
      if (j + 1 < n) seg(a, a + 1); else if (cn && n > 2) seg(a, i * n);
      if (i + 1 < m) seg(a, a + n); else if (cm && m > 2) seg(a, j);
    }
  }
  return S.done();
}

/** The item's plan lines, made once. null while an ACIS item waits for the reader. */
export function wireOf(item) {
  if (!item) return null;
  let w = wires.get(item);
  if (w) return w;
  if (item.mesh) w = meshWire(item.mesh, item.type);
  else if (item.acis) {
    if (!cc) return null;
    let r = null;
    try { r = cc.readAcis(item.acis, { quality: acisQuality() }); } catch { r = null; }
    w = r && r.bodies?.length ? bodiesWire(r.bodies) : EMPTY;
  } else w = EMPTY;
  wires.set(item, w);
  return w;
}

/** The box of each item's wireframe as four lines marked `box` (geom.js: bounds and picking of a block reference). */
export function wireBoxPrims(items) {
  const out = [];
  for (const s of items || []) {
    const b = wireOf(s)?.box;
    if (!b) continue;
    out.push({ k: 'L', x1: b[0], y1: b[1], x2: b[2], y2: b[1], box: true }, { k: 'L', x1: b[2], y1: b[1], x2: b[2], y2: b[3], box: true },
      { k: 'L', x1: b[2], y1: b[3], x2: b[0], y2: b[3], box: true }, { k: 'L', x1: b[0], y1: b[3], x2: b[0], y2: b[1], box: true });
  }
  return out;
}

export function planBoxOf(items) {
  let r = null;
  for (const s of items || []) {
    const b = wireOf(s)?.box;
    if (!b) continue;
    if (!r) r = { minX: b[0], minY: b[1], maxX: b[2], maxY: b[3] };
    else { r.minX = Math.min(r.minX, b[0]); r.minY = Math.min(r.minY, b[1]); r.maxX = Math.max(r.maxX, b[2]); r.maxY = Math.max(r.maxY, b[3]); }
  }
  return r;
}

/** How many of each kind a list holds (the import report). */
export function planCounts(items) {
  const c = { solids: 0, surfaces: 0, meshes: 0 };
  for (const s of items || []) { if (MESH_TYPES.has(s.type)) c.meshes++; else if (SURFACE_TYPES.has(s.type)) c.surfaces++; else c.solids++; }
  return c;
}
