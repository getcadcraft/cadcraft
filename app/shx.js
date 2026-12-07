/* SPDX-License-Identifier: Apache-2.0 */
/* i18n-ignore-file — format names and byte codes; the messages a person reads are in shx-cmd.js. */
/**
 * shx.js — compiled shape fonts (.shx) read as strokes (0.8 D8.7). DOM-free, import-free.
 *
 * Built from the published description of the shape-file format (the makers' documentation of shape definitions: the byte codes
 * and the 16 vector directions). The repo's tests run on SHX fonts made for this purpose (tools/cadcraft-test/make-shx-fonts.mjs).
 * The container (the three headers, the index of a big font, what a unifont's count counts) and the code that follows 0E were then
 * checked on the fonts a person has on their own computer, read there and never copied: no font of another program is in the repo.
 *
 *   parseShx(bytes)            → font { kind: 'shapes' | 'unifont' | 'bigfont', name, above, below, modes, shapes: Map(code → bytes) }
 *                                (throws ShxError for a file that is not one, is cut off, or lies about its sizes)
 *   glyphStrokes(font, code)   → { strokes: [[x, y, x, y …], …], endX, endY } in the font's own units, from (0, 0); null when the font
 *                                has no such code
 *   charGlyph(font, ch, o)     → { g, k } | null: the glyph a character is drawn with and its scale for capitals 1 high (kept per font and
 *                                character); a character the font lacks is its "?", as the other program draws it
 *   textStrokes(font, text, h, o) → { strokes, advance, missing } the text's strokes from its start point on the baseline, in drawing
 *                                units for capitals h high; o = { codeOf, reverse, fallback (a font for codes this one lacks) }
 *   textAdvance(font, text, h, o) → the width alone (no strokes are made)
 *
 * Shape byte codes: 0 end · 1 pen down · 2 pen up · 3 / 4 divide / multiply the scale by the next byte · 5 / 6 push / pop the
 * position · 7 draw another shape (one byte; two in a unifont, the high byte first) · 8 one displacement (dx, dy) · 9 displacements until (0, 0) ·
 * 0A octant arc · 0B fractional arc · 0C bulge arc · 0D bulge arcs until (0, 0) · 0E the next code, with its operands, is for
 * vertical text only · 10–FF a vector: length in the high nibble, one of 16 directions in the low.
 */

export class ShxError extends Error {}

const u16 = (b, p) => b[p] | (b[p + 1] << 8);
const u32 = (b, p) => (b[p] | (b[p + 1] << 8) | (b[p + 2] << 16) | (b[p + 3] << 24)) >>> 0;
const MAX_SHAPES = 70000, MAX_OPS = 200000, MAX_DEPTH = 8;

function cstr(b, p, end) {
  let q = p;
  while (q < end && b[q] !== 0) q++;
  if (q >= end) throw new ShxError('a shape name has no end');
  let s = '';
  for (let i = p; i < q; i++) s += String.fromCharCode(b[i]);
  return { s, next: q + 1 };
}

export function parseShx(input) {
  const b = input instanceof Uint8Array ? input : new Uint8Array(input);
  const m = /^AutoCAD-86 (shapes|unifont|bigfont) 1\.[01]\r\n\x1a/.exec(String.fromCharCode(...b.subarray(0, 40)));
  if (!m) throw new ShxError('not a compiled shape font');
  const kind = m[1];
  let p = m[0].length;
  const shapes = new Map();
  const need = (n) => { if (p + n > b.length) throw new ShxError('the file is cut off'); };
  const font = { kind, name: '', above: 0, below: 0, modes: 0, shapes };
  const header = (data) => {   // shape 0: the font's name, then above, below, modes (an extended big font: height, 0, modes, width)
    const { s, next } = cstr(data, 0, data.length);
    font.name = s;
    font.above = data[next] ?? 0; font.below = data[next + 1] ?? 0; font.modes = data[next + 2] ?? 0;
    if (kind === 'bigfont' && data.length - next >= 5) { font.below = 0; font.width = data[next + 3] ?? 0; }
  };
  if (kind === 'shapes') {
    need(6);
    const count = u16(b, p + 4);
    p += 6;
    if (count > MAX_SHAPES) throw new ShxError('too many shapes');
    need(count * 4);
    const index = [];
    for (let i = 0; i < count; i++, p += 4) index.push([u16(b, p), u16(b, p + 2)]);
    for (const [code, len] of index) {
      need(len);
      const data = b.subarray(p, p + len);
      p += len;
      if (code === 0) header(data); else shapes.set(code, data);
    }
  } else if (kind === 'unifont') {
    need(6);
    const count = u32(b, p), hl = u16(b, p + 4);
    p += 6;
    if (count > MAX_SHAPES) throw new ShxError('too many shapes');
    need(hl);
    header(b.subarray(p, p + hl));
    p += hl;
    // the count is the description and the shapes together in the fonts the drawing programs come with, the shapes alone in others:
    // read up to the count, or to the end of the file when that comes first
    for (let i = 0; i < count && p + 4 <= b.length; i++) {
      const code = u16(b, p), len = u16(b, p + 2);
      p += 4;
      need(len);
      shapes.set(code, b.subarray(p, p + len));
      p += len;
    }
  } else {
    // a big font: the size of one index entry, how many entries, how many ranges of lead bytes; the ranges (first and last, two bytes
    // each); the index (code, length, where in the file — an unused entry is all zeros); then the shapes
    need(6);
    const count = u16(b, p + 2), ranges = u16(b, p + 4);
    p += 6;
    if (count > MAX_SHAPES) throw new ShxError('too many shapes');
    need(ranges * 4 + count * 8);
    font.ranges = [];
    for (let i = 0; i < ranges; i++, p += 4) font.ranges.push([u16(b, p), u16(b, p + 2)]);
    const index = [];
    for (let i = 0; i < count; i++, p += 8) index.push([u16(b, p), u16(b, p + 2), u32(b, p + 4)]);
    for (const [code, len, off] of index) {
      if (!len && !off) continue;
      if (off + len > b.length) throw new ShxError('a shape lies past the end of the file');
      const data = b.subarray(off, off + len);
      if (code === 0) header(data); else shapes.set(code, data);
    }
  }
  if (!shapes.size) throw new ShxError('the font has no shapes');
  font.cache = new Map();
  font.chars = new Map();
  return font;
}

// the 16 vector directions: unit steps, two of them half steps (the published table)
const DIRS = [[1, 0], [1, 0.5], [1, 1], [0.5, 1], [0, 1], [-0.5, 1], [-1, 1], [-1, 0.5], [-1, 0], [-1, -0.5], [-1, -1], [-0.5, -1], [0, -1], [0.5, -1], [1, -1], [1, -0.5]];
const sb = (v) => (v > 127 ? v - 256 : v);
const ARC_STEP = Math.PI / 12;   // 15° per chord: an octant is three chords, a letter's bowl 24

/** How many bytes follow the code at i (its operands): the code after 0E is left out whole. */
function operands(font, bytes, i) {
  const c = bytes[i];
  if (c === undefined || c >= 0x10) return 0;
  const pairs = (step) => { let n = 0; while (i + 2 + n < bytes.length && (bytes[i + 1 + n] || bytes[i + 2 + n])) n += step; return n + 2; };
  switch (c) {
    case 3: case 4: return 1;
    case 7: return font.kind === 'unifont' ? 2 : font.kind === 'bigfont' && bytes[i + 1] === 0 ? 7 : 1;
    case 8: case 0x0a: return 2;
    case 0x0b: return 5;
    case 0x0c: return 3;
    case 9: return pairs(2);
    case 0x0d: return pairs(3);
    default: return 0;
  }
}

/** Run one shape's byte code → strokes. */
function run(font, data, st, depth) {
  const wide = font.kind === 'unifont', big = font.kind === 'bigfont';
  const bytes = data;
  let i = 0;
  // the name comes first in every shape
  while (i < bytes.length && bytes[i] !== 0) i++;
  i++;
  const put = (x, y) => {
    if (!st.down) return;
    if (!st.cur) { st.cur = [st.x, st.y]; st.strokes.push(st.cur); }
    st.cur.push(x, y);
  };
  const move = (dx, dy) => {
    const nx = st.x + dx * st.mul / st.div, ny = st.y + dy * st.mul / st.div;
    if (st.down) { if (!st.cur) { st.cur = [st.x, st.y]; st.strokes.push(st.cur); } st.cur.push(nx, ny); } else st.cur = null;
    st.x = nx; st.y = ny;
  };
  const arc = (cx, cy, r, a0, a1) => {   // a1 − a0 signed; the pen ends on the arc
    const n = Math.max(2, Math.ceil(Math.abs(a1 - a0) / ARC_STEP));
    for (let k = 1; k <= n; k++) { const a = a0 + (a1 - a0) * k / n; const x = cx + r * Math.cos(a), y = cy + r * Math.sin(a); if (st.down) put(x, y); st.x = x; st.y = y; }
    if (!st.down) st.cur = null;
  };
  const bulge = (dx, dy, bl) => {
    const x0 = st.x, y0 = st.y, x1 = x0 + dx * st.mul / st.div, y1 = y0 + dy * st.mul / st.div;
    if (!bl) { move(dx, dy); return; }
    const chord = Math.hypot(x1 - x0, y1 - y0);
    if (chord === 0) return;
    const th = 4 * Math.atan(bl), r = chord / (2 * Math.sin(Math.abs(th) / 2));
    const mx = (x0 + x1) / 2, my = (y0 + y1) / 2, hh = r * Math.cos(th / 2) * Math.sign(bl);   // the centre lies this far to the left of the chord (to the right for a clockwise arc)
    const cx = mx - (y1 - y0) / chord * hh, cy = my + (x1 - x0) / chord * hh;
    const a0 = Math.atan2(y0 - cy, x0 - cx);
    arc(cx, cy, r, a0, a0 + th);
    st.x = x1; st.y = y1;
  };
  for (; i < bytes.length;) {
    if (++st.ops > MAX_OPS) throw new ShxError('a shape runs too long');
    const c = bytes[i++];
    if (c === 0) return;
    if (c >= 0x10) { const len = c >> 4, d = DIRS[c & 15]; move(d[0] * len, d[1] * len); continue; }
    switch (c) {
      case 1: st.down = true; break;
      case 2: st.down = false; st.cur = null; break;
      case 3: { const v = bytes[i++]; if (!v) throw new ShxError('a shape divides the scale by 0'); st.div *= v; break; }
      case 4: st.mul *= bytes[i++] ?? 1; break;
      case 5: if (st.stack.length > 4) throw new ShxError('the position stack overflows'); st.stack.push([st.x, st.y]); break;
      case 6: { const q = st.stack.pop(); if (q) { st.x = q[0]; st.y = q[1]; st.cur = null; } break; }
      case 7: {
        if (big && bytes[i] === 0) {
          // an extended big font: another shape set in a box of its own (a two-byte number, the box's corner, its width and height)
          const code = (bytes[i + 1] << 8) | bytes[i + 2], ox = bytes[i + 3] ?? 0, oy = bytes[i + 4] ?? 0, w = bytes[i + 5] ?? 0, h = bytes[i + 6] ?? 0;
          i += 7;
          const sub = font.shapes.get(code);
          if (sub && depth < MAX_DEPTH) {
            const s2 = { x: 0, y: 0, mul: 1, div: 1, down: true, cur: null, strokes: [], stack: [], ops: st.ops };
            run(font, sub, s2, depth + 1);
            st.ops = s2.ops;
            const kx = st.mul / st.div * (font.width > 0 ? w / font.width : 1), ky = st.mul / st.div * (font.above > 0 ? h / font.above : 1);
            const bx = st.x + ox * st.mul / st.div, by = st.y + oy * st.mul / st.div;
            for (const s of s2.strokes) { const o = new Array(s.length); for (let k = 0; k < s.length; k += 2) { o[k] = bx + s[k] * kx; o[k + 1] = by + s[k + 1] * ky; } st.strokes.push(o); }
            st.cur = null;
          }
          break;
        }
        const code = wide ? (bytes[i] << 8) | bytes[i + 1] : bytes[i];   // a unifont's number: the high byte first
        i += wide ? 2 : 1;
        const sub = font.shapes.get(code);
        if (sub && depth < MAX_DEPTH) { const keep = [st.mul, st.div]; run(font, sub, st, depth + 1); [st.mul, st.div] = keep; }
        break;
      }
      case 8: move(sb(bytes[i]), sb(bytes[i + 1])); i += 2; break;
      case 9: for (;;) { if (i + 1 >= bytes.length) break; const dx = sb(bytes[i]), dy = sb(bytes[i + 1]); i += 2; if (!dx && !dy) break; move(dx, dy); if (++st.ops > MAX_OPS) throw new ShxError('a shape runs too long'); } break;
      case 0x0a: {
        const r = (bytes[i] ?? 0) * st.mul / st.div, o = bytes[i + 1] ?? 0;
        i += 2;
        const cw = (o & 0x80) !== 0, s0 = (o >> 4) & 7, span = (o & 7) || 8;
        const a0 = s0 * Math.PI / 4, a1 = a0 + (cw ? -1 : 1) * span * Math.PI / 4;
        arc(st.x - r * Math.cos(a0), st.y - r * Math.sin(a0), r, a0, a1);
        break;
      }
      case 0x0b: {
        // a fractional arc starts `so`/256 of an octant past its start octant and ends `eo`/256 of an octant past the last octant
        // boundary it crosses; the count is the octants it touches, a part octant at the end being one of them (55° to 95°: octant 1, 2)
        const so = bytes[i] ?? 0, eo = bytes[i + 1] ?? 0, r = (((bytes[i + 2] ?? 0) << 8) | (bytes[i + 3] ?? 0)) * st.mul / st.div, o = bytes[i + 4] ?? 0;
        i += 5;
        const cw = (o & 0x80) !== 0, s0 = (o >> 4) & 7, span = ((o & 7) || 8) - (eo ? 1 : 0), sg = cw ? -1 : 1;
        const a0 = (s0 + sg * so / 256) * Math.PI / 4, a1 = (s0 + sg * (span + eo / 256)) * Math.PI / 4;
        arc(st.x - r * Math.cos(a0), st.y - r * Math.sin(a0), r, a0, a1);
        break;
      }
      case 0x0c: bulge(sb(bytes[i]), sb(bytes[i + 1]), sb(bytes[i + 2]) / 127); i += 3; break;
      case 0x0d: for (;;) { if (i + 1 >= bytes.length) break; const dx = sb(bytes[i]), dy = sb(bytes[i + 1]); i += 2; if (!dx && !dy) break; bulge(dx, dy, sb(bytes[i++] ?? 0) / 127); if (++st.ops > MAX_OPS) throw new ShxError('a shape runs too long'); } break;
      case 0x0e: i += 1 + operands(font, bytes, i); break;   // the next code is for vertical text: left out, with all its operands
      default: break;   // 0x0F and anything unknown: skipped
    }
  }
}

export function glyphStrokes(font, code) {
  if (font.cache.has(code)) return font.cache.get(code);
  const data = font.shapes.get(code);
  let g = null;
  if (data) {
    const st = { x: 0, y: 0, mul: 1, div: 1, down: true, cur: null, strokes: [], stack: [], ops: 0 };
    try { run(font, data, st, 0); g = { strokes: st.strokes.filter((s) => s.length >= 4), endX: st.x, endY: st.y }; } catch (e) { if (!(e instanceof ShxError)) throw e; g = { strokes: [], endX: 0, endY: 0, bad: e.message }; }
  }
  font.cache.set(code, g);
  return g;
}

/**
 * A character → the font's code: the code point when the font has it; else a Windows-1252 code for the characters above 0x7F; else the
 * place an old 8-bit font keeps a sign at (degree 127, plus-minus 128, diameter 129: what %%d, %%p and %%c draw in such a font).
 */
const CP1252_BACK = { 0x20ac: 0x80, 0x201a: 0x82, 0x0192: 0x83, 0x201e: 0x84, 0x2026: 0x85, 0x2020: 0x86, 0x2021: 0x87, 0x02c6: 0x88, 0x2030: 0x89, 0x0160: 0x8a, 0x2039: 0x8b, 0x0152: 0x8c, 0x017d: 0x8e, 0x2018: 0x91, 0x2019: 0x92, 0x201c: 0x93, 0x201d: 0x94, 0x2022: 0x95, 0x2013: 0x96, 0x2014: 0x97, 0x02dc: 0x98, 0x2122: 0x99, 0x0161: 0x9a, 0x203a: 0x9b, 0x0153: 0x9c, 0x017e: 0x9e, 0x0178: 0x9f };
const OTHER_PLACE = { 0xb0: [127], 0xb1: [128], 0x2300: [0x2205, 129], 0x2205: [0x2300, 129], 0xa0: [32], 0x2212: [45] };
export const defaultCode = (font, ch) => {
  const cp = ch.codePointAt(0);
  if (font.shapes.has(cp)) return cp;
  const w = CP1252_BACK[cp];
  if (w !== undefined && font.shapes.has(w)) return w;
  for (const c of OTHER_PLACE[cp] || []) if (font.shapes.has(c)) return c;
  return cp;
};

/** The glyph for a character: this font, else the fallback font (a big font), else none. */
function pick(font, ch, o) {
  const codeOf = o.codeOf || defaultCode;
  let g = glyphStrokes(font, codeOf(font, ch));
  if (g) return { g, font };
  if (o.fallback) { g = glyphStrokes(o.fallback, codeOf(o.fallback, ch)); if (g) return { g, font: o.fallback }; }
  return null;
}

const scaleOf = (font) => 1 / (font.above > 0 ? font.above : 1);
/**
 * The glyph a character is drawn with: { g, k } — its strokes in font units and the scale that makes the font's capitals 1 high — or
 * null. A blank is the font's own space; a character neither the font nor its big font has is drawn as the font's question mark, as
 * AutoCAD draws it (null only for a font without one). Kept per font and character while no own `codeOf` is given.
 */
export function charGlyph(font, ch, o = {}) {
  const keep = !o.codeOf && (font.chars ||= new Map()), key = keep && o.fallback ? null : ch;   // (a big font beside it: not kept, the pair decides)
  if (keep && key !== null) { const c = font.chars.get(key); if (c !== undefined) return c; }
  const blank = ch === ' ' || ch === '\t' || ch === ' ';
  let r = pick(font, blank ? ' ' : ch, o), missing = false;
  if (!r && !blank) { r = pick(font, '?', o); missing = true; }
  const out = r ? { g: r.g, k: scaleOf(r.font), ...(missing ? { missing } : {}) } : null;
  if (keep && key !== null) font.chars.set(key, out);
  return out;
}

/** A blank's or a missing character's room in a font that has no shape for it, in text heights. */
const NO_SPACE = 0.5, NO_GLYPH = 0.6;

export function textStrokes(font, text, h, o = {}) {
  const chars = [...String(text)];
  if (o.reverse) chars.reverse();
  const strokes = [];
  let x = 0, missing = 0;
  for (const ch of chars) {
    const c = charGlyph(font, ch, o);
    if (!c) { if (ch === ' ' || ch === '\t' || ch === ' ') x += h * NO_SPACE; else { missing++; x += h * NO_GLYPH; } continue; }
    if (c.missing) missing++;
    const kk = h * c.k;
    if (!o.widthOnly) for (const s of c.g.strokes) { const out = new Array(s.length); for (let i = 0; i < s.length; i += 2) { out[i] = x + s[i] * kk; out[i + 1] = s[i + 1] * kk; } strokes.push(out); }
    x += c.g.endX * kk;
  }
  return { strokes, advance: x, missing };
}

/** A character's advance in text heights (the font's capitals 1 high). */
export function charAdvance(font, ch, o = {}) {
  const c = charGlyph(font, ch, o);
  return c ? c.g.endX * c.k : ch === ' ' || ch === '\t' || ch === ' ' ? NO_SPACE : NO_GLYPH;
}

export const textAdvance = (font, text, h, o = {}) => { let w = 0; for (const ch of String(text)) w += charAdvance(font, ch, o); return w * h; };
