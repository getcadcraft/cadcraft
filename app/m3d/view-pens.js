/* SPDX-License-Identifier: Apache-2.0 */
/**
 * view-pens.js (0.16): the pen for each kind of line in a line drawing of the view (weight in mm, line style, color) and the color of
 * a plain section fill. Kept in the model file (model.drawingPens, written only when changed). DOM-free.
 */
export const PEN_KINDS = ['cut', 'outline', 'crease', 'hidden'];
export const PEN_STYLES = ['solid', 'dashed', 'dotted'];
export const DEFAULT_PENS = {
  cut: { w: 1, style: 'solid', color: '#000000' },
  outline: { w: 0.7, style: 'solid', color: '#000000' },
  crease: { w: 0.25, style: 'solid', color: '#333333' },
  hidden: { w: 0.18, style: 'dashed', color: '#555555' },
  fill: { color: '#6b7078' },
};
const HEX = /^#[0-9a-fA-F]{6}$/;

/** Pens from a file or a dialog, every field checked; what is missing or wrong takes the default. */
export function cleanPens(j) {
  const out = {};
  for (const k of PEN_KINDS) {
    const d = DEFAULT_PENS[k], p = (j && j[k]) || {};
    out[k] = {
      w: Number.isFinite(p.w) && p.w > 0 ? Math.min(10, Math.max(0.01, Math.round(p.w * 1000) / 1000)) : d.w,
      style: PEN_STYLES.includes(p.style) ? p.style : d.style,
      color: typeof p.color === 'string' && HEX.test(p.color) ? p.color.toLowerCase() : d.color,
    };
  }
  const c = j && j.fill && j.fill.color;
  out.fill = { color: typeof c === 'string' && HEX.test(c) ? c.toLowerCase() : DEFAULT_PENS.fill.color };
  return out;
}
export const samePens = (a, b) => JSON.stringify(cleanPens(a)) === JSON.stringify(cleanPens(b));
/** The file form, or undefined while the pens are the defaults. */
export const writePens = (p) => (!p || samePens(p, DEFAULT_PENS) ? undefined : cleanPens(p));
/** The dash lengths in mm for a pen, or null for a solid line. */
export function dashOf(pen) {
  const w = Math.max(pen.w, 0.1);
  if (pen.style === 'dashed') return [Math.round(w * 8 * 100) / 100, Math.round(w * 5 * 100) / 100];
  if (pen.style === 'dotted') return [Math.round(w * 100) / 100, Math.round(w * 4 * 100) / 100];
  return null;
}
