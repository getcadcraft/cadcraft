/* SPDX-License-Identifier: Apache-2.0 */
/**
 * standards-file.js — what a drawing keeps about its standards (MW.240). DOM-free, no imports.
 *
 *   doc.meta.standards = { files: [{ name, path? }], ignored: [{ key, code, args, user, date }] }
 *
 * `files` are the attached standards files (the path only where the app can read one again, CadCraft Studio; a browser keeps
 * the name). `ignored` are the findings someone chose to leave, with who and when. Kept in the file the way the layer-for-
 * each-kind table is (kind-layers.js): an unused block CADCRAFT_STANDARDS whose POINTs carry one JSON text as CADCRAFT xdata
 * ("CCSTANDARDS:<n>:<230 characters>"), in DWG and DXF; other programs open it unchanged. The file is untrusted.
 */
import { cleanReview } from './review-file.js';   // MW.449: the change review rides in this record (no imports of its own)
export const STANDARDS_BLOCK = 'CADCRAFT_STANDARDS';
const PAYLOAD = 'cadcraft-drawing-standards', CHUNK = 230, MAX_TEXT = 600_000;
export const LIMITS = { files: 16, ignored: 2000, name: 255, path: 1000, key: 600, user: 120 };
export const isStandardsBlock = (name) => String(name || '').toUpperCase() === STANDARDS_BLOCK;

const str = (v, n) => String(v ?? '').replace(/[\u0000-\u001f\u007f‪-‮⁦-⁩]/g, ' ').slice(0, n);

/** The record worth keeping, or null when it holds nothing. */
export function cleanRecord(obj) {
  if (!obj || typeof obj !== 'object') return null;
  const files = [], seen = new Set();
  for (const f of Array.isArray(obj.files) ? obj.files : []) {
    const name = str(f?.name, LIMITS.name).trim();
    if (!name || seen.has(name.toLowerCase()) || files.length >= LIMITS.files) continue;
    seen.add(name.toLowerCase());
    const path = str(f.path, LIMITS.path);
    files.push(path ? { name, path } : { name });
  }
  const ignored = [], keys = new Set();
  for (const x of Array.isArray(obj.ignored) ? obj.ignored : []) {
    const key = str(x?.key, LIMITS.key);
    if (!key || keys.has(key) || ignored.length >= LIMITS.ignored) continue;
    keys.add(key);
    const args = {};
    for (const [k, v] of Object.entries(x.args && typeof x.args === 'object' ? x.args : {}).slice(0, 8)) {
      if (typeof v === 'number' && Number.isFinite(v)) args[k] = v;
      else if (typeof v === 'string') args[k] = str(v, 300);
    }
    ignored.push({ key, code: str(x.code, 40), args, user: str(x.user, LIMITS.user), date: str(x.date, 40) });
  }
  const review = cleanReview(obj.review);   // MW.449
  return files.length || ignored.length || review ? { files, ignored, ...(review ? { review } : {}) } : null;
}

export function standardsPayload(doc) {
  const r = cleanRecord(doc?.meta?.standards);
  if (!r) return null;
  const text = JSON.stringify({ format: PAYLOAD, version: 1, ...r }).replace(/[^\x20-\x7e]/g, (c) => '\\u' + c.charCodeAt(0).toString(16).padStart(4, '0'));
  const points = [];
  for (let i = 0; i < text.length; i += CHUNK) points.push(['CCSTANDARDS:' + (points.length + 1) + ':' + text.slice(i, i + CHUNK)]);
  return points;
}

export function standardsFromPayload(ents) {
  const parts = [];
  for (const e of ents || []) {
    const m = /^CCSTANDARDS:(\d{1,7}):(.*)$/s.exec(String(e?.cc?.[0] ?? ''));
    if (m) parts.push([+m[1], m[2]]);
  }
  if (!parts.length) return null;
  parts.sort((a, b) => a[0] - b[0]);
  const text = parts.map((p) => p[1]).join('');
  if (text.length > MAX_TEXT) return null;
  try { const o = JSON.parse(text); return o && o.format === PAYLOAD && o.version === 1 ? cleanRecord(o) : null; } catch { return null; }
}
