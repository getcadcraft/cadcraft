/* SPDX-License-Identifier: Apache-2.0 */
/**
 * viewport-adjust.js — the five adjustments (picture-adjust.js) on a sheet viewport (MW.87). No DOM.
 *
 * Kept on the viewport as `vp.adj = { brightness?, contrast?, fade?, saturation?, hue? }`: only the values that are not neutral,
 * and no `adj` at all when every one is (an undoable entity field, like vpclass.js `vpc`). Screen (view.js) and plot (plot.js)
 * pass every colour the viewport shows through the one function here; fade blends towards the paper's colour. A picture inside
 * takes its own adjustment first, then the viewport's. In a DWG or DXF 2000 the values are CADCRAFT extended data on the
 * VIEWPORT ("CCADJ:bri=…;con=…;fade=…;sat=…;hue=…"); other programs show the view without them.
 *
 *   cleanAdj(v) → { …only non-neutral values } or null (untrusted) · adjOfViewport(vp) → the same, or null
 *   paintFn(adj, paper) → '#rrggbb' | 'rgb(…)' → '#rrggbb' (each input colour worked out once)
 *   pictureThrough(picture, adj) → the display-list picture as the viewport shows it
 *   adjustViewports(doc, refs, patch, label) → how many viewports (one undo step)
 *   adjXdata(vp) → the CADCRAFT strings or [] · adjFromStrings(strings) → adj or null
 */
import { adjustOf, checkValue, colourFn, colourNeutral, withAdjust, adjustKey, KEYS, NEUTRAL } from './picture-adjust.js';
import { parseColor } from './bgpalette.js';

export function cleanAdj(v) {
  if (!v || typeof v !== 'object') return null;
  const out = {};
  for (const k of KEYS) if (checkValue(k, v[k]) !== null && v[k] !== NEUTRAL[k]) out[k] = v[k];
  return Object.keys(out).length ? out : null;
}
export const adjOfViewport = (vp) => (vp?.type === 'viewport' && vp.adj ? cleanAdj(vp.adj) : null);

const hex = (r, g, b) => '#' + ((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1);
export function paintFn(adj, paper = '#ffffff') {
  const fn = colourFn(adj), f = adjustOf(adj).fade / 100, bg = parseColor(paper).map((v) => v * 255), seen = new Map();
  return (c) => {
    let out = seen.get(c);
    if (out === undefined) {
      const rgb = parseColor(c).map((v) => Math.round(v * 255));
      const a = fn(rgb[0], rgb[1], rgb[2]);
      seen.set(c, (out = hex(...a.map((v, i) => Math.round(v + (bg[i] - v) * f)))));
    }
    return out;
  };
}

/** A picture inside the viewport: its own values, then the viewport's colours; the viewport's fade makes it see-through. */
export function pictureThrough(p, adj) {
  const a = adjustOf(adj);
  const out = { ...p, alpha: (p.alpha ?? 1) * (1 - a.fade / 100) };
  if (!colourNeutral(a)) out.adj = { ...(p.adj || NEUTRAL), then: { ...a, fade: 0 } };
  return out;
}

/** `patch` ({ brightness?, …}) on every viewport among `refs` in the open space, as one undo step. */
export function adjustViewports(doc, refs, patch, label = 'IMAGEADJUST') {
  const list = refs.map((r) => doc.get(r?.id ?? r)).filter((e) => e?.type === 'viewport');
  if (!list.length) return 0;
  const changes = [];
  for (const e of list) {
    const next = { ...e }, adj = cleanAdj(withAdjust(e.adj || {}, patch));
    if (adj) next.adj = adj; else delete next.adj;
    if (adjustKey(next.adj) !== adjustKey(e.adj)) changes.push(next);
  }
  if (changes.length) {
    const run = () => { for (const e of changes) doc.update(e.id, e); };
    if (doc.pending) run(); else doc.change(label, run);
  }
  return list.length;
}

const NAMES = { brightness: 'bri', contrast: 'con', fade: 'fade', saturation: 'sat', hue: 'hue' };
export function adjXdata(vp) {
  const a = adjOfViewport(vp);
  if (!a) return [];
  const full = adjustOf(a);
  return ['CCADJ:' + KEYS.map((k) => NAMES[k] + '=' + full[k]).join(';')];
}
export function adjFromStrings(strings) {
  const s = (strings || []).map(String).find((v) => v.startsWith('CCADJ:'));
  if (!s) return null;
  const got = new Map(s.slice(6).split(';').map((p) => p.split('=')));
  const v = {};
  for (const k of KEYS) { const x = got.get(NAMES[k]); if (x !== undefined && x !== '') v[k] = Number(x); }
  return cleanAdj(v);
}
