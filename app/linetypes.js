/* SPDX-License-Identifier: Apache-2.0 */
/**
 * linetypes.js — linetypes and lineweights (0.4 C8; owner: cad-files). DOM-free: walk.js (screen and plot), the file
 * readers and writers, and bin/test-cadcraft.mjs use it.
 *
 * Data (doc.js): a layer has `linetype` (name; 'Continuous' by default) and `lineweight` (mm; -3 = default); an object
 * may have `lt` (a linetype name, 'ByBlock'; absent = by layer), `lw` (mm, -2 = by block, -3 = default; absent = by
 * layer) and `lts` (its own linetype scale, default 1). `doc.linetypes` holds the patterns a file brought (name →
 * { name, description, pattern, shapes? }); `doc.meta.ltscale` is the drawing's LTSCALE (default 1); `doc.meta.psltscale` 1 (a file
 * said so: PSLTSCALE) = a viewport draws the model's dashes at their size on paper (walk.js vpLtScale).
 *
 *   STANDARD                  the usual linetypes (inch definitions; ×25.4 in a metric drawing, as the ISO file has them)
 *   linetypeNames(doc)        every linetype the drawing can use: Continuous, the file's, the standard ones
 *   patternOf(doc, name)      → dash pattern in drawing units ([+dash, −gap, 0 dot, …]) | null (continuous / unknown)
 *   LINEWEIGHTS               the standard lineweights in mm (as AutoCAD lists them); DEFAULT_LW 0.25
 *   resolveLt(doc, e, byBlock, parentLayer) / resolveLw(…)   the object's own, its block's, or its layer's
 *   dashSpans(lens, pattern, scale, o)   where the dashes fall on runs of lines, centred on each run as AutoCAD lays them out
 *   dashPrims(prims, pattern, scale, o)  → the dashes of geom.js primitives (L, A), or the primitives as they are when the
 *                             pattern is too fine to show (more than MAX_DASHES pieces)
 *   shapesOf(doc, name) · shapeMarks(shapes, marks, scale) · ltShapeStrokes(file, n)   the shapes and texts of a complex
 *                             linetype (a linetype's `shapes`: [{ el, n, file } | { el, text, style }, + x, y, s, r, abs, up])
 *   ltLabel(name) · lwLabel(mm)   names for menus and the history
 */
import { t } from './i18n.js';
import { hatchIsMetric } from './hatch.js';

const X = (k, p) => p.map((v) => v * k);
const base = {
  DASHED: [0.5, -0.25], HIDDEN: [0.25, -0.125], CENTER: [1.25, -0.25, 0.25, -0.25], PHANTOM: [1.25, -0.25, 0.25, -0.25, 0.25, -0.25],
  DOT: [0, -0.25], DASHDOT: [0.5, -0.25, 0, -0.25], BORDER: [0.5, -0.25, 0.5, -0.25, 0, -0.25], DIVIDE: [0.5, -0.25, 0, -0.25, 0, -0.25],
};
/** name → pattern in inches (the standard definitions; "2" = half size, "X2" = double size). */
export const STANDARD = Object.freeze(Object.fromEntries(Object.entries(base).flatMap(([n, p]) => [[n, p], [n + '2', X(0.5, p)], [n + 'X2', X(2, p)]])));
export const LINEWEIGHTS = Object.freeze([0, 0.05, 0.09, 0.13, 0.15, 0.18, 0.2, 0.25, 0.3, 0.35, 0.4, 0.5, 0.53, 0.6, 0.7, 0.8, 0.9, 1, 1.06, 1.2, 1.4, 1.58, 2, 2.11]);
export const DEFAULT_LW = 0.25;
const MAX_DASHES = 20000;

const isCont = (n) => !n || /^continuous$/i.test(n);
const isByLayer = (n) => n === undefined || n === null || /^bylayer$/i.test(n);
const isByBlock = (n) => typeof n === 'string' && /^byblock$/i.test(n);

export function linetypeNames(doc) {
  const out = ['Continuous'];
  for (const n of doc?.linetypes?.keys?.() || []) if (!out.some((x) => x.toUpperCase() === n.toUpperCase())) out.push(n);
  for (const n of Object.keys(STANDARD)) if (!out.some((x) => x.toUpperCase() === n)) out.push(n);
  return out;
}

/** The dash pattern of a linetype in drawing units, or null when it draws continuous. */
export function patternOf(doc, name) {
  if (isCont(name) || isByLayer(name) || isByBlock(name)) return null;
  const own = doc?.linetypes?.get?.(name) || [...(doc?.linetypes?.values?.() || [])].find((l) => l.name.toUpperCase() === String(name).toUpperCase());
  if (own) return usable(own.pattern) ? own.pattern : null;
  const std = STANDARD[String(name).toUpperCase()];
  if (!std) return null;
  return hatchIsMetric({}, doc) ? X(25.4, std) : std;
}
const usable = (p) => Array.isArray(p) && p.length >= 2 && p.every(Number.isFinite) && p.reduce((s, v) => s + Math.abs(v), 0) > 1e-12 && p.some((v) => v < 0);

/** The linetype an object draws with: its own, its block's (ByBlock), or its layer's. */
export function resolveLt(doc, e, byBlock = null, parentLayer = null) {
  let n = e.lt;
  if (isByBlock(n)) n = byBlock ?? 'Continuous';
  if (isByLayer(n)) { const ln = e.layer === '0' && parentLayer ? parentLayer : e.layer; n = doc.layers.get(ln)?.linetype || 'Continuous'; }
  return n;
}
/** The lineweight an object draws with (mm; -3 = the default): its own, its block's, or its layer's. */
export function resolveLw(doc, e, byBlock = null, parentLayer = null) {
  let w = e.lw;
  if (w === -2) w = byBlock ?? -3;
  if (w === undefined || w === null || w === -1) { const ln = e.layer === '0' && parentLayer ? parentLayer : e.layer; w = doc.layers.get(ln)?.lineweight ?? -3; }
  return Number.isFinite(w) ? w : -3;
}

const lenOf = (q) => (q.k === 'L' ? Math.hypot(q.x2 - q.x1, q.y2 - q.y1) : q.r * Math.abs(sweep(q)));

/**
 * Where the dashes of a pattern fall on runs of lines, as AutoCAD lays a linetype out: a run of length L holds
 * k = floor(L / period) whole patterns, centred on it. It starts and ends in the middle of the pattern's first dash, each end longer
 * by half of what is left over ((L − k·period) / 2), so both ends look alike and a line always begins and ends with a dash. A run
 * shorter than one pattern is drawn whole. (Measured on AutoCAD 2027: DASHED ×5 on segments of 10.49, 14.81 and 19.16; a pattern
 * of 2.9 on 14.25; one of 1.06 along a polyline of 10.21.)
 *   lens     the length of each primitive, in order
 *   each     true = every primitive is a run of its own (a polyline without linetype generation), else they are one run
 *   at       a Set of pattern element numbers whose ends are wanted (the elements that carry a shape or a text), with
 *   marks    the array they are added to: { el, i (primitive), f (fraction of its length) }
 * → [{ i, f0, f1 }] in order, or null when the pattern is not drawn (none, or too fine to see: more than MAX_DASHES pieces).
 */
export function dashSpans(lens, pattern, scale = 1, { each = false, at = null, marks = null, phase } = {}) {
  if (!pattern || !(scale > 0)) return null;
  const p = pattern.map((v) => v * scale), n = p.length;
  const period = p.reduce((s, v) => s + Math.abs(v), 0);
  if (!(period > 1e-12)) return null;
  let total = 0;
  for (const l of lens) if (l > 0) total += l;
  if (total / period * n > MAX_DASHES) return null;   // too fine to see: drawn continuous
  const dot = period * 0.01, eps = period * 1e-9, out = [];
  const put = (i, f0, f1) => {
    const b = out[out.length - 1];
    if (b && b.i === i && Math.abs(b.f1 - f0) < 1e-9 && f1 > f0) b.f1 = f1; else out.push({ i, f0, f1 });   // a dash that follows a dash is one dash
  };
  const run = (from, to, L) => {   // the primitives [from, to) are one run of length L
    const k = Math.floor(L / period + 1e-9);
    if (phase === undefined && k < 1) { for (let i = from; i < to; i++) if (lens[i] > 0) out.push({ i, f0: 0, f1: 1 }); return; }
    const half = Math.abs(p[0]) / 2 + Math.max(0, (L - k * period) / 2);
    let i = from, s = 0, last = -1;   // the primitive the pen is on and how far along it; the last one with a length
    for (let j = from; j < to; j++) if (lens[j] > 0) last = j;
    const adv = () => { while (i < to && (!(lens[i] > 0) || s >= lens[i] - eps)) { i++; s = 0; } };
    const go = (el, len, draw, mark) => {
      if (len <= eps) {   // a dot
        adv();
        if (draw && i < to) out.push({ i, f0: s / lens[i], f1: Math.min(lens[i], s + dot) / lens[i] });
        else if (draw && last >= 0) out.push({ i: last, f0: Math.max(0, 1 - dot / lens[last]), f1: 1 });
      }
      for (let left = len; left > eps;) {
        adv();
        if (i >= to) break;
        const step = Math.min(left, lens[i] - s);
        if (draw) put(i, s / lens[i], (s + step) / lens[i]);
        s += step; left -= step;
      }
      if (mark && marks && at && at.has(el)) { if (i < to) marks.push({ el, i, f: Math.min(1, s / lens[i]) }); else if (last >= 0) marks.push({ el, i: last, f: 1 }); }
    };
    if (phase !== undefined) {   // VX.8 (api.strokes): the pattern starts at the run's start, `phase` units into it, as SVG's stroke-dasharray does; no centering
      let el = 0, rem = ((phase % period) + period) % period;
      while (rem > 0 && rem >= Math.abs(p[el]) - eps) { rem -= Math.abs(p[el]); el = (el + 1) % n; }
      go(el, Math.abs(p[el]) - rem, p[el] >= 0, false);
      for (let guard = 0; guard < MAX_DASHES * 2; guard++) { adv(); if (i >= to) break; el = (el + 1) % n; go(el, Math.abs(p[el]), p[el] >= 0, false); }
      return;
    }
    go(0, half, p[0] >= 0, true);
    for (let j = 0; j < k; j++) {
      for (let el = 1; el < n; el++) go(el, Math.abs(p[el]), p[el] >= 0, true);
      go(0, j === k - 1 ? half : Math.abs(p[0]), p[0] >= 0, j < k - 1);
    }
  };
  if (each) lens.forEach((l, i) => { if (l > 0) run(i, i + 1, l); });
  else run(0, lens.length, total);
  return out;
}

/**
 * Dashes of geom.js primitives: L {x1,y1,x2,y2} and A {cx,cy,r,a0,a1,rev?}, laid out as dashSpans says (o.each: every primitive
 * its own run). `o.marks` (with `o.at`) comes back filled with { el, x, y, a }: where pattern element `el` ends and the direction
 * the line runs there. The primitives as they are when the pattern is not drawn.
 */
export function dashPrims(prims, pattern, scale = 1, o = {}) {
  const sp = dashSpans(prims.map(lenOf), pattern, scale, o);
  if (!sp) return prims;
  if (o.marks) for (const m of o.marks) Object.assign(m, pointOn(prims[m.i], m.f));
  return sp.map((d) => (d.f0 <= 0 && d.f1 >= 1 ? prims[d.i] : piece(prims[d.i], d.f0, d.f1)));
}
const sweep = (q) => { let d = q.a1 - q.a0; while (d <= 0) d += 2 * Math.PI; return d; };
/** The part [f0, f1] (fractions of its length) of one primitive. */
export function piece(q, f0, f1) {
  if (q.k === 'L') return { k: 'L', x1: q.x1 + (q.x2 - q.x1) * f0, y1: q.y1 + (q.y2 - q.y1) * f0, x2: q.x1 + (q.x2 - q.x1) * f1, y2: q.y1 + (q.y2 - q.y1) * f1 };
  const sw = sweep(q);
  if (q.rev) { const b0 = q.a1 - sw * f1, b1 = q.a1 - sw * f0; return { ...q, a0: b0, a1: b1 }; }
  return { ...q, a0: q.a0 + sw * f0, a1: q.a0 + sw * f1 };
}
/** The point at fraction f of a primitive and the direction (radians) it runs there. */
export function pointOn(q, f) {
  if (q.k === 'L') return { x: q.x1 + (q.x2 - q.x1) * f, y: q.y1 + (q.y2 - q.y1) * f, a: Math.atan2(q.y2 - q.y1, q.x2 - q.x1) };
  const sw = sweep(q), ang = q.rev ? q.a1 - sw * f : q.a0 + sw * f;
  return { x: q.cx + q.r * Math.cos(ang), y: q.cy + q.r * Math.sin(ang), a: ang + (q.rev ? -Math.PI / 2 : Math.PI / 2) };
}

// ---------------------------------------------------------------------------
// Shapes and text in a pattern (complex linetypes)

/**
 * The shapes complex linetypes usually name, from the shape file every program that draws them brings (ltypeshp): strokes
 * [x, y, x, y, …] in the shape's own units, from the pen's place at (0, 0). 132 (the square of FENCELINE2) was measured on AutoCAD's
 * screen; the others follow their published definitions. A shape file the person loaded (shx-text.js) is asked first.
 */
const round = (cx, cy, r, a0, a1, n) => { const o = []; for (let i = 0; i <= n; i++) { const a = a0 + (a1 - a0) * i / n; o.push(cx + r * Math.cos(a), cy + r * Math.sin(a)); } return o; };
const LT_SHAPES = {
  130: [[0, 0, 0, 1], [0, 0, 0, -1]],                                   // TRACK1: a tick across the line
  131: [[0, 0, 1, 1, 2, 0]],                                            // ZIG: up and down again
  132: [[0, 0, 0, 1, 2, 1, 2, -1, 0, -1, 0, 0]],                        // BOX: a square two units wide, the line through its middle
  133: [round(1, 0, 1, Math.PI, -Math.PI, 24)],                         // CIRC1: a circle of radius 1, starting at its left
  134: [[0, 0, ...round(1, 2, 2, Math.PI, 0, 12), 2, 0]],               // BAT: one loop of batting
};
let shapeSource = null;
/** (file name, shape number) → strokes | null: the shapes of a loaded shape file (shx-text.js installs it). */
export function setLtShapeSource(fn) { shapeSource = fn; }
/** The strokes of shape `n` of `file`, or null when nothing knows it. */
export function ltShapeStrokes(file, n) {
  let s = null;
  try { s = shapeSource ? shapeSource(file, n) : null; } catch { s = null; }
  if (s) return s;
  return /^ltypeshp(\.sh[xp])?$/i.test(String(file || '').split(/[\\/]/).pop()) ? LT_SHAPES[n] || null : null;
}

/** A file's shapes and texts of one linetype, cleaned: [{ el, n, file } | { el, text, style }, + x, y, s, r, abs?, up?] (at most 64). */
export function cleanLtShapes(list) {
  if (!Array.isArray(list)) return null;
  const fin = (v, d) => (Number.isFinite(v) ? v : d), out = [];
  for (const q of list.slice(0, 64)) {
    if (!q || !Number.isInteger(q.el) || q.el < 0 || q.el > 63) continue;
    const base = { el: q.el, x: fin(q.x, 0), y: fin(q.y, 0), s: q.s > 0 && Number.isFinite(q.s) ? q.s : 1, r: fin(q.r, 0), ...(q.abs ? { abs: true } : {}), ...(q.up ? { up: true } : {}) };
    if (typeof q.text === 'string' && (q.text || !Number.isInteger(q.n))) out.push({ ...base, text: q.text.slice(0, 64), style: typeof q.style === 'string' ? q.style.slice(0, 255) : '' });
    else if (Number.isInteger(q.n) && q.n > 0 && q.n < 65536) out.push({ ...base, n: q.n, file: typeof q.file === 'string' ? q.file.slice(0, 255) : '' });
  }
  return out.length ? out : null;
}

/** The shapes and texts of a drawing's own linetype, or null (a plain pattern, a standard linetype). */
export function shapesOf(doc, name) {
  if (isCont(name) || isByLayer(name) || isByBlock(name)) return null;
  const own = doc?.linetypes?.get?.(name) || [...(doc?.linetypes?.values?.() || [])].find((l) => l.name.toUpperCase() === String(name).toUpperCase());
  return own && Array.isArray(own.shapes) && own.shapes.length ? own.shapes : null;
}

/**
 * What a linetype's shapes and texts draw at the marks dashPrims found (`scale` = the linetype scale the dashes were cut with):
 * { prims: the lines of the shapes, texts: [{ x, y, k (the text's scale), rot, s, style, up }] }. A shape or text is put where its
 * pattern element ends, moved by its offset (x along the line, y to its left) and turned with the line (or by its own angle
 * alone: `abs`).
 */
export function shapeMarks(shapes, marks, scale = 1) {
  const prims = [], texts = [];
  const by = new Map();
  for (const q of shapes) { const l = by.get(q.el); if (l) l.push(q); else by.set(q.el, [q]); }
  for (const m of marks) {
    for (const q of by.get(m.el) || []) {
      const c = Math.cos(m.a), s = Math.sin(m.a);
      const ox = m.x + (q.x * c - q.y * s) * scale, oy = m.y + (q.x * s + q.y * c) * scale;
      const rot = q.abs ? q.r : m.a + q.r, k = q.s * scale;
      if (q.text) { texts.push({ x: ox, y: oy, k, rot, s: q.text, style: q.style, up: !!q.up }); continue; }
      const st = ltShapeStrokes(q.file, q.n);
      if (!st) continue;
      const rc = Math.cos(rot) * k, rs = Math.sin(rot) * k;
      for (const line of st) for (let i = 0; i + 3 < line.length; i += 2) {
        prims.push({ k: 'L', x1: ox + line[i] * rc - line[i + 1] * rs, y1: oy + line[i] * rs + line[i + 1] * rc, x2: ox + line[i + 2] * rc - line[i + 3] * rs, y2: oy + line[i + 2] * rs + line[i + 3] * rc });
      }
    }
  }
  return { prims, texts };
}

export const ltLabel = (n) => (isByLayer(n) ? t('lt.bylayer') : isByBlock(n) ? t('lt.byblock') : isCont(n) ? t('lt.continuous') : String(n));
export const lwLabel = (w) => (w === undefined || w === null || w === -1 ? t('lt.bylayer') : w === -2 ? t('lt.byblock') : w === -3 ? t('lw.default') : t('lw.mm', { mm: w.toFixed(2) }));
