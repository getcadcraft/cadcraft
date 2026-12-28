/* SPDX-License-Identifier: Apache-2.0 */
/**
 * vstyles.js — MW.1373: visual styles of your own, as records. DOM-free (bin tests run it in Node).
 *
 *   { name, from, faces: 'shaded'|'flat'|'coolwarm'|'none', faceColor: 'object'|'layer'|'one', oneColor, opacity 0.1–1,
 *     edges: { outline, creases, facets }, edgeColor: 'object'|'layer'|'one', edgeOneColor, edgeWidth 1–8 (screen pixels),
 *     hidden: 'off'|'show', hiddenColor, hiddenLinetype, background: 'drawing'|'#rrggbb', light: boolean }
 *   Colors are '#rrggbb' or 'ink' (the drawing's line color); oneColor also 'background' (hidden line's paper faces).
 *
 * The drawing keeps them in doc.meta.visualStyles = { list: [record…], current: key } where a key is a ready style's id
 * ('shaded', 'edges', …) or 'u:' + name. The six ready styles are records too (READY), locked.
 */
export const MAX_STYLES = 64;
export const FACES = ['shaded', 'flat', 'coolwarm', 'none'];
export const COLOR_BY = ['object', 'layer', 'one'];

const rec = (from, o = {}) => Object.freeze({
  name: from, from, faces: 'shaded', faceColor: 'object', oneColor: '#c4ccd6', opacity: 1,
  edges: Object.freeze({ outline: true, creases: true, facets: false }), edgeColor: 'one', edgeOneColor: 'ink', edgeWidth: 1,
  hidden: 'off', hiddenColor: 'ink', hiddenLinetype: 'HIDDEN', background: 'drawing', light: true, ...o,
});
const NOEDGES = Object.freeze({ outline: false, creases: false, facets: false });
export const READY = Object.freeze({
  shaded: rec('shaded', { edges: NOEDGES }),
  edges: rec('edges'),
  hidden: rec('hidden', { faces: 'flat', faceColor: 'one', oneColor: 'background', light: false }),
  wire: rec('wire', { faces: 'none' }),
  xray: rec('xray', { opacity: 0.45 }),
  concept: rec('concept', { faces: 'coolwarm' }),
});
export const READY_KEYS = Object.freeze(Object.keys(READY));

export const isUserKey = (k) => typeof k === 'string' && k.startsWith('u:') && k.length > 2;
export const userKey = (name) => 'u:' + name;

/** A name as other named styles take it, or null. */
export function cleanName(v) {
  const s = String(v ?? '').replace(/[\u0000-\u001f\u007f]/g, '').trim();
  return s && s.length <= 64 && !/[<>/\\":;?*|,=`]/.test(s) ? s : null;
}
const hex = (v, d, more = []) => {
  const s = String(v ?? '').trim().toLowerCase();
  if (more.includes(s)) return s;
  if (/^#[0-9a-f]{6}$/.test(s)) return s;
  if (/^#[0-9a-f]{3}$/.test(s)) return '#' + [...s.slice(1)].map((c) => c + c).join('');
  return d;
};
const oneOf = (v, list, d) => (list.includes(v) ? v : d);
const num = (v, lo, hi, d) => { const n = Number(v); return v !== null && v !== '' && Number.isFinite(n) ? Math.max(lo, Math.min(hi, n)) : d; };

/** Anything (a file is untrusted) → a whole record, or null without a usable name. */
export function cleanStyle(v) {
  if (!v || typeof v !== 'object') return null;
  const name = cleanName(v.name);
  if (!name) return null;
  const from = READY_KEYS.includes(v.from) ? v.from : 'edges', b = READY[from];
  const e = v.edges && typeof v.edges === 'object' ? v.edges : b.edges;
  return {
    name, from, faces: oneOf(v.faces, FACES, b.faces), faceColor: oneOf(v.faceColor, COLOR_BY, b.faceColor),
    oneColor: hex(v.oneColor, b.oneColor, ['background', 'ink']), opacity: num(v.opacity, 0.1, 1, b.opacity),
    edges: { outline: !!e.outline, creases: !!e.creases, facets: !!e.facets },
    edgeColor: oneOf(v.edgeColor, COLOR_BY, b.edgeColor), edgeOneColor: hex(v.edgeOneColor, b.edgeOneColor, ['ink']),
    edgeWidth: num(v.edgeWidth, 1, 8, b.edgeWidth), hidden: oneOf(v.hidden, ['off', 'show'], b.hidden),
    hiddenColor: hex(v.hiddenColor, b.hiddenColor, ['ink']),
    hiddenLinetype: typeof v.hiddenLinetype === 'string' && v.hiddenLinetype.trim() ? v.hiddenLinetype.trim().slice(0, 64) : b.hiddenLinetype,
    background: hex(v.background, b.background, ['drawing']), light: v.light === undefined ? b.light : !!v.light,
  };
}

/** A list from a file: clean records, names not repeated (whatever their case), at most 64. */
export function cleanList(v) {
  const seen = new Set(), out = [];
  for (const x of Array.isArray(v) ? v.slice(0, 1000) : []) {
    const r = cleanStyle(x);
    if (!r || seen.has(r.name.toLowerCase()) || READY_KEYS.includes(r.name.toLowerCase())) continue;
    seen.add(r.name.toLowerCase()); out.push(r);
    if (out.length >= MAX_STYLES) break;
  }
  return out;
}

/** What the file or a drawing holds → { list, current } or null when there is nothing to keep. */
export function cleanStore(v) {
  const list = cleanList(v?.list);
  let current = typeof v?.current === 'string' ? v.current : '';
  if (isUserKey(current)) { const hit = list.find((s) => s.name.toLowerCase() === current.slice(2).toLowerCase()); current = hit ? userKey(hit.name) : ''; }
  else if (!READY_KEYS.includes(current)) current = '';
  return list.length || current ? { list, ...(current ? { current } : {}) } : null;
}

export const stylesOf = (doc) => cleanList(doc?.meta?.visualStyles?.list);
export const currentOf = (doc) => cleanStore(doc?.meta?.visualStyles)?.current || '';
export const findStyle = (doc, name) => stylesOf(doc).find((s) => s.name.toLowerCase() === String(name ?? '').toLowerCase()) || null;
/** A key or a name → the record (ready or the drawing's), or null. */
export function recordOf(doc, key) {
  if (READY_KEYS.includes(key)) return READY[key];
  return findStyle(doc, isUserKey(key) ? key.slice(2) : key);
}
/** A free name from `base`. */
export function freeName(doc, base) {
  const has = (n) => READY_KEYS.includes(n.toLowerCase()) || !!findStyle(doc, n);
  let n = cleanName(base) || 'Style', k = 2;
  const stem = n.slice(0, 58);
  while (has(n)) n = stem + ' ' + k++;
  return n;
}

function write(doc, label, list, current) {
  const next = cleanStore({ list, current }) || undefined;
  if (JSON.stringify(next) === JSON.stringify(doc.meta.visualStyles)) return false;
  const run = () => doc.setMeta({ visualStyles: next });
  if (doc.pending) run(); else doc.change(label, run);   // one Undo step each
  return true;
}
/** Add (or with the same name, replace) a style. → the clean record, or null (bad name, a ready style's name, or full). */
export function putStyle(doc, style, label = 'VISUALSTYLE') {
  const r = cleanStyle(style);
  if (!r || READY_KEYS.includes(r.name.toLowerCase())) return null;
  const list = stylesOf(doc), i = list.findIndex((s) => s.name.toLowerCase() === r.name.toLowerCase());
  if (i >= 0) list[i] = r; else { if (list.length >= MAX_STYLES) return null; list.push(r); }
  write(doc, label, list, currentOf(doc));
  return r;
}
export function renameStyle(doc, old, name) {
  const list = stylesOf(doc), s = list.find((x) => x.name.toLowerCase() === String(old).toLowerCase()), nm = cleanName(name);
  if (!s || !nm || READY_KEYS.includes(nm.toLowerCase()) || list.some((x) => x !== s && x.name.toLowerCase() === nm.toLowerCase())) return false;
  const was = s.name, cur = currentOf(doc);
  s.name = nm;
  const run = () => {
    write(doc, 'VISUALSTYLE', list, cur === userKey(was) ? userKey(nm) : cur);
    for (const l of doc.layouts || []) for (const e of [...l.entities.values()]) if (e.type === 'viewport' && e.vstyle && e.vstyle.toLowerCase() === was.toLowerCase()) doc.update(e.id, { ...e, vstyle: nm });
  };
  if (doc.pending) run(); else doc.change('VISUALSTYLE', run);
  return true;
}
/** Delete one of the drawing's styles. The current one only with another to take its place (`next`, a key). */
export function deleteStyle(doc, name, next = '') {
  const list = stylesOf(doc), i = list.findIndex((x) => x.name.toLowerCase() === String(name).toLowerCase());
  if (i < 0) return false;
  let cur = currentOf(doc);
  if (cur === userKey(list[i].name)) { if (!next || next === cur || !recordOf(doc, next)) return false; cur = next; }
  list.splice(i, 1);
  return write(doc, 'VISUALSTYLE', list, cur);
}
export function setCurrent(doc, key) {
  if (!recordOf(doc, key)) return false;
  return write(doc, 'VISUALSTYLE', stylesOf(doc), isUserKey(key) ? userKey(recordOf(doc, key).name) : key);
}
/** Styles of another list brought in (a name that is taken keeps the drawing's own unless `replace`). → how many came. */
export function bringIn(doc, styles, { replace = false } = {}) {
  const list = stylesOf(doc);
  let n = 0;
  for (const r of cleanList(styles)) {
    const i = list.findIndex((s) => s.name.toLowerCase() === r.name.toLowerCase());
    if (i >= 0) { if (!replace) continue; list[i] = r; } else { if (list.length >= MAX_STYLES) continue; list.push(r); }
    n++;
  }
  if (n) write(doc, 'VISUALSTYLE', list, currentOf(doc));
  return n;
}
export const FILE_FORMAT = 'cadcraft-visual-styles';
export const toFile = (styles) => JSON.stringify({ format: FILE_FORMAT, version: 1, styles: cleanList(styles) }, null, 1);
export function fromFile(text) {
  if (typeof text !== 'string' || text.length > 2_000_000) return null;
  try { const o = JSON.parse(text); return o && o.format === FILE_FORMAT ? cleanList(o.styles) : null; } catch { return null; }
}

/** The kernel's display mode that stands closest (other programs' solids, the sun's ground, levels of detail). */
export const modeOf = (r) => ({ none: 'wire', coolwarm: 'concept', flat: 'hidden', shaded: 'shaded' }[r.faces]);
/** The sheet viewport style nearest a record: what a viewport says to other programs (viewport3d.js STYLES). */
export function nearestViewportStyle(r) {
  if (r.faces === 'none') return 'wireframe';
  if (r.faces === 'flat' && r.faceColor === 'one' && r.oneColor === 'background') return 'hidden';
  const edges = r.edges.outline || r.edges.creases || r.edges.facets;
  return edges ? 'shaded-edges' : 'shaded';
}
