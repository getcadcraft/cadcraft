/* SPDX-License-Identifier: Apache-2.0 */
/**
 * blend-file.js — the blend modes of a drawing's layers, kept in the file (VX.6). DOM-free. An object's mode is extended data on the object
 * (lib/vectorfx/blend.js) and needs nothing here; a layer's mode is `layer.bm`, and DWG / DXF have no place for it in the layer table, so it
 * travels the way the guides and the kind layers do: an unused block CADCRAFT_BLEND whose POINTs carry one JSON text as CADCRAFT xdata
 * ("CCBLEND:<n>:<230 characters>"). Other programs open the file unchanged, and show every layer in normal mode.
 *
 *   blendPayload(doc) → [[string]] | null      blendFromPayload(ents) → { layerName: mode } | null      isBlendBlock(name), BLEND_BLOCK
 */
import { cleanMode } from './vectorfx/blend.js';

export const BLEND_BLOCK = 'CADCRAFT_BLEND';
export const isBlendBlock = (name) => String(name || '').toUpperCase() === BLEND_BLOCK;
const CHUNK = 230, MAX_TEXT = 100_000;
const esc = (s) => s.replace(/[^\x20-\x7e]/g, (c) => '\\u' + c.charCodeAt(0).toString(16).padStart(4, '0'));

/** A layer-name → mode table worth keeping (the file is untrusted), or null when empty. */
export function cleanLayerBlend(obj) {
  if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return null;
  const out = {};
  for (const [k, v] of Object.entries(obj)) { const m = cleanMode(v); if (m && typeof k === 'string' && k && k.length <= 255) out[k] = m; }
  return Object.keys(out).length ? out : null;
}
export function blendPayload(doc) {
  const t = {};
  for (const l of doc?.layers?.values?.() || []) if (cleanMode(l.bm)) t[l.name] = cleanMode(l.bm);
  if (!Object.keys(t).length) return null;
  const text = esc(JSON.stringify({ format: 'cadcraft-layerblend', version: 1, layers: t }));
  const out = [];
  for (let i = 0, n = 1; i < text.length; i += CHUNK, n++) out.push(['CCBLEND:' + n + ':' + text.slice(i, i + CHUNK)]);
  return out;
}
export function blendFromPayload(ents) {
  const parts = [];
  for (const e of ents || []) {
    const m = /^CCBLEND:(\d{1,7}):(.*)$/s.exec(String(e?.cc?.[0] ?? ''));
    if (m) parts.push([+m[1], m[2]]);
  }
  if (!parts.length) return null;
  parts.sort((a, b) => a[0] - b[0]);
  const text = parts.map((p) => p[1]).join('');
  if (text.length > MAX_TEXT) return null;
  try { const o = JSON.parse(text); return o && o.format === 'cadcraft-layerblend' ? cleanLayerBlend(o.layers) : null; } catch { return null; }
}
