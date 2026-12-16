/* SPDX-License-Identifier: Apache-2.0 */
/**
 * dxf-keep.js — what an opened DXF holds that CadCraft does not model, kept from Open to Save (0.12 ORS3.4). DOM-free.
 * Written from the public DXF reference (group codes: handles 5 / 105, owner 330, reactors 102 { ACAD_REACTORS, extension
 * dictionaries 102 { ACAD_XDICTIONARY, pointers 330-369 / 390 / 480 / 481).
 *
 *   scanKeep(pairs, opts) → keep | null        the groups of every entity, object, class, table record and header variable
 *        pairs = the file's [[code, value]…] (dxf.js); opts.handled(type) → does the reader make something of this entity type;
 *        opts.skipTypes → entity types that other code keeps (3D solids, pictures, multileaders); opts.layoutOfBlock(UPPER name) → a layout name.
 *        keep = { rootH, classes[], header[], recs[], tables{}, ltypes[], vports[], ents[], objs[] }, plain JSON (it lives in doc.meta.dxfKeep).
 *   planKeep(keep, V, ctx)  → plan             what can be written back into a drawing of this version, with owners that exist
 *   emitRaw(w, item, m, o)                     one kept record as groups: handles kept, pointers renamed through `m`, strings coded for the version
 *
 * What stays: entities of types the reader has no handler for (MESH, SURFACE family, HELIX, LIGHT, SUN, TOLERANCE, MLINE, LEADER,
 * ARC_DIMENSION, proxies, underlays …), each in the block or sheet it was in; objects of the OBJECTS section it has no use for
 * (dictionaries, XRECORD, DICTIONARYVAR, visual and material and table and multileader styles, extension dictionaries of entities
 * and blocks …), reached through the root dictionary and their owners; CLASS records; linetypes with shapes or text; named
 * VPORTs; tables CadCraft has no use for; header variables it does not write. A handle is kept as it was; a pointer to one of
 * CadCraft's own records (a layer, a block record, a layout, the root dictionary) is renamed to what the new file calls it.
 * What goes: records of a type newer than the version saved (MULTILEADER style in 2004 …), and anything whose owner no longer exists.
 */
import { groupType, doubleText } from './dxf-binary.js';

/**
 * A group's value as it is kept: numbers as numbers (a binary DXF and its text twin then read as the same drawing, whatever digits the text used),
 * everything else as the string it was. A whole number beyond 15 digits stays text so no digit is lost.
 */
function nv(c, v) {
  const ty = groupType(c);
  if (ty === 'f64') { const x = parseFloat(v); return Number.isFinite(x) ? x : v; }
  if (ty === 'i16' || ty === 'i32') { const x = parseInt(v, 10); return Number.isInteger(x) && String(x) === String(v).trim().replace(/^\+/, '') ? x : v; }
  return v;
}

const STD_TABLES = new Set(['VPORT', 'LTYPE', 'LAYER', 'STYLE', 'VIEW', 'UCS', 'APPID', 'DIMSTYLE', 'BLOCK_RECORD']);
const NAMED_TABLES = ['LAYER', 'STYLE', 'DIMSTYLE', 'LTYPE', 'APPID', 'BLOCK_RECORD', 'VPORT', 'VIEW', 'UCS'];
// objects the writer makes again by itself (or that make no sense without the thing they were made for)
const REGEN = new Set(['LAYOUT', 'PDFDEFINITION', 'IMAGEDEF', 'IMAGEDEF_REACTOR', 'RASTERVARIABLES', 'SCALE', 'GEODATA', 'GROUP', 'SPATIAL_FILTER', 'ACDBDICTIONARYWDFLT', 'ACDBPLACEHOLDER']);
const REGEN_ROOT_KEYS = new Set(['ACAD_GROUP', 'ACAD_LAYOUT', 'ACAD_MLINESTYLE', 'ACAD_PLOTSTYLENAME', 'ACAD_SCALELIST', 'ACAD_PDFDEFINITIONS', 'ACAD_IMAGE_DICT', 'ACAD_IMAGE_VARS']);
// dictionaries the writer makes again from what it models (a clipped reference's filter chain, the model space's location dictionary): never kept
const REGEN_DICT_KEYS = new Set(['ACAD_FILTER', 'SPATIAL', 'ACAD_GEOGRAPHICDATA']);
// sections that are not kept: the thumbnail is made again (thumbnail.js); ACDSDATA holds the solid models of 3DSOLID entities, which a DXF here does not carry
const NOT_KEPT_SECTIONS = new Set(['THUMBNAILIMAGE', 'ACDSDATA', 'HEADER', 'CLASSES', 'TABLES', 'BLOCKS', 'ENTITIES', 'OBJECTS']);
const NOT_HERE = /^(CADCRAFT|CCLAYOUT_)/i;   // CadCraft's own payload blocks are written again from the drawing
const MAX_PAIRS = 6000000;

// the first AC10nn in which a type exists, for the ones that matter when a newer file is saved as an older version
const TYPE_MIN = {
  MULTILEADER: 1021, HELIX: 1021, LIGHT: 1021, SUN: 1021, DWFUNDERLAY: 1021, DGNUNDERLAY: 1021, PDFUNDERLAY: 1021, SECTION: 1021,
  EXTRUDEDSURFACE: 1021, LOFTEDSURFACE: 1021, REVOLVEDSURFACE: 1021, SWEPTSURFACE: 1021, PLANESURFACE: 1021, NURBSURFACE: 1021, SURFACE: 1021, MESH: 1024,
  MLEADERSTYLE: 1021, VISUALSTYLE: 1021, MATERIAL: 1021, SUNSTUDY: 1021, DWFDEFINITION: 1021, DGNDEFINITION: 1021, PDFDEFINITION: 1021, FIELD: 1018, FIELDLIST: 1018,
  TABLESTYLE: 1018, GEODATA: 1024, DETAILVIEWSTYLE: 1032, SECTIONVIEWSTYLE: 1032, ACAD_TABLE: 1018,
};
export const typeMinVersion = (t) => TYPE_MIN[String(t).toUpperCase()] || 0;

const U = (s) => String(s ?? '').trim().toUpperCase();
const HEX = /^[0-9A-F]{1,16}$/;
const first = (g, c) => { for (const p of g) if (p[0] === c) return p[1]; return undefined; };
/** The group's handle: 5, else 105 (DIMSTYLE), upper case, no leading zeros. */
const handleOf = (g) => U(first(g, 5) ?? first(g, 105)).replace(/^0+(?=.)/, '');

export function scanKeep(pairs, opts = {}) {
  const handled = opts.handled || (() => false), skip = opts.skipTypes || new Set(), layoutOfBlock = opts.layoutOfBlock || (() => null);
  if (!Array.isArray(pairs) || pairs.length > MAX_PAIRS) return null;
  const keep = { rootH: '', classes: [], header: [], recs: [], tables: {}, ltypes: [], vports: [], ents: [], objs: [], sections: [] };
  const n = pairs.length;
  let i = 0;
  const group = () => { const g = []; while (i < n && pairs[i][0] !== 0) { g.push([pairs[i][0], nv(pairs[i][0], pairs[i][1])]); i++; } return g; };
  const isEnd = () => i < n && pairs[i][0] === 0 && String(pairs[i][1]).trim() === 'ENDSEC';
  while (i < n) {
    if (!(pairs[i][0] === 0 && String(pairs[i][1]).trim() === 'SECTION')) { i++; continue; }
    const name = String(pairs[i + 1]?.[1] ?? '').trim(); i += 2;
    if (name === 'HEADER') {
      const g = group();
      let cur = null;
      for (const p of g) { if (p[0] === 9) { cur = { n: String(p[1]).trim(), g: [] }; keep.header.push(cur); } else if (cur) cur.g.push(p); }
    } else if (name === 'CLASSES') {
      while (i < n && !isEnd()) { if (pairs[i][0] === 0 && String(pairs[i][1]).trim() === 'CLASS') { i++; keep.classes.push(group()); } else i++; }
    } else if (name === 'TABLES') {
      while (i < n && !isEnd()) {
        if (!(pairs[i][0] === 0 && String(pairs[i][1]).trim() === 'TABLE')) { i++; continue; }
        i++;
        const th = group(), tname = U(first(th, 2));
        if (tname === 'LAYER') keep.layerT = handleOf(th);   // ORS3.8: the layer table's own handle, so its extension dictionary (ACAD_LAYERSTATES) can be kept
        const recs = [];
        while (i < n && !(pairs[i][0] === 0 && String(pairs[i][1]).trim() === 'ENDTAB') && !isEnd()) {
          if (pairs[i][0] !== 0) { i++; continue; }
          const t = String(pairs[i][1]).trim(); i++;
          recs.push({ t, g: group() });
        }
        if (i < n && !isEnd()) { i++; group(); }
        if (!STD_TABLES.has(tname)) { keep.tables[tname] = { g: th, recs }; continue; }
        for (const r of recs) {
          const h = handleOf(r.g), nm = String(first(r.g, 2) ?? '');
          if (h && NAMED_TABLES.includes(tname)) keep.recs.push([h, tname, nm]);
          if (tname === 'LTYPE' && r.g.some((p) => p[0] === 74 && parseInt(p[1], 10) !== 0)) keep.ltypes.push(r);   // shapes or text in the pattern
          else if (tname === 'VPORT' && !/^\*ACTIVE$/i.test(nm.trim())) keep.vports.push(r);
        }
      }
    } else if (name === 'BLOCKS') {
      while (i < n && !isEnd()) {
        if (!(pairs[i][0] === 0 && String(pairs[i][1]).trim() === 'BLOCK')) { i++; continue; }
        i++;
        const bg = group(), bname = String(first(bg, 2) ?? ''), up = bname.toUpperCase();
        const where = /^[*$]MODEL_SPACE$/.test(up) ? { model: true } : /^[*$]PAPER_SPACE/.test(up) ? { layout: layoutOfBlock(up) } : NOT_HERE.test(bname) || (parseInt(first(bg, 70) ?? '0', 10) & 4) ? null : { block: bname };
        entities(where);
        if (i < n && String(pairs[i][1]).trim() === 'ENDBLK') { i++; group(); }
      }
    } else if (name === 'ENTITIES') entities('top');
    else if (name === 'OBJECTS') {
      while (i < n && !isEnd()) {
        if (pairs[i][0] !== 0) { i++; continue; }
        const t = String(pairs[i][1]).trim(); i++;
        const g = group();
        if (REGEN.has(t)) continue;
        if (t === 'MLINESTYLE' && /^standard$/i.test(String(first(g, 2) ?? '').trim())) continue;   // written again
        keep.objs.push({ t, g });
      }
    }
    else if (!NOT_KEPT_SECTIONS.has(name.toUpperCase())) {   // a section of the other program's own: its groups, as they were
      const g = [];
      while (i < n && !isEnd()) { g.push([pairs[i][0], pairs[i][1]]); i++; }
      keep.sections.push({ name, g });
    }
    while (i < n && !isEnd()) { i++; }
    i++;
  }
  // the root dictionary: the one with no owner that lists ACAD_GROUP or ACAD_LAYOUT
  for (const o of keep.objs) {
    if (o.t !== 'DICTIONARY') continue;
    const keys = dictEntries(o.g).map((e) => e[0].toUpperCase());
    if ((keys.includes('ACAD_GROUP') || keys.includes('ACAD_LAYOUT')) && /^0*$/.test(U(first(o.g, 330) ?? '0'))) { keep.rootH = handleOf(o.g); break; }
  }
  if (!keep.sections.length) delete keep.sections;
  if (!keep.ents.length && !keep.objs.length && !keep.classes.length && !keep.header.length && !keep.ltypes.length && !keep.vports.length && !Object.keys(keep.tables).length) return null;
  return keep;

  function entities(top) {
    while (i < n && !(pairs[i][0] === 0 && (String(pairs[i][1]).trim() === 'ENDBLK' || String(pairs[i][1]).trim() === 'ENDSEC'))) {
      if (pairs[i][0] !== 0) { i++; continue; }
      const t = String(pairs[i][1]).trim(); i++;
      const start = i;
      let g66 = null, g67 = null;   // read past the groups without copying them: most entities are ones CadCraft models
      while (i < n && pairs[i][0] !== 0) { const c = pairs[i][0]; if (c === 66 && g66 === null) g66 = parseInt(pairs[i][1], 10); else if (c === 67 && g67 === null) g67 = parseInt(pairs[i][1], 10); i++; }
      const end = i;
      if (t === 'VERTEX' || t === 'SEQEND' || t === 'ATTRIB') continue;
      let follow = null;
      if (t === 'POLYLINE' || (t === 'INSERT' && g66 === 1)) {
        follow = [];
        while (i < n && pairs[i][0] === 0 && ['VERTEX', 'ATTRIB'].includes(String(pairs[i][1]).trim())) { const ft = String(pairs[i][1]).trim(); i++; follow.push({ t: ft, g: group() }); }
        if (i < n && pairs[i][0] === 0 && String(pairs[i][1]).trim() === 'SEQEND') { i++; group(); }
      }
      if (handled(t) || skip.has(t) || !top) continue;
      const g = []; for (let q = start; q < end; q++) g.push([pairs[q][0], nv(pairs[q][0], pairs[q][1])]);
      let where = top;
      if (top === 'top') where = g67 === 1 ? { layout: layoutOfBlock('*PAPER_SPACE') } : { model: true };
      keep.ents.push({ t, g, where });
    }
  }
}

/** A DICTIONARY's entries: [[key, target handle, code]…]. */
function dictEntries(g) {
  const out = [];
  for (let k = 0; k + 1 < g.length; k++) if (g[k][0] === 3 && (g[k + 1][0] === 350 || g[k + 1][0] === 360)) out.push([String(g[k][1]).trim(), U(g[k + 1][1]).replace(/^0+(?=.)/, ''), g[k + 1][0]]);
  return out;
}

// pointer groups whose value is a handle
const PTR = (c) => (c >= 330 && c <= 369) || c === 390 || c === 480 || c === 481;

/**
 * What of `keep` goes into a drawing of version V (dxfver.js row). ctx:
 *   entHandles   Set of numbers: handles of entities the writer keeps (their extension dictionaries may come back)
 *   layerOk(name), ltOk(name)  does the new file have this layer / linetype
 * → { ents(where) , objs[], rootEntries[], mlsEntries[], xdictOf(handle) → handle|null, header[], classes[], ltypes[], vports[], tables[], apps Set,
 *     handles Set (every handle number kept, for the writer's counter), counts }
 */
export function planKeep(keep, V, ctx = {}) {
  const num = V?.num || 1015;
  const plan = { sections: [], objs: [], rootEntries: [], mlsEntries: [], xd: new Map(), header: [], classes: [], ltypes: [], vports: [], tables: [], ents: [], apps: new Set(), handles: new Set(), counts: { objs: 0, ents: 0, dropped: 0, newer: 0 } };
  if (!keep || typeof keep !== 'object') return plan;
  const arr = (a) => (Array.isArray(a) ? a : []);
  const okG = (g) => Array.isArray(g) && g.every((p) => Array.isArray(p) && Number.isInteger(p[0]) && p[1] !== undefined);
  const hnum = (h) => (HEX.test(h) ? parseInt(h, 16) : NaN);
  const mark = (h) => { const k = hnum(h); if (Number.isFinite(k) && k > 0) plan.handles.add(k); };
  const entH = ctx.entHandles || new Set();

  // ---- objects: keep those that can be reached from something that still exists
  const objs = arr(keep.objs).filter((o) => o && typeof o.t === 'string' && okG(o.g));
  const byH = new Map();
  for (const o of objs) { o.h = handleOf(o.g); if (o.h) byH.set(o.h, o); }
  const ownerOf = (o) => { let reactor = false; for (const [c, v] of o.g) { if (c === 102) reactor = String(v).trim().startsWith('{'); else if (c === 330 && !reactor) return U(v).replace(/^0+(?=.)/, ''); } return ''; };
  const rootH = U(keep.rootH);
  const layerTH = keep.layerT ? U(keep.layerT).replace(/^0+(?=.)/, '') : '';   // ORS3.8
  const recName = new Map(arr(keep.recs).map(([h, t, nm]) => [U(h), [t, nm]]));
  const mlsDictH = (() => {   // the MLINESTYLE dictionary: foreign styles go into the one the writer makes
    const root = byH.get(rootH);
    const e = root ? dictEntries(root.g).find((x) => x[0].toUpperCase() === 'ACAD_MLINESTYLE') : null;
    return e ? e[1] : '';
  })();
  const foreignEnt = new Set();
  for (const e of arr(keep.ents)) if (e && okG(e.g) && typeMinVersion(e.t) <= num) foreignEnt.add(handleOf(e.g));
  // a record of CadCraft's own that the writer names again (mapPtr in dxf2000.js): a block record, layer, text style, dimension style, application
  const recOk = (hv) => {
    const rec = recName.get(hv);
    if (!rec) return false;
    if (rec[0] === 'BLOCK_RECORD') return !!ctx.blockOk?.(rec[1]);
    if (rec[0] === 'LAYER') return !!ctx.layerOk?.(rec[1]);
    return rec[0] === 'STYLE' || rec[0] === 'DIMSTYLE' || rec[0] === 'APPID';
  };
  // Start with every object that is not newer than the version; take away, until nothing changes, those whose owner is gone and
  // those that point (outside their reactors and a dictionary's entries, which are pruned instead) at something that is gone.
  // (An entity inside a block has a new handle on every save: what points at it cannot be kept, as a dynamic block's records do.)
  const alive = new Set();
  for (const o of objs) {
    if (typeMinVersion(o.t) > num) { plan.counts.newer++; continue; }
    if (o.h === rootH || !o.h) continue;
    alive.add(o);
  }
  const ptrOk = (hv) => /^0*$/.test(hv) || hv === rootH || hv === mlsDictH || (Number.isFinite(hnum(hv)) && entH.has(hnum(hv))) || foreignEnt.has(hv) || recOk(hv) || (byH.get(hv) && alive.has(byH.get(hv)));
  const badPtr = (o) => {
    let block = false;
    for (const [c, v] of o.g) {
      if (c === 102) { block = String(v).trim().startsWith('{'); continue; }
      if (block || !PTR(c) || c === 330 && ownerOf(o) === U(v).replace(/^0+(?=.)/, '')) continue;
      if (o.t === 'DICTIONARY' && (c === 350 || c === 360)) continue;
      if (!ptrOk(U(v).replace(/^0+(?=.)/, ''))) return true;
    }
    return false;
  };
  const ownerOk = (o) => {
    const ow = ownerOf(o);
    if (!ow || /^0*$/.test(ow)) return false;
    if (ow === rootH || (mlsDictH && ow === mlsDictH)) return true;
    if (layerTH && ow === layerTH) return true;   // ORS3.8: the layer table's extension dictionary
    const own = byH.get(ow);
    if (own) return alive.has(own);
    const k = hnum(ow);
    if (Number.isFinite(k) && entH.has(k)) return true;                  // an entity that is written again
    return recOk(ow) && /^(BLOCK_RECORD|LAYER)$/.test(recName.get(ow)[0]);
  };
  for (let changed = true; changed;) {
    changed = false;
    for (const o of [...alive]) if (!ownerOk(o) || badPtr(o)) { alive.delete(o); plan.counts.dropped++; changed = true; }
  }
  const live = new Map(objs.map((o) => [o.h, alive.has(o)]));
  // dictionaries that are the root's (or the MLINESTYLE one) regenerated entries are not kept as objects
  const regenH = new Set();
  const root = byH.get(rootH);
  if (root) for (const [key, target] of dictEntries(root.g)) if (REGEN_ROOT_KEYS.has(key.toUpperCase())) regenH.add(target);
  for (const o of objs) {
    if (o.h === rootH || regenH.has(o.h)) continue;
    if (o.t === 'DICTIONARY' && dictEntries(o.g).some(([k]) => REGEN_DICT_KEYS.has(k.toUpperCase()))) { live.set(o.h, false); continue; }
    if (o.h && live.get(o.h) !== true) continue;
    if (!o.h) continue;   // an object with no handle cannot be pointed at or owned: left out
    plan.objs.push(o); mark(o.h);
  }
  const keptObj = new Set(plan.objs.map((o) => o.h));
  if (root) for (const [key, target, code] of dictEntries(root.g)) if (!REGEN_ROOT_KEYS.has(key.toUpperCase()) && keptObj.has(target)) plan.rootEntries.push([key, target, code]);
  if (mlsDictH) { const d = byH.get(mlsDictH); if (d) for (const [key, target, code] of dictEntries(d.g)) if (keptObj.has(target)) plan.mlsEntries.push([key, target, code]); }
  // extension dictionaries: a kept dictionary owned by an entity / a block record / a layer
  for (const o of plan.objs) {
    if (o.t !== 'DICTIONARY') continue;
    const ow = ownerOf(o), k = hnum(ow);
    if (Number.isFinite(k) && entH.has(k)) plan.xd.set('E' + ow, o.h);
    else if (layerTH && ow === layerTH) plan.xd.set('T:LAYER', o.h);   // ORS3.8: layer states of another program stay in the layer table's dictionary
    else { const rec = recName.get(ow); if (rec) plan.xd.set(rec[0][0] + ':' + rec[1].toUpperCase(), o.h); }
  }
  plan.keptObj = keptObj;
  plan.recName = recName; plan.rootH = rootH; plan.mlsDictH = mlsDictH; plan.layerTH = layerTH;
  // objects hanging from the plain dictionaries (not extension dictionaries): found by reachability above; apps in xdata
  const appsOf = (g) => { for (const [c, v] of g) if (c === 1001) plan.apps.add(String(v).trim().toUpperCase()); };
  const appsOfG = appsOf;

  // ---- entities, by place
  for (const e of arr(keep.ents)) {
    if (!e || typeof e.t !== 'string' || !okG(e.g) || !e.where) continue;
    if (typeMinVersion(e.t) > num) { plan.counts.newer++; continue; }
    plan.ents.push(e); mark(handleOf(e.g)); appsOf(e.g);
    for (const f of arr(e.follow)) { if (okG(f.g)) { mark(handleOf(f.g)); appsOf(f.g); } }
    plan.counts.ents++;
  }
  for (const o of plan.objs) appsOf(o.g);
  plan.counts.objs = plan.objs.length;

  // ---- classes (a class of a type newer than the version is left out), header, tables
  const seenCls = new Set();
  for (const c of arr(keep.classes)) {
    if (!okG(c)) continue;
    const nm = U(first(c, 1));
    if (!nm || seenCls.has(nm) || typeMinVersion(nm) > num) continue;
    seenCls.add(nm); plan.classes.push(c);
  }
  plan.sections = arr(keep.sections).filter((x) => x && typeof x.name === 'string' && okG(x.g));
  for (const x of plan.sections) appsOfG(x.g);
  plan.header = arr(keep.header).filter((v) => v && typeof v.n === 'string' && okG(v.g) && v.g.length && !v.g.some(([c]) => c === 5 || c === 105 || (c >= 330 && c <= 369) || c === 390));
  for (const r of arr(keep.ltypes)) if (r && okG(r.g)) { plan.ltypes.push(r); mark(handleOf(r.g)); appsOf(r.g); }
  for (const r of arr(keep.vports)) if (r && okG(r.g)) { plan.vports.push(r); mark(handleOf(r.g)); appsOf(r.g); }
  for (const [name, t] of Object.entries(keep.tables || {})) if (t && okG(t.g) && Array.isArray(t.recs)) { plan.tables.push({ name, ...t }); mark(handleOf(t.g)); for (const r of t.recs) { mark(handleOf(r.g)); appsOf(r.g); } }
  return plan;
}

/**
 * The groups of one kept record. `m(oldHex)` → the handle to write for a pointer (a kept thing: the same handle; one of the writer's:
 * its new handle), or null when it points at nothing that exists any more. o = { enc (string coder), owner, paper, layerOk, ltOk, ownerOldAs }.
 *  - own handle (5 / 105) is kept; the owner (first 330 outside 102 blocks) is replaced by o.owner when given;
 *  - a pointer that m cannot name becomes 0 (a 330 inside { ACAD_REACTORS and a dictionary entry are dropped instead).
 */
export function emitRaw(w, item, m, o = {}) {
  const enc = o.enc || ((s) => s);
  const g = item.g;
  let block = null, reactors = false, ownerDone = false, k = 0;
  const out = [];
  for (; k < g.length; k++) {
    const [c, v] = g[k];
    if (c === 102) {
      const s = String(v).trim();
      if (s.startsWith('{')) { block = s; reactors = /REACTORS/i.test(s); out.push([c, v]); } else { block = null; reactors = false; out.push([c, v]); }
      continue;
    }
    if (c === 67 && o.paper !== undefined) continue;   // the space is the writer's
    if (c === 8 && o.layerOk && !o.layerOk(String(v))) { out.push([8, '0']); continue; }
    if (c === 6 && o.ltOk && !o.ltOk(String(v))) continue;
    if (c === 330 && !block && !ownerDone && o.owner !== undefined) { ownerDone = true; out.push([330, o.owner]); continue; }
    if (c === 330 && !block) ownerDone = true;
    if (PTR(c)) {
      const hv = U(v).replace(/^0+(?=.)/, '');
      if (/^0*$/.test(hv)) { out.push([c, v]); continue; }
      const nv = m(hv);
      if (nv) out.push([c, nv]);
      else if (reactors || (item.t === 'DICTIONARY' && (c === 350 || c === 360))) { if (item.t === 'DICTIONARY' && out.length && out[out.length - 1][0] === 3) out.pop(); }
      else if (block && /XDICTIONARY/i.test(block)) { /* the dictionary is gone: the 102 block is closed empty below */ }
      else out.push([c, '0']);
      continue;
    }
    out.push([c, v]);
  }
  // an extension-dictionary block with nothing in it is not written
  const res = [];
  for (let q = 0; q < out.length; q++) {
    if (out[q][0] === 102 && String(out[q][1]).trim().startsWith('{') && out[q + 1] && out[q + 1][0] === 102 && String(out[q + 1][1]).trim() === '}') { q++; continue; }
    res.push(out[q]);
  }
  let paperDone = false;
  w(0, item.t);
  for (const [c, v] of res) {
    w(c, typeof v === 'string' ? (groupType(c) === 'str' ? enc(v) : v) : groupType(c) === 'f64' ? doubleText(v) : v);
    if (o.paper && !paperDone && c === 100 && String(v).trim() === 'AcDbEntity') { paperDone = true; w(67, 1); }
  }
}
