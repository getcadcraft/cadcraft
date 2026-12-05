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
/** Windows-1252 codes 0x80–0x9F (the PDF's WinAnsiEncoding). */
export const CP1252 = { '€': 0x80, '‚': 0x82, 'ƒ': 0x83, '„': 0x84, '…': 0x85, '†': 0x86, '‡': 0x87, 'ˆ': 0x88, '‰': 0x89, 'Š': 0x8a, '‹': 0x8b, 'Œ': 0x8c, 'Ž': 0x8e, '‘': 0x91, '’': 0x92, '“': 0x93, '”': 0x94, '•': 0x95, '–': 0x96, '—': 0x97, '˜': 0x98, '™': 0x99, 'š': 0x9a, '›': 0x9b, 'œ': 0x9c, 'ž': 0x9e, 'Ÿ': 0x9f };
/** Widths of characters above 0x7F (by Windows-1252 code) that differ from their base letter. */
const WIDE = { 0x80: 556, 0x85: 1000, 0x89: 1000, 0x8c: 1000, 0x91: 222, 0x92: 222, 0x93: 333, 0x94: 333, 0x95: 350, 0x96: 556, 0x97: 1000, 0x99: 1000, 0x9c: 944, 0xa0: 278, 0xa1: 333, 0xa6: 260, 0xa7: 556, 0xa9: 737, 0xaa: 370, 0xab: 556, 0xac: 584, 0xad: 333, 0xae: 737, 0xb0: 400, 0xb1: 584, 0xb2: 333, 0xb3: 333, 0xb4: 333, 0xb5: 556, 0xb6: 537, 0xb7: 278, 0xb8: 333, 0xb9: 333, 0xba: 365, 0xbb: 556, 0xbc: 834, 0xbd: 834, 0xbe: 834, 0xbf: 611, 0xc6: 1000, 0xd7: 584, 0xd8: 778, 0xdf: 611, 0xe6: 889, 0xf7: 584, 0xf8: 611 };
/** Characters drawn as a close Windows-1252 one (⌀ as Ø, the true minus as a hyphen …). */
export const SUBST = { '⌀': 'Ø', '−': '-', '′': "'", '″': '"', '\t': ' ' };

/** Width of one character in 1/1000 em. */
export function charAdvance(ch) {
  ch = SUBST[ch] || ch;
  const code = ch.codePointAt(0);
  if (code >= 32 && code < 127) return HELV[code - 32];
  const w = CP1252[ch] !== undefined ? WIDE[CP1252[ch]] : WIDE[code];
  if (w) return w;
  const b = ch.normalize('NFD')[0].codePointAt(0);
  if (b >= 32 && b < 127) return HELV[b - 32];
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
function advanceRtl(s) {
  let w = 0;
  for (const part of s.split(RTL_SPLIT)) {
    if (!part) continue;
    if (RTL_RE.test(part)) { const m = measureFont ? measureFont(BUILTIN_STACK, part) : null; w += m !== null && m !== undefined ? m : rtlGuess(part); }
    else for (const ch of part) w += charAdvance(ch);
  }
  return w;
}

/** Width of a string in 1/1000 em. */
export function advance(s) {
  if (RTL_RE.test(s)) return advanceRtl(s);   // ORS.17
  let w = 0;
  for (const ch of s) w += charAdvance(ch);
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
/** The page installs a canvas measurer (family, string) → advance in 1/1000 em; Node has none and keeps Helvetica's widths. */
export function setFontMeasure(fn) { measureFont = fn; }
/** Width of a string in 1/1000 em in the named font (null / the built-in names → Helvetica's metrics). */
export function advanceIn(name, s) {
  const n = fontName(name);
  if (!n) return advance(s);
  const w = measureFont ? measureFont(familyOf(n), s) : null;
  if (w !== null && w !== undefined) return w;
  return MONO.test(n) ? 600 * [...s].length : advance(s);
}

/**
 * A typeface's capital height as a fraction of its size. AutoCAD sets a TrueType text so that its capitals are the text height,
 * whatever the face: Calibri's capitals are 0.632 of its size, Arial's 0.716, so a Calibri text at our one Helvetica ratio came out
 * 12 % small. In the page the face the computer really draws is measured (a missing face falls back, and so does its ratio);
 * without a page, known faces' own ratios. null / built-in names → Helvetica's 0.718.
 */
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
