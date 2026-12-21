/* SPDX-License-Identifier: Apache-2.0 */
/**
 * clipin.js — MW.1206: what other programs (and another CadCraft window) put on the system clipboard. DOM-free; the browser side is clipin-cmd.js.
 *
 *   sniffClip({ types, text, svg, html }) → ordered list of forms present: 'ours' | 'svg' | 'dxf' | 'cells' | 'text' | 'picture'
 *   metaFor(clip, limit) → the <metadata> element for an SVG that carries the clip (clipexport.js opts.clip)
 *   clipFromSvg(svgText) → { clip } | { error } | null     the objects inside an SVG's metadata, through readClip (untrusted)
 *   svgFromText(text) → the SVG text when `text` is an SVG document (or an <svg> cut out of HTML), else ''
 *   looksLikeDxf(text) → bool
 *   chooseObjects(sys, own) → 'system' | 'own'            the newer clip wins, a tie goes to our own
 *   everything that comes in is untrusted: objects go through readClip, SVG through readSvg, DXF through the DXF reader
 */
import { readClip } from './clipboard.js';

export const CUSTOM_TYPE = 'web application/x-cadcraft-clip+json';
export const CLIP_NS = 'urn:cadcraft:clip';
export const SYSTEM_CLIP_LIMIT = 2 * 1024 * 1024;   // most JSON on the system clipboard
export const TEXT_LIMIT = 5 * 1024 * 1024;           // most SVG or DXF text taken from the clipboard

const escText = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const unescText = (s) => String(s).replace(/&#x([0-9a-f]+);/gi, (m, h) => String.fromCodePoint(parseInt(h, 16))).replace(/&#(\d+);/g, (m, d) => String.fromCodePoint(+d)).replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, '&');

/** The <metadata> for an SVG: our own namespace, a format name, a version, the length, and the JSON (escaped). Above `limit` only the header (id, time) travels. */
export function metaFor(clip, limit = SYSTEM_CLIP_LIMIT) {
  const json = JSON.stringify(clip);
  const fits = json.length <= limit;
  const head = '<cc:clip xmlns:cc="' + CLIP_NS + '" format="' + String(clip.format).replace(/[^\w-]/g, '') + '" version="' + (Number(clip.version) || 1)
    + '" id="' + String(clip.id || '').replace(/[^\w-]/g, '') + '" time="' + (Number(clip.time) || 0) + '"';
  return '<metadata>' + head + (fits ? ' length="' + json.length + '">' + escText(json) + '</cc:clip>' : '/>') + '</metadata>';
}

/** The header of our metadata (also when no objects travel): { id, time, json | null }, or null. A plain search: no XML parser is run on outside text. */
export function metaOf(svg) {
  const s = String(svg || '');
  if (s.length > TEXT_LIMIT || s.indexOf(CLIP_NS) < 0) return null;
  const open = /<((?:[\w-]+:)?clip)\b([^>]*)>/g;   // the element's prefix may be changed by whatever carried the SVG
  let m;
  while ((m = open.exec(s))) {
    if (m[2].indexOf(CLIP_NS) < 0 && !/xmlns/.test(m[2]) && !/<[^>]*urn:cadcraft:clip/.test(s.slice(0, m.index + 200))) continue;
    const head = m[2], at = (n) => (new RegExp('\\b' + n + '="([^"]*)"').exec(head) || [])[1];
    if (/\/\s*$/.test(head)) return { id: at('id') || '', time: Number(at('time')) || 0, json: null };
    const k = s.indexOf('</' + m[1] + '>', open.lastIndex);
    if (k < 0) return null;
    const json = unescText(s.slice(open.lastIndex, k));
    const len = Number(at('length'));
    if (Number.isFinite(len) && len !== json.length) return null;
    return { id: at('id') || '', time: Number(at('time')) || 0, json };
  }
  return null;
}

/** The objects inside an SVG, read like any clip: → { clip } | { error } | null (no objects in it). */
export function clipFromSvg(svg) {
  const m = metaOf(svg);
  if (!m || m.json == null) return null;
  if (m.json.length > SYSTEM_CLIP_LIMIT) return { error: 'big' };
  return readClip(m.json);
}

/** The SVG text in `text` (a document starting <svg, or <?xml … <svg root in the first 2000 characters, or an <svg>…</svg> cut out of HTML), else ''. */
export function svgFromText(text, { html = false } = {}) {
  const s = String(text || '');
  if (!s || s.length > TEXT_LIMIT) return '';
  if (!html) {
    let t0 = s.replace(/^\uFEFF/, '').trimStart();
    // a prolog, comments and a doctype may come first (a browser's clipboard turns <?xml ...?> into a comment): all within the first 2000 characters
    for (let i = 0; i < 8; i++) {
      const m = /^(<\?xml[\s\S]*?\?>|<!--[\s\S]*?-->|<!DOCTYPE[^>]*>)\s*/i.exec(t0.slice(0, 2000));
      if (!m) break;
      t0 = t0.slice(m[0].length);
    }
    return /^<svg[\s>]/i.test(t0) && s.length - t0.length <= 2000 ? s.replace(/^\uFEFF/, '').trimStart() : '';
  }
  const a = s.search(/<svg[\s>]/i), b = s.lastIndexOf('</svg>');
  return a >= 0 && b > a ? s.slice(a, b + 6) : '';
}

/** DXF text: group code / value pairs (code lines are integers), holding SECTION, or an ENTITIES-only stream (starts 0 + an entity name). */
export function looksLikeDxf(text) {
  const s = String(text || '');
  if (s.length < 12 || s.length > TEXT_LIMIT) return false;
  const lines = s.slice(0, 4000).split(/\r?\n/);
  if (lines.length < 4) return false;
  const n = Math.min(lines.length - 1, 40) & ~1;
  for (let i = 0; i < n; i += 2) if (!/^\s*-?\d{1,4}\s*$/.test(lines[i])) return false;
  const first = lines.findIndex((l) => l.trim() !== '');
  if (first < 0 || lines[first].trim() !== '0') return false;
  const v0 = (lines[first + 1] || '').trim().toUpperCase();
  if (v0 === 'SECTION') return true;
  return /^(LINE|CIRCLE|ARC|LWPOLYLINE|POLYLINE|TEXT|MTEXT|POINT|INSERT|ELLIPSE|SPLINE|SOLID|HATCH|DIMENSION|3DFACE|RAY|XLINE)$/.test(v0);
}

/** The forms on the clipboard, newest and best first. `types` = the clipboard's type strings; text/svg/html = their contents when known. */
export function sniffClip({ types = [], text = '', svg = '', html = '', cells = () => false } = {}) {
  const has = (re) => types.some((ty) => re.test(ty));
  const out = [];
  const svgText = svgFromText(svg) || svgFromText(text) || (html ? svgFromText(html, { html: true }) : '');
  const meta = svgText ? metaOf(svgText) : null;
  if (types.includes(CUSTOM_TYPE) || (meta && meta.json != null)) out.push('ours');
  if (svgText) out.push('svg');
  if (text && looksLikeDxf(text)) out.push('dxf');
  if (text && cells(text)) out.push('cells');
  if (text && !svgText && !svgFromText(text) && !looksLikeDxf(text) && !cells(text)) out.push('text');
  if (has(/^image\/(png|jpeg)$/i)) out.push('picture');
  return out;
}

/** objects from the system clipboard or CadCraft's own: the newer wins, a tie goes to our own. */
export function chooseObjects(sys, own) {
  if (!sys) return 'own';
  if (!own) return 'system';
  return Number(sys.time) > Number(own.time) ? 'system' : 'own';
}

const clipOf = (forms) => {
  if (forms.custom) { const r = readClip(forms.custom); return r.clip ? { clip: r.clip } : { error: r.error }; }
  const svg = svgFromText(forms.svg) || svgFromText(forms.text) || svgFromText(forms.html, { html: true });
  if (svg) { const m = metaOf(svg); if (m && m.json === null) return { header: m }; const r = clipFromSvg(svg); if (r) return r.clip ? { clip: r.clip } : { error: r.error === 'big' ? '' : r.error }; }
  return {};
};

/**
 * Every form the clipboard holds as { kind, ... }, best first. forms = { types, text, svg, html, custom (JSON text), hasPicture }.
 * kinds: objects { clip } | svg { text } | dxf { text } | cells { text } | text { text } | picture; `notes` = what went wrong reading (words from the readers).
 */
export function entriesOf(forms, { cells = () => false } = {}) {
  const f = { types: [], text: '', svg: '', html: '', custom: '', ...forms };
  const out = [], notes = [];
  const o = clipOf(f);
  if (o.clip) out.push({ kind: 'objects', clip: o.clip });
  else if (o.error) notes.push(o.error);
  const svg = svgFromText(f.svg) || svgFromText(f.text) || svgFromText(f.html, { html: true });
  if (svg) out.push({ kind: 'svg', text: svg, ours: !!metaOf(svg) });
  const dxf = looksLikeDxf(f.text);
  if (dxf) out.push({ kind: 'dxf', text: f.text });
  if (f.text && !svg && !dxf) out.push(cells(f.text) ? { kind: 'cells', text: f.text } : { kind: 'text', text: f.text });
  if (f.types.some((ty) => /^image\/(png|jpeg)$/i.test(ty))) out.push({ kind: 'picture' });
  return { list: out, notes, header: o.header || null };
}

/**
 * What a plain Ctrl+V does with those forms → the entry to paste or null (null = the old order goes on: our own clipboard, a picture, cells).
 * own = our clip or null; sentCopy = this page has written to the system clipboard (so text there is newer than our clip);
 * textOk = the pointer is over the drawing and the command line is empty.
 */
export function pickPaste(e, { own = null, sentCopy = false, textOk = true } = {}) {
  const sys = e.list.find((x) => x.kind === 'objects');
  if (sys) return chooseObjects(sys.clip, own) === 'system' ? sys : null;
  if (e.header && (e.header.id && (!own || e.header.id === own.id))) return null;   // an SVG of a copy whose objects did not travel: not pasted as a picture
  if (own && !sentCopy) return null;
  const svg = e.list.find((x) => x.kind === 'svg');
  if (svg) return svg.ours ? null : svg;
  return e.list.find((x) => x.kind === 'dxf') || (textOk ? e.list.find((x) => x.kind === 'text' && /[\r\n]/.test(x.text.trim())) : null) || null;
}
