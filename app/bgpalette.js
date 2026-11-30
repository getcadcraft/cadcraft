/* SPDX-License-Identifier: Apache-2.0 */
/**
 * bgpalette.js — a model-space background colour of the person's choice (0.12 PLAN2D.7, part 5). DOM-free.
 *
 *   MODEL_BG_CHOICES            [{ key: 'theme' | 'white' | 'grey' | 'black' | 'custom', hex?: '#rrggbb' }]
 *   normalizeBg(v) → '#rrggbb' | ''             a colour word or hex (#abc, #aabbcc) → lower-case #rrggbb; '' = follow the theme
 *   adaptPalette(base, bg) → colors             the view's colour set for a drawing background of bg: the ink, grid, selection
 *                                               (action), crossing (cross) and snap colours are swapped for a lighter or darker
 *                                               one where they would not read on bg (contrast below MIN_CONTRAST), so the
 *                                               crosshair (ink) and the selection stay visible on white, black or any colour
 *   contrast(a, b) → ratio (1 to 21)            the WCAG contrast ratio of two colours
 *   luminance(c) · mixColor(a, b, t) · parseColor(c) → [r, g, b] 0..1
 */

export const MIN_CONTRAST = 3;
export const MODEL_BG_CHOICES = Object.freeze([
  { key: 'theme' }, { key: 'white', hex: '#ffffff' }, { key: 'grey', hex: '#808080' }, { key: 'black', hex: '#000000' }, { key: 'custom' },
]);

export function parseColor(c) {
  c = String(c ?? '').trim();
  if (c.startsWith('#')) {
    const h = c.length === 4 ? c.slice(1).split('').map((x) => x + x).join('') : c.slice(1, 7);
    return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
  }
  const m = c.match(/rgba?\(([^)]+)\)/);
  if (m) return m[1].split(/[ ,]+/).slice(0, 3).map((x) => parseFloat(x) / 255);
  return [0.5, 0.5, 0.5];
}
export function luminance(c) {
  const [r, g, b] = parseColor(c).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
export function mixColor(a, b, t) {
  const x = parseColor(a), y = parseColor(b);
  return '#' + x.map((v, i) => Math.round((v * (1 - t) + y[i] * t) * 255).toString(16).padStart(2, '0')).join('');
}
export function contrast(a, b) {
  const p = luminance(a), q = luminance(b);
  return (Math.max(p, q) + 0.05) / (Math.min(p, q) + 0.05);
}

const NAMED = { white: '#ffffff', black: '#000000', grey: '#808080', gray: '#808080' };
export function normalizeBg(v) {
  const s = String(v ?? '').trim().toLowerCase();
  if (NAMED[s]) return NAMED[s];
  const m = /^#([0-9a-f]{3}|[0-9a-f]{6})$/.exec(s);
  if (!m) return '';
  return m[1].length === 3 ? '#' + m[1].split('').map((x) => x + x).join('') : s;
}

/** A colour that reads on bg: keep it when it already does, else push it towards white (dark bg) or black (light bg). */
function readable(c, bg, min = MIN_CONTRAST) {
  if (contrast(c, bg) >= min) return c;
  const target = contrast('#ffffff', bg) >= contrast('#000000', bg) ? '#ffffff' : '#000000';
  for (let t = 0.1; t <= 1.0001; t += 0.1) { const m = mixColor(c, target, Math.min(t, 1)); if (contrast(m, bg) >= min) return m; }
  return target;
}

/**
 * base = the theme's colour set { bg, ink, ink2, grid, action, snap, cross, font, … }. Returns a copy with bg replaced and the
 * foreground colours kept readable. A background the theme already suits (same dark / light side) keeps the theme's own ink.
 */
export function adaptPalette(base, bg) {
  // the side (dark or light ink) is whichever reads better on bg: a mid grey takes dark ink
  const dark = contrast('#e8edf2', bg) > contrast('#17202b', bg), baseDark = luminance(base.bg) < 0.4;
  const ink = readable(dark === baseDark && contrast(base.ink, bg) >= 7 ? base.ink : (dark ? '#e8edf2' : '#17202b'), bg, 7);
  const ink2 = readable(dark === baseDark && contrast(base.ink2, bg) >= 4.5 ? base.ink2 : (dark ? '#c4ccd6' : '#34404e'), bg, 4.5);
  const out = { ...base, bg, ink, ink2 };
  out.grid = mixColor(bg, ink, dark ? 0.2 : 0.16);
  out.action = readable(dark === baseDark ? base.action : (dark ? '#6ea8ff' : '#1e48c8'), bg);
  out.snap = readable(dark === baseDark ? base.snap : (dark ? '#ffb050' : '#a84a00'), bg);
  out.cross = readable(dark === baseDark ? base.cross : (dark ? '#52d28a' : '#17703a'), bg);
  return out;
}
