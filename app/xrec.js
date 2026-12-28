/* SPDX-License-Identifier: Apache-2.0 */
/**
 * xrec.js — the data records (XRECORD) another program keeps in an object's extension dictionary. CadCraft does not use
 * them; it carries them with the object, as `xrec` (not a reader's private `_` field: copies, the clipboard, WBLOCK and
 * the drawing's own history keep it). No DOM.
 *
 *   xrec = [{ name, cloning, hard, data: [[group code, value], …] }, …]
 *
 *   cleanXrec(value)            → a clean copy, or null when anything in it is not supported (also the clipboard's check)
 *   xrecFromDwg(entity, objByH) → { records: xrec | null, skipped: n }  from cc-dwg's model
 *   linkXrec(pending, objects)  → the model objects for Save: each object gets its own dictionary and records
 *
 * Supported: records named by another program or add-on that hold text, numbers, points and binary chunks. Not
 * supported: a record that refers to other objects (handles and object ids mean nothing in another file, and a copy
 * would point at the wrong object), the records AutoCAD makes for itself (names starting ACAD, ACDB, ADSK, AEC), and
 * dictionaries nested in the extension dictionary.
 */

export const XREC_LIMITS = Object.freeze({ records: 64, items: 8192, name: 255, text: 65536, chunk: 255 });

const RESERVED = /^(acad|acdb|adsk|aec_|\*)/i;
/** Group codes that hold a handle or an object id. */
const isRef = (c) => c === 5 || c === 105 || (c >= 320 && c <= 369) || (c >= 390 && c <= 399) || c === 480 || c === 481 || c === 1005;

/** The kind of value a group code holds (the ranges cc-dwg's reader and writer size them by), or null. */
function kind(c) {
  if (!Number.isInteger(c) || c < 0 || c > 1071 || isRef(c)) return null;
  if (c <= 9 || (c >= 100 && c <= 102) || (c >= 300 && c <= 309) || (c >= 410 && c <= 419) || (c >= 430 && c <= 439) || (c >= 470 && c <= 479) || c === 999 || (c >= 1000 && c <= 1009)) return 'str';
  if ((c >= 10 && c <= 39) || (c >= 110 && c <= 139) || (c >= 210 && c <= 239) || (c >= 1010 && c <= 1039)) return 'pt';
  if ((c >= 40 && c <= 59) || (c >= 140 && c <= 149) || (c >= 460 && c <= 469) || (c >= 1040 && c <= 1059)) return 'num';
  if ((c >= 60 && c <= 99) || (c >= 160 && c <= 179) || (c >= 270 && c <= 299) || (c >= 370 && c <= 389) || (c >= 400 && c <= 409) || (c >= 420 && c <= 429) || (c >= 440 && c <= 459) || (c >= 1060 && c <= 1071)) return 'int';
  if (c >= 310 && c <= 319) return 'bin';
  return null;
}

/** One value checked for its code → the clean value, or undefined. */
function cleanValue(code, v) {
  switch (kind(code)) {
    case 'str': return typeof v === 'string' && v.length <= XREC_LIMITS.text ? v : undefined;
    case 'num': return typeof v === 'number' && Number.isFinite(v) ? v : undefined;
    case 'int': {   // a 64-bit number beyond 2^53 would come back changed, so it is not supported
      const n = typeof v === 'boolean' ? Number(v) : typeof v === 'bigint' ? Number(v) : v;
      return Number.isSafeInteger(n) ? n : undefined;
    }
    case 'pt': {
      if (!v || typeof v !== 'object' || !Number.isFinite(v.x) || !Number.isFinite(v.y)) return undefined;
      if (v.z === undefined) return { x: v.x, y: v.y };
      return Number.isFinite(v.z) ? { x: v.x, y: v.y, z: v.z } : undefined;
    }
    case 'bin': return typeof v === 'string' && v.length <= XREC_LIMITS.chunk * 2 && v.length % 2 === 0 && /^[0-9a-f]*$/i.test(v) ? v : undefined;
    default: return undefined;
  }
}

function cleanRecord(r) {
  if (!r || typeof r !== 'object') return null;
  const { name, data } = r;
  if (typeof name !== 'string' || !name || name.length > XREC_LIMITS.name || /[\u0000-\u001f]/.test(name) || RESERVED.test(name) || name === '__proto__') return null;
  if (!Array.isArray(data) || data.length > XREC_LIMITS.items) return null;
  const out = [];
  for (const pair of data) {
    if (!Array.isArray(pair) || pair.length !== 2) return null;
    const v = cleanValue(pair[0], pair[1]);
    if (v === undefined) return null;
    out.push([pair[0], v]);
  }
  const cloning = Number.isInteger(r.cloning) && r.cloning >= 0 && r.cloning <= 5 ? r.cloning : 1;
  return { name, cloning, hard: r.hard !== false, data: out };
}

export function cleanXrec(value) {
  if (!Array.isArray(value) || !value.length || value.length > XREC_LIMITS.records) return null;
  const out = [], names = new Set();
  for (const r of value) {
    const c = cleanRecord(r);
    if (!c || names.has(c.name.toUpperCase())) return null;
    names.add(c.name.toUpperCase());
    out.push(c);
  }
  return out;
}

const hk = (h) => (h === undefined || h === null ? '' : String(h).toUpperCase().replace(/^0+(?=.)/, ''));

/** The records of one object of cc-dwg's model. `objByH` = its objects by handle. */
export function xrecFromDwg(e, objByH) {
  const none = { records: null, skipped: 0 };
  const dict = e?.extDict ? objByH.get(String(e.extDict)) : null;
  if (!dict || !dict.entries) return none;
  const records = [];
  let skipped = 0;
  for (const [name, h] of Object.entries(dict.entries)) {
    if (RESERVED.test(name)) continue;   // AutoCAD's own: read where CadCraft knows them (fields, clips, round-trip data)
    const o = objByH.get(String(h));
    if (!o) continue;
    const c = o.type === 'XRECORD' && !o.partial && !o.incompleteData && !o.damaged && !o.undecoded && records.length < XREC_LIMITS.records
      ? cleanRecord({ name, data: o.data || [], cloning: o.cloning, hard: !!dict.hardOwner }) : null;
    if (c) records.push(c); else skipped++;
  }
  return { records: records.length ? records : null, skipped };
}

/**
 * `pending` = [[model entity, xrec], …] of the drawing being saved, `objects` = its model objects. Each entity gets (or
 * keeps, with these added) an extension dictionary of its own that owns new XRECORD objects. Nothing given is changed
 * but the entities (their handle and extDict). → the objects to write.
 */
export function linkXrec(pending, objects = []) {
  if (!pending.length) return objects;
  const out = objects.slice();
  const at = new Map(out.map((o, i) => [hk(o?.handle), i]).filter(([k]) => k));
  let n = 0;
  const handle = () => 'CE' + (++n).toString(16).toUpperCase().padStart(6, '0');
  for (const [ent, xrec] of pending) {
    const records = cleanXrec(xrec);
    if (!records) continue;
    if (!ent.handle) ent.handle = handle();
    const old = ent.extDict ? at.get(hk(ent.extDict)) : undefined;
    let dict;
    if (old !== undefined) { dict = { ...out[old], entries: { ...out[old].entries } }; delete dict.raw; out[old] = dict; }
    else {
      ent.extDict = handle();
      dict = { handle: ent.extDict, owner: ent.handle, reactors: [ent.handle], type: 'DICTIONARY', entries: {}, hardOwner: 1, cloning: 1 };
      at.set(hk(dict.handle), out.length);
      out.push(dict);
    }
    const have = new Set(Object.keys(dict.entries).map((k) => k.toUpperCase()));
    for (const r of records) {
      if (have.has(r.name.toUpperCase())) continue;
      const h = handle();
      dict.entries[r.name] = h;
      out.push({ handle: h, owner: dict.handle, reactors: [dict.handle], type: 'XRECORD', data: r.data, cloning: r.cloning });
    }
  }
  return out;
}
