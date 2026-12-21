/* SPDX-License-Identifier: Apache-2.0 */
/**
 * ucsicon.js — the UCS icon: where it sits and what a pointer is over. DOM-free.
 *
 * The icon shows the UCS axes on screen: two arms (X, Y) of ICON_L px from the icon's origin. It sits in the lower-left
 * corner, or (UCSICON Origin) at the UCS origin when the whole icon fits on screen there.
 *
 *   state { on, origin, selectable }       the icon's settings; `on` is the corner setting not being 'none'
 *   iconPlace(v, ucs, state)               → { x, y, ux, uy, vx, vy, atOrigin }  screen px of the icon's origin and the
 *                                            screen directions of X and Y (unit vectors)
 *   iconHit(p, place, grip)                → 'origin' | 'x' | 'y' | 'body' | null  for a screen point p
 *   gripPoints(place)                      → { origin, x, y } screen points of the three grips
 *   dragUcs(kind, ucs, world)              the UCS after a grip is dragged to the world point `world`
 */
import { normAngle, TAU } from './geom.js';

export const ICON_L = 34;      // length of an arm, px
const LABEL = 14;              // room for the arm's letter beyond its end
export const MARGIN = ICON_L + LABEL;

/** The state, cleaned (untrusted: the stored settings). */
export function cleanIconState(v) {
  return { on: v?.on !== false, origin: v?.origin === true, selectable: v?.selectable !== false };
}

/**
 * v: { w, h, tw, toScreen(x, y) → {x, y} } the pane's size in CSS px, the view's turn and the world → pane map.
 * ucs: the UCS in force ({x, y, ang} or null for the world). state.origin asks for the origin; cube: the corner holds the view cube.
 */
export function iconPlace(v, ucs, state, { cube = false } = {}) {
  const phi = (ucs ? ucs.ang : 0) - (v.tw || 0);
  const ux = Math.cos(phi), uy = -Math.sin(phi), vx = -Math.sin(phi), vy = -Math.cos(phi);
  const corner = { x: 18 + ICON_L * Math.max(0, -ux, -vx), y: v.h - 18 - ICON_L * Math.max(0, uy, vy), ux, uy, vx, vy, atOrigin: false };
  if (!state?.origin || cube) return corner;
  const o = v.toScreen(ucs ? ucs.x : 0, ucs ? ucs.y : 0);
  const R = ICON_L + LABEL;
  const ends = [[0, 0], [ux * R, uy * R], [vx * R, vy * R]];
  const fits = ends.every(([dx, dy]) => o.x + dx >= 4 && o.x + dx <= v.w - 4 && o.y + dy >= 4 && o.y + dy <= v.h - 4);
  return fits ? { x: o.x, y: o.y, ux, uy, vx, vy, atOrigin: true } : corner;
}

export function gripPoints(pl) {
  return { origin: { x: pl.x, y: pl.y }, x: { x: pl.x + pl.ux * ICON_L, y: pl.y + pl.uy * ICON_L }, y: { x: pl.x + pl.vx * ICON_L, y: pl.y + pl.vy * ICON_L } };
}

const dseg = (p, a, b) => {
  const dx = b.x - a.x, dy = b.y - a.y, L2 = dx * dx + dy * dy;
  const t = L2 ? Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / L2)) : 0;
  return Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy));
};

/** What is under screen point p: the grips only when `grips` (the icon is selected); the grip radius is `r` px (finger size: 14). */
export function iconHit(p, pl, { grips = false, r = 8, body = 6 } = {}) {
  if (!pl) return null;
  const g = gripPoints(pl);
  if (grips) {
    for (const k of ['origin', 'x', 'y']) if (Math.hypot(p.x - g[k].x, p.y - g[k].y) <= r) return k;
  }
  if (dseg(p, g.origin, g.x) <= body || dseg(p, g.origin, g.y) <= body) return 'body';
  if (Math.hypot(p.x - pl.x, p.y - pl.y) <= body + 2) return 'body';
  return null;
}

/** The UCS after dragging a grip to the world point w: 'origin' moves it (angle kept), 'x' points X at w, 'y' points Y at w. */
export function dragUcs(kind, ucs, w) {
  const o = ucs || { x: 0, y: 0, ang: 0 };
  if (kind === 'origin') return { ...o, x: w.x, y: w.y };
  const d = Math.hypot(w.x - o.x, w.y - o.y);
  if (d < 1e-12) return { ...o };
  const a = Math.atan2(w.y - o.y, w.x - o.x);
  return { ...o, ang: normAngle(kind === 'y' ? a - Math.PI / 2 : a) };
}
export { TAU };
