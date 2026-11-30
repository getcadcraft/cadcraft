/* SPDX-License-Identifier: Apache-2.0 */
/**
 * selectpoly.js — ORS3.5: the polygon selections typed at a "Select objects" prompt (WP window polygon, CP crossing polygon) and the
 * list that selection cycling shows. DOM-free; selectpoly-cmd.js asks for the points, cadui-cycle-list.js draws the list.
 *
 *   polyKind(key) → 'window' | 'crossing' | null        WP and CP
 *   polyHits(entities, pts, key, blocks, boundsOf?) → [ids]   the lasso's exact tests (lasso.js), closed polygon
 *   cycleItems(doc, ids, nameOf) → [{ id, type, layer, label }]   what the list shows, in the order given
 *   cycleStep(i, n, back?) → next index (wraps)
 */
import { lassoHits } from './lasso.js';

export const polyKind = (key) => ({ WP: 'window', CP: 'crossing' })[String(key).toUpperCase()] || null;

export function polyHits(entities, pts, key, blocks, boundsOf) {
  const mode = polyKind(key);
  if (!mode || !pts || pts.length < 3) return [];
  return lassoHits(entities, pts, mode, blocks, boundsOf);
}

export function cycleItems(doc, ids, nameOf = (e) => e.type) {
  const out = [];
  for (const id of ids) {
    const e = doc.get(id);
    if (!e) continue;
    out.push({ id, type: e.type, layer: e.layer ?? '', label: nameOf(e) });
  }
  return out;
}

export const cycleStep = (i, n, back = false) => (n <= 0 ? 0 : (i + (back ? n - 1 : 1)) % n);
