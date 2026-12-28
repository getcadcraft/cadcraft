/* SPDX-License-Identifier: Apache-2.0 */
/**
 * dxf2000.js — a CadCraft drawing → ASCII DXF R2000 (AC1015) (0.4 C17; owner: cad-files). DOM-free: cadcraft.js (Save as,
 * DXF 2000) and bin/test-cadcraft.mjs use it. Written from the public DXF reference.
 *
 *   writeDxf2000(doc) → { text, report: { notes[], counts{} } }
 *
 * The drawing is first turned into the same model DWG saving builds (dwg-save.js, modelOnly), so a DXF 2000 keeps what a
 * DWG keeps: every sheet as a layout with its viewports, real dimensions with their overrides, patterned hatches with
 * their lines, true colours, lineweights, linetypes, named views, attributes, xdata (constraints, the 3D model), links.
 * Multileaders go out as what they draw: R2000 has no MULTILEADER. Every object has a handle and its owner, as AutoCAD
 * wants them in R2000: tables, BLOCK_RECORDs, the block section (other sheets' objects in their *Paper_Space blocks), the
 * entities of the model and the first sheet, and the objects (named-object dictionary, groups, layouts, multiline style).
 */
import { saveDwg } from './dwg-save.js';
import { rounder } from './dxf-save-options.js';   // MW.1255
import { t } from './i18n.js';
import { dimstylePairs, stFromVars } from './dwg-props.js';
import { itemsOutDxf } from './xdata.js';   // ORS2.11
import { geodataFields, writeDxfGeodata } from './geodwg.js';   // 0.6 GEO-DWG
import { groupObjects } from './groups.js';   // ORS.8: named object groups as real GROUP objects
import { TextChunks } from './chunks.js';   // 0.11 PERF.30: the output kept as parts (lib/textout/chunks.js)
import { dxfVersion, versionHeader, headerMinVersion } from './dxfver.js';   // ORS3.4: the version's own header and text coding
import { withUsedNames as materialList } from './materials.js';   // MW.1670
import { writeMaterials, FIXED_NAMES } from './materials-dxf.js';   // MW.1670: MATERIAL objects and group 347 (2007 and later)
import { mw } from './materials-words.js';
import { planKeep, emitRaw } from './dxf-keep.js';
import { proxyKeptForDxf } from './proxy-draw.js';   // MW.513
import { groupType as groupTypeOf } from './dxf-binary.js';   // ORS3.4: what the opened file held that CadCraft does not model
import { solidsSaved } from './acis-cad.js';   // sg-2323
import { bookText } from './book-color.js';   // FX.860

const deg = (r) => (r * 180) / Math.PI;
const f = (n) => (Number.isFinite(n) ? (Math.abs(n) < 1e-12 ? '0.0' : Number(n.toPrecision(15)).toString()) : '0.0');
/** Text for an R2000 DXF (Windows-1252 file): ASCII as is, everything else as \U+XXXX (beyond U+FFFF: two). */
const enc0 = (s) => String(s ?? '').replace(/[\r\n]+/g, ' ').replace(/[^\x20-\x7e]/g, (ch) => '\\U+' + ch.charCodeAt(0).toString(16).toUpperCase().padStart(4, '0'));
/** ORS3.4: text for a 2007 and later file, which is UTF-8: every character as it is; only control characters keep an escape. */
const encU = (s) => String(s ?? '').replace(/[\r\n]+/g, ' ').replace(/[\x00-\x1f\x7f]/g, (ch) => '\\U+' + ch.charCodeAt(0).toString(16).toUpperCase().padStart(4, '0'));
const RESERVED = new Set(['*MODEL_SPACE', '*PAPER_SPACE']);
/** sg-2166: DIMSTYLE groups that came with AutoCAD 2007 (DIMTFILL 69, DIMTFILLCLR 70; sg-2172: DIMFXL 49, DIMFXLON 290): never in an R2000 record, where 70 is the record's flags. */
const DXF2007_DIMCODES = new Set([69, 70, 49, 290]);

/**
 * `opts.version` ('2000' default | '2004' | '2007' | '2010' | '2013' | '2018'): the DXF version written (dxfver.js says what differs);
 * `opts.noKeep`: leave out what the opened file held that CadCraft does not model (dxf-keep.js).
 */
export function writeDxf2000(doc, opts = {}) {
  const V = dxfVersion(opts.version) || dxfVersion('2000');   // ORS3.4
  const enc = V.utf8 ? encU : enc0;
  const { model, counts } = saveDwg(doc, { modelOnly: true, explodeLeaders: true, ...(V.num > 1015 ? { version: V.key } : {}) });
  // 0.11 PERF.30 (perf-finish-11): the HEADER (its $HANDSEED is set at the end) is kept as lines, everything after it goes into a TextChunks
  // (chunks.js), so a drawing of 1,000,000 objects no longer stops at "Invalid string length"; the text is the same as the old join
  const lines = [], body = new TextChunks('\r\n');
  let sink = lines;
  const round = rounder(opts.decimals);   // MW.1255: fewer decimals on coordinates and lengths (null at 16: as before)
  const w = (code, v) => { sink.push(String(code).padStart(3, ' ')); sink.push(String(round ? round(code, v) : v)); };
  // FX.240: an object opened from a DXF keeps the handle that file gave it (`handle`, dxf.js), so a program that names objects by handle (the SuperCad
  // project's object list) still finds it after a save; a new object is told the handle it got here. No other handle is ever one of the kept ones.
  const HKEY = /^[0-9A-F]{1,12}$/, hnum = (s) => parseInt(s, 16);
  const kept = new Set();
  const PX = opts.noKeep ? null : proxyKeptForDxf(doc, model);   // MW.513: an untouched object of another program goes back as itself
  for (const b of model.blocks || []) for (const e of b.entities || []) {
    const s = e.ccSrc, k = s && typeof s.handle === 'string' && HKEY.test(s.handle) ? hnum(s.handle) : null;
    if (k !== null && k > 0 && !kept.has(k)) kept.add(k); else if (s && s.handle !== undefined) delete s.handle;
  }
  // ORS3.4: entities, objects, records and variables of the opened file that CadCraft does not model (dxf-keep.js), with handles above the file's own
  const entH = new Set(kept);
  const layerKeys = new Set(['0', ...(model.tables.layers || []).map((l) => String(l.name).toUpperCase())]);
  const blockKeys = new Set(model.blocks.map((b) => String(b.name).toUpperCase()));
  const KP = !opts.noKeep && doc.meta?.dxfKeep ? planKeep(PX.keep, V, { entHandles: entH, layerOk: (n) => layerKeys.has(String(n).toUpperCase()), blockOk: (n) => blockKeys.has(String(n).toUpperCase()) }) : null;
  if (KP) for (const k of KP.handles) kept.add(k);
  const KM = { layer: null, style: null, dim: null, lt: null, app: null, rec: null };   // name → handle maps, filled as the tables are written
  let ltNamesSet = null;
  let seed = 1, topKept = 0;
  for (const k of kept) if (k > topKept) topKept = k;
  seed = topKept + 1;   // every handle given here is above the file's own, so a new object never takes the number of one the file had (and this app did not keep)
  const given = new Set();
  const h = () => { while (kept.has(seed)) seed++; return (seed++).toString(16).toUpperCase(); };
  const report = { notes: [], counts: { ...counts } };

  const psHandles = new Map();   // ORS3.2: a named plot style a layer uses → its placeholder in ACAD_PLOTSTYLENAME
  const psNamed = (n) => { if (!psHandles.has(n)) psHandles.set(n, h()); return psHandles.get(n); };
  // MW.1670: materials, from 2007 on (older versions have none). The kept MATERIAL objects of the opened file are written again from the table.
  const mats = V.num >= 1021 ? materialList(doc) : [];
  const matH = new Map();   // lower-case name → the handle of its MATERIAL object
  let matDictH = null;
  // a file that only has the three built-in ones (and a drawing with no materials) keeps its own objects as they were
  const keptOwn = !!KP && KP.objs.some((o) => o.t === 'MATERIAL' && !/^(bylayer|byblock|global)$/i.test(String(o.g.find((p) => p[0] === 1)?.[1] ?? '').trim()));
  if (KP && V.num >= 1021 && (mats.length || keptOwn)) {
    const own = new Set(KP.rootEntries.filter(([k]) => String(k).toUpperCase() === 'ACAD_MATERIAL').map(([, v]) => String(v).toUpperCase()));
    KP.rootEntries = KP.rootEntries.filter(([k]) => String(k).toUpperCase() !== 'ACAD_MATERIAL');
    KP.objs = KP.objs.filter((o) => o.t !== 'MATERIAL' && !(o.t === 'DICTIONARY' && own.has(String(o.g.find((p) => p[0] === 5)?.[1] ?? '').trim().toUpperCase())));
  }
  if (mats.length) { matDictH = h(); for (const n of [...FIXED_NAMES, ...mats.map((r) => r.name)]) matH.set(n.toLowerCase(), h()); }
  const matHandle = (n) => (typeof n === 'string' && n ? matH.get(n.toLowerCase()) : undefined);
  // ---- handles fixed up front (owners must be known before what they own is written)
  const H = { vportT: h(), ltypeT: h(), layerT: h(), styleT: h(), viewT: h(), ucsT: h(), appidT: h(), dimT: h(), brT: h(),
    vport: h(), byBlock: h(), byLayer: h(), cont: h(), style: h(), dim: h(), nod: h(), groups: h(), layoutsD: h(), mlsD: h(), mls: h(),
    psD: h(), psN: h() };   // sg-2166: ACAD_PLOTSTYLENAME and its Normal placeholder, which every layer's 390 names
  const blocks = model.blocks;
  const ms = blocks.find((b) => b.name === '*Model_Space');
  const spaces = blocks.filter((b) => /^\*Paper_Space\d*$/.test(b.name));
  const plain = blocks.filter((b) => b !== ms && !spaces.includes(b));
  if (!spaces.length) spaces.push({ name: '*Paper_Space', entities: [] });
  const rec = new Map();   // block name → { br, block, endblk, layout? }
  for (const b of [ms, ...spaces, ...plain]) rec.set(b.name, { br: h(), block: h(), endblk: h() });
  // layouts: Model + one per sheet; each sheet's paper space by its record key
  const paperLayouts = (model.layouts || []).filter((l) => !/^model$/i.test(l.name));
  const spaceOf = new Map(spaces.map((b) => [b.record, b]));
  const layouts = [{ name: 'Model', tab: 0, space: ms, src: (model.layouts || []).find((l) => /^model$/i.test(l.name)) || {} }];   // its page setup (plot style table, 0.6 DC.14)
  paperLayouts.forEach((l, i) => layouts.push({ name: l.name, tab: i + 1, space: spaceOf.get(l.block) || spaces[i] || spaces[0], src: l }));
  if (layouts.length === 1) layouts.push({ name: 'Layout1', tab: 1, space: spaces[0], src: {} });
  for (const L of layouts) { L.h = h(); rec.get(L.space.name).layout = L.h; }
  KM.rec = new Map([...rec].map(([n, r]) => [String(n).toUpperCase(), r.br]));   // ORS3.4
  // the drawing's location (0.6 GEO-DWG): GEODATA in the model space's extension dictionary (CADCRAFT_GEO, CadCraft's copy, is a block)
  const geoF = geodataFields(doc.meta.geo, doc.meta.units || '');
  const geo = geoF ? { xd: h(), g: h() } : null;

  // ---- names: tables are matched by name, without case
  // FX.862: a linked drawing's layer "Plan|Walls" keeps its bar while the link is a link (block flag 4), marked xref-dependent (group 70 bit 16);
  // any other bar still becomes "$0$" as a bind names it
  const linkNames = new Set(blocks.filter((b) => (b.flags & 4) && b.name).map((b) => String(b.name).toUpperCase()));
  const depLayer = (n) => { const i = String(n).indexOf('|'); return i > 0 && linkNames.has(String(n).slice(0, i).toUpperCase()) && !/[<>/\\":;?*,=`\x00-\x1f]/.test(n); };
  const bar = (n) => (depLayer(n) ? String(n) : String(n).replace(/\|/g, '$0$'));
  const layerNames = new Map((model.tables.layers || []).map((l) => [l.name, bar(l.name)]));
  const layerName = (n) => layerNames.get(n) || bar(String(n || '0'));
  const blockName = (n) => String(n).replace(/\|/g, '$0$');
  const ltNames = new Set(['BYLAYER', 'BYBLOCK', 'CONTINUOUS', ...(model.tables.linetypes || []).map((l) => l.name.toUpperCase())]);
  const ltName = (n) => (!n || /^bylayer$/i.test(n) ? null : /^byblock$/i.test(n) ? 'ByBlock' : /^continuous$/i.test(n) ? 'Continuous' : ltNames.has(String(n).toUpperCase()) ? enc(n) : null);
  const apps = new Set(['ACAD', 'CADCRAFT']);
  const collectApps = (ents) => { for (const e of ents || []) { for (const k of Object.keys(e.xdata || {})) apps.add(k.toUpperCase()); collectApps(e.attribs); } };
  for (const b of blocks) collectApps(b.entities);
  for (const a of model.tables?.appids || []) if (a.name) apps.add(String(a.name).toUpperCase());   // ORS2.11: registered applications
  for (const s of [...(model.tables?.styles || []), ...(model.tables?.dimstyles || [])]) for (const k of Object.keys(s.xdata || {})) apps.add(k.toUpperCase());   // MW.710: a style's Annotative mark
  if (KP) for (const a of KP.apps) apps.add(a);   // ORS3.4: the application names kept objects carry extended data of
  // ORS3.4: a pointer in a kept record → the handle to write: kept things keep theirs; CadCraft's own records are named by what the new file calls them
  const validNum = new Set([...entH, ...(KP ? KP.handles : [])]);
  const mapPtr = (hv) => {
    if (!KP) return null;
    if (KP.layerTH && hv === KP.layerTH) return H.layerT;   // ORS3.8: owner of the layer table's extension dictionary
    const k = parseInt(hv, 16);
    if (Number.isFinite(k) && validNum.has(k)) return hv;
    if (hv === KP.rootH) return H.nod;
    if (hv && hv === KP.mlsDictH) return H.mlsD;
    const rec = KP.recName.get(hv);
    if (!rec) return null;
    const key = String(rec[1]).toUpperCase();
    switch (rec[0]) {
      case 'BLOCK_RECORD': return KM.rec?.get(key) || null;
      case 'LAYER': return KM.layer?.get(key) || null;
      case 'STYLE': return KM.style?.get(key) || null;
      case 'DIMSTYLE': return KM.dim?.get(key) || null;
      case 'APPID': return KM.app?.get(key) || null;
      default: return null;
    }
  };
  const rawOpts = { enc, layerOk: (n) => layerKeys.has(String(n).toUpperCase()), ltOk: (n) => ltNames.has(String(n).toUpperCase()) };

  // ---- HEADER
  const hd = model.header || {};
  w(0, 'SECTION'); w(2, 'HEADER');
  w(9, '$ACADVER'); w(1, V.ac);
  w(9, '$DWGCODEPAGE'); w(3, 'ANSI_1252');
  const handseedAt = lines.length + 3;
  w(9, '$HANDSEED'); w(5, 'FFFF');
  w(9, '$INSBASE'); w(10, f(hd.INSBASE?.x || 0)); w(20, f(hd.INSBASE?.y || 0)); w(30, '0.0');
  if (hd.EXTMIN && hd.EXTMAX) { w(9, '$EXTMIN'); w(10, f(hd.EXTMIN.x)); w(20, f(hd.EXTMIN.y)); w(30, '0.0'); w(9, '$EXTMAX'); w(10, f(hd.EXTMAX.x)); w(20, f(hd.EXTMAX.y)); w(30, '0.0'); }
  w(9, '$INSUNITS'); w(70, hd.INSUNITS | 0);
  w(9, '$MEASUREMENT'); w(70, hd.MEASUREMENT ?? 1);
  w(9, '$LUNITS'); w(70, hd.LUNITS || 2);
  if (hd.UCSORG && hd.UCSXDIR) for (const [k, p] of [['$UCSORG', hd.UCSORG], ['$UCSXDIR', hd.UCSXDIR], ['$UCSYDIR', hd.UCSYDIR || { x: -hd.UCSXDIR.y, y: hd.UCSXDIR.x }]]) { w(9, k); w(10, f(p.x)); w(20, f(p.y)); w(30, p.z ? f(p.z) : '0.0'); }   // the current UCS (DR.8; z: a system on a face, MW.280)
  if (Number.isFinite(hd.LUPREC)) { w(9, '$LUPREC'); w(70, hd.LUPREC | 0); }
  if (hd.AUNITS >= 1 && hd.AUNITS <= 4) { w(9, '$AUNITS'); w(70, hd.AUNITS | 0); if (Number.isFinite(hd.AUPREC)) { w(9, '$AUPREC'); w(70, hd.AUPREC | 0); } }   // 0.8 SU.932
  if (hd.LIMMIN && hd.LIMMAX) { w(9, '$LIMMIN'); w(10, f(hd.LIMMIN.x)); w(20, f(hd.LIMMIN.y)); w(9, '$LIMMAX'); w(10, f(hd.LIMMAX.x)); w(20, f(hd.LIMMAX.y)); w(9, '$LIMCHECK'); w(70, hd.LIMCHECK ? 1 : 0); }   // 0.8 D8.2
  if (hd.PLIMMIN && hd.PLIMMAX) { w(9, '$PLIMMIN'); w(10, f(hd.PLIMMIN.x)); w(20, f(hd.PLIMMIN.y)); w(9, '$PLIMMAX'); w(10, f(hd.PLIMMAX.x)); w(20, f(hd.PLIMMAX.y)); }   // paper space limits (0.8 D8.2 rest)
  w(9, '$LTSCALE'); w(40, f(hd.LTSCALE || 1));
  if (hd.PSLTSCALE !== undefined) { w(9, '$PSLTSCALE'); w(70, hd.PSLTSCALE ? 1 : 0); }
  if (hd.FILLMODE === 0) { w(9, '$FILLMODE'); w(70, 0); }   // ORS2.6 (fillmode.js): fills off
  if ((hd.LWDISPLAY === 1 || hd.LWDISPLAY === 0) && V.num >= 1015) { w(9, '$LWDISPLAY'); w(290, hd.LWDISPLAY); }   // lineweights shown on screen or not (lwdisplay.js)
  w(9, '$CLAYER'); w(8, typeof hd.CLAYER === 'string' && hd.CLAYER ? enc(hd.CLAYER) : '0');   // FX.840: the current layer
  for (const [n, code] of [['DIMSCALE', 40], ['DIMASZ', 40], ['DIMEXO', 40], ['DIMDLI', 40], ['DIMEXE', 40], ['DIMTXT', 40], ['DIMGAP', 40], ['DIMCEN', 40], ['DIMTAD', 70], ['DIMZIN', 70], ['DIMDEC', 70]]) if (Number.isFinite(hd[n])) { w(9, '$' + n); w(code, code === 40 ? f(hd[n]) : hd[n] | 0); }   // s-3255: the current dimension settings
  w(9, '$TILEMODE'); w(70, 1);
  if (typeof hd.DIMSTYLE === 'string' && hd.DIMSTYLE) { w(9, '$DIMSTYLE'); w(2, /^standard$/i.test(hd.DIMSTYLE) ? 'Standard' : enc(hd.DIMSTYLE)); }   // the current dimension style (sg-2173)
  if (hd.PSTYLEMODE === 0 && V.num >= 1015) { w(9, '$PSTYLEMODE'); w(290, 0); }   // ORS3.2: plot styles by name
  {   // ORS3.4: the variables this version has, then the file's own that were not written above (and exist in this version)
    const written = () => { const s = new Set(); for (let q = 0; q + 1 < lines.length; q += 2) if (String(lines[q]).trim() === '9') s.add(String(lines[q + 1]).toUpperCase()); return s; };
    versionHeader(w, V, written());
    if (KP) {
      const have = written();
      for (const v of KP.header) {
        const nm = String(v.n).toUpperCase();
        if (have.has(nm) || nm === '$ACADVER' || nm === '$DWGCODEPAGE' || nm === '$HANDSEED' || headerMinVersion(nm) > V.num) continue;
        w(9, v.n); for (const [c, x] of v.g) w(c, typeof x === 'string' ? enc(x) : x);
      }
    }
  }
  w(0, 'ENDSEC');
  sink = body;
  w(0, 'SECTION'); w(2, 'CLASSES');
  // a CLASS record counts its objects (91) from 2004 on; an R2000 file must not carry the group (AutoCAD: "Group 280 expected", and the drawing is discarded)
  const c91 = V.num > 1015;
  // sg-2166: the classes of the objects every file here holds (the plot-style dictionary, its placeholder, the layouts), as AutoCAD lists them
  for (const [dxf, cpp] of [['ACDBDICTIONARYWDFLT', 'AcDbDictionaryWithDefault'], ['ACDBPLACEHOLDER', 'AcDbPlaceHolder'], ['LAYOUT', 'AcDbLayout']]) { w(0, 'CLASS'); w(1, dxf); w(2, cpp); w(3, 'ObjectDBX Classes'); w(90, 0); if (c91) w(91, 0); w(280, 0); w(281, 0); }
  if ((model.objects || []).some((o) => o.type === 'PDFDEFINITION')) {   // PDF underlays (0.7 D7.24): the classes a reader needs to take them
    w(0, 'CLASS'); w(1, 'PDFDEFINITION'); w(2, 'AcDbPdfDefinition'); w(3, 'ObjectDBX Classes'); w(90, 1153); if (c91) w(91, 0); w(280, 0); w(281, 0);
    w(0, 'CLASS'); w(1, 'PDFUNDERLAY'); w(2, 'AcDbPdfReference'); w(3, 'ObjectDBX Classes'); w(90, 4095); if (c91) w(91, 0); w(280, 0); w(281, 1);
  }
  const imageDefs = (model.objects || []).filter((o) => o.type === 'IMAGEDEF');
  if (imageDefs.length) {   // pictures: IMAGE and what it names
    for (const [dxf, cpp, flags, ent] of [['IMAGE', 'AcDbRasterImage', 2175, 1], ['IMAGEDEF', 'AcDbRasterImageDef', 0, 0], ['IMAGEDEF_REACTOR', 'AcDbRasterImageDefReactor', 1, 0], ['RASTERVARIABLES', 'AcDbRasterVariables', 0, 0]]) { w(0, 'CLASS'); w(1, dxf); w(2, cpp); w(3, 'ISM'); w(90, flags); if (c91) w(91, 0); w(280, 0); w(281, ent); }
  }
  if (counts.wipeout) {   // MW.337: wipeouts
    w(0, 'CLASS'); w(1, 'WIPEOUT'); w(2, 'AcDbWipeout'); w(3, 'WipeOut'); w(90, 127); if (c91) w(91, counts.wipeout); w(280, 0); w(281, 1);
    w(0, 'CLASS'); w(1, 'WIPEOUTVARIABLES'); w(2, 'AcDbWipeoutVariables'); w(3, 'WipeOut'); w(90, 0); if (c91) w(91, 1); w(280, 0); w(281, 0);
  }
  if (model.pageSetups?.length) { w(0, 'CLASS'); w(1, 'PLOTSETTINGS'); w(2, 'AcDbPlotSettings'); w(3, 'ObjectDBX Classes'); w(90, 0); if (c91) w(91, 0); w(280, 0); w(281, 0); }   // ORS3.1: named page setups
  if (model.scales?.length) { w(0, 'CLASS'); w(1, 'SCALE'); w(2, 'AcDbScale'); w(3, 'ObjectDBX Classes'); w(90, 1153); if (c91) w(91, 0); w(280, 0); w(281, 0); }   // the scale list (0.7 D7.19)
  if (matDictH && !KP?.classes.some((c) => String(c.find((p) => p[0] === 1)?.[1] ?? '').trim().toUpperCase() === 'MATERIAL')) { w(0, 'CLASS'); w(1, 'MATERIAL'); w(2, 'AcDbMaterial'); w(3, 'ObjectDBX Classes'); w(90, 1153); if (c91) w(91, mats.length + 3); w(280, 0); w(281, 0); }   // MW.1670
  if (geo) { w(0, 'CLASS'); w(1, 'GEODATA'); w(2, 'AcDbGeoData'); w(3, 'ObjectDBX Classes'); w(90, 4095); if (c91) w(91, 0); w(280, 0); w(281, 0); }
  if (KP) {   // ORS3.4: the file's other classes (those of its kept objects), as they were
    const own = new Set(['ACDBDICTIONARYWDFLT', 'ACDBPLACEHOLDER', 'LAYOUT', 'PDFDEFINITION', 'PDFUNDERLAY', 'SCALE', 'GEODATA', ...(imageDefs.length ? ['IMAGE', 'IMAGEDEF', 'IMAGEDEF_REACTOR', 'RASTERVARIABLES'] : [])]);
    for (const c of KP.classes) { const nm = String(c.find((p) => p[0] === 1)?.[1] ?? '').trim().toUpperCase(); if (own.has(nm)) continue; w(0, 'CLASS'); const has91 = c.some((p) => p[0] === 91); for (const [k, v] of c) { if (k === 91 && !c91) continue; if (k === 280 && c91 && !has91) w(91, 0); w(k, typeof v === 'string' ? enc(v) : v); } }
  }
  w(0, 'ENDSEC');

  // ---- TABLES
  w(0, 'SECTION'); w(2, 'TABLES');
  // sg-2166 (AutoCAD 2024: "Invalid or incomplete DXF input"): the DIMSTYLE table carries a subclass of its own, AcDbDimStyleTable, after
  // AcDbSymbolTable — the ODA File Converter's R2000 DXF files have it, and ezdxf (MIT) writes it as the one table AutoCAD needs it for.
  // Not checked in AutoCAD here (none on the server).
  const table = (name, th, n, body) => { w(0, 'TABLE'); w(2, name); w(5, th); { const tx = name === 'LAYER' && KP ? KP.xd.get('T:LAYER') : null; if (tx) { w(102, '{ACAD_XDICTIONARY'); w(360, tx); w(102, '}'); } }   /* ORS3.8 */ w(330, '0'); w(100, 'AcDbSymbolTable'); w(70, n); if (name === 'DIMSTYLE') w(100, 'AcDbDimStyleTable'); body(); w(0, 'ENDTAB'); };
  const entry = (type, eh, th, sub, name, flags = 0, xd = null) => { w(0, type); w(type === 'DIMSTYLE' ? 105 : 5, eh); if (xd) { w(102, '{ACAD_XDICTIONARY'); w(360, xd); w(102, '}'); } w(330, th);   // ORS3.4: xd = a kept extension dictionary
    w(100, 'AcDbSymbolTableRecord'); w(100, sub); w(2, name); w(70, flags); };
  // *Active: one zoomed to the drawing, or the split screen (dwg-save.js activeVports: the current pane first)
  const e0 = hd.EXTMIN || { x: 0, y: 0 }, e1 = hd.EXTMAX || { x: 12, y: 9 };
  const vh0 = Math.max(e1.y - e0.y, (e1.x - e0.x) / 1.5, 1) * 1.05;
  const actives = model.tables.vports?.length ? model.tables.vports : [{ lowerLeft: { x: 0, y: 0 }, upperRight: { x: 1, y: 1 }, aspect: 1.5 }];
  table('VPORT', H.vportT, actives.length + (KP ? KP.vports.length : 0), () => {   // ORS3.4: + the file's named VPORTs
    actives.forEach((v, k) => {
      entry('VPORT', k ? h() : H.vport, H.vportT, 'AcDbViewportTableRecord', '*Active');
      const c = v.center || { x: (e0.x + e1.x) / 2, y: (e0.y + e1.y) / 2 };
      w(10, f(v.lowerLeft.x)); w(20, f(v.lowerLeft.y)); w(11, f(v.upperRight.x)); w(21, f(v.upperRight.y)); w(12, f(c.x)); w(22, f(c.y));
      w(13, '0.0'); w(23, '0.0'); w(14, '1.0'); w(24, '1.0'); w(15, '1.0'); w(25, '1.0'); w(16, '0.0'); w(26, '0.0'); w(36, '1.0'); w(17, '0.0'); w(27, '0.0'); w(37, '0.0');
      w(40, f(v.viewHeight > 0 ? v.viewHeight : vh0)); w(41, f(v.aspect > 0 ? v.aspect : 1.5)); w(42, '50.0'); w(43, '0.0'); w(44, '0.0'); w(50, '0.0'); w(51, f(deg(v.twist || 0)));   // view twist (DR.8)
      w(71, 0); w(72, 1000); w(73, 1); w(74, 3); w(75, 0); w(76, 0); w(77, 0); w(78, 0);
      for (const [app, items] of Object.entries(v.xdata || {})) { w(1001, app.toUpperCase()); for (const [code, x] of items) w(code, code === 1000 ? enc(x) : x); }
    });
    if (KP) for (const r of KP.vports) emitRaw(w, r, mapPtr, { ...rawOpts, owner: H.vportT });   // ORS3.4
  });
  const lts = model.tables.linetypes || [];
  // text styles (P.7): Standard and every one the drawing keeps or an object names. A style gets its handle when it is first asked
  // for: a complex linetype names its text style (340) before the STYLE table is written
  const stylesIn = (model.tables.styles || []).filter((x) => x.name && !/^standard$/i.test(x.name));
  const stdIn = (model.tables.styles || []).find((x) => /^standard$/i.test(x.name || ''));   // 0.8 D8.7: Standard's own font
  const styleH = new Map([['STANDARD', H.style]]);
  const styleKeys = new Set(stylesIn.map((x) => x.name.toUpperCase()));
  const styleHOf = (name) => { const k = String(name ?? '').toUpperCase(); if (!styleKeys.has(k)) return H.style; if (!styleH.has(k)) styleH.set(k, h()); return styleH.get(k); };
  // shape files: a STYLE record without a name, flagged 1, whose font is the file (what a linetype's shapes name)
  const shapeH = new Map();   // upper-case file name → [handle, file name]
  const shapeHOf = (file) => { const fn = String(file || 'ltypeshp.shx'), k = fn.toUpperCase(); if (!shapeH.has(k)) shapeH.set(k, [h(), fn]); return shapeH.get(k)[0]; };
  table('LTYPE', H.ltypeT, 3 + lts.length, () => {
    // i18n-ignore: file data (the table's own descriptions), not words on screen
    for (const [eh, n, d] of [[H.byBlock, 'ByBlock', ''], [H.byLayer, 'ByLayer', ''], [H.cont, 'Continuous', 'Solid line']]) { entry('LTYPE', eh, H.ltypeT, 'AcDbLinetypeTableRecord', n); w(3, d); w(72, 65); w(73, 0); w(40, '0.0'); }
    // a linetype's numbers with every digit they have (not the 15 of the rest of the file): read again they are the same numbers,
    // and AutoCAD shows the pattern length it shows for the DWG
    const fx = (n) => { if (!Number.isFinite(n) || Math.abs(n) < 1e-12) return '0.0'; const t = String(n); return /[.eE]/.test(t) ? t : t + '.0'; };
    for (const l of lts) {
      entry('LTYPE', h(), H.ltypeT, 'AcDbLinetypeTableRecord', enc(l.name)); w(3, enc(l.description ?? '')); w(72, 65); w(73, l.elements.length); w(40, fx(l.patternLength));
      for (const x of l.elements) {
        // a dash, then what it carries, in the order AutoCAD writes them: 74 flags (1 own angle, 2 text, 4 shape, 8 upright text),
        // 75 the shape's number (0 for a text), 340 the shape file's or the text's STYLE, 46 scale, 50 angle, 44 / 45 offset, 9 the text
        const fl = x.flags | 0;
        w(49, fx(x.length)); w(74, fl & 6 ? fl : 0);
        if (!(fl & 6)) continue;
        w(75, fl & 2 ? 0 : x.shape | 0); w(340, fl & 2 ? styleHOf(x.styleName) : shapeHOf(x.shapeFile));
        w(46, fx(x.scale ?? 1)); w(50, f(deg(x.rotation || 0))); w(44, fx(x.offset?.x || 0)); w(45, fx(x.offset?.y || 0));
        if (fl & 2) w(9, enc(x.text ?? ''));
      }
    }
  });
  const ls = model.tables.layers || [];
  const layerH = new Map();   // upper-case layer name → its handle here
  KM.layer = layerH;   // ORS3.4
  const hasZero = ls.some((l) => l.name === '0');
  table('LAYER', H.layerT, ls.length + (hasZero ? 0 : 1), () => {
    if (!hasZero) { entry('LAYER', h(), H.layerT, 'AcDbLayerTableRecord', '0'); w(62, 7); w(6, 'Continuous'); w(370, -3); w(390, H.psN); }
    for (const l of ls) {
      const lh = h(); layerH.set(String(l.name).toUpperCase(), lh);   // VP.1: viewports name their frozen layers by handle (331)
      entry('LAYER', lh, H.layerT, 'AcDbLayerTableRecord', enc(layerName(l.name)), (l.frozen ? 1 : 0) | (l.frozenInNewViewports ? 2 : 0) | (l.locked ? 4 : 0) | (depLayer(l.name) ? 16 : 0), KP?.xd.get('L:' + String(l.name).toUpperCase()) || null);
      const ci = l.color?.index ?? 7;
      w(62, l.off ? -Math.abs(ci || 7) : (ci || 7));
      if (l.color?.rgb !== undefined) w(420, l.color.rgb & 0xffffff);
      w(6, ltName(l.linetype) || 'Continuous');
      if (l.plot === false) w(290, 0);
      w(370, Number.isFinite(l.lineweight) ? l.lineweight : -3);
      w(390, l.plotStyleName ? psNamed(l.plotStyleName) : H.psN);   // sg-2166: the plot style name (AutoCAD wants a real object here, never a null handle); ORS3.2: a layer's named style
      if (matHandle(l.materialName)) w(347, matHandle(l.materialName));   // MW.1670
    }
  });
  for (const x of stylesIn) styleHOf(x.name);
  KM.style = styleH;   // ORS3.4
  const styleXd = (s) => { for (const [app, items] of Object.entries(s?.xdata || {})) { w(1001, app.toUpperCase()); for (const [code, x] of items) w(code, x); } };   // MW.710: after the record's fields
  table('STYLE', H.styleT, 1 + stylesIn.length + shapeH.size, () => {
    entry('STYLE', H.style, H.styleT, 'AcDbTextStyleTableRecord', 'Standard'); w(40, '0.0'); w(41, '1.0'); w(50, '0.0'); w(71, 0); w(42, '2.5'); w(3, enc(stdIn?.font || 'txt')); w(4, enc(stdIn?.bigFont || '')); styleXd(stdIn);
    for (const x of stylesIn) {
      entry('STYLE', styleH.get(x.name.toUpperCase()), H.styleT, 'AcDbTextStyleTableRecord', enc(x.name));
      w(40, f(x.height || 0)); w(41, f(x.widthFactor || 1)); w(50, f(deg(x.oblique || 0))); w(71, 0); w(42, '2.5'); w(3, enc(x.font || 'txt')); w(4, enc(x.bigFont || '')); styleXd(x);
    }
    for (const [sh, file] of shapeH.values()) { entry('STYLE', sh, H.styleT, 'AcDbTextStyleTableRecord', '', 1); w(40, '0.0'); w(41, '1.0'); w(50, '0.0'); w(71, 0); w(42, '2.5'); w(3, enc(file)); w(4, ''); }
  });
  const views = model.tables.views || [];
  table('VIEW', H.viewT, views.length, () => {
    for (const v of views) {
      entry('VIEW', h(), H.viewT, 'AcDbViewTableRecord', enc(v.name), v.paperSpace ? 1 : 0);
      w(40, f(v.height)); w(10, f(v.center.x)); w(20, f(v.center.y)); w(41, f(v.width)); w(11, '0.0'); w(21, '0.0'); w(31, '1.0'); w(12, '0.0'); w(22, '0.0'); w(32, '0.0');
      w(42, '50.0'); w(43, '0.0'); w(44, '0.0'); w(50, '0.0'); w(71, 0); w(281, 0); w(72, 0);
    }
  });
  const ucsT = (model.tables.ucs || []).filter((u) => u && u.name && u.origin && u.xAxis);   // named UCSs (DR.8)
  table('UCS', H.ucsT, ucsT.length, () => {
    for (const u of ucsT) {
      entry('UCS', h(), H.ucsT, 'AcDbUCSTableRecord', enc(u.name));
      const ya = u.yAxis || { x: -u.xAxis.y, y: u.xAxis.x };
      for (const [c, q] of [[10, u.origin], [11, u.xAxis], [12, ya]]) { w(c, f(q.x || 0)); w(c + 10, f(q.y || 0)); w(c + 20, q.z ? f(q.z) : '0.0'); }
      w(79, 0); w(146, '0.0');
    }
  });
  const appH = new Map([...apps].map((a) => [a, h()]));
  KM.app = appH;   // ORS3.4
  table('APPID', H.appidT, apps.size, () => { for (const [a, ah] of appH) entry('APPID', ah, H.appidT, 'AcDbRegAppTableRecord', a); });
  // dimension styles (P.6): every variable, one for one (dwg-props.js)
  const dimsIn = model.tables.dimstyles || [{ name: 'Standard', vars: {} }];
  KM.dim = new Map();   // ORS3.4
  table('DIMSTYLE', H.dimT, dimsIn.length, () => {
    dimsIn.forEach((d, k) => {
      const std = /^standard$/i.test(d.name);
      const dh = std && !k ? H.dim : h(); KM.dim.set(String(d.name).toUpperCase(), dh);   // ORS3.4
      entry('DIMSTYLE', dh, H.dimT, 'AcDbDimStyleTableRecord', std ? 'Standard' : enc(d.name));
      for (const [code, v] of dimstylePairs(stFromVars(d.vars || {}, {}))) if (!DXF2007_DIMCODES.has(code)) w(code, typeof v === 'string' ? enc(v) : Number.isInteger(v) ? v : f(v));
      w(340, styleH.get(String(d.vars?.DIMTXSTY || 'Standard').toUpperCase()) || H.style);
      styleXd(d);
    });
  });
  table('BLOCK_RECORD', H.brT, rec.size, () => {
    for (const b of [ms, ...spaces, ...plain]) {
      const r = rec.get(b.name);
      if (geo && b === ms) { w(0, 'BLOCK_RECORD'); w(5, r.br); w(102, '{ACAD_XDICTIONARY'); w(360, geo.xd); w(102, '}'); w(330, H.brT); w(100, 'AcDbSymbolTableRecord'); w(100, 'AcDbBlockTableRecord'); w(2, enc(blockName(b.name))); w(70, 0); }
      else entry('BLOCK_RECORD', r.br, H.brT, 'AcDbBlockTableRecord', enc(blockName(b.name)), 0, KP?.xd.get('B:' + String(b.name).toUpperCase()) || null);
      if (V.blockFlags) { w(280, 1); w(281, 0); }   // ORS3.4: 2007 and later: may be exploded, any scaling
      w(340, r.layout || '0');
    }
  });
  if (KP) for (const t of KP.tables) { emitRaw(w, { t: 'TABLE', g: t.g }, mapPtr, rawOpts); for (const r of t.recs) emitRaw(w, r, mapPtr, { ...rawOpts, owner: String(t.g.find((p) => p[0] === 5)?.[1] ?? '0') }); w(0, 'ENDTAB'); }   // ORS3.4: tables CadCraft has no use for
  w(0, 'ENDSEC');

  // ---- entities (owner = the block record they live in)
  const clips = [];   // XCLIP (0.5 WL.16): { own, xd, d2, sf, pts } — written in OBJECTS
  const wipeVarsH = counts.wipeout ? h() : null;   // MW.337: ACDBWIPEOUTVARIABLES
  const pdfDefs = (model.objects || []).filter((o) => o.type === 'PDFDEFINITION'), pdfDictH = h(), pdfH = new Map();   // PDF underlays (0.7 D7.24)
  const scaleList = (model.scales || []).filter((x) => x && x.name && x.paperUnits > 0 && x.drawingUnits > 0), scaleDictH = h(), scaleH = scaleList.map(() => h());   // ACAD_SCALELIST (0.7 D7.19)
  const imageDictH = h(), imageVarsH = h(), imageH = new Map(), reactors = [];   // pictures: one IMAGEDEF per file, a reactor per IMAGE
  const imageDefH = (mh) => { if (!imageH.has(mh)) imageH.set(mh, h()); return imageH.get(mh); };
  const pdfDefH = (mh) => { if (!pdfH.has(mh)) pdfH.set(mh, h()); return pdfH.get(mh); };
  const head = (type, e, owner, paper) => {
    const src = e.ccSrc;
    let own;
    if (src && typeof src.handle === 'string' && HKEY.test(src.handle) && kept.has(hnum(src.handle)) && !given.has(hnum(src.handle))) { own = src.handle; given.add(hnum(own)); }   // each kept handle is written once
    else { own = h(); if (src) src.handle = own; }
    w(0, type); w(5, own);
    const kx = KP && !e.xclip?.pts?.length ? KP.xd.get('E' + own.replace(/^0+(?=.)/, '').toUpperCase()) : null;   // ORS3.4: a kept extension dictionary
    if (kx) { w(102, '{ACAD_XDICTIONARY'); w(360, kx); w(102, '}'); }
    if (e.xclip?.pts?.length >= 3) { const c = { own, xd: h(), d2: h(), sf: h(), pts: e.xclip.pts, off: !!e.xclip.off }; clips.push(c); w(102, '{ACAD_XDICTIONARY'); w(360, c.xd); w(102, '}'); }
    w(330, owner); w(100, 'AcDbEntity');
    if (paper) w(67, 1);
    w(8, enc(layerName(e.layer || '0')));
    if (matH.size) {   // MW.1670: the object's material (dwg-props.js CCMAT: says which), absent = by layer
      const cc = e.xdata?.CADCRAFT || e.xdata?.cadcraft;
      const n = cc?.filter((p) => p[0] === 1000 && String(p[1]).startsWith('CCMAT:')).map((p) => String(p[1]).slice(6)).join('');
      if (matHandle(n)) w(347, matHandle(n));
    }
    const lt = ltName(e.linetype);
    if (lt) w(6, lt);
    const c = e.color;
    if (c && c.index !== undefined && c.index !== 256) w(62, c.index);
    if (c && c.rgb !== undefined) w(420, c.rgb & 0xffffff);
    if (c && c.rgb !== undefined && c.name) w(430, enc(bookText({ book: c.book, name: c.name })));   // FX.860: a color book's name
    if (Number.isFinite(e.lineweight) && e.lineweight !== -1) w(370, e.lineweight);
    if (e.ltscale > 0 && e.ltscale !== 1) w(48, f(e.ltscale));
    if (Number.isFinite(e.transparency)) w(440, e.transparency | 0);   // P.5: 0x02000000 | alpha, ByBlock 0x01000000
    return own;
  };
  const th = (e) => { if (e.thickness) w(39, f(e.thickness)); };
  /** The plane a circle, arc, polyline or text lies on (MW.280): its extrusion direction, groups 210, 220, 230. */
  const extr = (e) => { if (e.extrusion) { w(210, f(e.extrusion.x)); w(220, f(e.extrusion.y)); w(230, f(e.extrusion.z)); } };
  const xdata = (e) => {
    for (const [app, items] of Object.entries(e.xdata || {})) {
      w(1001, app.toUpperCase());
      if (/^CADCRAFT|^ACAD$|^PE_URL$/i.test(app)) { for (const [code, v] of items) w(code, code === 1000 ? enc(v) : code === 1040 ? f(+v) : code === 1070 ? (v | 0) : v); }
      else for (const [code, v] of itemsOutDxf(items, enc)) w(code, v);   // ORS2.11: a point is its three groups; text, reals and integers as the file wants them
    }
  };
  const P = (c, p) => { w(c, f(p?.x || 0)); w(c + 10, f(p?.y || 0)); w(c + 20, f(p?.z || 0)); };
  const textBody = (e) => {
    th(e); P(10, e.insert); w(40, f(e.height)); w(1, enc(e.value));
    if (e.rotation) w(50, f(deg(e.rotation)));
    if (e.widthFactor && e.widthFactor !== 1) w(41, f(e.widthFactor));
    if (e.oblique) w(51, f(deg(e.oblique)));
    w(7, e.style ? enc(e.style) : 'Standard');
    if (e.hAlign) w(72, e.hAlign);
    if (e.align && (e.hAlign || e.vAlign)) P(11, e.align);
  };
  const entity = (e, owner, paper) => {
    switch (e.type) {
      case 'LINE': head('LINE', e, owner, paper); w(100, 'AcDbLine'); th(e); P(10, e.start); P(11, e.end); break;
      case 'CIRCLE': head('CIRCLE', e, owner, paper); w(100, 'AcDbCircle'); th(e); P(10, e.center); w(40, f(e.radius)); extr(e); break;
      case 'ARC': head('ARC', e, owner, paper); w(100, 'AcDbCircle'); th(e); P(10, e.center); w(40, f(e.radius)); w(100, 'AcDbArc'); w(50, f(deg(e.startAngle))); w(51, f(deg(e.endAngle))); extr(e); break;
      case 'POINT': head('POINT', e, owner, paper); w(100, 'AcDbPoint'); P(10, e.position); th(e); break;
      case 'XLINE': case 'RAY':   // construction lines (0.5 DR.7)
        head(e.type, e, owner, paper); w(100, e.type === 'XLINE' ? 'AcDbXline' : 'AcDbRay'); P(10, e.start); P(11, e.direction); break;
      case 'LWPOLYLINE': {
        const each = e.vertices.some((v) => v.startWidth || v.endWidth);
        head('LWPOLYLINE', e, owner, paper); w(100, 'AcDbPolyline'); w(90, e.vertices.length); w(70, (e.closed ? 1 : 0) | (e.plinegen ? 128 : 0)); w(43, f(each ? 0 : e.constantWidth || 0));
        if (e.elevation) w(38, f(e.elevation));
        th(e);
        for (const v of e.vertices) { w(10, f(v.x)); w(20, f(v.y)); if (each) { w(40, f(v.startWidth || 0)); w(41, f(v.endWidth || 0)); } if (v.bulge) w(42, f(v.bulge)); }
        extr(e);
        break;
      }
      case 'ELLIPSE': {
        // DXF wants the ratio ≤ 1: a taller one turns its major axis a quarter turn (as cc-dwg's writer does)
        let maj = e.majorAxis, ratio = e.ratio, s0 = e.startParam ?? 0, s1 = e.endParam ?? 2 * Math.PI;
        if (ratio > 1) { maj = { x: -maj.y * ratio, y: maj.x * ratio, z: 0 }; ratio = 1 / ratio; s0 -= Math.PI / 2; s1 -= Math.PI / 2; }
        head('ELLIPSE', e, owner, paper); w(100, 'AcDbEllipse'); P(10, e.center); P(11, maj); w(40, f(ratio)); w(41, f(s0)); w(42, f(s1));
        break;
      }
      case 'LEADER': {   // a leader with no note linked (73 = 3): its points, path type and arrowhead; its size is in the DSTYLE overrides
        head('LEADER', e, owner, paper); w(100, 'AcDbLeader'); w(3, e.style ? enc(e.style) : 'Standard'); w(71, e.arrowhead === false ? 0 : 1); w(72, e.pathType | 0); w(73, 3); w(74, 0); w(75, 0); w(40, '0.0'); w(41, '0.0');
        w(76, e.vertices.length); for (const v of e.vertices) P(10, v);
        w(210, '0.0'); w(220, '0.0'); w(230, '1.0'); w(211, '1.0'); w(221, '0.0'); w(231, '0.0');
        xdata(e);
        break;
      }
      case 'TOLERANCE': {   // MW.1342: a feature control frame
        head('TOLERANCE', e, owner, paper); w(100, 'AcDbFcf'); w(3, e.style ? enc(e.style) : 'Standard'); P(10, e.insert); w(1, enc(e.text)); w(210, '0.0'); w(220, '0.0'); w(230, '1.0'); P(11, e.xDirection);
        xdata(e);
        break;
      }
      case 'TEXT': head('TEXT', e, owner, paper); w(100, 'AcDbText'); textBody(e); extr(e); w(100, 'AcDbText'); if (e.vAlign) w(73, e.vAlign); break;
      case 'MTEXT': {
        head('MTEXT', e, owner, paper); w(100, 'AcDbMText'); P(10, e.insert); w(40, f(e.height)); w(41, f(e.width || 0)); w(71, e.attach || 1); w(72, 1);
        const v = enc(e.value);
        for (let i = 0; i + 250 < v.length; i += 250) w(3, v.slice(i, i + 250));
        w(1, v.slice(Math.floor(Math.max(0, v.length - 1) / 250) * 250));
        w(7, e.style ? enc(e.style) : 'Standard'); if (e.xAxis) P(11, e.xAxis); extr(e); w(44, f(e.lineSpacing || 1));
        if (e.backgroundFlags & 1) {   // background mask (0.5 WL.8): flags, colour (index + true colour), border offset, transparency
          const bc = e.backgroundColor || { index: 7 };
          w(90, e.backgroundFlags); w(63, bc.index ?? 7); if (bc.rgb !== undefined) w(421, bc.rgb & 0xffffff); w(45, f(e.backgroundScale || 1.5)); w(441, e.backgroundTransparency | 0);
        }
        break;
      }
      case 'ATTDEF':
        head('ATTDEF', e, owner, paper); w(100, 'AcDbText'); textBody(e); w(100, 'AcDbAttributeDefinition'); w(3, enc(e.prompt)); w(2, enc(e.tag)); w(70, e.flags | 0); if (e.vAlign) w(74, e.vAlign);
        xdata(e);   // MW.1462: CadCraft's multiline mark
        break;
      case 'INSERT': {
        const ih = head('INSERT', e, owner, paper); w(100, 'AcDbBlockReference');   // its own handle: the attributes' owner
        const atts = e.attribs || [];
        if (atts.length) w(66, 1);
        w(2, enc(blockName(e.block))); P(10, e.insert); w(41, f(e.scale?.x ?? 1)); w(42, f(e.scale?.y ?? 1)); w(43, f(e.scale?.z ?? 1)); if (e.rotation) w(50, f(deg(e.rotation)));
        xdata(e);
        if (atts.length) {
          for (const a of atts) { head('ATTRIB', { ...a, layer: a.layer || e.layer }, ih, paper); w(100, 'AcDbText'); textBody(a); w(100, 'AcDbAttribute'); w(2, enc(a.tag)); w(70, a.flags | 0); if (a.vAlign) w(74, a.vAlign); }
          head('SEQEND', { layer: e.layer }, ih, paper);
        }
        return;
      }
      case 'WIPEOUT': {   // MW.337 (wipeout.js): the file's wipeout: insert point, the box's sides, a 1 x 1 pixel grid, the outline in it (the first corner repeated)
        head('WIPEOUT', e, owner, paper); w(100, 'AcDbWipeout'); w(90, 0); P(10, e.insert); P(11, e.u); P(12, e.v); w(13, f(e.size?.x ?? 1)); w(23, f(e.size?.y ?? 1));
        w(340, '0'); w(70, e.displayFlags ?? 7); w(280, 1); w(281, 50); w(282, 50); w(283, 0); w(360, '0'); w(71, 2); w(91, e.clip.length);
        for (const p of e.clip) { w(14, f(p.x)); w(24, f(p.y)); }
        break;
      }
      case 'IMAGE': {   // a picture (pictures.js): insert point, one pixel along and up, its size, the definition, its clip outline in pixels
        const def = imageDefH(e.def), rx = h();
        const own = head('IMAGE', e, owner, paper); w(100, 'AcDbRasterImage'); w(90, 0); P(10, e.insert); P(11, e.u); P(12, e.v); w(13, f(e.size?.x ?? 1)); w(23, f(e.size?.y ?? 1));
        const clip = e.clipping && e.clip?.length >= 3 ? e.clip.concat(e.clip[0]) : [{ x: -0.5, y: -0.5 }, { x: (e.size?.x ?? 1) - 0.5, y: (e.size?.y ?? 1) - 0.5 }];   // the file repeats a polygon's first corner
        w(340, def); w(70, e.displayFlags ?? 7); w(280, e.clipping ? 1 : 0); w(281, e.brightness ?? 50); w(282, e.contrast ?? 50); w(283, e.fade | 0); w(360, rx);
        w(71, e.clipping ? 2 : 1); w(91, clip.length);
        for (const p of clip) { w(14, f(p.x)); w(24, f(p.y)); }
        reactors.push({ rx, own, def });
        break;
      }
      case 'PDFUNDERLAY': {   // 0.7 D7.24: the definition handle, insertion point, scale, turn, flags (1 clip on, 2 on, 4 monochrome, 8 adjust colours, 16 clip inside), contrast, fade, clip points
        head('PDFUNDERLAY', e, owner, paper); w(100, 'AcDbUnderlayReference'); w(340, pdfDefH(e.definition)); P(10, e.insertion);
        w(41, f(e.scale?.x ?? 1)); w(42, f(e.scale?.y ?? 1)); w(43, f(e.scale?.z ?? 1)); if (e.rotation) w(50, f(deg(e.rotation)));
        w(210, '0.0'); w(220, '0.0'); w(230, '1.0'); w(280, e.flags | 0); w(281, e.contrast | 0); w(282, e.fade | 0);
        for (const p of e.clip || []) { w(11, f(p.x)); w(21, f(p.y)); }
        break;
      }
      case 'SOLID': case '3DFACE': {
        head(e.type, e, owner, paper); w(100, e.type === 'SOLID' ? 'AcDbTrace' : 'AcDbFace');
        e.points.forEach((p, i) => P(10 + i, p));
        if (e.type === '3DFACE' && e.invisibleEdges) w(70, e.invisibleEdges);
        break;
      }
      case 'HATCH': {
        head('HATCH', e, owner, paper); w(100, 'AcDbHatch'); w(10, '0.0'); w(20, '0.0'); w(30, f(e.elevation || 0)); w(210, '0.0'); w(220, '0.0'); w(230, '1.0');
        w(2, enc(e.pattern || 'SOLID')); w(70, e.solid ? 1 : 0); w(71, 0); w(91, e.loops.length);
        for (const l of e.loops) {
          const v = l.polyline.vertices, bul = v.some((q) => q.bulge);
          w(92, (l.flags | 0) | 2); w(72, bul ? 1 : 0); w(73, 1); w(93, v.length);
          for (const q of v) { w(10, f(q.x)); w(20, f(q.y)); if (bul) w(42, f(q.bulge || 0)); }
          w(97, 0);
        }
        w(75, e.style | 0); w(76, e.patternType ?? 1);
        if (!e.solid) {
          w(52, f(deg(e.angle || 0))); w(41, f(e.scale || 1)); w(77, 0); w(78, (e.lines || []).length);
          for (const ln of e.lines || []) { w(53, f(deg(ln.angle))); w(43, f(ln.base.x)); w(44, f(ln.base.y)); w(45, f(ln.offset.x)); w(46, f(ln.offset.y)); w(79, ln.dashes.length); for (const d of ln.dashes) w(49, f(d)); }
        }
        w(98, 0);
        if (e.gradient && V.gradient) {   // ORS3.4: a gradient hatch (AutoCAD 2004 and later): angle, shift, one colour or two, the colours, the name
          const gr = e.gradient, cols = gr.colors || [];
          w(450, 1); w(451, 0); w(460, f(gr.angle || 0)); w(461, f(gr.shift || 0)); w(452, gr.single ? 1 : 0); w(462, f(gr.tint ?? 0)); w(453, cols.length);
          for (const c of cols) { w(463, f(c.value || 0)); w(63, 5); w(421, (c.rgb | 0) & 0xffffff); }
          w(470, enc(gr.name || 'LINEAR'));
        }
        break;
      }
      case 'SPLINE': {   // 0.7 D7.10 (spline.js): control points, knots, weights and fit points as DXF keeps them
        const ctrl = e.control || [], fit = e.fit || [], knots = e.knots || [], ws = e.weights;
        head('SPLINE', e, owner, paper); w(100, 'AcDbSpline');
        w(210, '0.0'); w(220, '0.0'); w(230, '1.0');
        w(70, (e.flags | 0) & 15); w(71, e.degree); w(72, knots.length); w(73, ctrl.length); w(74, fit.length);
        w(42, '1E-10'); w(43, '1E-10'); w(44, '1E-10');
        if (fit.length && e.startTangent && (e.startTangent.x || e.startTangent.y)) P(12, e.startTangent);
        if (fit.length && e.endTangent && (e.endTangent.x || e.endTangent.y)) P(13, e.endTangent);
        for (const k of knots) w(40, f(k));
        if (ws) for (const x of ws) w(41, f(x));
        for (const p of ctrl) P(10, p);
        for (const p of fit) P(11, p);
        break;
      }
      case 'OLE2FRAME': {   // an embedded object read from a DXF (0.7 D7.23, ole.js)
        const o = e.dxfOle;
        if (!o) break;
        head('OLE2FRAME', e, owner, paper); w(100, 'AcDbOle2Frame'); w(70, 2); w(3, enc(o.title)); P(10, { x: o.p1.x, y: o.p1.y, z: 0 }); P(11, { x: o.p2.x, y: o.p2.y, z: 0 });
        w(71, o.kind || 2); w(72, o.tile || 0); w(90, o.data.length);
        for (let i = 0; i < o.data.length; i += 127) w(310, [...o.data.subarray(i, i + 127)].map((b) => b.toString(16).padStart(2, '0').toUpperCase()).join(''));
        w(1, 'OLE');
        break;
      }
      case 'DIMENSION': {
        head('DIMENSION', e, owner, paper); w(100, 'AcDbDimension'); w(2, enc(blockName(e.block))); P(10, e.defPoint); P(11, e.textMid); w(70, e.flags ?? e.dimType);
        if (Number.isFinite(e.measurement)) w(42, f(e.measurement));   // s-3255: the measured value (radians for an angle)
        if (e.text) w(1, enc(e.text));
        if (e.textRotation) w(53, f(deg(e.textRotation)));
        w(3, e.style && !/^standard$/i.test(e.style) ? enc(e.style) : 'Standard');
        const k = e.dimType & 7;
        if (k === 0 || k === 1) { w(100, 'AcDbAlignedDimension'); P(13, e.xline1); P(14, e.xline2); if (k === 0) w(50, f(deg(e.angle || 0))); if (e.obliqueAngle) w(52, f(deg(e.obliqueAngle))); if (k === 0) w(100, 'AcDbRotatedDimension'); }   // 52: slanted extension lines (0.7 D7.14)
        else if (k === 4) { w(100, 'AcDbRadialDimension'); P(15, e.center); w(40, '0.0'); }
        else if (k === 3) { w(100, 'AcDbDiametricDimension'); P(15, e.center); w(40, '0.0'); }
        else if (k === 5) { w(100, 'AcDb3PointAngularDimension'); P(13, e.xline1); P(14, e.xline2); P(15, e.center); }
        else if (k === 6) { w(100, 'AcDbOrdinateDimension'); P(13, e.xline1); P(14, e.xline2); }   // ORS.6: ordinate (70 carries 64 for an X datum)
        break;
      }
      case 'VIEWPORT': {
        const st = (e.status ?? 32864) >>> 0;
        head('VIEWPORT', e, owner, true); w(100, 'AcDbViewport'); P(10, e.center); w(40, f(e.width)); w(41, f(e.height)); w(68, st & 131072 ? 0 : e.id === 1 ? 1 : 2); w(69, e.id || 2);
        w(12, f(e.viewCenter?.x || 0)); w(22, f(e.viewCenter?.y || 0)); w(13, '0.0'); w(23, '0.0'); w(14, '10.0'); w(24, '10.0'); w(15, '10.0'); w(25, '10.0');
        (e.viewDirection ? (w(16, f(e.viewDirection.x)), w(26, f(e.viewDirection.y)), w(36, f(e.viewDirection.z))) : (w(16, '0.0'), w(26, '0.0'), w(36, '1.0'))); w(17, '0.0'); w(27, '0.0'); w(37, '0.0'); w(42, '50.0'); w(43, '0.0'); w(44, '0.0'); w(45, f(e.viewHeight)); w(50, '0.0'); w(51, f(deg(e.twist || 0)));   // its twist (DR.8); MW.504: its view direction
        w(72, 1000);
        for (const n of e.frozenLayers || []) { const lh = layerH.get(String(n).toUpperCase()); if (lh) w(331, lh); }   // frozen in this viewport (VP.1), where AutoCAD puts them
        w(90, st); w(1, ''); w(281, e.renderMode || 0); w(71, 1); w(74, 0); w(110, '0.0'); w(120, '0.0'); w(130, '0.0'); w(111, '1.0'); w(121, '0.0'); w(131, '0.0'); w(112, '0.0'); w(122, '1.0'); w(132, '0.0'); w(79, 0); w(146, '0.0');
        break;
      }
      default: report.counts.skipped = (report.counts.skipped || 0) + 1; return;
    }
    xdata(e);
  };

  // ORS3.4: the file's entities CadCraft does not model, in the block or sheet they were in (a sheet that is gone takes its kept entities with it)
  const layoutSpace = (name) => (name ? layouts.find((L) => L.tab > 0 && String(L.name).toUpperCase() === String(name).toUpperCase())?.space || null : spaces[0]);
  const rawEnts = (pick, owner, paper) => { if (KP) for (const q of KP.ents) if (pick(q)) { emitRaw(w, q, mapPtr, { ...rawOpts, owner, paper }); report.counts.kept = (report.counts.kept || 0) + 1; } };
  // ---- BLOCKS: every record's BLOCK / ENDBLK; plain blocks and the other sheets hold their objects here
  w(0, 'SECTION'); w(2, 'BLOCKS');
  const active = spaces[0];
  for (const b of [ms, ...spaces, ...plain]) {
    const r = rec.get(b.name), isPaper = spaces.includes(b), name = enc(blockName(b.name));
    w(0, 'BLOCK'); w(5, r.block); w(330, r.br); w(100, 'AcDbEntity'); if (isPaper) w(67, 1); w(8, '0'); w(100, 'AcDbBlockBegin'); w(2, name);
    w(70, (b.name.startsWith('*') && !RESERVED.has(b.name.toUpperCase()) && !isPaper ? 1 : 0) | (b.entities?.some((x) => x.type === 'ATTDEF') ? 2 : 0) | (b.flags & 4 ? b.flags & 12 : 0));
    P(10, b.base); w(3, name); w(1, b.flags & 4 ? enc(b.xrefPath || '') : ''); if (b.flags & 4 && b.description) w(4, enc(b.description));
    if (b !== ms && b !== active && !(b.flags & 4)) for (const e of b.entities || []) entity(e, r.br, isPaper);
    if (b !== ms && b !== active) rawEnts((q) => (isPaper ? q.where.layout !== undefined && layoutSpace(q.where.layout) === b : q.where.block !== undefined && String(q.where.block).toUpperCase() === String(b.name).toUpperCase()), r.br, isPaper);   // ORS3.4
    w(0, 'ENDBLK'); w(5, r.endblk); w(330, r.br); w(100, 'AcDbEntity'); if (isPaper) w(67, 1); w(8, '0'); w(100, 'AcDbBlockEnd');
  }
  w(0, 'ENDSEC');
  // ---- ENTITIES: the model and the first sheet
  w(0, 'SECTION'); w(2, 'ENTITIES');
  for (const e of ms.entities || []) entity(e, rec.get(ms.name).br, false);
  for (const e of active.entities || []) entity(e, rec.get(active.name).br, true);
  rawEnts((q) => q.where.model, rec.get(ms.name).br, false);   // ORS3.4: what the file held that CadCraft does not model
  rawEnts((q) => q.where.layout !== undefined && layoutSpace(q.where.layout) === active, rec.get(active.name).br, true);
  w(0, 'ENDSEC');

  // ---- OBJECTS: the named-object dictionary, groups, layouts, the Standard multiline style
  w(0, 'SECTION'); w(2, 'OBJECTS');
  for (const q of KP ? KP.objs : []) emitRaw(w, q, mapPtr, rawOpts);   // ORS3.4: the file's other objects (dictionaries, records, styles, extension dictionaries)
  const dict = (dh, owner, items) => { w(0, 'DICTIONARY'); w(5, dh); w(330, owner); w(100, 'AcDbDictionary'); w(281, 1); for (const [k, v] of items) { w(3, k); w(350, v); } };
  const psetD = model.pageSetups?.length ? h() : null;   // ORS3.1: ACAD_PLOTSETTINGS, the named page setups
  dict(H.nod, '0', [['ACAD_GROUP', H.groups], ['ACAD_LAYOUT', H.layoutsD], ['ACAD_MLINESTYLE', H.mlsD], ...(pdfH.size ? [['ACAD_PDFDEFINITIONS', pdfDictH]] : []), ...(imageH.size ? [['ACAD_IMAGE_DICT', imageDictH], ['ACAD_IMAGE_VARS', imageVarsH]] : []), ...(psetD ? [['ACAD_PLOTSETTINGS', psetD]] : []), ['ACAD_PLOTSTYLENAME', H.psD], ...(matDictH ? [['ACAD_MATERIAL', matDictH]] : []), ...(scaleList.length ? [['ACAD_SCALELIST', scaleDictH]] : []), ...(counts.wipeout ? [['ACAD_WIPEOUT_VARS', wipeVarsH]] : []), ...(KP ? KP.rootEntries.map(([k, v]) => [enc(k), v]) : [])]);   // ORS3.4: + the file's own entries (kept dictionaries)
  // sg-2166: the plot-style names, with Normal as the default (what each layer's 390 points at), as AutoCAD writes them
  w(0, 'ACDBDICTIONARYWDFLT'); w(5, H.psD); w(330, H.nod); w(100, 'AcDbDictionary'); w(281, 1); w(3, 'Normal'); w(350, H.psN); for (const [n, ph] of psHandles) { w(3, enc(n)); w(350, ph); } w(100, 'AcDbDictionaryWithDefault'); w(340, H.psN);
  w(0, 'ACDBPLACEHOLDER'); w(5, H.psN); w(102, '{ACAD_REACTORS'); w(330, H.psD); w(102, '}'); w(330, H.psD);
  for (const [, ph] of psHandles) { w(0, 'ACDBPLACEHOLDER'); w(5, ph); w(102, '{ACAD_REACTORS'); w(330, H.psD); w(102, '}'); w(330, H.psD); }   // ORS3.2
  const grp = groupObjects(doc, h);   // ORS.8 (groups.js): each group of the drawing, its members by the handles written above
  dict(H.groups, H.nod, grp.map((g) => [enc(g.name), g.h]));
  for (const g of grp) { w(0, 'GROUP'); w(5, g.h); w(102, '{ACAD_REACTORS'); w(330, H.groups); w(102, '}'); w(330, H.groups); w(100, 'AcDbGroup'); w(300, enc(g.desc)); w(70, g.unnamed ? 1 : 0); w(71, g.selectable ? 1 : 0); for (const eh of g.handles) w(340, eh); }   // ORS.8
  if (matDictH) writeMaterials({ w, f, enc, list: mats, dictH: matDictH, nodH: H.nod, handleOf: (n) => matH.get(n.toLowerCase()) });   // MW.1670
  dict(H.layoutsD, H.nod, layouts.map((L) => [enc(L.name), L.h]));
  dict(H.mlsD, H.nod, [['Standard', H.mls], ...(KP ? KP.mlsEntries.map(([k, v]) => [enc(k), v]) : [])]);   // ORS3.4
  if (wipeVarsH) { w(0, 'WIPEOUTVARIABLES'); w(5, wipeVarsH); w(102, '{ACAD_REACTORS'); w(330, H.nod); w(102, '}'); w(330, H.nod); w(100, 'AcDbWipeoutVariables'); w(70, model.wipeoutFrame ?? 1); }   // MW.337: the frame setting
  if (imageH.size) {   // pictures
    const used = imageDefs.filter((d) => imageH.has(d.handle)), names = new Set();
    const keyOf = (d) => { const stem = String(d.fileName).split(/[\\/]/).pop().replace(/\.[^.]*$/, '') || 'image'; let k = stem; for (let n = 2; names.has(k.toUpperCase()); n++) k = stem + '_' + n; names.add(k.toUpperCase()); return k; };
    dict(imageDictH, H.nod, used.map((d) => [enc(keyOf(d)), imageH.get(d.handle)]));
    for (const d of used) {
      const dh = imageH.get(d.handle);
      w(0, 'IMAGEDEF'); w(5, dh); w(102, '{ACAD_REACTORS'); w(330, imageDictH); for (const r of reactors) if (r.def === dh) w(330, r.rx); w(102, '}'); w(330, imageDictH);
      w(100, 'AcDbRasterImageDef'); w(90, 0); w(1, enc(d.fileName)); w(10, f(d.size?.x ?? 1)); w(20, f(d.size?.y ?? 1)); w(11, f(d.pixelSize?.x ?? 1)); w(21, f(d.pixelSize?.y ?? 1)); w(280, 1); w(281, 0);
    }
    for (const r of reactors) { w(0, 'IMAGEDEF_REACTOR'); w(5, r.rx); w(330, r.own); w(100, 'AcDbRasterImageDefReactor'); w(90, 2); w(330, r.own); }
    w(0, 'RASTERVARIABLES'); w(5, imageVarsH); w(330, H.nod); w(100, 'AcDbRasterVariables'); w(90, 0); w(70, 1); w(71, 1); w(72, 0);
  }
  // PDF underlays (0.7 D7.24): ACAD_PDFDEFINITIONS holds one PDFDEFINITION per file and page
  if (pdfH.size) {
    const used = pdfDefs.filter((d) => pdfH.has(d.handle));
    dict(pdfDictH, H.nod, used.map((d) => [enc(String(d.file).split(/[\\/]/).pop().replace(/\.[^.]*$/, '') + '|' + d.page), pdfH.get(d.handle)]));
    for (const d of used) { w(0, 'PDFDEFINITION'); w(5, pdfH.get(d.handle)); w(102, '{ACAD_REACTORS'); w(330, pdfDictH); w(102, '}'); w(330, pdfDictH); w(100, 'AcDbUnderlayDefinition'); w(1, enc(d.file)); w(2, enc(d.page)); }
  }
  if (scaleList.length) {   // the drawing's scale list (0.7 D7.19): keys A0, A1, … as AutoCAD names them
    dict(scaleDictH, H.nod, scaleList.map((x, i) => ['A' + i, scaleH[i]]));
    scaleList.forEach((x, i) => { w(0, 'SCALE'); w(5, scaleH[i]); w(102, '{ACAD_REACTORS'); w(330, scaleDictH); w(102, '}'); w(330, scaleDictH); w(100, 'AcDbScale'); w(70, 0); w(300, enc(x.name)); w(140, f(x.paperUnits)); w(141, f(x.drawingUnits)); w(290, x.unitScale ? 1 : 0); });
  }
  // clipped references (WL.16): xdict → ACAD_FILTER → SPATIAL → SPATIAL_FILTER (block coordinates, identity matrices)
  for (const c of clips) {
    dict(c.xd, c.own, [['ACAD_FILTER', c.d2]]);
    dict(c.d2, c.xd, [['SPATIAL', c.sf]]);
    w(0, 'SPATIAL_FILTER'); w(5, c.sf); w(102, '{ACAD_REACTORS'); w(330, c.d2); w(102, '}'); w(330, c.d2); w(100, 'AcDbFilter'); w(100, 'AcDbSpatialFilter');
    w(70, c.pts.length); for (const p of c.pts) { w(10, f(p.x)); w(20, f(p.y)); }
    w(210, '0.0'); w(220, '0.0'); w(230, '1.0'); w(11, '0.0'); w(21, '0.0'); w(31, '0.0'); w(71, c.off ? 0 : 1); w(72, 0); w(73, 0);
    for (let k = 0; k < 2; k++) for (let i = 0; i < 12; i++) w(40, i % 5 === 0 ? '1.0' : '0.0');   // 3 × 4 identity, twice
  }
  if (geo) {
    w(0, 'DICTIONARY'); w(5, geo.xd); w(102, '{ACAD_REACTORS'); w(330, rec.get(ms.name).br); w(102, '}'); w(330, rec.get(ms.name).br); w(100, 'AcDbDictionary'); w(280, 1); w(281, 1); w(3, 'ACAD_GEOGRAPHICDATA'); w(360, geo.g);
    writeDxfGeodata(w, geoF, { handle: geo.g, owner: geo.xd, host: rec.get(ms.name).br, f, enc });
  }
  w(0, 'MLINESTYLE'); w(5, H.mls); w(330, H.mlsD); w(100, 'AcDbMlineStyle'); w(2, 'Standard'); w(70, 0); w(3, ''); w(62, 256); w(51, '90.0'); w(52, '90.0'); w(71, 2);
  for (const o of [0.5, -0.5]) { w(49, f(o)); w(62, 256); w(6, 'BYLAYER'); }
  for (const L of layouts) {
    const p = L.src.paper || {}, lim = L.src.limits || { min: { x: 0, y: 0 }, max: { x: 12, y: 9 } }, paper = L.tab > 0;
    w(0, 'LAYOUT'); w(5, L.h); w(102, '{ACAD_REACTORS'); w(330, H.layoutsD); w(102, '}'); w(330, H.layoutsD);
    // 0.12 ORS3.1: the sheet's page setup (pagesetup.js setupToFile) fills the plot settings; a sheet with none writes what it always did
    plotSettings(w, f, enc, p, L.src.plotFlags ?? (paper ? 688 : 1712), paper);
    w(100, 'AcDbLayout'); w(1, enc(L.name)); w(70, 1); w(71, L.tab);
    w(10, f(lim.min.x)); w(20, f(lim.min.y)); w(11, f(lim.max.x)); w(21, f(lim.max.y)); w(12, '0.0'); w(22, '0.0'); w(32, '0.0');
    w(14, '0.0'); w(24, '0.0'); w(34, '0.0'); w(15, '0.0'); w(25, '0.0'); w(35, '0.0'); w(146, '0.0');
    w(13, '0.0'); w(23, '0.0'); w(33, '0.0'); w(16, '1.0'); w(26, '0.0'); w(36, '0.0'); w(17, '0.0'); w(27, '1.0'); w(37, '0.0'); w(76, 0);
    w(330, rec.get(L.space.name).br);
  }
  if (psetD) {   // ORS3.1: the named page setups, in the dictionary the named-object dictionary lists
    const named = model.pageSetups.map((x) => ({ ...x, h: h() }));
    dict(psetD, H.nod, named.map((x) => [x.name, x.h]));
    for (const x of named) { w(0, 'PLOTSETTINGS'); w(5, x.h); w(102, '{ACAD_REACTORS'); w(330, psetD); w(102, '}'); w(330, psetD); plotSettings(w, f, enc, { ...x.plot, pageSetup: x.name }, x.plot.flags, false); }
  }
  w(0, 'ENDSEC');
  if (KP) for (const x of KP.sections) { w(0, 'SECTION'); w(2, enc(x.name)); for (const [c, v] of x.g) w(c, typeof v === 'string' ? (groupTypeOf(c) === 'str' ? enc(v) : v) : v); w(0, 'ENDSEC'); }   // ORS3.4: a section of the opened file's own, as it was
  w(0, 'EOF');
  lines[handseedAt] = Math.max(seed, topKept + 1).toString(16).toUpperCase();   // above every kept handle too (FX.240)

  if (report.counts.pdf) report.notes.push(t('dwg.save.pdf', { n: report.counts.pdf }));
  if (solidsSaved(doc)) report.notes.push(t('ccacis.app.dxf', { n: solidsSaved(doc) }));   // 0.7 D7.25: DWG only
  if (report.counts.mleader) report.notes.push(t('dxf2000.save.mleader', { n: report.counts.mleader }));
  { const n = doc.layouts.reduce((k, l) => k + [...l.entities.values()].filter((e) => e.type === 'viewport' && e.lov && Object.keys(e.lov).length).length, 0); if (n) report.notes.push(t('dxf.save.vpovr.own', { n })); }   // VP.3: DWG only   // DXF keeps pictures as their frames (0.5 WL.14)
  if (PX?.blocks) report.notes.push(t('dwg.save.proxy', { n: PX.blocks }));   // MW.513
  if (report.counts.tr2000) report.notes.push(t('dwg.save.tr2000'));
  if (report.counts.xrefLink) report.notes.push(t('dwg.save.xref.kept', { n: report.counts.xrefLink }));
  if (report.counts.skipped || report.counts.other) report.notes.push(t('dwg.save.other', { n: (report.counts.skipped || 0) + (report.counts.other || 0) }));
  if (V.num < 1021 && materialList(doc).length) report.notes.push(mw('dxf_old'));   // MW.1670
  if (KP && (KP.counts.ents || KP.counts.objs)) report.notes.push(t('dxf.save.kept', { n: KP.counts.ents + KP.counts.objs }));   // ORS3.4
  if (KP && (KP.counts.newer || KP.counts.dropped)) report.notes.push(t('dxf.save.keptleft', { n: KP.counts.newer + KP.counts.dropped }));
  const out = new TextChunks('\r\n');   // the header as the first part, then the body's parts (each part ends with the separator)
  body.finish(true);
  out.parts.push(lines.join('\r\n') + '\r\n', ...body.parts.filter((p) => p.length));
  out.length = out.parts.reduce((n, p) => n + p.length, 0); out.lines = lines.length + body.lines; out.done = true;
  let own = null;   // ORS3.4: a caller may replace the text (save-ui.js adds the thumbnail to it, ORS.19); a getter alone made that assignment throw
  return { get text() { return own !== null ? own : out.string(); }, set text(v) { own = v; }, chunks: out, report };   // `text` as before (a string, while it fits); `chunks.blob()` / `.pipe()` for any size
}


/** The AcDbPlotSettings group codes of a layout or a named page setup (0.12 ORS3.1). `p` = the paper record dwg-save.js builds. */
function plotSettings(w, f0, enc, p, flags, paper) {
  const f = (n) => { const s = f0(n); return /[.eE]/.test(s) ? s : s + '.0'; };   // a double always has its point
  const m = p.margins || p;
  w(100, 'AcDbPlotSettings'); w(1, enc(p.pageSetup || '')); w(2, enc(p.printer || 'none_device')); w(4, enc(p.name || p.paperSize || '')); w(6, '');
  w(40, f(m.left || 0)); w(41, f(m.bottom || 0)); w(42, f(m.right || 0)); w(43, f(m.top || 0)); w(44, f(p.w || p.paperWidth || 215.9)); w(45, f(p.h || p.paperHeight || 279.4));
  w(46, f(p.origin?.x || 0)); w(47, f(p.origin?.y || 0)); w(48, f(p.windowMin?.x || 0)); w(49, f(p.windowMin?.y || 0));
  w(140, f(p.windowMax?.x || 0)); w(141, f(p.windowMax?.y || 0)); w(142, f(p.realWorldUnits ?? 1)); w(143, f(p.drawingUnits ?? 1));
  w(70, flags); w(72, p.units ?? p.paperUnits ?? (paper ? 1 : 0)); w(73, p.rotation ?? 0); w(74, p.plotType ?? (paper ? 5 : 0)); w(7, enc(p.styleSheet || ''));
  w(75, p.scaleType ?? (paper ? 16 : 0)); w(147, f(p.scale ?? p.scaleFactor ?? 1)); w(148, f(p.imageOrigin?.x || 0)); w(149, f(p.imageOrigin?.y || 0));   // where the paper sits on the layout
}
