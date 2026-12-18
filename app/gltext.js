/* SPDX-License-Identifier: Apache-2.0 */
/* i18n-ignore-file — drawing internals; nothing here is read by a person. */
/**
 * gltext.js — MW.960: the screen's texts drawn by the graphics card (WebGL2), for glpaint.js. Screen only: plots, PDFs and the
 * canvas drawing do not come through here.
 *
 * GLYPHS. Each letter of a face (with bold and italic) is drawn once by the browser at BASE px and turned into a distance field in
 * one atlas texture. A text is then a row of four-cornered pieces of that atlas, sharp at any size up to LIMIT px of em.
 * PLACING. Nothing about layout is here: placeText (mtext-draw.js, the same call view.js makes for the canvas) runs against a
 * recorder instead of a canvas, so lines, runs, stacks, rules, width factor, slant and rotation come out where the canvas puts
 * them. The pieces are kept in the picture's own coordinates, so a pan or a zoom sends nothing to the card again.
 * LEFT TO THE CANVAS, text by text: right-to-left and shaping scripts, combining marks, emoji, joined letters, a text larger than
 * LIMIT px on screen, a full atlas; and every text while a plot style or an adjusted viewport recolors the drawing.
 */
import { textLayout, fontEm } from './geom.js';
import { placeText } from './mtext-draw.js';
import { eyeOf } from './glgeom.js';

export const BASE = 48;          // px of em of a glyph in the atlas
const OVER = 2;                  // …drawn this many times larger, so the field's edge is where the letter's is, not stepped by the pixels
const SPREAD = 6, PAD = SPREAD + 1;   // px of distance kept each side of an edge; the cell's margin
export const LIMIT = 72;         // device px of em: a larger text is drawn by the canvas (a field loses its corners there)
export const MIN_H = 1.5;        // CSS px of text height under which nothing is drawn (as view.drawTexts)
const ATLAS = 2048;
export const FLOATS = 15;        // per piece: hi.xy lo.xy | U.xy V.xy | atlas x y w h | size h | color (4 bytes)

// scripts whose letters change shape or order by their neighbours, combining marks, joiners and anything outside the basic plane
const COMPLEX = /[\u0300-\u036F\u0483-\u0489\u0590-\u08FF\u0900-\u109F\u1100-\u11FF\u1780-\u18AF\u1AB0-\u1AFF\u1DC0-\u1DFF\u200B-\u200F\u202A-\u202E\u2066-\u2069\u20D0-\u20FF\uA800-\uABFF\uD800-\uDFFF\uFB1D-\uFDFF\uFE00-\uFE0F\uFE20-\uFE2F\uFE70-\uFEFF]/;
const JOINS = /ff|fi|fl|ft|fj|Th|--|->|=>|!=|<=|>=/;
export const needsShaping = (s) => COMPLEX.test(s);

// ---- the distance field (two passes of a one-dimensional squared distance transform) ----
const INF = 1e20;
function edt1(g, start, stride, n, f, v, z) {
  for (let q = 0; q < n; q++) f[q] = g[start + q * stride];
  let k = 0; v[0] = 0; z[0] = -INF; z[1] = INF;
  for (let q = 1; q < n; q++) {
    let s;
    for (;;) { const r = v[k]; s = (f[q] + q * q - (f[r] + r * r)) / (2 * q - 2 * r); if (s > z[k]) break; k--; }
    k++; v[k] = q; z[k] = s; z[k + 1] = INF;
  }
  for (let q = 0, i = 0; q < n; q++) { while (z[i + 1] < q) i++; const r = v[i]; g[start + q * stride] = f[r] + (q - r) * (q - r); }
}
/** Coverage (0…255, w × h) → bytes: 128 on the edge, more inside, `spread` px either way to 255 / 0. */
export function distanceField(alpha, w, h, spread = SPREAD) {
  const out = new Float64Array(w * h), ins = new Float64Array(w * h);
  for (let i = 0; i < w * h; i++) {
    const a = alpha[i] / 255;
    out[i] = a === 1 ? 0 : a === 0 ? INF : Math.max(0, 0.5 - a) ** 2;
    ins[i] = a === 1 ? INF : a === 0 ? 0 : Math.max(0, a - 0.5) ** 2;
  }
  const n = Math.max(w, h), f = new Float64Array(n), v = new Int32Array(n), z = new Float64Array(n + 1);
  for (const g of [out, ins]) {
    for (let x = 0; x < w; x++) edt1(g, x, w, h, f, v, z);
    for (let y = 0; y < h; y++) edt1(g, y * w, 1, w, f, v, z);
  }
  const bytes = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) bytes[i] = Math.max(0, Math.min(255, Math.round(255 * (0.5 - (Math.sqrt(out[i]) - Math.sqrt(ins[i])) / (2 * spread)))));
  return bytes;
}

/** The mean of each n × n square of a field n times larger (its spread was n times larger too, so the bytes mean the same). */
export function shrink(field, w, h, n) {
  const out = new Uint8Array(w * h), W = w * n;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let s = 0;
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) s += field[(y * n + j) * W + x * n + i];
    out[y * w + x] = Math.round(s / (n * n));
  }
  return out;
}

// ---- the atlas ----
export class Atlas {
  /** `put(x, y, w, h, bytes)` sends a new cell to the card; `canvas` draws the glyphs (the page's; a test gives its own). */
  constructor(put, canvas = null, size = ATLAS) {
    this.put = put; this.size = size;
    const c = canvas || document.createElement('canvas');
    this.c = c; c.width = c.height = BASE * 4 * OVER;
    this.g = c.getContext('2d', { willReadFrequently: true }) || null;   // (none: every text stays with the canvas)
    this.clear();
  }
  clear() { this.map = new Map(); this.x = 1; this.y = 1; this.row = 0; this.full = false; this.joined = new Map(); }
  font(face, px = BASE) {
    const g = this.g;
    g.font = (face.i ? 'italic ' : '') + (face.b ? 'bold ' : '') + px + 'px ' + face.family;
    g.textBaseline = 'alphabetic'; g.textAlign = 'left'; g.direction = 'ltr'; g.fontKerning = 'none';
  }
  /** → { x, y, w, h (atlas cell), ox, oy (the cell's corner from the pen, px at BASE), adv } or null (no room). */
  glyph(face, ch) {
    const key = face.key + ch;
    let q = this.map.get(key);
    if (q !== undefined) return q;
    this.font(face);
    const m = this.g.measureText(ch), l = Math.ceil(m.actualBoundingBoxLeft || 0), r = Math.ceil(m.actualBoundingBoxRight || m.width);
    const a = Math.ceil(m.actualBoundingBoxAscent || 0), b = Math.ceil(m.actualBoundingBoxDescent || 0);
    if (r + l <= 0 || a + b <= 0) { q = { w: 0, h: 0, adv: m.width }; this.map.set(key, q); return q; }   // a blank
    const w = l + r + 2 * PAD, h = a + b + 2 * PAD;
    if (this.x + w + 1 > this.size) { this.x = 1; this.y += this.row + 1; this.row = 0; }
    if (w + 2 > this.size || this.y + h + 1 > this.size) { this.full = true; return null; }
    const W = w * OVER, H = h * OVER;
    if (this.c.width < W || this.c.height < H) { this.c.width = Math.max(this.c.width, W); this.c.height = Math.max(this.c.height, H); }
    const g = this.g;
    this.font(face, BASE * OVER);
    g.clearRect(0, 0, W, H); g.fillStyle = '#fff'; g.fillText(ch, (PAD + l) * OVER, (PAD + a) * OVER);
    const px = g.getImageData(0, 0, W, H).data, alpha = new Uint8Array(W * H);
    for (let i = 0; i < W * H; i++) alpha[i] = px[i * 4 + 3];
    this.put(this.x, this.y, w, h, shrink(distanceField(alpha, W, H, SPREAD * OVER), w, h, OVER));
    q = { x: this.x, y: this.y, w, h, ox: -(PAD + l), oy: -(PAD + a), adv: m.width };
    this.x += w + 1; this.row = Math.max(this.row, h);
    this.map.set(key, q);
    return q;
  }
  width(face, s) { this.font(face); return this.g.measureText(s).width; }
  /** Does the face draw these letters as other than one after another (a ligature)? */
  joins(face, s) {
    if (!JOINS.test(s)) return false;
    const key = face.key + s;
    let j = this.joined.get(key);
    if (j === undefined) {
      let sum = 0;
      for (const ch of s) sum += this.width(face, ch);
      j = Math.abs(this.width(face, s) - sum) > 0.02 * BASE;
      this.joined.set(key, j);
    }
    return j;
  }
}

// ---- the recorder: what placeText would have drawn on a canvas, as pieces ----
const FONT_RE = /^(italic )?(bold )?([\d.]+(?:e[-+]?\d+)?)px (.*)$/;
export class Recorder {
  constructor(atlas) { this.atlas = atlas; this.faces = new Map(); this.data = []; this.colors = []; this.reset(1, 0, 0); }
  /** A new text: canvas units are 1/S of a drawing unit, (ax, ay) is its point in the picture's coordinates. */
  reset(S, ax, ay) {
    this.S = S; this.ax = ax; this.ay = ay; this.m = [1, 0, 0, 1, 0, 0];
    this.bad = false; this.px = 0; this.at = this.data.length;
    this.fillStyle = 'ink'; this.globalAlpha = 1; this.textAlign = 'left'; this.letterSpacing = '0px'; this.direction = 'ltr';
    this.textBaseline = 'alphabetic'; this.fontKerning = 'none'; this.font = '';
  }
  translate(x, y) { const m = this.m; m[4] += m[0] * x + m[2] * y; m[5] += m[1] * x + m[3] * y; }
  transform(a, b, c, d, e, f) {
    const [A, B, C, D, E, F] = this.m;
    this.m = [A * a + C * b, B * a + D * b, A * c + C * d, B * c + D * d, A * e + C * f + E, B * e + D * f + F];
  }
  rotate(t) { const c = Math.cos(t), s = Math.sin(t); this.transform(c, s, -s, c, 0, 0); }
  scale(x, y) { this.transform(x, 0, 0, y, 0, 0); }
  face() {
    let f = this.faces.get(this.font);
    if (!f) {
      const m = FONT_RE.exec(this.font) || [null, '', '', '10', 'sans-serif'];
      f = { i: !!m[1], b: !!m[2], px: +m[3], family: m[4] };
      f.key = (f.i ? 'i' : '') + (f.b ? 'b' : '') + '|' + f.family + '|';
      this.faces.set(this.font, f);
      if (this.faces.size > 5000) this.faces.clear();
    }
    return f;
  }
  colorId() {
    const key = this.fillStyle + '\n' + this.globalAlpha;
    let i = this.colorAt?.get(key);
    if (i === undefined) { (this.colorAt ||= new Map()).set(key, i = this.colors.length); this.colors.push({ color: this.fillStyle, alpha: this.globalAlpha }); }
    return i;
  }
  /** A piece: its corner (or a rule's start), its two sides — canvas coordinates of the text. */
  piece(x, y, ux, uy, vx, vy, gx, gy, gw, gh) {
    const m = this.m, S = this.S;
    const X = this.ax + (m[0] * x + m[2] * y + m[4]) / S, Y = this.ay - (m[1] * x + m[3] * y + m[5]) / S;
    const hx = Math.fround(X), hy = Math.fround(Y);
    this.data.push(hx, hy, X - hx, Y - hy, (m[0] * ux + m[2] * uy) / S, -(m[1] * ux + m[3] * uy) / S, (m[0] * vx + m[2] * vy) / S, -(m[1] * vx + m[3] * vy) / S, gx, gy, gw, gh, 0, 0, this.colorId());
  }
  fillText(s, x, y) {
    if (this.bad) return;
    if (needsShaping(s)) { this.bad = true; return; }
    const f = this.face(), a = this.atlas, k = f.px / BASE, sp = parseFloat(this.letterSpacing) || 0;
    if (a.joins(f, s)) { this.bad = true; return; }
    if (f.px > this.px) this.px = f.px;
    const glyphs = [];
    let w = 0;
    for (const ch of s) {
      const g = a.glyph(f, ch === '\t' ? ' ' : ch);
      if (!g) { this.bad = true; return; }
      glyphs.push(g); w += g.adv * k + sp;
    }
    let pen = x - (this.textAlign === 'center' ? w / 2 : this.textAlign === 'right' ? w : 0);
    for (const g of glyphs) {
      if (g.w) this.piece(pen + g.ox * k, y + g.oy * k, g.w * k, 0, 0, g.h * k, g.x, g.y, g.w, g.h);
      pen += g.adv * k + sp;
    }
  }
  /** A rule (underline, overline, strike, a fraction's bar): its middle line and its thickness. */
  fillRect(x, y, w, h) { if (!this.bad && w > 0) this.piece(x, y + h / 2, w, 0, 0, h, 0, 0, 0, 0); }

  /**
   * One text of a run: → { size: its em in drawing units, from, to (pieces) } or null (the canvas draws it). `o`: the picture's origin,
   * `family`: the drawing font.
   */
  text({ e, color, alpha }, o, family) {
    if (!(e.h > 0)) return null;
    const lay = textLayout(e);
    if (lay.rtl) return null;
    const S = 200 / e.h, from = this.data.length / FLOATS;
    this.reset(S, e.x - o.x, e.y - o.y);
    this.globalAlpha = alpha ?? 1; this.fillStyle = color;
    placeText(this, e, lay, { scale: S, turn: 0, x: 0, y: 0, color, fill: color, family, paint: (c) => c });
    if (this.bad) { this.data.length = this.at; return null; }
    const size = Math.max(this.px / S, e.h * fontEm(e.font));
    for (let i = this.at; i < this.data.length; i += FLOATS) { this.data[i + 12] = size; this.data[i + 13] = e.h; }
    return { size, from, to: this.data.length / FLOATS };
  }
}

/**
 * The pieces of a list of texts (no card needed): → { data, colors, sizes: Map(text entry → em), rest: entries the canvas draws,
 * count: pieces, max: the largest em }.
 */
export function buildPieces(rec, texts, origin, family) {
  rec.data = []; rec.colors = []; rec.colorAt = new Map();
  const sizes = new Map(), rest = [];
  let max = 0;
  for (const t of texts) {
    const r = rec.text(t, origin, family);
    if (!r) { rest.push(t); continue; }
    sizes.set(t, r.size);
    if (r.size > max) max = r.size;
  }
  return { data: rec.data, colors: rec.colors, sizes, rest, count: rec.data.length / FLOATS, max };
}

/** The texts of a batch that the canvas draws at this zoom (kpx = device px per drawing unit), in their order. */
export function canvasTexts(batch, texts, kpx, limit = LIMIT) {
  if (batch.max * kpx <= limit) return batch.rest;
  return texts.filter((t) => { const s = batch.sizes.get(t); return s === undefined || s * kpx > limit; });
}

const VS = `#version 300 es
precision highp float;
layout(location = 0) in vec4 aAt; layout(location = 1) in vec4 aUV; layout(location = 2) in vec4 aCell; layout(location = 3) in vec2 aSize; layout(location = 4) in vec4 aCol;
uniform vec4 uM, uEye;
uniform vec2 uAt, uView;
uniform float uScale, uMin, uMax, uThin, uAtlas;
out vec2 vUv;
flat out vec4 vCol; flat out vec3 vRule;
vec2 lin(vec2 v) { return vec2(uM.x * v.x + uM.z * v.y, uM.y * v.x + uM.w * v.y); }
void main() {
  int c = gl_VertexID;
  vec2 q = vec2((c == 1 || c == 2 || c == 4) ? 1.0 : 0.0, (c == 2 || c == 4 || c == 5) ? 1.0 : 0.0);
  vCol = aCol; vUv = vec2(0.0); vRule = vec3(0.0);
  if (aSize.y * uScale < uMin || aSize.x * uScale > uMax) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
  vec2 p = lin((aAt.xy - uEye.xy) + (aAt.zw - uEye.zw)), U = lin(aUV.xy), V = lin(aUV.zw), pos;
  if (aCell.z > 0.0) {
    pos = p + U * q.x + V * q.y;
    vUv = (aCell.xy + aCell.zw * q) / uAtlas;
  } else {
    float len = length(U), t = max(length(V), uThin);
    vec2 ex = len > 0.0 ? U / len : vec2(1.0, 0.0), ey = vec2(-ex.y, ex.x), n = q * 2.0 - 1.0;
    vec2 half_ = vec2(0.5 * len, 0.5 * t);
    pos = p + 0.5 * U + ex * n.x * (half_.x + 1.0) + ey * n.y * (half_.y + 1.0);
    vUv = n * (half_ + 1.0);
    vRule = vec3(half_, 1.0);
  }
  vec2 d = (pos + uAt) / uView * 2.0 - 1.0;
  gl_Position = vec4(d.x, -d.y, 0.0, 1.0);
}`;
const FS = `#version 300 es
precision highp float;
uniform sampler2D uTex;
uniform float uAtlas;
in vec2 vUv;
flat in vec4 vCol; flat in vec3 vRule;
out vec4 o;
void main() {
  float a;
  if (vRule.z > 0.5) {
    vec2 c = clamp(vRule.xy + 0.5 - abs(vUv), 0.0, 1.0);
    a = c.x * c.y;
  } else {
    vec2 dx = dFdx(vUv), dy = dFdy(vUv);
    float per = 0.5 * (length(dx) + length(dy)) * uAtlas;                 // atlas px per screen px
    float k = max(1.0 / max(per, 1e-6), 0.09) * ${(2 * SPREAD).toFixed(1)};   // screen px per unit of the field
    a = 0.0;
    for (int i = 0; i < 4; i++) {
      vec2 off = (float(i & 1) - 0.5) * 0.5 * dx + (float(i >> 1) - 0.5) * 0.5 * dy;
      a += clamp((textureLod(uTex, vUv + off, 0.0).r - 0.5) * k * 1.0 + 0.5, 0.0, 1.0);
    }
    // the browser draws light letters on a dark ground heavier than their cover, dark ones on light as they are: the same here
    a = pow(a * 0.25, mix(0.9, 0.65, dot(vCol.rgb, vec3(0.299, 0.587, 0.114))));
  }
  if (a <= 0.0) discard;
  o = vec4(vCol.rgb, 1.0) * (vCol.a * a);
}`;

export class GlText {
  constructor(painter) {
    this.p = painter;
    const gl = painter.gl;
    this.prog = painter.program(VS, FS, ['uM', 'uEye', 'uAt', 'uView', 'uScale', 'uMin', 'uMax', 'uThin', 'uAtlas', 'uTex']);
    gl.useProgram(this.prog.p); gl.uniform1i(this.prog.uTex, 5); painter.prog = this.prog;
    this.tex = painter.texture(5);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, ATLAS, ATLAS, 0, gl.RED, gl.UNSIGNED_BYTE, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    this.atlas = null; this.rec = null; this.epoch = 0;
    this.stats = { card: 0, canvas: 0, glyphs: 0, built: 0, buildMs: 0 };
    this.reg = typeof FinalizationRegistry !== 'undefined' ? new FinalizationRegistry((h) => { if (h.gen === painter.gen) { gl.deleteBuffer(h.buf); gl.deleteVertexArray(h.vao); } }) : null;
    // a face that arrives late was drawn with a stand-in until now
    this.onFonts = () => { if (this.atlas?.map.size) { this.atlas.clear(); this.epoch++; painter.onChange?.(); } };
    try { document.fonts?.addEventListener('loadingdone', this.onFonts); } catch { /* no font events */ }
  }
  begin() { const s = this.stats; s.card = 0; s.canvas = 0; s.glyphs = 0; s.built = 0; s.buildMs = 0; }
  recorder() {
    if (!this.atlas) {
      const gl = this.p.gl;
      this.atlas = new Atlas((x, y, w, h, bytes) => { gl.activeTexture(gl.TEXTURE5); gl.bindTexture(gl.TEXTURE_2D, this.tex); gl.texSubImage2D(gl.TEXTURE_2D, 0, x, y, w, h, gl.RED, gl.UNSIGNED_BYTE, bytes); });
      this.rec = new Recorder(this.atlas);
    }
    return this.rec;
  }
  /** The run's pieces on the card, built once (again after a font arrives or the texts change). */
  batchOf(view, run, origin, family) {
    let b = run.cardText;
    if (b && b.gen === this.p.gen && b.owner === this && b.epoch === this.epoch && b.n === run.texts.length) return b;
    const t0 = performance.now(), gl = this.p.gl;
    // a full atlas is emptied for another drawing only: emptied under this one, its runs would push each other out at every redraw
    if (this.atlas?.full && this.fullFor !== view.doc) { this.atlas.clear(); this.epoch++; }
    const rec = this.recorder();
    b = rec.atlas.g ? buildPieces(rec, run.texts, origin, family) : { data: [], colors: [], sizes: new Map(), rest: run.texts, count: 0, max: 0 };
    if (rec.atlas.full) this.fullFor = view.doc;
    Object.assign(b, { gen: this.p.gen, owner: this, epoch: this.epoch, n: run.texts.length, inks: null, buf: null, vao: null });
    if (b.count) {
      b.floats = new Float32Array(b.data);
      b.ids = new Uint16Array(b.count);
      for (let i = 0; i < b.count; i++) b.ids[i] = b.floats[i * FLOATS + 14];
      b.vao = gl.createVertexArray(); b.buf = gl.createBuffer();
      gl.bindVertexArray(b.vao); gl.bindBuffer(gl.ARRAY_BUFFER, b.buf);
      const attr = (loc, n, off, type = gl.FLOAT, norm = false) => { gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, n, type, norm, FLOATS * 4, off * 4); gl.vertexAttribDivisor(loc, 1); };
      attr(0, 4, 0); attr(1, 4, 4); attr(2, 4, 8); attr(3, 2, 12); attr(4, 4, 14, gl.UNSIGNED_BYTE, true);
      gl.bindVertexArray(this.p.vao);
      this.reg?.register(run, { buf: b.buf, vao: b.vao, gen: b.gen });
    }
    b.data = null;
    run.cardText = b;
    this.stats.built++; this.stats.buildMs += performance.now() - t0;
    return b;
  }
  /** The colors as they are now (the theme, the background), sent again only when one changed. */
  paint(view, b) {
    const inks = b.colors.map((c) => view.ink(c.color)).join('|');
    if (inks === b.inks) return;
    b.inks = inks;
    const rgba = b.colors.map((c) => { const v = this.p.rgb(view.ink(c.color)); return [v[0] * 255, v[1] * 255, v[2] * 255, (v[3] ?? 1) * c.alpha * 255].map(Math.round); });
    const bytes = new Uint8Array(b.floats.buffer), gl = this.p.gl;
    for (let i = 0; i < b.count; i++) bytes.set(rgba[b.ids[i]], (i * FLOATS + 14) * 4);
    gl.bindBuffer(gl.ARRAY_BUFFER, b.buf);
    gl.bufferData(gl.ARRAY_BUFFER, b.floats, gl.STATIC_DRAW);
  }
  /** Called in the wave, in the texts' place in the order. F: glpaint's frame. */
  draw(b) {
    const p = this.p, gl = p.gl, F = p.F, P = F.base, pr = this.prog;
    p.use(pr);
    const e = eyeOf(P, F.at.x, F.at.y, p.eye);
    gl.uniform4f(pr.uM, P[0], P[1], P[2], P[3]); gl.uniform4f(pr.uEye, e[0], e[1], e[2], e[3]);
    gl.uniform2f(pr.uAt, F.at.x, F.at.y); gl.uniform2f(pr.uView, p.canvas.width, p.canvas.height);
    gl.uniform1f(pr.uScale, Math.hypot(P[0], P[1])); gl.uniform1f(pr.uMin, MIN_H * F.d); gl.uniform1f(pr.uMax, LIMIT); gl.uniform1f(pr.uThin, F.d); gl.uniform1f(pr.uAtlas, ATLAS);
    gl.activeTexture(gl.TEXTURE5); gl.bindTexture(gl.TEXTURE_2D, this.tex);
    gl.bindVertexArray(b.vao);
    gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, b.count);
    gl.bindVertexArray(p.vao);
  }
}
