/* SPDX-License-Identifier: Apache-2.0 */
/* i18n-ignore-file — character tables; no words a person reads. */
/**
 * textrecover-refs.js — the reference letters TXTRECOVER compares with (textrecover.js), all made on this computer: from the
 * outlines of a TrueType font CadCraft bundles, from the strokes of an SHX font you loaded, and from letters you taught.
 * No DOM; the caller hands in the fonts.
 */
import { makeRef } from './textrecover.js';
import { glyphOutline } from './dwf.js';
import { charGlyph } from './shx.js';

export const CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789.,:;-_\'"()[]/\\+=<>#&%!?*°Ø±@$ÀÁÂÄÇÈÉÊËÍÎÏÑÓÔÖÚÛÜàáâäçèéêëíîïñóôöúûü';
export const MAX_SHX = 4;   // loaded fonts looked at

/** One TrueType contour [[x, y, onCurve]] → closed path [[x, y]], curves in chords. */
function contourPath(contour, k) {
  const n = contour.length;
  if (n < 2) return [];
  const pts = contour.map(([x, y, on]) => ({ x: x * k, y: y * k, on }));
  const mid = (a, b) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, on: 1 });
  let start = pts.findIndex((q) => q.on);
  const seq = [];
  if (start < 0) { seq.push(mid(pts[0], pts[1])); start = 1; }
  for (let i = 0; i < n; i++) seq.push(pts[(start + i) % n]);
  const out = [[seq[0].x, seq[0].y]];
  let cur = seq[0];
  for (let i = 1; i <= seq.length; i++) {
    const q = seq[i % seq.length];
    if (q.on) { if (seq[i - 1].on) { out.push([q.x, q.y]); cur = q; } continue; }
    const next = seq[(i + 1) % seq.length], e = next.on ? next : mid(q, next);
    for (let s = 1; s <= 8; s++) { const t = s / 8, u = 1 - t; out.push([u * u * cur.x + 2 * u * t * q.x + t * t * e.x, u * u * cur.y + 2 * u * t * q.y + t * t * e.y]); }
    cur = e;
    if (next.on) i++;
  }
  return out;
}

/** The outline letters of a TrueType font (readTtf), in cap-height units (the height of its H). */
export function fontRefs(font, chars = CHARS) {
  const hg = glyphOutline(font, font.glyph(72));
  const cap = Math.max(...hg.flatMap((c) => c.map((p) => p[1])));
  if (!(cap > 0)) return [];
  const k = 1 / cap, out = [];
  for (const ch of chars) {
    const g = font.glyph(ch.codePointAt(0));
    if (!g) continue;
    const r = makeRef(ch, glyphOutline(font, g).map((c) => contourPath(c, k)), { src: 'font', adv: font.advance(g) * k, rank: 2 });
    if (r) out.push(r);
  }
  return out;
}

/** The single-line letters of an SHX font (shx.js): its capitals are 1 high. */
export function shxRefs(font, chars = CHARS) {
  const out = [];
  for (const ch of chars) {
    const c = charGlyph(font, ch);
    if (!c || c.missing) continue;
    const paths = c.g.strokes.map((s) => { const p = []; for (let i = 0; i + 1 < s.length; i += 2) p.push([s[i] * c.k, s[i + 1] * c.k]); return p; });
    const r = makeRef(ch, paths, { src: 'shx', adv: c.g.endX * c.k, rank: 1 });
    if (r) out.push(r);
  }
  return out;
}

/**
 * A letter taught from the drawing: its paths (drawing units, its baseline along x) sized and seated like `std`, the same
 * character in the standard font (a capital's height and baseline when there is none). → { ch, paths, adv } to keep.
 */
export function teachLetter(ch, paths, std = null) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const p of paths) for (const [x, y] of p) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  const size = Math.max(x1 - x0, y1 - y0);
  if (!(size > 0)) return null;
  const tall = std ? std.h >= std.w : y1 - y0 >= x1 - x0;
  const k = (std ? (tall ? std.h : std.w) : 1) / ((tall ? y1 - y0 : x1 - x0) || size);
  const bx = std ? std.x0 : 0, by = std ? std.y0 : 0;
  const out = paths.map((p) => p.map(([x, y]) => [+(bx + (x - x0) * k).toFixed(6), +(by + (y - y0) * k).toFixed(6)]));
  const w = (x1 - x0) * k;
  return { ch, paths: out, adv: std ? std.adv : w + 0.2 };
}

export const taughtRefs = (list) => list.map((t) => makeRef(t.ch, t.paths, { src: 'taught', adv: t.adv, rank: 0 })).filter(Boolean);
