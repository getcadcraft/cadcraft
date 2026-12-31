/* SPDX-License-Identifier: Apache-2.0 */
/**
 * addondata-file.js — what add-ons keep IN the drawing file (VX.8, add-on API 1.8 `api.drawing.data`). DOM-free.
 * `doc.meta.addonData` is { '<add-on id>': { '<key>': <JSON value> } }. It travels the way the guides and the blend modes do: an unused block
 * CADCRAFT_ADDONDATA whose POINTs carry one JSON text as CADCRAFT xdata ("CCADDATA:<n>:<230 characters>"), in DWG and DXF; other programs
 * open the file unchanged and show nothing for it. The file is untrusted: cleanAddonData() keeps only ids, keys and sizes that are allowed.
 *
 *   addonDataPayload(doc) → [[string]…] | null     addonDataFromPayload(ents) → table | null     cleanAddonData(obj) → table | null
 *   isAddonDataBlock(name), ADDONDATA_BLOCK, ADDON_DATA_CAP (bytes of JSON per add-on), dataSize(map), validKey(key), validAddonId(id)
 */
export const ADDONDATA_BLOCK = 'CADCRAFT_ADDONDATA';
export const isAddonDataBlock = (name) => String(name || '').toUpperCase() === ADDONDATA_BLOCK;
export const ADDON_DATA_CAP = 256 * 1024;   // per add-on, the JSON text of all its keys
const CHUNK = 230, MAX_TEXT = 6_000_000, MAX_ADDONS = 200, MAX_KEYS = 500;
const ID_RE = /^[A-Za-z0-9][A-Za-z0-9._-]{0,79}$/, KEY_RE = /^[A-Za-z0-9_.:-]{1,80}$/;
export const validKey = (k) => typeof k === 'string' && KEY_RE.test(k) && k !== '__proto__';
export const validAddonId = (id) => typeof id === 'string' && ID_RE.test(id) && id !== '__proto__';
/**
 * JSON text without the character pairs that DXF and DWG readers take for text codes inside a string: %%c, %%d … and, after a
 * backslash, U+XXXX and M+XXXXX. The same value for any JSON parser. A decoded code changes the text, which then is not JSON any more
 * or not as long as it says (FX.1410).
 */
export const noTextCodes = (json) => json.replace(/%%/g, '%\\u0025').replace(/\\\\(?=[UuMm]\+)/g, '\\u005c');
const esc = (s) => noTextCodes(s.replace(/[^\x20-\x7e]/g, (c) => '\\u' + c.charCodeAt(0).toString(16).padStart(4, '0')));

/** The size of one add-on's table in bytes of its JSON text. */
export const dataSize = (map) => (map ? JSON.stringify(map).length : 0);

/** A table worth keeping: valid ids and keys, values that are JSON, at most ADDON_DATA_CAP per add-on. null when nothing is left. */
export function cleanAddonData(obj) {
  if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return null;
  const out = {};
  for (const id of Object.keys(obj).slice(0, MAX_ADDONS)) {
    const m = obj[id];
    if (!validAddonId(id) || !m || typeof m !== 'object' || Array.isArray(m)) continue;
    const keep = {};
    for (const k of Object.keys(m).slice(0, MAX_KEYS)) if (validKey(k) && m[k] !== undefined) keep[k] = m[k];
    if (Object.keys(keep).length && dataSize(keep) <= ADDON_DATA_CAP) out[id] = keep;
  }
  return Object.keys(out).length ? out : null;
}

export function addonDataPayload(doc) {
  const t = cleanAddonData(doc?.meta?.addonData);
  if (!t) return null;
  const text = esc(JSON.stringify({ format: 'cadcraft-addondata', version: 1, data: t }));
  const out = [];
  for (let i = 0, n = 1; i < text.length; i += CHUNK, n++) out.push(['CCADDATA:' + n + ':' + text.slice(i, i + CHUNK)]);
  return out;
}

export function addonDataFromPayload(ents) {
  const parts = [];
  for (const e of ents || []) {
    const m = /^CCADDATA:(\d{1,7}):(.*)$/s.exec(String(e?.cc?.[0] ?? ''));
    if (m) parts.push([+m[1], m[2]]);
  }
  if (!parts.length) return null;
  parts.sort((a, b) => a[0] - b[0]);
  const text = parts.map((p) => p[1]).join('');
  if (text.length > MAX_TEXT) return null;
  try { const o = JSON.parse(text); return o && o.format === 'cadcraft-addondata' ? cleanAddonData(o.data) : null; } catch { return null; }
}
