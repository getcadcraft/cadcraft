/* SPDX-License-Identifier: Apache-2.0 */
/**
 * picture-adjust.js — the five picture adjustments (no DOM; MW.87). One formula for screen, plot and viewports.
 *
 *   brightness 0–100 (50 neutral, as a DWG counts it)   contrast 0–100 (50 neutral)   fade 0–100 (0 neutral; the picture's
 *   own `fade`, drawn as see-through)   saturation 0–200 % (100 neutral)   hue −180–180 degrees (0 neutral)
 *
 * Our own curve: saturation, then hue (a turn about the grey axis), then contrast about mid grey (0 → flat grey, 50 → as is,
 * 100 → four times the steps), then brightness (a shift of up to ±128 levels). Other programs may show the same numbers
 * slightly lighter or darker. All steps are linear before the final clamp, so the whole is one 3×4 matrix.
 */
export const NEUTRAL = Object.freeze({ brightness: 50, contrast: 50, fade: 0, saturation: 100, hue: 0 });
export const RANGES = Object.freeze({ brightness: [0, 100], contrast: [0, 100], fade: [0, 100], saturation: [0, 200], hue: [-180, 180] });
export const KEYS = Object.freeze(['brightness', 'contrast', 'fade', 'saturation', 'hue']);
const NUM = (v, d) => (Number.isFinite(v) ? v : d);

/** The picture's five values, neutral where it keeps none. */
export function adjustOf(pic) {
  const out = {};
  for (const k of KEYS) { const [lo, hi] = RANGES[k]; out[k] = Math.max(lo, Math.min(hi, NUM(pic?.[k], NEUTRAL[k]))); }
  return out;
}
export const isNeutral = (adj) => KEYS.every((k) => NUM(adj?.[k], NEUTRAL[k]) === NEUTRAL[k]);
/** Only the colour values (not fade, which is see-through and already drawn) differ from neutral. */
export const colourNeutral = (adj) => ['brightness', 'contrast', 'saturation', 'hue'].every((k) => NUM(adj?.[k], NEUTRAL[k]) === NEUTRAL[k]) && (!adj?.then || colourNeutral(adj.then));
// `adj.then`: a second set applied after this one (a picture's own, then its sheet viewport's: viewport-adjust.js)
/** A value checked against its range → the number, or null. */
export function checkValue(key, v) {
  const r = RANGES[key];
  if (!r || typeof v !== 'number' || !Number.isFinite(v) || v < r[0] || v > r[1]) return null;
  return v;
}
/** A pic with `patch` applied: the four values and fade are kept only when not neutral (old files stay as they were). */
export function withAdjust(pic, patch) {
  const out = { ...pic };
  for (const k of KEYS) {
    if (!(k in patch)) continue;
    if (patch[k] === NEUTRAL[k]) delete out[k]; else out[k] = patch[k];
  }
  return out;
}
export const adjustKey = (adj) => KEYS.map((k) => NUM(adj?.[k], NEUTRAL[k])).join('/') + (adj?.then ? '>' + adjustKey(adj.then) : '');

/** The 3×4 matrix of the colour part: [r' g' b'] = A·[r g b] + t (levels 0–255). */
export function colourMatrix(adj) {
  const a = adjustOf(adj), s = a.saturation / 100, h = (a.hue * Math.PI) / 180, co = Math.cos(h), si = Math.sin(h);
  const cf = a.contrast <= 50 ? a.contrast / 50 : 1 + ((a.contrast - 50) / 50) * 3, sh = ((a.brightness - 50) / 50) * 128;
  const L = [0.2126, 0.7152, 0.0722];
  // saturation: grey + s·(colour − grey)
  const S = [0, 1, 2].map((i) => [0, 1, 2].map((j) => (1 - s) * L[j] + (i === j ? s : 0)));
  // hue: a turn about the grey axis (luma-weighted, as the usual colour-matrix form)
  const R = [
    [L[0] + co * (1 - L[0]) - si * L[0], L[1] - co * L[1] - si * L[1], L[2] - co * L[2] + si * (1 - L[2])],
    [L[0] - co * L[0] + si * 0.143, L[1] + co * (1 - L[1]) + si * 0.14, L[2] - co * L[2] - si * 0.283],
    [L[0] - co * L[0] - si * (1 - L[0]), L[1] - co * L[1] + si * L[1], L[2] + co * (1 - L[2]) + si * L[2]],
  ];
  const A = [0, 1, 2].map((i) => [0, 1, 2].map((j) => cf * (R[i][0] * S[0][j] + R[i][1] * S[1][j] + R[i][2] * S[2][j])));
  return { A, t: 128 - 128 * cf + sh };
}
const clamp = (v) => (v < 0 ? 0 : v > 255 ? 255 : v);
/** rgb → rgb (levels 0–255, rounded). */
export function colourFn(adj) {
  if (colourNeutral(adj)) return (r, g, b) => [r, g, b];
  if (adj.then) { const first = colourFn({ ...adj, then: undefined }), next = colourFn(adj.then); return (r, g, b) => next(...first(r, g, b)); }
  const { A, t } = colourMatrix(adj);
  return (r, g, b) => [0, 1, 2].map((i) => Math.round(clamp(A[i][0] * r + A[i][1] * g + A[i][2] * b + t)));
}
/** RGBA bytes changed in place (alpha untouched) — the screen and plot path. */
export function adjustPixels(data, adj) {
  if (colourNeutral(adj)) return data;
  if (adj.then) { adjustPixels(data, { ...adj, then: undefined }); return adjustPixels(data, adj.then); }
  const { A, t } = colourMatrix(adj);
  for (let i = 0; i < data.length; i += 4) {
    const r = data[i], g = data[i + 1], b = data[i + 2];
    data[i] = Math.round(clamp(A[0][0] * r + A[0][1] * g + A[0][2] * b + t));
    data[i + 1] = Math.round(clamp(A[1][0] * r + A[1][1] * g + A[1][2] * b + t));
    data[i + 2] = Math.round(clamp(A[2][0] * r + A[2][1] * g + A[2][2] * b + t));
  }
  return data;
}
