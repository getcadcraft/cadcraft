/* SPDX-License-Identifier: Apache-2.0 */
/**
 * vplayer-ovr.js — a viewport's own color, linetype, lineweight and transparency for some layers (MW.198). No DOM.
 * They are held on the viewport as `vp.lov` = { layer name: { color, lt, lw, tr } }, in the form the DWG reader makes
 * (dwg-import.js layerOverrides), so walk.js draws them and dwg-save.js writes them as they are:
 *   color  an index color 1–255, or '#rrggbb'     lt  a linetype name
 *   lw     millimetres, one of LINEWEIGHTS         tr  1–90 percent
 * Nothing here changes the viewport given to it: each call returns a new one.
 *
 *   overrideOf(vp, layer) → the layer's record or null         overridesOf(vp) → [{ layer, color?, lt?, lw?, tr? }], by name
 *   countOverrides(vp, layers = null) → how many values        setOverride(vp, layer, key, value) → vp (null removes)
 *   clearOverrides(vp, layers | null) → vp                     parseOverride(doc, key, text, colorNames) → { value } | null
 */
import { parseColor } from './color-dialog.js';
import { linetypeNames, LINEWEIGHTS } from './linetypes.js';

export const OVERRIDE_KEYS = Object.freeze(['color', 'lt', 'lw', 'tr']);
/** MW.1373: a 3D viewport's hidden edges of the solids on the layer (vstyle-draw.js). */
export const SOLID_KEYS = Object.freeze(['hcolor', 'hlt']);

const same = (a, b) => String(a).toUpperCase() === String(b).toUpperCase();
const records = (vp) => (vp && vp.lov && typeof vp.lov === 'object' ? Object.entries(vp.lov).filter(([k, v]) => k && v && typeof v === 'object') : []);
function withLov(vp, entries) {
  const out = { ...vp };
  if (entries.length) out.lov = Object.fromEntries(entries); else delete out.lov;
  return out;
}

export function overrideOf(vp, layer) {
  const hit = records(vp).find(([n]) => same(n, layer));
  return hit ? hit[1] : null;
}

export function overridesOf(vp) {
  return records(vp).map(([layer, v]) => ({ layer, ...v })).sort((a, b) => a.layer.localeCompare(b.layer, undefined, { numeric: true }));
}

export function countOverrides(vp, layers = null) {
  return records(vp).filter(([n]) => !layers || layers.some((x) => same(x, n)))
    .reduce((sum, [, v]) => sum + [...OVERRIDE_KEYS, ...SOLID_KEYS].filter((k) => v[k] !== undefined && v[k] !== null).length, 0);
}

export function setOverride(vp, layer, key, value) {
  if (!OVERRIDE_KEYS.includes(key) && !SOLID_KEYS.includes(key)) return vp;
  const rec = { ...(overrideOf(vp, layer) || {}) };
  if (value === null || value === undefined) delete rec[key]; else rec[key] = value;
  const entries = records(vp);
  const at = entries.findIndex(([n]) => same(n, layer));
  if (!Object.keys(rec).length) { if (at >= 0) entries.splice(at, 1); }
  else if (at >= 0) entries[at] = [entries[at][0], rec];
  else entries.push([String(layer), rec]);
  return withLov(vp, entries);
}

export function clearOverrides(vp, layers = null) {
  return withLov(vp, layers ? records(vp).filter(([n]) => !layers.some((x) => same(x, n))) : []);
}

/**
 * What a person typed for one of the four values → { value } in the stored form, or null when it is not one.
 * Transparency 0 gives { value: null }: a layer has none of its own, so 0 takes the override off.
 */
export function parseOverride(doc, key, text, colorNames = {}) {
  const s = String(text ?? '').trim();
  if (!s) return null;
  if (key === 'color') {
    const c = parseColor(s, colorNames);   // ByLayer and ByBlock are not colors of a layer
    return c && c.value !== null && c.value !== 0 ? { value: c.value } : null;
  }
  if (key === 'lt') {
    const name = linetypeNames(doc).find((n) => same(n, s));
    return name ? { value: name } : null;
  }
  const n = Number(s.replace(',', '.').replace(/\s*(mm|%)$/i, ''));
  if (!Number.isFinite(n) || n < 0) return null;
  if (key === 'lw') return n > LINEWEIGHTS[LINEWEIGHTS.length - 1] ? null : { value: LINEWEIGHTS.reduce((b, w) => (Math.abs(w - n) < Math.abs(b - n) ? w : b), LINEWEIGHTS[0]) };
  if (key === 'tr') return n > 90 ? null : { value: Math.round(n) || null };
  return null;
}
