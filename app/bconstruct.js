/* SPDX-License-Identifier: Apache-2.0 */
/**
 * bconstruct.js — construction geometry inside the block editor (0.12 ORS2.9, BCONSTRUCTION). DOM-free.
 *
 * An object marked `constr: true` in the block editor is an aid for drawing the block: the editor shows it grey and dashed, and the placed
 * block does not have it. Saving the block (BCLOSE) keeps those objects apart in `block.constr` (the list the editor gives back when the block
 * is opened again), so nothing that reads `block.entities` (drawing, picking, plotting, snapping, bounds, EXPLODE, counts) ever sees them.
 *
 * In a file: the objects are written inside the block flagged hidden (DWG: the object's own hidden bit) with CadCraft's own extended data
 * (application CADCRAFT, "CCCONSTR": dwg-props.js). No other program's record for this is known (none was found in the files we can read), so
 * other programs show the objects as hidden in a DWG and as ordinary objects in a DXF, which has no hidden flag in CadCraft's writer.
 */

/** The look of a construction object in the editor: grey and dashed (the object itself is not changed). */
export const CONSTR_COLOR = 8, CONSTR_LT = 'DASHED', CONSTR_LTS = 0.25;
export const constructionLook = (e) => (e && e.constr ? { ...e, color: CONSTR_COLOR, lt: CONSTR_LT, lts: (e.lts > 0 ? e.lts : 1) * CONSTR_LTS } : e);

/** [entities] → { entities: the ordinary ones, constr: the construction ones (each flagged, without ids) }. */
export function splitConstruction(list) {
  const entities = [], constr = [];
  for (const e of list || []) {
    if (e && e.constr) { const c = { ...e, constr: true }; delete c.id; constr.push(c); } else entities.push(e);
  }
  return { entities, constr };
}

/** The updates that make the objects `ids` of `map` construction geometry (on) or ordinary again: [{ id, entity }] (objects already so are left out). */
export function planConstruction(map, ids, on = true) {
  const out = [];
  for (const id of ids || []) {
    const e = map.get(id);
    if (!e || e.type === 'viewport' || !!e.constr === !!on) continue;
    const n = { ...e };
    if (on) n.constr = true; else delete n.constr;
    out.push({ id, entity: n });
  }
  return out;
}

/** The objects a block keeps as construction geometry, as the editor opens them (flagged). */
export const openConstruction = (blk) => (Array.isArray(blk?.constr) ? blk.constr.filter((e) => e && typeof e === 'object').map((e) => ({ ...e, constr: true })) : []);

export const countConstruction = (map) => { let n = 0; for (const e of map.values()) if (e.constr) n++; return n; };
