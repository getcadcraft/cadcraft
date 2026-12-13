/* SPDX-License-Identifier: Apache-2.0 */
/**
 * font.js — the one text face CadCraft draws with: Helvetica metrics (Arial has the same widths).
 * The screen draws text in Helvetica/Arial and plotted PDFs use the PDF reader's built-in
 * Helvetica, so measuring with these widths lines up text boxes, wrapping, centring and plots.
 * No DOM.
 */

// Helvetica advance widths (1/1000 em) for the printable ASCII range, from its font metrics.
const HELV = [
  278, 278, 355, 556, 556, 889, 667, 191, 333, 333, 389, 584, 278, 333, 278, 278, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556,
  278, 278, 584, 584, 584, 556, 1015, 667, 667, 722, 722, 667, 611, 778, 722, 278, 500, 667, 556, 833, 722, 778, 667, 778, 722, 667,
  611, 722, 667, 944, 667, 667, 611, 278, 278, 278, 469, 556, 333, 556, 556, 500, 556, 556, 278, 556, 556, 222, 222, 500, 222, 833,
  556, 556, 556, 556, 333, 500, 278, 556, 500, 722, 500, 500, 500, 334, 260, 334, 584,
];
// Helvetica Bold's (Arial Bold has the same widths): a bold run of a formatted text is measured as it is drawn.
const HELV_BOLD = [
  278, 333, 474, 556, 556, 889, 722, 238, 333, 333, 389, 584, 278, 333, 278, 278, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556,
  333, 333, 584, 584, 584, 611, 975, 722, 722, 722, 722, 667, 611, 778, 722, 278, 556, 722, 611, 833, 722, 778, 667, 778, 722, 667,
  611, 722, 667, 944, 667, 667, 611, 333, 278, 333, 584, 556, 333, 556, 611, 556, 611, 556, 333, 611, 611, 278, 278, 556, 278, 889,
  611, 611, 611, 611, 389, 556, 333, 611, 556, 778, 556, 556, 500, 389, 280, 389, 584,
];
/** Windows-1252 codes 0x80–0x9F (the PDF's WinAnsiEncoding). */
export const CP1252 = { '€': 0x80, '‚': 0x82, 'ƒ': 0x83, '„': 0x84, '…': 0x85, '†': 0x86, '‡': 0x87, 'ˆ': 0x88, '‰': 0x89, 'Š': 0x8a, '‹': 0x8b, 'Œ': 0x8c, 'Ž': 0x8e, '‘': 0x91, '’': 0x92, '“': 0x93, '”': 0x94, '•': 0x95, '–': 0x96, '—': 0x97, '˜': 0x98, '™': 0x99, 'š': 0x9a, '›': 0x9b, 'œ': 0x9c, 'ž': 0x9e, 'Ÿ': 0x9f };
/** Widths of characters above 0x7F (by Windows-1252 code) that differ from their base letter. */
const WIDE = { 0x80: 556, 0x85: 1000, 0x89: 1000, 0x8c: 1000, 0x91: 222, 0x92: 222, 0x93: 333, 0x94: 333, 0x95: 350, 0x96: 556, 0x97: 1000, 0x99: 1000, 0x9c: 944, 0xa0: 278, 0xa1: 333, 0xa6: 260, 0xa7: 556, 0xa9: 737, 0xaa: 370, 0xab: 556, 0xac: 584, 0xad: 333, 0xae: 737, 0xb0: 400, 0xb1: 584, 0xb2: 333, 0xb3: 333, 0xb4: 333, 0xb5: 556, 0xb6: 537, 0xb7: 278, 0xb8: 333, 0xb9: 333, 0xba: 365, 0xbb: 556, 0xbc: 834, 0xbd: 834, 0xbe: 834, 0xbf: 611, 0xc6: 1000, 0xd7: 584, 0xd8: 778, 0xdf: 611, 0xe6: 889, 0xf7: 584, 0xf8: 611 };
/** Characters drawn as a close Windows-1252 one (⌀ as Ø, the true minus as a hyphen …). */
export const SUBST = { '⌀': 'Ø', '−': '-', '′': "'", '″': '"', '\t': ' ' };

/** Width of one character in 1/1000 em (bold: in the bold face). */
export function charAdvance(ch, bold = false) {
  ch = SUBST[ch] || ch;
  const code = ch.codePointAt(0), T = bold ? HELV_BOLD : HELV;
  if (code >= 32 && code < 127) return T[code - 32];
  const w = CP1252[ch] !== undefined ? WIDE[CP1252[ch]] : WIDE[code];
  if (w) return w;
  const b = ch.normalize('NFD')[0].codePointAt(0);
  if (b >= 32 && b < 127) return T[b - 32];
  return code >= 0x2e80 ? 1000 : 556;   // CJK and the like: about square
}

// ---- right-to-left scripts (1.0 ORS.17): Hebrew and Arabic-script letters are not in the Helvetica table ----
const RTL_RE = /[\u0590-\u08FF\uFB1D-\uFDFF\uFE70-\uFEFC]/;
const RTL_SPLIT = /([\u0590-\u08FF\uFB1D-\uFDFF\uFE70-\uFEFC\u200C\u200D]+(?:[ \u00A0]+[\u0590-\u08FF\uFB1D-\uFDFF\uFE70-\uFEFC\u200C\u200D]+)*)/;
const RTL_MARK = /\p{Mn}|\p{Me}|[\u200C\u200D]/u;
/** The built-in face's CSS stack (the screen's drawing font): what a right-to-left stretch is measured in when the page has a measurer. */
export const BUILTIN_STACK = 'Helvetica, Arial, "Liberation Sans", sans-serif';
/** Without a measurer (Node, a worker): marks take no room, Arabic-script letters about half an em joined, Hebrew a little more. */
function rtlGuess(part) {
  let w = 0;
  for (const ch of part) {
    const c = ch.codePointAt(0);
    if (RTL_MARK.test(ch)) continue;
    w += ch === ' ' || ch === '\u00a0' ? 278 : c >= 0x0590 && c <= 0x05FF ? 560 : (c >= 0x0660 && c <= 0x0669) || (c >= 0x06F0 && c <= 0x06F9) ? 556 : 500;
  }
  return w;
}
function advanceRtl(s, bold = false) {
  let w = 0;
  for (const part of s.split(RTL_SPLIT)) {
    if (!part) continue;
    if (RTL_RE.test(part)) { const m = measureFont ? measureFont(BUILTIN_STACK, part, bold) : null; w += m !== null && m !== undefined ? m : rtlGuess(part); }
    else for (const ch of part) w += charAdvance(ch, bold);
  }
  return w;
}

/** Width of a string in 1/1000 em (bold: set in the bold face). */
export function advance(s, bold = false) {
  if (RTL_RE.test(s)) return advanceRtl(s, bold);   // ORS.17
  let w = 0;
  for (const ch of s) w += charAdvance(ch, bold);
  return w;
}

// ---- other typefaces (0.9 FX.92: TEXTSTYLE + the MTEXT editor's font list) ----
/** The faces of the font list, by CSS generic: what a name falls back to when the computer has none of that name. */
export const FONT_LIST = Object.freeze([
  // i18n-ignore: CSS, selector, class name or search keywords: no words a person reads (words-11)
  ['Arial', 'sans-serif'], ['Calibri', 'sans-serif'], ['Verdana', 'sans-serif'], ['Tahoma', 'sans-serif'], ['Segoe UI', 'sans-serif'],
  // i18n-ignore: CSS, selector, class name or search keywords: no words a person reads (words-11)
  ['Times New Roman', 'serif'], ['Georgia', 'serif'], ['Cambria', 'serif'], ['Courier New', 'monospace'], ['Consolas', 'monospace'],
  // i18n-ignore: font family name (words-11)
  ['Comic Sans MS', 'cursive'], ['Impact', 'sans-serif'],
]);
const GENERIC = new Map(FONT_LIST);
const MONO = /^(courier|consolas|lucida console|monaco|menlo|monospace|dejavu sans mono|liberation mono)/i;
const SAME = /^(helvetica|arial|liberation sans|txt|standard|romans?|simplex|isocp\d*|iso3098\w*)$/i;   // the built-in face (SHX names are drawn by shx-text.js or as this one)

/** A font name as written in a file or typed (path, ".ttf", ".shx", quotes) → the bare family name, or null for the built-in face. */
export function fontName(name) {
  let n = String(name ?? '').trim().replace(/^.*[\\/]/, '').replace(/\.(ttf|ttc|otf|shx)$/i, '').replace(/["';{}\\|]/g, '').trim();
  if (!n || SAME.test(n)) return null;
  return n.slice(0, 80);
}
/** The CSS font-family for a font name (null → fallback: the built-in face's own stack). */
export function familyOf(name, fallback) {
  const n = fontName(name);
  if (!n) return fallback ?? null;
  const g = GENERIC.get(n) || (MONO.test(n) ? 'monospace' : 'sans-serif');
  return `"${n}", ${g}`;
}
let measureFont = null;
/** The page installs a canvas measurer (family, string, bold?) → advance in 1/1000 em; Node has none and keeps Helvetica's widths. */
export function setFontMeasure(fn) { measureFont = fn; avgCache.clear(); hereCache.clear(); }
const hereCache = new Map();
const PROBE = 'mmmmmmmmmmlliWQ@10';   // i18n-ignore: letters to measure, not words
/**
 * Is a typeface on this computer? true / false, or null where nothing can be measured (Node) and for a file's name ("swiss.ttf" is not a
 * family's name). A face that is not there is drawn in the page's own fallback, so its letters measure exactly as that fallback's, whatever
 * the fallback is: the face is there when it measures unlike at least one of three. The built-in names are always there.
 */
export function fontInstalled(name) {
  const n = fontName(name);
  if (!n) return true;
  if (!measureFont || /\.(ttf|ttc|otf|pfb)$/i.test(String(name).trim())) return null;
  const k = n.toLowerCase();
  let here = hereCache.get(k);
  if (here !== undefined) return here;
  here = null;
  for (const g of ['monospace', 'serif', 'sans-serif']) {   // i18n-ignore: CSS generic families
    const a = measureFont('"' + n + '", ' + g, PROBE), b = measureFont(g, PROBE);
    if (!(a > 0) || !(b > 0)) { here = null; break; }
    here = Math.abs(a - b) > 0.5;
    if (here) break;
  }
  hereCache.set(k, here);
  return here;
}
/** Width of a string in 1/1000 em in the named font (null / the built-in names → Helvetica's metrics); bold: in its bold face. */
export function advanceIn(name, s, bold = false) {
  const n = fontName(name);
  if (!n) return advance(s, bold);
  const w = measureFont ? measureFont(familyOf(n), s, bold) : null;
  if (w !== null && w !== undefined) return w;
  return MONO.test(n) ? 600 * [...s].length : advance(s, bold);
}

// The letters of a face's average width, as its font file gives it (OS/2 xAvgCharWidth, Windows' tmAveCharWidth): a to z and the space,
// weighted by how often English uses them, per thousand.
const AVG_WEIGHTS = { a: 64, b: 14, c: 27, d: 35, e: 100, f: 20, g: 14, h: 42, i: 63, j: 3, k: 6, l: 35, m: 20, n: 56, o: 56, p: 17, q: 4, r: 49, s: 56, t: 71, u: 31, v: 10, w: 18, x: 3, y: 18, z: 2, ' ': 166 };
const avgCache = new Map();
/**
 * A face's average letter width in 1/1000 em (Arial 441, Arial Bold 480). AutoCAD's MTEXT tracking (\T) sets every letter (T − 1) of
 * these further on (geom.js richRuns). In the page the face the computer draws is measured, bold as bold; without one, Helvetica's widths.
 */
export function avgCharOf(name, bold = false) {
  const n = fontName(name), k = (n || '') + (bold ? '|b' : '');
  let a = avgCache.get(k);
  if (a !== undefined) return a;
  a = 0;
  for (const ch in AVG_WEIGHTS) {
    const w = measureFont ? measureFont(n ? familyOf(n) : BUILTIN_STACK, ch, bold) : null;
    a += AVG_WEIGHTS[ch] * (w !== null && w !== undefined && w > 0 ? w : n && MONO.test(n) ? 600 : charAdvance(ch, bold));
  }
  a /= 1000;
  avgCache.set(k, a);
  return a;
}

let measureInk = null;
const inkCache = new Map();
const bearCache = new Map();
/**
 * The page installs a canvas measurer (family | null = the built-in face, string, bold?) → the string's ink in 1/1000 em:
 * { top: how far it rises above the baseline, l: from its start to its first ink, r: from its last ink to its end }.
 */
export function setInkMeasure(fn) { measureInk = fn; inkCache.clear(); bearCache.clear(); }
/**
 * A letter's side bearings in 1/1000 em: { l, r }, the room its face leaves before and after its ink ("1" in Arial: 109 and 183).
 * AutoCAD sets a line of a formatted text by its ink, not by this room (geom.js textLayout). Without a page: none.
 */
export function bearingsOf(name, ch, bold = false) {
  const n = fontName(name), k = (n || '') + (bold ? '|b|' : '|') + ch;
  let b = bearCache.get(k);
  if (b !== undefined) return b;
  const m = measureInk && ch && /\S/.test(ch) ? measureInk(n ? familyOf(n) : null, ch, bold) : null;
  b = m && Number.isFinite(m.l) && Number.isFinite(m.r) ? { l: m.l, r: m.r } : NO_BEARING;
  if (bearCache.size > 20000) bearCache.clear();
  bearCache.set(k, b);
  return b;
}
const NO_BEARING = Object.freeze({ l: 0, r: 0 });
const ABOVE = /[̀-̽̕̚-̈́͆͊-͌͐-͒͗͛]/;   // combining marks that sit above the letter
/** Without a page: a capital with a mark above it (Á, Ã, Ê, Ç has none above) is this many capital heights tall (Arial: 1.20 to 1.30). */
const ACCENT_RISE = 1.23;
/**
 * How far the tallest glyph of `s` rises above the baseline, as a multiple of the face's capital height; 1 unless a glyph is clearly
 * taller than a capital (an accented capital). AutoCAD sets the lines of a multi-line text by this (geom.js textLayout): a line with
 * "Á" or "Ç Ã" in it takes more room than a line without. Plain ASCII is never measured (its letters end at the capital height).
 */
export function inkRise(name, s) {
  const str = String(s ?? '');
  if (!/[^\u0000-\u007F]/.test(str)) return 1;
  const n = fontName(name), k = (n || '') + '\u0001' + str;
  let r = inkCache.get(k);
  if (r !== undefined) return r;
  r = null;
  const top = measureInk ? measureInk(n ? familyOf(n) : null, str)?.top : null;
  if (top > 0) r = top / 1000 / capOf(n);
  else { for (const ch of str) { if (ch !== ch.toLowerCase() && ABOVE.test(ch.normalize('NFD'))) { r = ACCENT_RISE; break; } } }
  if (!(r >= 1.05)) r = 1;   // overshoot of round letters, a bracket a hair taller: not a taller line
  if (inkCache.size > 20000) inkCache.clear();
  inkCache.set(k, r);
  return r;
}

/**
 * A typeface's capital height as a fraction of its size. AutoCAD sets a TrueType text so that its capitals are the text height,
 * whatever the face: Calibri's capitals are 0.632 of its size, Arial's 0.716, so a Calibri text at our one Helvetica ratio came out
 * 12 % small. In the page the face the computer really draws is measured (a missing face falls back, and so does its ratio);
 * without a page, known faces' own ratios. null / built-in names → Helvetica's 0.718.
 */
// i18n-ignore: font family names
const CAPS = { arial: 0.716, calibri: 0.632, verdana: 0.727, tahoma: 0.727, 'segoe ui': 0.7, 'times new roman': 0.662, georgia: 0.693, cambria: 0.667, 'courier new': 0.571, consolas: 0.638, impact: 0.79, 'century gothic': 0.72, 'arial narrow': 0.716 };
const capCache = new Map();
let capCanvas = null;
export function capOf(name) {
  const n = fontName(name);
  if (!n) return 0.718;
  const k = n.toLowerCase();
  let c = capCache.get(k);
  if (c !== undefined) return c;
  c = CAPS[k] ?? null;
  if (typeof document !== 'undefined') {
    try {
      if (!capCanvas) capCanvas = document.createElement('canvas').getContext('2d');
      capCanvas.font = '200px ' + familyOf(n);
      const m = capCanvas.measureText('H'), a = m.actualBoundingBoxAscent / 200;
      if (a > 0.4 && a < 0.95) c = a;
    } catch { /* no canvas: the table */ }
  }
  if (!(c > 0)) c = 0.718;
  capCache.set(k, c);
  return c;
}
