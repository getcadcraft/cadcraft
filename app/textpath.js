/* SPDX-License-Identifier: Apache-2.0 */
/**
 * textpath.js — text along a curve (suggestion 2177): the geometry behind TEXTPATH (textpath-cmd.js). DOM-free:
 * bin/test-textpath-cad.mjs runs it in Node. The result is one ordinary TEXT per character, each centred on its own insertion
 * point and turned to the curve, so DWG, DXF, plot and every other program show it as it is drawn here. It is not tied to the
 * curve afterwards.
 *
 *   pathOf(e) → { segs, closed, kind } | null            a line, arc, circle, polyline (with arcs), spline or ellipse
 *   layoutText(path, chars, widths, o) → { glyphs: [{ ch, x, y, rot }], reversed } | { error: 'long' | 'tight' | 'empty', need?, have? }
 *       o: { h, side: 'above' | 'below', offset, just: 'left' | 'center' | 'right' | 'fit', spacing, flip, at: {x, y} | null,
 *            keep: true = the text runs the way the curve is drawn (api.text.onPath; the command reads open curves left to right),
 *            start: { frac: 0..1 } | { dist } = where along the curve the text starts (`just`: 'left' starts there, 'center' is centered on it,
 *            'right' ends there; a closed curve counts from its first point; without it the whole curve / the top of a closed one) }
 *   textPathEntities(path, chars, widths, proto, o, base) → { glyphs, reversed, overlap, entities } | { error, need?, have? }   (the TEXTPATH command and api.text.onPath build with it)
 *   splitText(s) → the characters as a person counts them (%%d, %%p, %%c read as °, ±, Ø) · needsShaping(s)
 *
 * Lengths along the curve are measured where the middle of the letters runs (`mid` from the curve), not on the curve itself:
 * outside an arc the letters would otherwise spread apart, inside it they would run into each other.
 */
import { bulgeArc, ellipsePoints } from './geom.js';
import { points as splinePoints, valid as splineValid } from './spline.js';

const TAU = Math.PI * 2;
const EPS = 1e-9;
const SQUEEZE = 0.2;   // where the letters' middle line is shorter than this share of the curve, a letter has no room

const line = (x1, y1, x2, y2) => ({ k: 'L', x1, y1, x2, y2, len: Math.hypot(x2 - x1, y2 - y1) });
const arc = (cx, cy, r, a0, sweep) => ({ k: 'A', cx, cy, r, a0, sweep, len: r * Math.abs(sweep) });

function sampled(pts) {
  const out = [];
  for (let i = 0; i + 1 < pts.length; i++) { const s = line(pts[i].x, pts[i].y, pts[i + 1].x, pts[i + 1].y); if (s.len > EPS) out.push({ ...s, smooth: true }); }
  return out;
}

/** The curve of a drawing object as pieces in order, from its start to its end. */
export function pathOf(e) {
  let segs = [], closed = false;
  switch (e?.type) {
    case 'line': segs = [line(e.x1, e.y1, e.x2, e.y2)]; break;
    case 'arc': { let sw = ((e.a1 - e.a0) % TAU + TAU) % TAU; if (sw < EPS) sw = TAU; segs = [arc(e.cx, e.cy, e.r, e.a0, sw)]; break; }
    case 'circle': segs = [arc(e.cx, e.cy, e.r, Math.PI / 2, -TAU)]; closed = true; break;
    case 'poly': {
      const v = e.pts || [], n = v.length;
      for (let i = 0; i < (e.closed ? n : n - 1); i++) {
        const p = v[i], q = v[(i + 1) % n];
        if (Math.hypot(q.x - p.x, q.y - p.y) <= EPS) continue;
        if (Math.abs(p.b || 0) > 1e-12) { const a = bulgeArc(p, q, p.b); segs.push(arc(a.cx, a.cy, a.r, Math.atan2(p.y - a.cy, p.x - a.cx), 4 * Math.atan(p.b))); } else segs.push(line(p.x, p.y, q.x, q.y));
      }
      closed = !!e.closed;
      break;
    }
    case 'spline': {
      if (!splineValid(e)) return null;
      const xs = e.ctrl.map((p) => p.x), ys = e.ctrl.map((p) => p.y), size = Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys), EPS);
      segs = sampled(splinePoints({ ...e }, { tol: size * 2e-5 }));
      break;
    }
    case 'ellipse': segs = sampled(ellipsePoints(e, 1440)); break;
    default: return null;
  }
  segs = segs.filter((s) => s.len > EPS);
  if (!segs.length) return null;
  if (!closed) { const a = pointOn(segs[0], 0), b = pointOn(segs.at(-1), 1); closed = Math.hypot(a.x - b.x, a.y - b.y) <= 1e-7 * Math.max(1, total(segs)); }
  return { segs, closed, kind: e.type };
}
const total = (segs) => segs.reduce((a, s) => a + s.len, 0);

/** The point at share f (0–1) of a piece, and the direction of travel there. */
function pointOn(s, f) {
  if (s.k === 'L') return { x: s.x1 + (s.x2 - s.x1) * f, y: s.y1 + (s.y2 - s.y1) * f, ang: Math.atan2(s.y2 - s.y1, s.x2 - s.x1) };
  const a = s.a0 + s.sweep * f;
  return { x: s.cx + s.r * Math.cos(a), y: s.cy + s.r * Math.sin(a), ang: a + Math.sign(s.sweep) * Math.PI / 2 };
}

function reverseSegs(segs) {
  return segs.slice().reverse().map((s) => (s.k === 'L' ? { ...s, x1: s.x2, y1: s.y2, x2: s.x1, y2: s.y1 } : { ...s, a0: s.a0 + s.sweep, sweep: -s.sweep }));
}

/** Points along a path, for its area and its topmost point. */
function trace(segs) {
  const out = [];
  segs.forEach((s, i) => { const n = s.k === 'L' ? 2 : Math.max(4, Math.ceil(Math.abs(s.sweep) / TAU * 360)); for (let k = 0; k < n; k++) out.push({ ...pointOn(s, k / n), i, f: k / n }); });
  return out;
}
function signedArea(segs) {
  const p = trace(segs);
  let a = 0;
  for (let i = 0; i < p.length; i++) { const q = p[(i + 1) % p.length]; a += (p[i].x - p[0].x) * (q.y - p[0].y) - (q.x - p[0].x) * (p[i].y - p[0].y); }
  return a / 2;
}

/** The nearest place on the path to q → { i, f }. */
function nearest(segs, q) {
  let best = null;
  segs.forEach((s, i) => {
    let f;
    if (s.k === 'L') f = ((q.x - s.x1) * (s.x2 - s.x1) + (q.y - s.y1) * (s.y2 - s.y1)) / (s.len * s.len);
    else { let d = (Math.atan2(q.y - s.cy, q.x - s.cx) - s.a0) * Math.sign(s.sweep); d = (d % TAU + TAU) % TAU; const sw = Math.abs(s.sweep); f = d <= sw ? d / sw : (d - sw < TAU - d ? 1 : 0); }
    f = Math.max(0, Math.min(1, f));
    const p = pointOn(s, f), dd = Math.hypot(p.x - q.x, p.y - q.y);
    if (!best || dd < best.d) best = { i, f, d: dd };
  });
  return best;
}

/** The topmost place of a closed path; on a flat top, the middle of its longest flat piece. */
function topOf(segs) {
  const pts = trace(segs), maxY = Math.max(...pts.map((p) => p.y)), tol = 1e-9 * Math.max(1, total(segs));
  let flat = null;
  segs.forEach((s, i) => { if (s.k === 'L' && Math.abs(s.y1 - maxY) <= tol && Math.abs(s.y2 - maxY) <= tol && (!flat || s.len > flat.len)) flat = { i, f: 0.5, len: s.len }; });
  if (flat) return flat;
  let best = pts[0];
  for (const p of pts) if (p.y > best.y) best = p;
  // sharpen it between the neighbouring samples
  const s = segs[best.i];
  if (s.k === 'A') { const d = (((Math.PI / 2 - s.a0) * Math.sign(s.sweep)) % TAU + TAU) % TAU; if (d <= Math.abs(s.sweep) && s.cy + s.r >= best.y - tol) return { i: best.i, f: d / Math.abs(s.sweep) }; }
  return { i: best.i, f: best.f };
}

/**
 * The pieces with `run`, the length of the letters' middle line beside each (mid: signed distance from the curve, + = to the left of
 * travel). An arc's is exact. A sampled curve's comes from the offset points of its vertices, and its direction turns evenly.
 */
function measure(segs, mid, closed) {
  const out = segs.map((s) => ({ ...s }));
  const norm = (d) => Math.atan2(Math.sin(d), Math.cos(d));
  out.forEach((s, i) => {
    if (s.k === 'A') { const k = (s.r - mid * Math.sign(s.sweep)) / s.r; s.k_ = k; s.run = s.len * Math.max(k, 0); return; }
    if (!s.smooth) { s.k_ = 1; s.run = s.len; return; }
    const ang = Math.atan2(s.y2 - s.y1, s.x2 - s.x1);
    const joint = (other) => { if (!other?.smooth) return ang; const b = Math.atan2(other.y2 - other.y1, other.x2 - other.x1), d = norm(b - ang); return Math.abs(d) < 0.5 ? ang + d / 2 : ang; };   // a real corner stays a corner
    const prev = i > 0 ? out[i - 1] : closed ? segs[segs.length - 1] : null, next = i + 1 < segs.length ? segs[i + 1] : closed ? segs[0] : null;
    s.t0 = joint(prev); s.t1 = joint(next);
    const k = 1 - mid * norm(s.t1 - s.t0) / s.len;
    s.k_ = k; s.run = s.len * Math.max(k, 0);
  });
  return out;
}

/** Where `u` (along the middle line) is: the point of the curve, the direction there, and whether a letter has room. */
function at(segs, u) {
  let rest = u, i = 0;
  while (i < segs.length - 1 && (rest > segs[i].run || segs[i].run <= 0)) { rest -= segs[i].run; i++; }
  const s = segs[i], f = s.run > 0 ? Math.max(0, Math.min(1, rest / s.run)) : 0, p = pointOn(s, f);
  if (s.smooth) p.ang = s.t0 + Math.atan2(Math.sin(s.t1 - s.t0), Math.cos(s.t1 - s.t0)) * f;
  return { ...p, tight: s.k_ < SQUEEZE };
}
const runBefore = (segs, w) => segs.slice(0, w.i).reduce((a, s) => a + s.run, 0) + segs[w.i].run * w.f;

export function layoutText(path, chars, widths, o) {
  const n = chars.length;
  if (!path || !n || !(o.h > 0)) return { error: 'empty' };
  const side = o.side === 'below' ? 'below' : 'above', gap = Number(o.offset) || 0;
  const base = side === 'above' ? gap : -(gap + o.h);   // the baseline, + = to the left of travel (up for the letters)
  let segs = path.segs;
  // Which way the text runs: open curves left to right (a vertical one upward), closed ones clockwise, so it reads from outside.
  let reversed = false;
  if (path.closed) reversed = signedArea(segs) > 0;
  else { const a = pointOn(segs[0], 0), b = pointOn(segs.at(-1), 1), tol = 1e-9 * Math.max(1, total(segs)); reversed = b.x < a.x - tol || (Math.abs(b.x - a.x) <= tol && b.y < a.y); }
  if (o.keep) reversed = false;
  if (o.flip) reversed = !reversed;
  if (reversed) segs = reverseSegs(segs);
  segs = measure(segs, base + o.h / 2, path.closed);
  const have = segs.reduce((a, s) => a + s.run, 0);
  if (!(have > EPS)) return { error: 'tight' };
  const sum = widths.reduce((a, w) => a + w, 0), just = o.just || 'center';
  let gapC = Number(o.spacing) || 0;
  if (just === 'fit') gapC = path.closed ? (have - sum) / n : n > 1 ? (have - sum) / (n - 1) : 0;
  const need = sum + gapC * (n - 1);
  if (just === 'fit' ? sum > have * (1 + 1e-9) : need > have * (1 + 1e-9)) return { error: 'long', need: just === 'fit' ? sum : need, have };
  let u;
  const s0 = o.start && Number.isFinite(o.start.frac) ? o.start.frac * have : o.start && Number.isFinite(o.start.dist) ? o.start.dist : null;
  if (s0 !== null) {
    u = just === 'right' ? s0 - need : just === 'center' ? s0 - need / 2 : s0;
    if (!path.closed && (u < -1e-9 * have || u + need > have * (1 + 1e-9))) return { error: 'long', need, have: Math.max(0, have - Math.max(u, 0)) };
  } else if (path.closed) {
    const a = runBefore(segs, o.at ? nearest(segs, o.at) : topOf(segs));
    u = just === 'right' ? a - need : just === 'center' ? a - need / 2 : a;
  } else u = just === 'right' ? have - need : just === 'center' || (just === 'fit' && n === 1) ? (have - need) / 2 : 0;
  const glyphs = [];
  for (let i = 0; i < n; i++) {
    let c = u + widths[i] / 2;
    if (path.closed) c = ((c % have) + have) % have;
    u += widths[i] + gapC;
    if (!chars[i].trim()) continue;
    const p = at(segs, c);
    if (p.tight) return { error: 'tight' };
    const rot = ((p.ang % TAU) + TAU) % TAU;
    glyphs.push({ ch: chars[i], x: p.x - Math.sin(p.ang) * base, y: p.y + Math.cos(p.ang) * base, rot: rot > TAU - 1e-12 ? 0 : rot });
  }
  return glyphs.length ? { glyphs, reversed, overlap: gapC < -0.25 * (sum / n) } : { error: 'empty' };
}

/**
 * The TEXT objects of a text along a curve, as the TEXTPATH command makes them (one per letter, centered on its own point, turned to the curve).
 * `proto` = the text's own properties (type 'text', h, wf, style, font …); `base` = the properties every object gets (layer, color …).
 */
export function textPathEntities(path, chars, widths, proto, o, base = {}) {
  const r = layoutText(path, chars, widths, o);
  if (r.error) return r;
  return { ...r, entities: r.glyphs.map((g) => ({ ...base, ...proto, x: g.x, y: g.y, rot: g.rot, s: g.ch, ha: 'center', va: 'baseline' })) };
}

/** Right-to-left and Arabic-script letters join and reorder; one object per letter would break them. */
export const needsShaping = (s) => /[֐-ࣿיִ-﷿ﹰ-﻿]/.test(String(s));

export function splitText(s) {
  const plain = String(s).replace(/%%([dpc%uok])/gi, (m, c) => ({ d: '°', p: '±', c: 'Ø', '%': '%' }[c.toLowerCase()] ?? ''));
  if (typeof Intl !== 'undefined' && Intl.Segmenter) return Array.from(new Intl.Segmenter(undefined, { granularity: 'grapheme' }).segment(plain), (g) => g.segment);
  return Array.from(plain);
}
