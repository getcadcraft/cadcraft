/* SPDX-License-Identifier: Apache-2.0 */
/**
 * clip-geom.js — the outline of a clipping mask's shape (VX.6). No DOM. A shape is any closed object:
 *   circle, closed polyline (arcs in short pieces), closed ellipse, closed spline, and a hatch (each of its loops; a loop inside an odd
 *   number of the others is a hole). A mask can have several shape objects (a group of an add-on's hatch + splines: see clip-cad.js
 *   shapeSet): the clip is their union.
 *
 *   shapeLoops(e) → [flat ring, …] | null          one object's rings, drawing units
 *   isShapeable(e)                                  can this object be a mask's shape?
 *   clipLoopsOf(shapes) → [flat ring, …]            the normalized rings of all the shapes (clipmask.js normalizeLoops), cached per object
 */
import { pathOf, ellipsePoints, TAU } from './geom.js';
import { normalizeLoops } from './vectorfx/clipmask.js';

const CACHE = new WeakMap();   // entity object → rings (entities are replaced, never changed, by an edit)
const ring = (pts) => { const l = []; for (const p of pts) l.push(p.x, p.y); return l; };

export function shapeLoops(e) {
  if (!e) return null;
  let r = CACHE.get(e);
  if (r !== undefined) return r;
  r = null;
  try {
    if (e.type === 'circle' && e.r > 0) { const l = []; for (let i = 0; i < 192; i++) { const a = (i / 192) * TAU; l.push(e.cx + e.r * Math.cos(a), e.cy + e.r * Math.sin(a)); } r = [l]; }
    else if (e.type === 'poly' && e.closed && e.pts?.length >= 2) { const p = pathOf(e); if (p.pts.length >= 3) r = [ring(p.pts)]; }
    else if (e.type === 'ellipse' && e.t1 - e.t0 >= TAU - 1e-9) { const p = ellipsePoints(e, 192); p.pop(); if (p.length >= 3) r = [ring(p)]; }
    else if (e.type === 'spline' && e.closed) { const p = pathOf(e); if (p.pts.length >= 3) r = [ring(p.pts)]; }
    else if (e.type === 'hatch' && Array.isArray(e.loops)) { const ls = e.loops.filter((l) => l && l.length >= 6); if (ls.length) r = ls; }
  } catch { r = null; }
  CACHE.set(e, r);
  return r;
}
export const isShapeable = (e) => !!shapeLoops(e);

const NORM = new WeakMap();   // the first shape object → { key, loops }
export function clipLoopsOf(shapes) {
  const first = shapes[0];
  const key = shapes.map((s) => shapeLoops(s)).map((l) => (l ? l.length : 0)).join(',') + '|' + shapes.length;
  const hit = first && NORM.get(first);
  if (hit && hit.key === key && hit.shapes.length === shapes.length && hit.shapes.every((s, i) => s === shapes[i])) return hit.loops;
  const loops = normalizeLoops(shapes.map((s) => shapeLoops(s)).filter(Boolean));
  if (first) NORM.set(first, { key, shapes: shapes.slice(), loops });
  return loops;
}
