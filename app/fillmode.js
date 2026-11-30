/* SPDX-License-Identifier: Apache-2.0 */
/**
 * fillmode.js — ORS2.6: FILL and FILLMODE, fills on and off for the whole drawing. DOM-free. The setting lives in doc.meta.fillmode
 * (0 = off; absent = on, as every drawing starts) and is the file header's FILLMODE (DWG, DXF 2000 and DXF R12 read and write it).
 * Display (walk.js), plotting (walk.js again, plot.js) and picking (view.js) follow it:
 *   off: a solid or gradient hatch is drawn as its outline, a polyline with width as its edges, and a solid or trace (they come in
 *   as solid hatches and wide polylines) as its outline; pattern hatches, text backgrounds and wipeouts are not changed.
 *
 *   fillOn(doc) → bool                     setFill(doc, on, label?) → bool  one undo step; false when nothing changed
 *   outlineOf(loops) → [line primitives]   the closed outline of hatch loops ([x, y, x, y, …] each)
 *   fillDist(doc, e, q, blocks, distFn) → number   what picking measures: with fills off a filled hatch is hit on its outline only
 */

export const fillOn = (doc) => doc?.meta?.fillmode !== 0;

export function setFill(doc, on, label = 'FILL') {
  if (fillOn(doc) === !!on) return false;
  doc.change(label, () => doc.setMeta({ fillmode: on ? null : 0 }));
  return true;
}

export function outlineOf(loops) {
  const out = [];
  for (const l of loops || []) {
    const n = Math.floor(l.length / 2);
    if (n < 2) continue;
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      if (l[2 * i] === l[2 * j] && l[2 * i + 1] === l[2 * j + 1]) continue;
      out.push({ k: 'L', x1: l[2 * i], y1: l[2 * i + 1], x2: l[2 * j], y2: l[2 * j + 1] });
    }
  }
  return out;
}

/** A hatch the fill setting changes: solid or gradient, not a background-coloured wipe. */
export const isFilled = (e) => e.type === 'hatch' && !e.wipe && (!!e.solid || !!e.xd?.CADCRAFT_GRAD);

export function fillDist(doc, e, q, blocks, distFn) {
  if (fillOn(doc) || !isFilled(e)) return distFn(e, q, blocks);
  let best = Infinity;
  for (const p of outlineOf(e.loops)) {
    const dx = p.x2 - p.x1, dy = p.y2 - p.y1, L2 = dx * dx + dy * dy;
    const t = L2 > 0 ? Math.max(0, Math.min(1, ((q.x - p.x1) * dx + (q.y - p.y1) * dy) / L2)) : 0;
    best = Math.min(best, Math.hypot(q.x - (p.x1 + t * dx), q.y - (p.y1 + t * dy)));
  }
  return best;
}
