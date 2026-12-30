/* SPDX-License-Identifier: Apache-2.0 */
/**
 * color-books.js — color books: named colors a person reads from a file of their own (FX.860). No DOM (tested in Node). CadCraft ships no book.
 *
 *   readColorBook(bytes, fileName) → { name, colors: [{ name, color: '#rrggbb' }], skipped, approx }   throws ColorBookError (words for the person)
 *   searchColors(colors, query) · cleanBooks(raw) · loadBooks() · addBook(book) → { books, kept } · removeBook(name)
 *
 * The file's kind is told by what is in it, the extension only decides for .aco, which has no signature:
 *   .acb  color book: XML, <colorBook><bookName/><colorPage><colorEntry><colorName/><RGB8><red/><green/><blue/> (the layout Autodesk's help gives for making a book)
 *   .ase  swatch exchange: "ASEF", version, then blocks; big-endian 2-byte names; RGB, CMYK or Gray fractions (no source gives a
 *         scale for its Lab values, so those entries are left out)
 *   .aco  color swatches: version 1 and 2 (Adobe Photoshop File Formats Specification)
 *   .gpl  "GIMP Palette" text: "r g b name" lines
 *   .pal  "JASC-PAL" text, or a RIFF "PAL " file (neither holds names: a color is named by its number)
 * CMYK and Lab colors are turned into screen (sRGB) colors by formula, without a color profile: `approx` counts them.
 */
import { parseXml, kids, kid, textOf } from './xml.js';
import { t } from './i18n.js';

export class ColorBookError extends Error {}
export const MAX_BYTES = 8 * 1024 * 1024, MAX_COLORS = 20000, MAX_BOOKS = 24;
const STORE_KEY = 'cadcraft.colors.books', STORE_CHARS = 1500000;   // what the books kept in this browser may take together

const clamp8 = (n) => Math.max(0, Math.min(255, Math.round(Number(n) || 0)));
const hexOf = (r, g, b) => '#' + [r, g, b].map((x) => clamp8(x).toString(16).padStart(2, '0')).join('');
const cleanName = (s) => String(s ?? '').replace(/[\u0000-\u001f\u007f]+/g, ' ').trim().slice(0, 255).trim();

// ---------------------------------------------------------------------------------------------------------------- color models
const unit = (n) => Math.max(0, Math.min(1, Number(n) || 0));
const fromCmyk = (c, m, y, k) => hexOf(255 * (1 - unit(c)) * (1 - unit(k)), 255 * (1 - unit(m)) * (1 - unit(k)), 255 * (1 - unit(y)) * (1 - unit(k)));
/** CIE L*a*b* (white point D50) → sRGB, adapted to D65 (Bradford). */
function fromLab(L, a, b) {
  const fy = (L + 16) / 116, fx = fy + a / 500, fz = fy - b / 200;
  const inv = (f) => (f > 6 / 29 ? f * f * f : 3 * (6 / 29) * (6 / 29) * (f - 4 / 29));
  const X = 0.96422 * inv(fx), Y = inv(fy), Z = 0.82521 * inv(fz);
  const lin = [3.1338561 * X - 1.6168667 * Y - 0.4906146 * Z, -0.9787684 * X + 1.9161415 * Y + 0.033454 * Z, 0.0719453 * X - 0.2289914 * Y + 1.4052427 * Z];
  return hexOf(...lin.map((v) => 255 * (v <= 0.0031308 ? 12.92 * v : 1.055 * Math.pow(Math.min(1, v), 1 / 2.4) - 0.055)));
}
function fromHsb(h, s, v) {
  const f = (n) => { const k = (n + h * 6) % 6; return v - v * s * Math.max(0, Math.min(k, 4 - k, 1)); };
  return hexOf(255 * f(5), 255 * f(3), 255 * f(1));
}

// ---------------------------------------------------------------------------------------------------------------- the readers
const ascii = (b, at, n) => String.fromCharCode(...b.subarray(at, at + n));
const bad = () => new ColorBookError(t('colorbook.err.damaged'));

/** A view that never reads past the end: a cut or damaged file says so instead. */
function cursor(bytes) {
  const d = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let p = 0;
  const need = (n) => { if (p + n > bytes.length) throw bad(); const at = p; p += n; return at; };
  return {
    get pos() { return p; },
    get left() { return bytes.length - p; },
    seek: (to) => { if (to < p || to > bytes.length) throw bad(); p = to; },
    u16: () => d.getUint16(need(2)), i16: () => d.getInt16(need(2)), u32: () => d.getUint32(need(4)), f32: () => d.getFloat32(need(4)),
    str: (n) => ascii(bytes, need(n), n),
    utf16: (units) => { const at = need(units * 2); let s = ''; for (let i = 0; i < units; i++) { const c = d.getUint16(at + i * 2); if (c) s += String.fromCharCode(c); } return s; },
  };
}

// ASE layout: https://www.selapa.net/swatches/colors/fileformats.php
function readAse(bytes, out) {
  if (bytes.length < 12) throw bad();
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (view.getUint16(4) !== 1) throw new ColorBookError(t('colorbook.err.version'));
  const blocks = view.getInt32(8);
  if (blocks < 0) throw bad();
  let pos = 12;
  let colors = 0;
  // Each pass consumes at least 6 bytes or throws, so a false block count cannot spin.
  for (let i = 0; i < blocks; i++) {
    if (bytes.length - pos < 6) throw bad();
    const type = view.getUint16(pos);
    const length = view.getInt32(pos + 2);
    pos += 6;
    if (length < 0 || length > bytes.length - pos) throw bad();
    if (type === 0x0001) readAseColor(view, pos, pos + length, ++colors, out);
    pos += length;
  }
}

function readAseColor(view, start, end, number, out) {
  let pos = start;
  // Reserves n bytes inside this block and returns where they begin.
  const take = (n) => {
    if (n > end - pos) throw bad();
    pos += n;
    return pos - n;
  };
  const units = view.getUint16(take(2));
  const nameAt = take(units * 2);
  let name = '';
  for (let i = 0; i < units; i++) {
    const code = view.getUint16(nameAt + i * 2);
    if (code === 0) break;
    name += String.fromCharCode(code);
  }
  const modelAt = take(4);
  let model = '';
  for (let i = 0; i < 4; i++) model += String.fromCharCode(view.getUint8(modelAt + i));
  model = model.replace(/[ \0]+$/, '').toUpperCase();

  const channels = { CMYK: 4, RGB: 3, LAB: 3, GRAY: 1 }[model];
  if (!channels) {
    out.skipped++;
    return;
  }
  const values = [];
  for (let i = 0; i < channels; i++) values.push(view.getFloat32(take(4)));
  take(2); // color type, not used
  // LAB has no stated scale; NaN and infinity are not colors.
  if (model === 'LAB' || !values.every(Number.isFinite)) {
    out.skipped++;
    return;
  }

  const label = name || String(number);
  const v = values.map((x) => unit(x));
  const byte = (x) => Math.round(x * 255);
  if (model === 'CMYK') {
    out.add(label, fromCmyk(v[0], v[1], v[2], v[3]));
    out.approx++;
  } else if (model === 'RGB') {
    out.add(label, hexOf(byte(v[0]), byte(v[1]), byte(v[2])));
  } else {
    out.add(label, hexOf(byte(v[0]), byte(v[0]), byte(v[0])));
  }
}

/** The values of one .aco entry → '#rrggbb', or null for a color space that names another maker's ink. */
function acoColor(space, w, x, y, z, out) {
  const s16 = (v) => (v > 32767 ? v - 65536 : v);
  if (space === 0) return hexOf(w / 257, x / 257, y / 257);
  if (space === 1) return fromHsb(w / 65536, x / 65535, y / 65535);
  if (space === 2) { out.approx++; return fromCmyk(1 - w / 65535, 1 - x / 65535, 1 - y / 65535, 1 - z / 65535); }   // 0 = all of the ink
  if (space === 7) { out.approx++; return fromLab(w / 100, s16(x) / 100, s16(y) / 100); }
  // Spec gap, unverified: the specification gives the range 0…10000 and not which end is white; read as a lightness, like RGB
  if (space === 8) { const g = 255 * unit(w / 10000); return hexOf(g, g, g); }
  return null;
}
function readAco(bytes, out) {
  const r = cursor(bytes);
  const block = (version) => {
    const n = r.u16(), list = [];
    for (let i = 0; i < n; i++) {   // every record: the names come after them, and add() keeps the first MAX_COLORS
      const space = r.u16(), v = [r.u16(), r.u16(), r.u16(), r.u16()];
      const name = version === 2 ? r.utf16(r.u32()) : '';
      list.push({ space, v, name });
    }
    return list;
  };
  const first = r.u16();
  if (first !== 1 && first !== 2) throw new ColorBookError(t('colorbook.err.kind'));
  let list = block(first);
  if (first === 1 && r.left >= 4 && r.u16() === 2) list = block(2);   // the same colors again, with their names
  list.forEach(({ space, v, name }, i) => {
    const color = acoColor(space, ...v, out);
    if (color) out.add(name || String(i + 1), color); else out.skipped++;
  });
}

const lines = (text) => text.split(/\r\n|\r|\n/);
const RGB_LINE = /^\s*(\d{1,3})\s+(\d{1,3})\s+(\d{1,3})(?:\s+(.*))?$/s;   // s: a name may hold U+2028, which would otherwise make the spaces backtrack
const rgbLine = (line) => { const m = RGB_LINE.exec(line); return m && [m[1], m[2], m[3]].every((v) => +v <= 255) ? m : null; };
function readGpl(text, out) {
  const all = lines(text);
  for (let i = 1; i < all.length; i++) {
    const line = all[i];
    if (!line.trim() || /^\s*#/.test(line) || /^Columns:/i.test(line)) continue;
    const nm = /^Name:\s*(.*)$/is.exec(line);
    if (nm) { out.name = cleanName(nm[1]) || out.name; continue; }
    const m = rgbLine(line);
    if (m) out.add(m[4] || String(out.colors.length + 1), hexOf(m[1], m[2], m[3])); else out.skipped++;
  }
}
// JASC-PAL layout: https://developer.gimp.org/core/standards/
function readJasc(text, out) {
  const lines = text.split(/\r\n|\r|\n/);
  if (lines[lines.length - 1] === '') lines.pop();

  const version = (lines[1] ?? '').trim();
  if (version === '') throw bad();
  if (version !== '0100') throw new ColorBookError(t('colorbook.err.version'));
  const countText = (lines[2] ?? '').trim();
  if (!/^\d+$/.test(countText)) throw bad();
  const count = Number(countText);

  const present = Math.min(count, lines.length - 3);
  for (let i = 0; i < present; i++) {
    const parts = lines[i + 3].trim().split(/\s+/);
    if (parts.length === 3 && parts.every((p) => /^\d+$/.test(p) && Number(p) <= 255)) {
      out.add(String(i + 1), hexOf(Number(parts[0]), Number(parts[1]), Number(parts[2])));
    } else {
      out.skipped++;
    }
  }
  out.skipped += Math.min(count - present, MAX_COLORS);
}
function readRiffPal(bytes, out) {
  let at = 12;
  const d = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  while (at + 8 <= bytes.length) {
    const id = ascii(bytes, at, 4), len = d.getUint32(at + 4, true);
    if (id === 'data') {
      if (at + 12 > bytes.length) throw bad();
      const n = d.getUint16(at + 10, true);
      if (at + 12 + n * 4 > bytes.length) throw bad();
      for (let i = 0; i < n; i++) { const p = at + 12 + i * 4; out.add(String(i + 1), hexOf(bytes[p], bytes[p + 1], bytes[p + 2])); }
      return;
    }
    at += 8 + len + (len & 1);
  }
  throw bad();
}

function readAcb(text, out) {
  let root;
  try { root = parseXml(text, { maxDepth: 32 }); } catch { throw bad(); }
  if (root.name !== 'colorBook') throw new ColorBookError(t('colorbook.err.kind'));
  out.name = cleanName(textOf(kid(root, 'bookName'))) || out.name;
  const entries = [...kids(root, 'colorEntry'), ...kids(root, 'colorPage').flatMap((p) => kids(p, 'colorEntry'))];
  for (const e of entries) {
    const rgb = kid(e, 'RGB8');
    if (!rgb && kid(e, 'RGB8Encrypt')) out.encrypted++;
    const v = ['red', 'green', 'blue'].map((k) => textOf(kid(rgb, k)));
    const name = textOf(kid(e, 'colorName'));
    if (name && v.every((x) => /^\d{1,3}$/.test(x) && +x <= 255)) out.add(name, hexOf(...v)); else out.skipped++;
  }
}

/** The bytes as text: UTF-16 by its byte order mark, else what an XML declaration names, else UTF-8. */
function decodeText(bytes) {
  if (bytes[0] === 0xff && bytes[1] === 0xfe) return new TextDecoder('utf-16le').decode(bytes.subarray(2));
  if (bytes[0] === 0xfe && bytes[1] === 0xff) return new TextDecoder('utf-16be').decode(bytes.subarray(2));
  const head = ascii(bytes, 0, Math.min(200, bytes.length));
  const enc = /^(?:\u00ef\u00bb\u00bf)?\s*<\?xml[^>]*encoding\s*=\s*["']([\w.-]+)["']/.exec(head)?.[1];
  if (enc) { try { return new TextDecoder(enc).decode(bytes); } catch { /* a name this browser does not know: UTF-8 */ } }
  return new TextDecoder('utf-8').decode(bytes);
}

export function readColorBook(bytes, fileName = '') {
  if (!(bytes instanceof Uint8Array)) bytes = new Uint8Array(bytes);
  if (bytes.length > MAX_BYTES) throw new ColorBookError(t('colorbook.err.big'));
  const base = cleanName(String(fileName).replace(/^.*[\\/]/, '').replace(/\.[^.]*$/, ''));
  const seen = new Set();
  const out = {
    name: base, colors: [], skipped: 0, approx: 0, encrypted: 0,
    add(name, color) {
      const n = cleanName(name);
      const key = n + '\n' + color;   // two colors may share a name (a palette of "Untitled" entries): only the same color twice is left out
      if (!n || seen.has(key) || this.colors.length >= MAX_COLORS) { this.skipped++; return; }
      seen.add(key); this.colors.push({ name: n, color });
    },
  };
  const sig = ascii(bytes, 0, 4);
  if (sig === 'ASEF') readAse(bytes, out);
  else if (sig === 'RIFF' && ascii(bytes, 8, 4) === 'PAL ') readRiffPal(bytes, out);
  else if (/\.aco$/i.test(fileName)) readAco(bytes, out);
  else {
    const text = decodeText(bytes).replace(/^\ufeff/, '');
    if (/^GIMP Palette\b/.test(text)) readGpl(text, out);
    else if (/^JASC-PAL\b/.test(text)) readJasc(text, out);
    else if (/^\s*</.test(text)) readAcb(text, out);
    else throw new ColorBookError(t('colorbook.err.kind'));
  }
  if (!out.colors.length) throw new ColorBookError(t(out.encrypted ? 'colorbook.err.encrypted' : 'colorbook.err.empty'));
  const { add, encrypted, ...book } = out;
  book.name = cleanName(book.name.replace(/\$/g, ' ')) || t('colorbook.untitled');
  return book;
}

/** The colors whose name, or hex, holds every word of the query. */
export function searchColors(colors, query) {
  const words = String(query ?? '').toLowerCase().split(/\s+/).filter(Boolean);
  if (!words.length) return colors;
  return colors.filter((c) => { const s = c.name.toLowerCase() + ' ' + c.color; return words.every((w) => s.includes(w)); });
}

// ---------------------------------------------------------------------------------------------------------------- the books kept in this browser
/** Stored or given books, cleaned: [{ name, colors: [{ name, color }] }], one per name. */
export function cleanBooks(raw) {
  const out = [], names = new Set();
  for (const b of Array.isArray(raw) ? raw : []) {
    const name = cleanName(b?.name);
    if (!name || names.has(name) || out.length >= MAX_BOOKS) continue;
    const colors = [];
    for (const c of Array.isArray(b.colors) ? b.colors : []) {
      const [n, v] = Array.isArray(c) ? c : [c?.name, c?.color];
      if (cleanName(n) && /^#[0-9a-f]{6}$/.test(String(v)) && colors.length < MAX_COLORS) colors.push({ name: cleanName(n), color: v });
    }
    if (colors.length) { names.add(name); out.push({ name, colors }); }
  }
  return out;
}
let memory = [];           // the books as this page last saw them, newest first
const unkept = new Set();  // names of books storage did not take: they last as long as the page
/** Read the kept books again: another tab may have added or removed one. */
function refresh() {
  let kept;
  try { kept = cleanBooks(JSON.parse(localStorage.getItem(STORE_KEY) || '[]')); } catch { return; }   // storage off or damaged: what the page has
  const only = memory.filter((b) => unkept.has(b.name));
  memory = [...only, ...kept.filter((b) => !unkept.has(b.name))];
}
export function loadBooks() {
  refresh();
  return memory;
}
/** Keep the books that fit together, oldest first, so a new book never pushes a kept one out; the rest stay for this page. */
function keep() {
  const rows = [];
  let size = 2;
  unkept.clear();
  for (const b of [...memory].reverse()) {
    const row = JSON.stringify({ name: b.name, colors: b.colors.map((c) => [c.name, c.color]) });
    if (size + row.length + 1 > STORE_CHARS) { unkept.add(b.name); continue; }
    size += row.length + 1;
    rows.unshift(row);
  }
  try { localStorage.setItem(STORE_KEY, '[' + rows.join(',') + ']'); } catch { for (const b of memory) unkept.add(b.name); }
}
/** Add a book (one of the same name is replaced). → { books, kept } or { books, full: true } when there is no room for another. */
export function addBook(book) {
  refresh();
  const [b] = cleanBooks([book]);
  if (!b) return { books: memory, kept: true };
  const rest = memory.filter((x) => x.name !== b.name);
  if (rest.length >= MAX_BOOKS) return { books: memory, full: true };
  memory = [b, ...rest];
  keep();
  return { books: memory, kept: !unkept.has(b.name) };
}
export function removeBook(name) {
  refresh();
  memory = memory.filter((x) => x.name !== name);
  unkept.delete(name);
  keep();
  return memory;
}
export const resetBooksForTest = () => { memory = []; unkept.clear(); };
