/* SPDX-License-Identifier: Apache-2.0 */
/**
 * dwg-import.js — a drawing model (cc-dwg's readDwg(), ./dwg/read.js; docs/DWG-LIB-SPEC.md) → what doc.load()
 * takes: { entities, layers, blocks, layouts, dimStyle, meta, report }. No DOM: bin/test-cadcraft.mjs
 * runs it in Node.
 *
 * Model space comes in as editable entities; blocks stay blocks (inserts reference them).
 * Dimensions become CadCraft dimensions (shown from their own blocks until edited) where their
 * defining points can be read, else block references as before. Splines become polylines.
 * Layouts (paper space) come in with their viewports. Unknown types are counted, never guessed.
 * Saving: DWG through dwg-save.js (cc-dwg's writer, ./dwg/write.js), DXF through dxf.js.
 */

import { ifcFromRecord } from './xref.js';   // MW.1364
import { ucsFromAxes } from './ucs.js';
import { limitsFromHeader } from './limits.js';   // 0.8 D8.2
import { cleanScales } from './scales.js';
import { TAU, normAngle, dist, vpModelCentre, solidOutline, entityBounds, validBounds } from './geom.js';
import { mtextPlain, mtextRich } from './dxf.js';
import { fromFile as splineFromFile, fitSpline } from './spline.js';
import { unescapeText } from './dxf-decode.js';
import { attdef, resolveAttribs, mlIn, mlRead } from './attrs.js';
import { makeBookColor } from './book-color.js';   // FX.860
import { DIM_DEFAULTS, dimTextPoint } from './dims.js';
import { matchPaper } from './sheets.js';
import { setupsFromFile, recFromDwgPaper } from './pagesetup.js';   // 0.12 ORS3.1
import { tagFromXdata, parametricText, isParamBlock } from './gcons.js';
import { isStyleBlock, payloadFrom } from './plotstyle.js';
import { kindLayersFromPayload, isKindLayersBlock } from './kind-layers.js';   // MW.71
import { fromPayload as mlStylesFromPayload, isBlock as isMlStylesBlock } from './mleaderstyle.js';   // MW.1204
import { guidesFromPayload, isGuidesBlock } from './guides-file.js';   // VX.1
import { materialsFromPayload, isMaterialsBlock } from './materials.js';   // MW.1670
import { mw } from './materials-words.js';
import { notesFromPayload, isBlock as isRevnotesBlock } from './reviewnotes.js';   // MW.1338
import { blendFromPayload, isBlendBlock } from './blend-file.js';   // VX.6
import { addonDataFromPayload, isAddonDataBlock } from './addondata-file.js';   // VX.8
import { standardsFromPayload, isStandardsBlock } from './standards-file.js';   // MW.240
import { sessionFromPayload, isSessionBlock } from './session-file.js';   // FX.840
import { isXlinkBlock, xlinkFromText, restoreLinks } from './xlink-file.js';   // FX.862: autosave's copy holds a loaded link's objects
import { addonsFromPayload, isAddonsBlock } from './addons-file.js';   // 0.8 AL.6
import { laserFromPayload, isLaserBlock } from './laser-file.js';   // 0.7 SU.772: the Laser panel's settings, block CADCRAFT_LASER
import { bparamsFromPayload, isBparamsBlock } from './blockparams-file.js';   // 0.11 SU.1804: block CADCRAFT_BPARAMS
import { classesFromPayload, isClassesBlock } from './classes-file.js';   // 0.8 SU.912: block CADCRAFT_CLASSES
import { selsetsFromPayload, isSelsetsBlock } from './selsets-file.js';   // MW.190: block CADCRAFT_SELECTION
import { tablesFromPayload, isTablesBlock } from './tables-file.js';   // ORS.1 / ORS.22: block CADCRAFT_TABLES
import { dwgTableFields } from './tables-cad.js';   // ORS.1: a DWG's table → an editable table
import { dwgFieldSource, attribFieldSources } from './fields-cad.js';   // ORS.22: fields of TEXT / MTEXT / attributes
import { underlayParts } from './pdfmodel.js';   // PDF underlays (0.7 D7.24)
import { isGeoBlock, geoFromPayload, readGeo } from './geodwg.js';   // 0.6 GEO-DWG
import { face3dFromDwg, read3dFromDwgSteps, own3d, isM3dBlock } from './model3d.js';
import { t } from './i18n.js';
import { proxyObject } from './proxy-draw.js';   // MW.513: another program's object, from its saved picture
import { fromRecord, gradFields, keepsStops } from './hatch-gradient.js';   // ORS.7: gradient fills
import { clipFromXdata } from './vpclip.js';   // ORS.16: clipped viewports
import { adjFromStrings } from './viewport-adjust.js';   // MW.87
import { setViewFromFile } from './viewport3d.js';   // MW.504
import { vportsFrom } from './dwg-vports.js';
import { gridMeta } from './gridspec.js';
import { viewStateFromRecords } from './viewstate.js';   // ORS2.13
import { trFrom, propsFromXdata, styleIsAnnotative, stFromVars, stFromCodes, ccDimFrom, dstyleMap } from './dwg-props.js';
import { dynBlockFromDwg, dynRefFromDwg, dynSource } from './dyn-blocks.js';   // 0.5 DB.2
import { pictureBlock } from './pictures.js';   // 0.5 WL.14
import { oleParts, oleCorners, fromB64 } from './ole.js';
import { clipFromFilter, cellClip } from './xclip.js';   // 0.5 WL.16
import { planMatrix, toPlan, isFlipped, isTilted, extOf } from './ocs.js';   // 0.6 DF.1: objects in their own coordinate system
import { fcfStyle, MAX_STRING } from './fcf.js';   // MW.1342
import { xrecFromDwg } from './xrec.js';   // s-3210: other programs' data records on objects
import { readAssoc } from './dwg-assoc.js';   // s-3255: another program's dimension associations
import { keepFrom, keepXrecords } from './dwg-keep.js';   // 0.6.1: SPLINE / MULTILEADER kept for Save
import { dimFromModel, dimxApply } from './dims-file.js';   // ORS.6: ordinate, arc length and jogged dimensions; a dimension's extras
import { ARROWS } from './dimstyle.js';
import { MLEADER_DEFAULTS } from './leader.js';
import { mleaderFromModel } from './mleader-file.js';   // ORS.15: multileaders with several leader lines or a block stay editable
import { sortOrderOf } from './sortents.js';   // ORS.4: another program's saved draw order
import { keptFromDwg, SOLID_TYPES } from './acis-cad.js';
import { SURFACE_TYPES, MESH_TYPES, loadReader } from './acis-plan.js';   // 0.7 D7.25: other programs' 3D solids, kept
import { groupTagger } from './groups.js';   // ORS.8: a file's GROUP objects become CadCraft groups
import { runNow, runSliced, ticker } from './slices.js';   // 0.11 PERF.9: the same build, in slices on the page
import { readLayerRows } from './layer-xdata.js';   // MW.1344

export const VERSIONS = {
  AC1006: 'R10', AC1009: 'R12', AC1012: 'R13', AC1014: 'R14', AC1015: '2000', AC1018: '2004',
  AC1021: '2007', AC1024: '2010', AC1027: '2013', AC1032: '2018',
};
/**
 * 0.6 DF.11: a DWG older than cc-dwg reads: its release from the file's first six bytes, else null. R10 and R12 (AC1006, AC1009) are
 * read since CVT.3 (2026-12-10, lib/dwg/read-r12.js, cut from the files themselves: the ODA specification covers R13 onward only); the
 * older ones get a clear refusal (save as DXF or a newer DWG from the program that made it) instead of an empty drawing.
 */
const PRE_R13 = { AC1011: 'R12 (late)', AC1010: 'R12 (early)', AC1007: 'R10 (early)', AC1005: 'R9 (early)', AC1004: 'R9', AC1003: '2.6', AC1002: '2.5', AC1001: '2.2', 'AC2.10': '2.1', 'AC1.50': '2.0', 'AC1.40': '1.40', 'AC1.2': '1.2' };
export function preR13(tag) {
  const t6 = String(tag || '').replace(/\0+$/, '').slice(0, 6);
  if (PRE_R13[t6]) return PRE_R13[t6];
  if (/^AC1\.\d/.test(t6)) return t6.slice(2);
  if (/^MC0\.0/.test(t6)) return '1.0';
  return null;
}

const UNITS = { 1: 'inches', 2: 'feet', 3: 'miles', 4: 'millimeters', 5: 'centimeters', 6: 'meters', 7: 'kilometers', 8: 'microinches', 9: 'mils', 10: 'yards', 21: 'ussurveyfeet' };

/** What C6 converts (multileaders, leaders, pictures, wipeouts): dxf.js takes just these from a DXF's drawing model (extrasFrom). */
const EXTRA = new WeakMap();   // entity → the handle it was read from (MW.337: dxf.js puts it back where the file had it)
const extra = (e, h) => { if (e) EXTRA.set(e, h ?? null); return e; };
export const EXTRA_TYPES = ['MULTILEADER', 'LEADER', 'IMAGE', 'WIPEOUT'];

/**
 * Only the multileaders, pictures and wipeouts of a drawing model (dxf-model.js reads a DXF into the same model), as
 * dxf.js merges them into its own reading: { model: [entities], blocks: Map(name → [entities]), layouts: Map(name →
 * [entities]), anon: [the *L / *I blocks they use], notes }.
 */
export function extrasFrom(db) {
  const r = importDwg(db);
  const pick = (list) => (list || []).filter((e) => EXTRA.has(e));
  const anonNames = new Set();
  const out = { model: pick(r.entities), blocks: new Map(), layouts: new Map(), anon: [], notes: r.report.notes.filter((n) => /leader|wipeout|picture/i.test(n)) };
  for (const b of r.blocks) { const x = pick(b.entities); if (x.length) out.blocks.set(b.name, x); }
  for (const l of r.layouts) { const x = pick(l.entities); if (x.length) out.layouts.set(l.name, x); }
  for (const e of [...out.model, ...[...out.blocks.values()].flat(), ...[...out.layouts.values()].flat()]) if (e.type === 'insert') anonNames.add(e.block);
  out.anon = r.blocks.filter((b) => anonNames.has(b.name));
  out.handleOf = (e) => EXTRA.get(e) ?? null;
  out.proxies = [...out.model, ...[...out.blocks.values()].flat(), ...[...out.layouts.values()].flat()].filter((e) => e.proxy);   // MW.513
  return out;
}

export function importDwg(db, opts = {}) { return runNow(importSteps(db, opts)); }
/**
 * 0.11 PERF.9 (perf-finish-11): importDwg in slices of about `budget` ms, so a big drawing's build never holds the page in one long task
 * (Plans.dwg: one task of 0.95 to 1.6 s). Same result as importDwg: the same steps in the same order (slices.js).
 */
export function importDwgAsync(db, opts = {}, { budget = 40 } = {}) { return runSliced(importSteps(db, opts), { budget }); }

function* importSteps(db, { versionTag = '' } = {}) {
  const tick = ticker(16);
  const report = { read: 0, skipped: {}, paperSpace: 0, notes: [], splines: 0 };
  if (db.report?.r12) report.notes.push(...db.report.notes);   // R10 / R12: what the reader could not read is said (a lost table puts every object on layer 0)
  const skip = (t) => { report.skipped[t] = (report.skipped[t] || 0) + 1; };

  // linetypes (0.4 C8): the table's patterns, names by handle. A complex linetype's shapes and texts come as `shapes`
  // (linetypes.js): each belongs to a pattern element (`el`) and names its shape file or text style through a STYLE record
  const ltByHandle = new Map((db.tables?.linetypes || []).map((l) => [String(l.handle || '').toUpperCase(), l.name]));
  const styleByHandle = new Map((db.tables?.styles || []).map((s) => [String(s.handle || '').toUpperCase(), s]));
  const ltShapes = (l) => {
    const out = [];
    (l.elements || []).forEach((x, el) => {
      const fl = x.flags | 0;
      if (!(fl & 6)) return;
      const st = styleByHandle.get(String(x.style ?? '').toUpperCase());
      const at = { el, x: +x.offset?.x || 0, y: +x.offset?.y || 0, s: x.scale > 0 ? x.scale : 1, r: +x.rotation || 0, ...(fl & 1 ? { abs: true } : {}), ...(fl & 8 ? { up: true } : {}) };
      if (fl & 4) { if (x.shape > 0) out.push({ ...at, n: x.shape | 0, file: String(st?.font || '') }); } else out.push({ ...at, text: String(x.text ?? ''), style: String(st?.name || '') });   // a text dash keeps its place even when its string is empty
    });
    return out;
  };
  // (a linetype without dashes, a continuous line under another name, is kept too: its name and description are the file's)
  const linetypes = (db.tables?.linetypes || []).filter((l) => l.name && !/^(byblock|bylayer|continuous)$/i.test(l.name) && !(l.flags & 16))
    .map((l) => { const shapes = ltShapes(l); return { name: l.name, description: l.description || '', pattern: (l.elements || []).map((x) => +x.length || 0), ...(shapes.length ? { shapes } : {}) }; });
  const ltName = (v) => (v === undefined || v === null || v === '' ? null : ltByHandle.get(String(v).toUpperCase()) || String(v));
  const lwMm = (v) => (v === -2 || v === -3 ? v : Number.isFinite(v) && v >= 0 ? v / 100 : undefined);   // 1/100 mm → mm; -1 by layer = absent
  const layerByHandle = new Map((db.tables?.layers || []).map((l) => [String(l.handle || '').toUpperCase(), l.name]));   // VP.1
  const vpOverrides = layerOverrides(db, ltName);   // VP.3: viewport handle → { layer: { color, lt, lw, tr } }
  // ORS3.2: the named plot style a layer points at (the plot style name dictionary's placeholder), by its name; "Normal" is none
  const psNames = new Map();
  for (const o of db.objects || []) if ((o.type === 'ACDBDICTIONARYWDFLT' || o.type === 'DICTIONARYWDFLT') && o.entries && 'Normal' in o.entries) for (const [n, hd] of Object.entries(o.entries)) if (!/^normal$/i.test(n)) psNames.set(String(hd).toUpperCase().replace(/^0+(?=.)/, ''), n.slice(0, 64));
  const psOf = (l) => (psNames.size && l.plotStyle ? psNames.get(String(l.plotStyle).toUpperCase().replace(/^0+(?=.)/, '')) : undefined);
  // MW.1670: materials another program's DWG names (the material objects themselves are not decoded): names from the material
  // dictionary (the one that holds ByBlock, ByLayer and Global), links by handle; they get the default look (materials.js)
  const matNames = new Map(), nh = (v) => String(v).toUpperCase().replace(/^0+(?=.)/, '');
  for (const o of db.objects || []) if (o.entries && 'ByLayer' in o.entries && 'ByBlock' in o.entries && 'Global' in o.entries) for (const [n, hd] of Object.entries(o.entries)) matNames.set(nh(hd), n.slice(0, 255));
  const matOf = (o) => { const n = o.material ? matNames.get(nh(o.material)) : undefined; return n && !/^(bylayer|global)$/i.test(n) ? n : undefined; };
  const layers = (db.tables?.layers || []).map((l) => {
    const c = l.color || {};
    const color = c.rgb !== undefined ? hex(c.rgb) : (Math.abs(c.index ?? 7) || 7);
    const lw = lwMm(l.lineweight);
    return { name: l.name, color, on: !l.off, frozen: !!l.frozen, locked: !!l.locked, plot: l.plot !== false && String(l.name).toUpperCase() !== 'DEFPOINTS',
      linetype: ltName(l.linetype) || 'Continuous', lineweight: lw === undefined || lw === -2 ? -3 : lw, ...bookFields(l.color), ...(l.frozenInNewViewports ? { newVpFrozen: true } : {}), ...(psOf(l) ? { pstyle: psOf(l) } : {}), ...(matOf(l) && !/^byblock$/i.test(matOf(l)) ? { mat: matOf(l) } : {}) };   // VP.2: frozen in new viewports; ORS3.2
  });

  // dimension styles: the header's settings, then each named style
  const H = db.header || {};
  const styleFrom = (src, base) => {
    const st = stFromVars(src, { ...base });   // every variable CadCraft has a key for (dwg-props.js)
    if (!(st.scale > 0)) st.scale = 1;
    for (const k of ['dec', 'adec', 'tad', 'zin']) st[k] = Math.max(0, Math.min(8, Math.round(st[k] || 0)));
    lunitOk(st);
    return st;
  };
  const hdrStyle = styleFrom(H, DIM_DEFAULTS);
  const dimStyles = new Map((db.tables?.dimstyles || []).map((d) => [String(d.name).toUpperCase(), styleFrom(d.vars || {}, hdrStyle)]));
  for (const d of db.tables?.dimstyles || []) if (styleIsAnnotative(d.xdata)) dimStyles.get(String(d.name).toUpperCase()).ann = true;   // MW.710: the style's Annotative mark
  // the settings for new dimensions: the header's (the current style, as the other program left it) — but in a file CadCraft wrote the
  // header holds no dimension settings, and its Standard style is what was current or parked (dimstyles.js, 0.7 D7.14)
  const ours = (db.tables?.appids || []).some((a) => /^cadcraft$/i.test(a.name || ''));
  // the current dimension style ($DIMSTYLE: a DWG names it by handle, a DXF by name; sg-2173). In another program's file the header's
  // settings are that style with what was changed since; in CadCraft's own they are the style's own record.
  const curDim = (db.tables?.dimstyles || []).find((d) => d.name && !(d.flags & 16) && (d.handle === H.DIMSTYLE || String(d.name).toUpperCase() === String(H.DIMSTYLE || '').toUpperCase()));
  const curDimName = curDim && !/^standard$/i.test(curDim.name) ? String(curDim.name) : null;
  const curLayerRec = (db.tables?.layers || []).find((l) => l.name && ((l.handle !== undefined && l.handle === H.CLAYER) || String(l.name).toUpperCase() === String(H.CLAYER ?? '').toUpperCase()));   // FX.840: the current layer
  const curLayerName = curLayerRec ? String(curLayerRec.name) : null;
  const ownSt = ours && dimStyles.get(curDimName ? curDimName.toUpperCase() : 'STANDARD');
  let dimStyle = ownSt ? { ...ownSt } : hdrStyle;
  if (dimStyles.get(curDimName ? curDimName.toUpperCase() : 'STANDARD')?.ann) dimStyle = { ...dimStyle, ann: true };   // MW.710: new dimensions in an annotative current style
  for (const d of db.tables?.dimstyles || []) { const st = dimStyles.get(String(d.name).toUpperCase()); const tx = d.vars?.DIMTXSTY_NAME; if (st && tx && !/^standard$/i.test(tx)) st.txsty = String(tx); }
  // the drawing's named dimension and text styles (Properties lists them; doc.dimStyles / doc.textStyles)
  const namedDimStyles = (db.tables?.dimstyles || []).filter((d) => d.name && !/^standard$/i.test(d.name) && !(d.flags & 16)).map((d) => [String(d.name), dimStyles.get(String(d.name).toUpperCase())]);
  // while another style is current, Standard's own record is kept beside the named ones (dimstyles.js parks it there)
  if (curDimName && dimStyles.get('STANDARD')) namedDimStyles.push(['Standard', { ...dimStyles.get('STANDARD') }]);
  const ownFont = (s) => (s.font && !/^txt(\.shx)?$/i.test(String(s.font))) || !!s.bigFont;   // 0.8 D8.7: Standard is kept when it names a font of its own
  const textStyles = (db.tables?.styles || []).filter((s) => s.name && !s.shapeFile && !(s.flags & 1) && !(s.flags & 16) && (!/^standard$/i.test(s.name) || ownFont(s) || styleIsAnnotative(s.xdata)))
    .map((s) => [/^standard$/i.test(s.name) ? 'Standard' : String(s.name), { font: String(s.font || ''), ...(s.bigFont ? { big: String(s.bigFont) } : {}), h: Number.isFinite(s.height) ? s.height : 0, wf: s.widthFactor > 0 ? s.widthFactor : 1, obl: Number.isFinite(s.oblique) ? s.oblique : 0, ...(styleIsAnnotative(s.xdata) ? { ann: true } : {}) }]);

  // model space and every sheet are blocks too (*Model_Space, *Paper_Space…), in file order
  const blockList = db.blocks || [];
  const model = blockList.find((b) => /^\*model_space$/i.test(b.name));
  // OLE objects (0.7 D7.23): one whose data says where it sits becomes a frame block in its own space (convert → oleObject,
  // below); the others are collected here with the space they are in, kept as they are and written back (doc.ole)
  const oleUnplaced = new Set(), olePictures = new Map();
  const blocks = [];
  let anonN = 0;   // *L (multileaders drawn as parts) and *I (picture frames) blocks made here
  const taken = new Set(blockList.map((b) => String(b.name).toUpperCase()));
  const freeName = (pre) => { let n; do n = pre + (++anonN); while (taken.has(n.toUpperCase())); taken.add(n.toUpperCase()); return n; };
  const pdfDefs = new Map((db.objects || []).filter((o) => o.type === 'PDFDEFINITION').map((o) => [o.handle, o]));
  const imageDefs = new Map((db.objects || []).filter((o) => o.type === 'IMAGEDEF').map((o) => [o.handle, o]));
  const objByH = new Map((db.objects || []).map((o) => [String(o.handle), o]));   // dictionaries and filters by handle (WL.16)
  const assoc = readAssoc(db);   // s-3255 (dwg-assoc.js)
  const tagGroups = groupTagger(db.objects);   // ORS.8: null when the file has no groups
  let parametric = null;   // CadCraft's constraints (gcons.js): block CADCRAFT_PARAMETRIC
  let plotStyles = null;   // CadCraft's plot style tables: block CADCRAFT_PLOTSTYLES
  let laser = null;   // the Laser panel's settings: block CADCRAFT_LASER (laser-file.js, 0.7 SU.772)
  let mleaderStyles = null;   // MW.1204: block CADCRAFT_MLSTYLES
  let kindLayers = null;   // MW.71: block CADCRAFT_KINDLAYERS (kind-layers.js)
  let reviewNotes = null;   // MW.1338: block CADCRAFT_REVNOTES (reviewnotes.js)
  let guides = null;   // VX.1: block CADCRAFT_GUIDES (guides-file.js)
  let materials = null;   // MW.1670: block CADCRAFT_MATERIALS (materials.js)
  let layerBlend = null;   // VX.6: block CADCRAFT_BLEND (blend-file.js)
  let addonData = null;   // VX.8: block CADCRAFT_ADDONDATA (addondata-file.js)
  let standards = null;   // MW.240: block CADCRAFT_STANDARDS (standards-file.js)
  let session = null;   // FX.840: block CADCRAFT_SESSION (session-file.js)
  let addons = null;   // which add-ons the data came from: block CADCRAFT_ADDONS (addons-file.js, 0.8 AL.6)
  let bparams = null;   // block parameters: block CADCRAFT_BPARAMS (blockparams-file.js, 0.11 SU.1804)
  let classes = null;   // classes, design layers, viewport class overrides: block CADCRAFT_CLASSES (classes-file.js, 0.8 SU.912)
  let selsetsData = null;   // MW.190: saved filters and selection set names
  let tablesData = null;   // ORS.1 / ORS.22: table styles, data links, custom properties: block CADCRAFT_TABLES (tables-file.js)
  let geoOwn = null;   // CadCraft's coordinate system and map layers: block CADCRAFT_GEO (geodwg.js)
  // 0.11 PERF.30: block records by handle, the first of each (what find() gave); one find per block was quadratic: every dimension has a
  // block of its own, so a drawing with 100,000 dimensions looked through 100,000 records 100,000 times
  const recordByHandle = new Map();
  for (const r of db.tables?.blockRecords || []) if (!recordByHandle.has(r.handle)) recordByHandle.set(r.handle, r);
  const recordOf = (h) => recordByHandle.get(h);
  const sortOrd = sortOrderOf(db.objects);   // ORS.4: the sort-entities tables, one per block
  const blockByRecord = new Map(), blockByName = new Map();   // the first block of each record / name (what blockList.find gave), for multileaders
  for (const b of blockList) { if (!blockByRecord.has(b.record)) blockByRecord.set(b.record, b); if (!blockByName.has(b.name)) blockByName.set(b.name, b); }
  let solidsInBlocks = 0;
  const xlinks = [];   // FX.862
  for (const b of blockList) {
    if (/^\*(model|paper)_space/i.test(b.name)) continue;
    if (isM3dBlock(b.name)) continue;   // CadCraft's 3D model and its solids: read below (own3d, read3dFromDwgSteps), never a block of the drawing
    if (isParamBlock(b.name)) { parametric = parametricText((b.entities || []).map(convert).filter(Boolean)); continue; }
    if (isStyleBlock(b.name)) { plotStyles = payloadFrom((b.entities || []).map((e) => ({ cc: xdataOf(e.xdata, 'CADCRAFT').map(([, v]) => v) }))); continue; }   // plot style tables (0.6 DC.14, plotstyle.js)
    if (isLaserBlock(b.name)) { laser = laserFromPayload((b.entities || []).map((e) => ({ cc: xdataOf(e.xdata, 'CADCRAFT').map(([, v]) => v) }))); continue; }   // 0.7 SU.772
    if (isSessionBlock(b.name)) { session = sessionFromPayload((b.entities || []).map((e) => ({ cc: xdataOf(e.xdata, 'CADCRAFT').map(([, v]) => v) }))); continue; }   // FX.840
    if (isMlStylesBlock(b.name)) { mleaderStyles = mlStylesFromPayload((b.entities || []).map((e) => ({ cc: xdataOf(e.xdata, 'CADCRAFT').map(([, v]) => v) }))); continue; }   // MW.1204
    if (isKindLayersBlock(b.name)) { kindLayers = kindLayersFromPayload((b.entities || []).map((e) => ({ cc: xdataOf(e.xdata, 'CADCRAFT').map(([, v]) => v) }))); continue; }   // MW.71
    if (isBlendBlock(b.name)) { layerBlend = blendFromPayload((b.entities || []).map((e) => ({ cc: xdataOf(e.xdata, 'CADCRAFT').map(([, v]) => v) }))); continue; }   // VX.6
    if (isAddonDataBlock(b.name)) { addonData = addonDataFromPayload((b.entities || []).map((e) => ({ cc: xdataOf(e.xdata, 'CADCRAFT').map(([, v]) => v) }))); continue; }   // VX.8
    if (isRevnotesBlock(b.name)) { reviewNotes = notesFromPayload((b.entities || []).map((e) => ({ cc: xdataOf(e.xdata, 'CADCRAFT').map(([, v]) => v) }))); continue; }   // MW.1338
    if (isMaterialsBlock(b.name)) { materials = materialsFromPayload((b.entities || []).map((e) => ({ cc: xdataOf(e.xdata, 'CADCRAFT').map(([, v]) => v) }))); continue; }   // MW.1670
    if (isGuidesBlock(b.name)) { guides = guidesFromPayload((b.entities || []).map((e) => ({ cc: xdataOf(e.xdata, 'CADCRAFT').map(([, v]) => v) }))); continue; }   // VX.1
    if (isStandardsBlock(b.name)) { standards = standardsFromPayload((b.entities || []).map((e) => ({ cc: xdataOf(e.xdata, 'CADCRAFT').map(([, v]) => v) }))); continue; }   // MW.240
    if (isAddonsBlock(b.name)) { addons = addonsFromPayload((b.entities || []).map((e) => ({ cc: xdataOf(e.xdata, 'CADCRAFT').map(([, v]) => v) }))); continue; }   // 0.8 AL.6
    if (isBparamsBlock(b.name)) { bparams = bparamsFromPayload((b.entities || []).map((e) => ({ cc: xdataOf(e.xdata, 'CADCRAFT').map(([, v]) => v) }))); continue; }   // 0.11 SU.1804
    if (isClassesBlock(b.name)) { classes = classesFromPayload((b.entities || []).map((e) => ({ cc: xdataOf(e.xdata, 'CADCRAFT').map(([, v]) => v) }))); continue; }   // 0.8 SU.912
    if (isSelsetsBlock(b.name)) { selsetsData = selsetsFromPayload((b.entities || []).map((e) => ({ cc: xdataOf(e.xdata, 'CADCRAFT').map(([, v]) => v) }))); continue; }   // MW.190
    if (isTablesBlock(b.name)) { tablesData = tablesFromPayload((b.entities || []).map((e) => ({ cc: xdataOf(e.xdata, 'CADCRAFT').map(([, v]) => v) }))); continue; }   // ORS.1 / ORS.22
    if (isGeoBlock(b.name)) { geoOwn = geoFromPayload((b.entities || []).map((e) => ({ cc: xdataOf(e.xdata, 'CADCRAFT').map(([, v]) => v) }))); continue; }   // 0.6 GEO-DWG
    // a dynamic block (definition or a reference's copy) keeps its hidden entities too (dyn-blocks.js, 0.5 DB.2)
    const dynB = dynBlockFromDwg(b, { convert, attdefOf, defName: b.dynamicOf ? blockList.find((x) => x.record === b.dynamicOf)?.name : null,
      record: recordOf(b.record) });
    if (dynB) {
      blocks.push({ name: b.name, base: { x: b.base?.x || 0, y: b.base?.y || 0 }, entities: dynB.entities, ...(dynB.attdefs.length ? { attdefs: dynB.attdefs } : {}), dyn: dynB.dyn });
      report.dynamicBlocks = (report.dynamicBlocks || 0) + (dynB.dyn.def ? 1 : 0);
      continue;
    }
    const ents = [], attdefs = [];
    let xlHead = null, xlRaw = null;   // FX.862: block CADCRAFT_XLINK_n: a loaded link's objects (xlink-file.js)
    if (isXlinkBlock(b.name)) for (const e of b.entities || []) { const h = e.type === 'POINT' ? xlinkFromText(xdataOf(e.xdata, 'CADCRAFT')[0]?.[1]) : null; if (h) { xlHead = h; xlRaw = e; break; } }
    const bUsed = new Set(), bSolids = keptFromDwg(b.entities, color, bUsed);   // sg-2323: solids, surfaces and meshes in a block: kept on it, drawn through its references
    solidsInBlocks += bSolids.length;
    for (const e of sortOrd(b.record, b.entities || [])) {   // ORS.4
      if (bUsed.has(e) || e === xlRaw) continue;
      if (e.type === 'ATTDEF') { const d = attdefOf(e); if (d) attdefs.push(d); continue; }
      const c = convert(e); if (c) ents.push(...[].concat(c));
      if (tick()) yield;
    }
    const cons = ents.filter((x) => x.constr);   // ORS2.9: the block's construction geometry goes apart (bconstruct.js)
    if (cons.length) { for (let i = ents.length - 1; i >= 0; i--) if (ents[i].constr) ents.splice(i, 1); }
    // a linked drawing (external reference: block flag 4 — the path field alone is not one, dynamic blocks' copies fill it
    // too) is kept as a link CadCraft has not loaded (xref.js)
    const link = b.flags & 12 ? { xref: { path: String(b.xrefPath || b.name), loaded: false, ...(b.flags & 8 ? { overlay: true } : {}), ...(ifcFromRecord(b.description) ? { ifc: ifcFromRecord(b.description) } : {}) } } : {};   // flag 8: an overlay (MW.242)
    if (link.xref) report.xrefs = (report.xrefs || 0) + 1;
    blocks.push({ name: b.name, base: { x: b.base?.x || 0, y: b.base?.y || 0 }, entities: link.xref ? [] : ents, ...(bSolids.length && !link.xref ? { solids: bSolids } : {}), ...(attdefs.length && !link.xref ? { attdefs } : {}), ...(cons.length && !link.xref ? { constr: cons } : {}), ...link });
    if (xlHead) xlinks.push({ head: xlHead, blk: blocks[blocks.length - 1] });
  }

  if (xlinks.length) { const had = blocks.filter((x) => x.xref && x.xref.loaded === false).length; restoreLinks(blocks, xlinks); report.xrefs = Math.max(0, (report.xrefs || 0) - (had - blocks.filter((x) => x.xref && x.xref.loaded === false).length)) || undefined; if (!report.xrefs) delete report.xrefs; }   // FX.862: autosave's copy: the loaded links are loaded again
  const entities = [];
  // other programs' 3D solids in model space (0.7 D7.25, acis-cad.js): kept as they came for the 3D tab and Save, not 2D objects
  const usedKept = new Set();
  // CadCraft's own 3DSOLIDs (s-3341, FX.1460: inside block CADCRAFT_3D, with one reference to it): its model shows them, and
  // the reference is no drawing object. When the model cannot be restored they are kept like any other program's solids.
  const own3 = own3d(db, model?.entities);
  for (const e of own3.skip) usedKept.add(e);
  const solidsKept = keptFromDwg([...(model?.entities || []).filter((e) => !usedKept.has(e)), ...own3.loose], color, usedKept);
  for (const e of sortOrd(model?.record, model?.entities || [])) {   // ORS.4
    if (usedKept.has(e)) continue;
    const c = convert(e);
    if (c) { entities.push(...[].concat(c)); report.read++; }
    if (tick()) yield;
  }
  // a layout whose block link is missing (D7.18) is kept: its paper space is the unclaimed *Paper_Space block, else it is empty and said so
  const allLayouts = (db.layouts || []).filter((l) => !/^model$/i.test(l.name || ''));
  const claimed = new Set(allLayouts.filter((l) => l.block).map((l) => l.block));
  const spare = blockList.filter((b) => /^\*paper_space\d*$/i.test(b.name || '') && b.record && !claimed.has(b.record));
  let unlinked = 0;
  const layoutObjs = allLayouts.map((l) => {
    if (l.block) return l;
    unlinked++;
    return { ...l, block: spare.shift()?.record };
  });
  const paperOf = new Map(layoutObjs.map((l) => [l.block || l, []]));
  for (const b of blockList) {
    const list = paperOf.get(b.record);
    if (!list || b === model) continue;
    for (const e of sortOrd(b.record, b.entities || [])) { const c = convert(e); if (c) list.push(...[].concat(c)); report.paperSpace++; if (tick()) yield; }   // ORS.4
  }
  // references drawn in a tilted plane (0.6 DF.1): mapped once every block is known (a shear needs a new unnamed block)
  yield;
  placeOcsInserts([entities, ...blocks.map((b) => b.entities), ...[...paperOf.values()]]);
  // attribute values: positions relative to their block (attrs.js)
  resolveAttribs([entities, ...blocks.map((b) => b.entities), ...[...paperOf.values()]], new Map(blocks.map((b) => [b.name, b])));
  // the drawing's geographic location (0.6 GEO-DWG): the model space's GEODATA (another program's, or the one CadCraft wrote)
  const msRec = (db.tables?.blockRecords || []).find((r) => /^\*model_space$/i.test(r.name || ''));
  const geodata = (db.objects || []).find((o) => o.type === 'GEODATA' && !o.undecoded && !o.damaged && (!msRec || !o.host || o.host === msRec.handle)) || null;
  const geoRead = readGeo({ payload: geoOwn, geodata, units: UNITS[H.INSUNITS] || '' });
  if (geoRead.why) report.notes.push(t('geo.read.' + geoRead.why, { name: geoRead.label || '?' }));
  if (sortOrd.moved) report.notes.push(t('dwg.read.draworder', { n: sortOrd.moved }));   // ORS.4
  if (!materials && !ours && [...matNames.values()].some((n) => !/^(bylayer|byblock|global)$/i.test(n))) report.notes.push(mw('dwg_names'));   // MW.1670
  if (report.splines) report.notes.push(t('dwg.read.splines', { n: report.splines }));
  if (report.xrefs) report.notes.push(t('dwg.read.xrefs', { n: report.xrefs }));
  if (report.mleaderBlocks) report.notes.push(t('dwg.read.mleaderblocks', { n: report.mleaderBlocks }));
  if (report.pdfs) report.notes.push(t('dwg.read.pdfs', { n: report.pdfs }));
  if (report.images) report.notes.push(t('dwg.read.images', { n: report.images }));
  if (report.dimBlocks) report.notes.push(t('dwg.read.dimblocks', { n: report.dimBlocks }));
  if (report.proxyDrawn) report.notes.push(t('dwg.read.proxy', { n: report.proxyDrawn }));

  // layouts, in tab order; the first viewport of each is the sheet itself
  const inches = H.MEASUREMENT === 0 || (H.MEASUREMENT === undefined && [1, 2, 3, 8, 9, 10, 21].includes(H.INSUNITS));
  const layouts = layoutObjs.slice().sort((a, b) => (a.tabOrder ?? 0) - (b.tabOrder ?? 0)).map((l) => {
    let list = paperOf.get(l.block || l) || [];
    if (list.some((e) => e._attribs)) resolveAttribs([list], new Map(blocks.map((b) => [b.name, b])));
    const firstVp = sheetViewport(list);   // the sheet's own viewport (D7.18); a real viewport is never taken for it
    list = list.filter((e) => e !== firstVp);
    const mn = l.limits?.min || { x: 0, y: 0 }, mx = l.limits?.max || { x: 0, y: 0 };
    // the layout's own plot settings say what its paper space is measured in (0 inches, 1 mm); MEASUREMENT only when they don't (PR getcadcraft/cadcraft#13)
    const pu = l.paper?.units, inch = pu === 0 ? true : pu === 1 ? false : inches;
    let paper = { unit: inch ? 'in' : 'mm', x0: mn.x, y0: mn.y, w: mx.x - mn.x, h: mx.y - mn.y };
    const own = firstVp?.cc;
    const pp = own ? null : plotPaper(l.paper, inch);
    if (pp && !limitsHold(paper, l.extents)) paper = { ...paper, ...pp };   // limits AutoCAD never set (12 × 9) that miss the sheet: the paper its plot settings name
    if (own && own.w > 0 && own.h > 0) paper = { unit: own.unit, x0: own.x0, y0: own.y0, w: own.w, h: own.h };
    else if (!(paper.w > 0 && paper.h > 0)) paper = firstVp ? { ...paper, x0: firstVp.x - firstVp.w / 2, y0: firstVp.y - firstVp.h / 2, w: firstVp.w, h: firstVp.h } : { ...paper, x0: 0, y0: 0, w: inch ? 11 : 297, h: inch ? 8.5 : 210 };
    paper = paperWhereAcad(paper, l, inch ? 25.4 : 1, () => drawnBox(list, blocks));
    const std = matchPaper(paper.w, paper.h, paper.unit);
    if (own?.key && std?.key === own.key) paper.key = own.key;
    else if (std) paper.key = std.key;
    // the file's printer and paper name, written back as they were (AutoCAD finds the paper by its name);
    // the names CadCraft used to write ("cust:…", "Custom_(1000.0000000000011_x_…)") are not kept
    const media = String(l.paper?.name || '').trim(), dev = String(l.paper?.printer || '').trim();
    if (media && !/^cust:/i.test(media) && !/^Custom_\(\d+\.\d{5,}/.test(media) && l.paper.w > 0 && l.paper.h > 0) {
      Object.assign(paper, { media: media.slice(0, 255), mediaW: l.paper.w, mediaH: l.paper.h, ...(dev && !/^none_device$/i.test(dev) ? { device: dev.slice(0, 255) } : {}) });
    }
    const ss = String(l.paper?.styleSheet || '').trim();   // the plot style table its page setup names (another program's "x.ctb")
    return { name: l.name || 'Layout', paper, entities: list, ...(ss ? { plotStyle: ss.slice(0, 64) } : {}) };
  });
  if (layouts.length) report.layouts = layouts.length;
  const spaceOf = (b) => {
    if (b === model) return {};
    if (!/^\*paper_space/i.test(b.name || '')) return b.flags & 4 ? null : { block: b.name };
    const i = layoutObjs.findIndex((l) => l.block === b.record);
    return i < 0 ? null : { layout: layoutObjs[i].name || 'Layout' };
  };
  const oleKept = [];
  for (const b of oleUnplaced.size ? blockList : []) {
    for (const e of b.entities || []) {
      const space = oleUnplaced.has(e) && oleKept.length < 500 ? spaceOf(b) : null;
      if (space) oleKept.push({ layer: e.layer || '0', flags: e.flags | 0, mode: e.mode | 0, data: e.data, ...space });
    }
  }
  if (report.oles) report.notes.push(t('dwg.read.oles', { n: report.oles }));
  if (report.olesDrawn) report.notes.push(t('dwg.read.oles.drawn', { n: report.olesDrawn }));
  if (report.olesSkipped) report.notes.push(t('dwg.read.oles.skipped', { n: report.olesSkipped }));
  if (report.xrecSkipped) report.notes.push(t('dwg.read.xrec.skipped', { n: report.xrecSkipped }));
  if (oleKept.length) report.notes.push(t('dwg.read.ole', { n: oleKept.length }));
  { const acisN = solidsKept.filter((k) => k.acis && !k.planOnly).length; if (acisN) report.notes.push(t('ccacis.app.kept', { n: acisN })); }
  if (solidsKept.length + solidsInBlocks) { report.notes.push(t('ccacis.app.plan', { n: solidsKept.length + solidsInBlocks })); loadReader(); }   // sg-2323: drawn on the plan as a wireframe
  if (solidsInBlocks) report.notes.push(t('ccacis.app.blocks', { n: solidsInBlocks }));
  if (unlinked) report.notes.push(t('dwg.read.layouts_nolink', { n: unlinked }));

  yield;
  return yield* read3dFromDwgSteps(db, {   // + CadCraft's 3D model from block CADCRAFT_3D (model3d.js)
    entities, layers, blocks, layouts, dimStyle, ...(layerBlend ? { layerBlend } : {}), ...(addonData ? { addonData } : {}), ...(parametric ? { parametric } : {}), ...(laser ? { laser } : {}), ...(addons ? { addons } : {}), ...(kindLayers ? { kindLayers } : {}), ...(mleaderStyles ? { mleaderStyles } : {}), ...(guides ? { guides } : {}), ...(materials ? { materials } : {}), ...(reviewNotes ? { reviewNotes } : {}), ...(standards ? { standards } : {}), ...(session ? { session } : {}), ...(curLayerName ? { currentLayer: curLayerName } : {}), ...(classes ? { classes } : {}), ...(bparams ? { bparams } : {}), ...(tablesData ? { tablesData } : {}) /* ORS.1 */, ...(selsetsData ? { selsetsData } : {}) /* MW.190 */,
    // plot styles: CadCraft's own block, else the table the Model page setup names (another program's "x.ctb")
    ...plotStylesOf(db, plotStyles, UNITS[H.INSUNITS] || ''),   // ORS3.1: + the page setups the file's plot settings make
    linetypes, ...(geoRead.geo ? { geo: geoRead.geo } : {}), ...(oleKept.length ? { ole: oleKept } : {}), ...(olePictures.size ? { pictures: [...olePictures.values()] } : {}), ...(solidsKept.length ? { solids: solidsKept } : {}),
    meta: { version: versionTag, release: VERSIONS[versionTag] || '', units: UNITS[H.INSUNITS] || '', ...(H.INSBASE && Number.isFinite(H.INSBASE.x) ? { insbase: { x: H.INSBASE.x, y: H.INSBASE.y || 0 } } : {}),
      ...(H.LTSCALE > 0 && H.LTSCALE !== 1 ? { ltscale: H.LTSCALE } : {}),
      ...(H.PSLTSCALE === 1 || H.PSLTSCALE === true ? { psltscale: 1 } : {}),   // a viewport draws the model's dashes at their size on paper (walk.js vpLtScale)
      ...wipeFrameMeta(db),   // MW.337: the file's wipeout frame setting
      ...(H.FILLMODE === 0 || H.FILLMODE === false ? { fillmode: 0 } : {}),   // ORS2.6: fills off (fillmode.js)
      ...(H.LWDISPLAY === 1 || H.LWDISPLAY === 0 ? { lwdisplay: H.LWDISPLAY } : {}),   // the drawing's own lineweight display (lwdisplay.js; the status bar's LWT follows it)
      ...((db.tables?.appids || []).map((a) => a.name).filter((n) => n && !/^(acad|cadcraft)$/i.test(n)).length ? { regapps: (db.tables.appids).map((a) => a.name).filter((n) => n && !/^(acad|cadcraft)$/i.test(n)) } : {}),   // ORS2.11: the registered applications (REGAPP)
      ...lengthFormat(H), ...angleFormat(H), ...gridFromVports(db.tables?.vports), ...(limitsFromHeader(H.LIMMIN, H.LIMMAX, H.LIMCHECK) ? { limits: limitsFromHeader(H.LIMMIN, H.LIMMAX, H.LIMCHECK) } : {}), ...scalesFrom(db) },
    views: namedViews(db.tables?.views, layouts),
    vports: splitScreen(db.tables?.vports),
    viewState: viewStateOfVports(db.tables?.vports),   // ORS2.13: the *Active record's centre and height (and the sheets' views kept in its xdata)
    ...ucsFrom(H, db.tables?.ucs, db.tables?.vports),   // DR.8: the current and named UCSs, the active view's twist
    textStyles, dimStyles: namedDimStyles, ...(curDimName ? { dimStyleName: curDimName } : {}),
    ...(report.dynamicBlocks ? { dynSrc: dynSource(db) } : {}),   // what keeps them dynamic on save
    report,
  });

  /** A DWG dimension's defining points (DXF 10 defPoint, 11 textMid, 13/14 xline1/2, 15 center) → a CadCraft dimension, or null. */
  function dimension(e) {
    const t = e.dimType ?? 0;
    const P = (p) => (p && Number.isFinite(p.x) && Number.isFinite(p.y) ? { x: p.x, y: p.y } : null);
    const st = { ...(dimStyles.get(String(e.style || '').toUpperCase()) || dimStyle) };
    // per-dimension overrides (ACAD "DSTYLE" xdata: group code, value, …; every variable, dwg-props.js), then what only
    // CadCraft keeps (CADCRAFT "CCDIMST:…": arrowhead names, text style, true colours)
    const ds = dstyleMap(xdataOf(e.xdata, 'ACAD'));
    if (ds.size) stFromCodes((c) => ds.get(c), st);
    ccDimFrom(xdataOf(e.xdata, 'CADCRAFT').map(([, v]) => String(v)), st);
    if (!(st.scale > 0)) st.scale = 1;
    lunitOk(st);
    const meas = typeof e.measurement === 'number' && e.measurement > 0 ? e.measurement : null;
    const close = (v) => meas === null || Math.abs(v - meas) <= 1e-6 * Math.max(1, meas);
    const text = mtextPlain(String(e.text || '')).replace(/^<>$/, '');
    const tp = P(e.textMid);
    const textAt = tp && (tp.x || tp.y) ? tp : null;
    let d = null;
    if (t === 0 || t === 1) {
      const p1 = P(e.xline1), p2 = P(e.xline2), q2 = P(e.defPoint);
      if (!p1 || !p2 || !q2 || dist(p1, p2) < 1e-12) return null;
      if (t === 1) d = close(dist(p1, p2)) ? { kind: 'aligned', p1, p2, loc: q2 } : null;
      else {
        // the dimension line's angle: as recorded (DXF 50), else square to the line from p2 to its point on the line. The
        // recorded one first (0.6 DF.1): the definition point may sit on either extension line (ezdxf puts it on the first),
        // and a file that has not worked out its measurement (-1, as the ODA File Converter writes) cannot rule a guess out.
        const cands = [normAngle(e.angle || 0)];
        if (dist(p2, q2) > 1e-9) cands.push(normAngle(Math.atan2(q2.y - p2.y, q2.x - p2.x) + Math.PI / 2));
        cands.push(0, Math.PI / 2);
        const rot = cands.find((r) => close(Math.abs((p2.x - p1.x) * Math.cos(r) + (p2.y - p1.y) * Math.sin(r))));
        d = rot === undefined ? null : { kind: 'linear', p1, p2, loc: q2, rot };
      }
    } else if (t === 4 || t === 3) {
      const a = P(e.defPoint), p1 = P(e.center);
      if (!a || !p1) return null;
      const c = t === 4 ? a : { x: (a.x + p1.x) / 2, y: (a.y + p1.y) / 2 };
      const r = dist(c, p1);
      if (r < 1e-12 || !close(t === 4 ? r : 2 * r)) return null;
      d = { kind: t === 4 ? 'radius' : 'diameter', c, p1, loc: textAt || p1 };
    } else if (t === 5) {
      const c = P(e.center), p1 = P(e.xline1), p2 = P(e.xline2), loc = P(e.defPoint);
      if (c && p1 && p2 && loc && dist(c, p1) > 1e-12 && dist(c, p2) > 1e-12 && dist(c, loc) > 1e-12) d = { kind: 'angular', c, p1, p2, loc };
    } else if (t === 6 || t === 8 || t === 9) d = dimFromModel(e);   // ORS.6 (dims-file.js): ordinate, arc length, jogged radius
    if (!d) return null;
    const out = { ...d, text, st };
    if ((t === 3 || t === 4) && textAt) {
      // s-3341: the file keeps where the words are, not where the leader was pointed; CadCraft's own note of it stands while
      // the words are still where that point puts them (another program that moved them wins)
      const s = xdataOf(e.xdata, 'CADCRAFT').map(([, v]) => String(v)).find((v) => v.startsWith('CCDIML:'));
      const [x, y] = s ? s.slice(7).split(',').map(Number) : [];
      if (Number.isFinite(x) && Number.isFinite(y)) {
        const q = dimTextPoint({ type: 'dim', ...out, loc: { x, y } });
        if (dist(q, textAt) <= 1e-6 * Math.max(1, dist(out.c, textAt))) out.loc = { x, y };
      }
    }
    if (e.style && !/^standard$/i.test(e.style)) out.dimstyle = String(e.style);
    if (Number.isFinite(e.textRotation) && Math.abs(e.textRotation) > 1e-12) out.trot = normAngle(e.textRotation);
    if ((t === 0 || t === 1) && Number.isFinite(e.obliqueAngle) && Math.abs(e.obliqueAngle) > 1e-9) out.obl = normAngle(e.obliqueAngle);   // slanted extension lines (DIMEDIT Oblique, 0.7 D7.14)
    return out;
  }

  /** A dimension drawn from its block. Its style's name goes along (#94: a renamed style is followed, a used one is not purged). */
  function dimShown(e, base) {
    report.dimBlocks = (report.dimBlocks || 0) + 1;
    return { type: 'insert', ...base, block: e.block, x: 0, y: 0, sx: 1, sy: 1, rot: 0, dim: true, ...(e.style && !/^standard$/i.test(e.style) ? { dimstyle: String(e.style) } : {}) };
  }

  /**
   * A LEADER → the object CadCraft's LEADER command makes (leader.js, `legacy`): its own points (world coordinates), an
   * arrowhead of its dimension style's size (with the entity's DSTYLE overrides), no landing and no words (the file's note
   * is an object of its own and is read as one).
   */
  function leader(e, base) {
    const pts = (e.vertices || []).filter((p) => p && Number.isFinite(p.x) && Number.isFinite(p.y)).map((p) => ({ x: p.x, y: p.y }));
    if (pts.length < 2) { skip('LEADER'); return null; }
    const name = String(e.style || '');
    const st = { ...(dimStyles.get(name.toUpperCase()) || dimStyle) };
    const acad = xdataOf(e.xdata, 'ACAD'), ds = dstyleMap(acad);
    if (ds.size) stFromCodes((c) => ds.get(c), st);
    const scale = st.scale > 0 ? st.scale : 1;
    const asz = (st.asz >= 0 ? st.asz : MLEADER_DEFAULTS.asz) * scale;
    // the style's leader arrowhead (DIMLDRBLK), by its block's name: _DOT, _NONE, _OPEN30 …
    const rec = (db.tables?.dimstyles || []).find((d) => String(d.name).toUpperCase() === name.toUpperCase());
    const kind = String(rec?.vars?.DIMLDRBLK_NAME || '').replace(/^_/, '').toUpperCase();
    const arrow = e.arrowhead === false || e.arrowhead === 0 ? 'NONE' : kind && ARROWS.includes(kind) ? kind : '';
    report.leaders = (report.leaders || 0) + 1;
    return {
      type: 'mleader', ...base, pts, dir: pts[pts.length - 1].x >= pts[pts.length - 2].x ? 1 : -1, s: '', h: st.txt > 0 ? st.txt * scale : asz || MLEADER_DEFAULTS.asz, legacy: true,
      st: { asz, dogleg: 0, gap: Math.abs(st.gap ?? 0.625) * scale, ...(arrow ? { arrow } : {}) },
      ...(e.pathType === 1 ? { curve: true } : {}), ...(name && !/^standard$/i.test(name) ? { dimstyle: name } : {}),
    };
  }

  /**
   * 0.4 C6. A MULTILEADER with one leader line and text → CadCraft's own editable multileader (leader.js shape: pts[0] the
   * arrowhead's tip, the last point where the landing starts); one with no words is the same (s-3341);
   * any other (block content, several leaders, a spline) →
   * what it draws (lines, filled arrowheads, the landing, the text, the block with its attribute values) in an unnamed
   * block, so it still moves as one.
   */
  function multileader(e, base) {
    const cx = e.context || {};
    const roots = cx.roots || [];
    const P = (p) => ({ x: p.x, y: p.y });
    const label = cx.hasText && cx.text?.label ? mtextPlain(String(cx.text.label)) : '';
    const asz = cx.arrowSize ?? e.arrowSize ?? 0, h = cx.textHeight > 0 ? cx.textHeight : asz || 2.5;
    const r0 = roots[0], l0 = r0?.lines?.[0];
    {   // ORS.15 (mleader-file.js): several leader lines to one landing, or a block as content → CadCraft's own editable multileader too
      const bc0 = cx.hasBlock && cx.block, bh0 = bc0 && (bc0.blockHandle ?? bc0.handle);
      const one = mleaderFromModel(e, { label, asz, h, plain: mtextPlain, blockDef: bc0 ? (blockByRecord.get(bh0) || blockByName.get(bc0.name)) : null });
      if (one) { report.mleaders = (report.mleaders || 0) + 1; return { type: 'mleader', ...base, ...one }; }
    }
    if (roots.length === 1 && r0.lines?.length === 1 && !cx.hasBlock && e.leaderType !== 2 && r0.connection && l0.points?.length) {
      const pts = [...l0.points, r0.connection].map(P);
      const dir = (r0.direction?.x ?? 1) < 0 ? -1 : 1;
      const dogleg = e.doglegEnabled !== false ? r0.landingDistance ?? r0.doglegLength ?? e.landingDistance ?? 0 : 0;   // readDwg / dxf-model.js names
      const ww = cx.text?.width > 0 ? cx.text.width : 0, ls = cx.text?.lineSpacing > 0 && cx.text.lineSpacing !== 1 ? cx.text.lineSpacing : 0;
      report.mleaders = (report.mleaders || 0) + 1;
      return { type: 'mleader', ...base, pts, dir, s: label, h, ...(ww ? { ww } : {}), ...(ls ? { ls } : {}), st: { asz, dogleg, ...(Number.isFinite(cx.landingGap) ? { gap: cx.landingGap } : {}) } };
    }
    const parts = [];
    for (const r of roots) {
      for (const l of r.lines || []) {
        const pts = [...(l.points || []), ...(r.connection ? [r.connection] : [])].map(P);
        if (pts.length < 2) continue;
        if (e.leaderType !== 0) parts.push({ type: 'poly', layer: '0', color: 0, closed: false, pts: pts.map((p) => ({ ...p, b: 0 })) });
        const a = pts[0], b = pts[1], d = dist(a, b);
        if (asz > 0 && d > 0) {   // a closed filled arrowhead at the first point
          const ux = (b.x - a.x) / d, uy = (b.y - a.y) / d, bx = a.x + ux * asz, by = a.y + uy * asz, hw = asz / 6;
          parts.push({ type: 'hatch', layer: '0', color: 0, solid: true, loops: [[a.x, a.y, bx - uy * hw, by + ux * hw, bx + uy * hw, by - ux * hw, a.x, a.y]] });
        }
      }
      const dl = r.landingDistance ?? r.doglegLength ?? e.landingDistance;
      if (r.connection && e.doglegEnabled && r.direction && dl) parts.push({ type: 'line', layer: '0', color: 0, x1: r.connection.x, y1: r.connection.y, x2: r.connection.x + r.direction.x * dl, y2: r.connection.y + r.direction.y * dl });
    }
    if (label && cx.text?.location) {
      const t = cx.text, ap = Math.max(0, (t.alignment || 1) - 1);
      const rot = t.direction && (t.direction.x || t.direction.y) ? Math.atan2(t.direction.y, t.direction.x) : 0;
      parts.push({ type: 'text', layer: '0', color: 0, x: t.location.x, y: t.location.y, h, rot: normAngle(rot), s: label, ha: ['left', 'center', 'right'][ap % 3], va: 'top', ...(t.width > 0 ? { ww: t.width } : {}) });
    }
    const bc = cx.hasBlock && cx.block;
    const bh = bc && (bc.blockHandle ?? bc.handle);
    const src = bc && (blockByRecord.get(bh) || blockByName.get(bc.name));
    if (bc && src) {
      const tags = new Map((src.entities || []).filter((x) => x.type === 'ATTDEF').map((x) => [x.handle, x.tag]));
      const attrs = {};
      for (const a of e.blockLabels || []) if (tags.has(a.attdefHandle)) attrs[tags.get(a.attdefHandle)] = mtextPlain(String(a.text ?? ''));
      const t = bc.matrix;
      const sx = bc.scale?.x || 1, sy = bc.scale?.y || 1;
      const at = t && t.length === 16 ? { x: t[3], y: t[7] } : P(bc.location);
      const rot = t && t.length === 16 ? Math.atan2(t[4], t[0]) : bc.rotation || 0;
      // the block is placed by its base point at the matrix's origin (the matrix already holds the base offset: none here)
      parts.push({ type: 'insert', layer: '0', color: 0, block: src.name, x: at.x, y: at.y, sx, sy, rot: normAngle(rot), ...(Object.keys(attrs).length ? { attrs } : {}) });
    }
    if (!parts.length) { skip('MULTILEADER'); return null; }   // nothing it could draw
    const name = freeName('*L');
    blocks.push({ name, base: { x: 0, y: 0 }, entities: parts });
    report.mleaderBlocks = (report.mleaderBlocks || 0) + 1;
    return { type: 'insert', ...base, block: name, x: 0, y: 0, sx: 1, sy: 1, rot: 0 };
  }

  /**
   * 0.4 C6. An IMAGE → its frame (the clip boundary when clipped) with the picture's file name inside, as one unnamed
   * block (pictures.js shows the picture once it has the file); a WIPEOUT → its frame. Pixel → world as the DXF reference has it: the
   * insertion point is the lower-left corner, u one pixel along the width, v one pixel up; boundary y runs down.
   */
  function picture(e, base) {
    const u = e.u, v = e.v, p = e.insert, w = e.size?.x, h = e.size?.y;
    if (!u || !v || !p || !(w > 0) || !(h > 0)) { skip(e.type); return null; }
    const W = (q) => ({ x: p.x + (q.x + 0.5) * u.x + (h - 0.5 - q.y) * v.x, y: p.y + (q.x + 0.5) * u.y + (h - 0.5 - q.y) * v.y, b: 0 });
    let clip = e.clipping && Array.isArray(e.clip) && e.clip.length >= 2 ? e.clip : [{ x: -0.5, y: -0.5 }, { x: w - 0.5, y: h - 0.5 }];
    if (clip.length === 2) { const [a, b] = clip; clip = [{ x: a.x, y: a.y }, { x: b.x, y: a.y }, { x: b.x, y: b.y }, { x: a.x, y: b.y }]; }
    const frame = { type: 'poly', closed: true, pts: clip.map(W) };
    if (e.type === 'WIPEOUT') {   // MW.337: a wipeout hides what is under it (walk.js): its outline as a closed polyline marked `wipeout`
      report.wipeouts = (report.wipeouts || 0) + 1;
      const pts = frame.pts.slice();
      if (pts.length > 3 && Math.hypot(pts[0].x - pts[pts.length - 1].x, pts[0].y - pts[pts.length - 1].y) < 1e-9 * (1 + Math.abs(pts[0].x) + Math.abs(pts[0].y))) pts.pop();   // the file repeats the first corner
      return { ...frame, pts, ...base, wipeout: true };
    }
    const def = imageDefs.get(e.def);
    const file = String(def?.fileName || '').trim() || 'image';
    // the picture's placement on its frame (pictures.js): lower-left corner, one pixel along and up, its size in pixels
    const pic = { file, x: p.x, y: p.y, ux: u.x, uy: u.y, vx: v.x, vy: v.y, w, h, ...(e.fade > 0 ? { fade: e.fade } : {}), ...(Number.isFinite(e.brightness) && e.brightness !== 50 ? { brightness: e.brightness } : {}), ...(Number.isFinite(e.contrast) && e.contrast !== 50 ? { contrast: e.contrast } : {}), ...ccAdjOf(e), ...(e.displayFlags & 8 ? { transparent: true } : {}), ...layerOfXdata(e) };
    const name = freeName('*I');
    blocks.push(pictureBlock(name, pic, e.clipping && Array.isArray(e.clip) && e.clip.length >= 2 ? frame.pts : null));
    report.images = (report.images || 0) + 1;
    return { type: 'insert', ...base, block: name, x: 0, y: 0, sx: 1, sy: 1, rot: 0 };
  }

  /** An embedded object → a reference to its frame block (ole.js oleParts) where its data says it sits; else nothing here
   *  (it is kept with the drawing, above): no position is made up. */
  function oleObject(e, base) {
    const data = fromB64(e.data);
    if (!oleCorners(data)) { oleUnplaced.add(e); return null; }
    const name = freeName('*O');
    const { block, insert, picture, pictures, vector } = oleParts({ data, dwg: { flags: e.flags | 0, mode: e.mode | 0, lock: e.lockAspect | 0, acad: xdataOf(e.xdata, 'ACAD') } }, name);
    blocks.push(block);
    if (picture) olePictures.set(picture.key, picture);
    for (const pc of pictures || []) olePictures.set(pc.key, pc);
    report.oles = (report.oles || 0) + 1;
    if (vector?.drawn) report.olesDrawn = (report.olesDrawn || 0) + 1;   // FX.613: drawn from its metafile
    if (vector?.skipped) report.olesSkipped = (report.olesSkipped || 0) + vector.skipped;
    return { ...insert, ...base };
  }

  /**
   * 0.7 D7.24: a PDFUNDERLAY → a reference to an underlay block (pdfmodel.js): the frame of the page (A4 until the PDF is given:
   * the file does not say how big the page is) with the clip, and the file's name. The PDF itself is not in the DWG.
   */
  function pdfUnderlay(e, base) {
    if (!e.insertion || !e.scale || !Number.isFinite(e.insertion.x) || !Number.isFinite(e.insertion.y)) { skip(e.type); return null; }
    const def = pdfDefs.get(e.definition);
    const name = freeName('*P');
    const { block, insert } = underlayParts({ file: def?.file, page: def?.page, insertion: e.insertion, scale: { x: e.scale.x || 1, y: e.scale.y || e.scale.x || 1 }, rotation: e.rotation, flags: e.flags, contrast: e.contrast, fade: e.fade, clip: e.clip }, name);
    blocks.push(block);
    report.pdfs = (report.pdfs || 0) + 1;
    return { ...insert, ...base };
  }

  /** An object's own linetype, lineweight and linetype scale (absent = by layer, as CadCraft keeps them). */
  function styleOf(e) {
    const o = {};
    const n = ltName(e.linetype);
    if (n && !/^bylayer$/i.test(n)) o.lt = /^byblock$/i.test(n) ? 'ByBlock' : /^continuous$/i.test(n) ? 'Continuous' : n;
    const w = lwMm(e.lineweight);
    if (w !== undefined) o.lw = w;
    if (Number.isFinite(e.ltscale) && e.ltscale > 0 && Math.abs(e.ltscale - 1) > 1e-12) o.lts = e.ltscale;
    return o;
  }

  /**
   * 0.6 DF.1: an object kept in its own coordinate system (an extrusion other than +Z: drawn from below, mirrored in another
   * program, or in a tilted plane) → the plan (ocs.js). Block references wait for placeOcsInserts (a shear needs the block).
   */
  function inPlan(c, e) {
    if (!c || !OCS_TYPES.has(e.type)) return c;
    if (keepsPlane(e)) { for (const x of [].concat(c)) if (x && KEEPS.has(x.type)) x.ext = extOf(e.extrusion); return c; }   // MW.280: on a tilted plane: kept there, the 2D tabs draw its plan shadow
    const m = planMatrix(e.extrusion, ocsElevation(e));
    if (!m) return c;
    report.ocs = (report.ocs || 0) + 1;
    return [].concat(c).map((x) => (x.type === 'insert' ? Object.assign(x, { _ocs: m }) : toPlan(x, m))).flat().filter(Boolean);
  }
  function placeOcsInserts(lists) {
    const byName = new Map(blocks.map((b) => [b.name, b]));
    const makeBlock = (ents) => { const name = freeName('*T'); const b = { name, base: { x: 0, y: 0 }, entities: ents }; blocks.push(b); byName.set(name, b); return name; };
    for (const list of lists) for (let i = 0; i < list.length; i++) {
      const x = list[i];
      if (!x || !x._ocs) continue;
      const m = x._ocs; delete x._ocs;
      const y = toPlan(x, m, { blocks: byName, makeBlock });
      list[i] = Array.isArray(y) ? y[0] : y;
    }
  }

  /** One model entity → CadCraft's, with CadCraft's own xdata keys (CCREF) kept. */
  function convert(e) {
    const c = withProps(tagFromXdata(inPlan(convertBase(e), e), e.xdata), e);
    const one = Array.isArray(c) ? c[0] : c;
    if (e.extDict && one && !Array.isArray(c)) {
      const kept = keepXrecords(e, objByH);
      if (kept) one._dwgXrecords = kept;
    }
    if (tagGroups && one && typeof one === 'object') tagGroups(one, e.handle);   // ORS.8
    if (one && typeof one === 'object' && e.extDict) { const x = xrecFromDwg(e, objByH); if (x.records) one.xrec = x.records; if (x.skipped) report.xrecSkipped = (report.xrecSkipped || 0) + x.skipped; }   // s-3210
    if (one && (e.type === 'SPLINE' || e.type === 'MULTILEADER' || e.type === 'MLEADER' || e.type === 'LEADER' || /DIMENSION/.test(e.type))) {   // 0.6.1: saved back as it came unless edited (dwg-keep.js)
      const k = keepFrom(e, db, one);
      if (k) one._dwg = k;
    }
    if (one && one.type === 'text' && e.extDict && (e.type === 'TEXT' || e.type === 'MTEXT' || e.type === 'ATTRIB')) { const fs = dwgFieldSource(e, db, objByH); if (fs) one._fieldSrc = fs; }   // ORS.22 (fields-cad.js): a field another program wrote, where CadCraft has the same field
    if (!Array.isArray(c) || c.length === 1) assoc.tag(e, one, Array.isArray(c));   // s-3255; a block reference comes as a list of its cells
    if (e.type === 'INSERT' && e.dyn && one && one.type === 'insert') { const d = dynRefFromDwg(e); if (d) one.dyn = d; }   // a dynamic block reference (0.5 DB.2)
    if ((e.type === 'INSERT' || e.type === 'MINSERT') && one && one.type === 'insert') {   // XCLIP (0.5 WL.16): xdict → ACAD_FILTER → SPATIAL
      const f = e.extDict ? objByH.get(String(objByH.get(String(objByH.get(String(e.extDict))?.entries?.ACAD_FILTER))?.entries?.SPATIAL)) : null;
      const clip = f && f.type === 'SPATIAL_FILTER' ? clipFromFilter(f) : null;
      for (const x of [].concat(c)) if (x && x.type === 'insert') { const k = cellClip(clip, x); if (k) x.clip = k; }   // FX.782: every cell of an array reference
    }
    return c;
  }
  /** The Properties panel's fields a file keeps (P.3–P.7; dwg-props.js): transparency, thickness, Z, and what xdata holds. */
  function withProps(c, e) {
    if (!c || (Array.isArray(c) && !c.length)) return c;
    const one = Array.isArray(c) ? c[0] : c;
    if (!one || one.type === 'face3d') return c;
    const add = {};
    const tr = trFrom(e.transparency);
    if (tr !== undefined) add.tr = tr;
    if (Number.isFinite(e.thickness) && e.thickness && ['line', 'circle', 'arc', 'poly', 'point', 'text'].includes(one.type)) add.th = e.thickness;
    Object.assign(add, propsFromXdata(e.xdata));
    if (!add.mat && matOf(e)) add.mat = matOf(e);   // MW.1670
    if (one.xd && add.xd) add.xd = keepsStops({ type: 'hatch', xd: add.xd }, { type: 'hatch', xd: one.xd }) ? add.xd : { ...add.xd, ...one.xd };   // ORS.7: what the reader itself put there (a gradient read from the file's own record) wins; VX.4: unless our own data holds color stops and the record has the same two colors
    if (one.type !== 'hatch') { delete add.bg; delete add.ox; delete add.oy; delete add.assoc; }
    const ext = OCS_TYPES.has(e.type) && e.extrusion;
    const z = ext && planMatrix(ext) && !keepsPlane(e) ? (isFlipped(ext) ? -zOf(e, one.type) : 0) : zOf(e, one.type);   // a tilted plane's elevation is no height
    if (z) add.z = z;
    for (const x of [].concat(c)) Object.assign(x, add);
    if (one.type === 'line') { const z1 = e.start?.z, z2 = e.end?.z; for (const x of [].concat(c)) { delete x.z; if (z1) x.z1 = z1; if (z2) x.z2 = z2; } }
    if (one.type === 'hatch' && (add.ox || add.oy) && one.patlines) for (const l of one.patlines) { l.x -= add.ox || 0; l.y -= add.oy || 0; }   // hatch.js adds the origin back
    return c;
  }
  function zOf(e, type) {
    const fin = (v) => (Number.isFinite(v) ? v : 0);
    switch (e.type) {
      case 'CIRCLE': case 'ARC': case 'ELLIPSE': return fin(e.center?.z);
      case 'POINT': return fin(e.position?.z);
      case 'TEXT': case 'ATTRIB': return fin(e.insert?.z) || fin(e.elevation);
      case 'MTEXT': return fin(e.insert?.z);
      case 'INSERT': return type === 'insert' ? fin(e.insert?.z) : 0;
      case 'LWPOLYLINE': case 'POLYLINE_2D': return fin(e.elevation);
      case 'HATCH': return fin(e.elevation);
      case 'MULTILEADER': return type === 'mleader' ? fin(e.context?.roots?.[0]?.connection?.z) : 0;
      case 'LEADER': return fin(e.vertices?.[0]?.z);
      default: return 0;
    }
  }
  function convertBase(e) {
    if (e.invisible && !constrMarked(e)) return null;   // ORS2.9: a block's construction geometry is saved hidden, with CadCraft's mark
    const base = { layer: e.layer || '0', color: color(e), ...bookFields(e.color), ...styleOf(e) };
    // OCS types come out in their own coordinates; inPlan() maps them to the plan (ocs.js)
    const type = /^DIMENSION_/.test(e.type) ? 'DIMENSION' : e.type;
    switch (type) {
      case 'LINE': return { type: 'line', ...base, x1: e.start.x, y1: e.start.y, x2: e.end.x, y2: e.end.y };
      case 'POINT': return { type: 'point', ...base, x: e.position?.x ?? 0, y: e.position?.y ?? 0 };
      case 'CIRCLE': return { type: 'circle', ...base, cx: e.center.x, cy: e.center.y, r: e.radius };
      case 'ARC': return { type: 'arc', ...base, cx: e.center.x, cy: e.center.y, r: e.radius, a0: normAngle(e.startAngle), a1: normAngle(e.endAngle) };
      case 'LWPOLYLINE': case 'POLYLINE_2D': {
        // 16 = a spline frame's control point; a vertex without a usable place (a damaged file) is left out
        const vs = (e.vertices || []).filter((v) => !(v.flags & 16) && Number.isFinite(v.x) && Number.isFinite(v.y));
        if (vs.length < 2) return null;
        // widths (P.7): each segment's start / end when any vertex has one (the DXF reference: a constant width is not
        // used when variable widths are set), else one for the whole polyline
        const each = vs.some((v) => v.startWidth > 0 || v.endWidth > 0);
        const cw = !each && e.constantWidth > 0 ? e.constantWidth : 0;
        const wd = (x) => (Number.isFinite(x) && x > 0 ? x : 0);
        // linetype generation (PLINEGEN): off = the pattern starts again at every vertex, as other programs draw it
        const gen = e.type === 'LWPOLYLINE' ? !!e.plinegen : !!((e.flags | 0) & 128);
        return { type: 'poly', ...base, closed: !!e.closed, ...(cw ? { w: cw } : {}), ...(gen ? {} : { lgen: false }),
          pts: vs.map((v) => ({ x: v.x, y: v.y, b: Number.isFinite(v.bulge) ? v.bulge : 0, ...(each ? { sw: wd(v.startWidth), ew: wd(v.endWidth) } : {}) })) };
      }
      case 'POLYLINE_3D': {
        const vs = (e.vertices || []).filter((v) => !(v.flags & 16) && Number.isFinite(v.x) && Number.isFinite(v.y));
        return vs.length >= 2 ? { type: 'poly', ...base, closed: !!e.closed, pts: vs.map((v) => ({ x: v.x, y: v.y, b: 0 })) } : null;
      }
      case 'ELLIPSE': return { type: 'ellipse', ...base, cx: e.center.x, cy: e.center.y, mx: e.majorAxis.x, my: e.majorAxis.y, ratio: e.ratio || 1, t0: e.startParam ?? 0, t1: e.endParam ?? TAU };
      case 'SPLINE': {   // a real spline (0.7 D7.10, spline.js); one not edited since it was opened is still written back as it came (dwg-keep.js)
        const hasCtrl = e.control && e.control.length;
        const sp = splineFromFile({ degree: e.degree, closed: !!e.closed || !!((e.flags | 0) & 1), periodic: !!e.periodic, ctrl: hasCtrl ? e.control : e.approxControl,
          weights: hasCtrl && e.weights ? e.weights : (hasCtrl && e.control.some((p) => Number.isFinite(p.w)) ? e.control.map((p) => (Number.isFinite(p.w) ? p.w : 1)) : null),
          knots: hasCtrl ? e.knots : e.approxKnots, fit: e.fit, st: e.startTangent, et: e.endTangent });
        if (!sp) { skip('SPLINE'); return null; }
        report.splines++;
        return { ...(closedFitOf(e, sp) || sp), ...base };
      }
      case 'TEXT': case 'ATTRIB': {
        const t = textOf(e, base);
        if (e.type === 'ATTRIB') return t && e.tag ? { ...t, tag: e.tag, ...(e.flags & 1 ? { invisible: true } : {}) } : null;
        return t && t.s.trim() ? t : null;
      }
      case 'MTEXT': {
        const rich = mtextRich(String(e.value || ''));   // codes kept as `mt` (mtext.js, 0.7 D7.17)
        const s = rich ? rich.s : mtextPlain(String(e.value || ''));
        if (!s.trim() || !e.height) return null;
        const rot = e.xAxis && (e.xAxis.x || e.xAxis.y) ? Math.atan2(e.xAxis.y, e.xAxis.x) : 0;
        const ap = (e.attach || 1) - 1;
        const ww = e.width > 0 ? e.width : 0, ls = e.lineSpacing > 0 && e.lineSpacing !== 1 ? e.lineSpacing : 0;
        const q = /^\\Q(-?[\d.]+);/.exec(String(e.value || ''));   // an oblique angle as the text's first format code (how CadCraft writes it)
        const obl = q && Number.isFinite(+q[1]) && +q[1] ? +q[1] * Math.PI / 180 : 0;
        return { type: 'text', ...base, x: e.insert.x, y: e.insert.y, h: e.height, rot: normAngle(rot), s, ha: ['left', 'center', 'right'][ap % 3], va: ['top', 'middle', 'bottom'][Math.floor(ap / 3)], ...(ww ? { ww } : {}), ...(ls ? { ls } : {}),
          ...styleName(e.style), ...(obl ? { obl } : {}), ...(rich ? { mt: rich.mt } : {}), ...maskOf(e) };
      }
      case 'SOLID': case 'TRACE': {
        const p = e.points || [];   // DXF order: the outline runs 1, 2, 4, 3
        const c = solidOutline(p.map((q) => q && [q.x, q.y]));
        // sol: the four corners as they came, to write the SOLID back unchanged (dwg-save.js)
        const sol = p.length === 4 && p.every((q) => q && Number.isFinite(q.x) && Number.isFinite(q.y)) ? p.flatMap((q) => [q.x, q.y]) : null;
        return { type: 'hatch', ...base, solid: true, loops: [[...c.flat(), ...c[0]]], ...(sol ? { sol } : {}) };
      }
      case 'HATCH': {
        const loops = hatchLoops(e);
        if (!loops.length) { skip(t('dwg-import.hatch_boundary_not_read')); return null; }
        const h = { type: 'hatch', ...base, solid: !!e.solid, pattern: e.pattern || '', loops };
        if (e.style === 1) h.island = 'outer'; else if (e.style === 2) h.island = 'ignore';   // island detection (P.7)
        if (e.associative) h.assoc = true;
        if (e.gradient) Object.assign(h, gradFields(fromRecord(e.gradient)));   // ORS.7: a real gradient hatch
        if (!e.solid) {
          if (e.scale > 0) h.pscale = e.scale;
          if (e.angle) h.pangle = normAngle(e.angle);
          // the file's own pattern lines (drawing units, already scaled and turned): hatch.js draws them as they are
          const pl = (e.patternLines || []).filter((l) => [l.angle, l.base?.x, l.base?.y, l.offset?.x, l.offset?.y].every(Number.isFinite));
          if (pl.length && pl.length <= 64) h.patlines = pl.map((l) => {
            const ca = Math.cos(l.angle), sa = Math.sin(l.angle);
            return { angle: l.angle * 180 / Math.PI, x: l.base.x, y: l.base.y, dx: l.offset.x * ca + l.offset.y * sa, dy: -l.offset.x * sa + l.offset.y * ca, dashes: (l.dashes || []).filter(Number.isFinite).slice(0, 32) };
          });
        }
        return h;
      }
      case 'INSERT': case 'MINSERT': {
        if (!e.block) return null;
        const ins = { type: 'insert', ...base, block: e.block, x: e.insert.x, y: e.insert.y, sx: e.scale?.x || 1, sy: e.scale?.y || 1, rot: normAngle(e.rotation || 0), ...(e.scale?.z && e.scale.z !== 1 ? { sz: e.scale.z } : {}) };
        const out = [];
        const cols = Math.max(1, e.cols || 1), rows = Math.max(1, e.rows || 1);
        const c = Math.cos(ins.rot), s = Math.sin(ins.rot);
        for (let r = 0; r < rows; r++) for (let k = 0; k < cols; k++) {
          const dx = k * (e.colSpacing || 0), dy = r * (e.rowSpacing || 0);
          out.push({ ...ins, x: ins.x + dx * c - dy * s, y: ins.y + dx * s + dy * c, ...(dx || dy ? { _cell: { x: dx / ins.sx, y: dy / ins.sy } } : {}) });
        }
        // attribute values go on the (first) reference; resolveAttribs places them on its block
        out[0]._attribs = [];
        // a dynamic reference's attributes its visibility state hides are flagged invisible (the object's own flag) and keep
        // their value: read them too, the block's state decides what shows (0.6.1 FIX-061-DYN-ATTRS; geom.attdefHidden)
        for (const a of e.attribs || []) { if (a.invisible && !e.dyn) continue; const t = convert({ ...a, invisible: false, type: 'ATTRIB' }); if (t) out[0]._attribs.push(t); }
        { const fa = attribFieldSources(out[0]._attribs); if (fa) out[0]._fieldAttrs = fa; }   // ORS.22: attribute values that are fields
        return out;
      }
      case '3DFACE': return face3dFromDwg(e, base);   // the 3D tab's faces (model3d.js), never a 2D object
      case 'MULTILEADER': return extra(multileader(e, base), e.handle);
      case 'LEADER': return extra(leader(e, base), e.handle);
      case 'TOLERANCE': {   // MW.1342: a feature control frame
        const s = String(e.text ?? '').slice(0, MAX_STRING);
        if (!s.trim() || !e.insert || !Number.isFinite(e.insert.x)) { skip('TOLERANCE'); return null; }
        const st = { ...(dimStyles.get(String(e.style || '').toUpperCase()) || dimStyle) };
        const ds = dstyleMap(xdataOf(e.xdata, 'ACAD'));
        if (ds.size) stFromCodes((c) => ds.get(c), st);
        ccDimFrom(xdataOf(e.xdata, 'CADCRAFT').map(([, v]) => String(v)), st);
        lunitOk(st);
        const d = e.xDirection || { x: 1, y: 0 }, rot = d.x || d.y ? normAngle(Math.atan2(d.y, d.x)) : 0;
        return { type: 'tolerance', ...base, x: e.insert.x, y: e.insert.y, ...(rot > 1e-12 && rot < TAU - 1e-12 ? { rot } : {}), ...(e.insert.z ? { z: e.insert.z } : {}), s, st: fcfStyle(st), ...(e.style && !/^standard$/i.test(e.style) ? { dimstyle: String(e.style) } : {}) };
      }
      case 'IMAGE': case 'WIPEOUT': return extra(picture(e, base), e.handle);
      case 'PDFUNDERLAY': return pdfUnderlay(e, base);
      case 'MLINE': {
        const vs = (e.vertices || []).map((v) => v.point).filter((v) => v && Number.isFinite(v.x));
        return vs.length >= 2 ? { type: 'poly', ...base, closed: !!e.closed, pts: vs.map((v) => ({ x: v.x, y: v.y, b: 0 })) } : null;
      }
      case 'DIMENSION': {
        // parametric (dynamic) constraints look like dimensions but are editing aids: never plotted
        if (/^\*LayerNameForDynamicConstraint$/i.test(e.layer || '')) { skip(t('dwg-import.dimension_parametric_constraint')); return null; }
        const d = dimension(e);
        if (d) return dimxApply(xdataOf(e.xdata, 'CADCRAFT').map(([, v]) => String(v)), { type: 'dim', ...base, ...d, ...(e.block ? { block: e.block } : {}) });   // ORS.6: + its CCDIMX extras
        if (!e.block) { skip(t('dwg-import.dimension_no_block_draw')); return null; }
        return dimShown(e, base);
      }
      case 'ARC_DIMENSION': case 'LARGE_RADIAL_DIMENSION': {   // drawn from their block when their points cannot be read
        { const d = dimension({ ...e, dimType: e.type === 'ARC_DIMENSION' ? 8 : 9 }); if (d) return dimxApply(xdataOf(e.xdata, 'CADCRAFT').map(([, v]) => String(v)), { type: 'dim', ...base, ...d, ...(e.block ? { block: e.block } : {}) }); }   // ORS.6: real arc length / jogged radius dimensions
        if (!e.block) { skip(e.type + ' (no block to draw it from)'); return null; }   // i18n-ignore: a report key (entity type), listed as is
        return dimShown(e, base);
      }
      case 'ACAD_TABLE': {
        if (!e.block) { skip(t('dwg-import.acad_table_no_block')); return null; }
        return { type: 'insert', ...base, block: e.block, ...dwgTableFields(e, db) };   // ORS.1 (tables-cad.js): at its insertion point (its block is the table's own frame), with its cells as an editable record
      }
      case 'VIEWPORT': {
        const c = e.center, t = e.viewTarget || { x: 0, y: 0 }, dc = e.viewCenter || c;
        if (!c || !(e.width > 0) || !(e.height > 0)) return null;
        const s = e.viewHeight > 0 ? e.height / e.viewHeight : 1;
        const mc = vpModelCentre(dc, t, Number.isFinite(e.twist) ? e.twist : 0);   // the view centre is turned by the twist (DCS)
        const vp = { type: 'viewport', ...base, x: c.x, y: c.y, w: e.width, h: e.height, cx: mc.x, cy: mc.y, s };
        if (Number.isFinite(e.twist) && Math.abs(e.twist) > 1e-12) vp.tw = e.twist;   // a twisted view (DR.8: viewportMatrix turns it)
        if (Number.isFinite(t.x) && Number.isFinite(t.y) && (t.x || t.y)) vp.tgt = [t.x, t.y];   // the view target, written back unchanged (dwg-save.js)
        const stt = Number(e.status) >>> 0;   // status flags (P.7): 16384 display locked, 131072 off
        if (stt & 16384) vp.locked = true;
        if (stt & 131072) vp.on = false;
        // layers frozen in this viewport (VP.1): handles → names; an unknown handle is dropped
        const frz = [...new Set((e.frozenLayers || []).map((h) => layerByHandle.get(String(h || '').toUpperCase())).filter((n) => typeof n === 'string' && n))];
        if (frz.length) vp.frz = frz;
        const lov = vpOverrides.get(String(e.handle || '').toUpperCase());   // per-viewport layer overrides (VP.3)
        if (lov) vp.lov = lov;
        // CadCraft's own record of the sheet on its first viewport (dwg-save.js; as in its DXF): name, unit, size key, paper
        const vclip = clipFromXdata(e.xdata); if (vclip) vp.clip = vclip;   // ORS.16: its outline
        const cc = xdataOf(e.xdata, 'CADCRAFT').map(([, v]) => v);
        const vadj = adjFromStrings(cc); if (vadj) vp.adj = vadj;   // MW.87
        setViewFromFile(vp, { dir: e.viewDirection, mode: e.renderMode ?? undefined, strings: cc });   // MW.504: a turned view direction opens as that view
        if (cc[0] === 'LAYOUT' && [4, 5, 6, 7].every((i) => Number.isFinite(+cc[i]))) vp.cc = { unit: cc[2] === 'in' ? 'in' : 'mm', key: String(cc[3] || ''), x0: +cc[4], y0: +cc[5], w: +cc[6], h: +cc[7] };
        return vp;
      }
      case 'XLINE': case 'RAY': {   // construction lines (0.5 DR.7): a point and a unit direction, as cad-draw's DR.6 has them
        const d = e.direction, n = d ? Math.hypot(d.x, d.y) : 0;
        if (!e.start || !Number.isFinite(e.start.x) || !(n > 1e-12)) { skip(e.type); return null; }
        return { type: type === 'XLINE' ? 'xline' : 'ray', ...base, x: e.start.x, y: e.start.y, dx: d.x / n, dy: d.y / n };   // world coordinates (no OCS)
      }
      case 'ATTDEF': return null;   // ATTDEFs are read with their block (attdefOf)
      case 'OLE2FRAME': case 'OLEFRAME': if (typeof e.data === 'string' && e.data) return oleObject(e, base); skip(e.type); return null;   // 0.7 D7.23
      default: {
        const p = proxyObject(e, base, db, freeName);   // MW.513
        if (p) { blocks.push(p.block); report.proxyDrawn = (report.proxyDrawn || 0) + 1; return extra(p.insert, e.handle); }
        skip(e.type === 'UNKNOWN' ? e.dxfName || 'UNKNOWN' : e.type); return null;
      }
    }
  }
}

/** TEXT, ATTRIB or ATTDEF → a text entity (value may be empty), or null without a height. */
function textOf(e, base) {
  if (!e.height || !e.insert) return null;
  const s = plain(e.value);
  const h = e.hAlign || 0, v = e.vAlign || 0;
  const aligned = h !== 0 || v !== 0;
  // DXF 11 (align) is the anchor of every justification but left/baseline, aligned (3) and fit (5)
  const ap = aligned && h !== 3 && h !== 5 && e.align && (e.align.x || e.align.y) ? e.align : null;
  const p = ap || e.insert;
  return {
    type: 'text', ...base, x: p.x, y: p.y, h: e.height, rot: normAngle(e.rotation || 0), wf: e.widthFactor || 1, s,
    ha: h === 1 || h === 4 ? 'center' : h === 2 ? 'right' : 'left',
    va: h === 4 || v === 2 ? 'middle' : v === 3 ? 'top' : v === 1 ? 'bottom' : 'baseline',
    ...styleName(e.style), ...(Number.isFinite(e.oblique) && Math.abs(e.oblique) > 1e-12 ? { obl: e.oblique } : {}),
  };
}

/**
 * MTEXT's background mask (0.5 WL.8: DWG/DXF 90 flags, 63/421 colour, 45 border offset scale) → { bgm: { color, scale } }:
 * color 'bg' = the drawing window's colour (flag 2), else an ACI number or '#rrggbb'.
 */
export function maskOf(e) {
  const f = Number(e.backgroundFlags) | 0;
  if (!(f & 1)) return {};
  const c = e.backgroundColor || {};
  const color = f & 2 ? 'bg' : c.rgb !== undefined ? '#' + (c.rgb & 0xffffff).toString(16).padStart(6, '0') : Math.abs(c.index ?? 7) || 7;
  const sc = Number(e.backgroundScale);
  return { bgm: { color, scale: Number.isFinite(sc) && sc >= 1 && sc <= 5 ? sc : 1.5 } };
}

/**
 * Per-viewport layer overrides (0.5 VP.3): each layer's extension dictionary holds XRECORDs ADSK_XREC_LAYER_COLOR_OVR,
 * _LINETYPE_OVR, _LINEWT_OVR, _ALPHA_OVR (and _PLOTSTYLE_OVR, kept out): pairs of 335 (the viewport) and a value — 420
 * colour word (method 0xC3 = an index in the low byte, 0xC2 = a true colour), 343 linetype, 91 lineweight (1/100 mm),
 * 440 transparency word. Spec gap: XRECORD contents; found on files ezdxf writes and the ODA File Converter re-saves.
 * → Map(viewport handle → { LayerName: { color?, lt?, lw?, tr? } })
 */
export function layerOverrides(db, ltName = (x) => x) {
  const out = new Map(), objs = new Map((db.objects || []).map((o) => [String(o.handle).toUpperCase(), o]));
  const put = (vp, layer, k, v) => { const key = String(vp || '').toUpperCase(); if (!key) return; if (!out.has(key)) out.set(key, {}); const m = out.get(key); (m[layer] || (m[layer] = {}))[k] = v; };
  for (const l of db.tables?.layers || []) {
    const d = l.extDict && objs.get(String(l.extDict).toUpperCase());
    for (const [name, h] of Object.entries(d?.entries || {})) {
      const m = /^ADSK_XREC_LAYER_(COLOR|LINETYPE|LINEWT|ALPHA)_OVR$/.exec(name), x = m && objs.get(String(h).toUpperCase());
      if (!x || x.type !== 'XRECORD') continue;
      let vp = null;
      for (const [c, v] of x.data || []) {
        if (c === 335) { vp = v; continue; }
        if (!vp) continue;
        if (m[1] === 'COLOR' && (c === 420 || c === 62)) {
          const w = Number(v) >>> 0, how = c === 62 ? 0xc3 : w >>> 24;
          if (how === 0xc2) put(vp, l.name, 'color', '#' + (w & 0xffffff).toString(16).padStart(6, '0'));
          else if (how === 0xc3 || c === 62) { const i = c === 62 ? Math.abs(Number(v)) : w & 0xff; if (i >= 1 && i <= 255) put(vp, l.name, 'color', i); }
        } else if (m[1] === 'LINETYPE' && c === 343) { const n = /^0*$/.test(String(v ?? '')) ? 'Continuous' : ltName(v); if (n) put(vp, l.name, 'lt', n); }   // no linetype at all: CadCraft up to 0.17 saved Continuous so
        else if (m[1] === 'LINEWT' && c === 91) { const n = Number(v); if (n >= 0 && n <= 211) put(vp, l.name, 'lw', n / 100); }
        else if (m[1] === 'ALPHA' && c === 440) { const tr = trFrom(Number(v)); if (tr !== undefined) put(vp, l.name, 'tr', tr); }
        else continue;
        vp = null;
      }
    }
  }
  return out;
}

/** MW.280: the objects that keep a tilted plane (`ext`, ocs.js shadowOf) instead of being flattened to the plan on reading. */
const KEEPS = new Set(['circle', 'arc', 'poly', 'text']);
const keepsPlane = (e) => ['CIRCLE', 'ARC', 'LWPOLYLINE', 'POLYLINE_2D', 'TEXT'].includes(e.type) && !!e.extrusion && isTilted(e.extrusion);

/** The entity types whose points are in their OCS (the DXF reference); the rest (LINE, POINT, ELLIPSE, MTEXT, …) are world. */
const OCS_TYPES = new Set(['CIRCLE', 'ARC', 'LWPOLYLINE', 'POLYLINE_2D', 'TEXT', 'ATTRIB', 'ATTDEF', 'INSERT', 'MINSERT', 'HATCH', 'SOLID', 'TRACE']);
/** The OCS elevation (z) of such an entity. */
function ocsElevation(e) {
  const fin = (v) => (Number.isFinite(v) ? v : 0);
  switch (e.type) {
    case 'CIRCLE': case 'ARC': return fin(e.center?.z);
    case 'TEXT': case 'ATTRIB': case 'ATTDEF': return fin(e.insert?.z) || fin(e.elevation);
    case 'INSERT': case 'MINSERT': return fin(e.insert?.z);
    case 'SOLID': case 'TRACE': return fin(e.points?.[0]?.z) || fin(e.elevation);
    default: return fin(e.elevation);
  }
}

/** A text style name other than Standard → { style } (P.7). */
function styleName(n) { return typeof n === 'string' && n && !/^standard$/i.test(n) ? { style: n } : {}; }

/** A block's ATTDEF → an attribute definition (flags 1 invisible, 2 constant, 8 preset). */
function attdefOf(e) {
  if (!e.tag) return null;
  const raw = textOf(e, { layer: e.layer || '0', color: color(e), ...bookFields(e.color) });
  const m = raw && planMatrix(e.extrusion, ocsElevation(e));
  const t = m ? toPlan(raw, m) : raw;   // 0.6 DF.1: its own coordinate system → the block's plan
  if (!t) return null;
  const fl = e.flags || 0;
  const ml = mlRead((e.xdata?.CADCRAFT || []).map(([, v]) => v));   // MW.1462
  return attdef(t, { tag: e.tag, prompt: plain(e.prompt || ''), def: ml ? mlIn(t.s) : t.s, invisible: !!(fl & 1), constant: !!(fl & 2), preset: !!(fl & 8), ...ml });
}


/** The drawing's length format ($LUNITS, $LUPREC → doc.meta.lunits / luprec, units.js codes); decimal is left out. */
/** MW.337: the file's wipeout frame setting (WIPEOUTVARIABLES: 0 hidden, 1 shown and plotted, 2 shown not plotted) → meta.wipeframe; the default is not stored. */
function wipeFrameMeta(db) {
  const v = (db.objects || []).find((o) => o.type === 'WIPEOUTVARIABLES' && !o.undecoded && !o.damaged)?.displayFrame;
  return v === 0 || v === 2 ? { wipeframe: v } : {};
}
function lengthFormat(H) {
  const lu = Math.round(+H.LUNITS), pr = Math.round(+H.LUPREC);
  const out = {};
  if (lu >= 1 && lu <= 5 && lu !== 2) out.lunits = lu;
  if (out.lunits && pr >= 0 && pr <= 8) out.luprec = pr;   // a decimal drawing's precision comes from the session block (session-file.js): a foreign file's LUPREC is its program's default
  return out;
}
/** The drawing's angle format ($AUNITS, $AUPREC → doc.meta.aunits / auprec; 0.8 SU.932); decimal degrees is left out. */
function angleFormat(H) {
  const au = Math.round(+H.AUNITS), pr = Math.round(+H.AUPREC);
  const out = {};
  if (au >= 1 && au <= 4) out.aunits = au;
  if (out.aunits && pr >= 0 && pr <= 8) out.auprec = pr;
  return out;
}
/** ORS2.13: the first *Active VPORT → the view the file was saved at ({ cx, cy, h, sheets? }) or null. */
export function viewStateOfVports(list) {
  const v = (list || []).find((x) => x && /^\*active$/i.test(x.name || ''));
  if (!v) return null;
  return viewStateFromRecords([{ cx: v.viewCenter?.x ?? v.center?.x, cy: v.viewCenter?.y ?? v.center?.y, h: v.viewHeight, sheetStrings: xdataOf(v.xdata, 'CADCRAFT').map(([, s]) => String(s)) }]);
}
/** GRID's spacing and major lines from the first *Active VPORT's CADCRAFT xdata (gridspec.js). */
function gridFromVports(list) {
  const v = (list || []).find((x) => x && /^\*active$/i.test(x.name || ''));
  return v ? gridMeta(xdataOf(v.xdata, 'CADCRAFT').map(([, s]) => s)) : {};
}
/** The VPORT table's *Active records (a split screen) → doc.vports (panes.js shape) or null; the current one comes first. */
export function splitScreen(list) {
  const recs = (list || []).filter((v) => v && /^\*active$/i.test(v.name || '')).map((v) => {
    const sheet = xdataOf(v.xdata, 'CADCRAFT').map(([, s]) => String(s)).find((s) => s.startsWith('PANESHEET:'));
    return { x0: v.lowerLeft?.x, y0: v.lowerLeft?.y, x1: v.upperRight?.x, y1: v.upperRight?.y, cx: v.viewCenter?.x ?? v.center?.x, cy: v.viewCenter?.y ?? v.center?.y,
      h: v.viewHeight, tw: Number.isFinite(v.twist) ? v.twist : 0, ...(sheet ? { sheet: sheet.slice(10) } : {}) };
  });
  return vportsFrom(recs);
}

/**
 * DR.8: $UCSORG / $UCSXDIR → the current UCS ({ x, y, ang }, null when it is the world), the UCS table → the named ones,
 * the first *Active VPORT's twist → viewTwist (one pane; a split screen keeps each pane's own). Validated in doc.load.
 */
export function ucsFrom(H, table, vports) {
  let current = ucsFromAxes(H?.UCSORG, H?.UCSXDIR, H?.UCSYDIR);   // a system on a face keeps its z (MW.280)
  if (current && !current.frame && Math.abs(current.x) < 1e-12 && Math.abs(current.y) < 1e-12 && Math.abs(current.ang) < 1e-12) current = null;
  const named = (table || []).map((u) => { const c = ucsFromAxes(u.origin, u.xAxis, u.yAxis); return c && u.name ? { name: String(u.name), ...c } : null; }).filter(Boolean);
  const act = (vports || []).find((v) => v && /^\*active$/i.test(v.name || ''));
  const tw = Number.isFinite(act?.twist) ? act.twist : 0;
  return { ...(current || named.length ? { ucs: { current, named } } : {}), ...(tw ? { viewTwist: tw } : {}) };
}

/** The VIEW table → doc.views; a paper-space view goes on the first sheet (DWG does not say which). */
function namedViews(list, layouts) {
  const out = [];
  for (const v of list || []) {
    if (!v || !v.name || !(v.width > 0) || !(v.height > 0) || !Number.isFinite(v.center?.x) || !Number.isFinite(v.center?.y)) continue;
    const t = v.target || {}, onPaper = !!v.paperSpace;
    if (onPaper && !layouts.length) continue;
    out.push({ name: String(v.name), cx: v.center.x + (t.x || 0), cy: v.center.y + (t.y || 0), w: v.width, h: v.height, ...(onPaper ? { layout: layouts[0].name } : {}) });
  }
  return out;
}

/** DIMLUNIT: 1–5 as units.js (6, Windows desktop, → 2 decimal); anything else dropped. */
function lunitOk(st) {
  if (st.lunit === undefined) return;
  const v = Math.round(+st.lunit);
  if (v >= 1 && v <= 5) st.lunit = v; else if (v === 6) st.lunit = 2; else delete st.lunit;
}

function color(e) {
  const c = e.color || {};
  if (c.rgb !== undefined) return hex(c.rgb);
  const i = c.index;
  if (i === 0) return 0;
  if (i >= 1 && i <= 255) return i;
  return null;   // ByLayer (256), none
}
/** FX.860: the color book name a file keeps with a true color → { bookColor }. */
function bookFields(c) {
  const b = c && c.rgb !== undefined ? makeBookColor(c.book, c.name, hex(c.rgb)) : null;
  return b ? { bookColor: b } : {};
}
/** The model's xdata of one application ({ APPNAME: [[code, value]…] }; names compared without case) → [[code, value]…]. */
/** ORS2.9: an object CadCraft marked as a block's construction geometry (hidden in the file, extended data CADCRAFT "CCCONSTR"). */
function constrMarked(e) { return xdataOf(e.xdata, 'CADCRAFT').some(([, v]) => v === 'CCCONSTR'); }
/** s-3341: a closed spline's fit points, which the DWG has no room for beside its control points (dwg-save.js CCFIT): taken
 *  back only when they still give the curve the file holds. */
function closedFitOf(e, sp) {
  if (sp.fit || !sp.closed) return null;
  const text = xdataOf(e.xdata, 'CADCRAFT').map(([, v]) => String(v)).filter((v) => v.startsWith('CCFIT:')).map((v) => v.slice(6)).join('');
  if (!text) return null;
  const fit = text.split(';').map((s) => { const [x, y] = s.split(',').map(Number); return { x, y }; });
  if (!fit.every((p) => Number.isFinite(p.x) && Number.isFinite(p.y))) return null;
  const n = fitSpline(fit, { closed: true });
  if (!n || n.ctrl.length !== sp.ctrl.length) return null;
  const tol = 1e-7 * Math.max(1, ...sp.ctrl.map((p) => Math.abs(p.x) + Math.abs(p.y)));
  return n.ctrl.every((p, i) => Math.hypot(p.x - sp.ctrl[i].x, p.y - sp.ctrl[i].y) <= tol) ? n : null;
}

function xdataOf(xdata, app) {
  if (!xdata || typeof xdata !== 'object') return [];
  const k = Object.keys(xdata).find((n) => n.toUpperCase() === app);
  return k && Array.isArray(xdata[k]) ? xdata[k] : [];
}
const hex = (n) => '#' + (n & 0xffffff).toString(16).padStart(6, '0');

function plain(s) {
  return unescapeText(String(s || '').replace(/%%[cC]/g, '⌀').replace(/%%[dD]/g, '°').replace(/%%[pP]/g, '±').replace(/%%[uUoO]/g, '').replace(/%%%/g, '%'));
}

function splinePoints(e) {
  // a fit-point spline with a tolerance: the reader's curve through the fit points (approx*), for drawing
  if (!(e.control && e.control.length) && e.approxControl && e.approxKnots) e = { ...e, control: e.approxControl, knots: e.approxKnots, weights: null };
  const cp = e.control || [], k = e.knots || [], p = e.degree || 3;
  // 0.6.1: the curve itself when its control points and knots are known (the reader computes them for a fit-point
  // spline when it can) — the fit points alone are only a coarse outline of it; they are the fallback
  if (!(cp.length >= 2 && k.length === cp.length + p + 1) && e.fit && e.fit.length > 1) return e.fit;
  if (cp.length < 2) return [];
  if (k.length !== cp.length + p + 1) return cp;
  const w = e.weights && e.weights.length === cp.length ? e.weights : null;
  const lo = k[p], hi = k[k.length - p - 1], n = Math.min(400, Math.max(16, cp.length * 8)), out = [];
  for (let s = 0; s <= n; s++) {
    const u = s === n ? hi - 1e-9 * (hi - lo) : lo + (hi - lo) * (s / n);
    let span = p;
    while (span < cp.length - 1 && u >= k[span + 1]) span++;
    const d = [];
    for (let j = 0; j <= p; j++) { const q = cp[span - p + j], wt = w ? w[span - p + j] : 1; d.push([q.x * wt, q.y * wt, wt]); }
    for (let r = 1; r <= p; r++) for (let j = p; j >= r; j--) {
      const i = span - p + j, den = k[i + p - r + 1] - k[i], a = den === 0 ? 0 : (u - k[i]) / den;
      d[j] = [(1 - a) * d[j - 1][0] + a * d[j][0], (1 - a) * d[j - 1][1] + a * d[j][1], (1 - a) * d[j - 1][2] + a * d[j][2]];
    }
    out.push({ x: d[p][0] / d[p][2], y: d[p][1] / d[p][2] });
  }
  return out;
}

function hatchLoops(e) {
  const rings = [];
  for (const path of e.loops || []) {
    const pts = [];
    if (path.polyline) {
      const vs = path.polyline.vertices || [], n = vs.length;
      for (let i = 0; i < n; i++) {
        const a = vs[i], b = vs[(i + 1) % n];
        pts.push(a.x, a.y);
        if (Math.abs(a.bulge || 0) > 1e-9) arcBetween(pts, a, b, a.bulge);
      }
      if (n) pts.push(vs[0].x, vs[0].y);
    } else {
      for (const ed of path.edges || []) {
        if (ed.type === 'line') pts.push(ed.start.x, ed.start.y, ed.end.x, ed.end.y);
        else if (ed.type === 'arc') {
          let s = ed.startAngle, t = ed.endAngle;
          if (ed.ccw === false) { s = -s; t = -t; }   // a clockwise edge keeps its angles measured clockwise
          let sweep = ed.ccw === false ? s - t : t - s;
          while (sweep <= 0) sweep += TAU;
          const dir = ed.ccw === false ? -1 : 1, n = Math.max(4, Math.ceil(32 * sweep / TAU));
          for (let q = 0; q <= n; q++) { const a = s + dir * sweep * q / n; pts.push(ed.center.x + ed.radius * Math.cos(a), ed.center.y + ed.radius * Math.sin(a)); }
        } else if (ed.type === 'ellipse') {
          const len = Math.hypot(ed.majorAxis.x, ed.majorAxis.y) || 1, ratio = ed.ratio || 1, rot = Math.atan2(ed.majorAxis.y, ed.majorAxis.x);
          let sweep = ed.endAngle - ed.startAngle; while (sweep <= 0) sweep += TAU;
          const n = Math.max(8, Math.ceil(48 * sweep / TAU));
          for (let q = 0; q <= n; q++) {
            const t = ed.startAngle + sweep * q / n, x = len * Math.cos(t), y = len * ratio * Math.sin(t);
            pts.push(ed.center.x + x * Math.cos(rot) - y * Math.sin(rot), ed.center.y + x * Math.sin(rot) + y * Math.cos(rot));
          }
        } else if (ed.type === 'spline') {
          for (const p of splinePoints({ fit: ed.fit, control: ed.control, knots: ed.knots, degree: ed.degree, weights: ed.weights })) pts.push(p.x, p.y);
        }
      }
    }
    if (pts.length >= 6) rings.push(pts);
  }
  return rings;
}

function arcBetween(pts, p, q, b) {
  const theta = 4 * Math.atan(b), c = Math.hypot(q.x - p.x, q.y - p.y);
  if (!c) return;
  const r = c / (2 * Math.sin(theta / 2)), mx = (p.x + q.x) / 2, my = (p.y + q.y) / 2, h = r * Math.cos(theta / 2);
  const ux = -(q.y - p.y) / c, uy = (q.x - p.x) / c, cx = mx + ux * h, cy = my + uy * h;
  const a0 = Math.atan2(p.y - cy, p.x - cx), n = Math.max(2, Math.ceil(16 * Math.abs(theta) / Math.PI));
  for (let k = 1; k < n; k++) { const t = a0 + theta * k / n; pts.push(cx + Math.abs(r) * Math.cos(t), cy + Math.abs(r) * Math.sin(t)); }
}

/**
 * The viewport that is the sheet itself, among a layout's converted paper-space entities (D7.18), or undefined.
 * CadCraft's own record (xdata) wins; else it is the viewport that shows paper space 1:1 and covers every other viewport
 * (the largest such); else, in a layout with several, the first one when it shows paper space as itself (1:1, centred on
 * itself: AutoCAD's own, sized by the sheet's last zoom) or covers all the others. A lone viewport at
 * another scale is a real one and stays. (The old rule took the first viewport found, which hid a real one listed first.)
 */
export function sheetViewport(list) {
  const vps = list.filter((e) => e.type === 'viewport');
  const own = vps.find((v) => v.cc);
  if (own) return own;
  const tol = (v) => 1e-6 * Math.max(1, v.w, v.h);
  const covers = (v, o) => Math.abs(o.x - v.x) + o.w / 2 <= v.w / 2 + tol(v) && Math.abs(o.y - v.y) + o.h / 2 <= v.h / 2 + tol(v);
  const all = (v) => vps.every((o) => o === v || covers(v, o));
  const unit = vps.filter((v) => Math.abs(v.s - 1) <= 1e-6 && all(v)).sort((a, b) => b.w * b.h - a.w * a.h);
  if (unit.length) return unit[0];
  // AutoCAD's own (ID 1) is listed first and shows paper space where it stands: 1:1, its view centre its own centre. Its size is
  // only the sheet's last zoom, so it need not cover the others; taken for a real one it showed model space 1:1 on the sheet.
  const v0 = vps[0], self = v0 && Math.abs(v0.s - 1) <= 1e-6 && !v0.tw && Math.hypot(v0.cx - v0.x, v0.cy - v0.y) <= 1e-6 * Math.max(1, v0.w, v0.h, Math.abs(v0.x), Math.abs(v0.y));
  if (vps.length > 1 && self) return v0;
  return vps.length > 1 && all(v0) ? v0 : undefined;
}

/**
 * A layout's paper from its plot settings (DWG LAYOUT): the size (stored in mm, turned by its rotation, in the sheet's unit and
 * at its plot scale) and where it lies: a window plot (type 4) lays it on the window (centred on it when the settings say so),
 * a layout plot (type 5) has it start its margins and plot origin before 0,0; other types centre it on the window. → { w, h, x0, y0 } | null
 */
export function plotPaper(p, inch) {
  if (!p || !(p.w > 0) || !(p.h > 0)) return null;
  const turn = p.rotation === 1 || p.rotation === 3, k = (inch ? 1 / 25.4 : 1) / (p.plotScale > 0 ? p.plotScale : 1);
  const w = (turn ? p.h : p.w) * k, h = (turn ? p.w : p.h) * k;
  const wn = p.windowMin, wx = p.windowMax, win = wn && wx && wx.x > wn.x && wx.y > wn.y;
  if (p.plotType === 4 && win) {
    if (p.flags & 4) return { w, h, x0: (wn.x + wx.x) / 2 - w / 2, y0: (wn.y + wx.y) / 2 - h / 2 };   // centred
    return { w, h, x0: wn.x, y0: wn.y };
  }
  if (p.plotType === 5 || !win) {
    const m = p.margins || {}, o = p.origin || { x: 0, y: 0 };
    return { w, h, x0: -((turn ? m.bottom : m.left) || 0) * k - (o.x || 0) * k, y0: -((turn ? m.left : m.bottom) || 0) * k - (o.y || 0) * k };
  }
  return { w, h, x0: (wn.x + wx.x) / 2 - w / 2, y0: (wn.y + wx.y) / 2 - h / 2 };
}
/**
 * The paper where AutoCAD shows it. AutoCAD puts a layout's paper at −(paper image origin, DXF 148/149, in mm), not at
 * the limits nor at CadCraft's own record. A file saved by an older CadCraft (origin 0, 0) and then edited in AutoCAD may
 * have its frame dragged to where AutoCAD showed the paper; CadCraft opened the paper somewhere else. When the two
 * positions disagree, the one that covers more of the layout's content wins: the extents AutoCAD writes on save or, in a
 * file saved by CadCraft (which does not write them), the box of the layout's objects, measured only then (`box`).
 */
function paperWhereAcad(paper, l, mm, box) {
  const io = l.paper?.imageOrigin;
  if (!io || !Number.isFinite(io.x) || !Number.isFinite(io.y) || !(paper.w > 0 && paper.h > 0)) return paper;
  const x0 = -io.x / mm, y0 = -io.y / mm;
  if (Math.abs(x0 - paper.x0) < 0.5 / mm && Math.abs(y0 - paper.y0) < 0.5 / mm) return paper;
  const ok = (a, b) => a && b && [a.x, a.y, b.x, b.y].every((v) => Number.isFinite(v) && Math.abs(v) < 1e15) && b.x > a.x && b.y > a.y;
  let a = l.extents?.min, b = l.extents?.max;
  if (!ok(a, b) && box) { const d = box(); if (d) { a = { x: d.minX, y: d.minY }; b = { x: d.maxX, y: d.maxY }; } }
  if (!ok(a, b)) return paper;
  const cover = (px, py) => Math.max(0, Math.min(b.x, px + paper.w) - Math.max(a.x, px)) * Math.max(0, Math.min(b.y, py + paper.h) - Math.max(a.y, py));
  const area = (b.x - a.x) * (b.y - a.y);
  return cover(x0, y0) > cover(paper.x0, paper.y0) + 0.01 * area ? { ...paper, x0, y0 } : paper;
}

/** The box of what is drawn on the layout (objects already converted), or null. */
function drawnBox(list, blocks) {
  const map = new Map(blocks.map((k) => [k.name, k]));
  const b = { minX: Infinity, minY: Infinity, maxX: -Infinity, maxY: -Infinity };
  for (const e of list) {
    let eb; try { eb = entityBounds(e, map); } catch { continue; }
    if (validBounds(eb)) { b.minX = Math.min(b.minX, eb.minX); b.minY = Math.min(b.minY, eb.minY); b.maxX = Math.max(b.maxX, eb.maxX); b.maxY = Math.max(b.maxY, eb.maxY); }
  }
  return validBounds(b) ? b : null;
}

/** Do the layout's limits hold what is drawn on it (its extents)? No extents: they stand. */
function limitsHold(paper, ext) {
  if (!(paper.w > 0 && paper.h > 0)) return false;
  const a = ext?.min, b = ext?.max;
  if (!a || !b || !(b.x > a.x) || !(b.y > a.y)) return true;
  const tol = 0.02 * Math.max(paper.w, paper.h, b.x - a.x, b.y - a.y);
  return a.x >= paper.x0 - tol && a.y >= paper.y0 - tol && b.x <= paper.x0 + paper.w + tol && b.y <= paper.y0 + paper.h + tol;
}

/** The plot style table a drawing's Model layout names in its page setup (0.6 DC.14), or ''. */
/** CadCraft's own block, else the table the Model page setup names (another program's "x.ctb"); + page setups from the plot settings (0.12 ORS3.1). */
function plotStylesOf(db, own, units) {
  let ps = own || (modelStyleSheet(db) ? { tables: [], model: modelStyleSheet(db) } : null);
  if (!own?.pageSetups) {
    const pf = setupsFromFile((db.layouts || []).map((l) => ({ name: l.name || '', rec: recFromDwgPaper(l.paper) })),
      (db.objects || []).filter((o) => o.type === 'PLOTSETTINGS' && o.plot && String(o.plot.pageSetupName || '').trim()).map((o) => ({ name: o.plot.pageSetupName, rec: o.plot })), { doc: { meta: { units } } });
    if (pf.setups.length) ps = { tables: [], model: '', ...(ps || {}), pageSetups: { setups: pf.setups, papers: [], model: pf.model }, layoutSetups: pf.layoutSetups };
  }
  return ps ? { plotStyles: ps } : {};
}
function modelStyleSheet(db) {
  return String((db.layouts || []).find((l) => /^model$/i.test(l.name || ''))?.paper?.styleSheet || '').trim().slice(0, 64);
}

/** The file's scale list (ACAD_SCALELIST's SCALE objects) → meta.scales (0.7 D7.19; scales.js). */
function scalesFrom(db) {
  const list = cleanScales((db.objects || []).filter((o) => o.type === 'SCALE' && !o.undecoded && !o.damaged).map((o) => ({ name: o.name, paper: o.paperUnits, drawing: o.drawingUnits, unit: o.unitScale })));
  return list.length ? { scales: list } : {};
}

/** MW.87: a picture's saturation and hue, which a DWG has no field for, from CADCRAFT's own xdata on the IMAGE ("CCADJ:sat=…;hue=…"). */
/** MW.1344: a layer picture's name, blend mode, visibility, groups and exact opacity (layer-xdata.js). */
function layerOfXdata(e) { return readLayerRows(xdataOf(e.xdata, 'CADCRAFT').map(([, v]) => String(v)), e.fade); }
function ccAdjOf(e) {
  const s = xdataOf(e.xdata, 'CADCRAFT').map(([, v]) => String(v)).find((v) => v.startsWith('CCADJ:'));
  if (!s) return {};
  const m = /sat=(-?[\d.]+);hue=(-?[\d.]+)/.exec(s), out = {};
  if (m && +m[1] !== 100 && +m[1] >= 0 && +m[1] <= 200) out.saturation = +m[1];
  if (m && +m[2] !== 0 && Math.abs(+m[2]) <= 180) out.hue = +m[2];
  return out;
}
