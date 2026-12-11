/* SPDX-License-Identifier: Apache-2.0 */
/**
 * coremarks.js — the small texts that name each core where a cable's slash crosses a wire (MW.296). DOM-free.
 *
 * Each mark is a text on the cable's layer, tagged in the add-on's data (`io`) so it is found again, redrawn when wires are
 * added or removed under the slash, and removed when its cable (or its scheme) is gone. A mark with no scheme draws none, and
 * COREMARKS = "0" hides them.
 */

import { schemeOf } from './cores.js';
import { cableCoreInfo } from './reports.js';

const KEY = 'coremark';
export const MARK_H = 1.8;

/** Where the slash a→b meets the wire w (the first segment that does), or null. */
function meeting(a, b, w) {
  for (let i = 0; i + 1 < w.pts.length; i++) {
    const p = w.pts[i], q = w.pts[i + 1];
    const r = { x: b.x - a.x, y: b.y - a.y }, s = { x: q.x - p.x, y: q.y - p.y };
    const den = r.x * s.y - r.y * s.x;
    if (Math.abs(den) < 1e-12) continue;
    const u = ((p.x - a.x) * s.y - (p.y - a.y) * s.x) / den, v = ((p.x - a.x) * r.y - (p.y - a.y) * r.x) / den;
    if (u >= -1e-9 && u <= 1 + 1e-9 && v >= -1e-9 && v <= 1 + 1e-9) return { x: a.x + u * r.x, y: a.y + u * r.y };
  }
  return null;
}

/** The marks a cable should show: [{ x, y, s }]. */
export function wantedMarks(model, cable) {
  if (!schemeOf(cable.attrs) || String(cable.attrs.COREMARKS) === '0') return [];
  const a = cable.a, b = cable.b, len = Math.hypot(b.x - a.x, b.y - a.y) || 1;
  const dx = (b.x - a.x) / len, dy = (b.y - a.y) / len;
  const out = [];
  for (const c of cableCoreInfo(model, cable)) {
    const at = c.w && meeting(a, b, c.w);
    if (!at || !c.name) continue;
    // beside the slash: along it a little, and off it to the left of its direction
    out.push({ x: +(at.x + dx * 1.2 - dy * 1.2).toFixed(3), y: +(at.y + dy * 1.2 + dx * 1.2).toFixed(3), s: c.name });
  }
  return out;
}

/**
 * Bring the drawing's core marks in step with its cables. `io` = { get(entity), set(entity, value) } (the add-on's data).
 * → { added, removed }. Marks that already match are left alone, so a second call changes nothing.
 */
export function updateCoreMarks(doc, model, io) {
  const have = [];
  for (const sp of model.spaces) for (const e of sp.map.values()) if (e.type === 'text' && io.get(e)?.[KEY]) have.push({ e, sp, k: io.get(e)[KEY] });
  const want = [];
  for (const c of model.cables) for (const m of wantedMarks(model, c)) want.push({ ...m, k: c.tag + '|' + c.space.key, sp: c.space, layer: c.e.layer || 'EL-CABLE' });
  let added = 0, removed = 0;
  const left = want.slice();
  for (const h of have) {
    const i = left.findIndex((w) => w.k === h.k && w.sp.key === h.sp.key && w.s === h.e.s && Math.abs(w.x - h.e.x) < 1e-6 && Math.abs(w.y - h.e.y) < 1e-6);
    if (i >= 0) left.splice(i, 1);
    else { doc.remove(h.e.id, h.sp.map); removed++; }
  }
  for (const w of left) {
    const e = doc.add({ type: 'text', layer: w.layer, color: null, x: w.x, y: w.y, h: MARK_H, rot: 0, s: w.s, ha: 'left', va: 'middle' }, w.sp.map);
    doc.update(e.id, io.set(e, { [KEY]: w.k }), w.sp.map);
    added++;
  }
  return { added, removed };
}
