/* SPDX-License-Identifier: Apache-2.0 */
/* i18n-ignore-file — rules only; the words a person sees are in wipeout-cmd.js. */
/**
 * wipeout.js — wipeouts (0.14 MW.337). DOM-free: walk.js, plot.js, dwg-save.js and the WIPEOUT command use it.
 *
 * A wipeout is a closed polyline marked `wipeout: true` (a polygon in drawing units): it hides what is under it in its draw
 * order (the order of the drawing's objects, draworder.js), on the screen, in plots and in PDF. Everything a polyline does
 * (move, copy, rotate, scale, mirror, erase, layers, grips, adding and removing corners) works on it as it is. Its sides are
 * straight (a curved polyline is turned into short straight sides, as a file's wipeout is).
 *
 * The frame setting is the drawing's `meta.wipeframe`, the file's own wipeout frame variable (DWG and DXF 2000 keep it):
 *   0 hidden · 1 shown and plotted (the default) · 2 shown, not plotted
 *
 *   isWipeout(e) → bool            frameMode(doc) → 0 | 1 | 2        framePlots(mode) / frameShows(mode, plot)
 *   setWipeFrame(doc, mode) → bool one undo step; false when nothing changed
 *   flatten(pts, closed) → [{x, y}]  straight corners for a polyline with arcs (bulge)
 *   loopOf(pts) → [x, y, x, y, …]    a ring for the fill
 *   toFile(pts) → { insert, u, v, size, clip }  the file's form: lower-left corner, the box's sides, a 1 × 1 pixel grid, the
 *                                   outline in that grid (-0.5 … 0.5, y down), the first corner repeated at the end
 */
export const WIPE_FRAME_DEFAULT = 1;

export const isWipeout = (e) => e?.type === 'poly' && e.wipeout === true;

export function frameMode(doc) {
  const m = doc?.meta?.wipeframe;
  return m === 0 || m === 2 ? m : WIPE_FRAME_DEFAULT;
}
/** Is the frame drawn on `plot` (true: on paper; false: on the screen)? */
export const frameShows = (mode, plot) => (plot ? mode === 1 : mode !== 0);

export function setWipeFrame(doc, mode, label = 'WIPEOUT') {
  const m = mode === 0 || mode === 2 ? mode : WIPE_FRAME_DEFAULT;
  if (frameMode(doc) === m) return false;
  doc.change(label, () => doc.setMeta({ wipeframe: m === WIPE_FRAME_DEFAULT ? null : m }));
  return true;
}

/** Straight corners for a polyline's points: each arc side (bulge b) becomes short chords (at most ~7.5 degrees each). */
export function flatten(pts, closed = true) {
  const out = [];
  const n = pts.length;
  for (let i = 0; i < n; i++) {
    const a = pts[i];
    out.push({ x: a.x, y: a.y });
    const b = a.b || 0;
    const last = i === n - 1;
    if (!b || (last && !closed)) continue;
    const c = pts[(i + 1) % n];
    const th = 4 * Math.atan(b);   // the arc's included angle, counter-clockwise positive
    const dx = c.x - a.x, dy = c.y - a.y, d = Math.hypot(dx, dy);
    if (!(d > 0)) continue;
    const off = (d / 2) * ((1 - b * b) / (2 * b));   // the centre, to the left of the chord for a counter-clockwise arc
    const cx = (a.x + c.x) / 2 - off * (dy / d), cy = (a.y + c.y) / 2 + off * (dx / d);
    const R = Math.hypot(a.x - cx, a.y - cy), a0 = Math.atan2(a.y - cy, a.x - cx);
    const steps = Math.max(2, Math.ceil(Math.abs(th) / (Math.PI / 24)));
    for (let k = 1; k < steps; k++) { const t = a0 + th * (k / steps); out.push({ x: cx + R * Math.cos(t), y: cy + R * Math.sin(t) }); }
  }
  return out;
}

export function loopOf(pts) {
  const l = [];
  for (const p of pts) l.push(p.x, p.y);
  return l;
}

export function toFile(pts) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const p of pts) { x0 = Math.min(x0, p.x); y0 = Math.min(y0, p.y); x1 = Math.max(x1, p.x); y1 = Math.max(y1, p.y); }
  const W = x1 - x0 > 0 ? x1 - x0 : 1, H = y1 - y0 > 0 ? y1 - y0 : 1;
  const q = (p) => ({ x: (p.x - x0) / W - 0.5, y: 0.5 - (p.y - y0) / H });
  const clip = pts.map(q);
  clip.push({ ...clip[0] });
  return { insert: { x: x0, y: y0 }, u: { x: W, y: 0 }, v: { x: 0, y: H }, size: { x: 1, y: 1 }, clip };
}
