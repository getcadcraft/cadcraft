/* SPDX-License-Identifier: Apache-2.0 */
/**
 * dwg-keep.js — objects CadCraft draws as something else, kept as they came for Save (0.6.1 FIX-061-SPLINE-MLEADER).
 * No DOM; dwg-import.js and dwg-save.js use it.
 *
 * (Since 0.7 D7.10 CadCraft has real splines: a SPLINE opens as a spline; the kept raw object still makes an untouched one go
 * back exactly as it came, tolerances and all, and an edited one is written from CadCraft's own spline.) A multileader opens as CadCraft's own simple
 * multileader (one leader line + text) or, when it has block content / several leaders, as an unnamed block of what it
 * draws. Before 0.6.1 Save wrote those polylines and blocks, so the file lost its SPLINEs and some MULTILEADERs and changed
 * the rest. Now the reader's own object rides along on the CadCraft object as `_dwg` (a reader's private field: copies,
 * the clipboard and pastes drop it, as they drop `_attribs`), with a fingerprint of the CadCraft object as it was opened.
 * Save (DWG, any version) writes the kept object when the fingerprint still matches — the object was not edited apart from
 * its layer, colour, linetype, lineweight and transparency, which are taken from the CadCraft object — else what CadCraft
 * draws now (an edited spline is saved as a polyline, an edited multileader as CadCraft's multileader, as before).
 *
 *   keepFrom(e, db, one)        → the `_dwg` value for CadCraft object `one` made from model entity `e` of model `db`, or null
 *   keptEntity(one, base)       → the model entity to write for `one` (layer etc. from `base`), or null (edited / nothing kept)
 *   keepFingerprint(one)        → string
 *   linkMleaderLabels(model)    → after the model is built: block attribute labels of kept multileaders → the ATTDEFs written
 *
 * Dimensions and leaders (#94) keep only the fields of the file's object that CadCraft's own has no place for:
 *   keptDimension(one)          → { type, dimType, fields, acad, cc, dx, dy } while the dimension is as it was opened, or null. One that opens as a
 *                                 block of its picture (two-line angular, a stored measurement that does not fit its points) may have been moved, by dx, dy
 *   keptLeader(one)             → { fields, acad } or null; the link to its note is dwg-assoc.js's
 *
 * A kept multileader also carries its style (the MLEADERSTYLE object and its name), so the saved file has that style
 * rather than a fresh Standard one (cc-dwg mleader-write.js `ensureMleaderStyle`), and each block attribute label carries
 * its attribute's tag: the handles of the file it came from mean nothing in the saved one.
 */

const KEEP_TYPES = new Set(['SPLINE', 'MULTILEADER', 'MLEADER']);
const DIMENSION = /^DIMENSION|_DIMENSION$/;
const DIM_FIELDS = ['text', 'flags', 'measurement', 'attach', 'lineSpacing', 'lineSpacingStyle', 'textRotation', 'horizDir', 'flipArrow1', 'flipArrow2', 'insert', 'insScale', 'insRotation', 'extrusion',
  'angle', 'obliqueAngle', 'leaderLen', 'isPartial', 'arcStart', 'arcEnd', 'hasLeader'];
const DIM_POINTS = ['textMid', 'defPoint', 'xline1', 'xline2', 'center', 'arcPoint', 'chordPoint', 'leader1', 'leader2', 'overrideCenter', 'jogPoint'];
const DIM_ALL = [...DIM_FIELDS, ...DIM_POINTS];
const USUAL = { attach: 5, lineSpacing: 1, lineSpacingStyle: 1 };
const LEADER_FIELDS = ['vertices', 'origin', 'extrusion', 'xDirection', 'blockOffset', 'endPointProj', 'boxHeight', 'boxWidth', 'hookLineOnX'];
/** Fields of a reader's entity that point into the file it came from (or that the writer sets itself). */
const DROP = ['handle', 'owner', 'reactors', 'extDict', 'space', 'raw', 'layer', 'color', 'linetype', 'lineweight', 'ltscale', 'transparency', 'invisible', 'material', 'plotStyle', 'colorBook'];

/** What Save takes from CadCraft's dimension also when the rest goes back as it came: its settings are written as differences from its style. */
const DIM_OWN = new Set(['id', 'key', 'handle', 'layer', 'color', 'bookColor', 'lt', 'lw', 'lts', 'tr', 'xrec', 'xd', 'url', 'mat', 'group', 'dimstyle', 'st']);
const round = (v) => (typeof v === 'number' && Number.isFinite(v) ? +v.toPrecision(11) : v);
/** The CadCraft object's own geometry and content, as a stable string (layer, colour, linetype … left out). */
export function keepFingerprint(one) {
  if (!one || typeof one !== 'object') return '';
  const pick = (o, keys) => keys.map((k) => [k, o[k]]);
  let parts;
  switch (one.type) {
    case 'poly': parts = [one.closed ? 1 : 0, one.w ?? 0, one.z ?? 0, ...(one.pts || []).map((p) => [p.x, p.y, p.b || 0, p.sw ?? '', p.ew ?? ''])]; break;
    case 'insert': parts = pick(one, ['block', 'x', 'y', 'z', 'sx', 'sy', 'sz', 'rot', 'attrs']); break;
    case 'mleader': parts = pick(one, ['pts', 's', 'h', 'dir', 'ww', 'ls', 'st', 'z', 'more', 'blk']); break;   // ORS.15: + its other leader lines and block content
    case 'dim': return JSON.stringify(pick(one, Object.keys(one).filter((k) => k[0] !== '_' && (!DIM_OWN.has(k) || (k === 'st' && !one.block))).sort()));   // no rounding: a drawing can hold 100,000 of them; without a picture the settings place its words
    default: parts = pick(one, Object.keys(one).filter((k) => !['id', 'layer', 'color', 'bookColor', 'lt', 'lw', 'lts', 'tr', '_dwg', 'xrec'].includes(k)).sort());
  }
  return JSON.stringify(parts, (k, v) => round(v));
}

/** Handle (hex, no leading zeros, upper case) → comparable key. */
const hk = (h) => (h === undefined || h === null ? '' : String(h).toUpperCase().replace(/^0+(?=.)/, ''));

/** An application's extended data without its references to other objects: those handles are the old file's. */
function withoutHandles(list) {
  const out = [];
  for (let i = 0; i < (list || []).length; i++) { if (list[i][0] === 1070 && list[i + 1]?.[0] === 1005) i++; else out.push(list[i]); }   // an override and its value
  return out.length && !out.some(([c]) => c === 1005 || c === 1003) ? out : null;
}
const xdataOf = (e, app) => { const k = Object.keys(e.xdata || {}).find((n) => n.toUpperCase() === app); return (k && e.xdata[k]) || []; };
/** The fields that say something: what the writer puts there by itself is left out (a big drawing has a great many dimensions), and what is no number. */
const usual = (k, v) => v === undefined || v === null || v === false || v === '' || (typeof v === 'number' ? !Number.isFinite(v) || v === (USUAL[k] ?? 0)
  : typeof v === 'object' && !Array.isArray(v) && (!Number.isFinite(v.x + v.y + (v.z || 0)) || (k === 'insScale' ? v.x === 1 && v.y === 1 && v.z === 1 : !v.x && !v.y && (k === 'extrusion' ? v.z === 1 : !v.z))));
const fieldsOf = (e, names) => { const o = {}; for (const k of names) if (!usual(k, e[k])) o[k] = e[k]; return o; };

function keepDimension(e, one) {
  if (one.type !== 'dim' && !one.dim) return null;
  const fields = fieldsOf(e, DIM_ALL), k = { type: 'DIMENSION', dimType: e.dimType | 0, fields, fp: keepFingerprint(one) };
  if (one.type === 'dim') { if (!(fields.measurement > 0)) delete fields.measurement; return k; }   // a program that did not work it out: CadCraft's
  for (const p of DIM_POINTS) if (e[p]) fields[p] = e[p];   // a point at 0, 0 too: it moves with the rest
  // drawn from its block: CadCraft has nothing else of it
  const acad = withoutHandles(xdataOf(e, 'ACAD')), cc = xdataOf(e, 'CADCRAFT').filter(([c, v]) => c === 1000 && /^CCDIM/.test(v));
  return { ...k, as: /^DIMENSION/.test(e.type) ? 'DIMENSION' : e.type, ...(acad ? { acad } : {}), ...(cc.length ? { cc } : {}) };
}
function keepLeader(e, one) {
  if (one.type !== 'mleader' || !one.legacy) return null;
  const acad = withoutHandles(xdataOf(e, 'ACAD'));
  return { type: 'LEADER', fields: fieldsOf(e, LEADER_FIELDS), annotType: e.annotType, note: e.annotation || null, ...(acad ? { acad } : {}), fp: keepFingerprint(one) };
}

export function keptDimension(one) {
  const k = one && one._dwg;
  if (!k || k.type !== 'DIMENSION') return null;
  if (one.type === 'dim') return k.fp === keepFingerprint(one) ? { ...k, dx: 0, dy: 0 } : null;
  if (one.type !== 'insert' || !one.dim || one.clip || k.fp !== keepFingerprint({ ...one, x: 0, y: 0 })) return null;
  const { x: dx, y: dy } = one;
  if (!dx && !dy) return { ...k, dx, dy };
  const n = k.fields.extrusion;   // some of its points are in its own plane
  if (n && (n.x || n.y || !(n.z > 0))) return null;
  const fields = { ...k.fields };
  for (const p of DIM_POINTS) if (fields[p]) fields[p] = { ...fields[p], x: fields[p].x + dx, y: fields[p].y + dy };
  return { ...k, fields, dx, dy };
}

export function keptLeader(one) {
  const k = one && one._dwg;
  return k && k.type === 'LEADER' && k.fp === keepFingerprint(one) ? k : null;
}

export function keepFrom(e, db, one) {
  if (e && one && DIMENSION.test(e.type)) return keepDimension(e, one);
  if (e && one && e.type === 'LEADER') return keepLeader(e, one);
  if (!e || !KEEP_TYPES.has(e.type) || !one) return null;
  let src;
  try { src = JSON.parse(JSON.stringify(e)); } catch { return null; }
  for (const k of DROP) delete src[k];
  if (e.type !== 'SPLINE') {
    // the style: its object, under the name the named-object dictionary gives it
    const objs = db?.objects || [];
    const sh = hk(e.styleHandle);
    const style = sh ? objs.find((o) => o.type === 'MLEADERSTYLE' && hk(o.handle) === sh) : null;
    const recs = db?.tables?.blockRecords || [];
    const recName = (h) => { const k = hk(h); return k ? recs.find((r) => hk(r.handle) === k)?.name : undefined; };
    if (style) {
      let name = '';
      for (const o of objs) {
        if (!/DICTIONARY/.test(o.type) || !o.entries) continue;
        for (const [n, h] of Object.entries(o.entries)) if (hk(h) === sh) { name = n; break; }
        if (name) break;
      }
      const so = JSON.parse(JSON.stringify(style));
      for (const k of ['handle', 'owner', 'reactors', 'extDict', 'raw']) delete so[k];
      // its references by name (mleader-write.js ensureMleaderStyle finds them in the saved file)
      const ts = hk(style.textStyle) && (db?.tables?.styles || []).find((s) => hk(s.handle) === hk(style.textStyle));
      if (ts) so.textStyleName = ts.name;
      const ah = recName(style.arrowhead); if (ah) so.arrowheadName = ah;
      const bl = recName(style.block); if (bl) so.blockName = bl;
      for (const k of ['textStyle', 'leaderLinetype', 'arrowhead', 'block']) delete so[k];
      src.styleObject = so;
      if (name) src.styleName = name;
    }
    // block references by name (the handles are this file's): arrowhead, content block, the attribute labels' tags
    if (e.arrowheadHandle && !src.arrowheadName) { const n = recName(e.arrowheadHandle); if (n) src.arrowheadName = n; }
    const bh = src.context?.block?.blockHandle;
    if (src.context?.block && !src.context.block.name) { const n = recName(bh); if (n) src.context.block.name = n; }
    if (Array.isArray(src.blockLabels) && src.blockLabels.length) {
      const blk = (db?.blocks || []).find((b) => hk(b.record) === hk(bh)) || (db?.blocks || []).find((b) => b.name === src.context?.block?.name);
      const tags = new Map((blk?.entities || []).filter((x) => x.type === 'ATTDEF').map((x) => [hk(x.handle), x.tag]));
      src.blockLabels = src.blockLabels.map((l) => ({ ...l, attdefTag: tags.get(hk(l.attdefHandle)) })).filter((l) => l.attdefTag);
    }
    // handles the saved file cannot have: the writer falls back by name or to its defaults
    for (const k of ['styleHandle', 'arrowheadHandle', 'styleBlockHandle', 'leaderLinetypeHandle', 'styleTextStyleHandle']) delete src[k];
    if (src.context?.block) delete src.context.block.blockHandle;
    if (src.context?.text) delete src.context.text.styleHandle;
    for (const r of src.context?.roots || []) for (const l of r.lines || []) { delete l.linetypeHandle; delete l.arrowheadHandle; }
    if (Array.isArray(src.arrowheads)) src.arrowheads = [];
  }
  return { type: e.type, src, fp: keepFingerprint(one) };
}

export function keptEntity(one, base) {
  const k = one && one._dwg;
  if (!k || !k.src || typeof k.src !== 'object' || !KEEP_TYPES.has(k.type)) return null;
  if (k.fp !== keepFingerprint(one)) return null;
  const out = JSON.parse(JSON.stringify(k.src));
  out.type = k.type === 'MLEADER' ? 'MULTILEADER' : k.type;
  if (out.type === 'MULTILEADER' && out.styleName) out.style = out.styleName;
  else if (out.type === 'MULTILEADER') delete out.style;   // a handle of the old file
  return { ...out, ...base, type: out.type };
}

/** Kept multileaders' block attribute labels → handles of the ATTDEFs this model writes (given here when they have none). */
export function linkMleaderLabels(model) {
  const blocks = new Map((model.blocks || []).map((b) => [String(b.name).toUpperCase(), b]));
  let n = 0;
  const all = (model.blocks || []).flatMap((b) => b.entities || []);
  for (const e of all) {
    if (e.type !== 'MULTILEADER' || !Array.isArray(e.blockLabels) || !e.blockLabels.length) continue;
    const b = blocks.get(String(e.context?.block?.name ?? e.contentBlock ?? '').toUpperCase());
    const defs = new Map();
    for (const x of b?.entities || []) if (x.type === 'ATTDEF' && x.tag) {
      if (!x.handle) x.handle = 'CC' + (0x7B000000 + n++).toString(16).toUpperCase() + 'A';
      defs.set(String(x.tag).toUpperCase(), x.handle);
    }
    e.blockLabels = e.blockLabels.map((l) => ({ ...l, attdefHandle: defs.get(String(l.attdefTag || '').toUpperCase()) })).filter((l) => l.attdefHandle);
  }
}

// Keep self-contained records on simple geometry. Source handles belong to the
// input database, so neither references nor opaque object bytes may be reused.
const RECORD_TYPES = new Set(['POINT', 'LINE', 'ARC', 'CIRCLE', 'ELLIPSE', 'LWPOLYLINE']);
function standaloneRecord(record) {
  if (!record || typeof record.name !== 'string' || !record.name || /^ACAD_/i.test(record.name)) return false;
  return Array.isArray(record.data) && record.data.every(pair => {
    if (!Array.isArray(pair) || pair.length !== 2 || pair[1] == null) return false;
    const c = pair[0];
    return Number.isInteger(c) && c !== 105 && !(c >= 320 && c <= 369) &&
      !(c >= 390 && c <= 399) && c !== 480 && c !== 481 && c !== 1005;
  });
}

export function keepXrecords(entity, byHandle) {
  if (!RECORD_TYPES.has(entity.type)) return null;
  const dict = byHandle.get(String(entity.extDict));
  if (dict?.type !== 'DICTIONARY' || dict.owner !== entity.handle || dict.damaged || dict.undecoded) return null;
  if (dict.extDict || dict.reactors?.some(h => h !== dict.owner)) return null;
  const records = [];
  for (const [name, handle] of Object.entries(dict.entries || {})) {
    const x = byHandle.get(String(handle));
    if (x?.type !== 'XRECORD' || x.owner !== dict.handle) continue;
    if (x.damaged || x.undecoded || x.extDict || x.objids?.length || x.incompleteData) continue;
    if (x.reactors?.some(h => h !== x.owner)) continue;
    if (!standaloneRecord({ name, data: x.data })) continue;
    records.push({ name, data: structuredClone(x.data), cloning: x.cloning, ownerReactor: !!x.reactors?.length });
  }
  return records.length ? { records, hardOwner: dict.hardOwner, cloning: dict.cloning, ownerReactor: !!dict.reactors?.includes(dict.owner) } : null;
}

// Give each saved copy its own owner chain. The DWG writer remaps these
// temporary model handles to the destination file's handles.
export function restoreXrecords(entity, kept, objects, next) {
  if (!RECORD_TYPES.has(entity.type) || entity.extDict || !Array.isArray(kept?.records)) return;
  const records = kept.records.filter(standaloneRecord);
  if (!records.length) return;
  if (!entity.handle) entity.handle = next();
  const entries = Object.create(null);
  entity.extDict = next();
  objects.push({ type: 'DICTIONARY', handle: entity.extDict, owner: entity.handle,
    reactors: kept.ownerReactor ? [entity.handle] : undefined, hardOwner: kept.hardOwner, cloning: kept.cloning, entries });
  for (const { name, data, cloning, ownerReactor } of records) {
    const handle = next();
    entries[name] = handle;
    objects.push({ type: 'XRECORD', handle, owner: entity.extDict, reactors: ownerReactor ? [entity.extDict] : undefined, data, cloning });
  }
}
