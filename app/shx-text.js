/* SPDX-License-Identifier: Apache-2.0 */
/* i18n-ignore-file — hooks; the words a person reads are in shx-cmd.js and the Problems source. */
/**
 * shx-text.js — draws text in the SHX fonts you loaded (0.8 D8.7), as AutoCAD draws it. Importing this module installs the hooks:
 *   walk.js   the parts of a text that are in a loaded font come out as line strokes (screen, plot, PDF, DWF all go through walk):
 *             vector text with the height, width factor and oblique angle of the style and of the run, at the text's place and rotation
 *   geom.js   the width of such a run is the font's own advance, so alignment, boxes, wrapping and picking agree with what is drawn
 *
 * A text is drawn run by run. A run's font is the one its inline code names (\Fdim|c0; a shape font's file, \fArial|b0|i0; a typeface),
 * else the font of the text's style. Which font that is, as AutoCAD decides it (checked on AutoCAD 2027, FONTALT = simplex.shx):
 *   a shape font that is loaded            that font
 *   a shape font that is not loaded        the alternate font (FONTALT: simplex.shx), when you loaded it
 *   a typeface this computer has           the typeface itself (the canvas draws it)
 *   a typeface this computer does not have the alternate font too: a label typed in CordiaUPC is drawn in simplex strokes
 * With no fonts loaded (or without simplex.shx for the last three) nothing changes: the text is drawn in the built-in face as before.
 * A character the font lacks is its question mark. Colours, heights (\H), widths (\W), tracking (\T), the oblique angle (\Q), stacked
 * fractions, underline, overline and strike-through are drawn as strokes with the run; runs in a typeface stay with the canvas.
 *
 *   LIB            the ShxLibrary (IndexedDB behind it in the browser)
 *   useDoc(doc)    the drawing the measurer reads styles from (cadcraft.js: the current one)
 *   styleFont(doc, e) → { font, big, reverse, name } | null     the font the text's own style is drawn in
 *   fontFor(name, how) → the same for a font's name; how: 'F' a shape font's file (\F), 'f' a typeface (\f), 'S' a style's font
 *   missingFonts(doc) → [{ font, styles: [name], texts }]  styles that name a .shx font that is not loaded and are used by a text
 */
import { ShxLibrary, idbStore, fontKey } from './shx-lib.js';
import { charGlyph, charAdvance, glyphStrokes } from './shx.js';
import { setLtShapeSource } from './linetypes.js';
import { setShxHook } from './walk.js';
import { setTextMeasure, setRunFace, resetTextLayouts, textLayout, lineLeft, shxTrack, STACK_SCALE } from './geom.js';
import { plainVisual } from './bidi-text.js';   // ORS.17: right-to-left text in a Unicode SHX font
import { fontInstalled } from './font.js';
import { runColor, UNDERLINE_DROP } from './mtext-draw.js';

export const LIB = new ShxLibrary(null);
let activeDoc = null;
export const useDoc = (doc) => { activeDoc = doc; };

/** Start keeping fonts in the browser (cadcraft.js, once). */
export async function keepFonts() {
  const store = idbStore();
  if (!store) return LIB;
  LIB.store = store;
  await LIB.init();
  return LIB;
}

/** AutoCAD's FONTALT as it is installed: the font drawn in place of one that is not there. */
export const FONT_ALT = 'simplex.shx';
const ALT_KEY = 'cadcraft.fontalt';
const readAlt = () => { try { return (typeof localStorage !== 'undefined' && localStorage.getItem(ALT_KEY)) || FONT_ALT; } catch { return FONT_ALT; } };
let fontAlt = readAlt();
/** FONTALT now: a shape font (simplex.shx, drawn in its strokes when loaded) or a typeface (Arial: a missing font is drawn in the canvas's
 *  own face, Arial on Windows, never in strokes). Kept for this browser / Studio, as AutoCAD keeps it per user, not per drawing. */
export const getFontAlt = () => fontAlt;
export function setFontAlt(v) {
  const n = String(v ?? '').trim() || FONT_ALT;
  fontAlt = n;
  try { if (typeof localStorage !== 'undefined') { if (n === FONT_ALT) localStorage.removeItem(ALT_KEY); else localStorage.setItem(ALT_KEY, n); } } catch { /* this session keeps it */ }
  LIB.changed();   // as a font loaded or removed: faces found again, text measured and drawn again
  return fontAlt;
}
/** Is this the name of a shape font (romans.shx, or romans as a style often names it) rather than a typeface's? */
export const isShapeFont = (name) => SHX_FILE.test(name) || STROKE_NAMES.has(fontKey(name));
/** Is the alternate a shape font (its strokes replace a missing font) rather than a typeface? */
const altIsShx = () => isShapeFont(fontAlt);
// The shape fonts drawing programs come with, as a style often names them: with no ".shx".
const STROKE_NAMES = new Set(['txt', 'monotxt', 'simplex', 'complex', 'italic', 'italicc', 'italict', 'romans', 'romanc', 'romand', 'romant', 'scripts', 'scriptc', 'greeks', 'greekc', 'gothice', 'gothicg', 'gothici', 'iso', 'isocp', 'isocp2', 'isocp3', 'isoct', 'isoct2', 'isoct3', 'syastro', 'symap', 'symath', 'symeteo', 'symusic', 'dim']);
const OTHER_FILE = /\.(ttf|ttc|otf|pfb|pfa)$/i, SHX_FILE = /\.shx$/i;

let named = new Map();          // how + name → face | null, until a font is loaded or removed
let faces = new WeakMap();      // a library item → Map(big font's key → face)
let ofStyle = new WeakMap();    // a style → face | null
LIB.onChange(() => { named = new Map(); faces = new WeakMap(); ofStyle = new WeakMap(); resetTextLayouts(); });

/** A font as the layout and the strokes use it. adv(str): the string's width in text heights (the font's capitals 1 high). */
function faceOf(it, bigName = null) {
  if (!it) return null;
  const big = bigName ? LIB.get(bigName) : null, bk = big ? fontKey(bigName) : '';
  let m = faces.get(it);
  if (!m) faces.set(it, m = new Map());
  let f = m.get(bk);
  if (!f) {
    const o = big ? { fallback: big } : {};
    const inks = new Map();
    const ink = (ch) => {   // a character's ink in text heights: the room before it and after it, and how far it rises above the baseline
      let k = inks.get(ch);
      if (k) return k;
      const c = /\S/.test(ch) ? charGlyph(it.font, ch, o) : null;
      let x0 = Infinity, x1 = -Infinity, top = 0;
      if (c) for (const s of c.g.strokes) for (let i = 0; i < s.length; i += 2) { if (s[i] < x0) x0 = s[i]; if (s[i] > x1) x1 = s[i]; if (s[i + 1] > top) top = s[i + 1]; }
      k = x0 <= x1 ? { l: x0 * c.k, r: (c.g.endX - x1) * c.k, top: top * c.k } : { l: 0, r: 0, top: 0 };
      inks.set(ch, k);
      return k;
    };
    f = {
      font: it.font, big, reverse: it.reverse, name: it.key, o,
      adv: (str) => { let w = 0; for (const ch of String(str)) w += charAdvance(it.font, ch, o); return w; },
      /** [the room before the first letter's ink, the room after the last letter's]; a blank end has none. */
      ends: (str) => { const cs = [...String(str)]; return cs.length ? [ink(cs[0]).l, ink(cs[cs.length - 1]).r] : [0, 0]; },
      /** How far the tallest letter rises, in capitals (1 unless one is clearly taller: a bracket, an accented capital). */
      rise: (str) => { let t = 1; for (const ch of String(str)) { const v = ink(ch).top; if (v > t) t = v; } return t >= 1.05 ? t : 1; },
    };
    m.set(bk, f);
  }
  return f;
}

export function fontFor(name, how = 'S') {
  const raw = String(name ?? '').trim();
  if (!raw || !LIB.items.size) return null;
  const k = how + raw.toLowerCase();
  let f = named.get(k);
  if (f !== undefined) return f;
  const alt = () => (altIsShx() ? LIB.item(fontAlt) : null);   // a typeface as FONTALT: the canvas's face, no strokes
  let it = null;
  if (OTHER_FILE.test(raw)) it = null;   // a typeface's file: its family is not in its name, so whether it is here is not known
  else if (how === 'f' && !SHX_FILE.test(raw)) it = fontInstalled(raw) === false ? alt() : null;
  else if (!(it = LIB.item(raw))) {
    // not loaded. A file's name with no ".shx" (\Farial|c0;) is the typeface of that name when the computer has one: AutoCAD draws Arial.
    const here = SHX_FILE.test(raw) || STROKE_NAMES.has(fontKey(raw)) ? false : fontInstalled(raw);
    it = here === false || (how === 'F' && here === null) ? alt() : null;
  }
  f = faceOf(it);
  named.set(k, f);
  return f;
}

export function styleFont(doc, e) {
  const st = doc?.textStyles?.get(e.style || 'Standard');
  if (!st || !st.font || !LIB.items.size) return null;
  let f = ofStyle.get(st);
  if (f === undefined) { const one = fontFor(st.font, 'S'); f = one && st.big ? faceOf(LIB.item(one.name), st.big) : one; ofStyle.set(st, f); }
  return f;
}

setRunFace((e, st) => {
  if (!LIB.items.size || !e || typeof e !== 'object') return null;
  if (st && st.font) return fontFor(st.font, st.shx ? 'F' : 'f');
  return activeDoc ? styleFont(activeDoc, e) : null;
});

// a complex linetype's shape (linetypes.js): from the shape file it names, when that file is loaded
setLtShapeSource((file, n) => { const font = LIB.get(file); const g = font ? glyphStrokes(font, n) : null; return g && g.strokes.length ? g.strokes : null; });

setTextMeasure((s, e) => {
  const f = activeDoc && e && typeof e === 'object' ? styleFont(activeDoc, e) : null;
  return f ? f.adv(s) * e.h * (e.wf || 1) : null;
});

/**
 * One string's strokes as line primitives. (x, y): where it starts on its baseline, in the text's own frame; `size` the capitals' height,
 * `wf` the width factor, `tan` the lean, `track` the advance's factor (\T); `fr` = the text's frame { x, y, co, si }. → where it ends.
 */
function strokesOf(out, f, str, x, y, size, wf, tan, track, fr) {
  const chars = [...str];
  if (f.reverse) chars.reverse();
  for (const ch of chars) {
    const c = charGlyph(f.font, ch, f.o);
    if (!c) { x += charAdvance(f.font, ch, f.o) * size * wf * track; continue; }
    const k = c.k * size;
    for (const s of c.g.strokes) {
      let px = 0, py = 0;
      for (let i = 0; i < s.length; i += 2) {
        const gy = s[i + 1] * k, lx = x + (s[i] * k + gy * tan) * wf, ly = y + gy;
        const X = fr.x + lx * fr.co - ly * fr.si, Y = fr.y + lx * fr.si + ly * fr.co;
        if (i) out.push({ k: 'L', x1: px, y1: py, x2: X, y2: Y });
        px = X; py = Y;
      }
    }
    x += c.g.endX * k * wf * track;
  }
  return x;
}
function rule(out, x, y, w, fr) {
  const a = (lx) => ({ x: fr.x + lx * fr.co - y * fr.si, y: fr.y + lx * fr.si + y * fr.co }), p = a(x), q = a(x + w);
  out.push({ k: 'L', x1: p.x, y1: p.y, x2: q.x, y2: q.y });
}

// A text some of whose runs are strokes and some the canvas': the copy the canvas draws, marked so that it leaves the stroke runs out
// (mtext-draw.js, plot.js, dwf.js). One copy per text, so its layout stays kept (geom.js textLayout).
const rests = new WeakMap();
function restOf(te) {
  let r = rests.get(te);
  if (!r) rests.set(te, r = { ...te, shxDone: true });
  return r;
}

setShxHook((doc, te, color) => {
  if (!LIB.items.size) return null;
  const lay = textLayout(te);
  const fr = { x: te.x, y: te.y, co: Math.cos(te.rot || 0), si: Math.sin(te.rot || 0) };
  const wf = te.wf || 1, lean = Math.tan(te.obl || 0);
  if (!lay.runs) {
    const f = styleFont(doc, te);
    if (!f) return null;
    const prims = [];
    lay.lines.forEach((line, i) => {
      if (!line) return;
      // ORS.17: ordered and joined for a font that holds the letters at their Unicode places; a font marked Reverse (letters already shaped, drawn backwards) keeps its own rule
      const vis = lay.rtl && !f.reverse ? plainVisual(line, lay.rtl[i], (cp) => f.font.shapes.has(cp) || !!(f.big && f.big.shapes.has(cp))) : line;
      strokesOf(prims, f, vis, lineLeft(lay, i, te), lay.baselines[i], te.h, wf, lean, 1, fr);
    });
    return { parts: [{ color: null, prims }], rest: null };
  }
  const byColor = new Map();
  let strokes = false, canvas = false;
  lay.runs.forEach((rs, i) => {
    const x0 = lineLeft(lay, i, te), y = lay.baselines[i];
    for (const r of rs) {
      const f = r.shx;
      if (!f) { if (!r.tab && /\S/.test(r.text)) canvas = true; continue; }
      strokes = true;
      const st = r.st || {}, col = runColor(st, color, 'ink');
      let out = byColor.get(col);
      if (!out) byColor.set(col, out = []);
      const size = te.h * r.hf, x = x0 + r.x, tan = st.obl !== null && st.obl !== undefined ? Math.tan(st.obl * Math.PI / 180) : lean;
      if (r.stack) {
        // a stacked fraction: both parts at STACK_SCALE of the run's height, centred over each other about a bar a third of the way up
        const s2 = size * STACK_SCALE, bar = y + 0.36 * size, wOf = (str) => f.adv(str) * s2 * wf;
        strokesOf(out, f, r.stack.num, x + (r.w - wOf(r.stack.num)) / 2, bar + 0.12 * size, s2, wf, tan, 1, fr);
        strokesOf(out, f, r.stack.den, x + (r.w - wOf(r.stack.den)) / 2, bar - 0.12 * size - s2, s2, wf, tan, 1, fr);
        if (r.stack.sep !== '^') rule(out, x, bar, r.w, fr);
        continue;
      }
      const str = lay.rtl && r.level % 2 && !f.reverse ? plainVisual(r.text, true, (cp) => f.font.shapes.has(cp)) : r.text;
      strokesOf(out, f, str, x, y, size, wf * (st.w || 1), tan, shxTrack(st), fr);
      if (st.u) rule(out, x, y - UNDERLINE_DROP * size, r.w, fr);
      if (st.o) rule(out, x, y + 1.16 * size, r.w, fr);
      if (st.k) rule(out, x, y + 0.36 * size, r.w, fr);
    }
  });
  if (!strokes) return null;
  return { parts: [...byColor].map(([c, prims]) => ({ color: c, prims })), rest: canvas ? restOf(te) : null };
});

/** Styles that name a .shx font which is not loaded, with how many texts use each (for the Problems note and SHXFONTS). */
export function missingFonts(doc) {
  const used = new Map();
  const count = (e) => { if (e.type === 'text') used.set(e.style || 'Standard', (used.get(e.style || 'Standard') || 0) + 1); };
  for (const e of doc.all()) count(e);
  for (const b of doc.blocks.values()) for (const e of b.entities || []) count(e);
  const out = new Map();
  for (const [style, st] of doc.textStyles || []) {
    for (const name of [st.font, st.big]) {
      if (!name || !/\.shx$/i.test(String(name).trim()) || LIB.has(name) || !used.has(style)) continue;
      const k = String(name).trim().toLowerCase(), rec = out.get(k) || { font: String(name).trim(), styles: [], texts: 0 };
      rec.styles.push(style); rec.texts += used.get(style);
      out.set(k, rec);
    }
  }
  return [...out.values()];
}
