/* SPDX-License-Identifier: Apache-2.0 */
/* i18n-ignore-file — rules only; the words a person sees are in inside-rest-cmd.js, settings.inc and the banners. */
/**
 * inside-rest.js — what the rest of the drawing looks like while you work inside (MW.90). DOM-free.
 *
 * Two settings of the person (cadcraft.js keeps them in localStorage cadcraft.settings, like orsLockFade):
 *   insideRest  null | 'show' | 'fade' | 'hide'   null = not chosen yet: editing a block in place fades the rest (as it always did) and an
 *               entered sheet viewport shows it. Choosing one applies to both.
 *   insideFade  5–90: how much the rest fades, in percent (default 70: what the block editor's fixed factor 0.3 left).
 *
 *   cleanInside(saved) → { insideRest, insideFade }
 *   restMode(settings, kind) → 'show' | 'fade' | 'hide' for kind 'ref' (block in place) or 'vp' (entered viewport)
 *   restAlpha(settings) → 0.1–0.95 : the share of strength the faded rest keeps (walk.js)
 *   insideKey(settings, kind) → a string for the view's cache key
 */
export const INSIDE_FADE_DEFAULT = 70, INSIDE_FADE_MIN = 5, INSIDE_FADE_MAX = 90;
export const MODES = ['show', 'fade', 'hide'];
export function cleanInsideFade(v) { const n = Math.round(Number(v)); return Number.isFinite(n) && v !== null && v !== '' ? Math.max(INSIDE_FADE_MIN, Math.min(INSIDE_FADE_MAX, n)) : INSIDE_FADE_DEFAULT; }
export function cleanInside(saved) {
  const s = saved && typeof saved === 'object' ? saved : {};
  const m = typeof s.insideRest === 'string' ? s.insideRest.toLowerCase() : null;
  return { insideRest: MODES.includes(m) ? m : null, insideFade: cleanInsideFade(s.insideFade) };
}
export function restMode(settings, kind) {
  const s = cleanInside(settings);
  return s.insideRest || (kind === 'ref' ? 'fade' : 'show');
}
export function restAlpha(settings) { return 1 - cleanInside(settings).insideFade / 100; }
export function insideKey(settings, kind) {
  const m = restMode(settings, kind);
  return m === 'fade' ? 'f' + cleanInside(settings).insideFade : m === 'hide' ? 'h' : '';
}
