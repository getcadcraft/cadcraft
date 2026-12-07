/* SPDX-License-Identifier: Apache-2.0 */
/**
 * kind-layers.js — a layer for each kind of new object (MW.71). DOM-free. A drawing keeps a small table `doc.meta.kindLayers`
 * ({ kind: { layer, color?, lt?, plot? } }): a new dimension, hatch, table, … goes on the layer the table names for its kind,
 * whatever layer is current, and the layer is made the first time it is needed. A kind with no entry takes the current layer
 * (as before). Copy, paste, mirror, array and objects made with a layer named are not touched: only the code that makes a NEW
 * object asks (`layerForNew`).
 *
 * Kept in the file the way the Laser panel's settings are (laser-file.js): an unused block CADCRAFT_KINDLAYERS whose POINTs carry
 * one JSON text as CADCRAFT xdata ("CCKINDLAYERS:<n>:<230 characters>"), in DWG and DXF; other programs open it unchanged.
 *
 *   KINDS, layerForNew(doc, kind, fallback?), ensureLayer(doc, name, look?), setKindLayer(meta, kind, layer, look?)
 *   cleanKindLayers(obj), kindLayersPayload(doc), kindLayersFromPayload(ents), isKindLayersBlock(name)
 */
export const KIND_LAYERS_BLOCK = 'CADCRAFT_KINDLAYERS';
const PAYLOAD = 'cadcraft-kindlayers', CHUNK = 230, MAX_TEXT = 200_000;
export const isKindLayersBlock = (name) => String(name || '').toUpperCase() === KIND_LAYERS_BLOCK;

/** The kinds the app really makes (CENTERMARK and CENTERLINE make plain lines, so the command, not the type, tells them apart). */
export const KINDS = ['dimension', 'leader', 'text', 'table', 'hatch', 'cloud', 'viewport', 'centermark', 'centerline', 'picture', 'xref'];

const bad = (s) => /[<>/\\":;?*|=`\x00-\x1f]/.test(s);
const cleanName = (s) => (typeof s === 'string' && s.trim() && s.trim().length <= 255 && !bad(s.trim()) ? s.trim() : null);

/** The table worth keeping (the file is untrusted): known kinds, valid layer names, plain look values; null when empty. */
export function cleanKindLayers(obj) {
  if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return null;
  const out = {};
  for (const k of KINDS) {
    const v = obj[k];
    const layer = cleanName(typeof v === 'string' ? v : v?.layer);
    if (!layer) continue;
    const e = { layer };
    if (v && typeof v === 'object') {
      if (Number.isInteger(v.color) && v.color >= 0 && v.color <= 257) e.color = v.color;
      if (typeof v.lt === 'string' && v.lt && v.lt.length <= 255 && !bad(v.lt)) e.lt = v.lt;
      if (v.plot === false) e.plot = false;
    }
    out[k] = e;
  }
  return Object.keys(out).length ? out : null;
}

/** The layer a new object of this kind goes on: the table's entry, else `fallback` (a kind's own old default), else the current layer. */
export function layerForNew(doc, kind, fallback) {
  const e = kind ? doc?.meta?.kindLayers?.[kind] : null;
  if (e && typeof e.layer === 'string' && e.layer) return e.layer;
  return fallback ?? doc.current.layer;
}

/** Make the layer when it is missing, with the table's look for it (colour, line type, plot) or a new layer's defaults. Inside a change. */
export function ensureLayer(doc, name, look) {
  const have = doc.layers.get(name);
  if (have) return have;
  look ??= lookForLayer(doc, name);
  const l = { name };
  if (look) { if (look.color != null) l.color = look.color; if (look.lt) l.linetype = look.lt; if (look.plot === false) l.plot = false; }
  return doc.addLayer(l);
}

/** The look the table holds for the kind's layer (or undefined). */
export const lookFor = (doc, kind) => doc?.meta?.kindLayers?.[kind];

/** Set (or with layer null clear) one kind in a meta object; returns the cleaned table. */
export function setKindLayer(meta, kind, layer, look) {
  const t = { ...(meta.kindLayers || {}) };
  if (!KINDS.includes(kind)) return meta.kindLayers ?? null;
  if (layer == null || layer === '') delete t[kind]; else t[kind] = { layer, ...(look || {}) };
  const c = cleanKindLayers(t);
  if (c) meta.kindLayers = c; else delete meta.kindLayers;
  return c;
}

export function kindLayersPayload(doc) {
  const t = cleanKindLayers(doc?.meta?.kindLayers);
  if (!t) return null;
  const text = JSON.stringify({ format: PAYLOAD, version: 1, kinds: t }).replace(/[^\x20-\x7e]/g, (c) => '\\u' + c.charCodeAt(0).toString(16).padStart(4, '0'));
  const points = [];
  for (let i = 0; i < text.length; i += CHUNK) points.push(['CCKINDLAYERS:' + (points.length + 1) + ':' + text.slice(i, i + CHUNK)]);
  return points;
}

export function kindLayersFromPayload(ents) {
  const parts = [];
  for (const e of ents || []) {
    const m = /^CCKINDLAYERS:(\d{1,7}):(.*)$/s.exec(String(e?.cc?.[0] ?? ''));
    if (m) parts.push([+m[1], m[2]]);
  }
  if (!parts.length) return null;
  parts.sort((a, b) => a[0] - b[0]);
  const text = parts.map((p) => p[1]).join('');
  if (text.length > MAX_TEXT) return null;
  try { const o = JSON.parse(text); return o && o.format === PAYLOAD && o.version === 1 ? cleanKindLayers(o.kinds) : null; } catch { return null; }
}

/** The look the table holds for a layer name (the first kind that names it). */
export function lookForLayer(doc, name) {
  const t = doc?.meta?.kindLayers;
  if (t) for (const k of KINDS) if (t[k]?.layer === name) return t[k];
  return undefined;
}
