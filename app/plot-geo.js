/* SPDX-License-Identifier: Apache-2.0 */
/* i18n-ignore-file — PDF dictionary keys and projection definitions, no words a person reads. */
/**
 * plot-geo.js — the drawing's location in a PDF (MW.793), as ISO 32000-2's geospatial features give it: a page carries
 * /VP [viewport], each with its area on the page and a measure of subtype GEO: the area's corners in the unit square (LPTS),
 * the same corners as latitude and longitude (GPTS) and the coordinate system (GCS: an EPSG number, or WKT text).
 * DOM-free. Writing: plot-ui.js. Placing an underlay: pdfunder.js (pdf-geo-read.js reads the block).
 *
 *   unshifted(def) → the same definition without its shift to WGS 84: a projection and its ellipsoid only
 *   geographicDef(def) → the latitude / longitude system under a projection definition (same datum), or null
 *   geoViewport({ page: [[x, y] …] (points), draw: [[x, y] …] (drawing units), crs }) → the viewport dictionary, or null
 *   sheetViewport(sheet, crs) → the same for a model plot (plot.js modelSheet), or null
 *   placeFromLocation(loc, crs) → { x, y, scale, rot (radians), off (drawing units) } | null
 *
 * `crs` is the drawing's system in crs.js's shape (maps-cad.js crs(): proj4, unit, local). Latitude and longitude are on the
 * system's own datum, which is what the standard asks of GPTS (for WGS 84 systems the same numbers as frame().toLonLat).
 */
import { frame, transformer, defFor, byCode, catalogLoaded } from './crs.js';

const DATUM = /^\+(datum|ellps|a|b|rf|f|R|towgs84|nadgrids|pm)=/;

/** The first `NAME[ … ]` object in a WKT text (brackets counted outside quotes), or ''. */
function wktObject(text, name) {
  const at = text.search(new RegExp('(?<![A-Z_])' + name + '\\s*\\[', 'i'));
  if (at < 0) return '';
  let depth = 0, quoted = false;
  for (let i = at; i < text.length; i++) {
    const ch = text[i];
    if (quoted) { quoted = ch !== '"'; continue; }
    if (ch === '"') quoted = true;
    else if (ch === '[') depth++;
    else if (ch === ']' && --depth === 0) return text.slice(at, i + 1);
  }
  return '';
}

/** proj4's datum names → their ellipsoid. */
const ELLPS = { WGS84: 'WGS84', NAD83: 'GRS80', GGRS87: 'GRS80', NAD27: 'clrk66', OSGB36: 'airy', potsdam: 'bessel', hermannskogel: 'bessel', ire65: 'mod_airy', nzgd49: 'intl', carthage: 'clrk80ign' };

/** Between a grid and its own latitude / longitude no datum shift belongs: with one, the library goes to WGS 84 and back, and
 *  a seven-parameter shift does not come back exactly (millimetres). */
export function unshifted(def) {
  const s = String(def || '').trim();
  if (!s.startsWith('+')) return s.replace(/,\s*TOWGS84\s*\[[^\]]*\]/gi, '');
  return s.split(/\s+/).filter((w) => !/^\+(towgs84|nadgrids)=/.test(w)).map((w) => w.replace(/^\+datum=(\w+)$/, (m, d) => (ELLPS[d] ? '+ellps=' + ELLPS[d] : m))).join(' ');
}

export function geographicDef(def) {
  const s = String(def || '').trim();
  if (s.startsWith('+')) return ['+proj=longlat', ...s.split(/\s+/).filter((w) => DATUM.test(w)), '+no_defs'].join(' ');
  if (/^GEOGCS\s*\[/i.test(s)) return s;
  return wktObject(s, 'GEOGCS') || null;
}

const num = (v, d) => { const s = v.toFixed(d); return s.includes('.') ? s.replace(/0+$/, '').replace(/\.$/, '') : s; };
/** WKT as a PDF string: a literal when it is printable ASCII, else UTF-16BE. */
function pdfString(s) {
  if (/^[\x20-\x7e]*$/.test(s)) return '(' + s.replace(/[\\()]/g, '\\$&') + ')';
  let h = 'FEFF';
  for (let i = 0; i < s.length; i++) h += s.charCodeAt(i).toString(16).padStart(4, '0').toUpperCase();
  return '<' + h + '>';
}

export function geoViewport({ page, draw, crs }) {
  if (!crs?.proj4 || !(page?.length >= 3) || draw?.length !== page.length) return null;
  const code = Number.isInteger(crs.code) ? crs.code : null;
  if (code === null && !/^(PROJCS|PROJCRS)\s*\[/i.test(crs.proj4)) return null;
  const xs = page.map((p) => p[0]), ys = page.map((p) => p[1]);
  const x0 = Math.min(...xs), y0 = Math.min(...ys), w = Math.max(...xs) - x0, h = Math.max(...ys) - y0;
  if (!(w > 1e-6 && h > 1e-6)) return null;
  let gpts;
  try {
    const def = unshifted(defFor(crs)), f = frame(crs), toGeo = transformer(def, geographicDef(def));
    gpts = draw.map(([x, y]) => {
      const [lon, lat] = toGeo(...f.toGrid(x, y));
      if (!Number.isFinite(lon) || !Number.isFinite(lat) || Math.abs(lat) > 90 || Math.abs(lon) > 360) throw new Error('outside the projection');
      return num(lat, 10) + ' ' + num(lon, 10);   // latitude first (the standard's order), degrees
    });
  } catch { return null; }
  const lpts = page.map((p) => num((p[0] - x0) / w, 6) + ' ' + num((p[1] - y0) / h, 6)).join(' ');
  const gcs = '<< /Type /PROJCS ' + (code !== null ? '/EPSG ' + code : '/WKT ' + pdfString(crs.proj4)) + ' >>';
  return '<< /Type /Viewport /BBox [' + [x0, y0, x0 + w, y0 + h].map((v) => num(v, 6)).join(' ') + '] /Measure << /Type /Measure /Subtype /GEO'
    + ' /Bounds [' + lpts + '] /GPTS [' + gpts.join(' ') + '] /LPTS [' + lpts + '] /GCS ' + gcs + ' >> >>';
}

/** The plotted area of a model sheet (its `area` in drawing units, cut to the printable part of the paper). */
export function sheetViewport(sheet, crs) {
  const a = sheet?.area, v = sheet?.views?.[0];
  if (!a || !v?.clip) return null;
  const [s, , , , tx, ty] = v.m;   // a model plot only scales and moves
  const xs = v.clip.map((p) => p.x), ys = v.clip.map((p) => p.y);
  const x0 = Math.max(Math.min(...xs), tx + s * a.minX), x1 = Math.min(Math.max(...xs), tx + s * a.maxX);
  const y0 = Math.max(Math.min(...ys), ty + s * a.minY), y1 = Math.min(Math.max(...ys), ty + s * a.maxY);
  if (!(x1 > x0 && y1 > y0)) return null;
  const mm = [[x0, y0], [x0, y1], [x1, y1], [x1, y0]];
  return geoViewport({ page: mm.map(([x, y]) => [x * 72 / 25.4, y * 72 / 25.4]), draw: mm.map(([x, y]) => [(x - tx) / s, (y - ty) / s]), crs });
}

/** The PDF's own system as a proj4 / WKT definition, or null. */
function sourceDef(loc) {
  if (Number.isInteger(loc.epsg)) return catalogLoaded() ? byCode(loc.epsg)?.proj4 || null : null;
  return typeof loc.wkt === 'string' && /^\s*(PROJCS|PROJCRS|GEOGCS)\s*\[/i.test(loc.wkt) ? loc.wkt : null;
}

/**
 * Where an underlay goes so that its page lies on the location the PDF gives: `loc` from pdf-geo-read.js, `crs` the drawing's.
 * Insertion point, scale and rotation come from two opposite corners; `off` is how far the other corners then miss.
 */
export function placeFromLocation(loc, crs) {
  if (!loc?.points?.length || !crs?.proj4) return null;
  try {
    // the drawing's own system: straight back through the projection; another one: with its datum shift
    const same = Number.isInteger(loc.epsg) ? loc.epsg === crs.code : loc.wkt === crs.proj4;
    const src = same ? unshifted(defFor(crs)) : sourceDef(loc), geo = src && geographicDef(src);
    if (!geo) return null;
    const f = frame(crs), toGrid = transformer(geo, same ? src : defFor(crs));
    const pts = loc.points.map((p) => {
      const [x, y] = f.fromGrid(...toGrid(p.lon, p.lat));
      return { px: p.px, py: p.py, x, y };
    });
    if (pts.some((p) => !Number.isFinite(p.x) || !Number.isFinite(p.y))) return null;
    const a = pts[0];
    let b = a, far = 0;
    for (const p of pts) { const d = Math.hypot(p.px - a.px, p.py - a.py); if (d > far) { far = d; b = p; } }
    const span = Math.hypot(b.x - a.x, b.y - a.y);
    if (!(far > 1e-6 && span > 0)) return null;
    const scale = span / far, rot = Math.atan2(b.y - a.y, b.x - a.x) - Math.atan2(b.py - a.py, b.px - a.px);
    const c = Math.cos(rot) * scale, s = Math.sin(rot) * scale;
    const x = a.x - (c * a.px - s * a.py), y = a.y - (s * a.px + c * a.py);
    const off = Math.max(...pts.map((p) => Math.hypot(x + c * p.px - s * p.py - p.x, y + s * p.px + c * p.py - p.y)));
    if (off > span / 100) return null;   // mirrored, or not one plane: an underlay cannot lie like that
    return { x, y, scale, rot: Math.atan2(Math.sin(rot), Math.cos(rot)), off };
  } catch { return null; }
}
