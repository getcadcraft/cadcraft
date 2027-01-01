/* SPDX-License-Identifier: Apache-2.0 */
/**
 * dwg-save.js — a CadCraft drawing → DWG through cc-dwg's writer (`dwg/write.js`, the same library that reads DWG here).
 * No DOM: bin/test-cadcraft.mjs runs it in Node and reads the files back with three other programs' readers.
 *
 *   saveDwg(doc, { version = '2000', created }) → { bytes: Uint8Array, report: { version, notes[], counts{}, top{} } }
 *   DWG_VERSIONS   [{ key: '2018', code: 'AC1032' }, …] — what Save as offers, newest first (label: t('dwg.version', {v: key}))
 *
 * What goes in as itself: lines, arcs, circles, ellipses, points, polylines with their arcs (bulges), text (one line
 * → TEXT with its alignment and width; several lines or a wrap width → MTEXT), colours (by layer, by block, the 255
 * standard ones; true colours from AutoCAD 2004 on), layers with their colour and on / frozen / locked / plot state,
 * units (INSUNITS, MEASUREMENT) and the length format (LUNITS / LUPREC), blocks with their base point and attribute
 * definitions, block references with scale, rotation and attribute values, solid and patterned hatches (the pattern's
 * own lines, as CadCraft draws them), **dimensions** as real DIMENSION objects (their measured points, text position,
 * text override and this dimension's own settings as AutoCAD's per-dimension overrides; the block that draws them is
 * written too, as every DWG carries one), **sheets** (each layout with its paper and its viewports), named views (the
 * VIEW table), **multileaders** as MULTILEADER (one leader line + text) and the 3D model (model3d.js).
 * What changes (each said in report.notes): true colours → the nearest standard colour in AutoCAD 2000 files;
 * text width factor on multi-line text → 1; a named view of a
 * sheet is kept as a paper-space view (DWG does not say which sheet).
 */

import { limitsOf } from './limits.js';   // 0.8 D8.2
import { ocsAxes } from './ocs.js';   // MW.280
import { writeDwg } from './dwg/write.js';
import { saveSourceDwg } from './dwg-lock-save.js';
import { unitCode } from './dxf.js';
import { nearestAci } from './doc.js';
import { richOf } from './mtext.js';
import { oleForDxf, oleFrame, oleCorners, fromB64, toB64 } from './ole.js';
import { solidsForDwg, itemsForDwg } from './acis-cad.js';
import { valid as splineValid, fitSpline } from './spline.js';
import { standardSt, currentName } from './dimstyles.js';
import { textLayout, entityBounds, emptyBounds, validBounds, mApply, mRotate, mTranslate, txEntity, insertMatrix, explodeEntity, attdefHidden, vpDcsCentre } from './geom.js';
import { worldAttribs, oneLine, mlOut, mlMark } from './attrs.js';
import { dimGeometry, dimMeasure, dimTextPoint, hasTextPoint, dimLinePoints, DIM_DEFAULTS } from './dims.js';
import { PATTERNS, patternFamilies } from './hatch.js';
import { gradOf, toRecord } from './hatch-gradient.js';   // ORS.7: gradient fills
import { clipXdata } from './vpclip.js';   // ORS.16: a clipped viewport's outline
import { adjXdata } from './viewport-adjust.js';
import { layerRows } from './layer-xdata.js';   // MW.1344
import { vp3dXdata, viewDirectionOf, renderModeOf } from './viewport3d.js';   // MW.504: a viewport's 3D view and style   // MW.87: a viewport's brightness, contrast, fade, saturation and hue
import { leaderGeometry, leaderStyle, landing, leaderLines, blockPlace } from './leader.js';   // ORS.15: + several leader lines, block content
import { patternOf } from './linetypes.js';
import { isXrefRoot, ifcRecord } from './xref.js';
import { XLINK_PREFIX, xlinkHeader } from './xlink-file.js';   // FX.862
import { forFile, PARAM_BLOCK } from './gcons.js';
import { forFile3d, M3D_BLOCK, M3D_SOLID } from './model3d.js';
import { ucsAxes } from './ucs.js';
import { t } from './i18n.js';
import { vportRecords } from './dwg-vports.js';
import { gridItem } from './gridspec.js';
import { sheetViewItems } from './viewstate.js';   // ORS2.13
import { trWord, propsXdata, varsOf, dstyleItems, dstyleMap, stFromCodes, ccDimItems, styleAnnoXdata } from './dwg-props.js';
import { leaderFrame, fcfDstyle } from './fcf.js';   // MW.1342
import { payloadStrings, STYLE_BLOCK, styleSheetName } from './plotstyle.js';
import { layoutPlotFields, namedForFile } from './pagesetup.js';   // 0.12 ORS3.1
import { usesNamedStyles } from './stb.js';   // 0.12 ORS3.2
import { kindLayersPayload, KIND_LAYERS_BLOCK } from './kind-layers.js';   // MW.71
import { payload as mlStylesPayload, BLOCK as MLSTYLES_BLOCK } from './mleaderstyle.js';   // MW.1204
import { guidesPayload, GUIDES_BLOCK } from './guides-file.js';   // VX.1
import { materialsPayload, MATERIALS_BLOCK } from './materials.js';   // MW.1670
import { notesPayload, BLOCK as REVNOTES_BLOCK } from './reviewnotes.js';   // MW.1338
import { blendPayload, BLEND_BLOCK } from './blend-file.js';   // VX.6
import { addonDataPayload, ADDONDATA_BLOCK } from './addondata-file.js';   // VX.8
import { standardsPayload, STANDARDS_BLOCK } from './standards-file.js';   // MW.240
import { sessionPayload, SESSION_BLOCK } from './session-file.js';   // FX.840
import { addonsPayload, ADDONS_BLOCK } from './addons-file.js';   // 0.8 AL.6
import { laserPayload, laserFromPayload, isLaserBlock, LASER_BLOCK } from './laser-file.js';   // 0.7 SU.772: the Laser panel's settings, block CADCRAFT_LASER
import { bparamsPayload, BPARAMS_BLOCK } from './blockparams-file.js';   // 0.11 SU.1804 (cad-11): block parameters, block CADCRAFT_BPARAMS
import { classesPayload, CLASSES_BLOCK } from './classes-file.js';   // 0.8 SU.912: classes, design layers, viewport class overrides, block CADCRAFT_CLASSES
import { selsetsPayload, SELSETS_BLOCK } from './selsets-file.js';   // MW.190: block CADCRAFT_SELECTION
import { tablesPayload, TABLES_BLOCK } from './tables-file.js';   // ORS.1 / ORS.22: block CADCRAFT_TABLES
import { dwgTableEntity } from './tables-cad.js';   // ORS.1: a table → a real table object
import { geoPayload, GEO_BLOCK, dwgGeoObjects } from './geodwg.js';
import { dynSave } from './dyn-blocks.js';
import { bookOf } from './book-color.js';   // FX.860
import { picturePlacement, pictureKey } from './pictures.js';
import { pdfPlacement, underlayFields } from './pdfmodel.js';   // PDF underlays (0.7 D7.24)
import { clipPoly, filterOf } from './xclip.js';
import { assocSave } from './dwg-assoc.js';   // s-3255
import { linkXrec } from './xrec.js';   // s-3210
import { keptEntity, keptDimension, keptLeader, linkMleaderLabels, restoreXrecords } from './dwg-keep.js';   // 0.6.1 FIX-061-SPLINE-MLEADER
import { dimModelFields, dimxItems } from './dims-file.js';   // ORS.6: ordinate, arc length and jogged dimensions; a dimension's extras
import { toFile, flatten } from './wipeout.js';   // MW.337
import { ticker, yieldToPage } from './slices.js';   // 0.11 PERF.30: saveDwgAsync

/** s-3341: a DWG spline holds control points or fit points, not both. A closed fit spline goes out by its control points (other
 *  programs draw the same curve), with its fit points beside them for CadCraft. An object's extra data is limited to 16 KB. */
function closedFitXdata(e) {
  if (!e.closed || !e.fit) return {};
  const text = e.fit.map((p) => p.x + ',' + p.y).join(';');
  if (text.length > 12000) return {};
  const rows = [];
  for (let i = 0; i < text.length; i += 240) rows.push([1000, 'CCFIT:' + text.slice(i, i + 240)]);
  return { xdata: { CADCRAFT: rows } };
}

/** An OLE block a DWG gave (frame + label, its data saying where it sits): its references go back into a DWG as OLE2FRAME. */
/** (FX.613: what a drawn metafile adds to the block, `mf`, only shows the object; it is not written.) */
function asOleObject(block) {
  const fr = oleFrame(block);
  return !!fr?.ole.dwg && fr.pts.length === 4 && block.entities.every((e) => e === fr || e.mf || (e.type === 'text' && e.layer === '0')) && block.entities.filter((e) => !e.mf).length <= 2 && !!oleCorners(fromB64(fr.ole.data));
}

/** The versions Save as offers (newest first). The writer does all six; 2000 opens in every program. */
export const DWG_VERSIONS = Object.freeze([
  { key: '2018', code: 'AC1032' },
  { key: '2013', code: 'AC1027' },
  { key: '2010', code: 'AC1024' },
  { key: '2007', code: 'AC1021' },
  { key: '2004', code: 'AC1018' },
  { key: '2000', code: 'AC1015' },
]);
/** A version key ('2018'), a code ('AC1032') or a release name ('R2018') → the key, else null. */
export function dwgVersionKey(v) {
  const s = String(v ?? '').toUpperCase().replace(/^R/, '');
  const hit = DWG_VERSIONS.find((x) => x.key === s || x.code === s);
  return hit ? hit.key : null;
}

const IMPERIAL = new Set(['inches', 'feet', 'ussurveyfeet', 'miles', 'microinches', 'mils', 'yards']);
const H_ALIGN = { left: 0, center: 1, right: 2 }, V_ALIGN = { baseline: 0, bottom: 1, middle: 2, top: 3 };
const ROW = { top: 0, middle: 1, bottom: 2 }, COL = { left: 0, center: 1, right: 2 };
const DIM_TYPE = { linear: 0, aligned: 1, diameter: 3, radius: 4, angular: 5 };
const ISLAND = { normal: 0, outer: 1, ignore: 2 };
const P = (x, y, z = 0) => ({ x, y, z });
// A block reference seen edge-on (a 3D insert flattened to the plane) has a scale factor of zero, or next to zero. AutoCAD
// refuses the whole drawing for one such INSERT ("Drawing file is not valid" — found with AutoCAD 2027), so it is
// saved with the smallest factor AutoCAD takes: the block still draws as a line.
const INS_MIN = 1e-9;
const insScale = (v) => (!Number.isFinite(v) ? 1 : Math.abs(v) >= INS_MIN ? v : v < 0 ? -INS_MIN : INS_MIN);

/**
 * modelOnly: return the cc-dwg model instead of writing it ({ model, counts }) — dxf2000.js writes it as an R2000 DXF;
 * explodeLeaders: multileaders as their parts (R2000 DXF has no MULTILEADER).
 */
export function saveDwg(doc, opts = {}) {
  const g = saveSteps(doc, opts);
  for (let r = g.next(); ; ) {
    if (r.done) return r.value;
    r = g.next(r.value && r.value.write ? writeDwg(r.value.write, r.value.opts) : undefined);
  }
}
/**
 * 0.11 PERF.30 (perf-finish-11): saveDwg without holding the page: the cc-dwg model is built here in slices (slices.js), then written by
 * writeDwg in a module Worker (dwg-write-async.js; on this thread when there is no worker). Same bytes and report as saveDwg.
 * Not for modelOnly (dxf2000.js keeps calling saveDwg).
 */
let lastSaveTiming = null;
/** The phases of the last saveDwgAsync (ms): buildCpuMs / buildWallMs (the model, in slices), writeWallMs (the worker), tailCpuMs (the report). */
export function saveDwgTiming() { return lastSaveTiming; }
export async function saveDwgAsync(doc, opts = {}, { budget = 40, ...wopts } = {}) {   // wopts: writeDwgAsync's own (tests: test, writeMs, silentMs)
  const { writeDwgAsync } = await import('./dwg-write-async.js');
  const g = saveSteps(doc, opts);
  const tm = { t0: performance.now(), buildCpuMs: 0, slices: 0 };
  lastSaveTiming = tm;
  let t = performance.now();
  await yieldToPage();
  t = performance.now();
  for (let r = g.next(); ; ) {
    if (r.done) { tm.tailCpuMs = performance.now() - t; tm.wallMs = performance.now() - tm.t0; return r.value; }
    if (r.value && r.value.write) {
      tm.buildCpuMs += performance.now() - t; tm.buildWallMs = performance.now() - tm.t0;
      const w0 = performance.now(); const res = await writeDwgAsync(r.value.write, r.value.opts, { consume: true, ...wopts }); tm.writeWallMs = performance.now() - w0;
      t = performance.now(); r = g.next(res); continue;
    }
    if (performance.now() - t > budget) { tm.buildCpuMs += performance.now() - t; tm.slices++; await yieldToPage(); t = performance.now(); }
    r = g.next();
  }
}

function* saveSteps(doc, { version = '2000', created = new Date(), modelOnly = false, explodeLeaders = false, keepLinkData = false } = {}) {
  let xlinkN = 0;   // FX.862: autosave's copy also holds a loaded link's objects (xlink-file.js)
  const tick = ticker(64);
  const vkey = dwgVersionKey(version) || '2000';
  const code = DWG_VERSIONS.find((x) => x.key === vkey).code;
  if (code === 'AC1032' && !modelOnly && !keepLinkData && !explodeLeaders) {
    const bytes = saveSourceDwg(doc);
    if (bytes) return { bytes, report: { version: code, notes: [], counts: {}, top: {} } };
  }
  const counts = {};
  const note = (k, n = 1) => { counts[k] = (counts[k] || 0) + n; };
  const color = (c, from) => {
    if (c === null || c === undefined) return { index: 256 };
    if (typeof c !== 'string') return { index: c };
    note('truecolor');
    const out = { rgb: parseInt(c.slice(1), 16) & 0xffffff, index: nearestAci(c) };   // + the index older programs show
    const b = from && bookOf({ color: c, bookColor: from.bookColor });   // FX.860: a color book's names go with its color
    if (b) { out.name = b.name; if (b.book) out.book = b.book; if (vkey === '2000' && !modelOnly) note('book2000'); }
    return out;
  };

  // linetypes and lineweights (0.4 C8): DWG keeps lineweights in 1/100 mm (-1 by layer, -2 by block, -3 default)
  const lw100 = (w, absent) => (w === undefined || w === null ? absent : w < 0 ? w : Math.round(w * 100));
  const usedLt = new Set(), ltHandles = new Map();   // ltHandles: a source handle for the linetypes VP.3 names by handle
  const ltOf = (n) => { if (n && !/^(bylayer|byblock|continuous)$/i.test(n)) usedLt.add(n); return n || 'ByLayer'; };
  const layers = [...doc.layers.values()].map((l) => ({ ...(l.pstyle ? { plotStyleName: l.pstyle } : {}), ...(l.mat ? { materialName: l.mat } : {}), name: l.name, color: color(l.color || 7, l), off: !l.on, frozen: !!l.frozen, locked: !!l.locked, plot: l.plot !== false, frozenInNewViewports: !!l.newVpFrozen,
    linetype: ltOf(l.linetype || 'Continuous'), lineweight: lw100(l.lineweight, -3) }));

  // Blocks to write: every named one, and unnamed ones a reference uses (dimension blocks are made fresh below).
  const everything = [...doc.everyEntity(), ...[...doc.blocks.values()].flatMap((b) => b.entities)];
  // 0.6.1: a multileader kept as it came (dwg-keep.js) is written as itself, so the unnamed block it opened as is not needed
  const keptOk = (e) => !modelOnly && !!e._dwg && !!(e.dim ? keptDimension(e) : keptEntity(e, {}));
  const insertUsed = new Set(everything.filter((e) => e.type === 'insert' && !keptOk(e)).map((e) => e.block));
  for (const e of everything) if (e.dim || e.type === 'dim') for (const x of doc.blocks.get(e.block)?.entities || []) if (x.dim) insertUsed.add(x.block);   // #94: in another's picture it stays a block
  const blocks = [];
  // dynamic blocks (dyn-blocks.js, 0.5 DB.2): their records, every file entity and the file's objects go back as they came
  const ds = modelOnly ? null : dynSave(doc);
  const dynRecords = [];
  const vpOverrides = [];   // VP.3: [{ h (the viewport's handle here), lov }]
  const clipObjects = [];   // WL.16: each clipped reference's dictionaries and SPATIAL_FILTER
  // pictures (0.5 WL.14, pictures.js): each reference to a picture block is an IMAGE; one IMAGEDEF per file
  const picDefs = new Map(), picObjects = [];
  const tableObjects = [];   // ORS.1: the table style objects of the tables written (tables-cad.js)
  const picDef = (file, size) => {
    const k = pictureKey(file) || 'image';
    if (!picDefs.has(k)) { const h = 'CC' + (0x7A000000 + picDefs.size).toString(16).toUpperCase(); picDefs.set(k, h); picObjects.push({ handle: h, type: 'IMAGEDEF', fileName: String(file || 'image'), size, loaded: true, classVersion: 0, resUnits: 0, pixelSize: { x: 1, y: 1 } }); }
    return picDefs.get(k);
  };
  // PDF underlays (0.7 D7.24): each reference to an underlay block is a PDFUNDERLAY; one PDFDEFINITION per file and page
  const pdfDefs = new Map(), pdfObjects = [];
  const pdfDef = (file, page) => {
    const k = pictureKey(file) + '|' + page;
    if (!pdfDefs.has(k)) { const h = 'CC' + (0x7B000000 + pdfDefs.size).toString(16).toUpperCase(); pdfDefs.set(k, h); pdfObjects.push({ handle: h, type: 'PDFDEFINITION', file: String(file || 'pdf'), page: String(page) }); }
    return pdfDefs.get(k);
  };
  if (ds?.dropped) note('dynDropped', ds.dropped);
  let dimN = 0, inPicture = false;   // inPicture: writing what a dimension's own block shows
  let frameN = 0;   // MW.1342: one tag for each leader-and-frame pair
  const docBlockNames = new Set([...(doc.blocks?.keys?.() || [])].map((n) => String(n).toUpperCase()));

  const xrecs = new Map();   // s-3210: model entity → the data records it carries
  const assoc = modelOnly ? null : assocSave([...doc.model.values(), ...(doc.layouts || []).flatMap((L) => [...(L.entities?.values() || [])])], code, [doc.model.values(), ...(doc.layouts || []).map((L) => L.entities?.values() || []), ...[...doc.blocks.values()].map((b) => b.entities)]);   // s-3255 (dwg-assoc.js)
  const xrecordObjects = [];
  let xrecordId = 0x79000000;
  const xrecordHandle = () => 'CC' + (xrecordId++).toString(16).toUpperCase();

  /** One CadCraft entity → cc-dwg model entities (most give one). */
  function conv(e) {
    const out = conv0(e);
    assoc?.apply(e, out);   // first: it can give the written object its source handle, which the records' owner chain must name
    if (!modelOnly && e._dwgXrecords && out.length === 1) restoreXrecords(out[0], e._dwgXrecords, xrecordObjects, xrecordHandle);
    // the Properties panel's fields without a place of their own (material, hyperlink, annotative, hatch background; dwg-props.js)
    const x = propsXdata(e, { r12: vkey === '2000' });   // R2000 has no transparency: CADCRAFT keeps it (CCTR)
    if (out.length && Object.keys(x).length) out[0].xdata = { ...(out[0].xdata || {}), ...mergeCc(out[0].xdata, x) };
    if (typeof e.mat === 'string' && e.mat) note('material');
    if (!modelOnly && out.length && e.xrec) xrecs.set(out[0], e.xrec);
    if (out.length && !Object.prototype.hasOwnProperty.call(out[0], 'ccSrc')) Object.defineProperty(out[0], 'ccSrc', { value: e, enumerable: false });   // FX.240: dxf2000.js keeps or gives its handle (hidden from every other writer)
    return out;
  }
  function conv0(e) {
    const tr = vkey === '2000' ? undefined : trWord(e.tr);
    if (vkey === '2000' && e.tr !== undefined && e.tr !== null) note('tr2000');
    const base = { layer: e.layer || '0', color: color(e.color, e), linetype: ltOf(e.lt), lineweight: lw100(e.lw, -1), ...(e.lts > 0 && e.lts !== 1 ? { ltscale: e.lts } : {}),
      ...(tr !== undefined ? { transparency: tr } : {}), ...(e.th ? { thickness: e.th } : {}) };
    const z = Number.isFinite(e.z) ? e.z : 0;
    const xt = Array.isArray(e.ext) ? { extrusion: { x: e.ext[0], y: e.ext[1], z: e.ext[2] } } : {};   // MW.280: the plane a circle, arc, polyline or text was drawn on
    if (!modelOnly && e._dwg && !e.tol) {   // 0.6.1: a SPLINE / MULTILEADER not edited since it was opened goes back as it came (dwg-keep.js)
      const k = keptEntity(e, base);
      if (k) { note(k.type === 'SPLINE' ? 'keptSpline' : 'keptMleader'); return [k]; }
    }
    if (e.proxy && !modelOnly) note('proxy');   // MW.513: written as the block of its picture
    switch (e.type) {
      case 'line': return [{ ...base, type: 'LINE', start: P(e.x1, e.y1, Number.isFinite(e.z1) ? e.z1 : 0), end: P(e.x2, e.y2, Number.isFinite(e.z2) ? e.z2 : 0) }];
      case 'circle': return [{ ...base, type: 'CIRCLE', center: P(e.cx, e.cy, z), radius: e.r, ...xt }];
      case 'arc': return [{ ...base, type: 'ARC', center: P(e.cx, e.cy, z), radius: e.r, startAngle: e.a0, endAngle: e.a1, ...xt }];
      case 'point': return [{ ...base, type: 'POINT', position: P(e.x, e.y, z) }];
      case 'xline': case 'ray': {   // construction lines (0.5 DR.7): as themselves, every version
        const n = Math.hypot(e.dx, e.dy);
        if (!(n > 0) || !Number.isFinite(e.x) || !Number.isFinite(e.y)) return [];
        return [{ ...base, type: e.type === 'xline' ? 'XLINE' : 'RAY', start: P(e.x, e.y, z), direction: P(e.dx / n, e.dy / n) }];
      }
      case 'poly': {
        if (e.wipeout === true && e.pts.length >= 3) {   // MW.337 (wipeout.js): a real WIPEOUT, its outline in the file's own pixel grid, kept in the draw order of the objects
          const w = toFile(flatten(e.pts, true));
          note('wipeout');
          return [{ ...base, type: 'WIPEOUT', classVersion: 0, insert: P(w.insert.x, w.insert.y, z), u: P(w.u.x, w.u.y, 0), v: P(w.v.x, w.v.y, 0), size: w.size, displayFlags: 7, clipping: true, clipType: 2, clip: w.clip, brightness: 50, contrast: 50, fade: 0, clipMode: false }];
        }
        // widths (P.7): one global width, or per segment (start / end) when any vertex has its own
        const each = e.pts.some((p) => Number.isFinite(p.sw) || Number.isFinite(p.ew)), g = Number.isFinite(e.w) && e.w > 0 ? e.w : 0;
        const vertices = e.pts.map((p) => ({ x: p.x, y: p.y, bulge: p.b || 0, ...(each ? { startWidth: Number.isFinite(p.sw) ? p.sw : g, endWidth: Number.isFinite(p.ew) ? p.ew : g } : {}) }));
        // PLINEGEN: CadCraft draws a pattern on along the whole polyline unless the file said otherwise (lgen false)
        return [{ ...base, type: 'LWPOLYLINE', vertices, closed: !!e.closed, plinegen: e.lgen !== false, ...(g && !each ? { constantWidth: g } : {}), ...(z ? { elevation: z } : {}), ...xt }];
      }
      case 'spline': {   // a real spline (0.7 D7.10): fit data only for an open one (cc-dwg works the curve out from it as the other programs do), else its control points
        if (!splineValid(e)) return [];
        // fit data alone only when the control points really are the ones those fit points give (an entity edited by its control points has dropped them)
        const fitOnly = !!e.fit && !e.closed && !e.periodic && e.fit.length >= 2 && (() => {
          const n = fitSpline(e.fit, { st: e.st, et: e.et, degree: e.degree }), tol = 1e-7 * Math.max(1, ...e.ctrl.map((p) => Math.abs(p.x) + Math.abs(p.y)));
          return !!n && n.ctrl.length === e.ctrl.length && n.ctrl.every((p, i) => Math.hypot(p.x - e.ctrl[i].x, p.y - e.ctrl[i].y) <= tol);
        })();
        const w = e.weights;
        return [{ ...base, type: 'SPLINE', degree: e.degree, flags: (e.closed ? 1 : 0) | (e.periodic ? 2 : 0) | (w ? 4 : 0) | 8, knots: e.knots, weights: w || undefined,
          control: e.ctrl.map((p, i) => ({ ...P(p.x, p.y, z), ...(w ? { w: w[i] } : {}) })), fit: (fitOnly || !e.fit ? e.fit || [] : []).map((p) => P(p.x, p.y, z)),
          startTangent: e.st ? P(e.st.x, e.st.y, 0) : P(0, 0, 0), endTangent: e.et ? P(e.et.x, e.et.y, 0) : P(0, 0, 0), ...(fitOnly ? { controlComputed: true } : {}), ...closedFitXdata(e) }];
      }
      case 'ellipse': return [{ ...base, type: 'ELLIPSE', center: P(e.cx, e.cy, z), majorAxis: P(e.mx, e.my), ratio: e.ratio, startParam: e.t0, endParam: e.t1 }];
      case 'text': return [{ ...text(e, base), ...(e.ext && !(e.ww > 0) ? xt : {}) }];
      case 'hatch': return e.wipe ? [] : hatch(e, base);   // a dimension's text background: DIMTFILL says it (the reader draws it)
      case 'insert': {
        const blk = doc.blocks.get(e.block);
        if (e.dim && blk && !modelOnly && !inPicture) { const k = keptDimension(e); if (k) return dimensionAsRead(e, k, blk, base); note('dimBlock'); }   // #94
        const tbl = !modelOnly && blk ? dwgTableEntity(doc, e, tableObjects) : null;   // ORS.1: a table goes out as a real table object (DXF 2000: a reference + CadCraft's record)
        if (tbl) { note('table'); return [{ ...base, ...tbl, insert: P(e.x, e.y, z) }]; }
        const ole = blk ? oleForDxf(e, blk, mApply, insertMatrix) : null;   // an OLE object from a DXF (0.7 D7.23)
        if (ole && modelOnly) { note('ole'); return [{ ...base, type: 'OLE2FRAME', dxfOle: ole }]; }   // DXF 2000 writes it as an OLE2FRAME again
        if (ole && asOleObject(blk)) {   // read from a DWG: written back as the object, where this reference puts it (moved, turned, copied; an erased one is not written)
          note('ole');
          return [{ ...base, ...(ole.dwg.acad ? { xdata: { ...(base.xdata || {}), ACAD: ole.dwg.acad } } : {}), type: 'OLE2FRAME', flags: ole.dwg.flags, mode: ole.dwg.mode, lockAspect: ole.dwg.lock | 0, data: toB64(ole.data) }];   // the OLE's ACAD xdata goes back (plot quality)
        }
        if (ole) note('oleFrame');   // an object that came from a DXF (or a block with more drawn in it) is saved as its frame
        const pic = blk ? picturePlacement(e, blk) : null;
        if (pic) {   // a picture: IMAGE (+ its IMAGEDEF), clipped to its frame when it has a clip
          note('picture');   // MW.87: brightness, contrast in the IMAGE; saturation and hue (no DWG field) in CADCRAFT's xdata
          return [{ ...base, type: 'IMAGE', insert: P(pic.insert.x, pic.insert.y, z), u: P(pic.u.x, pic.u.y), v: P(pic.v.x, pic.v.y), size: pic.size, def: picDef(pic.file, pic.size),
            displayFlags: (pic.layer?.hidden ? 6 : 7) | (pic.transparent ? 8 : 0), brightness: pic.brightness ?? 50, contrast: pic.contrast ?? 50, fade: pic.fade | 0,
            ...(pic.saturation !== undefined || pic.hue !== undefined || pic.layer ? { xdata: { CADCRAFT: [...(pic.saturation !== undefined || pic.hue !== undefined ? [[1000, 'CCADJ:sat=' + (pic.saturation ?? 100) + ';hue=' + (pic.hue ?? 0)]] : []), ...(pic.layer ? layerRows(pic.layer, pic.fade) : [])] } } : {}), ...(pic.clip ? { clipping: true, clipType: 2, clip: pic.clip } : { clipping: false, clip: [] }) }];
        }
        const pdfp = blk ? pdfPlacement(e, blk) : null;
        if (pdfp) {   // a PDF underlay: PDFUNDERLAY (+ its PDFDEFINITION)
          note('pdf');
          return [{ ...base, type: 'PDFUNDERLAY', definition: pdfDef(pdfp.file, pdfp.page), ...underlayFields(pdfp, z) }];
        }
        const atts = blk && e.attrs && Object.keys(e.attrs).length ? worldAttribs(e, blk) : [];
        // a dynamic block reference: its handle and representation data (a copied one gets its own; a switched state is
        // written into it — dyn-blocks.js)
        const dr = e.dyn && ds ? ds.ref(e) : null;
        // a clipped reference (XCLIP, WL.16): xdict → ACAD_FILTER → SPATIAL → SPATIAL_FILTER (DXF 2000 writes it from `xclip`)
        const cp = clipPoly(e, true), cpOff = !!e.clip?.off;   // FX.782: a clip that is switched off is written back switched off
        let clipRef = null;
        if (cp && modelOnly) clipRef = { xclip: { pts: cp, off: cpOff } };
        else if (cp && dr?.extDict) note('clipDyn');
        else if (cp) {
          const fh = () => 'CC' + (0x7F000000 + clipObjects.length).toString(16).toUpperCase() + 'X';
          const ih = dr?.handle || fh() + 'I';
          const xd = fh(); clipObjects.push(null);
          const d2 = fh(); clipObjects.push(null);
          const sf = fh(); clipObjects.push(null);
          clipObjects.splice(clipObjects.length - 3, 3,
            { handle: xd, owner: ih, reactors: [ih], type: 'DICTIONARY', entries: { ACAD_FILTER: d2 }, hardOwner: 1, cloning: 1 },
            { handle: d2, owner: xd, reactors: [xd], type: 'DICTIONARY', entries: { SPATIAL: sf }, hardOwner: 1, cloning: 1 },
            { ...filterOf({ pts: cp, off: cpOff }), handle: sf, owner: d2, reactors: [d2] });
          clipRef = { handle: ih, extDict: xd };
        }
        return [{
          ...base, type: 'INSERT', block: e.block, insert: P(e.x, e.y, z), scale: { x: insScale(e.sx ?? 1), y: insScale(e.sy ?? 1), z: insScale(Number.isFinite(e.sz) && e.sz !== 0 ? e.sz : 1) }, rotation: e.rot || 0,
          // an attribute its visibility state hides (FIX-061-DYN-ATTRS): the object flagged invisible, as AutoCAD keeps it, while
          // the block stays dynamic; an invisible attribute (flag 1) when the block is saved plain
          attribs: atts.map((t) => { const keep = t.hidden && !!ds?.blocks.get(e.block); return { ...textFields(t, t.ml ? mlOut(t.mt ?? t.s) : oneLine(t.s ?? '')), layer: t.layer || e.layer || '0', color: color(t.color, t), tag: t.tag, flags: t.invisible || (t.hidden && !keep) ? 1 : 0, ...(keep ? { invisible: true } : {}) }; }),
          ...(dr ? { handle: dr.handle, ...(dr.extDict ? { extDict: dr.extDict } : {}) } : {}),
          ...(clipRef || {}),
        }];
      }
      case 'dim': return dimension(e, base);
      case 'viewport': return [viewport(e, base)];
      case 'mleader': if (e.tol?.s) return leaderWithFrame(e, base); if (e.legacy && !String(e.s ?? '').trim() && !e.blk && !e.more && !(e.st?.dogleg > 0)) return leader(e, base, z); if (explodeLeaders || e.curve) { note('mleader'); return explodeEntity(e, doc.blocks).flatMap(conv); } return multileader(e, base);
      case 'tolerance': return tolerance(e, base);
      default: note('other'); return [];
    }
  }

  /** MW.1342: a feature control frame → TOLERANCE, its sizes as ACAD DSTYLE overrides (and the rest in CADCRAFT). */
  function tolerance(e, base) {
    if (!String(e.s ?? '').trim() || !Number.isFinite(e.x) || !Number.isFinite(e.y)) { note('other'); return []; }
    const rot = e.rot || 0, z = Number.isFinite(e.z) ? e.z : 0, st = e.st || {};
    const vars = varsOf({ ...DIM_DEFAULTS, ...st });
    if (st.clrd === undefined) delete vars.DIMCLRD;
    if (st.clrt === undefined) delete vars.DIMCLRT;
    const cc = ccDimItems(st);
    return [{ ...base, type: 'TOLERANCE', insert: P(e.x, e.y, z), xDirection: P(Math.cos(rot), Math.sin(rot), 0), extrusion: { x: 0, y: 0, z: 1 },
      text: String(e.s), style: dimStyleName(e.dimstyle), xdata: { ACAD: fcfDstyle(vars), ...(cc.length ? { CADCRAFT: cc } : {}) } }];
  }

  /** MW.1342: a leader that ends in a frame → the leader and a TOLERANCE, tagged alike so that they are one again when read back. */
  function leaderWithFrame(e, base) {
    const { tol, ...lead } = e;
    const tag = { CADCRAFT: [[1000, 'CCFCFLEAD:' + ++frameN]] };
    const frame = leaderFrame(e, landing(e).end);
    const out = conv({ ...lead, s: '' });
    if (out.length === 1) out[0].xdata = { ...(out[0].xdata || {}), ...mergeCc(out[0].xdata, tag) };
    const f = conv({ ...frame, layer: e.layer, color: e.color, bookColor: e.bookColor, lt: e.lt, lw: e.lw, z: e.z, ...(tol.dimstyle ? { dimstyle: tol.dimstyle } : {}) });
    if (f.length) f[0].xdata = { ...(f[0].xdata || {}), ...mergeCc(f[0].xdata, tag) };
    return [...out, ...f];
  }

  /**
   * A plain leader (LEADER's object with no words of its own: one read from a file, too) → LEADER, its arrowhead size as
   * DSTYLE overrides so that the file's dimension style cannot change it. No note is linked (annotation type 3).
   */
  function leader(e, base, z) {
    const pts = (e.pts || []).filter((p) => Number.isFinite(p.x) && Number.isFinite(p.y));
    if (pts.length < 2) { note('other'); return []; }
    const st = leaderStyle(e), kept = modelOnly ? null : keptLeader(e);   // #94: the points, hook line and box as they came; the note is linked by dwg-assoc.js
    return [{
      ...base, type: 'LEADER', vertices: pts.map((p) => P(p.x, p.y, z)), annotType: 3, pathType: e.curve ? 1 : 0, arrowhead: st.arrow !== 'NONE',
      extrusion: { x: 0, y: 0, z: 1 }, xDirection: P(1, 0, 0), style: dimStyleName(e.dimstyle),
      xdata: { ACAD: [[1000, 'DSTYLE'], [1002, '{'], [1070, 40], [1040, 1], [1070, 41], [1040, st.asz], [1002, '}']] },
      ...(kept ? { ...kept.fields, ...(sameArrow(e, kept.acad, st.asz) ? { xdata: kept.acad ? { ACAD: kept.acad } : {} } : {}) } : {}),
    }];
  }
  /** Whether the leader's own overrides, over its style as it is now, still give the arrowhead size it is drawn with. */
  function sameArrow(e, acad, asz) {
    const own = { ...dimStyleOf(e.dimstyle) }, ds = dstyleMap(acad);
    if (ds.size) stFromCodes((c) => ds.get(c), own);
    return Math.abs(own.asz * (own.scale > 0 ? own.scale : 1) - asz) <= 1e-9 * Math.max(1, asz);
  }
  /** The settings of a dimension style of the drawing, by name. */
  function dimStyleOf(n) { return !n || /^standard$/i.test(n) ? standardSt(doc) : doc.dimStyles?.get(n) || doc.current.dim; }

  /**
   * A multileader → MULTILEADER (0.4 C32 save side): one leader line (its points; the last is where the landing starts,
   * DWG's "connection"), the landing, a closed filled arrowhead (the style's default), the text as MTEXT hanging so its
   * first line's middle sits on the landing, as leader.js draws it. cc-dwg adds the Standard multileader style.
   */
  function multileader(e, base) {
    if (!Array.isArray(e.pts) || e.pts.length < 2) { note('other'); return []; }
    const st = leaderStyle(e), dir = e.dir === -1 ? -1 : 1, L = landing(e);
    const h = e.h > 0 ? e.h : st.asz;
    const txt = leaderGeometry(e).find((p) => p.type === 'text');
    const last = e.pts[e.pts.length - 1], mz = Number.isFinite(e.z) ? e.z : 0;
    const label = String(e.s ?? '').split('\n').map((l) => l.replace(/\\/g, '\\\\').replace(/\{/g, '\\{').replace(/\}/g, '\\}')).join('\\P');
    note('mleaderOut');
    const bp = txt ? null : blockPlace(e);   // ORS.15: block content → a real MULTILEADER with a block (and its attribute values)
    const bx = bp && doc.blocks.has(e.blk.name) ? { contentBlock: e.blk.name, blockLabels: Object.entries(e.blk.attrs || {}).map(([tag, v], i) => ({ attdefTag: tag, text: String(v ?? ''), index: i, width: 0 })) } : null;
    return [{
      ...base, ...(bx || {}), type: 'MULTILEADER', leaderType: 1, contentType: txt ? 2 : bx ? 1 : 0, landingEnabled: true, doglegEnabled: st.dogleg > 0, landingDistance: st.dogleg,
      arrowSize: st.asz, textLeftAttach: 2, textRightAttach: 2, scale: 1,
      context: {
        scale: 1, textHeight: h, arrowSize: st.asz, landingGap: st.gap, leftAttach: 2, rightAttach: 2, contentBase: P(L.text.x, L.text.y),
        hasText: !!txt, hasBlock: !!bx, ...(bx ? { block: { name: bx.contentBlock, location: P(bp.x, bp.y, mz), scale: P(bp.sx, bp.sx, bp.sx), rotation: 0 } } : {}),
        ...(txt ? { text: { label, location: P(txt.x, txt.y, mz), direction: P(1, 0), width: e.ww > 0 ? e.ww : 0, height: 0, lineSpacing: e.ls || 1, alignment: dir === 1 ? 1 : 3 } } : {}),
        roots: [{ connection: P(last.x, last.y, mz), direction: P(dir, 0), landingDistance: st.dogleg, lines: leaderLines(e).map((l) => ({ points: l.slice(0, -1).map((q) => P(q.x, q.y, mz)) })) }],   // ORS.15: every leader line
      },
    }];
  }

  /** TEXT / ATTRIB / ATTDEF fields of a CadCraft text (x, y = the anchor its alignment names). */
  function textFields(e, value) {
    const ha = H_ALIGN[e.ha] ?? 0, va = V_ALIGN[e.va] ?? 0;
    // aligned text: both points are the anchor (readers place it from the alignment point)
    const z = Number.isFinite(e.z) ? e.z : 0;
    return { insert: P(e.x, e.y, z), align: ha || va ? P(e.x, e.y, z) : null, height: e.h, value, rotation: e.rot || 0, widthFactor: e.wf || 1, hAlign: ha, vAlign: va,
      ...(e.style && !/^standard$/i.test(e.style) ? { style: textStyle(e.style) } : {}), ...(e.obl ? { oblique: e.obl } : {}), ...(z ? { elevation: z } : {}) };
  }

  /** One line and no wrap width → TEXT; otherwise MTEXT (AutoCAD wraps it again from the width). */
  function text(e, base) {
    const s = String(e.s ?? '');
    const rich = richOf(e);   // inline format codes kept from the file (mtext.js, 0.7 D7.17): written back as they are
    if (!rich && !s.includes('\n') && !(e.ww > 0) && !e.bgm && !assoc?.isNote(e)) return { ...base, type: 'TEXT', ...textFields(e, s) };   // a background mask needs MTEXT (WL.8)
    if (e.wf && e.wf !== 1) note('mtextwidth');
    const lay = textLayout(e);
    // MTEXT has no "baseline" attachment: hang it from the top instead, one text height above the first baseline
    let va = e.va || 'baseline', at = { x: e.x, y: e.y };
    if (!(va in ROW)) { const d = mApply(mRotate(e.rot || 0), { x: 0, y: e.h }); at = { x: e.x + d.x, y: e.y + d.y }; va = 'top'; }
    let body = rich ? e.mt : s.split('\n').map((l) => l.replace(/\\/g, '\\\\').replace(/\{/g, '\\{').replace(/\}/g, '\\}')).join('\\P');
    if (e.obl && !(rich && /^\\Q/.test(e.mt))) body = '\\Q' + +(e.obl * 180 / Math.PI).toFixed(6) + ';' + body;   // MTEXT has no oblique field: its format code (P.7)
    const r = e.rot || 0, z = Number.isFinite(e.z) ? e.z : 0;
    const oc = e.ext ? ocsAxes({ x: e.ext[0], y: e.ext[1], z: e.ext[2] }) : null;   // MW.280: MTEXT points are in the world: a tilted plane's text is laid out into it
    const wp = (x, y) => (oc ? P(x * oc.x.x + y * oc.y.x + z * oc.z.x, x * oc.x.y + y * oc.y.y + z * oc.z.y, x * oc.x.z + y * oc.y.z + z * oc.z.z) : P(x, y, z));
    return { ...base, type: 'MTEXT', insert: wp(at.x, at.y), xAxis: oc ? P(Math.cos(r) * oc.x.x + Math.sin(r) * oc.y.x, Math.cos(r) * oc.x.y + Math.sin(r) * oc.y.y, Math.cos(r) * oc.x.z + Math.sin(r) * oc.y.z) : P(Math.cos(r), Math.sin(r)), ...(oc ? { extrusion: { x: oc.z.x, y: oc.z.y, z: oc.z.z } } : {}), rotation: r, height: e.h, width: e.ww > 0 ? e.ww : 0,
      attach: ROW[va] * 3 + (COL[e.ha] ?? 0) + 1, value: body, lineSpacing: e.ls || 1, lineSpacingStyle: 1, extWidth: lay.box.w, extHeight: lay.box.h,
      ...(e.style && !/^standard$/i.test(e.style) ? { style: textStyle(e.style) } : {}), ...maskFields(e.bgm) };
  }
  /** A text's background mask (0.5 WL.8) → MTEXT's background fields: 1 = fill, + 2 = the drawing window's colour. */
  function maskFields(m) {
    if (!m || typeof m !== 'object') return {};
    if (vkey === '2000' && !modelOnly) { note('mask2000'); return {}; }   // a 2000 DWG has no MTEXT background (DXF 2000 carries groups 90/63/45)
    const win = m.color === 'bg';
    return { backgroundFlags: win ? 3 : 1, backgroundScale: Number.isFinite(m.scale) && m.scale >= 1 && m.scale <= 5 ? m.scale : 1.5,
      backgroundColor: win ? { index: 7 } : color(m.color ?? 7), backgroundTransparency: 0 };
  }

  /** Solid fill → HATCH SOLID (a 3- or 4-cornered single ring → SOLID); a pattern → HATCH with the pattern's own lines. */
  function hatch(e, base) {
    const rings = (e.loops || []).map((l) => { const pts = []; for (let k = 0; k + 1 < l.length; k += 2) pts.push({ x: l[k], y: l[k + 1] }); return openRing(pts); }).filter((r) => r.length >= 3);
    if (!rings.length) return [];
    const z = Number.isFinite(e.z) ? e.z : 0;
    const grad = gradOf(e);   // ORS.7: a gradient fill stays a HATCH and carries the format's own gradient record (DWG 2004 and later write it)
    // SOLID only for what was a SOLID in the file (sol) or what CadCraft makes that way (dimension and leader arrows, no pattern):
    // a solid hatch of 3 or 4 corners read from a HATCH stays a HATCH, as it was in AutoCAD
    const wasSolid = Array.isArray(e.sol) && e.sol.length === 8;
    if (e.solid && rings.length === 1 && rings[0].length <= 4 && !e.wipe && !grad && (wasSolid || e.pattern === undefined)) {
      if (wasSolid) {
        // the corners in the order they came, when the shape did not change: a "bow-tie" SOLID (crossed corners) stays the same in AutoCAD
        const s = [0, 2, 4, 6].map((k) => ({ x: e.sol[k], y: e.sol[k + 1] }));
        const same = (p, q) => Math.abs(p.x - q.x) <= 1e-9 * Math.max(1, Math.abs(p.x)) && Math.abs(p.y - q.y) <= 1e-9 * Math.max(1, Math.abs(p.y));
        if (rings[0].every((p) => s.some((q) => same(p, q))) && s.every((q) => rings[0].some((p) => same(p, q)))) return [{ ...base, type: 'SOLID', points: s.map((q) => P(q.x, q.y, z)), ...(z ? { elevation: z } : {}) }];
      }
      const [a, b, c, d = c] = rings[0];
      return [{ ...base, type: 'SOLID', points: [P(a.x, a.y, z), P(b.x, b.y, z), P(d.x, d.y, z), P(c.x, c.y, z)], ...(z ? { elevation: z } : {}) }];   // SOLID corners run 1, 2, 4, 3
    }
    // every loop inside no other loop is external (flag 1); one inside another is an island (0). Only the first was external, so a hatch
    // of several apart areas (a street's crossings, one object) showed one area in AutoCAD and the rest not at all (its Outer style
    // fills from external loops only); CadCraft, which fills even-odd, showed them all.
    const inRing = (q, r) => { let c = false; for (let a = 0, b = r.length - 1; a < r.length; b = a++) { const p1 = r[a], p2 = r[b]; if ((p1.y > q.y) !== (p2.y > q.y) && q.x < ((p2.x - p1.x) * (q.y - p1.y)) / (p2.y - p1.y) + p1.x) c = !c; } return c; };
    // Only a LARGER loop can contain another. A zero-area loop (out and back along a line) or a thin sliver touching
    // the big loop "contained" its edge point, the big loop became an island and AutoCAD (Outer style) filled nothing.
    const area = rings.map((r) => { let s = 0; for (let a = 0, b = r.length - 1; a < r.length; b = a++) s += (r[b].x - r[a].x) * (r[b].y + r[a].y); return Math.abs(s / 2); });
    const inner = (i) => { const r = rings[i], b = r.find((p) => p.x !== r[0].x || p.y !== r[0].y) || r[0], q = { x: (r[0].x + b.x) / 2, y: (r[0].y + b.y) / 2 }; return rings.some((o, j) => j !== i && area[j] > area[i] * (1 + 1e-9) && inRing(q, o)); };   // a point on its first edge of some length
    const loops = rings.map((r, i) => ({ flags: !inner(i) ? 1 : 0, polyline: { closed: true, vertices: r.map((p) => ({ x: p.x, y: p.y, bulge: 0 })) } }));
    const more = { ...(z ? { elevation: z } : {}), style: ISLAND[e.island] ?? 0 };   // island detection (P.7): normal 0, outer 1, ignore 2
    if (e.solid) return [{ ...base, type: 'HATCH', pattern: 'SOLID', solid: true, loops, ...more, ...(grad ? { gradient: toRecord(grad) } : {}) }];
    const lines = patternLines(e);
    if (!lines) note('hatchUnknown');
    return [{ ...base, type: 'HATCH', pattern: String(e.pattern || 'USER').toUpperCase().slice(0, 31), solid: false, patternType: PATTERNS[String(e.pattern || '').toUpperCase()] && !e.patdef ? 1 : 2,
      angle: e.pangle || 0, scale: e.pscale > 0 ? e.pscale : 1, loops, lines: lines || [], ...more }];
  }
  /** The pattern's line families in drawing units, as DWG keeps them (angle in radians, base, offset in world axes). */
  function patternLines(e) {
    const fams = patternFamilies(e, doc);
    if (!fams) return null;
    const ox = Number.isFinite(e.ox) ? e.ox : 0, oy = Number.isFinite(e.oy) ? e.oy : 0;   // the pattern's origin (P.7) moves every line, as hatch.js draws it
    return fams.map((f) => {
      const a = f.angle * Math.PI / 180, ca = Math.cos(a), sa = Math.sin(a);
      return { angle: a, base: { x: f.x + ox, y: f.y + oy }, offset: { x: f.dx * ca - f.dy * sa, y: f.dx * sa + f.dy * ca }, dashes: (f.dashes || []).slice() };
    });
  }

  /** #94: a dimension that opened as a block of its picture → the DIMENSION it was, and that picture as its block (both moved with it). */
  function dimensionAsRead(e, k, blk, base) {
    const x = k.dx - (blk.base?.x || 0), y = k.dy - (blk.base?.y || 0), m = x || y ? mTranslate(x, y) : null;
    const xdata = { ...(k.acad ? { ACAD: k.acad } : {}), ...(k.cc ? { CADCRAFT: k.cc } : {}) };
    return [{ ...base, type: k.as, dimType: k.dimType, ...k.fields, block: dimBlock(m ? blk.entities.map((p) => txEntity(p, m)) : blk.entities), style: dimStyleName(e.dimstyle), xdata }];
  }
  /** The unnamed block that draws a dimension → its name. */
  function dimBlock(ents) {
    // a name no block of the drawing has: a file's own "*D106" that something else still inserts would be written twice
    // (in a DXF: one handle on two BLOCK_RECORDs, and AutoCAD discards the drawing)
    let name;
    do name = '*D' + ++dimN; while (docBlockNames.has(name.toUpperCase()));
    const was = inPicture;
    inPicture = true;
    blocks.push({ name, base: P(0, 0), entities: ents.flatMap(conv) });
    inPicture = was;
    note('dim');
    return name;
  }
  /** A dimension → DIMENSION (its points in DXF meaning) + the unnamed block that draws it. */
  function dimension(e, base) {
    const own = e.block && !inPicture && doc.blocks.get(e.block);   // one in another's picture is drawn from its points: a damaged file can name a picture inside itself
    const name = dimBlock(own ? own.entities : dimGeometry(e));
    const st = { ...DIM_DEFAULTS, ...(e.st || {}) };
    let d = { ...base, type: 'DIMENSION', dimType: DIM_TYPE[e.kind] ?? 0, block: name, style: dimStyleName(e.dimstyle), textMid: P(...xy(dimTextPoint(e))),
      text: e.text || '', measurement: dimMeasure(e), attach: 5, ...(e.trot ? { textRotation: e.trot } : {}) };
    d.flags = d.dimType | 32 | 128;   // 32: its block is its own; 128: the text sits where it was put
    switch (e.kind) {
      case 'linear': case 'aligned': {
        const { q2, r } = dimLinePoints(e);   // where the dimension line meets the second extension line (slanted ones included)
        Object.assign(d, { defPoint: P(q2.x, q2.y), xline1: P(e.p1.x, e.p1.y), xline2: P(e.p2.x, e.p2.y), angle: e.kind === 'linear' ? r : 0, ...(Number.isFinite(e.obl) && e.obl ? { obliqueAngle: e.obl } : {}) });
        break;
      }
      case 'radius': case 'diameter': {
        const r = Math.hypot(e.p1.x - e.c.x, e.p1.y - e.c.y);
        const dl = Math.hypot(e.loc.x - e.c.x, e.loc.y - e.c.y);
        const a = dl > 1e-12 ? Math.atan2(e.loc.y - e.c.y, e.loc.x - e.c.x) : Math.atan2(e.p1.y - e.c.y, e.p1.x - e.c.x);
        const near = P(e.c.x + r * Math.cos(a), e.c.y + r * Math.sin(a)), far = P(e.c.x - r * Math.cos(a), e.c.y - r * Math.sin(a));
        Object.assign(d, { defPoint: e.kind === 'radius' ? P(e.c.x, e.c.y) : far, center: near, leaderLen: 0 });
        break;
      }
      case 'angular':
        Object.assign(d, { defPoint: P(e.loc.x, e.loc.y), xline1: P(e.p1.x, e.p1.y), xline2: P(e.p2.x, e.p2.y), center: P(e.c.x, e.c.y) });
        break;
      default: {
        const mf = dimModelFields(e, P, { r2000: explodeLeaders });   // ORS.6 (dims-file.js): explodeLeaders = the model feeds the DXF 2000 writer
        if (!mf) { note('other'); return [{ ...base, type: 'INSERT', block: name, insert: P(0, 0) }]; }
        Object.assign(d, mf);
      }
    }
    const kept = modelOnly ? null : keptDimension(e);
    if (kept && kept.dimType === d.dimType) d = { ...base, type: d.type, dimType: d.dimType, block: name, style: d.style, measurement: d.measurement, ...(kept.fields.flags & 128 ? {} : { textMid: d.textMid }), ...kept.fields };   // #94: not edited: its points, words and how the text hangs as they came
    // this dimension's own settings, as AutoCAD keeps per-dimension overrides (ACAD "DSTYLE" xdata: code, value, …), every
    // variable one for one (dwg-props.js); what no variable holds exactly (arrowhead names, text style, true colours) in CADCRAFT
    // s-3255: only what differs from the dimension's own style (the whole style used to be repeated on every dimension)
    const over = dstyleDiff(st, dimStyleOf(e.dimstyle));
    d.xdata = over ? { ACAD: over } : {};
    const cc = [...ccDimItems(st), ...dimxItems(e).map((s) => [1000, s])];   // ORS.6: CCDIMX beside CCDIMST
    if ((e.kind === 'radius' || e.kind === 'diameter') && !hasTextPoint(e)) cc.push([1000, 'CCDIML:' + e.loc.x + ',' + e.loc.y]);   // s-3341: the leader's end
    if (cc.length) d.xdata.CADCRAFT = cc;
    return [d];
  }
  /** The DSTYLE list of the variables `st` has that differ from the style `base`, or null when none do. */
  function dstyleDiff(st, base) {
    const pairs = (items) => { const m = new Map(); for (let j = 2; j + 1 < items.length; j += 2) m.set(items[j][1], [items[j], items[j + 1]]); return m; };
    const b = pairs(dstyleItems(base));
    const own = [...pairs(dstyleItems(st))].filter(([code, p]) => b.get(code)?.[1][1] !== p[1][1]);
    return own.length ? [[1000, 'DSTYLE'], [1002, '{'], ...own.flatMap(([, p]) => p), [1002, '}']] : null;
  }
  const xy = (p) => [p.x, p.y];

  // text and dimension styles (P.7, P.6): every one the drawing keeps, and every name an object uses
  const textStyles = new Map();   // upper-case name → { name, font, height, widthFactor, oblique }
  for (const [n, v] of doc.textStyles || []) textStyles.set(n.toUpperCase(), { name: n, font: v.font || 'txt', ...(v.big ? { bigFont: v.big } : {}), height: v.h || 0, widthFactor: v.wf || 1, oblique: v.obl || 0, ...styleAnnoXdata(v) });   // MW.710: the style's Annotative mark
  function textStyle(n) { const k = String(n).toUpperCase(); if (!textStyles.has(k)) textStyles.set(k, { name: String(n), font: 'txt', height: 0, widthFactor: 1, oblique: 0 }); return textStyles.get(k).name; }
  const dimStylesOut = new Map();   // upper-case name → { name, vars }
  const dsVars = (st) => ({ ...varsOf(st), ...(st?.txsty && !/^standard$/i.test(st.txsty) ? { DIMTXSTY: textStyle(st.txsty) } : {}) });
  for (const [n, st] of doc.dimStyles || []) if (!/^standard$/i.test(n)) dimStylesOut.set(n.toUpperCase(), { name: n, vars: dsVars(st), ...styleAnnoXdata(st) });   // Standard is written from standardSt (dimstyles.js)
  function dimStyleName(n) {
    if (!n || /^standard$/i.test(n)) return 'Standard';
    const k = String(n).toUpperCase();
    if (!dimStylesOut.has(k)) dimStylesOut.set(k, { name: String(n), vars: dsVars(doc.current.dim) });
    return dimStylesOut.get(k).name;
  }
  /** Two xdata sets by application: CADCRAFT strings are added to those already there, other applications replaced. */
  function mergeCc(have, add) {
    const out = { ...add };
    if (have?.CADCRAFT && add.CADCRAFT) out.CADCRAFT = [...have.CADCRAFT, ...add.CADCRAFT];
    return out;
  }

  // the view centre in display coordinates: the model point turned by the twist (geom.js vpDcsCentre, CAD-TWIST-SAVE)
  const dcsOf = (e) => { const q = vpDcsCentre(e.cx, e.cy, Number.isFinite(e.tw) ? e.tw : 0); return P(q.x, q.y); };
  // the view target (DXF 17) as it came from the file: the same view, but AutoCAD aligns hatch patterns from it
  // (with the target at 0, 0 and the centre compensated, hatch lines came out shifted in AutoCAD)
  const viewOf = (e) => {
    const t = Array.isArray(e.tgt) && e.tgt.length >= 2 && e.tgt.every(Number.isFinite) ? e.tgt : null;
    if (!t) return { viewCenter: dcsOf(e), viewTarget: P(0, 0) };
    const q = vpDcsCentre(e.cx - t[0], e.cy - t[1], Number.isFinite(e.tw) ? e.tw : 0);
    return { viewCenter: P(q.x, q.y), viewTarget: P(t[0], t[1]) };
  };
  /** A sheet's viewport → VIEWPORT (paper units; the model view at its centre and scale). */
  function viewport(e, base, id = 0) {
    // status (DXF 90): 0x8060 as AutoCAD writes it; + 16384 display locked, + 131072 viewport off (P.7)
    const status = 0x8060 | (e.locked ? 16384 : 0) | (e.on === false ? 131072 : 0);
    const frz = Array.isArray(e.frz) ? e.frz.filter((n) => typeof n === 'string' && n) : [];   // layers frozen in it (VP.1): names, cc-dwg finds the records
    // its layer overrides (VP.3) go into the layers' XRECORDs, which name this viewport by handle
    const lov = !modelOnly && e.lov && typeof e.lov === 'object' && Object.keys(e.lov).length ? e.lov : null;
    const vh = lov ? 'CC' + (0x7C000000 + vpOverrides.length).toString(16).toUpperCase() : null;
    if (lov) vpOverrides.push({ h: vh, lov });
    const vclip = clipXdata(e);   // ORS.16: the outline, as extended data on the VIEWPORT
    const vadj = [...adjXdata(e), ...vp3dXdata(e)];   // MW.87: "CCADJ:…" in CADCRAFT's own extended data; MW.504: "CCVP3D:…" the 3D view and style
    const vx = vclip || vadj.length ? { ...(base.xdata || {}), ...(vclip || {}), ...(vadj.length ? { CADCRAFT: [...(base.xdata?.CADCRAFT || []), ...vadj.map((s) => [1000, s])] } : {}) } : null;
    return { ...base, ...(vx ? { xdata: vx } : {}), ...(vh ? { handle: vh } : {}), ...(Number.isFinite(e.tw) && e.tw ? { twist: e.tw } : {}), type: 'VIEWPORT', ...(e.view && e.view !== 'plan' ? { viewDirection: (([a, b, c]) => ({ x: a, y: b, z: c }))(viewDirectionOf(e)), renderMode: renderModeOf(e) } : {}), center: P(e.x, e.y), width: e.w, height: e.h, ...viewOf(e), viewHeight: e.h / (e.s > 0 ? e.s : 1), id, status, ...(frz.length ? { frozenLayers: frz } : {}) };
  }

  for (const b of doc.blocks.values()) {
    yield;
    if (b.name.startsWith('*') && !insertUsed.has(b.name)) continue;
    if (oleFrame(b) && (modelOnly || asOleObject(b))) continue;   // an OLE object's frame block: its references are written as OLE2FRAME (DXF 2000; DWG for one a DWG held)
    // linked drawings (xref.js; FX.862): a link stays a link, loaded or not (block flag 4 + its file); its own objects and blocks are NOT
    // written, its layers ("Plan|Walls", with what was set on them) are, as xref-dependent layers; each reference keeps its place and clip
    if (isXrefRoot(b)) {
      blocks.push({ name: b.name, base: P(b.base?.x || 0, b.base?.y || 0), entities: [], flags: b.xref.overlay ? 12 : 4, xrefPath: b.xref.path || b.name, ...(b.xref.ifc ? { description: ifcRecord(b.xref.ifc) } : {}) }); note('xrefLink');   // 8: an overlay (MW.242)
      if (keepLinkData && b.entities.length) {   // the session's own copy (autosave) also holds what the link shows, so a recovered drawing has it loaded (xlink-file.js)
        const parts = [...doc.blocks.values()].filter((x) => x.xref?.of === b.name).map((x) => x.name);
        blocks.push({ name: XLINK_PREFIX + (xlinkN++), base: P(0, 0), entities: [{ type: 'POINT', layer: '0', position: P(0, 0), xdata: { CADCRAFT: [[1000, xlinkHeader(b.name, parts, Object.fromEntries(parts.map((n) => [n, doc.blocks.get(n).xref]).filter(([, x]) => x.link).map(([n, x]) => [n, [x.path || '', x.link.state, ...(x.ifc ? [ifcRecord(x.ifc)] : [])]])))]] } }, ...b.entities.flatMap(conv)] });
      }
      continue;
    }
    if (b.xref?.of !== undefined && doc.blocks.get(b.xref.of)?.xref && !keepLinkData) continue;   // a block of a link ("Plan|Door"): it lives in the other file
    const dyn = ds?.blocks.get(b.name);
    // a definition its visibility state hides, in a block saved plain: an invisible attribute definition (FIX-061-DYN-ATTRS)
    const attdefs = (b.attdefs || []).map((d, j) => ({ ...textFields(d, d.ml ? mlOut(d.def) : oneLine(d.def || '')), ...(d.ml ? { xdata: { CADCRAFT: [[1000, mlMark(d)]] } } : {}), type: 'ATTDEF', layer: d.layer || '0', color: color(d.color, d), tag: d.tag, prompt: d.prompt || '',
      flags: (d.invisible || (!dyn && attdefHidden(b, j)) ? 1 : 0) | (d.constant ? 2 : 0) | (d.preset ? 8 : 0) }));
    if (dyn) {
      // every file entity in file order with its handle (the parameters name them), hidden ones flagged invisible;
      // attribute definitions where they were
      const adAt = new Map((dyn.ad || []).map((i, k) => [i, attdefs[k]]));
      const ents = dyn.all.flatMap((parts, i) => {
        const out = adAt.has(i) ? [adAt.get(i)] : parts.flatMap(conv);
        if (out[0] && dyn.h[i]) out[0].handle = dyn.h[i];
        if (!dyn.shown[i]) for (const x of out) x.invisible = true;
        return out;
      });
      const record = ds.record(b.name);
      blocks.push({ name: b.name, record, base: P(b.base?.x || 0, b.base?.y || 0), entities: ents });
      dynRecords.push({ handle: record, name: b.name, ...(dyn.x ? { extDict: dyn.x } : {}), ...(dyn.xd ? { xdata: dyn.xd } : {}) });
      continue;
    }
    blocks.push({ name: b.name, base: P(b.base?.x || 0, b.base?.y || 0), entities: [...b.entities.flatMap(conv), ...(b.solids?.length ? itemsForDwg(b.solids, color) : []), ...attdefs, ...(b.constr || []).flatMap((e) => conv({ ...e, constr: true })).map((x) => ({ ...x, invisible: true }))] });   // ORS2.9: construction geometry, hidden, with CadCraft's mark
  }
  // constraints + parameters (gcons.js): CADCRAFT xdata "CCREF:<key>" on each constrained entity, block CADCRAFT_PARAMETRIC
  const pf = forFile(doc);
  const strings = (strs) => ({ CADCRAFT: strs.map((s) => [1000, s]) });
  const entities = [];
  for (const e of doc.model.values()) {   // 0.11 PERF.30: a loop that pauses (was a flatMap); the same list
    const out = conv(e);
    const key = pf?.refs.get(e.id);
    if (key && out[0]) out[0].xdata = { ...(out[0].xdata || {}), ...strings(['CCREF:' + key]) };
    for (let i = 0; i < out.length; i++) entities.push(out[i]);
    if (tick()) yield;
  }
  if (pf) blocks.push({ name: PARAM_BLOCK, base: P(0, 0), entities: pf.points.map((strs) => ({ type: 'POINT', layer: '0', position: P(0, 0), xdata: strings(strs) })) });
  // plot style tables and which one each sheet and the model plot with (0.6 DC.14, plotstyle.js): block CADCRAFT_PLOTSTYLES
  const psPts = payloadStrings(doc);
  if (psPts) blocks.push({ name: STYLE_BLOCK, base: P(0, 0), entities: psPts.map((strs) => ({ type: 'POINT', layer: '0', position: P(0, 0), xdata: strings(strs) })) });
  // the Laser panel's settings (0.7 SU.772, laser-file.js): block CADCRAFT_LASER, the same way (DWG 2000–2018 and DXF 2000)
  const lzPts = laserPayload(doc);
  if (lzPts) blocks.push({ name: LASER_BLOCK, base: P(0, 0), entities: lzPts.map((strs) => ({ type: 'POINT', layer: '0', position: P(0, 0), xdata: strings(strs) })) });
  const klPts = kindLayersPayload(doc);   // MW.71 (kind-layers.js): block CADCRAFT_KINDLAYERS, the same way
  if (klPts) blocks.push({ name: KIND_LAYERS_BLOCK, base: P(0, 0), entities: klPts.map((strs) => ({ type: 'POINT', layer: '0', position: P(0, 0), xdata: strings(strs) })) });
  const mlPts = mlStylesPayload(doc);   // MW.1204 (mleaderstyle.js): block CADCRAFT_MLSTYLES, the same way
  if (mlPts) blocks.push({ name: MLSTYLES_BLOCK, base: P(0, 0), entities: mlPts.map((strs) => ({ type: 'POINT', layer: '0', position: P(0, 0), xdata: strings(strs) })) });
  const bmPts = blendPayload(doc);   // VX.6 (blend-file.js): block CADCRAFT_BLEND (layer blend modes), the same way
  if (bmPts) blocks.push({ name: BLEND_BLOCK, base: P(0, 0), entities: bmPts.map((strs) => ({ type: 'POINT', layer: '0', position: P(0, 0), xdata: strings(strs) })) });
  const adtPts = addonDataPayload(doc);   // VX.8 (addondata-file.js): block CADCRAFT_ADDONDATA, the same way
  if (adtPts) blocks.push({ name: ADDONDATA_BLOCK, base: P(0, 0), entities: adtPts.map((strs) => ({ type: 'POINT', layer: '0', position: P(0, 0), xdata: strings(strs) })) });
  const mtPts = materialsPayload(doc);   // MW.1670 (materials.js): block CADCRAFT_MATERIALS, the same way
  if (mtPts) blocks.push({ name: MATERIALS_BLOCK, base: P(0, 0), entities: mtPts.map((strs) => ({ type: 'POINT', layer: '0', position: P(0, 0), xdata: strings(strs) })) });
  const guPts = guidesPayload(doc);   // VX.1 (guides-file.js): block CADCRAFT_GUIDES, the same way
  if (guPts) blocks.push({ name: GUIDES_BLOCK, base: P(0, 0), entities: guPts.map((strs) => ({ type: 'POINT', layer: '0', position: P(0, 0), xdata: strings(strs) })) });
  const rnPts = notesPayload(doc);   // MW.1338 (reviewnotes.js): block CADCRAFT_REVNOTES, the same way
  if (rnPts) blocks.push({ name: REVNOTES_BLOCK, base: P(0, 0), entities: rnPts.map((strs) => ({ type: 'POINT', layer: '0', position: P(0, 0), xdata: strings(strs) })) });
  const stPts = standardsPayload(doc);   // MW.240 (standards-file.js): block CADCRAFT_STANDARDS, the same way
  if (stPts) blocks.push({ name: STANDARDS_BLOCK, base: P(0, 0), entities: stPts.map((strs) => ({ type: 'POINT', layer: '0', position: P(0, 0), xdata: strings(strs) })) });
  const sePts = sessionPayload(doc);   // FX.840 (session-file.js): block CADCRAFT_SESSION, the same way
  if (sePts) blocks.push({ name: SESSION_BLOCK, base: P(0, 0), entities: sePts.map((strs) => ({ type: 'POINT', layer: '0', position: P(0, 0), xdata: strings(strs) })) });
  const adPts = addonsPayload(doc);   // 0.8 AL.6 (addons-file.js): block CADCRAFT_ADDONS, the same way
  if (adPts) blocks.push({ name: ADDONS_BLOCK, base: P(0, 0), entities: adPts.map((strs) => ({ type: 'POINT', layer: '0', position: P(0, 0), xdata: strings(strs) })) });
  const clPts = classesPayload(doc);   // 0.8 SU.912 (classes-file.js): block CADCRAFT_CLASSES, the same way
  if (clPts) blocks.push({ name: CLASSES_BLOCK, base: P(0, 0), entities: clPts.map((strs) => ({ type: 'POINT', layer: '0', position: P(0, 0), xdata: strings(strs) })) });
  const bqPts = bparamsPayload(doc);   // 0.11 SU.1804 (blockparams-file.js): block CADCRAFT_BPARAMS, the same way
  if (bqPts) blocks.push({ name: BPARAMS_BLOCK, base: P(0, 0), entities: bqPts.map((strs) => ({ type: 'POINT', layer: '0', position: P(0, 0), xdata: strings(strs) })) });
  const ssPts = selsetsPayload(doc);   // MW.190 (selsets-file.js): block CADCRAFT_SELECTION
  if (ssPts) blocks.push({ name: SELSETS_BLOCK, base: P(0, 0), entities: ssPts.map((strs) => ({ type: 'POINT', layer: '0', position: P(0, 0), xdata: strings(strs) })) });
  const tbPts = tablesPayload(doc);   // ORS.1 / ORS.22 (tables-file.js): block CADCRAFT_TABLES, the same way
  if (tbPts) blocks.push({ name: TABLES_BLOCK, base: P(0, 0), entities: tbPts.map((strs) => ({ type: 'POINT', layer: '0', position: P(0, 0), xdata: strings(strs) })) });
  // the coordinate system and map layers (0.6 GEO-DWG, geodwg.js): CadCraft's copy in block CADCRAFT_GEO; GEODATA below
  const geoPts = geoPayload(doc);
  if (geoPts) blocks.push({ name: GEO_BLOCK, base: P(0, 0), entities: geoPts.map((strs) => ({ type: 'POINT', layer: '0', position: P(0, 0), xdata: strings(strs) })) });
  // the 3D model (model3d.js): its exact copy in block CADCRAFT_3D; for other programs every closed solid as a true 3DSOLID
  // (DWG only: a DXF 2000 has the faces) and every other face as a 3DFACE on layer CC-3D
  const m3 = forFile3d(doc, { solids: !modelOnly });
  if (m3) {
    if (!layers.some((l) => l.name === m3.layer)) layers.push({ name: m3.layer, color: { index: 8 }, off: false, frozen: false, locked: false, plot: true });
    for (const f of m3.faces) entities.push({ type: '3DFACE', layer: m3.layer, points: f.pts.map(([x, y, z]) => P(x, y, z)), invisibleEdges: f.invis });
    // FX.1460: the 3DSOLIDs go INSIDE block CADCRAFT_3D, shown by one reference in model space. Every released CadCraft takes
    // that block out of the drawing once it has read the model, so it shows each solid once (its own, editable); 3DSOLIDs in
    // model space were shown a second time by CadCraft 0.16 and earlier, which keep every solid they find there. The block's
    // base is where the solids are, and the reference sits on it: nothing moves, and the reference (which a released
    // CadCraft keeps as an object with no block) stays inside the drawing. The points that carry the JSON stay visible (one
    // dot under the solids in other programs): CadCraft's DXF reader does not read hidden objects, and a DWG converted to DXF
    // by another program must still restore the model.
    const own = m3.solids.map((s) => ({ type: '3DSOLID', layer: m3.layer, acis: { format: 'sat', data: s.sat }, xdata: { CADCRAFT: [[1000, M3D_SOLID]] } }));
    const at = own.length ? P(m3.at[0], m3.at[1]) : P(0, 0);
    blocks.push({ name: M3D_BLOCK, base: at, entities: [...m3.points.map((strs) => ({ type: 'POINT', layer: '0', position: P(at.x, at.y), xdata: strings(strs) })), ...own] });
    if (own.length) entities.push({ type: 'INSERT', layer: m3.layer, block: M3D_BLOCK, insert: P(at.x, at.y), scale: { x: 1, y: 1, z: 1 }, rotation: 0 });
  }

  // sheets: each layout is a paper space (*Paper_Space, *Paper_Space0, …) whose first viewport is the sheet itself
  const psModel = layoutPlotFields(doc, null, { styleSheetName });   // ORS3.1: the Model's page setup
  const layouts = [{ name: 'Model', tabOrder: 0, ...(doc.meta.plotStyles?.model ? { paper: { styleSheet: styleSheetName(doc.meta.plotStyles.model) } } : {}),
    ...(psModel ? { paper: { ...(doc.meta.plotStyles?.model ? { styleSheet: styleSheetName(doc.meta.plotStyles.model) } : {}), ...psModel.paper }, plotFlags: psModel.plotFlags } : {}) }];
  const spaces = [];
  const psSheet = (L) => layoutPlotFields(doc, L.name, { styleSheetName });   // ORS3.1: the sheet's page setup
  doc.layouts.forEach((L, i) => {
    const p = L.paper, inch = p.unit === 'in', mm = inch ? 25.4 : 1;
    const record = 'CC' + (i + 1);
    const sheet = viewport({ x: p.x0 + p.w / 2, y: p.y0 + p.h / 2, w: p.w, h: p.h, cx: p.x0 + p.w / 2, cy: p.y0 + p.h / 2, s: 1 }, { layer: '0', color: color(null) }, 1);
    // CadCraft's own record of the sheet (as in its DXF): name, paper unit and size key, the paper's corner and size
    sheet.xdata = { CADCRAFT: [[1000, 'LAYOUT'], [1000, String(L.name).slice(0, 255)], [1000, p.unit], [1000, p.key || ''], [1040, p.x0], [1040, p.y0], [1040, p.w], [1040, p.h]] };
    let vpId = 1;
    const ents = [sheet, ...[...L.entities.values()].flatMap((e) => (e.type === 'viewport' ? [viewport(e, { layer: e.layer || '0', color: color(e.color, e) }, ++vpId)] : conv(e)))];
    spaces.push({ name: i ? '*Paper_Space' + (i - 1) : '*Paper_Space', record, base: P(0, 0), entities: ents });
    layouts.push({
      name: L.name, tabOrder: i + 1, block: record,
      paper: { ...sheetMedia(p, mm), w: p.w * mm, h: p.h * mm,
        units: inch ? 0 : 1, rotation: 0, plotType: 5, scaleType: 16, scale: 1, left: 0, bottom: 0, right: 0, top: 0,
        // where the paper sits on the layout (DXF 148/149): AutoCAD draws the paper from here. With 0, 0 the paper of a layout
        // whose corner is not 0, 0 showed shifted from the title frame in AutoCAD (and a Layout plot cut the drawing)
        imageOrigin: { x: -p.x0 * mm, y: -p.y0 * mm },
        ...(L.plotStyle ? { styleSheet: styleSheetName(L.plotStyle) } : {}), ...(psSheet(L)?.paper || {}) },
      ...(psSheet(L) ? { plotFlags: psSheet(L).plotFlags } : {}),
      limits: { min: { x: p.x0, y: p.y0 }, max: { x: p.x0 + p.w, y: p.y0 + p.h } }, insbase: P(0, 0),
    });
  });

  const ext = emptyBounds();
  for (const e of doc.model.values()) {
    const b = entityBounds(e, doc.blocks);
    if (validBounds(b)) { ext.minX = Math.min(ext.minX, b.minX); ext.minY = Math.min(ext.minY, b.minY); ext.maxX = Math.max(ext.maxX, b.maxX); ext.maxY = Math.max(ext.maxY, b.maxY); }
    if (tick()) yield;
  }

  const units = doc.meta.units || '';
  const header = { INSUNITS: unitCode(units), MEASUREMENT: IMPERIAL.has(units) ? 0 : 1, LUNITS: doc.meta.lunits || 2 };
  if (Number.isFinite(doc.meta.luprec)) header.LUPREC = doc.meta.luprec;
  if (usesNamedStyles(doc)) header.PSTYLEMODE = 0;   // ORS3.2: plot styles by name (the layers' names are in the plot style dictionary)
  if (doc.meta.aunits >= 1 && doc.meta.aunits <= 4) { header.AUNITS = doc.meta.aunits; if (Number.isFinite(doc.meta.auprec)) header.AUPREC = doc.meta.auprec; }   // 0.8 SU.932
  if (doc.meta.limits) { const l = limitsOf(doc.meta); header.LIMMIN = P(l.x0, l.y0); header.LIMMAX = P(l.x1, l.y1); header.LIMCHECK = l.on ? 1 : 0; }   // 0.8 D8.2
  { const pp = (doc.layouts || [])[0]?.paper; if (pp && [pp.x0, pp.y0, pp.w, pp.h].every(Number.isFinite) && pp.w > 0 && pp.h > 0) { header.PLIMMIN = P(pp.x0, pp.y0); header.PLIMMAX = P(pp.x0 + pp.w, pp.y0 + pp.h); } }   // $PLIMMIN / $PLIMMAX: the paper space limits (0.8 D8.2 rest, cad_PART_3), as the DXF writer already does
  if (doc.meta.insbase) header.INSBASE = P(doc.meta.insbase.x || 0, doc.meta.insbase.y || 0);
  // the current UCS and the named ones (DR.8; ucs.js { x, y, ang }): $UCSORG / $UCSXDIR / $UCSYDIR and the UCS table
  if (doc.ucs) { const a = ucsAxes(doc.ucs); header.UCSORG = a.origin; header.UCSXDIR = a.xAxis; header.UCSYDIR = a.yAxis; }
  const ucsTable = (doc.ucsNamed || []).map((u) => ({ name: u.name, ...ucsAxes(u) }));
  if (validBounds(ext)) { header.EXTMIN = P(ext.minX, ext.minY); header.EXTMAX = P(ext.maxX, ext.maxY); }
  // named views: model views as they are; a sheet's as a paper-space view
  const views = (doc.views || []).map((v) => ({ name: v.name, center: { x: v.cx, y: v.cy }, width: v.w, height: v.h, target: P(0, 0), direction: P(0, 0, 1), paperSpace: !!v.layout }));
  if (views.some((v) => v.paperSpace)) note('paperView', views.filter((v) => v.paperSpace).length);

  // per-viewport layer overrides (0.5 VP.3): XRECORDs ADSK_XREC_LAYER_*_OVR in each layer's extension dictionary, as
  // dwg-import.js reads them (viewport handle 335, then 420 colour word / 343 linetype / 91 lineweight / 440 transparency)
  const ovrObjects = [];
  if (vpOverrides.length) {
    const ltH = new Map();
    const KINDS = [['COLOR', 'ADSK_LYR_COLOR_OVERRIDE', (o) => (o.color === undefined || o.color === null ? null : [420, typeof o.color === 'string' ? (0xc2000000 | (parseInt(o.color.slice(1), 16) & 0xffffff)) | 0 : (0xc3000000 | (o.color & 0xff)) | 0])],
      ['LINETYPE', 'ADSK_LYR_LINETYPE_OVERRIDE', (o) => (o.lt ? [343, ltH.get(ltOf(o.lt)) || (ltH.set(o.lt, 'CC' + (0x7D000000 + ltH.size).toString(16).toUpperCase()), ltH.get(o.lt))] : null)],
      ['LINEWT', 'ADSK_LYR_LINEWT_OVERRIDE', (o) => (Number.isFinite(o.lw) && o.lw >= 0 ? [91, Math.round(o.lw * 100)] : null)],
      ['ALPHA', 'ADSK_LYR_ALPHA_OVERRIDE', (o) => (Number.isFinite(o.tr) ? [440, trWord(o.tr) | 0] : null)]];
    let k = 0;
    const h = () => 'CC' + (0x7E000000 + k++).toString(16).toUpperCase();
    for (const L of layers) {
      const entries = {}, recs = [];
      for (const [kind, tag, val] of KINDS) {
        const data = [];
        for (const { h: vh, lov } of vpOverrides) {
          const o = Object.entries(lov).find(([n]) => n.toUpperCase() === L.name.toUpperCase())?.[1];
          const g = o && val(o);
          if (g) data.push([335, vh], g);
        }
        if (data.length) { const xh = h(); entries['ADSK_XREC_LAYER_' + kind + '_OVR'] = xh; recs.push({ handle: xh, type: 'XRECORD', data: [[102, '{' + tag], ...data, [102, '}']], cloning: 1 }); }
      }
      if (!recs.length) continue;
      L.handle = h(); L.extDict = h();
      ovrObjects.push({ handle: L.extDict, owner: L.handle, reactors: [L.handle], type: 'DICTIONARY', entries, hardOwner: 1, cloning: 1 },
        ...recs.map((r) => ({ ...r, owner: L.extDict, reactors: [L.extDict] })));
    }
    for (const [name, lh] of ltH) usedLt.add(name), ltHandles.set(name, lh);
  }
  // every linetype the drawing uses, and every one its file brought (used or not, as AutoCAD keeps them). A complex linetype's
  // shapes and texts (linetypes.js `shapes`) go with the dash they belong to: flags (1 own angle, 2 text, 4 shape, 8 upright
  // text), the shape's number and file or the text and its style, scale, angle and offset; cc-dwg and dxf2000.js write them
  const ltSeen = new Set();
  const ltNamesOut = [...usedLt, ...(doc.linetypes?.keys?.() || [])].filter((n) => !/^(bylayer|byblock|continuous)$/i.test(n) && !ltSeen.has(n.toUpperCase()) && ltSeen.add(n.toUpperCase()));
  const linetypes = ltNamesOut.map((name) => {
    const own = doc.linetypes?.get(name) || [...(doc.linetypes?.values?.() || [])].find((l) => l.name.toUpperCase() === name.toUpperCase());
    const pattern = (own ? own.pattern : patternOf(doc, name)) || [];
    const elements = pattern.map((length, el) => {
      const q = (own?.shapes || []).find((x) => x.el === el);
      if (!q) return { length };
      const at = { offset: { x: q.x || 0, y: q.y || 0 }, scale: q.s > 0 ? q.s : 1, rotation: q.r || 0 }, fl = (q.abs ? 1 : 0) | (q.up ? 8 : 0);
      return q.n > 0 ? { length, flags: (fl & 1) | 4, shape: q.n, shapeFile: q.file || 'ltypeshp.shx', ...at } : { length, flags: fl | 2, shape: 0, text: String(q.text ?? ''), styleName: textStyle(q.style || 'Standard'), ...at };
    });
    return { name, ...(ltHandles.has(name) ? { handle: ltHandles.get(name) } : {}), description: own ? own.description || '' : name, patternLength: pattern.reduceRight((a, v) => a + Math.abs(v), 0) /* summed from the last dash back, as AutoCAD does: the same number to the last digit */, elements };
  });
  // a viewport's linetype the file has without this handle: Continuous, which every file has, or the same one in other capitals. An entry with a
  // name the writer knows makes no linetype; it only tells which one the handle means
  for (const [name, lh] of ltHandles) if (!ltNamesOut.includes(name)) linetypes.push({ name, handle: lh });
  if (doc.meta.ltscale > 0 && doc.meta.ltscale !== 1) header.LTSCALE = doc.meta.ltscale;
  header.PSLTSCALE = doc.meta.psltscale === 1 ? 1 : 0;   // dashes in a viewport as CadCraft draws them: at their size on paper only when the drawing says so (walk.js vpLtScale)
  if (doc.meta.fillmode === 0) header.FILLMODE = 0;   // ORS2.6 (fillmode.js): fills off
  if (doc.current.layer && layers.some((l) => l.name === doc.current.layer)) header.CLAYER = doc.current.layer;   // FX.840: the current layer
  if (doc.meta.lwdisplay === 1 || doc.meta.lwdisplay === 0) header.LWDISPLAY = doc.meta.lwdisplay;   // lineweights shown on screen or not (lwdisplay.js): kept with the drawing, as AutoCAD keeps it
  header.DIMSTYLE = dimStyleName(currentName(doc));   // the current dimension style, so it is still current on reopen (sg-2173)
  {   // s-3255: the header's dimension variables are the current settings (they stayed at the defaults, $DIMSCALE 1)
    const v = varsOf(doc.current.dim);
    for (const n of ['DIMSCALE', 'DIMASZ', 'DIMEXO', 'DIMDLI', 'DIMEXE', 'DIMTXT', 'DIMGAP', 'DIMTAD', 'DIMZIN', 'DIMDEC']) if (Number.isFinite(v[n])) header[n] = v[n];
    if (Number.isFinite(doc.current.dim?.cen)) header.DIMCEN = doc.current.dim.cen;
  }
  const dimstylesT = [{ name: 'Standard', vars: dsVars(standardSt(doc)), ...styleAnnoXdata(standardSt(doc)) }, ...[...dimStylesOut.values()].filter((d) => !/^standard$/i.test(d.name))];   // before the styles: DIMTXSTY adds its text style
  const model = {
    header,
    tables: { layers, views, linetypes, appids: [{ name: 'CADCRAFT' }, /* ORS2.11: registered applications */ ...(Array.isArray(doc.meta.regapps) ? doc.meta.regapps : []).filter((n) => typeof n === 'string' && n && !/^(acad|cadcraft)$/i.test(n)).map((name) => ({ name }))], dimstyles: dimstylesT, styles: [...textStyles.values()], ...(doc.vports || doc.viewTwist || doc.viewState || gridItem(doc.meta) ? { vports: activeVports(doc.vports, ext, doc.viewTwist, doc.viewState, gridItem(doc.meta)) } : {}), ...(ucsTable.length ? { ucs: ucsTable } : {}) },
    blocks: [{ name: '*Model_Space', entities }, ...spaces, ...blocks],
    layouts,
  };
  if (doc.meta.wipeframe === 0 || doc.meta.wipeframe === 2) model.wipeoutFrame = doc.meta.wipeframe;   // MW.337: the wipeout frame setting (dwg/write.js WIPEOUTVARIABLES)
  if (Array.isArray(doc.meta.scales)) model.scales = doc.meta.scales.map((x) => ({ name: x.name, paperUnits: x.paper, drawingUnits: x.drawing, unitScale: !!x.unit }));   // the drawing's scale list (0.7 D7.19; cc-dwg writes ACAD_SCALELIST)
  if (doc.ole?.length && !modelOnly) {   // OLE objects kept unread (their data does not say where they sit): as they were, in the space they came from
    for (const o of doc.ole) {
      const sheetAt = o.layout ? doc.layouts.findIndex((L) => L.name === o.layout) : -1;
      const home = o.layout ? spaces[sheetAt] : o.block ? blocks.find((b) => b.name === o.block) : model.blocks[0];
      if (!home) { note('oleGone'); continue; }   // its block or sheet is no longer in the drawing: it is not moved elsewhere
      home.entities.push({ type: 'OLE2FRAME', layer: o.layer || '0', flags: o.flags | 0, mode: o.mode | 0, data: o.data });
      note('ole');
    }
  }
  if (doc.solids?.length && !modelOnly) {   // other programs' 3D solids (0.7 D7.25, acis-cad.js): each written back as it came
    for (const e of solidsForDwg(doc, color)) model.blocks[0].entities.push(e);
    counts.solids = doc.solids.length;
  }
  if (dynRecords.length) {   // the source's objects, classes and version: cc-dwg copies them bit for bit in that version, as proxies in others
    model.tables.blockRecords = dynRecords; model.objects = ds.objects; model.classes = ds.classes;
    model.version = ds.version; if (Number.isFinite(ds.maintenance)) model.maintenance = ds.maintenance;
  }
  if (picObjects.length || ovrObjects.length || clipObjects.length || pdfObjects.length) model.objects = [...(model.objects || []), ...picObjects, ...ovrObjects, ...clipObjects, ...pdfObjects];
  if (xrecordObjects.length) model.objects = [...(model.objects || []), ...xrecordObjects];
  if (tableObjects.length) model.objects = [...(model.objects || []), ...tableObjects];   // ORS.1
  {   // ORS3.1: the named page setups, as PLOTSETTINGS objects in the ACAD_PLOTSETTINGS dictionary (the DXF writer reads model.pageSetups)
    const named = namedForFile(doc, { styleSheetName });
    if (named.length) {
      model.pageSetups = named;
      const N = 'CC80000001', D = 'CC80000002';
      model.objects = [...(model.objects || []), { handle: N, type: 'DICTIONARY', entries: { ACAD_PLOTSETTINGS: D } },
        { handle: D, type: 'DICTIONARY', owner: N, reactors: [N], entries: Object.fromEntries(named.map((x, i) => [x.name, 'CC8000' + (0x100 + i).toString(16).toUpperCase().padStart(4, '0')])), hardOwner: 0, cloning: 1 },
        ...named.map((x, i) => ({ handle: 'CC8000' + (0x100 + i).toString(16).toUpperCase().padStart(4, '0'), type: 'PLOTSETTINGS', owner: D, reactors: [D], plot: x.plot }))];
    }
  }
  // the location other programs read (GEODATA, in the model space's extension dictionary): DWG 2010 and later only
  const geoObj = !modelOnly && Number(vkey) >= 2010 ? dwgGeoObjects(doc.meta.geo, doc.meta.units || '') : null;
  if (geoObj) {
    model.blocks[0].record = geoObj.record;
    model.tables.blockRecords = [...(model.tables.blockRecords || []), geoObj.blockRecord];
    model.objects = [...(model.objects || []), ...geoObj.objects];
  }
  if (modelOnly) return { model, counts, m3 };
  const linked = assoc.finish(model);   // s-3255: before linkXrec, which adds to a dictionary that is there
  if (xrecs.size) model.objects = linkXrec([...xrecs], model.objects || []);
  linkMleaderLabels(model);   // kept multileaders' block attributes → the ATTDEFs written here (dwg-keep.js)
  // what the file holds at the top of model space, by kind (bin/test-cadcraft.mjs checks other programs' readers see it); counted before the
  // write, which may give the model away (saveDwgAsync)
  const top = {};
  for (const e of entities) { const k = e.type === 'DIMENSION' ? 'DIMENSION' : e.type; top[k] = (top[k] || 0) + 1; }
  if (doc.previewImage?.bmp) model.preview = Number(vkey) >= 2013 && doc.previewImage.png ? { code: 6, bytes: doc.previewImage.png } : { code: 2, bytes: doc.previewImage.bmp };   // ORS.19 step 1: the picture in the file's preview (thumbnail.js; set by Save, not for R2007)
  const { bytes, report } = yield { write: model, opts: { version: code, created } };   // saveDwg writes it here, saveDwgAsync in a worker

  const notes = [];
  const n = (k) => counts[k] || 0;
  if (n('truecolor') && vkey === '2000') notes.push(t('dwg.save.truecolor'));
  if (n('book2000')) notes.push(t('dwg.save.book2000'));
  if (n('hatchUnknown')) notes.push(t('dwg.save.hatch.unknown', { n: n('hatchUnknown') }));
  if (n('mtextwidth')) notes.push(t('dwg.save.mtextwidth'));
  if (linked?.dropped) notes.push(t('dwg.save.assoc.dropped', { n: linked.dropped }));   // s-3255
  if (n('dimBlock')) notes.push(t('dwg.save.dimblock', { n: n('dimBlock') }));   // #94
  if (n('paperView')) notes.push(t('dwg.save.paperview', { n: n('paperView') }));
  if (m3?.solids.length) notes.push(t('dwg.save.solids', { n: m3.solids.length, layer: m3.layer, block: M3D_BLOCK }));
  if (m3?.faces.length) notes.push(t('dwg.save.model3d', { n: m3.faces.length, layer: m3.layer, block: M3D_BLOCK }));
  if (geoPts && !geoObj && (doc.meta.geo?.crs || doc.meta.geo?.src)) notes.push(t('dwg.save.geo.old', { v: t('dwg.version', { v: vkey }) }));
  if (n('pdf')) notes.push(t('dwg.save.pdf', { n: n('pdf') }));
  if (n('ole')) notes.push(t('dwg.save.ole', { n: n('ole') }));
  if (n('oleFrame')) notes.push(t('dwg.save.ole.frame', { n: n('oleFrame') }));
  if (n('oleGone')) notes.push(t('dwg.save.ole.gone', { n: n('oleGone') }));
  if (n('xrefLink')) notes.push(t('dwg.save.xref.kept', { n: n('xrefLink') }));
  if (n('other')) notes.push(t('dwg.save.other', { n: n('other') }));
  if (n('proxy')) notes.push(t('dwg.save.proxy', { n: n('proxy') }));
  if (n('material')) notes.push(t('dwg.save.material'));
  if (n('tr2000')) notes.push(t('dwg.save.tr2000'));
  if (n('mask2000')) notes.push(t('dwg.save.mask2000', { n: n('mask2000') }));
  if (n('clipDyn')) notes.push(t('dwg.save.clipdyn', { n: n('clipDyn') }));
  if (n('dynDropped')) notes.push(t('dwg.save.dyn.dropped', { n: n('dynDropped') }));
  if (dynRecords.length && ds.version && ds.version !== code) notes.push(t('dwg.save.dyn.version', { n: dynRecords.filter((r) => ds.blocks.get(r.name)?.def).length, v: t('dwg.version', { v: vkey }) }));
  // the writer's own notes, minus the true-colour one (said above, in CadCraft's words)
  const own = report.notes.filter((t) => !/true colour/.test(t));
  // the same report as { ...report, version, notes, counts, top }, except that `handles` (source handle → written handle: a million keys at
  // 1 M objects) is read from the writer's report only when someone reads it (0.11 PERF.30: the spread built it on every save)
  const out = {};
  for (const k of Object.keys(report)) {
    if (k === 'handles') Object.defineProperty(out, 'handles', { enumerable: true, configurable: true, get() { const v = report.handles; Object.defineProperty(out, 'handles', { value: v, enumerable: true, writable: true, configurable: true }); return v; }, set(v) { Object.defineProperty(out, 'handles', { value: v, enumerable: true, writable: true, configurable: true }); } });
    else out[k] = report[k];
  }
  Object.assign(out, { version: vkey, notes: [...notes, ...own], counts: { ...report.counts, ...counts }, top });
  return { bytes, report: out };
}

/**
 * A layout's paper as AutoCAD names it: the source file's (printer and paper name, when the size is the same), else
 * "UserDefinedMetric (1200.00 x 594.00MM)" (the name AutoCAD gives a custom size), never CadCraft's internal key
 * ("cust:A1 1200x594") nor a size with float noise (1000.0000000000011). → { name, printer? }
 */
function sheetMedia(p, mm) {
  const w = p.w * mm, h = p.h * mm;
  const near = (a, b) => Number.isFinite(a) && Math.abs(a - b) < 0.01;
  if (p.media && ((near(p.mediaW, w) && near(p.mediaH, h)) || (near(p.mediaW, h) && near(p.mediaH, w)))) return { name: p.media, ...(p.device ? { printer: p.device } : {}) };
  const f = (v) => v.toFixed(2);
  return { name: p.unit === 'in' ? 'User (' + f(p.w) + ' x ' + f(p.h) + ' Inches)' : 'UserDefinedMetric (' + f(w) + ' x ' + f(h) + 'MM)' };
}

/** A closed ring's distinct corners (the repeated closing point dropped). */
function openRing(pts) {
  const out = pts.slice();
  if (out.length > 1 && Math.hypot(out[0].x - out[out.length - 1].x, out[0].y - out[out.length - 1].y) < 1e-12) out.pop();
  return out;
}

/**
 * The split screen (doc.vports) → the VPORT table's *Active records for cc-dwg (dwg-vports.js): corners, view, aspect;
 * a pane showing a sheet keeps the sheet's name in CADCRAFT xdata "PANESHEET:<name>" (only CadCraft reads it).
 */
export function activeVports(vports, ext, twist = 0, viewState = null, grid = null) {
  // ORS2.13: one pane on screen when saved → that view (not the drawing's extents); the sheets' views ride in the first record's CADCRAFT xdata
  const fb = viewState && viewState.h > 0 ? { cx: viewState.cx, cy: viewState.cy, h: viewState.h } : validBounds(ext) ? { cx: (ext.minX + ext.maxX) / 2, cy: (ext.minY + ext.maxY) / 2, h: Math.max(ext.maxY - ext.minY, (ext.maxX - ext.minX) / 1.6, 1e-6) * 1.05 } : null;
  const sv = [...sheetViewItems(viewState), ...(grid ? [grid] : [])];   // the drawing's own grid (gridspec.js) rides in the first record too
  return vportRecords(vports, fb, twist).map((r, i) => ({
    name: '*Active', lowerLeft: { x: r.x0, y: r.y0 }, upperRight: { x: r.x1, y: r.y1 }, aspect: r.aspect, ...(r.tw ? { twist: r.tw } : {}),   // a turned view (DR.8)
    ...(r.h > 0 ? { center: { x: r.cx, y: r.cy }, viewHeight: r.h } : {}), ...(i === 0 && ((viewState && viewState.h > 0) || grid) ? { asGiven: true } : {}),   // ORS2.13: written as it is, not zoomed to the drawing
    ...(r.sheet || (i === 0 && sv.length) ? { xdata: { CADCRAFT: [...(r.sheet ? [[1000, 'PANESHEET:' + r.sheet.slice(0, 245)]] : []), ...(i === 0 ? sv.map((s) => [1000, s.slice(0, 245)]) : [])] } } : {}),
  }));
}
