/* SPDX-License-Identifier: Apache-2.0 */
/**
 * lwdisplay.js — how wide a lineweight draws on screen when lineweight display is on (status bar LWT, LWDISPLAY).
 * No DOM. Off (the default, as in AutoCAD; a drawing carries its own LWDISPLAY) every line is 1 px.
 *
 *   lwPixels(lw, paperPxPerMm = 0)
 *     lw: mm (walk.js `out.stroke` third argument); below 0 (-3 default, -2/-1 unresolved) = DEFAULT_LW.
 *     The widths AutoCAD shows (measured on AutoCAD 2027, default display scale, one line per lineweight):
 *     Model (paperPxPerMm 0): a fixed number of pixels whatever the zoom, by SCREEN_STEPS: 0.25 mm or less = 1 px,
 *     0.30 and 0.35 = 3, 0.40 to 0.53 = 5, 0.60 and 0.70 = 7, 0.80 and 0.90 = 9, 1.00 and 1.06 = 11, 1.20 and 1.40 = 13,
 *     1.58 and above = 15 (MAX_PX).
 *     On a sheet (paperPxPerMm > 0 = CSS px per paper mm; viewports included): its width on paper, so it grows with the
 *     zoom: the nearest whole pixel, made odd upwards (2 → 3, 4 → 5), never under 1 px.
 *   lwDisplayOf(meta) → true | false | null    the drawing's own LWDISPLAY (meta.lwdisplay 1 / 0), null when it says nothing
 *
 * A polyline with a width is drawn at that width and never takes a lineweight (walk.js).
 */

export const DEFAULT_LW = 0.25;
export const MAX_PX = 15;
/** [lineweight up to (mm), px] in model space; above the last one MAX_PX. */
export const SCREEN_STEPS = Object.freeze([[0.25, 1], [0.35, 3], [0.53, 5], [0.70, 7], [0.90, 9], [1.06, 11], [1.40, 13]]);

export function lwPixels(lw, paperPxPerMm = 0) {
  const mm = Number.isFinite(lw) && lw >= 0 ? lw : DEFAULT_LW;
  if (paperPxPerMm > 0) { const n = Math.round(mm * paperPxPerMm); return n % 2 ? n : n + 1; }
  for (const [top, px] of SCREEN_STEPS) if (mm <= top + 1e-9) return px;
  return MAX_PX;
}

export function lwDisplayOf(meta) {
  const v = meta?.lwdisplay;
  return v === 1 || v === true ? true : v === 0 || v === false ? false : null;
}
