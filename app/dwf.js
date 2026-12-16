/* SPDX-License-Identifier: Apache-2.0 */
/* i18n-ignore-file — file-format tokens and developer codes; the sentences a person reads are text keys (plot.dwf.*). */
/**
 * dwf.js — a plot as a DWF 6 ePlot (.dwf): the same display list the PDF, PNG and SVG are made from (plot.js displayList).
 * Contributed by Jordanalexz (pull request getcadcraft/cadcraft#13), Apache-2.0.
 *
 * A DWF 6 file is "(DWF V06.00)" followed by a ZIP archive: manifest.xml, and per sheet a section folder with its descriptor.xml,
 * its 2D graphics stream (.w2d), embedded fonts (.ef_) and an optional thumbnail (.png). The graphics stream is the WHIP! format:
 * a header and then opcodes — single bytes with binary operands, `(Name …)` extended ASCII ones and `{size op … }` extended
 * binary ones. Points are logical integer units (here `vectorDpi` per inch of paper), each relative to the one before.
 * What this writes, as checked against a DWF viewer one opcode at a time:
 *   0x03 colour (R G B A) · 0x17 line weight (logical units) · 0x10 / 'p' polyline (16 / 32-bit relative points) · 0x0C / 'l' line
 *   0x92 circular arc (centre, radius, start and end angle in 1/65536 turn, counter-clockwise; start = end: the whole circle)
 *   'F' … 'f' fill on / off around 'k' contour sets (holes by winding) · 0x06 font (name, style, height in logical units = the
 *   em size, rotation in 1/65536 turn, width 1024 = 1, oblique) · 'x' text (position, then 'ascii' or {count UTF-16LE})
 *   0xAC / (Layer n 'name') layers · (Viewport '' (Contour …)) clipping · {… 0x0008 JPEG / PNG image …} pictures
 * Fonts are embedded as Embedded OpenType (EOT 2.1, not compressed) of a TrueType subset of the letters used (pdf-font.js
 * subsetTtf): small, and still a whole font for the glyphs it has.
 *
 *   await toDwf(lists, opts) → { bytes, report }      lists = displayList(...) results (one sheet each)
 *   DWF_DEFAULTS, VECTOR_DPI, RASTER_DPI               the dialog's choices
 *
 * Size (opts.maxBytes, default 2 MB): vectors and text keep the vector resolution. What lies wholly outside a viewport is left out;
 * small arcs go in as points of their polyline (within half a logical unit) and a polyline's points within one unit of the line
 * kept through them are dropped (opts.simplify, in units; 0 keeps them all). When the file comes out larger, pictures are
 * written again with a stronger JPEG (down to quality 0.85) and then fewer dots per inch (down to 200 colour / 300 black and white,
 * never more than the picture's own pixels); if it still does not fit, the file is kept at that quality and the report says so.
 */
import { flatList, plotFont, toPngBlob } from './plot.js';
import { textLayout, lineLeft, FONT_EM, STACK_SCALE, nonzeroLoops } from './geom.js';
import { subsetTtf, missingGlyphs } from './pdf-font.js';
import { loadStyleFont, wantOf } from './pdf-textfont.js';
import { SUBST, advance as helvAdvance } from './font.js';
import { readyBitmaps, pictureBitmap } from './pictures.js';
import { runColor, UNDERLINE_DROP } from './mtext-draw.js';
import { zip } from './sheetset-archive.js';

export const VECTOR_DPI = Object.freeze([150, 200, 300, 400, 600, 1200, 2400, 4800]);
export const RASTER_DPI = Object.freeze([100, 150, 200, 300, 400, 600, 1200]);
export const DWF_DEFAULTS = Object.freeze({
  vectorDpi: 1200, gradientDpi: 300, colorDpi: 300, bwDpi: 600,
  fonts: 'all',            // 'none' | 'some' (the families in fontList) | 'all'
  fontList: [],
  textAsGeometry: false,   // TrueType text as filled outlines (no font needed to view it)
  format: 'compressed',    // 'compressed' (binary, deflated) | 'uncompressed' (binary, stored) | 'ascii' (ASCII drawing opcodes, deflated)
  layers: true, paperBoundary: true, preview: false, background: '#ffffff',
  lineweights: false,      // false: every line as thin as the viewer can draw it (LineWeight 0), as AutoCAD's DWF of a drawing plotted without
                           // lineweights; a wide polyline is a filled band and keeps its width. true: each line with its lineweight (or the pen)
  maxBytes: 2 * 1024 * 1024,
});
const FLOOR = { quality: 0.85, color: 200, bw: 300 };   // pictures are never written below this (see the head comment)
const MAX_LOGICAL = 2 ** 31 - 1;

// ------------------------------------------------------------------------------------------------- the graphics stream

/**
 * Transparency up to this (10 %) is written opaque. Design Review draws a colour with any alpha below 255 far paler than it is: a
 * dimension at 2 % transparency (its text ByBlock) showed its text light grey, while a PDF of the same sheet prints it black.
 * Such a little transparency is hardly ever meant to show; more than this is kept.
 */
export const DWF_OPAQUE_ALPHA = 0.9;
const rgbaOf = (hex, a = 1) => {
  const m = /^#?([0-9a-f]{6})$/i.exec(String(hex || ''));
  const v = m ? parseInt(m[1], 16) : 0;
  const al = Number.isFinite(a) && a < DWF_OPAQUE_ALPHA ? a : 1;
  return [(v >> 16) & 255, (v >> 8) & 255, v & 255, Math.max(0, Math.min(255, Math.round(al * 255)))];
};
const turn16 = (rad) => { const t = (((rad / (2 * Math.PI)) % 1) + 1) % 1; return Math.round(t * 65536) & 0xffff; };
const fits16 = (v) => v >= -32768 && v <= 32767;
const safeAscii = (s) => /^[\x20-\x7e]*$/.test(s) && !/['\\]/.test(s);

/**
 * A polyline's points [X, Y, ...] (logical units) with those dropped that lie within `tol` units of the line kept through them
 * (Douglas-Peucker). With tol = 1 unit (1/1200 in at the default resolution) nothing moves by more than the rounding
 * already made: what goes is the run of steps far under the pen's width (a dense block's curves and hatches).
 */
function simplify(q, tol) {
  const n = q.length / 2, keep = new Uint8Array(n), t2 = tol * tol;
  keep[0] = keep[n - 1] = 1;
  const stack = [0, n - 1];
  while (stack.length) {
    const j = stack.pop(), i = stack.pop();
    if (j - i < 2) continue;
    const ax = q[2 * i], ay = q[2 * i + 1], dx = q[2 * j] - ax, dy = q[2 * j + 1] - ay, L2 = dx * dx + dy * dy;
    let worst = -1, at = -1;
    for (let m = i + 1; m < j; m++) {
      const px = q[2 * m] - ax, py = q[2 * m + 1] - ay;
      let d2;
      if (L2 === 0) d2 = px * px + py * py;
      else { const c = px * dy - py * dx; d2 = c * c / L2; const tp = (px * dx + py * dy) / L2; if (tp < 0) d2 = px * px + py * py; else if (tp > 1) { const ex = px - dx, ey = py - dy; d2 = ex * ex + ey * ey; } }
      if (d2 > worst) { worst = d2; at = m; }
    }
    if (worst > t2) { keep[at] = 1; stack.push(i, at, at, j); }
  }
  const out = [];
  for (let m = 0; m < n; m++) if (keep[m]) out.push(q[2 * m], q[2 * m + 1]);
  return out;
}

/** The WHIP! stream: opcodes in a growing buffer, points relative to the last one. k = logical units per mm. */
class W2d {
  constructor(k, ascii = false) {
    this.k = k; this.ascii = ascii; this.b = new Uint8Array(1 << 16); this.v = new DataView(this.b.buffer); this.n = 0;
    this.cx = 0; this.cy = 0;
    this.color = null; this.weight = null; this.style = ''; this.fill = false; this.layer = null; this.font = {};
  }
  room(m) {
    if (this.n + m <= this.b.length) return;
    let size = this.b.length * 2; while (size < this.n + m) size *= 2;
    const nb = new Uint8Array(size); nb.set(this.b.subarray(0, this.n)); this.b = nb; this.v = new DataView(nb.buffer);
  }
  u8(x) { this.room(1); this.b[this.n++] = x; }
  u16(x) { this.room(2); this.v.setUint16(this.n, x, true); this.n += 2; }
  i16(x) { this.room(2); this.v.setInt16(this.n, x, true); this.n += 2; }
  i32(x) { this.room(4); this.v.setInt32(this.n, x, true); this.n += 4; }
  raw(bytes) { this.room(bytes.length); this.b.set(bytes, this.n); this.n += bytes.length; }
  asc(s) { this.room(s.length); for (let i = 0; i < s.length; i++) this.b[this.n++] = s.charCodeAt(i) & 0xff; }
  /** a string operand: 'ascii' when it is plain, else {count, UTF-16LE} */
  str(s) {
    if (safeAscii(s)) { this.asc("'" + s + "'"); return; }
    this.asc('{'); this.i32(s.length); this.room(2 * s.length);
    for (let i = 0; i < s.length; i++) { this.v.setUint16(this.n, s.charCodeAt(i), true); this.n += 2; }
    this.asc('}');
  }
  count(c) { if (c < 256) this.u8(c); else { this.u8(0); this.u16(c - 256); } }
  X(mm) { return Math.max(0, Math.min(MAX_LOGICAL, Math.round(mm * this.k))); }
  rel32(X, Y) { this.i32(X - this.cx); this.i32(Y - this.cy); this.cx = X; this.cy = Y; }
  /** ASCII opcodes do not move the point binary ones count from: before a binary one in an ASCII stream, 'O' sets it */
  anchor(X, Y) { if (!this.ascii) return; this.u8(0x4f); this.i32(X); this.i32(Y); this.cx = X; this.cy = Y; }
  rel16(X, Y) { this.i16(X - this.cx); this.i16(Y - this.cy); this.cx = X; this.cy = Y; }
  /** pts: [X, Y, …] logical; true when every step from the current point fits 16 bits */
  small(pts) { let x = this.cx, y = this.cy; for (let i = 0; i < pts.length; i += 2) { if (!fits16(pts[i] - x) || !fits16(pts[i + 1] - y)) return false; x = pts[i]; y = pts[i + 1]; } return true; }

  setColor(hex, a) { const c = rgbaOf(hex, a), key = c.join(','); if (key === this.color) return; this.color = key; if (this.ascii) this.asc(`(Color ${key})`); else { this.u8(0x03); this.raw(c); } }
  setWeight(L) { if (L === this.weight) return; this.weight = L; if (this.ascii) this.asc(`(LineWeight ${L})`); else { this.u8(0x17); this.i32(L); } }
  setStyle(cap = 'round', join = 'round') {
    const c = cap === 'butt' ? 'butt' : cap === 'square' ? 'square' : 'round', j = join === 'miter' ? 'miter' : join === 'bevel' ? 'bevel' : 'round';
    const key = c + j; if (key === this.style) return; this.style = key;
    this.asc(`(LineStyle (LineJoin ${j}) (LineStartCap ${c}) (LineEndCap ${c}))`);
  }
  setFill(on) { if (on === this.fill) return; this.fill = on; this.u8(on ? 0x46 : 0x66); }
  setLayer(n, name) {
    if (n === this.layer) return;
    if (!this.layersSeen) this.layersSeen = new Set();
    if (this.layersSeen.has(n)) { this.u8(0xac); this.count(n); } else { this.layersSeen.add(n); this.asc(`(Layer ${n} `); this.str(name); this.asc(')'); }
    this.layer = n;
  }
  /** f: { name, style (bits: 2 italic, 4 underline), height, rotation, width, oblique } (logical / WHIP units); only what changed is written */
  setFont(f) {
    const o = this.font, fields = [['name', 0x01], ['style', 0x10], ['height', 0x20], ['rotation', 0x40], ['width', 0x80], ['oblique', 0x200]];
    let mask = 0; for (const [k, bit] of fields) if (o[k] !== f[k]) mask |= bit;
    if (!mask) return;
    if (mask & 0x01) { this.asc('(FontExtension '); this.str(f.name); this.asc(' '); this.str(f.name); this.asc(')'); }
    this.u8(0x06); this.u16(mask);
    if (mask & 0x01) this.str(f.name);
    if (mask & 0x10) this.u8(f.style);
    if (mask & 0x20) this.i32(f.height);
    if (mask & 0x40) this.u16(f.rotation);
    if (mask & 0x80) this.u16(f.width);
    if (mask & 0x200) this.u16(f.oblique);
    this.font = { ...f };
  }
  /** a polyline through logical points [X, Y, …] (repeats dropped); long ones in pieces */
  polyline(pts) {
    const q = [];
    for (let i = 0; i + 1 < pts.length; i += 2) if (!q.length || pts[i] !== q[q.length - 2] || pts[i + 1] !== q[q.length - 1]) q.push(pts[i], pts[i + 1]);
    if (q.length === 2) q.push(q[0], q[1]);   // a dot: a line of no length, drawn with round ends
    else if (q.length > 4 && this.tol > 0) {   // in pieces of 256 points (each piece's ends kept): the cost stays linear on a run of millions
      const r = []; const P = 256;
      for (let s = 0; s < q.length / 2 - 1; s += P - 1) { const part = simplify(q.slice(2 * s, 2 * Math.min(q.length / 2, s + P)), this.tol); for (let i = s ? 2 : 0; i < part.length; i++) r.push(part[i]); }
      q.length = 0; for (let i = 0; i < r.length; i++) q.push(r[i]);
    }
    const MAX = 65000;
    if (this.ascii) {   // absolute points; the last one is where the next relative opcode counts from
      for (let s = 0; s + 2 < q.length; s += 2 * (MAX - 1)) {
        const part = q.slice(s, s + 2 * MAX), xy = []; for (let i = 0; i < part.length; i += 2) xy.push(part[i] + ',' + part[i + 1]);
        this.asc(part.length === 4 ? ` L ${xy.join(' ')} ` : ` P ${xy.length} ${xy.join(' ')} `);
        this.cx = part[part.length - 2]; this.cy = part[part.length - 1];
      }
      return;
    }
    for (let s = 0; s + 2 < q.length; s += 2 * (MAX - 1)) {
      const part = q.slice(s, s + 2 * MAX), n = part.length / 2, small = this.small(part);
      if (n === 2) this.u8(small ? 0x0c : 0x6c);
      else { this.u8(small ? 0x10 : 0x70); this.count(n); }
      for (let i = 0; i < part.length; i += 2) (small ? this.rel16(part[i], part[i + 1]) : this.rel32(part[i], part[i + 1]));
    }
  }
  /** closed loops [[X, Y, …], …] filled together (holes by their winding) */
  contours(loops) {
    const ls = [];
    for (const l of loops) {
      const q = [];
      for (let i = 0; i + 1 < l.length; i += 2) if (!q.length || l[i] !== q[q.length - 2] || l[i + 1] !== q[q.length - 1]) q.push(l[i], l[i + 1]);
      if (q.length >= 6 && q[0] === q[q.length - 2] && q[1] === q[q.length - 1]) q.length -= 2;
      if (q.length >= 6) ls.push(q);
    }
    for (let s = 0; s < ls.length; s += 60000) {
      const part = ls.slice(s, s + 60000).flatMap((q) => (q.length / 2 > 65000 ? [q.slice(0, 130000)] : [q]));
      if (this.ascii) {
        const xy = []; for (const q of part) for (let i = 0; i < q.length; i += 2) xy.push(q[i] + ',' + q[i + 1]);
        this.asc(`(Contour ${part.length} ${part.map((q) => q.length / 2).join(' ')} ${xy.join(' ')})`);
        const last = part[part.length - 1]; this.cx = last[last.length - 2]; this.cy = last[last.length - 1];
        continue;
      }
      this.u8(0x6b); this.count(part.length);
      for (const q of part) this.count(q.length / 2);
      for (const q of part) for (let i = 0; i < q.length; i += 2) this.rel32(q[i], q[i + 1]);
    }
  }
  arc(cx, cy, r, a0, a1) {   // mm, counter-clockwise from a0 to a1
    const R = Math.round(r * this.k);
    if (R < 1) return;
    const whole = Math.abs(a1 - a0) >= 2 * Math.PI - 1e-9;
    this.anchor(this.X(cx), this.X(cy));
    this.u8(0x92); this.rel32(this.X(cx), this.X(cy)); this.i32(R);
    this.u16(whole ? 0 : turn16(a0)); this.u16(whole ? 0 : turn16(a1));
  }
  text(X, Y, s) { this.anchor(X, Y); this.u8(0x78); this.rel32(X, Y); this.str(s); }
  /** an image filling the box (X0, Y0)–(X1, Y1); op 0x0008 JPEG, 0x000C PNG */
  image(op, bytes, cols, rows, X0, Y0, X1, Y1) {
    this.anchor(X0, Y0);
    this.asc('{'); this.i32(2 + 2 + 2 + 16 + 4 + 4 + bytes.length + 1); this.u16(op); this.u16(cols); this.u16(rows);
    this.rel32(X0, Y0); this.i32(X1 - X0); this.i32(Y1 - Y0); this.cx = X1; this.cy = Y1;
    this.i32(0); this.i32(bytes.length); this.raw(bytes); this.asc('}');
  }
  viewport(loop, m = null) {   // mm [x, y, …], or null for none; m: the view's drawing units → mm on the sheet (its Units)
    if (!loop) { this.asc("(Viewport '')"); return; }
    const pts = []; for (let i = 0; i + 1 < loop.length; i += 2) pts.push(this.X(loop[i]) + ',' + this.X(loop[i + 1]));
    this.asc(`(Viewport '' (Contour 1 ${pts.length} ${pts.join(' ')})${m ? ' ' + this.unitsOf(m) : ''})`);
  }
  /**
   * Units: what the viewer measures in. The matrix takes a point in drawing units to logical units ([x y 0 1] times it, as
   * AutoCAD writes it: one for the sheet in mm, one per viewport). Without it Design Review measured on the sheet, not in
   * the drawing's units (a 9 m line at 1:100 read 900 mm: paper, not model). m = [a b c d e f]: x' = a x + c y + e (geom.js).
   */
  unitsOf(m) {
    const k = this.k, f = (v) => String(+(v * k).toPrecision(12));
    return `(Units '' ((${f(m[0])} ${f(m[1])} 0 0)(${f(m[2])} ${f(m[3])} 0 0)(0 0 1 0)(${f(m[4])} ${f(m[5])} 0 1)))`;
  }
  bytes() { return this.b.slice(0, this.n); }
}


// ------------------------------------------------------------------------------------------------- fonts

/** A TrueType glyph's outline: contours of [x, y, onCurve] in font units (composite glyphs resolved). */
export function glyphOutline(font, gid, depth = 0) {
  const d = font.glyf(gid);
  if (!d || d.length < 10 || depth > 8) return [];
  const v = new DataView(d.buffer, d.byteOffset, d.byteLength), nc = v.getInt16(0);
  if (nc >= 0) {
    const ends = []; for (let i = 0; i < nc; i++) ends.push(v.getUint16(10 + 2 * i));
    const np = nc ? ends[nc - 1] + 1 : 0;
    let p = 10 + 2 * nc; p += 2 + v.getUint16(p);
    const flags = [];
    while (flags.length < np) { const f = d[p++]; flags.push(f); if (f & 8) { let r = d[p++]; while (r-- > 0) flags.push(f); } }
    const xs = [], ys = [];
    let x = 0; for (const f of flags) { if (f & 2) { const dx = d[p++]; x += f & 16 ? dx : -dx; } else if (!(f & 16)) { x += v.getInt16(p); p += 2; } xs.push(x); }
    let y = 0; for (const f of flags) { if (f & 4) { const dy = d[p++]; y += f & 32 ? dy : -dy; } else if (!(f & 32)) { y += v.getInt16(p); p += 2; } ys.push(y); }
    const out = []; let s = 0;
    for (const e of ends) { const c = []; for (let i = s; i <= e; i++) c.push([xs[i], ys[i], flags[i] & 1]); out.push(c); s = e + 1; }
    return out;
  }
  const out = [];
  let p = 10;
  for (let guard = 0; guard < 256 && p + 4 <= d.length; guard++) {
    const flags = v.getUint16(p), g = v.getUint16(p + 2); p += 4;
    let dx = 0, dy = 0;
    if (flags & 1) { dx = v.getInt16(p); dy = v.getInt16(p + 2); p += 4; } else { dx = v.getInt8(p); dy = v.getInt8(p + 1); p += 2; }
    if (!(flags & 2)) { dx = 0; dy = 0; }   // point-matched placement: not used by the fonts plots meet; placed at the origin
    let a = 1, b = 0, c = 0, e = 1;
    const f2 = (o) => v.getInt16(o) / 16384;
    if (flags & 8) { a = e = f2(p); p += 2; } else if (flags & 0x40) { a = f2(p); e = f2(p + 2); p += 4; } else if (flags & 0x80) { a = f2(p); b = f2(p + 2); c = f2(p + 4); e = f2(p + 6); p += 8; }
    for (const ct of glyphOutline(font, g, depth + 1)) out.push(ct.map(([x, y, on]) => [x * a + y * c + dx, x * b + y * e + dy, on]));
    if (!(flags & 0x20)) break;
  }
  return out;
}

/** An outline contour as flat points, through the transform T(x, y) → [X, Y] logical; curves split finely enough for ~¼ unit. */
function flatten(contour, T) {
  const n = contour.length;
  if (n < 2) return [];
  const pts = contour.map(([x, y, on]) => ({ p: T(x, y), on }));
  let start = pts.findIndex((q) => q.on);
  const seq = [];
  if (start < 0) { const a = pts[0].p, b = pts[1].p; seq.push({ p: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], on: 1 }); start = 1; }
  for (let i = 0; i < n; i++) seq.push(pts[(start + i) % n]);
  const out = [seq[0].p[0], seq[0].p[1]];
  let cur = seq[0].p;
  const quad = (c, e) => {
    const len = Math.hypot(c[0] - cur[0], c[1] - cur[1]) + Math.hypot(e[0] - c[0], e[1] - c[1]);
    const m = Math.max(1, Math.min(24, Math.ceil(Math.sqrt(len / 2))));
    for (let k = 1; k <= m; k++) { const t = k / m, u = 1 - t; out.push(u * u * cur[0] + 2 * u * t * c[0] + t * t * e[0], u * u * cur[1] + 2 * u * t * c[1] + t * t * e[1]); }
    cur = e;
  };
  for (let i = 1; i <= seq.length; i++) {
    const q = seq[i % seq.length];
    if (q.on) {
      if (!seq[i - 1].on) continue;
      out.push(q.p[0], q.p[1]); cur = q.p;
    } else {
      const nx = seq[(i + 1) % seq.length], end = nx.on ? nx.p : [(q.p[0] + nx.p[0]) / 2, (q.p[1] + nx.p[1]) / 2];
      quad(q.p, end);
      if (nx.on) i++;
    }
  }
  return out.map(Math.round);
}

/** Embedded OpenType 2.1, not compressed, for a TrueType font's bytes (whose name table says `family`). */
export function eotOf(ttf, family) {
  const v = new DataView(ttf.buffer, ttf.byteOffset, ttf.byteLength), tables = new Map();
  for (let i = 0, n = v.getUint16(4); i < n; i++) { const at = 12 + 16 * i; tables.set(String.fromCharCode(ttf[at], ttf[at + 1], ttf[at + 2], ttf[at + 3]), v.getUint32(at + 8)); }
  const os2 = tables.get('OS/2'), head = tables.get('head');
  const utf16 = (s) => { const b = new Uint8Array(4 + 2 * s.length), w = new DataView(b.buffer); w.setUint16(2, 2 * s.length, true); for (let i = 0; i < s.length; i++) w.setUint16(4 + 2 * i, s.charCodeAt(i), true); return b; };   // padding, size, UTF-16LE
  const fix = new Uint8Array(80), w = new DataView(fix.buffer);
  w.setUint32(4, ttf.length, true); w.setUint32(8, 0x00020001, true); w.setUint32(12, 0, true);   // size later · font data size · version 2.1 · flags: none
  if (os2 !== undefined) {
    fix.set(ttf.subarray(os2 + 32, os2 + 42), 16);   // PANOSE
    fix[27] = v.getUint16(os2 + 62) & 1;   // italic
    w.setUint32(28, v.getUint16(os2 + 4), true); w.setUint16(32, v.getUint16(os2 + 8), true);   // weight, fsType
    for (let k = 0; k < 4; k++) w.setUint32(36 + 4 * k, v.getUint32(os2 + 42 + 4 * k), true);
    for (let k = 0; k < 2; k++) w.setUint32(52 + 4 * k, v.getUint32(os2 + 78 + 4 * k), true);
  } else w.setUint32(28, 400, true);
  fix[26] = 1;   // DEFAULT_CHARSET
  w.setUint16(34, 0x504c, true);   // magic
  if (head !== undefined) w.setUint32(60, v.getUint32(head + 8), true);
  const parts = [fix, utf16(family), utf16('Regular'), utf16('Version 1.0'), utf16(family), new Uint8Array(4), ttf];
  const out = new Uint8Array(parts.reduce((s, p) => s + p.length, 0));
  let at = 0; for (const p of parts) { out.set(p, at); at += p.length; }
  new DataView(out.buffer).setUint32(0, out.length, true);
  return out;
}

const glyphOf = (font, ch) => { let g = font.glyph(ch.codePointAt(0)); if (!g && SUBST[ch]) g = font.glyph(SUBST[ch].codePointAt(0)); return g; };

/**
 * The family name a TrueType font gives itself (its 'name' table, name 1): what Windows lists it under and what a viewer such as
 * Design Review looks for. A style names a file (technic_.ttf), and the file name is often not that name. '' when it has none.
 */
export function ownFamily(font) {
  const t = font?.tables?.get('name'), v = font?.view;
  if (!t || !v || t.len < 6) return '';
  const at = t.off, end = t.off + t.len, n = v.getUint16(at + 2), strs = at + v.getUint16(at + 4);
  let best = '', rank = 0;
  for (let i = 0; i < n && at + 18 + 12 * i <= end; i++) {
    const r = at + 6 + 12 * i, pid = v.getUint16(r), eid = v.getUint16(r + 2), lang = v.getUint16(r + 4);
    const len = v.getUint16(r + 8), o = strs + v.getUint16(r + 10);
    if (v.getUint16(r + 6) !== 1 || o + len > end) continue;
    let s = '', k = 0;
    if (pid === 3 || pid === 0) { for (let j = 0; j + 1 < len; j += 2) s += String.fromCharCode(v.getUint16(o + j)); k = pid === 3 && lang === 0x409 ? 3 : 2; }   // UTF-16BE; US English Windows first
    else if (pid === 1 && eid === 0) { for (let j = 0; j < len; j++) s += String.fromCharCode(v.getUint8(o + j)); k = 1; }   // Mac Roman (ASCII part)
    s = s.trim();
    if (s && k > rank) { best = s; rank = k; }
  }
  return best;
}

/**
 * The fonts the sheets' texts use. Each text style's TrueType file is looked for (pdf-textfont.js); text with none (or a stroke
 * font) prints in the plot's own font: measured (and drawn as geometry) with Liberation Sans, but named Arial and not embedded.
 * Liberation Sans has Arial's widths, and Arial is on every Windows; a viewer such as Design Review ignores an embedded font it
 * has not installed and reports it missing ("Liberation Sans [Arial]") on every open. When a style uses Arial itself, its
 * embedded face carries those texts too. → { faceOf(style), all }, face = { name, font, used }
 */
async function facesFor(lists, opts) {
  const faces = new Map(), byFile = new Map();
  let base = null;
  try { base = await plotFont(); } catch { base = null; }
  const baseFace = { name: 'Arial', font: base, family: 'Liberation Sans', used: new Set(), why: base ? '' : 'notfound', isBase: true };
  for (const l of lists) for (const [st, file] of Object.entries(l.styleFonts || {})) {
    if (faces.has(st)) continue;
    const want = wantOf(file);
    if (!want) { faces.set(st, baseFace); continue; }
    if (!byFile.has(file)) {
      const got = await loadStyleFont(file);
      const fam = (got.font && ownFamily(got.font)) || want.family;   // technic_.ttf is "Technic" to Windows: under its file name the viewer reports it missing
      byFile.set(file, { name: fam, family: fam, font: got.font || null, used: new Set(), why: got.font ? '' : got.code });
    }
    const face = byFile.get(file);
    faces.set(st, face.font ? face : baseFace);   // not found (or a Type 1 .pfb): the plot's own font, which goes in the file (a name the viewer could not find made it report a missing font)
  }
  const arial = [...byFile.values()].find((f) => f.font && f.name.toLowerCase() === 'arial'), plain = arial || baseFace;   // one Arial in the file
  for (const [st, f] of faces) if (f === baseFace) faces.set(st, plain);
  return { faceOf: (style) => faces.get(style || 'Standard') || plain, all: [baseFace, ...byFile.values()], plain };
}

// ------------------------------------------------------------------------------------------------- text

/** Width of a string in mm at em size `fs` (the face's own advances when it has the file, else Helvetica's). */
function widthOf(face, s, fs) {
  const f = face.font;
  if (!f) return helvAdvance(s) / 1000 * fs;
  let w = 0; for (const ch of s) w += f.advance(glyphOf(f, ch) || 0); return w / f.unitsPerEm * fs;
}

/**
 * One piece of text: `s` at em size `size` (mm), its baseline start at (x, y) mm, rotated `rot`, widened `wx`, leaning `obl` (rad);
 * as text in the face (W2D 'x'), or as filled outlines when `geometry` and the face has its file.
 */
function putText(w, face, s, { x, y, size, rot, wx, obl, italic, color, alpha }, geometry, report) {
  if (!s) return;
  w.setColor(color, alpha);
  const f = face.font;
  if (geometry && f) {
    const k = size / f.unitsPerEm, c = Math.cos(rot), sn = Math.sin(rot), lean = Math.tan(obl || 0) + (italic ? 0.2126 : 0);
    const loops = [];
    let pen = 0;
    for (const ch of s) {
      const g = glyphOf(f, ch) || 0;
      const T = (gx, gy) => { const lx = (pen + gx * wx + gy * lean) * k, ly = gy * k; return [w.X(x + lx * c - ly * sn), w.X(y + lx * sn + ly * c)]; };
      for (const ct of glyphOutline(f, g)) loops.push(flatten(ct, T));
      pen += f.advance(g) * wx;
    }
    if (loops.length) { w.setFill(true); w.contours(loops); w.setFill(false); }
    report.textsAsGeometry++;
    return;
  }
  if (f) for (const ch of s) { const g = glyphOf(f, ch); if (g) face.used.add(g); }
  if (f && missingGlyphs(f, s)) report.missing += missingGlyphs(f, s);
  w.setFont({ name: face.name, style: italic ? 2 : 0, height: Math.max(1, Math.round(size * w.k)), rotation: turn16(rot), width: Math.max(1, Math.min(65535, Math.round(wx * 1024))), oblique: turn16(obl || 0) });
  w.text(w.X(x), w.X(y), s);
  report.texts++;
}

/** A text entity as the screen lays it out (geom.js textLayout): lines, alignment, inline formats, stacked fractions. */
function textOut(w, t, face, geometry, report) {
  const e = t.e, lay = textLayout(e), fs = e.h * FONT_EM, wf = e.wf || 1, rot = e.rot || 0;
  const c = Math.cos(rot), s = Math.sin(rot);
  const at = (lx, ly) => ({ x: e.x + lx * c - ly * s, y: e.y + lx * s + ly * c });
  const fit = (want, got) => (want > 0 && got > 0 && Math.abs(want / got - 1) > 0.005 && want / got > 0.5 && want / got < 2 ? want / got : 1);
  const rule = (lx, ly, len, col, thick) => {
    const a = at(lx, ly), b = at(lx + len, ly);
    w.setColor(col, t.alpha); w.setWeight(Math.max(1, Math.round(thick * w.k))); w.setStyle('butt', 'miter');
    w.polyline([w.X(a.x), w.X(a.y), w.X(b.x), w.X(b.y)]);
  };
  if (!lay.runs) {
    lay.lines.forEach((line, i) => {
      if (!line) return;
      const got = widthOf(face, line, fs) * wf, wx = wf * fit(lay.widths[i], got), W = widthOf(face, line, fs) * wx;
      const lx = e.ha === 'center' ? -W / 2 : e.ha === 'right' ? -W : 0, p = at(lx, lay.baselines[i]);
      putText(w, face, line, { x: p.x, y: p.y, size: fs, rot, wx, obl: e.obl, color: t.color, alpha: t.alpha }, geometry, report);
    });
    return;
  }
  lay.lines.forEach((_, i) => {
    const x0 = lineLeft(lay, i, e), ly = lay.baselines[i];
    for (const r of lay.runs[i]) {
      if (r.shx && e.shxDone) continue;   // drawn as strokes already (shx-text.js)
      const st = r.st || {}, size = fs * r.hf * (r.stack ? STACK_SCALE : 1), lx = x0 + r.x, thick = Math.max(0.05, e.h * 0.06);
      const ink7 = t.ink7 || '#000000', own = runColor(st, null, ink7), color = own === null ? t.color : own === ink7 || !t.paint ? own : t.paint(own);   // a run's own colour (\\C7 = the ink); MW.87: in an adjusted sheet viewport it goes through the viewport's function (the ink already has)
      if (r.stack) {
        const bar = ly + 0.36 * e.h * r.hf, cw = (str) => widthOf(face, str, size) * wf;
        for (const [str, dy] of [[r.stack.num, bar + 0.12 * e.h * r.hf], [r.stack.den, bar - 0.12 * e.h * r.hf - 0.718 * size]]) {
          const p = at(lx + (r.w - cw(str)) / 2, dy);
          putText(w, face, str, { x: p.x, y: p.y, size, rot, wx: wf, obl: e.obl, italic: st.i, color, alpha: t.alpha }, geometry, report);
        }
        if (r.stack.sep !== '^') rule(lx, bar, r.w, color, thick);
        continue;
      }
      const got = widthOf(face, r.text, size) * wf, p = at(lx, ly);
      putText(w, face, r.text, { x: p.x, y: p.y, size, rot, wx: wf * fit(r.w, got), obl: e.obl, italic: st.i, color, alpha: t.alpha }, geometry, report);
      if (st.u) rule(lx, ly - UNDERLINE_DROP * e.h * r.hf, r.w, color, 0);   // a hairline: the thinnest line the file has
      if (st.o) rule(lx, ly + 1.16 * e.h * r.hf, r.w, color, thick);
      if (st.k) rule(lx, ly + 0.36 * e.h * r.hf, r.w, color, thick);
    }
  });
}

// ------------------------------------------------------------------------------------------------- pictures

/**
 * A picture drawn into an upright bitmap over its box on the paper (rotation, clip and transparency over white), at `dpi` but
 * never denser than its own pixels → { box: {minX, minY, maxX, maxY} mm, gray, native, draw(dpi) → canvas } | null.
 * The browser's canvas does the drawing; without one (Node) a picture is left out and counted.
 */
async function pictureJob(rec, p) {
  if (!rec || typeof createImageBitmap !== 'function' || (typeof OffscreenCanvas !== 'function' && typeof document === 'undefined')) return null;
  await readyBitmaps([rec]);
  const bm = pictureBitmap(rec);
  if (!bm) return null;
  const q = p.place, corners = [[q.x, q.y], [q.x + q.ux * q.w, q.y + q.uy * q.w], [q.x + q.ux * q.w + q.vx * q.h, q.y + q.uy * q.w + q.vy * q.h], [q.x + q.vx * q.h, q.y + q.vy * q.h]];
  const box = { minX: Infinity, minY: Infinity, maxX: -Infinity, maxY: -Infinity };
  for (const [x, y] of corners) { box.minX = Math.min(box.minX, x); box.minY = Math.min(box.minY, y); box.maxX = Math.max(box.maxX, x); box.maxY = Math.max(box.maxY, y); }
  if (p.clip && p.clip.length >= 6) {
    const cb = { minX: Infinity, minY: Infinity, maxX: -Infinity, maxY: -Infinity };
    for (let i = 0; i + 1 < p.clip.length; i += 2) { cb.minX = Math.min(cb.minX, p.clip[i]); cb.minY = Math.min(cb.minY, p.clip[i + 1]); cb.maxX = Math.max(cb.maxX, p.clip[i]); cb.maxY = Math.max(cb.maxY, p.clip[i + 1]); }
    box.minX = Math.max(box.minX, cb.minX); box.minY = Math.max(box.minY, cb.minY); box.maxX = Math.min(box.maxX, cb.maxX); box.maxY = Math.min(box.maxY, cb.maxY);
  }
  if (!(box.maxX > box.minX && box.maxY > box.minY)) return null;
  const mmW = Math.hypot(q.ux, q.uy) * q.w;
  const native = mmW > 0 ? bm.width / (mmW / 25.4) : 300;
  const canvasOf = (W, H) => (typeof OffscreenCanvas === 'function' ? new OffscreenCanvas(W, H) : Object.assign(document.createElement('canvas'), { width: W, height: H }));
  // black and white (or grey) pictures take the black-and-white resolution: a small look at their colours
  let gray = false;
  try {
    const sm = canvasOf(48, 48), sc = sm.getContext('2d'); sc.drawImage(bm, 0, 0, 48, 48);
    const d = sc.getImageData(0, 0, 48, 48).data; gray = true;
    for (let i = 0; i < d.length; i += 4) if (Math.abs(d[i] - d[i + 1]) > 6 || Math.abs(d[i + 1] - d[i + 2]) > 6) { gray = false; break; }
  } catch { gray = false; }
  const draw = (dpi) => {
    const s = dpi / 25.4, W = Math.max(1, Math.round((box.maxX - box.minX) * s)), H = Math.max(1, Math.round((box.maxY - box.minY) * s));
    const cv = canvasOf(W, H), ctx = cv.getContext('2d');
    ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, W, H);
    const M = (x, y) => [(x - box.minX) * s, (box.maxY - y) * s];
    if (p.clip && p.clip.length >= 6) { ctx.beginPath(); for (let i = 0; i + 1 < p.clip.length; i += 2) { const [a, b] = M(p.clip[i], p.clip[i + 1]); if (i) ctx.lineTo(a, b); else ctx.moveTo(a, b); } ctx.closePath(); ctx.clip(); }
    const top = M(q.x + q.vx * q.h, q.y + q.vy * q.h);
    ctx.setTransform(q.ux * q.w * s / bm.width, -q.uy * q.w * s / bm.width, -q.vx * q.h * s / bm.height, q.vy * q.h * s / bm.height, top[0], top[1]);
    ctx.globalAlpha = Number.isFinite(p.alpha) ? p.alpha : 1;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(bm, 0, 0);
    return cv;
  };
  return { box, gray, native, draw };
}
const blobOf = (cv, type, quality) => (cv.convertToBlob ? cv.convertToBlob({ type, quality }) : new Promise((ok) => cv.toBlob(ok, type, quality)));
const MAX_PIXELS = 40e6;

/** A picture at this resolution and JPEG quality: the smaller of JPEG and lossless PNG (PNG when it is within 15 %). */
async function encodePicture(job, dpi, quality, png) {
  let d = dpi;
  const area = (job.box.maxX - job.box.minX) * (job.box.maxY - job.box.minY) / 645.16;   // square inches
  if (area * d * d > MAX_PIXELS) d = Math.sqrt(MAX_PIXELS / area);
  const cv = job.draw(d);
  const jpg = new Uint8Array(await (await blobOf(cv, 'image/jpeg', quality)).arrayBuffer());
  let pick = { op: 0x0008, bytes: jpg };
  if (png) {
    const pn = new Uint8Array(await (await blobOf(cv, 'image/png')).arrayBuffer());
    if (pn.length <= jpg.length * 1.15) pick = { op: 0x000c, bytes: pn };
  }
  return { ...pick, cols: cv.width, rows: cv.height, dpi: d };
}

// ------------------------------------------------------------------------------------------------- one sheet

/** [minX, minY, maxX, maxY] of flat [x, y, ...] */
function boxOf(a) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (let i = 0; i + 1 < a.length; i += 2) { const x = a[i], y = a[i + 1]; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  return [x0, y0, x1, y1];
}

const ARC_POINTS = 24;   // an arc that needs more points than this (at half a unit) is written as an arc

function sheetStream(list, opts, faces, pics, report) {
  const k = opts.vectorDpi / 25.4, w = new W2d(k, opts.format === 'ascii');
  w.tol = opts.simplify ?? 1;   // logical units a polyline's points may be dropped within (0: every point kept)
  const W = w.X(list.w), H = w.X(list.h);
  w.asc('(W2D V06.00)'); w.asc("(Creator 'CadCraft')");
  w.asc(`(View 0,0 ${W},${H})`);
  w.asc(`(PlotInfo ${opts.paperBoundary ? 'show' : 'hide'} 0 mm ${num(list.w)} ${num(list.h)} 0 0 ${num(list.w)} ${num(list.h)} ((${1 / k} 0 0)(0 ${1 / k} 0)(0 0 1)))`);
  w.asc(w.unitsOf([1, 0, 0, 1, 0, 0]));   // the sheet itself measures in mm
  w.setStyle('round', 'round');
  const layerIds = new Map();
  const layer = (x) => {
    if (!opts.layers || !x || x.layer === undefined || x.layer === null) return;
    let n = layerIds.get(x.layer); if (n === undefined) layerIds.set(x.layer, (n = layerIds.size + 1));
    w.setLayer(n, String(x.layer));
  };
  const geometry = !!opts.textAsGeometry;
  for (const v of list.views) {
    const clip = v.clip && v.clip.length >= 3 ? v.clip.flatMap((p) => [p.x, p.y]) : null;
    // a view with no clip (the sheet's own objects, or a model plot) gets the whole sheet as its viewport, so it can carry its units
    const vp = clip || (v.toMm ? [0, 0, list.w, 0, list.w, list.h, 0, list.h] : null);
    if (vp) w.viewport(vp, v.toMm || null);
    // what lies wholly outside the view's clip is never seen: left out (a viewport on part of a big model wrote all of it)
    const cb = clip ? boxOf(clip) : null, pad = cb ? Math.max(opts.pen, 2) : 0;
    const outBox = (x0, y0, x1, y1) => !!cb && (x1 < cb[0] - pad || x0 > cb[2] + pad || y1 < cb[1] - pad || y0 > cb[3] + pad);
    for (const p of v.pictures || []) {
      const got = pics.get(p);
      if (!got) continue;
      layer(p);
      w.image(got.op, got.bytes, got.cols, got.rows, w.X(got.box.minX), w.X(got.box.minY), w.X(got.box.maxX), w.X(got.box.maxY));
    }
    if (v.cloud) {
      const c = v.cloud.cell * 1.04;
      for (const g of v.cloud.groups) {
        w.setColor(g.color, 1); w.setFill(true);
        const loops = []; for (let i = 0; i + 1 < g.pts.length; i += 2) { const x = g.pts[i], y = g.pts[i + 1]; loops.push([w.X(x), w.X(y), w.X(x + c), w.X(y), w.X(x + c), w.X(y + c), w.X(x), w.X(y + c)]); }
        w.contours(loops); w.setFill(false);
      }
    }
    for (const f of v.fills) {
      const loops = cb ? f.loops.filter((l) => { const b = boxOf(l); return !outBox(b[0], b[1], b[2], b[3]); }) : f.loops;
      if (!loops.length) continue;
      layer(f); w.setColor(f.color, f.alpha); w.setFill(true);
      w.contours(nonzeroLoops(loops.map((l) => l.map((c) => w.X(c)))));
      w.setFill(false);
    }
    for (const s of v.strokes) {
      layer(s); w.setColor(s.color, s.alpha);
      w.setWeight(opts.lineweights ? Math.max(1, Math.round((s.lw >= 0 ? Math.max(s.lw, 0.05) : opts.pen) * k)) : 0);
      w.setStyle(s.cap || 'round', s.join || 'round');
      let run = null;
      const flush = () => { if (run && run.length >= 4) w.polyline(run); run = null; };
      for (const q of s.prims) {
        if (cb && (q.k === 'L' ? outBox(Math.min(q.x1, q.x2), Math.min(q.y1, q.y2), Math.max(q.x1, q.x2), Math.max(q.y1, q.y2)) : outBox(q.cx - q.r, q.cy - q.r, q.cx + q.r, q.cy + q.r))) { flush(); continue; }
        if (q.k === 'L') {
          const X1 = w.X(q.x1), Y1 = w.X(q.y1), X2 = w.X(q.x2), Y2 = w.X(q.y2);
          if (run && run[run.length - 2] === X1 && run[run.length - 1] === Y1) run.push(X2, Y2);
          else { flush(); run = [X1, Y1, X2, Y2]; }
        } else {
          // a small arc (the curves of a dense block, a polyline's bulges) as points of the run it continues, within half a logical unit
          // of the curve: an arc opcode is 17 bytes and breaks the run, the points are 4 bytes each. Larger arcs stay arcs.
          const a1 = q.a1 < q.a0 ? q.a1 + 2 * Math.PI : q.a1, sw = a1 - q.a0, R = q.r * k;
          const n = R <= 0.5 ? 1 : Math.ceil(sw / (2 * Math.acos(Math.max(-1, 1 - 0.5 / R))));
          if (n <= ARC_POINTS) {
            const pts = [];
            for (let i = 0; i <= n; i++) { const t = q.rev ? a1 - sw * i / n : q.a0 + sw * i / n; pts.push(w.X(q.cx + q.r * Math.cos(t)), w.X(q.cy + q.r * Math.sin(t))); }
            if (run && run[run.length - 2] === pts[0] && run[run.length - 1] === pts[1]) { for (let i = 2; i < pts.length; i++) run.push(pts[i]); } else { flush(); run = pts; }
          } else { flush(); w.arc(q.cx, q.cy, q.r, q.a0, a1); }   // counter-clockwise from a0 to a1 (rev only says which end a path starts at)
        }
      }
      flush();
    }
    for (const mk of v.masks || []) { layer(mk); w.setColor(mk.color, 1); w.setFill(true); w.contours([mk.loop.map((c) => w.X(c))]); w.setFill(false); }
    for (const p of v.points) {
      if (outBox(p.x, p.y, p.x, p.y)) continue;
      layer(p); w.setColor(p.color, 1); w.setWeight(Math.max(1, Math.round(opts.pen * k))); w.setStyle('round', 'round');
      w.polyline([w.X(p.x), w.X(p.y)]);
    }
    for (const t of v.texts) { layer(t); textOut(w, t, faces.faceOf(t.e.style), geometry, report); }
    if (vp) w.viewport(null);
  }
  w.asc('(EndOfDWF)');
  return w.bytes();
}

// ------------------------------------------------------------------------------------------------- the package

const num = (v) => String(Math.round(v * 1e6) / 1e6);
const xmlEsc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const uuid = () => (globalThis.crypto?.randomUUID ? globalThis.crypto.randomUUID() : 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => { const r = (Math.random() * 16) | 0; return (c === 'x' ? r : (r & 3) | 8).toString(16); })).toUpperCase();
const enc = (s) => new TextEncoder().encode(s);
const rgbText = (hex) => rgbaOf(hex).slice(0, 3).join(' ');

/**
 * The sheets as one DWF 6 file. opts: DWF_DEFAULTS, plus pen (mm, the plot's line weight), names (one per sheet), title,
 * png (true: pictures may go in as PNG when that is about as small; the default).
 * → { bytes, report: { size, sheets, texts, textsAsGeometry, missing, fonts: [{ family, embedded, why }], pictures, picturesDropped,
 *     pictureDpi, pictureQuality, reduced, over } }
 */
export async function toDwf(lists0, opts0 = {}) {
  const opts = { ...DWF_DEFAULTS, pen: 0.25, png: true, ...opts0 };
  const lists = (Array.isArray(lists0) ? lists0 : [lists0]).map(flatList);
  const report = { sheets: lists.length, texts: 0, textsAsGeometry: 0, missing: 0, fonts: [], pictures: 0, picturesDropped: 0, pictureDpi: 0, pictureQuality: 0, reduced: false, over: false, size: 0 };
  const faces = await facesFor(lists, opts);
  // pictures: one job each (the drawing is made per resolution tried)
  const jobs = new Map();   // picture record (from the list) → job
  for (const l of lists) for (const v of l.views) for (const p of v.pictures || []) {
    const rec = l.pictureFiles?.get(p.file);
    let job = null;
    try { job = await pictureJob(rec, p); } catch { job = null; }
    if (job) jobs.set(p, job); else report.picturesDropped++;
  }
  // a sheet's stream, its fonts and the package, for one choice of picture resolution and quality
  const build = async (scale, quality) => {
    const pics = new Map();
    let picBytes = 0, minDpi = Infinity;
    for (const [p, job] of jobs) {
      const want = Math.max(job.gray ? FLOOR.bw : FLOOR.color, Math.min(job.gray ? opts.bwDpi : opts.colorDpi, job.native) * scale);
      const dpi = Math.min(want, Math.max(job.native, 1));
      const got = await encodePicture(job, Math.max(1, dpi), quality, opts.png);
      pics.set(p, { ...got, box: job.box }); picBytes += got.bytes.length; minDpi = Math.min(minDpi, got.dpi);
    }
    for (const f of faces.all) f.used = new Set();
    const rep = { texts: 0, textsAsGeometry: 0, missing: 0 };
    const streams = lists.map((l) => sheetStream(l, opts, faces, pics, rep));
    const entries = [], toc = [];
    const sections = [];
    for (let i = 0; i < lists.length; i++) {
      const l = lists[i], sec = 'com.autodesk.dwf.ePlot_' + uuid(), name = opts.names?.[i] || l.name || 'Sheet ' + (i + 1);
      const w2dName = sec + '/' + uuid() + '.w2d', k = opts.vectorDpi / 25.4, res = [], tocs = [];
      entries.push({ name: w2dName, data: streams[i] });
      res.push(`<ePlot:GraphicResource role="2d streaming graphics" mime="application/x-w2d" href="${w2dName}" size="${streams[i].length}" objectId="${uuid()}" zOrder="1" transform="${1 / k} 0 0 0 0 ${1 / k} 0 0 0 0 1 0 0 0 0 1"/>`);
      tocs.push(`<dwf:Resource role="2d streaming graphics" mime="application/x-w2d" href="${w2dName}"/>`);
      for (const f of faces.all) {   // the fonts this sheet's texts used (subset to their letters)
        if (f.isBase || !f.font || !f.used.size || !embedOf(f, opts)) continue;   // the plot's own font goes as Arial, not embedded (facesFor)
        const sub = subsetTtf({ ...f.font, family: f.name, psName: f.name.replace(/[^A-Za-z0-9]/g, '') || 'Font' }, [...f.used].sort((a, b) => a - b));
        const eot = eotOf(sub.bytes, f.name), href = sec + '/' + uuid() + '.ef_';
        entries.push({ name: href, data: eot });
        res.push(`<ePlot:FontResource role="font" mime="application/x-font" href="${href}" size="${eot.length}" objectId="${uuid()}" request="1" privilege="editable" characterCode="unicode" logfontName="${xmlEsc(f.name)}" canonicalName="${xmlEsc(f.name)}"/>`);
        tocs.push(`<dwf:Resource role="font" mime="application/x-font" href="${href}"/>`);
      }
      if (opts.preview) {
        try {
          const t = await toPngBlob(l, { dpi: Math.max(10, Math.min(96, 400 / (l.w / 25.4))), pen: opts.pen });
          const png = new Uint8Array(await t.blob.arrayBuffer()), href = sec + '/' + uuid() + '.png';
          entries.push({ name: href, data: png });
          res.push(`<ePlot:ImageResource role="thumbnail" mime="image/png" href="${href}" size="${png.length}" objectId="${uuid()}" extents="0 0 ${t.w} ${t.h}"/>`);
          tocs.push(`<dwf:Resource role="thumbnail" mime="image/png" href="${href}"/>`);
        } catch { /* no canvas here: no thumbnail */ }
      }
      const desc = `<?xml version="1.0" encoding="UTF-8"?><ePlot:Page xmlns:ePlot="DWF-ePlot:1.2" version="1.2" objectId="${uuid()}" name="${xmlEsc(name)}" plotOrder="${i + 1}" color="128 128 128">`
        + `<ePlot:Paper units="mm" width="${num(l.w)}" height="${num(l.h)}" color="${rgbText(opts.background)}" clip="0 0 ${num(l.w)} ${num(l.h)}"/>`
        + `<ePlot:Properties><ePlot:Property name="Title" value="${xmlEsc(opts.title || name)}"/><ePlot:Property name="Creator" value="CadCraft"/></ePlot:Properties>`
        + `<ePlot:Resources>${res.join('')}</ePlot:Resources></ePlot:Page>`;
      entries.push({ name: sec + '/descriptor.xml', data: enc(desc) });
      tocs.push(`<dwf:Resource role="descriptor" mime="text/xml" href="${sec}/descriptor.xml"/>`);
      sections.push(`<dwf:Section type="com.autodesk.dwf.ePlot" name="${sec}" title="${xmlEsc(name)}" version="1.2"><dwf:Source provider="CadCraft" href=""/><dwf:Toc>${tocs.join('')}</dwf:Toc></dwf:Section>`);
      toc.push(name);
    }
    const manifest = `<?xml version="1.0" encoding="UTF-8"?><dwf:Manifest xmlns:dwf="DWF-Manifest:6.0" version="6.0" objectId="${uuid()}">`
      + '<dwf:Interfaces><dwf:Interface objectId="715941D4-1AC2-4545-8185-BC40E053B551" name="ePlot" href="http://www.autodesk.com/viewers"/></dwf:Interfaces>'
      + '<dwf:Properties><dwf:Property name="SourceProductName" value="CadCraft"/></dwf:Properties>'
      + `<dwf:Sections>${sections.join('')}</dwf:Sections></dwf:Manifest>`;
    const bytes = await zip([{ name: 'manifest.xml', data: enc(manifest) }, ...entries], { prefix: enc('(DWF V06.00)'), store: opts.format === 'uncompressed' });
    return { bytes, picBytes, minDpi, rep };
  };
  // the size limit: pictures only, never below the floor (see the head comment)
  const steps = [[1, 0.92], [1, 0.88], [1, FLOOR.quality]];
  let made = await build(1, 0.92), q = 0.92, scale = 1;
  for (let i = 1; made.bytes.length > opts.maxBytes && jobs.size && i < 12; i++) {
    if (made.bytes.length - made.picBytes > opts.maxBytes) break;   // the vectors alone are over: smaller pictures cannot help (each try made the whole sheet again)
    report.reduced = true;
    if (i < steps.length) { [scale, q] = steps[i]; } else {
      const rest = made.bytes.length - made.picBytes, budget = opts.maxBytes - rest - 8192;
      if (budget <= 0) break;
      const next = scale * Math.max(0.5, Math.min(0.95, Math.sqrt(budget / made.picBytes) * 0.97));
      if (next >= scale - 1e-3) break;
      scale = next;
    }
    const again = await build(scale, q);
    if (again.picBytes >= made.picBytes && i >= steps.length) { made = again; break; }   // the floor: no smaller
    made = again;
  }
  report.over = made.bytes.length > opts.maxBytes;
  Object.assign(report, made.rep);
  report.size = made.bytes.length;
  report.pictures = jobs.size;
  report.pictureDpi = jobs.size ? Math.round(made.minDpi) : 0;
  report.pictureQuality = jobs.size ? q : 0;
  report.fonts = faces.all.filter((f) => f.font || f.why).map((f) => ({ family: f.name, embedded: !!(f.font && !f.isBase && embedOf(f, opts)), why: f.font ? '' : f.why, ...(f.font ? {} : { as: faces.plain.name }) }));   // as: the font its text went in
  return { bytes: made.bytes, report };
}

const embedOf = (f, opts) => opts.fonts === 'all' || (opts.fonts === 'some' && (opts.fontList || []).some((n) => String(n).toLowerCase() === f.name.toLowerCase()));

/** The font families the sheets' texts would use (for the dialog's font list). */
export async function dwfFontNames(lists) {
  const faces = await facesFor((Array.isArray(lists) ? lists : [lists]).map(flatList), { fonts: 'all' });
  return [...new Set(faces.all.map((f) => f.name))];
}
