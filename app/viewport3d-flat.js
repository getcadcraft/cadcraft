/* SPDX-License-Identifier: Apache-2.0 */
/**
 * viewport3d-flat.js — MW.504: the flat objects of the drawing (lines, arcs, polylines, hatch outlines, text) as a 3D viewport shows them:
 * each at its elevation (its `z`, else 0), cut into short straight pieces, in the viewport's projection. DOM-free.
 *
 *   flatOf(doc, vp)  → { segs: Float64Array [x1, y1, z1, x2, y2, z2, …] (drawing units), texts: [{ x, y, z, e, color }] }
 *                      without the layers frozen in this viewport (the same walk a plan viewport makes); kept per drawing version and frozen set
 *   solidsShown(vp)  → false when the layer of the 3D solids (CC-3D) is frozen in this viewport
 * Flat objects are drawn over the solids (not hidden behind them): the help says so.
 */
import { walk, frozenSet, vpLtScale } from './walk.js';
import { M3D_LAYER } from './model3d.js';

const kept = new WeakMap();   // doc → Map(key → { ver, val })
const CAP = 400000;           // segments at most (the rest is left out)

export const frozenOf = (doc, vp) => frozenSet(vp, !!doc.meta?.floors, vpLtScale(doc, vp));
export function solidsShown(vp) { const f = vp && Array.isArray(vp.frz) ? vp.frz : []; return !f.some((n) => typeof n === 'string' && n.toUpperCase() === M3D_LAYER); }

export function flatOf(doc, vp) {
  if (!doc || !doc.model || typeof doc.model.values !== 'function') return { segs: new Float64Array(0), texts: [] };
  const frz = frozenOf(doc, vp), key = 'flat|' + (frz ? [...frz].sort().join(',') + '|' + (frz.hid ? frz.hid.join(',') : '') + '|' + (frz.flr || '') : '');
  let m = kept.get(doc); if (!m) kept.set(doc, (m = new Map()));
  const hit = m.get(key); if (hit && hit.of === doc.model && hit.ver === doc.version) return hit.val;   // `doc` holds one open drawing or another
  const segs = [], texts = [];
  let z = 0;
  const add = (x1, y1, x2, y2) => { if (segs.length < CAP * 6 && Number.isFinite(x1 + y1 + x2 + y2)) segs.push(x1, y1, z, x2, y2, z); };
  const out = {
    stroke(color, prims) {
      for (const p of prims) {
        if (p.k === 'L') add(p.x1, p.y1, p.x2, p.y2);
        else if (p.k === 'A') {
          const n = Math.max(4, Math.min(256, Math.ceil(Math.abs(p.a1 - p.a0) / (Math.PI / 32)))); let px = p.cx + p.r * Math.cos(p.a0), py = p.cy + p.r * Math.sin(p.a0);
          for (let i = 1; i <= n; i++) { const a = p.a0 + (p.a1 - p.a0) * i / n, x = p.cx + p.r * Math.cos(a), y = p.cy + p.r * Math.sin(a); add(px, py, x, y); px = x; py = y; }
        }
      }
    },
    fill(color, loops) { for (const l of loops || []) for (let i = 0; i + 3 < l.length; i += 2) add(l[i], l[i + 1], l[i + 2], l[i + 3]); },
    text(color, e) { if (e && Number.isFinite(e.x + e.y)) texts.push({ x: e.x, y: e.y, z, e, color }); },
    point() {}, layer() {}, mask() {},
  };
  for (const e of doc.model.values()) {
    z = Number.isFinite(e.z) ? e.z : 0;
    try { walk(doc, [e], out, { plot: true, frozen: frz || null }); } catch { /* one odd object does not stop the view */ }
  }
  const val = { segs: Float64Array.from(segs), texts };
  if (m.size > 8) m.delete(m.keys().next().value);
  m.set(key, { of: doc.model, ver: doc.version, val });
  return val;
}
