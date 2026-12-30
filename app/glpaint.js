/* SPDX-License-Identifier: Apache-2.0 */
/* i18n-ignore-file — drawing internals; nothing here is read by a person. */
/**
 * glpaint.js — the picture's lines and fills drawn by the graphics card (WebGL2), for view.js. What is drawn is the same picture
 * view.js's canvas code draws (the same draw-order runs, level of detail and culling: blockforms.js), from the numbers glgeom.js keeps.
 *
 * HOW IT FITS IN. The card draws into a canvas of its own that is never on the page; view.js's canvas stays the picture. A redraw of
 * one picture (view.drawCache → GlPaint.drawCache) goes through its runs in order: the fills, lines and text masks of a run are drawn
 * by the card; texts, gradient fills, pictures, points and construction lines by the canvas, as before. The card's picture is laid
 * onto the canvas (drawImage, under the canvas's own clip: a viewport's outline, a pane) whenever something of the canvas's has to
 * come between: at the end, and before a run whose lines or fills lie over a text of an earlier run that shows (`run.under`, worked
 * out when the picture is built). In most drawings that is a few times per picture.
 *
 * LINES. Two triangles per record, placed by the vertex shader from the record's texels (no vertex buffers: a draw names record
 * ranges, many per call with WEBGL_multi_draw). The fragment shader measures the distance to the segment or to the arc and gives the
 * share of the pixel a stroke of the look's width covers, so lines are smooth and round-ended as the canvas draws them, and thin
 * ones fade instead of breaking up. A look's colour and width come from a small texture filled per redraw (view.ink, lineweights
 * when shown).
 * FILLS. As the canvas fills a path with the non-zero rule: the edges of a batch add, per pixel, the signed share of the pixel to
 * their right into a float texture (`acc`); the batch's box is then painted in its colour times that sum (at most 1). Exact cover
 * on every edge, thin bands and overlapping rings included, with no triangulation.
 * BLOCKS. A reference draws the form's records through its own matrix (RefPainter's rules: off the canvas → skipped; under a pixel →
 * one stroke, one per half pixel; level of detail from the reference's scale).
 *
 * WAVES. Nothing is drawn as the runs are walked: fills and line ranges join a list (`cmds`), and the list goes to the card a WAVE at
 * a time: (1) what each draw needs — matrix, view point, a fill's box, colour and channel — is written to two small textures the
 * shaders read by the draw's number; (2) the sums of ALL the wave's fills are added up in `acc`; (3) the list is drawn in order,
 * fills' boxes and lines. Changing the texture drawn into, and sending numbers per draw, cost the card far more than drawing: 800
 * fills summed and painted one by one took 8 ms, a run at a time 5 ms. Fills whose boxes overlap cannot share their sums, so `acc`
 * has CHANNELS: a fill takes the first channel free under its box, and the wave ends when none is (or the canvas has to draw).
 *
 * A ZOOM UNDER WAY. What costs the canvas time at every new zoom is its texts and metafile pictures (glyphs at a new size), not the
 * card's lines. While a zoom is under way view.js asks for the lines alone (view.glPart 'lines') and lays over and under them the
 * texts and the pictures of the last full redraw, each on a canvas of its own (`layers`, from the calls that redraw made: `begin` /
 * `end`), moved and scaled; at rest the picture is drawn in full as ever.
 *
 * WHEN IT IS NOT USED. No WebGL2, no float render targets, a software renderer (unless the person chose the graphics card), a lost context or any error: view.js draws with the
 * canvas code as before (GlPaint.make → null, `ok` false). view.gl = false turns it off.
 */
import { REC, ROW, PAGE_ROWS, looks, lookId, eyeOf, boxThroughP, seenRanges, cssRgb } from './glgeom.js';
import { lodLevel, REF_DOT_PX, dotFor } from './blockforms.js';
import { SOLID_ALPHA } from './view.js';
import { lwPixels, lwWidest } from './lwdisplay.js';
import { drawPictures } from './pictures.js';
import { pictureThrough } from './viewport-adjust.js';   // MW.87: a sheet viewport's brightness, contrast, fade, saturation and hue
import { paintGradient } from './hatch-gradient.js';
import { GlText, canvasTexts } from './gltext.js';   // MW.960: texts drawn by the card
import { graphicsChoice, safeGraphics } from './gfx-choice.js';

export { graphicsChoice, setGraphicsChoice, safeGraphics, setSafeGraphics } from './gfx-choice.js';

/** PERF.81: true when the context draws in software (its renderer's name says so). */
export function softwareRenderer(gl) {
  const e = gl.getExtension('WEBGL_debug_renderer_info');
  const name = String(e ? gl.getParameter(e.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER) || '');
  return /swiftshader|llvmpipe|softpipe|lavapipe|software|basic render driver/i.test(name);
}

/** True when a software context is refused (the canvas is faster there): not when the person chose the graphics card, or `?gl=1` in the address (tests). */
export function softwareGl(gl) {
  try { if (typeof location !== 'undefined' && /[?&]gl=1\b/.test(location.search)) return false; } catch { /* no location */ }
  if (graphicsChoice() === 'card') return false;
  return softwareRenderer(gl);
}

const LOOK_W = 256;         // the looks texture: two texels a look
const IDLE_MS = 30000;       // a page not drawn for this long gives its texture back (its numbers stay; it is uploaded again when drawn)
const IDENT = [1, 0, 0, 1, 0, 0];
export const FQ = 256;              // fills in one wave at most (one row of their parameter texture)
export const PT = 5;                // texels of parameters per fill: matrix; view point (hi, lo); box (device px); colour; channel, solid
const NCH = 4;               // channels of sums: fills whose boxes overlap, in one wave
const PAR_ROWS = 16;         // waves whose fill parameters are kept at once (a wave takes the next row: the card may still be drawing the last)
export const LQ = 1024;             // line draws per row of their parameter texture (two texels each: matrix; view point)
const LQ_ROWS = 32;          // …and rows: line draws in one wave at most
const CMDS = 8192;           // entries of a wave's list at most

// DRAW_ID: the number of the draw inside a multi-draw call (WEBGL_multi_draw), 0 without it (uDraw then names each draw).
const HEAD = (md) => `#version 300 es
${md ? '#extension GL_ANGLE_multi_draw : require\n#define DRAW_ID gl_DrawID' : '#define DRAW_ID 0'}
precision highp float; precision highp int; precision highp sampler2D;
uniform sampler2D uRec;      // the list's records, two texels each
uniform sampler2D uPar;      // per draw: the matrix (the list's kept coordinates -> device px, without its move); the list's point that lands on uAt (hi.xy, lo.xy); …
uniform int uDraw;           // the call's first draw in uPar
uniform vec2 uAt;            // device px (y down): the middle of what is drawn now
uniform vec2 uView;          // the canvas, device px
void rec(out vec4 A, out vec4 B, out int c) {
  int id = gl_VertexID / 6; c = gl_VertexID - id * 6;
  ivec2 q = ivec2((id & ${ROW - 1}) << 1, id / ${ROW});
  A = texelFetch(uRec, q, 0); B = texelFetch(uRec, q + ivec2(1, 0), 0);
}
vec4 clipPos(vec2 p) { vec2 q = (p + uAt) / uView * 2.0 - 1.0; return vec4(q.x, -q.y, 0.0, 1.0); }
`;

const LINE_VS = (md) => HEAD(md) + `
uniform sampler2D uLooks;
uniform float uReach;        // from uAt to the farthest pixel drawn now
out vec2 vP;            // px: a line: along it from its start, across it; an arc: along its tangent, outward, from its middle
flat out vec4 vG;       // length or radius, half width, 0 line / 1 arc
flat out vec4 vE;       // an arc's two ends in that frame
flat out vec4 vS;       // sin, cos of the angles to the two ends
flat out vec4 vCol;
const float TAU = 6.283185307179586;
vec4 M;
vec2 lin(vec2 v) { return vec2(M.x * v.x + M.z * v.y, M.y * v.x + M.w * v.y); }
void main() {
  vec4 A, B; int c; rec(A, B, c);
  int di = uDraw + DRAW_ID; ivec2 pq = ivec2((di & ${LQ - 1}) << 1, di / ${LQ});
  M = texelFetch(uPar, pq, 0);
  vec4 eye = texelFetch(uPar, pq + ivec2(1, 0), 0);
  float scale = length(M.xy);
  float fx = (c == 1 || c == 2 || c == 4) ? 1.0 : 0.0, fy = (c == 2 || c == 4 || c == 5) ? 1.0 : 0.0;
  int lk = int(B.z + 0.5); ivec2 lq = ivec2((lk & ${LOOK_W / 2 - 1}) << 1, lk / ${LOOK_W / 2});
  vCol = texelFetch(uLooks, lq, 0);
  float hw = texelFetch(uLooks, lq + ivec2(1, 0), 0).x, e = hw + 1.0;
  vec2 rel = (A.xy - eye.xy) + (B.xy - eye.zw);
  vec2 p = lin(rel), pos;
  vE = vec4(0.0); vS = vec4(0.0); vP = vec2(0.0); vG = vec4(0.0);
  if (B.w <= 0.0) {
    vec2 d = lin(A.zw); float len = length(d);
    vec2 u = len > 1e-20 ? d / len : vec2(1.0, 0.0), n = vec2(-u.y, u.x);
    float t = -dot(p, u);                                   // where the line passes uAt: only that stretch is drawn (an end may be millions of px away)
    float a0 = max(-e, t - uReach - e), a1 = min(len + e, t + uReach + e);
    float al = (fx > 0.5 && a1 > a0) ? a1 : a0, ac = (fy * 2.0 - 1.0) * e;
    pos = p + u * al + n * ac;
    vP = vec2(al, ac); vG = vec4(len, hw, 0.0, 0.0);
  } else {
    float R = A.z * scale, a0 = A.w, sw = B.w, am = a0 + 0.5 * sw, h = 0.5 * sw, reach = uReach + e;
    if (R * sin(h) > 2.0 * reach) {                         // a long arc: only the part near what is drawn
      float D = length(p), g = R - D, q2 = (reach * reach - g * g) / max(R * D, 1e-30);
      if (q2 <= 0.0) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
      float sq = 0.5 * sqrt(q2);
      if (sq < 0.17) {
        float phi = 2.0 * asin(sq) * 1.02 + 1e-6, mid = atan(-rel.y, -rel.x);
        mid += TAU * floor((am - mid) / TAU + 0.5);
        float t0 = max(a0, mid - phi), t1 = min(a0 + sw, mid + phi);
        if (t1 <= t0) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
        am = 0.5 * (t0 + t1); h = 0.5 * (t1 - t0);
      }
    }
    vec2 lo = vec2(cos(am), sin(am));
    vec2 no = lin(lo) / scale, ta = lin(vec2(-lo.y, lo.x)) / scale;
    float sh = sin(0.5 * h);
    float x = (fx * 2.0 - 1.0) * (R * sin(h) + e), y = fy > 0.5 ? e : -2.0 * R * sh * sh - e;
    pos = p + no * R + ta * x + no * y;
    vP = vec2(x, y);
    float b0 = a0 - am, b1 = a0 + sw - am, s0 = sin(0.5 * b0), s1 = sin(0.5 * b1);
    vE = vec4(R * sin(b0), -2.0 * R * s0 * s0, R * sin(b1), -2.0 * R * s1 * s1);
    vS = vec4(sin(b0), cos(b0), sin(b1), cos(b1));
    vG = vec4(R, hw, 1.0, 0.0);
  }
  gl_Position = clipPos(pos);
}`;

const LINE_FS = `#version 300 es
precision highp float;
in vec2 vP; flat in vec4 vG; flat in vec4 vE; flat in vec4 vS; flat in vec4 vCol;
out vec4 o;
void main() {
  float d;
  if (vG.z < 0.5) d = length(vec2(max(max(-vP.x, vP.x - vG.x), 0.0), vP.y));
  else {
    float R = vG.x; vec2 v = vec2(vP.x, vP.y + R);
    if (v.x * vS.y - v.y * vS.x >= 0.0 && vS.z * v.y - vS.w * v.x >= 0.0) d = abs(vP.x * vP.x + vP.y * vP.y + 2.0 * R * vP.y) / (length(v) + R);
    else d = min(distance(vP, vE.xy), distance(vP, vE.zw));
  }
  float hw = vG.y, a = clamp(min(hw, d + 0.5) + min(hw, 0.5 - d), 0.0, 1.0);
  if (a <= 0.0) discard;
  o = vCol * a;
}`;

// a fill's edge, two records: x1, y1, x2, y2 (hi) and the four lo parts (both ends come from the same numbers in every edge that
// shares them); its ring's box. Vertices 6 · n … are edge n: records 2 · n and 2 · n + 1.
const AREA_VS = (md) => HEAD(md) + `
flat out vec4 vE; flat out vec4 vCh;
void main() {
  int id = gl_VertexID / 6, c = gl_VertexID - id * 6;
  ivec2 rq = ivec2(((id * 2) & ${ROW - 1}) << 1, (id * 2) / ${ROW});
  vec4 A = texelFetch(uRec, rq, 0), B = texelFetch(uRec, rq + ivec2(1, 0), 0), ring = texelFetch(uRec, rq + ivec2(2, 0), 0);
  int di = uDraw + DRAW_ID; ivec2 pq = ivec2((di & ${FQ - 1}) * ${PT}, di / ${FQ});
  vec4 M = texelFetch(uPar, pq, 0), eye = texelFetch(uPar, pq + ivec2(1, 0), 0), box = texelFetch(uPar, pq + ivec2(2, 0), 0) - uAt.xyxy;
  float ch = texelFetch(uPar, pq + ivec2(4, 0), 0).x;
  float fx = (c == 1 || c == 2 || c == 4) ? 1.0 : 0.0, fy = (c == 2 || c == 4 || c == 5) ? 1.0 : 0.0;
  vec2 r1 = (A.xy - eye.xy) + (B.xy - eye.zw), r2 = (A.zw - eye.xy) + (B.zw - eye.zw);
  vec2 p1 = vec2(M.x * r1.x + M.z * r1.y, M.y * r1.x + M.w * r1.y), p2 = vec2(M.x * r2.x + M.z * r2.y, M.y * r2.x + M.w * r2.y);
  float dy = p2.y - p1.y;
  vE = vec4(0.0); vCh = vec4(0.0);
  if (dy == 0.0) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
  // only the part of the edge in the box's rows (an end may be millions of px away), and of the box only what is to its right
  float t0 = clamp((box.y - 1.0 - p1.y) / dy, 0.0, 1.0), t1 = clamp((box.w + 1.0 - p1.y) / dy, 0.0, 1.0);
  float ta = min(t0, t1), tb = max(t0, t1);
  vec2 q1 = ta <= 0.0 ? p1 : p1 + (p2 - p1) * ta, q2 = tb >= 1.0 ? p2 : p1 + (p2 - p1) * tb;
  // as far right as the edge's ring reaches (beyond it the ring's edges cancel): the ring's box through the matrix, with what 32 bits may have lost
  vec2 ra = (ring.xy - eye.xy) - eye.zw, rb = (ring.zw - eye.xy) - eye.zw;
  float rx = M.x * (M.x > 0.0 ? rb.x : ra.x) + M.z * (M.z > 0.0 ? rb.y : ra.y);
  rx += 2.0 + 2e-6 * (abs(rx) + abs(M.x) * (abs(ring.x) + abs(ring.z)) + abs(M.z) * (abs(ring.y) + abs(ring.w)));
  float x0 = max(min(q1.x, q2.x) - 1.0, box.x), x1 = min(box.z, rx), y0 = max(min(q1.y, q2.y) - 1.0, box.y), y1 = min(max(q1.y, q2.y) + 1.0, box.w);
  if (tb <= ta || x0 >= x1 || y0 >= y1) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
  vE = vec4(q1, q2); vCh = vec4(float(ch == 0.0), float(ch == 1.0), float(ch == 2.0), float(ch == 3.0));
  gl_Position = clipPos(vec2(fx > 0.5 ? x1 : x0, fy > 0.5 ? y1 : y0));
}`;

const AREA_FS = `#version 300 es
precision highp float;
uniform vec2 uAt, uView;
flat in vec4 vE; flat in vec4 vCh;
out vec4 o;
float ramp(float u) { return u <= 0.0 ? 0.0 : (u >= 1.0 ? u - 0.5 : 0.5 * u * u); }
void main() {
  vec2 f = vec2(gl_FragCoord.x, uView.y - gl_FragCoord.y) - uAt;
  float s0 = max(min(vE.y, vE.w), f.y - 0.5), s1 = min(max(vE.y, vE.w), f.y + 0.5);
  if (s1 <= s0) discard;
  float inv = (vE.z - vE.x) / (vE.w - vE.y), xa = vE.x + (s0 - vE.y) * inv, xb = vE.x + (s1 - vE.y) * inv;
  float u0 = f.x + 0.5 - max(xa, xb), u1 = f.x + 0.5 - min(xa, xb);
  float cov = u1 - u0 < 1e-4 ? clamp(0.5 * (u0 + u1), 0.0, 1.0) : (ramp(u1) - ramp(u0)) / (u1 - u0);
  o = vCh * ((vE.w > vE.y ? 1.0 : -1.0) * (s1 - s0) * cov);
}`;

// the boxes of fills, in order: one draw for a stretch of them, each box from uPar (vertex 6 · n … of fill n)
const COVER_VS = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D;
uniform sampler2D uPar; uniform int uDraw; uniform vec2 uView;
flat out vec4 vCol; flat out vec4 vCh; flat out float vSolid;
void main() {
  int i = uDraw + gl_VertexID / 6, c = gl_VertexID - (gl_VertexID / 6) * 6; ivec2 pq = ivec2((i & ${FQ - 1}) * ${PT}, i / ${FQ});
  vec4 r = texelFetch(uPar, pq + ivec2(2, 0), 0), k = texelFetch(uPar, pq + ivec2(4, 0), 0);
  vCol = texelFetch(uPar, pq + ivec2(3, 0), 0);
  vCh = vec4(float(k.x == 0.0), float(k.x == 1.0), float(k.x == 2.0), float(k.x == 3.0)); vSolid = k.y;
  vec2 p = vec2((c == 1 || c == 2 || c == 4) ? r.z : r.x, (c == 2 || c == 4 || c == 5) ? r.w : r.y) / uView * 2.0 - 1.0;
  gl_Position = vec4(p.x, -p.y, 0.0, 1.0);
}`;

const COVER_FS = `#version 300 es
precision highp float; precision highp sampler2D;
uniform sampler2D uAcc;
flat in vec4 vCol; flat in vec4 vCh; flat in float vSolid;
out vec4 o;
void main() {
  float a = vSolid > 0.5 ? 1.0 : min(abs(dot(texelFetch(uAcc, ivec2(gl_FragCoord.xy), 0), vCh)), 1.0);
  if (a < 0.002) discard;
  o = vCol * a;
}`;

const mulP = (P, m) => [P[0] * m[0] + P[2] * m[1], P[1] * m[0] + P[3] * m[1], P[0] * m[2] + P[2] * m[3], P[1] * m[2] + P[3] * m[3], P[0] * m[4] + P[2] * m[5] + P[4], P[1] * m[4] + P[3] * m[5] + P[5]];

export class GlPaint {
  /** → a painter, or null where the card cannot do it (no WebGL2, no float targets, a software renderer). `onChange()`: the context was lost or came back. */
  static make(opts = {}) {
    if (typeof document === 'undefined') return null;
    if (safeGraphics()) { GlPaint.why = 'safe graphics'; return null; }   // FX.982
    try { const p = new GlPaint(opts); GlPaint.why = p.ok ? '' : 'not ready'; return p.ok ? p : null; } catch (err) { GlPaint.why = String(err?.message || err); console.warn('glpaint: not used —', GlPaint.why); return null; }
  }

  constructor({ onChange = null } = {}) {
    this.ok = false; this.gen = 0; this.stamp = 0; this.onChange = onChange;
    const c = this.canvas = document.createElement('canvas');
    c.width = c.height = 16;
    const gl = this.gl = c.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false, preserveDrawingBuffer: true, powerPreference: 'high-performance', failIfMajorPerformanceCaveat: graphicsChoice() !== 'card' });
    if (!gl) {   // refused for its speed: a second look without that condition, so the reason given is the true one
      const probe = document.createElement('canvas').getContext('webgl2'), soft = !!probe && softwareRenderer(probe);
      probe?.getExtension('WEBGL_lose_context')?.loseContext();
      if (soft) throw new Error('a software renderer');
    }
    if (!gl || typeof WebGL2RenderingContext === 'undefined' || !(gl instanceof WebGL2RenderingContext)) throw new Error('no WebGL2');
    // PERF.81: failIfMajorPerformanceCaveat does not refuse every software renderer (Chromium's SwiftShader, Mesa's llvmpipe on a
    // Linux machine with no GPU driver). There each copy of the card's picture onto the canvas took 1 to 3.5 s; the canvas code is faster.
    this.software = softwareRenderer(gl);   // the card was chosen all the same: Settings warns that it can be slow
    if (softwareGl(gl)) { const lose = gl.getExtension('WEBGL_lose_context'); if (lose) lose.loseContext(); throw new Error('a software renderer'); }
    c.addEventListener('webglcontextlost', (e) => { e.preventDefault(); this.ok = false; this.onChange?.(); });
    c.addEventListener('webglcontextrestored', () => { try { this.init(); } catch (err) { console.warn('glpaint:', err?.message || err); this.ok = false; } this.onChange?.(); });
    this.reg = typeof FinalizationRegistry !== 'undefined' ? new FinalizationRegistry((t) => { try { if (t.gen === this.gen) this.gl.deleteTexture(t.tex); } catch { /* the context is gone */ } }) : null;
    this.live = new Set();   // WeakRef of every page that has a texture
    this.B = [0, 0, 0, 0]; this.tb = [0, 0, 0, 0];
    this.eye = new Float32Array(4);
    this.colors = new Map();
    // the wave being gathered:
    this.rg = []; this.rPage = null; this.rP = null;   // record ranges (first, count) of the batches met since the page or matrix last changed
    this.lf = new Int32Array(LQ); this.lc = new Int32Array(LQ); this.lp = new Float32Array(LQ * 8); this.ln = 0;   // line draws: first vertex, vertices, parameters
    this.fq = new Float32Array(FQ * PT * 4); this.fg = new Array(FQ).fill(null); this.fn = 0;   // fills: parameters, batches
    this.ff = new Int32Array(FQ); this.fc = new Int32Array(FQ);
    this.fu = [0, 0, 0, 0]; this.fuOn = false;   // the box of the fills that use the sums
    this.ck = new Uint8Array(CMDS); this.ca = new Int32Array(CMDS); this.cb = new Int32Array(CMDS); this.cp = new Array(CMDS).fill(null); this.cn = 0;   // the list: 0 fills a…a+b / 1 line draws a…a+b of page cp
    this.dn = 0;   // records in the page of strokes for references too small to draw
    this.stats = { caches: 0, flushes: 0, waves: 0, draws: 0, ranges: 0, recs: 0, fills: 0, dots: 0, uploads: 0, upMs: 0 };
    this.init();
  }

  init() {
    const gl = this.gl;
    if (!gl.getExtension('EXT_color_buffer_float')) throw new Error('no float render targets');
    if (gl.getParameter(gl.MAX_TEXTURE_SIZE) < Math.max(2 * ROW, PAGE_ROWS)) throw new Error('textures too small');
    this.md = gl.getExtension('WEBGL_multi_draw');
    this.gen++;
    this.L = this.program(LINE_VS(!!this.md), LINE_FS, ['uRec', 'uPar', 'uLooks', 'uDraw', 'uAt', 'uView', 'uReach']);
    this.A = this.program(AREA_VS(!!this.md), AREA_FS, ['uRec', 'uPar', 'uDraw', 'uAt', 'uView']);
    this.C = this.program(COVER_VS, COVER_FS, ['uAcc', 'uPar', 'uDraw', 'uView']);
    gl.useProgram(this.L.p); gl.uniform1i(this.L.uRec, 0); gl.uniform1i(this.L.uLooks, 1); gl.uniform1i(this.L.uPar, 4);
    gl.useProgram(this.A.p); gl.uniform1i(this.A.uRec, 0); gl.uniform1i(this.A.uPar, 3);
    gl.useProgram(this.C.p); gl.uniform1i(this.C.uAcc, 2); gl.uniform1i(this.C.uPar, 3);
    this.nch = NCH;
    this.parTex = this.texture(3); this.parRow = 0;
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, FQ * PT, PAR_ROWS, 0, gl.RGBA, gl.FLOAT, null);
    this.linTex = this.texture(4);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, LQ * 2, LQ_ROWS, 0, gl.RGBA, gl.FLOAT, null);
    this.prog = null; this.fb = undefined; this.bl = -1; this.sc = null; this.page0 = null;
    this.looksTex = this.texture(1); this.looksData = new Float32Array(0); this.looksN = -1;
    this.dotPage = { data: new Float32Array(ROW * REC), rows: 1, n: 0 }; this.dotRows = 0; this.dotTex = this.texture(0);
    this.accTex = null; this.accFb = null; this.accW = 0; this.accH = 0; this.accDirty = null;
    this.ln = 0; this.fn = 0; this.cn = 0; this.dn = 0; this.fuOn = false; this.rg.length = 0;
    this.vao = gl.createVertexArray(); gl.bindVertexArray(this.vao);
    gl.disable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE); gl.enable(gl.BLEND); gl.enable(gl.SCISSOR_TEST);
    gl.clearColor(0, 0, 0, 0);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    this.text = new GlText(this);   // MW.960
    this.ok = true;
  }

  program(vs, fs, names) {
    const gl = this.gl;
    const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error('shader: ' + gl.getShaderInfoLog(o)); return o; };
    const p = gl.createProgram();
    gl.attachShader(p, sh(gl.VERTEX_SHADER, vs)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, fs)); gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error('program: ' + gl.getProgramInfoLog(p));
    const o = { p, stamp: -1 };
    for (const n of names) o[n] = gl.getUniformLocation(p, n);
    return o;
  }
  texture(unit) {
    const gl = this.gl, t = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    if (unit === 0) this.page0 = null;
    return t;
  }

  /** The card's canvas and the sum texture as big as the canvas drawn on. */
  size(w, h) {
    const gl = this.gl;
    if (this.canvas.width !== w || this.canvas.height !== h) { this.canvas.width = w; this.canvas.height = h; this.sc = null; }
    if (this.accW === w && this.accH === h && this.accTex) return;
    if (this.accTex) { gl.deleteTexture(this.accTex); gl.deleteFramebuffer(this.accFb); }
    this.accTex = this.texture(2);
    // 16 bits a channel: a sum is a few units, kept right to 1/1000 (COVER_FS drops what is under 1/500)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, w, h, 0, gl.RGBA, gl.HALF_FLOAT, null);
    this.accFb = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.accFb); this.fb = this.accFb;
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this.accTex, 0);
    if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) throw new Error('no float framebuffer');
    gl.disable(gl.SCISSOR_TEST); gl.clear(gl.COLOR_BUFFER_BIT); gl.enable(gl.SCISSOR_TEST); this.sc = null;
    this.accW = w; this.accH = h; this.accDirty = null;
  }

  // ---- state, set only when it changes ----
  use(pr) { if (this.prog !== pr) { this.gl.useProgram(pr.p); this.prog = pr; } }
  fbo(f) { if (this.fb !== f) { this.gl.bindFramebuffer(this.gl.FRAMEBUFFER, f); this.fb = f; } }
  blend(add) { if (this.bl !== add) { const gl = this.gl; if (add) gl.blendFunc(gl.ONE, gl.ONE); else gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); this.bl = add; } }
  scissor(x0, y0, x1, y1) {
    const s = this.sc;
    if (s && s[0] === x0 && s[1] === y0 && s[2] === x1 && s[3] === y1) return;
    this.gl.scissor(x0, this.canvas.height - y1, x1 - x0, y1 - y0);
    this.sc = [x0, y0, x1, y1];
  }

  /** A page's texture (uploaded when it has none). */
  texOf(page) {
    let h = page.gpu;
    if (!h || h.gen !== this.gen || h.owner !== this) {
      const gl = this.gl, t0 = performance.now();
      const tex = this.texture(0);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, 2 * ROW, page.rows, 0, gl.RGBA, gl.FLOAT, page.data);
      this.fresh = true;
      h = page.gpu = { tex, gen: this.gen, owner: this, used: 0, ref: new WeakRef(page) };
      this.live.add(h.ref);
      this.reg?.register(page, { tex, gen: this.gen });
      this.stats.uploads++; this.stats.upMs += performance.now() - t0;
    }
    h.used = this.now;
    return h.tex;
  }
  /** Textures of pages nobody holds any more, or not drawn for a while, are given back. */
  sweep() {
    for (const ref of this.live) {
      const page = ref.deref(), h = page?.gpu;
      if (page && h && h.gen === this.gen && h.owner === this && this.now - h.used < IDLE_MS) continue;
      if (h && h.gen === this.gen && h.owner === this) { this.gl.deleteTexture(h.tex); if (this.page0 === page) this.page0 = null; page.gpu = null; }
      this.live.delete(ref);
    }
  }
  /** The records of `page` on unit 0. */
  bindPage(page) {
    if (this.page0 === page) { if (page.gpu) page.gpu.used = this.now; return; }
    const gl = this.gl;
    gl.activeTexture(gl.TEXTURE0);
    if (page === this.dotPage) gl.bindTexture(gl.TEXTURE_2D, this.dotTex); else gl.bindTexture(gl.TEXTURE_2D, this.texOf(page));
    this.page0 = page;
  }

  /** A CSS colour → [r, g, b, a] in 0…1. */
  rgb(css) {
    let v = this.colors.get(css);
    if (v) return v;
    v = cssRgb(css);
    if (!v) {   // any other spelling: a canvas knows it
      this.cctx ||= document.createElement('canvas').getContext('2d');
      this.cctx.fillStyle = '#000'; this.cctx.fillStyle = css;
      v = cssRgb(this.cctx.fillStyle) || [0.5, 0.5, 0.5, 1];
    }
    if (this.colors.size > 4096) this.colors.clear();
    this.colors.set(css, v);
    return v;
  }
  /** The looks as the view shows them now: colour (view.ink) times alpha, and half the stroke's width in device px. */
  refreshLooks() {
    const F = this.F, gl = this.gl, n = looks.length, rows = Math.max(1, Math.ceil(n / (LOOK_W / 2)));
    if (this.looksData.length !== rows * LOOK_W * 4) { this.looksData = new Float32Array(rows * LOOK_W * 4); this.looksN = -1; }
    const a = this.looksData;
    let same = this.looksN === n;
    for (let i = 0; i < n; i++) {
      const l = looks[i], c = this.rgb(F.view.ink(l.color)), al = (l.alpha ?? 1) * c[3], o = i * 8;
      const r = c[0] * al, g = c[1] * al, b = c[2] * al, hw = (F.lwOn ? lwPixels(F.view.penLw(l.lw, l.color), F.ppm, F.view.lwScaleShown) : 1) * F.d / 2;
      if (same && (a[o] !== Math.fround(r) || a[o + 1] !== Math.fround(g) || a[o + 2] !== Math.fround(b) || a[o + 3] !== Math.fround(al) || a[o + 4] !== Math.fround(hw))) same = false;
      a[o] = r; a[o + 1] = g; a[o + 2] = b; a[o + 3] = al; a[o + 4] = hw;
    }
    if (same) return;
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, this.looksTex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, LOOK_W, rows, 0, gl.RGBA, gl.FLOAT, a);
    this.looksN = n;
  }

  /**
   * One picture (view.js's cache, built with `geo`) through T (world → CSS px), as view.drawCache draws it. `clip` { x0, y0, x1, y1 }
   * (CSS px in the pane): a viewport's box. → false when nothing was drawn (the caller draws another way).
   */
  drawCache(view, ctx, cache, T, clip = null) {
    const cv = ctx.canvas, gl = this.gl;
    if (this.ok && gl.isContextLost()) this.ok = false;   // (the event that says so comes later)
    if (!this.ok || !cv) return false;
    this.size(cv.width, cv.height);
    this.now = performance.now();
    const d = view.dpr, o = cache.origin, k = Math.hypot(T[0], T[1]), W = cv.width, H = cv.height;
    const bare = view.glPart === 'lines';   // a zoom under way: the card's part alone (the texts and pictures are laid on by view.js, as they last were)
    if (this.rec && !bare) this.rec.push({ cache, T: [T[0], T[1], T[2], T[3], T[4], T[5]], clip });
    if (!bare) this.pictures(view, ctx, cache, T, k);
    const base = [d * T[0], d * T[1], d * T[2], d * T[3], d * (T[0] * o.x + T[2] * o.y + T[4] + view.x0), d * (T[1] * o.x + T[3] * o.y + T[5] + view.y0)];
    const lwOn = !!view.lwShown, ppm = lwOn ? view.paperPxPerMm() : 0, mg = ((lwOn ? lwWidest(ppm, view.lwScaleShown) : 1) + 2) * d;   // the widest stroke
    const cl = (v, n) => (v < 0 ? 0 : v > n ? n : v);
    const css = { x0: Math.max(0, clip ? clip.x0 : 0), y0: Math.max(0, clip ? clip.y0 : 0), x1: Math.min(view.w, clip ? clip.x1 : view.w), y1: Math.min(view.h, clip ? clip.y1 : view.h) };   // what shows, CSS px in the pane
    const rect = { x0: cl(Math.floor(d * (css.x0 + view.x0)), W), y0: cl(Math.floor(d * (css.y0 + view.y0)), H), x1: cl(Math.ceil(d * (css.x1 + view.x0)), W), y1: cl(Math.ceil(d * (css.y1 + view.y0)), H) };   // …and on the canvas
    const runs = cache.runs, last = runs.length ? runs[runs.length - 1] : null;
    const tail = () => view.drawRun(ctx, { fills: [], lines: [], paths: [], masks: [], over: [], refs: [], texts: last && !bare ? lastTexts : [] }, T, k, d, cache, base, null, 0);   // construction lines, points, the last run's texts
    let lastTexts = last ? last.texts : [];
    const card = view.cardText !== false && !bare && !view.penMap && !view.vpAdj ? this.text : null;   // MW.960: texts the card draws (a plot style or an adjusted viewport: the canvas)
    if (rect.x1 <= rect.x0 || rect.y1 <= rect.y0) { tail(); return true; }
    const F = this.F = {
      view, ctx, T, rect, css, d, lwOn, ppm, base, pending: [], pend: new Set(),
      cull: { x0: rect.x0 - mg, y0: rect.y0 - mg, x1: rect.x1 + mg, y1: rect.y1 + mg },
      at: { x: (rect.x0 + rect.x1) / 2, y: (rect.y0 + rect.y1) / 2 }, reach: Math.hypot(rect.x1 - rect.x0, rect.y1 - rect.y0) / 2 + 2,
      dot: view.lod === false ? 0 : REF_DOT_PX,
    };
    F.dot2 = F.dot * F.dot;
    this.stamp++; this.stats.caches++;
    this.dots = null; this.rg.length = 0; this.rPage = null; this.rP = null; this.ln = 0; this.fn = 0; this.cn = 0; this.dn = 0; this.fuOn = false;
    this.refreshLooks();
    gl.viewport(0, 0, W, H);
    this.fbo(null); this.scissor(rect.x0, rect.y0, rect.x1, rect.y1); gl.clear(gl.COLOR_BUFFER_BIT);
    this.dirty = false;
    const lod = view.lod !== false && cache.t0 ? lodLevel(cache.t0, d * k, dotFor(cache.segs, view.lodDot)) : 0, kpx = d * k;
    for (const run of runs) {
      if (F.pending.length && run.under && run.under.some((q) => F.pend.has(q))) this.flush();   // something of this run lies over a text still to be drawn
      for (const f of run.fills) {
        if (f.form) this.refFills(f, base);
        else if (f.grad) { this.flush(); ctx.setTransform(base[0], base[1], base[2], base[3], base[4], base[5]); paintGradient(ctx, f.path, view.penMap ? { ...f.grad, stops: f.grad.stops.map(([at, c, op]) => (op === undefined ? [at, view.ink(c)] : [at, view.ink(c), op])) } : f.grad, f.alpha ?? 1); ctx.globalAlpha = 1; }   // ORS.7: the canvas paints gradients
        else this.fillBatch(f.g, base, this.fillColor(f.wipe ? null : f.color, (f.wipe || f.solid ? SOLID_ALPHA : 0.18) * (f.alpha ?? 1)));
      }
      this.lines(run.lines, 0, run.lines.length, base, kpx, lod);
      if (this.dots) this.endDots();
      if (run.masks?.length) {   // text background masks (WL.8): over the lines, under the text; then the lines drawn after a mask and across it
        for (const m of run.masks) this.fillBatch(m.g, base, this.fillColor(m.wipe || view.penMap?.mono ? null : m.color, 1));
        if (run.over?.length) for (const p of run.over) this.batch(p.g, base);
      }
      let texts = run.texts;
      if (card && texts.length) { texts = this.cardTexts(card, run, o, kpx); if (run === last) lastTexts = texts; }   // MW.960: → what is left to the canvas
      else if (!bare) this.text.stats.canvas += texts.length;
      if (run !== last && !bare && texts.length && this.textsShow(texts, T, k)) { F.pending.push(texts === run.texts ? run : { seq: run.seq, texts }); F.pend.add(run.seq); }
    }
    this.flush();
    if (this.fresh) {   // pages went to the card in this redraw: did they fit? (asked once then, not every redraw: the answer waits for the card)
      this.fresh = false;
      for (let e = gl.getError(); e !== gl.NO_ERROR; e = gl.getError()) if (e === gl.OUT_OF_MEMORY) throw new Error('the card has no room for the picture');   // view.js draws on the canvas instead
    }
    tail();
    if (this.now - (this.swept || 0) > 2000) { this.swept = this.now; this.sweep(); }
    this.F = null;
    return true;
  }

  /** MW.960: the run's texts the card draws join the wave, after its lines and masks. → the ones the canvas draws. */
  cardTexts(card, run, origin, kpx) {
    const F = this.F;
    if (this.dots) this.endDots();
    if (this.rg.length) this.endRanges();
    const b = card.batchOf(F.view, run, origin, F.view.textFamily);
    const rest = canvasTexts(b, run.texts, kpx);
    card.stats.card += run.texts.length - rest.length; card.stats.canvas += rest.length; card.stats.glyphs += b.count;
    if (b.count) {
      card.paint(F.view, b);
      if (this.cn === CMDS) this.wave(false);
      const q = this.cn++; this.ck[q] = 2; this.ca[q] = 0; this.cb[q] = 0; this.cp[q] = b;
    }
    return rest;
  }
  /** A picture's PDF pages and pictures (the canvas draws them, under the linework). */
  pictures(view, ctx, cache, T, k) {
    const d = view.dpr;
    const adj = view.vpAdj?.adj || null;   // MW.87: inside an adjusted viewport the pictures and PDF pages go through its function, as on the canvas (view.js drawCache)
    if (cache.pdfs?.length && view.pdfPaint) view.pdfPaint(ctx, cache.pdfs, T, { dpr: d, ox: view.x0, oy: view.y0, zoom: k, adj, onReady: () => view.invalidate(true) });
    if (cache.pictures?.length) drawPictures(ctx, adj ? cache.pictures.map((q) => pictureThrough(q, adj)) : cache.pictures, T, { doc: view.doc, dpr: d, ox: view.x0, oy: view.y0, onReady: () => view.invalidate(true) });
  }
  /** A full redraw of the view's own canvas begins / is over: its calls are kept (`calls`), for `layers`; `uploaded`: pages went to the card in it. */
  begin() { this.rec = []; this.up0 = this.stats.uploads; this.text.begin(); }
  end() { this.calls = this.rec; this.rec = null; this.layerOf = null; this.uploaded = this.stats.uploads !== this.up0; }
  /**
   * What the canvas drew in the last full redraw, on two canvases the size of the view's (made once per redraw, when first asked for):
   * → { under: its PDF pages and pictures, over: its texts } (null: there are none). A viewport's are cut to its box. view.js shows them
   * moved and scaled while a zoom is under way.
   */
  layers(view, like) {
    if (this.layerOf) return this.layerOf;
    const d = view.dpr, W = like.width, H = like.height, got = { under: null, over: null };
    const on = (key) => {
      if (got[key]) return got[key].getContext('2d');
      const c = this[key + 'Cv'] ||= document.createElement('canvas');
      if (c.width !== W || c.height !== H) { c.width = W; c.height = H; }
      const g = c.getContext('2d');
      g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, W, H);
      got[key] = c;
      return g;
    };
    const cut = (g, clip) => { g.save(); if (clip) { g.setTransform(d, 0, 0, d, d * view.x0, d * view.y0); g.beginPath(); g.rect(clip.x0, clip.y0, clip.x1 - clip.x0, clip.y1 - clip.y0); g.clip(); } };
    for (const { cache, T, clip } of this.calls || []) {
      const k = Math.hypot(T[0], T[1]);
      if ((cache.pdfs?.length && view.pdfPaint) || cache.pictures?.length) { const g = on('under'); cut(g, clip); this.pictures(view, g, cache, T, k); g.restore(); }
      if (cache.runs.some((r) => r.texts.length && this.textsShow(r.texts, T, k, clip || null))) {
        const g = on('over'); cut(g, clip);
        for (const r of cache.runs) if (r.texts.length) view.drawTexts(g, r.texts, T);
        g.restore();
      }
    }
    for (const key of ['under', 'over']) if (!got[key] && this[key + 'Cv']) { this[key + 'Cv'].width = this[key + 'Cv'].height = 0; this[key + 'Cv'] = null; }   // (its memory given back)
    return (this.layerOf = got);
  }

  /** Will view.drawTexts draw any of these (tall enough to read, on the canvas)? */
  textsShow(texts, T, k, box = undefined) {
    const c = box === undefined ? this.F.css : box || { x0: -Infinity, y0: -Infinity, x1: Infinity, y1: Infinity };
    for (const { e } of texts) {
      const hpx = e.h * k;
      if (hpx < 1.5) continue;
      const x = T[0] * e.x + T[2] * e.y + T[4], y = T[1] * e.x + T[3] * e.y + T[5], reach = (String(e.s).length + 2) * hpx * 1.5;
      if (x >= c.x0 - reach && y >= c.y0 - reach && x <= c.x1 + reach && y <= c.y1 + reach) return true;
    }
    return false;
  }

  /** The card's picture so far onto the canvas, then the texts that were waiting for it. */
  flush() {
    const F = this.F, ctx = F.ctx, r = F.rect;
    this.wave();
    if (this.dirty) {
      const w = r.x1 - r.x0, h = r.y1 - r.y0;
      ctx.save();
      ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
      ctx.drawImage(this.canvas, r.x0, r.y0, w, h, r.x0, r.y0, w, h);
      ctx.restore();
      this.fbo(null); this.scissor(r.x0, r.y0, r.x1, r.y1); this.gl.clear(this.gl.COLOR_BUFFER_BIT);
      this.dirty = false; this.stats.flushes++;
    }
    for (const run of F.pending) F.view.drawTexts(ctx, run.texts, F.T);
    F.pending.length = 0; F.pend.clear();
  }

  /** A fill's colour as the card blends it: [r, g, b, a], colour times alpha. `color` null: the background (a wipe). */
  fillColor(color, alpha) {
    const c = this.rgb(color === null ? this.F.view.colors.bg : this.F.view.ink(color)), a = alpha * c[3];
    return [c[0] * a, c[1] * a, c[2] * a, a];
  }

  /** The item's box on the canvas (into this.B) → 0 off the canvas, 1 too small to draw, 2 to draw (RefPainter.see). */
  see(it, P) {
    const b = it.b, B = this.B, c = this.F.cull;
    let X0 = Infinity, Y0 = Infinity, X1 = -Infinity, Y1 = -Infinity;
    for (let i = 0; i < 4; i++) {
      const x = i & 1 ? b.x1 : b.x0, y = i & 2 ? b.y1 : b.y0, X = P[0] * x + P[2] * y + P[4], Y = P[1] * x + P[3] * y + P[5];
      if (X < X0) X0 = X; if (X > X1) X1 = X; if (Y < Y0) Y0 = Y; if (Y > Y1) Y1 = Y;
    }
    if (!(X1 >= c.x0 && X0 <= c.x1 && Y1 >= c.y0 && Y0 <= c.y1)) return 0;
    B[0] = X0; B[1] = Y0; B[2] = X1; B[3] = Y1;
    const w = X1 - X0, h = Y1 - Y0;
    return w * w + h * h < this.F.dot2 ? 1 : 2;
  }

  /** Entries a…b of a run's lines (batches, marks, pieces of placed forms) through P; kpx = device px per unit of the list. */
  lines(L, a, b, P, kpx, lod) {
    for (let i = a; i < b; i++) {
      const e = L[i];
      if (e.item) { this.piece(e, P, kpx); continue; }
      if (e.lvl !== undefined ? e.lvl !== lod : e.cls < lod) continue;   // under a pixel at this zoom: its marks stand for it
      if (e.cv) { this.canvasLines(e, P, kpx); continue; }
      this.batch(e.g, P);
    }
  }
  /** VX.8b: a batch with its own caps and joins (api.strokes): what the card has drawn so far goes onto the canvas, then the canvas strokes it as view.drawRun does, so the ends and corners are the canvas's, in their place in the order. */
  canvasLines(e, P, kpx) {
    if (this.dots) this.endDots();
    this.flush();
    const F = this.F, ctx = F.ctx, v = F.view;
    ctx.save();
    ctx.setTransform(P[0], P[1], P[2], P[3], P[4], P[5]);
    ctx.globalAlpha = e.alpha ?? 1;
    ctx.strokeStyle = v.ink(e.color);
    ctx.lineWidth = (F.lwOn ? lwPixels(v.penLw(e.lw, e.color), F.ppm, v.lwScaleShown) : 1) * F.d / kpx;
    ctx.lineCap = e.cap || 'round'; ctx.lineJoin = e.join || 'round'; ctx.miterLimit = e.miter || 10;
    ctx.stroke(e.path);
    ctx.restore();
  }
  /** A piece of a placed form's lines (RefPainter.piece). */
  piece(pc, P, kpx) {
    const it = pc.item, fr = it.form.runs[it.j];
    // the item's matrix and whether it shows: worked out once per redraw and parent matrix (a run of a form comes as several pieces)
    let c = it.gl;
    if (!c || c.stamp !== this.stamp || c.P !== P) {
      const see = this.see(it, P);
      c = it.gl = { stamp: this.stamp, P, see, M: see === 2 ? mulP(P, it.m) : null, B: see === 1 ? this.B.slice() : null };
    }
    if (c.see < 2) {
      if (c.see === 1 && fr.look) { const B = this.B; B[0] = c.B[0]; B[1] = c.B[1]; B[2] = c.B[2]; B[3] = c.B[3]; this.addDot(fr.look); }
      return;
    }
    const kk = kpx * it.s, lod = this.F.dot ? lodLevel(it.form.t0, kk, this.F.dot) : 0;
    this.lines(fr.lines, pc.a, pc.b, c.M, kk, lod);
  }
  /** A batch's records that may show: their ranges wait in `rg` until the page or the matrix changes. */
  batch(g, P) {
    if (!g) return;
    if (this.rPage !== g.page || this.rP !== P) { if (this.rg.length) this.endRanges(); this.rPage = g.page; this.rP = P; }
    this.stats.recs += seenRanges(g, P, this.F.cull, this.rg);
  }
  /** The ranges waiting in `rg` join the wave: a draw each, with the matrix and the view point they are drawn through. */
  endRanges() {
    const r = this.rg, n = r.length >> 1;
    if (!n) return;
    if (this.ln + n > LQ * LQ_ROWS || this.cn === CMDS) this.wave(false);
    if (this.ln + n > this.lf.length) {
      const cap = Math.min(LQ * LQ_ROWS, Math.max(this.lf.length * 2, this.ln + n)), grow = (A, per) => { const b = new A.constructor(cap * per); b.set(A.subarray(0, this.ln * per)); return b; };
      this.lf = grow(this.lf, 1); this.lc = grow(this.lc, 1); this.lp = grow(this.lp, 8);
    }
    const P = this.rP, e = eyeOf(P, this.F.at.x, this.F.at.y, this.eye), lf = this.lf, lc = this.lc, lp = this.lp, a = this.ln, m = Math.min(n, lf.length - a);
    for (let i = 0; i < m; i++) {
      const o = (a + i) * 8;
      lf[a + i] = r[i * 2] * 6; lc[a + i] = r[i * 2 + 1] * 6;
      lp[o] = P[0]; lp[o + 1] = P[1]; lp[o + 2] = P[2]; lp[o + 3] = P[3]; lp[o + 4] = e[0]; lp[o + 5] = e[1]; lp[o + 6] = e[2]; lp[o + 7] = e[3];
    }
    this.ln = a + m;
    const c = this.cn - 1;
    if (c >= 0 && this.ck[c] === 1 && this.cp[c] === this.rPage && this.ca[c] + this.cb[c] === a) this.cb[c] += m;   // the same page as the draws before: one call
    else { const q = this.cn++; this.ck[q] = 1; this.ca[q] = a; this.cb[q] = m; this.cp[q] = this.rPage; }
    this.stats.ranges += m;
    if (m < n) { r.splice(0, m * 2); this.endRanges(); } else r.length = 0;   // (more ranges than a wave holds: the rest in the next)
  }

  /** A fill batch (or a text mask) through P in colour `col`: it joins the wave. */
  fillBatch(g, P, col) {
    if (!g || !(col[3] > 0)) return;
    const R = this.F.rect, b = boxThroughP(g.box, P, this.tb), w = b[2] - b[0], h = b[3] - b[1];
    if (w <= 1 && h <= 1) {   // under a pixel: that pixel, as much of it as the batch's box covers (no sums: thousands of them cost nothing)
      if (b[0] >= R.x1 || b[1] >= R.y1 || b[0] + 1 <= R.x0 || b[1] + 1 <= R.y0) return;
      const s = w * h;
      if (s > 0.002) this.addFill(null, null, [col[0] * s, col[1] * s, col[2] * s, col[3] * s], b[0], b[1], b[0] + 1, b[1] + 1);
      return;
    }
    const x0 = Math.max(R.x0, Math.floor(b[0]) - 1), y0 = Math.max(R.y0, Math.floor(b[1]) - 1), x1 = Math.min(R.x1, Math.ceil(b[2]) + 1), y1 = Math.min(R.y1, Math.ceil(b[3]) + 1);
    if (x1 > x0 && y1 > y0) this.addFill(g, P, col, x0, y0, x1, y1);
  }
  /** Batch g through P (null: the whole box, a reference too small to draw), its box in device px. */
  addFill(g, P, col, x0, y0, x1, y1) {
    if (this.rg.length) this.endRanges();   // the lines before it first
    const q = this.fq, W = PT * 4;
    let n = this.fn, ch = 0;
    if (n === FQ || this.cn === CMDS) { this.wave(false); n = 0; }
    if (g) {   // the first channel of sums no fill of the wave uses under this box
      for (; ch < this.nch; ch++) {
        let free = true;
        for (let i = 0, o = 0; i < n; i++, o += W) if (q[o + 16] === ch && q[o + 17] === 0 && q[o + 8] < x1 && q[o + 10] > x0 && q[o + 9] < y1 && q[o + 11] > y0) { free = false; break; }
        if (free) break;
      }
      if (ch === this.nch) { this.wave(false); n = 0; ch = 0; }
      const u = this.fu;
      if (!this.fuOn) { u[0] = x0; u[1] = y0; u[2] = x1; u[3] = y1; this.fuOn = true; }
      else { if (x0 < u[0]) u[0] = x0; if (y0 < u[1]) u[1] = y0; if (x1 > u[2]) u[2] = x1; if (y1 > u[3]) u[3] = y1; }
    }
    const o = n * W;
    if (g) { const e = eyeOf(P, this.F.at.x, this.F.at.y, this.eye); q[o] = P[0]; q[o + 1] = P[1]; q[o + 2] = P[2]; q[o + 3] = P[3]; q[o + 4] = e[0]; q[o + 5] = e[1]; q[o + 6] = e[2]; q[o + 7] = e[3]; }
    q[o + 8] = x0; q[o + 9] = y0; q[o + 10] = x1; q[o + 11] = y1;
    q[o + 12] = col[0]; q[o + 13] = col[1]; q[o + 14] = col[2]; q[o + 15] = col[3];
    q[o + 16] = ch; q[o + 17] = g ? 0 : 1;
    this.fg[n] = g; this.fn = n + 1;
    const c = this.cn - 1;
    if (c >= 0 && this.ck[c] === 0) this.cb[c]++;   // with the fills just before it: one call
    else { const k = this.cn++; this.ck[k] = 0; this.ca[k] = n; this.cb[k] = 1; this.cp[k] = null; }
  }
  /** The fills of a placed form (RefPainter.fills). */
  refFills(it, P) {
    const fr = it.form.runs[it.j], see = this.see(it, P);
    if (see < 2) {
      if (see === 1 && !fr.lb && fr.look) {   // only fills, too small: its box in its colour (one with lines gets its stroke in lines())
        const B = this.B, d = this.F.d;
        this.addFill(null, null, this.fillColor(fr.look.color, SOLID_ALPHA * (fr.look.alpha ?? 1)), B[0], B[1], B[0] + Math.max(B[2] - B[0], d), B[1] + Math.max(B[3] - B[1], d));
      }
      return;
    }
    const M = mulP(P, it.m);
    for (const f of fr.fills) {
      if (f.form) this.refFills(f, M);
      else this.fillBatch(f.g, M, this.fillColor(f.wipe ? null : f.color, (f.wipe || f.solid ? SOLID_ALPHA : 0.18) * (f.alpha ?? 1)));
    }
  }

  /** A reference too small to draw: one stroke along its box, one per look and half pixel (RefPainter.addDot). */
  addDot(look) {
    const B = this.B, id = lookId(look.color, look.lw, look.alpha ?? 1);
    const d = this.dots ||= { at: new Set(), a: [] };
    const cell = (Math.round(B[0] * 2) * 131072 + Math.round(B[1] * 2)) * 4096 + (id & 4095);
    if (d.at.has(cell)) return;
    d.at.add(cell);
    const x2 = B[2] - B[0] + (B[3] - B[1]) < 0.25 ? B[0] + 0.25 : B[2];   // (never of no length)
    d.a.push(B[0], B[1], x2 - B[0], B[3] - B[1], 0, 0, id, 0);
  }
  /** The strokes gathered by addDot join the wave: records in device px, in a page of their own. */
  endDots() {
    const d = this.dots;
    this.dots = null;
    if (!d || !d.a.length) return;
    if (this.rg.length) this.endRanges();
    const n = d.a.length / REC, pg = this.dotPage;
    if (this.dn + n > ROW * 1024) { this.wave(false); if (n > ROW * 1024) return; }
    if ((this.dn + n) * REC > pg.data.length) { const b = new Float32Array(Math.max(pg.data.length * 2, Math.ceil((this.dn + n) / ROW) * ROW * REC)); b.set(pg.data.subarray(0, this.dn * REC)); pg.data = b; }
    pg.data.set(d.a, this.dn * REC);
    this.rg.push(this.dn, n); this.rPage = pg; this.rP = IDENT;
    this.endRanges(); this.rPage = null; this.rP = null;
    this.dn += n; this.stats.dots += n;
  }

  /**
   * What was gathered goes to the card: the draws' parameters, the sums of every fill, then the list in order. `all` false: the
   * ranges still waiting in `rg` stay (the caller is in the middle of handing them over).
   */
  wave(all = true) {
    if (all && this.rg.length) this.endRanges();
    const cn = this.cn;
    if (!cn) return;
    const gl = this.gl, F = this.F, R = F.rect, W = this.canvas.width, H = this.canvas.height, fn = this.fn, ln = this.ln;
    if (looks.length !== this.looksN) this.refreshLooks();   // a look first met in this wave (a reference's stroke)
    let base = 0;
    if (fn) {
      const row = this.parRow = (this.parRow + 1) % PAR_ROWS;
      base = row * FQ;
      gl.activeTexture(gl.TEXTURE3);
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, row, PT * fn, 1, gl.RGBA, gl.FLOAT, this.fq, 0);
    }
    if (ln) {
      const rows = Math.ceil(ln / LQ);
      if (this.lp.length < rows * LQ * 8) { const b = new Float32Array(rows * LQ * 8); b.set(this.lp.subarray(0, ln * 8)); this.lp = b; }
      gl.activeTexture(gl.TEXTURE4);
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, LQ * 2, rows, gl.RGBA, gl.FLOAT, this.lp, 0);
    }
    if (this.dn) {
      const pg = this.dotPage, rows = Math.ceil(this.dn / ROW);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.dotTex); this.page0 = pg;
      if (this.dotRows < rows) { gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, 2 * ROW, rows, 0, gl.RGBA, gl.FLOAT, pg.data, 0); this.dotRows = rows; }
      else gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 2 * ROW, rows, gl.RGBA, gl.FLOAT, pg.data, 0);
    }
    if (this.fuOn) {   // the sums: every fill's edges, a stretch of fills in one page per call
      this.fuOn = false;
      this.fbo(this.accFb);
      const d = this.accDirty, u = this.fu, fg = this.fg;
      if (d) { this.scissor(d[0], d[1], d[2], d[3]); gl.clear(gl.COLOR_BUFFER_BIT); }   // the sums of the wave before
      this.accDirty = [u[0], u[1], u[2], u[3]];
      this.scissor(R.x0, R.y0, R.x1, R.y1); this.blend(true);
      const A = this.A;
      this.use(A);
      if (A.stamp !== this.stamp) { A.stamp = this.stamp; gl.uniform2f(A.uAt, F.at.x, F.at.y); gl.uniform2f(A.uView, W, H); }
      const f = this.ff, c = this.fc;
      for (let i = 0, j; i < fn; i = j) {
        let page = null;
        for (j = i; j < fn; j++) {
          const g = fg[j];
          if (g) { if (page && g.page !== page) break; page = g.page; }
          f[j - i] = g ? g.first * 3 : 0; c[j - i] = g ? g.count * 3 : 0;   // (two records an edge)
        }
        if (!page) continue;
        this.bindPage(page);
        if (this.md) { gl.uniform1i(A.uDraw, base + i); this.md.multiDrawArraysWEBGL(gl.TRIANGLES, f, 0, c, 0, j - i); }
        else for (let k = 0; k < j - i; k++) if (c[k]) { gl.uniform1i(A.uDraw, base + i + k); gl.drawArrays(gl.TRIANGLES, f[k], c[k]); }
      }
    }
    // the list, in order
    this.fbo(null); this.blend(false); this.scissor(R.x0, R.y0, R.x1, R.y1);
    const L = this.L, C = this.C, ck = this.ck, ca = this.ca, cb = this.cb, cp = this.cp;
    for (let i = 0; i < cn; i++) {
      const a = ca[i], b = cb[i];
      if (ck[i] === 2) { this.text.draw(cp[i]); cp[i] = null; }
      else if (ck[i] === 0) {
        this.use(C);
        if (C.stamp !== this.stamp) { C.stamp = this.stamp; C.base = -1; gl.uniform2f(C.uView, W, H); }
        if (C.base !== base) { C.base = base; gl.uniform1i(C.uDraw, base); }
        gl.drawArrays(gl.TRIANGLES, a * 6, b * 6);
      } else {
        this.use(L);
        if (L.stamp !== this.stamp) { L.stamp = this.stamp; gl.uniform2f(L.uAt, F.at.x, F.at.y); gl.uniform2f(L.uView, W, H); gl.uniform1f(L.uReach, F.reach); }
        this.bindPage(cp[i]);
        if (this.md) { gl.uniform1i(L.uDraw, a); this.md.multiDrawArraysWEBGL(gl.TRIANGLES, this.lf, a, this.lc, a, b); }
        else for (let k = a; k < a + b; k++) { gl.uniform1i(L.uDraw, k); gl.drawArrays(gl.TRIANGLES, this.lf[k], this.lc[k]); }
        cp[i] = null;
      }
    }
    for (let i = 0; i < fn; i++) this.fg[i] = null;
    this.stats.waves++; this.stats.draws += cn; this.stats.fills += fn;
    this.fn = 0; this.ln = 0; this.cn = 0; this.dn = 0;
    this.dirty = true;
  }

  /** What the card is, for a report. */
  info() {
    const gl = this.gl, e = gl.getExtension('WEBGL_debug_renderer_info');
    let bytes = 0, pages = 0;
    for (const ref of this.live) { const p = ref.deref(); if (p?.gpu?.gen === this.gen) { bytes += p.data.byteLength; pages++; } }
    return { ok: this.ok, text: this.text ? { ...this.text.stats } : null, renderer: e ? gl.getParameter(e.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER), multiDraw: !!this.md, pages, bytes, looks: looks.length };
  }
}
