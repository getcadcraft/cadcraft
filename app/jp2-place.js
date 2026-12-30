/* SPDX-License-Identifier: Apache-2.0 */
/* i18n-ignore-file — reason keys, no words a person reads. */
/**
 * jp2-place.js — where a JPEG 2000 picture lies on the map and where that is in a drawing (MW.1520). DOM-free.
 * The location comes from, in this order: the GeoJP2 box, a world file beside the picture (with an optional .prj), a
 * rectified grid in an XML box. The system catalog (crs.js) must be loaded to name systems.
 */
import { geoJp2Location, gmlLocation, readJp2, sidecarsFor, SIDECAR_EXT } from './jp2-read.js';
import { parseWorldFile } from './basemap.js';
import { crsFromGeoKeys } from './terrain.js';
import { byCode, crsFromEntry, crsFromPrj, catalogLoaded, frame } from './crs.js';

export { sidecarsFor, SIDECAR_EXT };

const byNumber = (code) => { const e = code && catalogLoaded() ? byCode(code) : null; return e ? crsFromEntry(e) : null; };

/** → { gt, crs (crs.js shape) | null, code, source } or null. A world file that cannot be read is said by `error`. */
export function findLocation(bytes, side = {}) {
  const info = readJp2(bytes);
  const geo = info?.geo ? geoJp2Location(info.geo) : null;
  if (geo) { const c = crsFromGeoKeys(geo.keys); return { gt: geo.gt, crs: c.crs, code: c.code, source: 'geojp2' }; }
  if (side.world) {
    let gt;
    try { gt = parseWorldFile(side.world); } catch (err) { return { error: err.message }; }
    let crs = null;
    if (side.prj) { try { crs = crsFromPrj(side.prj).crs; } catch (err) { return { error: err.message }; } }
    return { gt, crs, code: crs?.code ?? null, source: 'world' };
  }
  const gml = info ? gmlLocation(info.xml) : null;
  if (gml) return { gt: gml.gt, crs: byNumber(gml.code), code: gml.code, source: 'gml' };
  return null;
}

/**
 * `loc` (findLocation), the picture's size, the drawing's system (maps crs(), or null: none) → { x, y (lower-left corner),
 * u, v (one pixel along the width and one up, in drawing units), note: null | 'nomap' | 'nosystem' | 'converted' }
 * or { error: 'shear' | 'systems' }.
 */
export function placeInDrawing(loc, w, h, drawing) {
  const g = loc.gt, map = (px, py) => [g[0] + px * g[1] + py * g[2], g[3] + px * g[4] + py * g[5]];
  let conv = (x, y) => [x, y], note = null;
  if (!drawing) note = 'nomap';
  else {
    const f = frame(drawing), known = loc.crs || loc.code;
    const same = loc.code != null && loc.code === drawing.code || loc.crs && loc.crs.proj4 === drawing.proj4;
    if (!known) { conv = f.fromGrid; note = 'nosystem'; }
    else if (same) conv = f.fromGrid;
    else if (!loc.crs) return { error: 'systems' };
    else { conv = f.from(loc.crs); note = 'converted'; }
  }
  const at = (px, py) => conv(...map(px, py));
  let ll, lr, ul, ur, mid;
  try { ll = at(0, h); lr = at(w, h); ul = at(0, 0); ur = at(w, 0); mid = at(w / 2, h / 2); } catch { return { error: 'systems' }; }
  if ([ll, lr, ul, ur, mid].some((p) => !p.every(Number.isFinite))) return { error: 'systems' };
  const u = [(lr[0] - ll[0]) / w, (lr[1] - ll[1]) / w], v = [(ul[0] - ll[0]) / h, (ul[1] - ll[1]) / h];
  const W = Math.hypot(...u) * w, H = Math.hypot(...v) * h, size = Math.max(W, H);
  if (!(W > 0 && H > 0)) return { error: 'systems' };
  const off = (p, a, b) => Math.hypot(ll[0] + a * (lr[0] - ll[0]) + b * (ul[0] - ll[0]) - p[0], ll[1] + a * (lr[1] - ll[1]) + b * (ul[1] - ll[1]) - p[1]);
  if (Math.max(off(ur, 1, 1), off(mid, 0.5, 0.5)) > size / 1000) return { error: 'systems' };   // no longer a parallelogram
  if (Math.abs(u[0] * v[0] + u[1] * v[1]) / (Math.hypot(...u) * Math.hypot(...v)) > 1e-3) return { error: 'shear' };
  return { x: ll[0], y: ll[1], u, v, note };
}

/** A placement as a picture's own fields: turned by `rot` about its corner, pixel steps in that turned frame. */
export function picFields(place) {
  const { u, v } = place, len = Math.hypot(...u), c = u[0] / len, s = u[1] / len;
  return { rot: Math.atan2(u[1], u[0]), ux: len, uy: 0, vx: v[0] * c + v[1] * s, vy: v[1] * c - v[0] * s };
}
