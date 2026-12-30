/* SPDX-License-Identifier: Apache-2.0 */
/**
 * lwdisplay.js — how wide a lineweight draws on screen when lineweight display is on (status bar LWT, LWDISPLAY).
 * No DOM. Off (the default, as in AutoCAD; a drawing carries its own LWDISPLAY) every line is 1 px.
 *
 *   lwPixels(lw, paperPxPerMm = 0, scale = 100)
 *     lw: mm (walk.js `out.stroke` third argument); below 0 (-3 default, -2/-1 unresolved) = DEFAULT_LW.
 *     The widths AutoCAD shows (measured on AutoCAD 2027, default display scale, one line per lineweight):
 *     Model (paperPxPerMm 0): a fixed number of pixels whatever the zoom, by SCREEN_STEPS: 0.25 mm or less = 1 px,
 *     0.30 and 0.35 = 3, 0.40 to 0.53 = 5, 0.60 and 0.70 = 7, 0.80 and 0.90 = 9, 1.00 and 1.06 = 11, 1.20 and 1.40 = 13,
 *     1.58 and above = 15 (MAX_PX).
 *     On a sheet (paperPxPerMm > 0 = CSS px per paper mm; viewports included): its width on paper, so it grows with the
 *     zoom: the nearest whole pixel, made odd upwards (2 → 3, 4 → 5), never under 1 px.
 *     scale: the Model tab's lineweight display scale in percent (Settings → Lineweights on screen), for the screen alone:
 *     a sheet and a plot never follow it, and the drawing's lineweights are not changed. 100 = the model widths above. Above
 *     100 every width also grows with its millimetres (SPREAD_PX a mm for each further 100 %, at most WIDEST_LW's), so
 *     0.13, 0.18 and 0.25 mm, all 1 px at 100, come apart; the widths are fractions of a pixel, which the drawing smooths.
 *     Below 100 the widths over 1 px shrink towards 1 px.
 *   lwWidest(paperPxPerMm = 0, scale = 100) → no lineweight draws wider than this (CSS px): the margin a redraw culls with
 *   cleanLwScale(v) → v as a scale the slider can show (LW_SCALE); 100 for anything that is not a number
 *   lwDisplayOf(meta) → true | false | null    the drawing's own LWDISPLAY (meta.lwdisplay 1 / 0), null when it says nothing
 *
 * A polyline with a width is drawn at that width and never takes a lineweight (walk.js).
 */

export const DEFAULT_LW = 0.25;
export const MAX_PX = 15;
/** [lineweight up to (mm), px] in model space; above the last one MAX_PX. */
export const SCREEN_STEPS = Object.freeze([[0.25, 1], [0.35, 3], [0.53, 5], [0.70, 7], [0.90, 9], [1.06, 11], [1.40, 13]]);
/** The widest lineweight of the standard list, mm. */
export const WIDEST_LW = 2.11;
/** The display scale's range and step, percent; `standard` draws the widths of SCREEN_STEPS. */
export const LW_SCALE = Object.freeze({ min: 50, max: 400, step: 10, standard: 100 });
/** CSS px a mm of lineweight gains for each 100 % above the standard scale (8: at 200 %, 0.25 mm is 3 px). */
export const SPREAD_PX = 8;

export function cleanLwScale(v) {
  const n = typeof v === 'number' ? v : parseFloat(v);
  if (!Number.isFinite(n)) return LW_SCALE.standard;
  return Math.min(LW_SCALE.max, Math.max(LW_SCALE.min, Math.round(n / LW_SCALE.step) * LW_SCALE.step));
}

export function lwPixels(lw, paperPxPerMm = 0, scale = LW_SCALE.standard) {
  const mm = Number.isFinite(lw) && lw >= 0 ? lw : DEFAULT_LW;
  if (paperPxPerMm > 0) { const n = Math.round(mm * paperPxPerMm); return n % 2 ? n : n + 1; }
  const step = SCREEN_STEPS.find(([top]) => mm <= top + 1e-9), px = step ? step[1] : MAX_PX, k = scale / LW_SCALE.standard;
  if (k > 1) return px + (k - 1) * SPREAD_PX * Math.min(mm, WIDEST_LW);
  return k < 1 ? 1 + (px - 1) * k : px;
}

export function lwWidest(paperPxPerMm = 0, scale = LW_SCALE.standard) {
  return Math.max(MAX_PX, paperPxPerMm > 0 ? 2.2 * paperPxPerMm + 1 : lwPixels(WIDEST_LW, 0, scale));
}

export function lwDisplayOf(meta) {
  const v = meta?.lwdisplay;
  return v === 1 || v === true ? true : v === 0 || v === false ? false : null;
}
