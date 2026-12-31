/* SPDX-License-Identifier: Apache-2.0 */
/**
 * service-symbols.js — a person's own blocks as building-services equipment (FX.1410, first step). DOM-free, no UI.
 *
 * Say once what a block is (kind of equipment, size, system, mounting height, product reference) and every insert of it in the
 * model counts as that equipment for BimCraft's "Build 3D from a CadCraft MEP drawing". Nothing new for BimCraft to read: each
 * insert carries the record the MEP drafting add-on writes on its own equipment — xdata under CC_MEPDRAFT ("CCDATA", then the
 * JSON as 1000 strings; addons/objects.js) — with { role: 'equip', eq, p: { a, b }, svc, size, z } in millimeters, plus
 * `by: 'block'` (ours: the add-on's own records are never touched), `own: true` when this insert has its own height z, and
 * `ref`. The format BimCraft reads is described at the top of its mep/from2d.js; the base point of the block is where the
 * equipment stands (the middle; a radiator: the middle of its wall side, the radiator toward +Y).
 *
 * `tag` belongs to the insert, as its own height does: BimCraft gives the equipment it builds that tag. It is typed for one
 * insert, or, when the block's definition names an attribute (`tagFrom`, also written in the record so that a paste into another
 * drawing brings it), it is that attribute's value on each insert that carries the attribute, and follows it. An insert that does
 * not (an older one, or the attribute was renamed or removed) keeps the tag it has, and it is typed there. What another tool adds
 * to a record of ours stays when the record is made again.
 *
 * The one definition per block is kept in the drawing (doc.meta.addonData, saved in DWG and DXF), so it applies to inserts
 * placed later too: a change hook (Doc.editHooks) writes the record in the same undo step.
 *
 *   afterChange(doc, ops) · catchUp(doc)  the hook, and the catch-up when a drawing opens (service-symbols-cmd.js installs both)
 *   definitionOf(doc, insert)             → { eq, a, b, svc, z, ref?, tagFrom? } | null
 *   setBlockEquipment(doc, name, patch)   patch null = not equipment any more. One undo step (or part of the one you are in)
 *   setInsertHeight(doc, insert, mm)      → the insert with its own height (the block's height: follows the block again)
 *   setInsertTag(doc, insert, text)       → the insert with this tag ('' = none); unchanged when its tag comes from an attribute
 *   tagAttributes(doc, insert)            → the attributes its tag can come from
 *   tagSource(insert, def)                → the attribute its tag does come from, or null (typed)
 *   renameServiceBlock(doc, from, to)     inside the change that renames a block
 */
import { blockExtents, normTag } from './geom.js';
import { mmPerDrawingUnit } from './units.js';
import { appIdFor, encodeItems, decodeItems, DATA } from './addons/objects.js';

export const RECORD_APP = appIdFor('mepdraft');
export const DATA_ID = 'cadcraft.services';   // doc.meta.addonData[DATA_ID].blocks = { block name: definition }

/** The kinds BimCraft builds, with the usual height of the underside (mm) and how the size is given: width and depth, one width, a diameter, or a number of outlets. */
export const KINDS = {
  radiator: { z: 150, size: 'wd' }, boiler: { z: 0, size: 'wd' }, boiler_wall: { z: 1200, size: 'wd' }, manifold: { z: 1200, size: 'n' },
  fancoil: { z: 2400, size: 'wd' }, ahu: { z: 0, size: 'wd' }, chiller: { z: 0, size: 'wd' }, tank: { z: 0, size: 'd' },
  diffuser: { z: 2700, size: 'w' }, diffuser_round: { z: 2700, size: 'd' }, grille: { z: 2100, size: 'wd' }, register: { z: 2100, size: 'wd' },
};
/** The service tags BimCraft knows (the MEP drafting add-on's). */
export const SERVICES = ['HF', 'HR', 'CHF', 'CHR', 'DCW', 'DHW', 'DHC', 'W', 'S', 'G', 'F', 'CD', 'SA', 'RA', 'EA'];

const num = (v, lo, hi, d) => (v !== null && v !== '' && Number.isFinite(Number(v)) ? Math.round(Math.min(hi, Math.max(lo, Number(v))) * 1000) / 1000 : d);
export const perUnit = (doc) => mmPerDrawingUnit(doc.meta?.lunits ?? 2, doc.meta?.units ?? '') || 1;   // millimeters in one drawing unit

// ---- the record on an insert ----
const appKeys = (e) => Object.keys(e.xd || {}).filter((k) => k.toUpperCase() === RECORD_APP);
/** The record an insert carries → the object, null (none), or false (something under the name that is not a record of this kind). */
export function recordOf(e) {
  const key = appKeys(e)[0];
  if (!key) return null;
  const d = decodeItems(e.xd[key]);
  return d && d.marker === DATA && d.data && typeof d.data === 'object' ? d.data : false;
}
/** Ours to write: no record, or one made from a block definition (never the add-on's own equipment, symbols or runs). */
export const ours = (rec) => rec === null || (!!rec && rec.by === 'block');

function withRecord(e, rec) {
  const xd = { ...(e.xd || {}) };
  for (const k of appKeys(e)) delete xd[k];
  if (rec) { try { xd[RECORD_APP] = encodeItems(DATA, null, 1, rec); } catch { return e; } }   // no room left beside what another tool put in it: the record stays as it is
  const out = { ...e, xd };
  if (!Object.keys(xd).length) delete out.xd;
  return out;
}

function recordFor(def, own) {
  const two = KINDS[def.eq].size === 'wd';
  return { role: 'equip', eq: def.eq, p: { a: def.a, b: def.b }, svc: def.svc, size: two ? def.a + 'x' + def.b : String(def.a), z: own ?? def.z, ...(def.ref ? { ref: def.ref } : {}), by: 'block', ...(own !== undefined ? { own: true, bz: def.z } : {}) };   // bz: the block's height, for a paste into another drawing
}

/** A tag as BimCraft takes it: one line, 40 characters (the cut never leaves half of a character pair). */
const tagText = (v) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, 40).replace(/[\ud800-\udbff]$/, '').trim();
/** The attribute this insert's tag comes from: the one the definition names, when the insert carries it (empty: no tag). Null: the tag is typed. */
export const tagSource = (e, def) => (def?.tagFrom && Object.hasOwn(e.attrs || {}, def.tagFrom) ? def.tagFrom : null);
/** What recordFor and recordOn write. Any other field of a record was put there by another tool and stays as it is. */
const MADE = new Set(['role', 'eq', 'p', 'svc', 'size', 'z', 'ref', 'by', 'own', 'bz', 'tag', 'tagFrom']);
const ownHeight = (rec) => (rec?.own ? num(rec.z, -100000, 100000, undefined) : undefined);

/** The record of one insert: what `def` says, its own height `own` (undefined: the block's), and its tag: the value of the attribute it comes from, else the tag in `rec`. */
function recordOn(e, def, rec, own) {
  const from = tagSource(e, def), tag = tagText(from ? e.attrs[from] : rec?.tag);
  const added = Object.fromEntries(Object.entries(rec || {}).filter(([k]) => !MADE.has(k)));
  return { ...recordFor(def, own), ...(tag ? { tag } : {}), ...(def.tagFrom ? { tagFrom: def.tagFrom } : {}), ...added };
}

/** The insert carrying what `def` says (null: carrying nothing of ours). The same object when nothing changes. */
function stamped(e, def) {
  const rec = recordOf(e);
  if (!ours(rec)) return e;
  if (!def) return rec ? withRecord(e, null) : e;
  const next = recordOn(e, def, rec, ownHeight(rec));
  return rec && JSON.stringify(rec) === JSON.stringify(next) ? e : withRecord(e, next);
}

// ---- the definitions kept in the drawing ----
/** The name a definition is kept under for this object, or null when it cannot be equipment (not a block, a linked drawing, unnamed). */
export function blockNameOf(doc, e) {
  if (!e || e.type !== 'insert' || e.proxy) return null;
  const blk = doc.blocks.get(e.block);
  if (!blk || blk.xref) return null;
  const name = blk.dyn?.of || e.block;   // a dynamic block's variant counts as its block
  return name.startsWith('*') ? null : name;
}

const table = (doc) => doc.meta.addonData?.[DATA_ID]?.blocks || {};
/** A definition as it may come from a file → a clean one, or null. */
function clean(d) {
  if (!d || !Object.hasOwn(KINDS, d.eq)) return null;
  const size = KINDS[d.eq].size;
  return {
    eq: d.eq,
    a: size === 'n' ? Math.round(num(d.a, 2, 12, 4)) : num(d.a, 1, 100000, 500),
    b: size === 'wd' ? num(d.b, 1, 100000, 500) : 0,
    svc: SERVICES.includes(d.svc) ? d.svc : '',
    z: num(d.z, -100000, 100000, KINDS[d.eq].z),
    ...(d.ref ? { ref: String(d.ref).trim().slice(0, 120) } : {}),
    ...(d.tagFrom && normTag(d.tagFrom) ? { tagFrom: normTag(d.tagFrom) } : {}),   // the attribute that holds each insert's tag
  };
}
/** DXF R12 writes block names in capitals with "_" for other characters: after reopening, the definition is under the old spelling. */
const r12 = (n) => n.toUpperCase().replace(/\|/g, '$0$').replace(/[^A-Z0-9$_-]/g, '_').slice(0, 31);
function keyOf(doc, name) {
  if (name === null) return null;
  if (Object.hasOwn(table(doc), name)) return name;
  return Object.keys(table(doc)).find((k) => !doc.blocks.has(k) && r12(k) === name) ?? null;
}
const kept = (doc, name) => { const k = keyOf(doc, name); return k === null ? null : clean(table(doc)[k]); };

/** What an insert counts as: its block's definition, else (pasted from another drawing) what its record says. */
export function definitionOf(doc, e) {
  const def = kept(doc, blockNameOf(doc, e));
  if (def) return def;
  const rec = e?.type === 'insert' ? recordOf(e) : null;
  return rec && rec.by === 'block' ? clean({ ...rec, a: rec.p?.a, b: rec.p?.b, z: rec.own ? rec.bz : rec.z }) : null;
}

function keep(doc, name, def) {
  const blocks = Object.fromEntries(Object.entries(table(doc)).filter(([n]) => n !== name && n !== keyOf(doc, name)));
  if (def) Object.defineProperty(blocks, name, { value: def, enumerable: true, writable: true, configurable: true });
  const all = { ...(doc.meta.addonData || {}) };
  if (Object.keys(blocks).length) all[DATA_ID] = { blocks }; else delete all[DATA_ID];
  doc.setMeta({ addonData: Object.keys(all).length ? all : undefined });
}

/** Width and depth of the block as drawn (mm) and how far its base point is from where the equipment should stand. */
export function blockShape(doc, name, eq) {
  const blk = doc.blocks.get(name), box = blk && blockExtents(blk, doc.blocks);
  if (!box || !(box.maxX >= box.minX) || !(box.maxY >= box.minY)) return null;
  const k = perUnit(doc), w = box.maxX - box.minX, h = box.maxY - box.minY;
  const at = { x: (box.minX + box.maxX) / 2, y: eq === 'radiator' ? box.minY : (box.minY + box.maxY) / 2 };
  const off = Math.hypot((blk.base?.x || 0) - at.x, (blk.base?.y || 0) - at.y);
  return { w: Math.round(w * k * 10) / 10, h: Math.round(h * k * 10) / 10, off: off > 0.1 * Math.max(w, h) ? off : 0 };
}

/** Sizes to start from when a block is first given a kind: as drawn. */
function startSize(doc, name, eq) {
  const size = KINDS[eq].size, s = blockShape(doc, name, eq);
  if (size === 'n') return { a: 4, b: 0 };
  const w = s?.w || 500, h = s?.h || 500;
  return size === 'wd' ? { a: w, b: h } : { a: Math.max(w, h), b: 0 };
}

export function setBlockEquipment(doc, name, patch, from = null) {
  const have = kept(doc, name), cur = have || from;
  let def = null;
  if (patch) {
    const eq = patch.eq ?? cur?.eq;
    if (!Object.hasOwn(KINDS, eq)) return false;
    const sameShape = cur && KINDS[cur.eq].size === KINDS[eq].size;
    const z = cur && cur.z !== KINDS[cur.eq].z ? cur.z : KINDS[eq].z;   // a height the person typed stays; a usual one follows the kind
    def = clean({ ...cur, ...(sameShape ? {} : startSize(doc, name, eq)), z, ...patch, eq });
    if (have && JSON.stringify(def) === JSON.stringify(have)) return true;   // already so: Properties asks once for every selected insert of the block
  }
  doc.change('PROPERTIES', () => {
    keep(doc, name, def);
    for (const e of [...doc.model.values()]) {
      if (blockNameOf(doc, e) !== name) continue;
      const next = stamped(e, def);
      if (next !== e) doc.update(e.id, next, doc.model);
    }
  });
  return true;
}

export function setInsertHeight(doc, e, mm) {
  const def = definitionOf(doc, e), rec = recordOf(e);
  if (!def || !ours(rec)) return e;
  const z = num(mm, -100000, 100000, def.z);
  return withRecord(e, recordOn(e, def, rec, Math.abs(z - def.z) < 0.0005 ? undefined : z));
}

export function setInsertTag(doc, e, text) {
  const def = definitionOf(doc, e), rec = recordOf(e);
  if (!def || !ours(rec) || tagSource(e, def)) return e;
  const next = recordOn(e, def, { ...rec, tag: text }, ownHeight(rec));
  return rec && JSON.stringify(rec) === JSON.stringify(next) ? e : withRecord(e, next);
}

/** The attributes an insert's tag can come from: the ones its block asks a one-line value for, and any other value it carries. */
export function tagAttributes(doc, e) {
  const defs = doc.blocks.get(e?.block)?.attdefs || [];
  const not = new Set(defs.filter((d) => d.constant || d.ml).map((d) => d.tag));
  return [...new Set([...defs.map((d) => d.tag), ...Object.keys(e?.attrs || {})])].filter((n) => !not.has(n));
}

export function renameServiceBlock(doc, from, to) {
  const def = kept(doc, from);
  if (!def) return;
  keep(doc, from, null);
  keep(doc, to, def);
}

// ---- inserts that come later ----
export function afterChange(doc, ops) {
  for (const op of ops) {
    if (op.block && !op.after && !doc.blocks.has(op.block) && Object.hasOwn(table(doc), op.block)) keep(doc, op.block, null);   // the block is gone (PURGE)
    if (op.map !== doc.model || op.after?.type !== 'insert') continue;
    const cur = doc.model.get(op.id), name = blockNameOf(doc, cur);
    if (!cur) continue;
    let def = kept(doc, name);
    // pasted with its block, which this drawing did not have: the definition comes with it
    if (!def && !op.before && name && recordOf(cur)?.by === 'block' && ops.some((o) => o.block === name && !o.before && o.after)) { def = definitionOf(doc, cur); if (def) keep(doc, name, def); }
    const changedBlock = op.before && blockNameOf(doc, op.before) !== name;   // a dynamic block's other variant is the same block
    if (!def && !changedBlock && name && recordOf(cur)?.tagFrom) def = definitionOf(doc, cur);   // pasted where its block is not declared: its tag follows the attribute too
    if (!def && !changedBlock) continue;
    const next = stamped(cur, def);
    if (next !== cur) doc.update(cur.id, next, doc.model);
  }
}

/** A drawing opened: inserts of a defined block that another program added get the record. Not an undo step. */
export function catchUp(doc) {
  if (!doc.meta.addonData?.[DATA_ID]) return;
  for (const [id, e] of doc.model) {
    const def = kept(doc, blockNameOf(doc, e));
    if (!def) continue;
    const rec = recordOf(e), from = tagSource(e, def);
    if (rec !== null && !(from && ours(rec) && tagText(e.attrs[from]) !== (rec.tag ?? ''))) continue;   // it has its record, and the attribute was not changed in another program
    const next = stamped(e, def);
    if (next !== e) doc.model.set(id, next);
  }
}
