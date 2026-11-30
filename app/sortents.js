/* SPDX-License-Identifier: Apache-2.0 */
/**
 * sortents.js — ORS.4: another program's saved draw order. A DWG or DXF may hold a SORTENTSTABLE for a block (model space, a sheet or a
 * block definition): pairs of an object's handle and a "sort handle"; objects are drawn in ascending sort handle, an object not in the
 * table counts as its own handle. CadCraft draws in the order objects are kept, so on opening the objects are put in that order.
 * DOM-free; dwg-import.js applies it to the objects of each block before they are converted. (CadCraft's own files carry their order
 * as the order of the objects, so they have no table and open unchanged.)
 *
 *   sortOrderOf(objects) → (recordHandle, list) → list in draw order (the same array when the block has no table or nothing moves)
 *   handleKey(h) → BigInt | null                 a handle string as a number (hex)
 */

const norm = (v) => String(v ?? '').trim().toUpperCase().replace(/^0+/, '');
export function handleKey(h) {
  const s = norm(h);
  if (!s || !/^[0-9A-F]+$/.test(s)) return null;
  try { return BigInt('0x' + s); } catch { return null; }
}

/** A SORTENTSTABLE read from DXF groups [[code, value], …]: after the AcDbSortentsTable marker, 330 = the block record, then 331 (an object) and 5 (its sort handle) in pairs. */
export function sortTableFromDxf(g) {
  let sub = '', ownerBlock = '';
  const entities = [], sortHandles = [];
  for (const [c, v] of g) {
    if (c === 100) sub = String(v).trim();
    else if (sub === 'AcDbSortentsTable') { if (c === 330) ownerBlock = norm(v); else if (c === 331) entities.push(norm(v)); else if (c === 5) sortHandles.push(norm(v)); }
  }
  return { type: 'SORTENTSTABLE', ownerBlock, entities, sortHandles };
}

export function sortOrderOf(objects) {
  const tables = new Map();   // block record handle → Map(entity handle → sort key)
  for (const o of objects || []) {
    if (o?.type !== 'SORTENTSTABLE' || o.undecoded || o.damaged) continue;
    const owner = norm(o.ownerBlock);
    if (!owner) continue;
    const m = tables.get(owner) || new Map();
    (o.entities || []).forEach((e, i) => { const k = handleKey(o.sortHandles?.[i] ?? e); if (k !== null) m.set(norm(e), k); });
    tables.set(owner, m);
  }
  const fn = (recordHandle, list) => {
    const m = tables.get(norm(recordHandle));
    if (!m || !m.size || !Array.isArray(list) || list.length < 2) return list;
    const keyed = list.map((e, i) => ({ e, i, k: m.get(norm(e.handle)) ?? handleKey(e.handle) }));
    if (keyed.some((x) => x.k === null)) return list;   // an object with no usable handle: the file's own order stands
    keyed.sort((a, b) => (a.k < b.k ? -1 : a.k > b.k ? 1 : a.i - b.i));
    if (keyed.every((x, i) => x.i === i)) return list;
    fn.moved = (fn.moved || 0) + 1;
    return keyed.map((x) => x.e);
  };
  fn.moved = 0;
  fn.has = (recordHandle) => tables.has(norm(recordHandle));
  return fn;
}
