/* SPDX-License-Identifier: Apache-2.0 */
/**
 * addon-files.js — the file types add-ons bring, treated like CadCraft's own (0.15 VX.7; docs/ADDONS-SPEC.md §5.4 "File types").
 * DOM-free: bin/test-cadcraft-addon-files.mjs runs it in Node.
 *
 *   extOf(name)                                  → '.eps' (lower case) or ''
 *   acceptList(importers)                        → every extension the add-ons read, sorted, no repeats
 *   matchImporters(importers, { name, type, head }) → the importers that take a file, best first: content (sniff), then extension, then the
 *                                                  declared type (mime). head = the first bytes (Uint8Array)
 *   sniffPicture(head)                           → 'image/png' | 'image/jpeg' | 'image/gif' | 'image/webp' | null (the default picture reader's test)
 *   choiceKey(file) / rememberedChoice(storage, key, ids) / remember(storage, key, id)
 *                                                the person's pick when several readers take one kind of file (remembered per extension)
 *   exportFormats(exporters)                     → [{ id, label, extensions, scope, options }] for Save as and EXPORT
 *   defaultOptions(fields) / coerceOptions(fields, values) → { id: value } with every field present, typed and inside its limits
 *   safeSniff(importer, head)                    → boolean; a throwing sniff is a no
 */
export const extOf = (name) => { const m = /\.([a-z0-9_]+)$/i.exec(String(name || '')); return m ? '.' + m[1].toLowerCase() : ''; };

/** A double extension ('.circuit.json') counts too: the longest declared extension the name ends with wins. */
export const nameHas = (name, ext) => String(name || '').toLowerCase().endsWith(ext);

export function acceptList(importers) {
  const out = new Set();
  for (const i of importers || []) for (const e of i.extensions || []) out.add(e);
  return [...out].sort();
}

export function safeSniff(imp, head) {
  if (typeof imp?.sniff !== 'function') return false;
  try { return !!imp.sniff(head instanceof Uint8Array ? head.subarray(0, 1024) : new Uint8Array(head || []).subarray(0, 1024)); } catch { return false; }
}

const norm = (m) => String(m || '').toLowerCase().split(';')[0].trim();

export function matchImporters(importers, { name = '', type = '', head = null } = {}) {
  const hits = [];
  for (const imp of importers || []) {
    let score = 0;
    if (head && safeSniff(imp, head)) score += 4;
    if ((imp.extensions || []).some((e) => nameHas(name, e))) score += 2;
    if (type && (imp.mime || []).some((m) => m === norm(type) || (m.endsWith('/*') && norm(type).startsWith(m.slice(0, -1))))) score += 1;
    if (score) hits.push({ imp, score });
  }
  return hits.sort((a, b) => b.score - a.score).map((h) => h.imp);
}

/** A picture type CadCraft places itself: never worth a question when several readers could take it (VX.8). */
export const isRasterName = (name) => /\.(jpe?g|png|webp|gif)$/i.test(String(name || ''));

/** The first bytes tell a picture. (Same test as pictures.js sniffPicture, kept here so this file has no imports; WebP and GIF are known too.) */
export function sniffPicture(b) {
  if (!b || b.length < 12) return null;
  if (b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) return 'image/png';
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'image/jpeg';
  if (b[0] === 0x47 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x38) return 'image/gif';
  if (b[0] === 0x52 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x46 && b[8] === 0x57 && b[9] === 0x45 && b[10] === 0x42 && b[11] === 0x50) return 'image/webp';
  return null;
}

// ---------------------------------------------------------------------------------------------- the person's choice
const CHOICE_KEY = 'cadcraft.addonOpenChoice';
export const choiceKey = (name) => extOf(name) || '(content)';

/** The remembered reader for this kind of file if it is still one of the candidates (`ids`; 'builtin' = CadCraft's own), else null. */
export function rememberedChoice(storage, key, ids) {
  try { const m = JSON.parse(storage?.getItem(CHOICE_KEY) || '{}'); return ids.includes(m[key]) ? m[key] : null; } catch { return null; }
}
export function remember(storage, key, id) {
  try { const m = JSON.parse(storage?.getItem(CHOICE_KEY) || '{}'); if (id) m[key] = id; else delete m[key]; storage?.setItem(CHOICE_KEY, JSON.stringify(m)); } catch { /* private window: asked again next time */ }
}
export const forgetChoices = (storage) => { try { storage?.removeItem(CHOICE_KEY); } catch { /* nothing to forget */ } };

// ---------------------------------------------------------------------------------------------- exporters
export function exportFormats(exporters) {
  return (exporters || []).map((e) => ({ id: e.id, label: e.label, extension: e.extension, extensions: e.extensions?.length ? e.extensions : [e.extension], scope: e.scope || 'drawing', options: e.options || [] }));
}

export function defaultOptions(fields) {
  const out = {};
  for (const f of fields || []) out[f.id] = f.type === 'checkbox' ? !!f.default : f.type === 'number' ? Number(f.default ?? 0) : String(f.default ?? '');
  return out;
}

export function coerceOptions(fields, values = {}) {
  const out = defaultOptions(fields);
  for (const f of fields || []) {
    if (!(f.id in values)) continue;
    const v = values[f.id];
    if (f.type === 'checkbox') out[f.id] = v === true || v === 'true' || v === 1 || v === 'on';
    else if (f.type === 'select') { const s = String(v); if ((f.choices || []).some((c) => c.value === s)) out[f.id] = s; }
    else if (f.type === 'number') { const n = Number(v); if (Number.isFinite(n)) out[f.id] = Math.min(f.max ?? Infinity, Math.max(f.min ?? -Infinity, n)); }
  }
  return out;
}

/** The file name an export gets: the drawing's name plus the exporter's extension (or the one the person's format list picked). */
export const exportName = (drawingName, ex, ext = null) => String(drawingName || 'Drawing1').replace(/[<>:"/\\|?*\u0000-\u001f]+/g, '-') + (ext || ex.extension);
