/* SPDX-License-Identifier: Apache-2.0 */
/* i18n-ignore-file: file-format words (extended-data keys, block and layer names); what a person reads goes through t(). */
/**
 * gis-import.js — bring GIS data into a drawing (0.12 ORS2.3, lane pack). DOM-free; the Node test and gis-import-ui.js drive it.
 *
 * The readers are the shared ones (lib/gis-read: shapefile.js, dbf.js, geojson.js, gis-geom.js; coordinate systems: crs.js), the same
 * files CivilCraft uses. This module is the CadCraft side only: what a drawing does with a layer of features.
 *
 *   await readGisFiles(files [{ name, data: Uint8Array }]) → { sources, notes }   (a GeoPackage, .gpkg, too: one source per table)
 *     a dropped set (.shp + .dbf [+ .shx .prj .cpg]), a .zip holding one, or a .geojson / .json.
 *     source = { file, format: 'Shapefile' | 'GeoJSON' | 'GeoPackage', layers: [layer], src, notes }     layer = { name, geom: 'pt'|'ln'|'pg', hasZ, fields, features: [{ g, p }] }
 *       src = { kind: 'wgs84' } | { kind: 'crs', crs, name, matched, geographic } | { kind: 'none' } | { kind: 'bad', why }
 *   fieldsOf(sources) → [{ name, type }]       the attribute fields every layer has in common order (for the "layer by field" and attribute pickers)
 *   defaultOptions(sources, doc) → options     what the dialog starts with (see below)
 *   planImport(sources, options) → { items, layers, blocks, counts, notes, needTarget, bounds }     nothing is touched
 *   applyImport(doc, plan, label = 'GISIMPORT') → { added, layers, blocks }                        one doc.change: one undo step
 *   runImport(doc, sources, options) → { plan, added … }                                           planImport + applyImport
 *
 * options = {
 *   target: null | EPSG code | crs object    the drawing's coordinate system. null = the numbers as the file has them (only when the file's
 *                                            own system is projected, or `assume` says which it is).
 *   assume: null | EPSG code                 the file's system when the file does not say (no .prj)
 *   scale: number                            drawing units per unit of the coordinates after the step above (default: from the drawing's units)
 *   shift: { x, y }                          added to every point after scaling (default 0, 0)
 *   layerBy: null | field name               each distinct value of the field is a layer (prefix + value); null = one layer per file layer
 *   prefix: string                           in front of every layer name ('' by default)
 *   fields: null | [names]                   which attribute fields go to the drawing (null = all)
 *   attrs: 'none' | 'xdata' | 'block' | 'both'   attributes as extended data on each object, as a block's attributes, or both
 *   markSize: number                         the block that carries a point's attributes: its cross, in drawing units (default 1/200 of the data)
 * }
 *
 * What is made. Points → POINT objects (a block reference when attributes go to a block). Lines → one polyline per part. Areas → one closed
 * polyline per ring (outer rings and holes; the first point is not repeated), so a HATCH can be made from them. Elevations are not kept
 * (the drawing is 2D; said). Extended data: application "CCGIS", one string per field "name=value" after "layer=<file layer>". A block's
 * attributes: block "GIS_<layer>" with one invisible definition per field; lines and areas get the same block at their first point and
 * at their centre, so the values stay on the object they describe.
 */

import { readShapefile, shapefileSets } from './shapefile.js';
import { readGeoJSON } from './geojson.js';
import { decodeParts } from './textin.js';
import { byCode, crsFromPrj, crsFromEntry, transformer, METRES_PER } from './crs.js';
import { mmPerDrawingUnit } from './units.js';
import { normTag, attdef } from './attrs.js';
import { unzip } from './sheetset-archive.js';
import { t } from './i18n.js';

export class GisImportError extends Error {}
/** A dropped or opened file that GISIMPORT takes by itself (.zip and .json are left to the drawing readers). */
export const isGisName = (name) => /\.(shp|shx|dbf|prj|cpg|geojson|gpkg)$/i.test(String(name));
export const XD_APP = 'CCGIS';
const MAX_FILE = 200 * 1024 * 1024;
const MAX_LAYERS = 500;
const MAX_XD = 250;

// ---------------------------------------------------------------------------- reading

function resolveSrc({ prj = null, code = null, srs = null } = {}) {
  try {
    if (srs) {   // a GeoPackage's own system row: its EPSG code, else its WKT
      const epsg = String(srs.org).toUpperCase() === 'EPSG';
      if (epsg && (srs.code === 4326 || byCode(srs.code))) return resolveSrc({ code: srs.code });
      if (srs.definition && srs.definition !== 'undefined') return resolveSrc({ prj: srs.definition });
      return epsg ? { kind: 'bad', why: t('gisimp.epsg.unknown', { code: srs.code }) } : { kind: 'none' };
    }
    if (code != null) {
      if (Number(code) === 4326) return { kind: 'wgs84' };
      const e = byCode(code);
      return e ? { kind: 'crs', crs: crsFromEntry(e), name: e.name, matched: e, geographic: e.unit === 'deg' } : { kind: 'bad', why: t('gisimp.epsg.unknown', { code }) };
    }
    if (prj) {
      const r = crsFromPrj(prj);
      if (r.matched?.code === 4326) return { kind: 'wgs84' };
      return { kind: 'crs', crs: r.crs, name: r.crs.name, matched: r.matched, geographic: r.crs.unit === 'deg', notes: r.notes };
    }
  } catch (e) { return { kind: 'bad', why: String(e.message || e) }; }
  return { kind: 'none' };
}
export { resolveSrc };

const toBytes = async (d) => (d instanceof Uint8Array ? d : d?.arrayBuffer ? new Uint8Array(await d.arrayBuffer()) : new Uint8Array(d));

export async function readGisFiles(files, { tick = null, maxFeatures = 500000 } = {}) {
  const sources = [], notes = [], flat = [];
  for (const f of files) {
    const size = f.data?.byteLength ?? f.data?.size ?? f.size ?? 0;
    if (size > MAX_FILE) { notes.push(t('gisimp.big', { file: f.name })); continue; }
    const bytes = await toBytes(f.data);
    if (/\.zip$/i.test(f.name)) {
      let entries;
      try { entries = await unzip(bytes); } catch (e) { notes.push(t('gisimp.zip.bad', { file: f.name })); continue; }
      let total = 0;
      for (const e of entries) {
        if (/(^|\/)(__MACOSX|\.)/.test(e.name) || !/\.(shp|shx|dbf|prj|cpg|geojson|json|gpkg)$/i.test(e.name)) continue;
        total += e.data.length;
        if (total > MAX_FILE * 2) { notes.push(t('gisimp.zip.big', { file: f.name })); break; }
        flat.push({ name: f.name.replace(/\.zip$/i, '') + '/' + e.name.replace(/^.*\//, ''), data: e.data });
      }
    } else flat.push({ name: f.name, data: bytes });
  }
  const shpFiles = flat.filter((f) => /\.(shp|shx|dbf|prj|cpg)$/i.test(f.name));
  for (const set of shapefileSets(shpFiles)) {
    if (!set.shp) { notes.push(t(set.dbf ? 'gisimp.dbf.alone' : 'gisimp.prj.alone', { name: set.name })); continue; }
    try {
      const layer = await readShapefile(set, { tick, maxFeatures });
      sources.push({ file: set.name + '.shp', format: 'Shapefile', layers: [{ ...layer, notes: [] }], src: layer.prj ? resolveSrc({ prj: layer.prj }) : { kind: 'none' }, notes: layer.notes || [] });
    } catch (e) { notes.push(String(e.message || e)); }
  }
  for (const f of flat) {
    if (!/\.(geojson|json)$/i.test(f.name)) continue;
    if (/\.json$/i.test(f.name) && !/"type"\s*:\s*"(FeatureCollection|Feature|Point|MultiPoint|LineString|MultiLineString|Polygon|MultiPolygon|GeometryCollection)"/.test(new TextDecoder().decode(f.data.subarray(0, 4096)))) continue;
    try {
      const r = readGeoJSON(decodeParts(f.data), f.name.replace(/^.*\//, '').replace(/\.(geo)?json$/i, ''), { maxFeatures });
      if (!r.layers.length) { notes.push(t('gisimp.geojson.empty', { file: f.name })); continue; }
      sources.push({ file: f.name, format: 'GeoJSON', layers: r.layers, src: r.crsCode ? resolveSrc({ code: r.crsCode }) : { kind: 'wgs84' }, notes: r.notes || [] });
    } catch (e) { notes.push(String(e.message || e)); }
  }
  for (const f of flat) {
    if (!/\.gpkg$/i.test(f.name)) continue;
    let gp;
    try {
      const { openGpkg } = await import('./gpkg.js');   // SQLite (sql.js) is fetched only when a GeoPackage comes in
      gp = await openGpkg(f.data);
      if (!gp.tables.length) { notes.push(t('gisimp.gpkg.notables', { file: f.name })); continue; }
      for (const tb of gp.tables) {
        const ls = await gp.read(tb.name, { maxFeatures, tick });   // a table holding several kinds of geometry gives one layer per kind
        if (!ls.length) { notes.push(t('gisimp.gpkg.empty', { file: f.name, table: tb.identifier })); continue; }
        const src = tb.srsId === 0 ? { kind: 'bad', why: t('gisimp.gpkg.undefgeo') } : tb.srsId === -1 || !tb.srs ? { kind: 'none' } : resolveSrc({ srs: tb.srs });
        sources.push({ file: f.name + ' › ' + tb.identifier, format: 'GeoPackage', layers: ls, src, notes: ls[0].notes || [] });
      }
    } catch (e) { notes.push(t('gisimp.gpkg.bad', { file: f.name, why: String(e.message || e) })); } finally { gp?.close(); }
  }
  if (!sources.length && !notes.length) notes.push(t('gisimp.none'));
  return { sources, notes };
}

/** The attribute fields of every layer, each name once, in file order. */
export function fieldsOf(sources) {
  const seen = new Map();
  for (const s of sources) for (const l of s.layers) for (const f of l.fields || []) { const n = typeof f === 'string' ? f : f.name; if (n && !seen.has(n)) seen.set(n, { name: n, type: typeof f === 'string' ? 'text' : f.type || 'text' }); }
  return [...seen.values()];
}

// ---------------------------------------------------------------------------- the plan

const unitMetres = (u) => (u === 'deg' ? null : METRES_PER[u] ?? 1);

/** A system as the options give it: an EPSG code, a crs object, or null. */
function targetCrs(target) {
  if (target == null || target === '') return null;
  if (typeof target === 'object') return target;
  const e = byCode(Number(target));
  if (!e) throw new GisImportError(t('gisimp.epsg.unknown', { code: target }));
  return crsFromEntry(e);
}

/** Drawing units per unit of a system's coordinates, from the drawing's units (1 when the drawing does not say). */
export function unitScaleFor(crsUnit, doc) {
  const m = unitMetres(crsUnit), per = mmPerDrawingUnit(doc?.meta?.lunits ?? 2, doc?.meta?.units || '');
  return m && per ? (m * 1000) / per : 1;
}

export function defaultOptions(sources, doc = null) {
  const first = sources.find((s) => s.src?.kind === 'crs' && !s.src.geographic);
  const unit = first ? first.src.crs.unit : 'm';
  return { target: null, assume: null, scale: unitScaleFor(unit, doc), shift: { x: 0, y: 0 }, layerBy: null, prefix: '', fields: null, attrs: 'xdata', markSize: 0 };
}

const clean = (s) => String(s ?? '').replace(/[<>/\\":;?*|=`,\u0000-\u001f]/g, '_').trim().slice(0, 240);
const textOf = (v) => (v == null ? '' : typeof v === 'number' ? String(v) : String(v));

function mapperFor(source, opts, notes) {
  const tgt = targetCrs(opts.target);
  let src = source.src;
  if (src.kind === 'none' && opts.assume != null) src = resolveSrc({ code: opts.assume });
  if (src.kind === 'bad') { notes.push(t('gisimp.src.bad', { file: source.file, why: src.why })); return null; }
  const geographic = src.kind === 'wgs84' || !!src.geographic;
  if (!tgt) {
    if (geographic || src.kind === 'none' && source.layers.every((l) => looksGeographic(l))) { notes.push(t('gisimp.needtarget', { file: source.file })); return { needTarget: true }; }
    if (src.kind === 'none') notes.push(t('gisimp.src.none', { file: source.file }));
    return { fn: (x, y) => [x, y], unit: src.kind === 'crs' ? src.crs.unit : null };
  }
  if (src.kind === 'none') { notes.push(t('gisimp.src.none.target', { file: source.file })); return { fn: (x, y) => [x, y], unit: tgt.unit }; }
  const from = src.kind === 'wgs84' ? null : src.crs;
  const f = transformer(from, tgt);
  return { fn: (x, y) => f(x, y), unit: tgt.unit };
}
/** A file with no system whose numbers all sit inside longitude / latitude limits is almost certainly longitude / latitude. */
function looksGeographic(layer) {
  let n = 0;
  for (const ft of layer.features || []) {
    const g = ft.g; if (!g) continue;
    const pts = g.t === 'pt' ? [g.c] : g.t === 'ln' ? g.c[0] || [] : g.c[0]?.[0] || [];
    for (const p of pts) { if (Math.abs(p[0]) > 180 || Math.abs(p[1]) > 90) return false; if (++n > 50) return true; }
  }
  return n > 0;
}

/** A feature's geometry as parts: points, line parts, area rings (outer first, then holes; closing point dropped). */
function featureParts(g) {
  const out = [];
  if (!g) return out;
  if (g.t === 'pt') out.push({ kind: 'pt', pts: [g.c] });
  else if (g.t === 'ln') { for (const part of g.c) if (part.length >= 2) out.push({ kind: 'ln', pts: part }); }
  else for (const poly of g.c) poly.forEach((ring, i) => { const r = ring.slice(); const a = r[0], b = r[r.length - 1]; if (r.length > 1 && a[0] === b[0] && a[1] === b[1]) r.pop(); if (r.length >= 3) out.push({ kind: 'pg', pts: r, hole: i > 0 }); });
  return out;
}

const blockNameFor = (layerName) => 'GIS_' + clean(layerName).replace(/\s+/g, '_').slice(0, 200);

export function planImport(sources, options = {}) {
  const opts = { ...defaultOptions(sources), ...options, shift: { x: 0, y: 0, ...(options.shift || {}) } };
  const notes = [], items = [], layers = new Map(), blocks = new Map();
  const counts = { points: 0, lines: 0, areas: 0, rings: 0, skipped: 0, zDropped: 0 };
  const bounds = { minX: Infinity, minY: Infinity, maxX: -Infinity, maxY: -Infinity };
  let needTarget = false;
  const wanted = opts.fields ? new Set(opts.fields) : null;
  const mode = ['none', 'xdata', 'block', 'both'].includes(opts.attrs) ? opts.attrs : 'xdata';
  const toXd = mode === 'xdata' || mode === 'both', toBlock = mode === 'block' || mode === 'both';

  for (const source of sources) {
    for (const n of source.notes || []) notes.push(n);
    const mp = mapperFor(source, opts, notes);
    if (!mp) continue;
    if (mp.needTarget) { needTarget = true; continue; }
    const k = opts.scale, dx = opts.shift.x, dy = opts.shift.y;
    for (const layer of source.layers) {
      const names = (layer.fields || []).map((f) => (typeof f === 'string' ? f : f.name)).filter((n) => !wanted || wanted.has(n));
      if (layer.hasZ) counts.zDropped++;
      const base = clean(layer.name) || 'GIS';
      let overflow = false;
      for (const ft of layer.features || []) {
        const parts = featureParts(ft.g);
        if (!parts.length) { counts.skipped++; continue; }
        const p = ft.p || {};
        let lname;
        if (opts.layerBy) {
          const raw = textOf(p[opts.layerBy]).trim();
          lname = clean(opts.prefix + (raw || t('gisimp.blank')));
          if (!layers.has(lname) && layers.size >= MAX_LAYERS) { lname = clean(opts.prefix + base); overflow = true; }
        } else lname = clean(opts.prefix + base);
        if (!lname) lname = '0';
        if (!layers.has(lname)) layers.set(lname, 0);
        layers.set(lname, layers.get(lname) + 1);
        const values = names.map((n) => [n, p[n]]);
        let xd = null;
        if (toXd && values.length) {
          const rows = [[1000, ('layer=' + layer.name).slice(0, MAX_XD)]];
          for (const [n, v] of values) if (v != null && v !== '') rows.push([1000, (n + '=' + textOf(v)).slice(0, MAX_XD)]);
          xd = { [XD_APP]: rows };
        }
        const bname = toBlock && names.length ? blockNameFor(layer.name) : null;
        if (bname && !blocks.has(bname)) blocks.set(bname, { name: bname, fields: names, tags: uniqueTags(names), layer: lname });
        const attrs = bname ? Object.fromEntries(blocks.get(bname).tags.map((tag, i) => [tag, textOf(p[names[i]])])) : null;
        let counted = false;
        for (const part of parts) {
          const pts = part.pts.map((q) => { const [x, y] = mp.fn(q[0], q[1]); return { x: x * k + dx, y: y * k + dy }; });
          if (pts.some((q) => !Number.isFinite(q.x) || !Number.isFinite(q.y))) { counts.skipped++; continue; }
          for (const q of pts) { if (q.x < bounds.minX) bounds.minX = q.x; if (q.x > bounds.maxX) bounds.maxX = q.x; if (q.y < bounds.minY) bounds.minY = q.y; if (q.y > bounds.maxY) bounds.maxY = q.y; }
          if (part.kind === 'pt') {
            counts.points++;
            if (bname) items.push({ type: 'insert', layer: lname, block: bname, x: pts[0].x, y: pts[0].y, sx: 1, sy: 1, rot: 0, attrs, ...(xd ? { xd } : {}) });
            else items.push({ type: 'point', layer: lname, x: pts[0].x, y: pts[0].y, ...(xd ? { xd } : {}) });
          } else {
            if (part.kind === 'ln') counts.lines++; else { counts.rings++; if (!counted) { counts.areas++; counted = true; } }
            items.push({ type: 'poly', layer: lname, pts: pts.map((q) => ({ x: q.x, y: q.y, b: 0 })), closed: part.kind === 'pg', ...(xd ? { xd } : {}) });
            if (bname && !part.hole && (part.kind === 'ln' || pts.length)) {
              const c = part.kind === 'ln' ? pts[0] : { x: pts.reduce((s, q) => s + q.x, 0) / pts.length, y: pts.reduce((s, q) => s + q.y, 0) / pts.length };
              items.push({ type: 'insert', layer: lname, block: bname, x: c.x, y: c.y, sx: 1, sy: 1, rot: 0, attrs });
            }
          }
        }
      }
      if (overflow) notes.push(t('gisimp.layers.cap', { n: MAX_LAYERS }));
    }
  }
  const have = Number.isFinite(bounds.minX);
  const size = have ? Math.max(bounds.maxX - bounds.minX, bounds.maxY - bounds.minY) : 0;
  const mark = opts.markSize > 0 ? opts.markSize : size > 0 ? size / 200 : 1;
  for (const b of blocks.values()) b.mark = mark;
  if (counts.zDropped) notes.push(t('gisimp.z.dropped'));
  if (counts.skipped) notes.push(t('gisimp.skipped', { n: counts.skipped }));
  return { items, layers, blocks: [...blocks.values()], counts, notes, needTarget, bounds: have ? bounds : null, options: opts };
}

function uniqueTags(names) {
  const used = new Set(), out = [];
  for (const n of names) {
    let tag = normTag(String(n).replace(/[^A-Za-z0-9_]+/g, '_')) || 'FIELD', k = 2;
    const stem = tag;
    while (used.has(tag)) tag = stem + '_' + k++;
    used.add(tag); out.push(tag);
  }
  return out;
}

// ---------------------------------------------------------------------------- applying

/** One doc.change: the layers, the attribute blocks, every object. */
export function applyImport(doc, plan, label = 'GISIMPORT') {
  if (!plan.items.length) return { added: 0, layers: 0, blocks: 0 };
  let added = 0;
  doc.change(label, () => {
    for (const name of plan.layers.keys()) if (!doc.layers.has(name)) doc.addLayer({ name });
    for (const b of plan.blocks) {
      const h = b.mark / 2;
      const defs = b.tags.map((tag, i) => attdef({ x: 0, y: -b.mark * 0.2 * (i + 1), h: Math.max(b.mark * 0.2, 1e-6), layer: b.layer }, { tag, prompt: b.fields[i], def: '', invisible: true }));
      doc.defineBlock({ name: b.name, base: { x: 0, y: 0 }, entities: [
        { type: 'line', layer: '0', color: null, x1: -h, y1: 0, x2: h, y2: 0 },
        { type: 'line', layer: '0', color: null, x1: 0, y1: -h, x2: 0, y2: h },
      ], attdefs: defs });
    }
    for (const e of plan.items) { doc.add(e); added++; }
  });
  return { added, layers: plan.layers.size, blocks: plan.blocks.length };
}

export function runImport(doc, sources, options = {}) {
  const plan = planImport(sources, { ...defaultOptions(sources, doc), ...options });
  const r = plan.needTarget ? { added: 0, layers: 0, blocks: 0 } : applyImport(doc, plan);
  return { plan, ...r };
}

