/* SPDX-License-Identifier: Apache-2.0 */
/**
 * dim-rebuild.js — find the dimensions that lie in a drawing as loose pieces (MW.155): lines, arrow heads and numbers, as a
 * PDF import or EXPLODE leaves them. DOM-free; tools/cadcraft-test/dim-rebuild.mjs runs it in Node. It only reads: the
 * command (dim-rebuild-cmd.js) is what changes a drawing, after the person has checked the list.
 *
 *   findDimensions(entities, opts) → { finds, scale, stats }
 *     find = { kind: 'linear' | 'aligned' | 'radius' | 'diameter' | 'angular' | 'ordinate', p1, p2?, c?, loc, rot?, axis? (ordinate), value, measured, ratio, text,
 *              pieces: [ids], doubt: null | 'units' | 'value' | 'shared' | 'no-ext' | 'far-text', textId, textHeight, comma, feet, prefix }
 *   opts: { exoPerExe } the dimension style's offset ÷ extension (used when no object point shows where a line started)
 *
 * How it reads: a number is a text that is one number. An end mark is a narrow filled triangle, a short stroke across a line
 * end, or a small filled dot. Marks on one straight carrier are paired with their neighbours; a number beside the middle of a
 * pair makes it a dimension. A number with R or a diameter sign and one mark whose tip is on a circle makes a radius or
 * diameter. Angular dimensions (an arc with a head at
 * each end along it and a number with a degree sign by its middle; degrees only, no minutes and seconds, a degree sign drawn as
 * a circle is not read) and ordinate dimensions (three or more numbers at the ends of leaders that fit one origin on one axis)
 * are read after the others and never take their pieces. Tolerances and numbers drawn as outlines are not read.
 */
import { textCorners, prims } from './geom.js';

export const MAX_OBJECTS = 200000;
export const SCALE_BAND = 0.005;
export const DOUBTS = ['units', 'value', 'shared', 'no-ext', 'far-text'];

const PI = Math.PI;
const D2R = PI / 180;
const hypot = Math.hypot;
const sub = (a, b) => ({ x: a.x - b.x, y: a.y - b.y });
const dot = (a, b) => a.x * b.x + a.y * b.y;
const along = (p, u, d) => ({ x: p.x + u.x * d, y: p.y + u.y * d });
const unit = (v) => { const l = hypot(v.x, v.y) || 1; return { x: v.x / l, y: v.y / l }; };
/** A line direction in [0, π). */
const axisOf = (v) => { let a = Math.atan2(v.y, v.x); if (a < 0) a += PI; if (a >= PI - 1e-7) a -= PI; return a; };
/** The angle between two line directions, 0 … π/2. */
const between = (a, b) => { let d = Math.abs(a - b) % PI; return d > PI / 2 ? PI - d : d; };

// ------------------------------------------------------------------------------------------------------ numbers

/**
 * The number a text says, or null when it is not one number. → { value, prefix: '' | 'R' | 'D', unit, comma, decimals, feet }
 * `value` null = a size in feet and inches this cannot read for certain.
 */
export function parseNumber(raw) {
  let s = String(raw ?? '').replace(/%%[cC]/g, '⌀').replace(/[   ]/g, ' ').replace(/[’′]/g, "'").replace(/[”″]/g, '"').trim();
  if (!s || s.length > 32 || s.includes('\n')) return null;
  let prefix = '';
  const pm = /^(R|r|⌀|Ø|ø|∅)\s*/.exec(s);
  if (pm) { prefix = pm[1] === 'R' || pm[1] === 'r' ? 'R' : 'D'; s = s.slice(pm[0].length); }
  const out = (value, extra = {}) => ({ value, prefix, unit: '', comma: false, decimals: 0, feet: false, ...extra });
  // feet and inches: 5'  5'-6"  5' 6 1/2"  6 1/2"
  const fi = /^(?:(\d+)'\s*-?\s*)?(?:(\d+)(?:[ -]+(\d+)\/(\d+))?|(\d+)\/(\d+))?\s*(")?$/.exec(s);
  if (fi && (fi[1] !== undefined || (fi[7] && (fi[2] !== undefined || fi[5] !== undefined)))) {
    const ft = Number(fi[1] || 0), whole = Number(fi[2] || 0), num = Number(fi[3] ?? fi[5] ?? 0), den = Number(fi[4] ?? fi[6] ?? 1);
    const value = den ? ft * 12 + whole + num / den : NaN;
    return value > 0 ? out(value, { feet: true, unit: 'in', decimals: 6 }) : null;
  }
  const m = /^(\d{1,3}(?: \d{3})+|\d+)?(?:([.,])(\d+))?\s*(mm|cm|m|in|ft|'|")?$/.exec(s);
  if (!m || (m[1] === undefined && m[3] === undefined)) return /\d\s*'.*\d/.test(s) && /^[\d\s'"/.,-]+$/.test(s) ? out(null, { feet: true, unit: 'in' }) : null;
  const value = Number((m[1] || '0').replace(/ /g, '') + (m[3] ? '.' + m[3] : ''));
  if (!(value > 0) || !Number.isFinite(value)) return null;
  return out(value, { unit: m[4] || '', comma: m[2] === ',', decimals: m[3] ? m[3].length : 0 });
}

function textInfo(e) {
  const k = textCorners(e);
  const x = (k[0].x + k[1].x + k[2].x + k[3].x) / 4, y = (k[0].y + k[1].y + k[2].y + k[3].y) / 4;
  return { c: { x, y }, w: hypot(k[1].x - k[0].x, k[1].y - k[0].y), h: e.h, rot: e.rot || 0, corners: k };
}

/** The texts that are numbers. A lone R or diameter sign right before a number (two runs on a PDF page) is joined to it. */
function numbersOf(ents) {
  const texts = ents.filter((e) => (e.type === 'text' || e.type === 'mtext') && e.h > 0 && typeof e.s === 'string' && !e.attdef);
  const signs = texts.filter((e) => /^(R|⌀|Ø|ø|∅)$/.test(e.s.trim()));
  const out = [];
  for (const e of texts) {
    let p = parseNumber(e.s);
    if (!p) continue;
    const info = textInfo(e), ids = [e.id];
    let raw = e.s.trim();
    if (!p.prefix && signs.length) {
      const u = { x: Math.cos(info.rot), y: Math.sin(info.rot) };
      for (const s of signs) {
        if (between(s.rot || 0, info.rot) > 2 * D2R) continue;
        const si = textInfo(s), d = sub(info.c, si.c);
        const gap = dot(d, u) - (info.w + si.w) / 2;
        if (gap > -0.4 * e.h && gap < 0.8 * e.h && Math.abs(d.y * u.x - d.x * u.y) < 0.4 * e.h) {
          raw = s.s.trim() + raw; p = parseNumber(raw) || p; ids.push(s.id);
          info.c = along(info.c, u, -(si.w + Math.max(0, gap)) / 2); info.w += si.w + Math.max(0, gap);
          break;
        }
      }
    }
    out.push({ ...p, ...info, raw, id: e.id, ids });
  }
  return out;
}

// ------------------------------------------------------------------------------------------------------ the grid

/** A uniform grid over segments (or points): put along the segment, read around a box. Very long ones sit in one side list. */
class Grid {
  constructor(cell) { this.cell = cell; this.map = new Map(); this.long = []; }
  key(i, j) { return i + ':' + j; }
  put(i, j, item) { const k = this.key(i, j); const a = this.map.get(k); if (!a) this.map.set(k, [item]); else if (a[a.length - 1] !== item) a.push(item); }
  addPoint(p, item) { this.put(Math.floor(p.x / this.cell), Math.floor(p.y / this.cell), item); }
  addSegment(a, b, item) {
    const len = hypot(b.x - a.x, b.y - a.y), n = Math.ceil(len / (this.cell / 2)) || 1;
    if (n > 2000) { this.long.push(item); return; }
    for (let s = 0; s <= n; s++) this.addPoint({ x: a.x + (b.x - a.x) * s / n, y: a.y + (b.y - a.y) * s / n }, item);
  }
  /** Everything put within r of p (a superset: the caller measures). */
  near(p, r) {
    const out = new Set(this.long);
    const c = this.cell, i0 = Math.floor((p.x - r) / c) - 1, i1 = Math.floor((p.x + r) / c) + 1, j0 = Math.floor((p.y - r) / c) - 1, j1 = Math.floor((p.y + r) / c) + 1;
    if ((i1 - i0) * (j1 - j0) > this.map.size * 2) { for (const a of this.map.values()) for (const v of a) out.add(v); return out; }
    for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) { const a = this.map.get(this.key(i, j)); if (a) for (const v of a) out.add(v); }
    return out;
  }
}

/** Distance from p to a segment, and the parameters along and across it. */
function onSeg(s, p) {
  const t = (p.x - s.a.x) * s.u.x + (p.y - s.a.y) * s.u.y, d = (p.y - s.a.y) * s.u.x - (p.x - s.a.x) * s.u.y;
  const over = t < 0 ? -t : t > s.len ? t - s.len : 0;
  return { t, d: Math.abs(d), dist: hypot(d, over) };
}

// ------------------------------------------------------------------------------------------------------ pieces and marks

function segmentsOf(ents) {
  const segs = [], curves = [], points = [];
  const addSeg = (a, b, e, single) => {
    const len = hypot(b.x - a.x, b.y - a.y);
    if (!(len > 1e-9)) return;
    segs.push({ a, b, len, u: { x: (b.x - a.x) / len, y: (b.y - a.y) / len }, ang: axisOf(sub(b, a)), id: e.id, single, layer: e.layer });
  };
  for (const e of ents) {
    if (e.type === 'line') { const a = { x: e.x1, y: e.y1 }, b = { x: e.x2, y: e.y2 }; addSeg(a, b, e, true); const ang = axisOf(sub(b, a)); points.push({ ...a, id: e.id, ang }, { ...b, id: e.id, ang }); }
    else if (e.type === 'circle') { curves.push({ cx: e.cx, cy: e.cy, r: e.r, a0: 0, a1: 2 * PI, id: e.id }); for (const [x, y] of [[1, 0], [0, 1], [-1, 0], [0, -1], [0, 0]]) points.push({ x: e.cx + x * e.r, y: e.cy + y * e.r, id: e.id }); }
    else if (e.type === 'arc') { curves.push({ cx: e.cx, cy: e.cy, r: e.r, a0: e.a0, a1: e.a1, id: e.id }); for (const a of [e.a0, e.a1]) points.push({ x: e.cx + e.r * Math.cos(a), y: e.cy + e.r * Math.sin(a), id: e.id }); }
    else if (e.type === 'poly' && Array.isArray(e.pts)) {
      const single = e.pts.length === 2 && !e.closed && !e.pts[0].b;
      for (const q of e.pts) points.push({ x: q.x, y: q.y, id: e.id });
      let list;
      try { list = prims(e); } catch { continue; }
      for (const p of list) {
        if (p.k === 'L') addSeg({ x: p.x1, y: p.y1 }, { x: p.x2, y: p.y2 }, e, single);
        else if (p.k === 'A') curves.push({ cx: p.cx, cy: p.cy, r: p.r, a0: p.a0, a1: p.a1, id: e.id });
      }
    }
  }
  return { segs, curves, points };
}

/** The distinct corners of a loop (flat x,y list or points), straight-through points dropped. */
function corners(pts, tol) {
  const q = [];
  for (const p of pts) if (!q.length || hypot(p.x - q[q.length - 1].x, p.y - q[q.length - 1].y) > tol) q.push(p);
  while (q.length > 1 && hypot(q[0].x - q[q.length - 1].x, q[0].y - q[q.length - 1].y) <= tol) q.pop();
  for (let i = q.length - 1; i >= 0 && q.length > 3; i--) {
    const a = q[(i + q.length - 1) % q.length], b = q[i], c = q[(i + 1) % q.length];
    const ac = sub(c, a), l = hypot(ac.x, ac.y) || 1;
    if (Math.abs((b.y - a.y) * ac.x - (b.x - a.x) * ac.y) / l <= tol) q.splice(i, 1);
  }
  return q;
}

/** A narrow triangle (or dart) read as an arrow head: { tip, dir (towards the tip), size } or null. */
function arrowOf(q) {
  if (q.length !== 3 && q.length !== 4) return null;
  let best = null;
  for (let i = 0; i < q.length; i++) {
    const a = unit(sub(q[(i + q.length - 1) % q.length], q[i])), b = unit(sub(q[(i + 1) % q.length], q[i]));
    const ang = Math.acos(Math.max(-1, Math.min(1, dot(a, b))));
    if (!best || ang < best.ang) best = { i, ang };
  }
  if (best.ang > 50 * D2R || best.ang < 3 * D2R) return null;
  const tip = q[best.i], n = q.length;
  const w1 = q[(best.i + 1) % n], w2 = q[(best.i + n - 1) % n];
  const l1 = hypot(w1.x - tip.x, w1.y - tip.y), l2 = hypot(w2.x - tip.x, w2.y - tip.y);
  if (Math.abs(l1 - l2) > 0.15 * Math.max(l1, l2)) return null;   // the two sides of a head are the same length
  const base = { x: (w1.x + w2.x) / 2, y: (w1.y + w2.y) / 2 };
  const size = hypot(tip.x - base.x, tip.y - base.y);
  return size > 0 ? { tip, dir: unit(sub(tip, base)), size } : null;
}

/** A small filled circle: { c, size (diameter) } or null. */
function dotOf(q) {
  if (q.length < 8) return null;
  let x = 0, y = 0;
  for (const p of q) { x += p.x; y += p.y; }
  const c = { x: x / q.length, y: y / q.length };
  let lo = Infinity, hi = 0;
  for (const p of q) { const r = hypot(p.x - c.x, p.y - c.y); lo = Math.min(lo, r); hi = Math.max(hi, r); }
  return hi > 0 && lo > 0.9 * hi ? { c, size: 2 * hi } : null;
}

function findMarks(ents, segs, segGrid, maxH) {
  const marks = [];
  const small = 3.2 * maxH;
  const arrowAt = new Map();   // heads drawn twice (a fill and its outline) are one mark
  const key = (p, size) => Math.round(p.x / (size * 0.2)) + ':' + Math.round(p.y / (size * 0.2));
  for (const e of ents) {
    let pts = null, filled = false;
    if (e.type === 'hatch' && e.solid && Array.isArray(e.loops) && e.loops.length === 1) { const l = e.loops[0]; pts = []; for (let i = 0; i + 1 < l.length; i += 2) pts.push({ x: l[i], y: l[i + 1] }); filled = true; }
    else if (e.type === 'poly' && e.closed && e.pts?.length >= 3 && e.pts.length <= 5 && e.pts.every((p) => !p.b)) pts = e.pts;
    if (!pts || pts.length > 400) continue;
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const p of pts) { x0 = Math.min(x0, p.x); y0 = Math.min(y0, p.y); x1 = Math.max(x1, p.x); y1 = Math.max(y1, p.y); }
    const span = Math.max(x1 - x0, y1 - y0);
    if (!(span > 0) || span > small * 1.5) continue;
    const q = corners(pts, span * 0.02);
    const a = arrowOf(q);
    if (a) {
      const k = key(a.tip, a.size) + ':' + Math.round(Math.atan2(a.dir.y, a.dir.x) / 0.2);
      const had = arrowAt.get(k);
      if (had) had.ids.push(e.id);
      else { const m = { type: 'arrow', pos: a.tip, dir: a.dir, size: a.size, ids: [e.id] }; arrowAt.set(k, m); marks.push(m); }
      continue;
    }
    const d = filled && dotOf(q);
    if (d) marks.push({ type: 'dot', pos: d.c, size: d.size, ids: [e.id] });
  }

  // each mark → one entry per straight line it sits on, with that line's direction
  const out = [];
  for (const m of marks) {
    const r = m.size * 1.2, tol = m.size * 0.12;
    const hosts = [];
    for (const s of segGrid.near(m.pos, r)) {
      if (m.type === 'arrow') {
        if (between(s.ang, axisOf(m.dir)) > 3 * D2R) continue;
        const h = onSeg(s, m.pos);
        if (h.d > tol) continue;
        // the line reaches the head: it touches the stretch from the tip to the back of the head
        const back = (m.pos.x - m.dir.x * m.size - s.a.x) * s.u.x + (m.pos.y - m.dir.y * m.size - s.a.y) * s.u.y;
        if (Math.max(h.t, back) < -tol || Math.min(h.t, back) > s.len + tol) continue;
        hosts.push(s);
      } else if (s.len > 1.5 * m.size) {
        const h = onSeg(s, m.pos);
        if (h.dist <= tol) hosts.push(s);
      }
    }
    const done = [];
    for (const s of hosts.sort((a, b) => b.len - a.len)) {
      if (done.some((a) => between(a, s.ang) < 3 * D2R)) continue;
      done.push(s.ang);
      out.push({ ...m, ang: s.ang, host: s, mark: m });
    }
  }

  // ticks: a short stroke whose middle lies on a longer line, 30 to 60 degrees across it
  for (const k of segs) {
    if (!k.single || k.len > small) continue;
    const mid = along(k.a, k.u, k.len / 2), tol = k.len * 0.08;
    const mark = { type: 'tick', pos: mid, size: k.len, ids: [k.id] };
    const done = [];
    for (const s of segGrid.near(mid, tol)) {
      if (s === k || s.len < 1.5 * k.len) continue;
      const d = between(s.ang, k.ang);
      if (d < 29 * D2R || d > 61 * D2R || done.some((a) => between(a, s.ang) < 3 * D2R)) continue;
      if (onSeg(s, mid).dist > tol) continue;
      done.push(s.ang);
      out.push({ ...mark, ang: s.ang, host: s, mark });
    }
  }
  out.all = marks;   // every mark, hosted on a straight line or not (angular dimensions read the unhosted heads)
  return out;
}

// ------------------------------------------------------------------------------------------------------ straight spans

/** Marks on one straight carrier, paired with their neighbours along it. */
function spansOf(entries, segGrid) {
  const byAng = [...entries].sort((a, b) => a.ang - b.ang);
  const groups = [];
  for (const m of byAng) {
    const g = groups[groups.length - 1];
    if (g && m.ang - g.ang < 0.5 * D2R) g.list.push(m); else groups.push({ ang: m.ang, list: [m] });
  }
  const spans = [];
  for (const g of groups) {
    const u = { x: Math.cos(g.ang), y: Math.sin(g.ang) }, n = { x: -u.y, y: u.x };
    // rho: how far the carrier is from the origin, measured at the mark along its own host line (exact on long lines)
    for (const m of g.list) { m.pos = along(m.host.a, m.host.u, dot(sub(m.mark.pos, m.host.a), m.host.u)); m.rho = dot(m.pos, n); m.t = dot(m.pos, u); }
    g.list.sort((a, b) => a.rho - b.rho);
    const lines = [];
    for (const m of g.list) {
      const l = lines[lines.length - 1];
      if (l && m.rho - l[l.length - 1].rho < m.size * 0.15) l.push(m); else lines.push([m]);
    }
    for (const line of lines) {
      if (line.length < 2) continue;
      line.sort((a, b) => a.t - b.t);
      const stops = [];
      for (const m of line) {
        const s = stops[stops.length - 1];
        if (s && m.t - s.t < m.size * 0.15) s.marks.push(m); else stops.push({ t: m.t, marks: [m] });
      }
      const tMin = stops[0].t, tMax = stops[stops.length - 1].t;
      for (let i = 0; i + 1 < stops.length; i++) {
        const A = stops[i], B = stops[i + 1];
        const face = (m) => (m.type === 'arrow' ? Math.sign(dot(m.dir, u)) : 0);
        let pair = null;
        for (const [fa, fb, outside] of [[-1, 1, false], [0, 0, false], [1, -1, true]]) {
          for (const a of A.marks) {
            if (face(a) !== fa) continue;
            const b = B.marks.find((x) => face(x) === fb && (fa !== 0 || x.type === a.type) && x.size < a.size * 1.4 && x.size > a.size / 1.4);
            if (b) { pair = { a, b, outside }; break; }
          }
          if (pair) break;
        }
        if (!pair) continue;
        const { a, b, outside } = pair;
        const size = (a.size + b.size) / 2, len = b.t - a.t;
        if (!(len > size * 0.2) || (outside && len > 10 * size)) continue;
        spans.push({ a, b, outside, size, len, u, n, ang: g.ang, ta: a.t, tb: b.t, tMin, tMax, q1: a.pos, q2: b.pos });
      }
    }
  }
  // the lines lying on each span: its dimension line, whole or in two pieces, and the stubs of outside arrows
  for (const sp of spans) {
    const mid = along(sp.q1, sp.u, sp.len / 2), tol = sp.size * 0.15, reach = 4.5 * sp.size;
    const lineT0 = dot(sp.q1, sp.u);
    sp.segs = [];
    for (const s of segGrid.near(mid, sp.len / 2 + reach)) {
      if (between(s.ang, sp.ang) > 1.5 * D2R) continue;
      if (Math.abs(dot(sub(s.a, sp.q1), sp.n)) > tol || Math.abs(dot(sub(s.b, sp.q1), sp.n)) > tol) continue;
      let t0 = dot(s.a, sp.u), t1 = dot(s.b, sp.u);
      if (t0 > t1) [t0, t1] = [t1, t0];
      if (t0 < sp.tMin - reach || t1 > sp.tMax + reach) continue;   // a longer line that only happens to run here
      const overlap = Math.min(t1, sp.tb) - Math.max(t0, sp.ta);
      const stub = (Math.abs(t1 - sp.ta) < reach && t1 >= sp.ta - 2.5 * sp.size) || (Math.abs(t0 - sp.tb) < reach && t0 <= sp.tb + 2.5 * sp.size);
      const outerStub = stub && (t1 <= sp.ta + tol ? sp.ta - lineT0 <= sp.tMin - lineT0 + tol : sp.tb >= sp.tMax - tol);
      if (overlap > tol || (stub && (sp.outside || outerStub))) sp.segs.push({ s, t0, t1 });
    }
    sp.segs.sort((x, y) => x.t0 - y.t0);
    // gaps inside the span (the arrow heads themselves may stand clear of the line)
    sp.gaps = [];
    let at = sp.ta + sp.size * 1.05;
    for (const { t0, t1 } of sp.segs) {
      if (t1 <= at) continue;
      if (t0 > at + tol && at < sp.tb - sp.size * 1.05) sp.gaps.push([at, Math.min(t0, sp.tb)]);
      at = Math.max(at, t1);
    }
    if (at < sp.tb - sp.size * 1.05 - tol) sp.gaps.push([at, sp.tb]);
  }
  return spans;
}

/** How well a number belongs to a span: lower is better, null = not at all. */
function fitSpan(sp, num) {
  if (sp.size < 0.3 * num.h || sp.size > 3 * num.h) return null;
  const rel = sub(num.c, sp.q1);
  const perp = Math.abs(dot(rel, sp.n)), t = dot(rel, sp.u);
  const aligned = between(num.rot, sp.ang) <= 5 * D2R;
  if (!aligned && between(num.rot, 0) > 2 * D2R) return null;   // along the line, or level (the horizontal text style)
  const reach = aligned ? 1.8 * num.h : Math.max(num.w / 2, num.h / 2) + 1.2 * num.h;
  if (perp > reach) return null;
  const off = Math.abs(t - sp.len / 2);
  const beyond = Math.max(0, -t, t - sp.len);
  if (beyond > num.w / 2 + 2.5 * sp.size) return null;
  if (!sp.segs.length) return null;
  if (sp.gaps.length) {
    // the broken form: one gap, and the number is in it
    const nothing = sp.segs.every((x) => Math.min(x.t1, sp.tb) - Math.max(x.t0, sp.ta) <= sp.size * 0.15);
    if (!(sp.outside && nothing)) {
      const T = dot(num.c, sp.u);
      if (sp.gaps.length > 1 || T < sp.gaps[0][0] - 0.5 * num.h || T > sp.gaps[0][1] + 0.5 * num.h || sp.gaps[0][1] - sp.gaps[0][0] > num.w + 4 * num.h) return null;
    }
  }
  const far = off > Math.max(1.5 * num.h, sp.len * 0.04);
  return { score: perp / num.h + off / Math.max(sp.len, 4 * num.h) * 2 + (aligned ? 0 : 0.5) + (sp.outside ? 0.2 : 0), far };
}

// ------------------------------------------------------------------------------------------------------ radius and diameter

function curveGrid(curves, cell) {
  const g = new Grid(cell);
  for (const k of curves) {
    const n = Math.ceil(2 * PI * k.r / (cell / 2));
    if (!(n <= 2000)) { g.long.push(k); continue; }
    for (let i = 0; i <= Math.max(8, n); i++) { const a = i * 2 * PI / Math.max(8, n); g.addPoint({ x: k.cx + k.r * Math.cos(a), y: k.cy + k.r * Math.sin(a) }, k); }
  }
  return g;
}

/** The curve an arrow head points at along its radius, or null. */
function curveAt(m, cg) {
  let best = null;
  for (const k of cg.near(m.pos, m.size)) {
    const d = Math.abs(hypot(m.pos.x - k.cx, m.pos.y - k.cy) - k.r);
    if (d > Math.max(0.1 * m.size, 0.001 * k.r)) continue;
    const off = Math.abs((k.cy - m.pos.y) * m.dir.x - (k.cx - m.pos.x) * m.dir.y);
    if (off > Math.max(0.15 * m.size, 0.01 * k.r)) continue;
    let a = Math.atan2(m.pos.y - k.cy, m.pos.x - k.cx) - k.a0;
    a = ((a % (2 * PI)) + 2 * PI) % (2 * PI);
    const span = ((k.a1 - k.a0) % (2 * PI) + 2 * PI) % (2 * PI) || 2 * PI;
    const score = d / m.size + off / m.size + (a <= span + 0.02 ? 0 : 1);
    if (!best || score < best.score) best = { k, score };
  }
  return best?.k || null;
}

const boxDist = (num, p) => {
  const u = { x: Math.cos(num.rot), y: Math.sin(num.rot) }, r = sub(p, num.c);
  const x = Math.abs(dot(r, u)) - num.w / 2, y = Math.abs(r.y * u.x - r.x * u.y) - num.h / 2;
  return hypot(Math.max(0, x), Math.max(0, y));
};

/** One-headed radius / diameter leaders: for each arrow on a curve, where its line ends and how a number can sit by it. */
function radialLeaders(entries, cg, segGrid) {
  const out = [];
  const seen = new Set();
  for (const m of entries) {
    if (m.type !== 'arrow' || seen.has(m.mark)) continue;
    const k = curveAt(m.mark, cg);
    if (!k) continue;
    seen.add(m.mark);
    const tip = m.mark.pos, c = { x: k.cx, y: k.cy };
    const u = unit(sub(tip, c)), inward = dot(m.mark.dir, u) < 0;   // an arrow pointing at the centre has its line outside
    const away = { x: -m.mark.dir.x, y: -m.mark.dir.y };
    // walk the line from the tip towards the back of the head, over collinear pieces
    let far = 0;
    const segs = [];
    for (let again = true; again;) {
      again = false;
      for (const s of segGrid.near(along(tip, away, far), m.size * 1.5)) {
        if (segs.includes(s) || between(s.ang, axisOf(away)) > 1.5 * D2R) continue;
        if (Math.abs((s.a.y - tip.y) * away.x - (s.a.x - tip.x) * away.y) > m.size * 0.15) continue;
        let t0 = dot(sub(s.a, tip), away), t1 = dot(sub(s.b, tip), away);
        if (t0 > t1) [t0, t1] = [t1, t0];
        if (t0 > far + m.size * 1.2 || t1 < far - m.size * 0.15 || t0 < -m.size * 3) continue;
        segs.push(s);
        if (t1 > far) { far = t1; again = true; }
      }
    }
    if (!segs.length) continue;
    out.push({ m: m.mark, k, c, tip, u, inward, away, far, end: along(tip, away, far), segs, size: m.size });
  }
  return out;
}

/** How a number sits by a leader: { score, loc, far, extra: [segments] } or null. */
function fitLeader(L, num, segGrid) {
  if (L.size < 0.3 * num.h || L.size > 3 * num.h) return null;
  if (L.inward) {   // the line runs outside the circle: its end, then perhaps a short level landing, then the number
    let anchor = L.end, extra = [], d = boxDist(num, L.end);
    for (const s of segGrid.near(L.end, L.size * 0.15)) {
      if (L.segs.includes(s) || s.len > 4 * L.size || between(s.ang, 0) > 2 * D2R) continue;
      const other = hypot(s.a.x - L.end.x, s.a.y - L.end.y) < L.size * 0.15 ? s.b : hypot(s.b.x - L.end.x, s.b.y - L.end.y) < L.size * 0.15 ? s.a : null;
      if (!other) continue;
      const e = boxDist(num, other);
      if (e <= d + 1e-9) { anchor = other; d = e; extra = [s]; }
    }
    if (d > 1.8 * num.h || anchor === undefined) return null;
    return { score: d / num.h, loc: L.end, far: d > 1.2 * num.h, extra };
  }
  const rel = sub(num.c, L.tip);
  const perp = Math.abs(rel.y * L.away.x - rel.x * L.away.y), t = dot(rel, L.away);
  if (perp > 1.8 * num.h || t < -num.h || t > L.far + num.w / 2 + num.h) return null;
  if (between(num.rot, axisOf(L.away)) > 5 * D2R && between(num.rot, 0) > 2 * D2R) return null;
  const loc = along(L.tip, L.away, Math.max(0, Math.min(t, hypot(L.tip.x - L.c.x, L.tip.y - L.c.y))));
  return { score: perp / num.h + 0.1, loc, far: t > L.far, extra: [] };
}

// ------------------------------------------------------------------------------------------------------ extension lines

/** The extension line through q, square to the span: { s, far (its end by the object), out (unit q → far), over } or null. */
function extensionAt(sp, q, num, segGrid, ownSegs, pointGrid) {
  const tol = sp.size * 0.15;
  let best = null;
  const passed = [];
  for (const s of segGrid.near(q, tol)) {
    if (!s.single || ownSegs.has(s) || between(s.ang, sp.ang + PI / 2) > 1.5 * D2R) continue;
    const h = onSeg(s, q);
    if (h.d > tol || h.dist > Math.max(tol, 0.9 * num.h)) continue;
    const da = hypot(s.a.x - q.x, s.a.y - q.y), db = hypot(s.b.x - q.x, s.b.y - q.y);
    const far = da >= db ? s.a : s.b, near = far === s.a ? s.b : s.a;
    const inside = h.t >= -tol && h.t <= s.len + tol;
    const over = inside ? hypot(near.x - q.x, near.y - q.y) : 0;
    if (over > 3 * num.h) continue;
    // An extension line's end past the dimension line is free; an object's edge usually carries on into something. With no
    // overshoot the far end must be free too, so that the edge of an outline is never taken (and later removed) as one.
    // The same line drawn twice, as two dimensions of a chain leave it, does not count.
    const end = over > tol ? near : far;
    let touches = false;
    for (const p of pointGrid.near(end, tol * 0.2)) if (p.id !== s.id && (p.ang === undefined || between(p.ang, s.ang) > 2 * D2R) && hypot(p.x - end.x, p.y - end.y) < tol * 0.2) { touches = true; break; }
    if (touches) continue;
    const score = h.dist + Math.abs(over - 0.5 * sp.size) * 0.1;
    passed.push({ s, far });
    if (!best || score < best.score) best = { s, far, over, score, out: unit(sub(far, q)) };
  }
  // every copy of that same line goes with it
  if (best) best.copies = passed.filter((x) => hypot(x.far.x - best.far.x, x.far.y - best.far.y) < tol).map((x) => x.s);
  return best;
}

/** Where the extension line started: an object's point just beyond its far end, else the style's offset, else the end. */
function originOf(ext, num, exoPerExe, claimed, pointGrid) {
  const tol = 0.06 * num.h;
  let best = null;
  for (const p of pointGrid.near(ext.far, 1.6 * num.h)) {
    if (claimed.has(p.id)) continue;
    const r = sub(p, ext.far), t = dot(r, ext.out), d = Math.abs(r.y * ext.out.x - r.x * ext.out.y);
    if (d > tol || t < -tol || t > 1.5 * num.h) continue;
    if (!best || t < best.t) best = { t, p };
  }
  if (best) return { x: best.p.x, y: best.p.y };
  return along(ext.far, ext.out, Math.min(ext.over, 2 * num.h) * exoPerExe);
}

// ------------------------------------------------------------------------------------------------------ scale

/** The ratio the finds agree on (the fullest band of 0.5 %; a tie goes to the one nearest 1), or null. */
export function commonScale(ratios) {
  const r = ratios.filter((v) => v > 0 && Number.isFinite(v)).sort((a, b) => a - b);
  if (!r.length) return null;
  let best = null;
  for (let i = 0, j = 0; i < r.length; i++) {
    while (j < r.length && r[j] <= r[i] * (1 + SCALE_BAND)) j++;
    const n = j - i, mid = r[i + (n >> 1)];
    if (!best || n > best.n || (n === best.n && Math.abs(Math.log(mid)) < Math.abs(Math.log(best.mid)))) best = { n, mid };
  }
  const nice = Number(best.mid.toPrecision(3));
  return Math.abs(nice / best.mid - 1) < 5e-4 ? nice : Number(best.mid.toPrecision(7));
}

/** Does the number agree with the drawn size at this scale (0.5 %, or the rounding of the digits written)? */
export function agrees(find, scale) {
  if (find.kind === 'angular') return find.value > 0 && Math.abs(find.value - find.measured) <= 0.5001 * 10 ** -find.decimals + 1e-9;   // an angle has no scale
  if (!(find.value > 0 || (find.kind === 'ordinate' && find.value === 0)) || !(scale > 0)) return false;
  const want = find.measured * scale;
  return Math.abs(find.value - want) <= Math.max(SCALE_BAND * want, 0.5001 * 10 ** -find.decimals);
}

/** The doubt of a find at a scale: the first of DOUBTS that applies, or null. */
export function doubtAt(find, scale) {
  if (find.value == null) return 'units';
  if (!agrees(find, scale)) return 'value';
  return find.flags.shared ? 'shared' : find.flags.noExt ? 'no-ext' : find.flags.far ? 'far-text' : null;
}

// ------------------------------------------------------------------------------------------------------ angles (MW.1139)

const TAU = 2 * PI;
const norm = (a) => ((a % TAU) + TAU) % TAU;

/** An angle number: digits and a degree sign (° or %%d). → { value, decimals, comma } or null. Minutes and seconds are not read. */
export function parseAngle(raw) {
  const s = String(raw ?? '').replace(/[   ]/g, ' ').trim();
  const m = /^(\d{1,3})(?:([.,])(\d+))?\s*(?:°|º|%%[dD])$/.exec(s);
  if (!m) return null;
  const value = Number(m[1] + (m[3] ? '.' + m[3] : ''));
  return value > 0 && value <= 360 ? { value, decimals: m[3] ? m[3].length : 0, comma: m[2] === ',' } : null;
}

/** The texts that are angles. A degree sign drawn as its own text right after the number is joined to it. */
function anglesOf(ents) {
  const texts = ents.filter((e) => (e.type === 'text' || e.type === 'mtext') && e.h > 0 && typeof e.s === 'string' && !e.attdef);
  const signs = texts.filter((e) => /^(°|º|%%[dD])$/.test(e.s.trim()));
  const out = [];
  for (const e of texts) {
    let raw = e.s.trim(), p = parseAngle(raw);
    const info = textInfo(e), ids = [e.id];
    if (!p && signs.length && /^\d{1,3}(?:[.,]\d+)?$/.test(raw)) {
      const u = { x: Math.cos(info.rot), y: Math.sin(info.rot) };
      for (const s of signs) {
        if (between(s.rot || 0, info.rot) > 2 * D2R) continue;
        const si = textInfo(s), d = sub(si.c, info.c);
        const gap = dot(d, u) - (info.w + si.w) / 2;
        if (gap > -0.4 * e.h && gap < 0.8 * e.h && Math.abs(d.y * u.x - d.x * u.y) < 0.6 * e.h) {
          p = parseAngle(raw + '°'); raw += '°'; ids.push(s.id);
          info.c = along(info.c, u, (si.w + Math.max(0, gap)) / 2); info.w += si.w + Math.max(0, gap);
          break;
        }
      }
    }
    if (p) out.push({ ...p, ...info, raw, id: e.id, ids });
  }
  return out;
}

/** Arcs that are not one entity: a run of short straight pieces whose corners all lie on one circle (a PDF page gives them so). */
function chainCurves(segs, cell = 1) {
  const out = [];
  const tol = Math.max(1e-9, cell * 1e-4);   // pieces of one path from a PDF page meet to about this
  const key = (p) => Math.round(p.x / tol) + ':' + Math.round(p.y / tol);
  const ends = new Map();
  const list = segs;
  for (const s of list) for (const p of [s.a, s.b]) { const k = key(p); const a = ends.get(k); if (a) a.push(s); else ends.set(k, [s]); }
  const used = new Set();
  for (const s0 of list) {
    if (used.has(s0)) continue;
    // start at an end of a chain: a point where exactly one piece lies
    for (const start of [s0.a, s0.b]) {
      if (used.has(s0) || ends.get(key(start)).length !== 1) continue;
      const pts = [start], run = [s0];
      let at = start === s0.a ? s0.b : s0.a, prev = s0;
      for (;;) {
        pts.push(at);
        const next = ends.get(key(at)).filter((x) => x !== prev);
        if (ends.get(key(at)).length !== 2 || next.length !== 1 || run.includes(next[0]) || run.length > 5000) break;
        const n = next[0];
        run.push(n);
        at = key(n.a) === key(at) ? n.b : n.a; prev = n;
      }
      if (run.length < 3) continue;
      const A = pts[0], B = pts[pts.length >> 1], C = pts[pts.length - 1];
      const d = 2 * (A.x * (B.y - C.y) + B.x * (C.y - A.y) + C.x * (A.y - B.y));
      if (Math.abs(d) < 1e-12) continue;
      const ux = ((A.x ** 2 + A.y ** 2) * (B.y - C.y) + (B.x ** 2 + B.y ** 2) * (C.y - A.y) + (C.x ** 2 + C.y ** 2) * (A.y - B.y)) / d;
      const uy = ((A.x ** 2 + A.y ** 2) * (C.x - B.x) + (B.x ** 2 + B.y ** 2) * (A.x - C.x) + (C.x ** 2 + C.y ** 2) * (B.x - A.x)) / d;
      const r = hypot(A.x - ux, A.y - uy);
      if (!(r > 0)) continue;
      let good = true, total = 0, sign = 0, last = Math.atan2(A.y - uy, A.x - ux);
      const first = last;
      for (let i = 1; i < pts.length && good; i++) {
        if (Math.abs(hypot(pts[i].x - ux, pts[i].y - uy) - r) > 0.003 * r + 1e-9) { good = false; break; }
        let a = Math.atan2(pts[i].y - uy, pts[i].x - ux) - last;
        a = ((a + PI) % TAU + TAU) % TAU - PI;
        if (!sign) sign = Math.sign(a);
        if (Math.sign(a) !== sign || Math.abs(a) > 1.2) good = false;
        total += a; last += a;
      }
      if (!good || Math.abs(total) >= TAU - 0.05) continue;
      for (const x of run) used.add(x);
      const a0 = total > 0 ? first : first + total, span = Math.abs(total);
      out.push({ cx: ux, cy: uy, r, a0: norm(a0), a1: norm(a0) + span, id: run[0].id, ids: [...new Set(run.map((x) => x.id))] });
    }
  }
  return out;
}

/** Groups of arcs that lie on one circle: [{ cx, cy, r, parts: [{ a0, span, ids }] }]. */
function circleGroups(curves) {
  const groups = [];
  for (const k of curves) {
    let g = groups.find((x) => Math.abs(x.cx - k.cx) <= 0.004 * x.r + 1e-9 && Math.abs(x.cy - k.cy) <= 0.004 * x.r + 1e-9 && Math.abs(x.r - k.r) <= 0.004 * x.r + 1e-9);
    if (!g) { g = { cx: k.cx, cy: k.cy, r: k.r, parts: [] }; groups.push(g); }
    const span = ((k.a1 - k.a0) % TAU + TAU) % TAU || TAU;
    g.parts.push({ a0: norm(k.a0), span, ids: k.ids || [k.id] });
  }
  return groups;
}

/**
 * Angular dimensions: an arc (broken by its number or whole) with an arrow head at each end lying along the arc, and a number
 * with a degree sign by the middle. Pairs the heads on one circle, in both senses; the arc must be drawn between them.
 */
function readAngles({ angs, marks, curves, claimed, segGrid, cell, exoUnit }) {
  const finds = [];
  const arrows = marks.filter((m) => m.type === 'arrow' && !m.ids.some((id) => claimed.has(id)));
  if (!angs.length || arrows.length < 2 || !curves.length) return finds;
  const groups = circleGroups(curves);
  const cg = new Grid(cell);
  groups.forEach((g, i) => { const n = Math.min(2000, Math.ceil(TAU * g.r / (cell / 2))); for (let j = 0; j <= Math.max(8, n); j++) { const a = j * TAU / Math.max(8, n); cg.addPoint({ x: g.cx + g.r * Math.cos(a), y: g.cy + g.r * Math.sin(a) }, g); } });
  const heads = new Map();   // group → [{ m, th, tan (+1 the head points the way the angle grows) }]
  for (const m of arrows) {
    for (const g of cg.near(m.pos, m.size)) {
      const rad = hypot(m.pos.x - g.cx, m.pos.y - g.cy);
      if (Math.abs(rad - g.r) > Math.max(0.12 * m.size, 0.004 * g.r)) continue;
      const th = Math.atan2(m.pos.y - g.cy, m.pos.x - g.cx), t = { x: -Math.sin(th), y: Math.cos(th) };
      const along2 = dot(m.dir, t);
      if (Math.abs(along2) < Math.cos(10 * D2R)) continue;
      let l = heads.get(g); if (!l) heads.set(g, l = []);
      if (!l.some((h) => h.m === m)) l.push({ m, th: norm(th), dir: Math.sign(along2) });
    }
  }
  const options = [];
  for (const [g, hs] of heads) {
    if (hs.length < 2 || hs.length > 60) continue;
    for (const A of hs) for (const B of hs) {
      if (A === B || A.m === B.m) continue;
      const sweep = norm(B.th - A.th);
      if (!(sweep * g.r > 0.2 * A.m.size) || sweep > TAU - 0.01) continue;
      const size = (A.m.size + B.m.size) / 2;
      if (B.m.size > 1.4 * A.m.size || B.m.size < A.m.size / 1.4) continue;
      // inside: the start head points back (against the growing angle), the end head forward; outside: the other way round
      const inside = A.dir < 0 && B.dir > 0, outside = A.dir > 0 && B.dir < 0;
      if (!inside && !outside) continue;
      // the arc is drawn from the start to the end, except for a break the number sits in
      const reach = Math.max(0.6 * size, 0.01 * g.r) / g.r;
      const N = Math.max(8, Math.min(720, Math.ceil(sweep * g.r / (0.25 * size))));
      const gaps = [];
      let open = null, any = false;
      for (let i = 0; i <= N; i++) {
        const phi = A.th + sweep * i / N;
        const cov = g.parts.some((p) => norm(phi - p.a0 + reach) <= p.span + 2 * reach);
        if (cov) any = true;
        if (!cov && !open) open = [sweep * i / N, sweep * i / N];
        else if (!cov) open[1] = sweep * i / N;
        else if (open) { gaps.push(open); open = null; }
      }
      if (open) gaps.push(open);
      if (!any) continue;
      if (gaps.length > 1) continue;
      const mid = A.th + sweep / 2;
      for (const num of angs) {
        const rel = sub(num.c, { x: g.cx, y: g.cy });
        const dr = hypot(rel.x, rel.y);
        if (Math.abs(dr - g.r) > 1.8 * num.h + 0.5 * num.w * Math.abs(Math.sin(num.rot - Math.atan2(rel.y, rel.x) - PI / 2))) continue;
        if (size < 0.3 * num.h || size > 3 * num.h) continue;
        let off = ((Math.atan2(rel.y, rel.x) - mid) % TAU + TAU) % TAU; if (off > PI) off -= TAU;
        const offLen = Math.abs(off) * g.r;
        if (offLen > sweep * g.r / 2 + num.w / 2 + 2.5 * size) continue;
        const tan = Math.atan2(rel.y, rel.x) + PI / 2;
        if (between(num.rot, tan) > 15 * D2R && between(num.rot, 0) > 2 * D2R) continue;
        if (gaps.length) {   // the broken form: the number is in the gap
          const gc = A.th + (gaps[0][0] + gaps[0][1]) / 2;
          let d = ((Math.atan2(rel.y, rel.x) - gc) % TAU + TAU) % TAU; if (d > PI) d -= TAU;
          if (Math.abs(d) * g.r > (gaps[0][1] - gaps[0][0]) * g.r / 2 + 0.5 * num.h || (gaps[0][1] - gaps[0][0]) * g.r > num.w + 4 * num.h) continue;
        }
        options.push({ g, A, B, num, sweep, inside, mid, size, far: offLen > Math.max(1.5 * num.h, sweep * g.r * 0.04), score: Math.abs(dr - g.r) / num.h + offLen / Math.max(sweep * g.r, 4 * num.h) * 2 + (inside ? 0 : 0.3) });
      }
    }
  }
  options.sort((a, b) => a.score - b.score);
  const usedNum = new Set(), usedHead = new Set();
  for (const o of options) {
    const deg = o.sweep / D2R, tol = 0.5001 * 10 ** -o.num.decimals + 1e-9;
    if (usedNum.has(o.num) || usedHead.has(o.A.m) || usedHead.has(o.B.m)) continue;
    // the reflex side: the number fits 360 minus the sweep, not the sweep
    if (Math.abs(o.num.value - deg) > tol && Math.abs(o.num.value - (360 - deg)) <= tol) continue;
    usedNum.add(o.num); usedHead.add(o.A.m); usedHead.add(o.B.m);
    const g = o.g, pol = (th, r) => ({ x: g.cx + r * Math.cos(th), y: g.cy + r * Math.sin(th) });
    const pieces = new Set(o.num.ids);
    for (const m of [o.A.m, o.B.m]) for (const id of m.ids) pieces.add(id);
    for (const p of g.parts) {
      const rel = norm(p.a0 - o.A.th + 1e-6);
      if (rel <= o.sweep + 1e-3 || rel + p.span > TAU + 1e-3) for (const id of p.ids) pieces.add(id);
    }
    // the sides: the far end of the extension line drawn on each ray, else the end of the arc
    const side = (th) => {
      const u = { x: Math.cos(th), y: Math.sin(th) }, c = { x: g.cx, y: g.cy };
      let best = null;
      for (const s of segGrid.near(pol(th, g.r), 4 * o.size)) {
        if (!s.single || claimed.has(s.id)) continue;
        const sa = dot(sub(s.a, c), u), sb = dot(sub(s.b, c), u);
        const perp = (p) => Math.abs((p.y - c.y) * u.x - (p.x - c.x) * u.y);
        if (perp(s.a) > 0.15 * o.size || perp(s.b) > 0.15 * o.size) continue;
        const lo = Math.min(sa, sb), hi = Math.max(sa, sb);
        if (lo < 0.15 * o.size || lo > g.r || hi < g.r + 0.2 * o.size || hi > g.r + 3 * o.size) continue;
        if (!best || hi > best.hi) best = { s, hi };
      }
      if (best) { pieces.add(best.s.id); return pol(th, best.hi); }
      return pol(th, g.r);
    };
    const p1 = side(o.A.th), p2 = side(o.B.th);
    const f = { kind: 'angular', value: o.num.value, decimals: o.num.decimals, prefix: '', comma: o.num.comma, feet: false, unit: '°', text: o.num.raw, textId: o.num.id, textHeight: o.num.h,
      layer: undefined, flags: { shared: false, far: o.far, noExt: false }, c: { x: g.cx, y: g.cy }, p1, p2, loc: pol(o.mid, g.r), measured: deg, pieces: [...pieces] };
    finds.push(f);
  }
  return finds;
}

// ------------------------------------------------------------------------------------------------------ ordinates (MW.1139)

/** A number for an ordinate: parseNumber, and also zero (the datum's own). */
function ordinateNumbers(ents, claimed) {
  const out = [];
  for (const e of ents) {
    if ((e.type !== 'text' && e.type !== 'mtext') || !(e.h > 0) || typeof e.s !== 'string' || e.attdef || claimed.has(e.id)) continue;
    let p = parseNumber(e.s);
    if (!p && /^0+(?:[.,]0+)?$/.test(e.s.trim())) p = { value: 0, prefix: '', unit: '', comma: /,/.test(e.s), decimals: (e.s.split(/[.,]/)[1] || '').length, feet: false };
    if (!p || p.prefix || p.feet || p.value == null || p.unit === "'" || p.unit === '"') continue;
    out.push({ ...p, ...textInfo(e), raw: e.s.trim(), id: e.id, ids: [e.id] });
  }
  return out;
}

/**
 * Ordinate dimensions: a number with no end mark at the end of a leader of one to three straight pieces (a jog between). Only a
 * set of three or more numbers that fit one origin on the same axis is offered; the rest stay loose.
 */
function readOrdinates({ ents, marks, claimed, segGrid, pointGrid, cell, scale0, exo }) {
  const nums = ordinateNumbers(ents, claimed);
  if (nums.length < 3) return [];
  const markGrid = new Grid(cell);
  for (const m of marks) markGrid.addPoint(m.pos, m);
  const cands = [];
  for (const num of nums) {
    const tol = 0.15 * num.h;
    let best = null;
    for (const s of segGrid.near(num.c, num.w / 2 + 3 * num.h)) {
      if (!s.single || claimed.has(s.id) || between(s.ang, num.rot) > 3 * D2R) continue;
      for (const [E, O] of [[s.a, s.b], [s.b, s.a]]) {
        const d = boxDist(num, E);
        if (d > 1.2 * num.h) continue;
        const dir = unit(sub(E, O));
        if (dot(sub(num.c, E), dir) <= 0) continue;
        if (Math.abs((num.c.y - E.y) * dir.x - (num.c.x - E.x) * dir.y) > 0.6 * num.h) continue;
        let free = true;
        for (const m of markGrid.near(E, 2 * num.h)) if (hypot(m.pos.x - E.x, m.pos.y - E.y) < 1.2 * m.size + 0.3 * num.h) { free = false; break; }
        if (!free) continue;
        // walk back along the leader: more of it in line, or a slanted step and the line carries on
        const segsUsed = [s];
        let S = O, at = O, dirNow = dir;
        for (let step = 0; step < 4; step++) {
          let nxt = null;
          for (const t of segGrid.near(at, tol * 2)) {
            if (!t.single || segsUsed.includes(t) || claimed.has(t.id)) continue;
            const far = hypot(t.a.x - at.x, t.a.y - at.y) <= tol ? t.b : hypot(t.b.x - at.x, t.b.y - at.y) <= tol ? t.a : null;
            if (!far) continue;
            const dd = between(t.ang, s.ang);
            const slant = dd > 20 * D2R && dd < 80 * D2R && segsUsed.length < 3 && between(segsUsed[segsUsed.length - 1].ang, s.ang) < D2R;
            if (dd < 1.5 * D2R || slant) { nxt = { t, far, slant }; break; }
          }
          if (!nxt) break;
          segsUsed.push(nxt.t); S = nxt.far; at = nxt.far; dirNow = unit(sub(nxt.far, nxt.t.a === nxt.far ? nxt.t.b : nxt.t.a));
        }
        const score = d;
        if (!best || score < best.score) best = { num, E, S, segs: segsUsed, alpha: axisOf(dir), out: dir, score };
      }
    }
    if (best && hypot(best.E.x - best.S.x, best.E.y - best.S.y) > 1e-9) cands.push(best);
  }
  // a leader piece belongs to one number
  const seen = new Set();
  const uniq = [];
  for (const c of cands.sort((a, b) => a.score - b.score)) { if (c.segs.some((s) => seen.has(s))) continue; for (const s of c.segs) seen.add(s); uniq.push(c); }
  // group by the way the leaders run
  const finds = [];
  const groups = [];
  for (const c of uniq.sort((a, b) => a.alpha - b.alpha)) {
    const g = groups[groups.length - 1];
    if (g && c.alpha - g.alpha < 0.5 * D2R) g.list.push(c); else groups.push({ alpha: c.alpha, list: [c] });
  }
  for (const g of groups) {
    if (g.list.length < 3 || g.list.length > 600) continue;
    const beta = g.alpha;   // [0, π)
    let axis, rot;
    if (beta >= PI / 4 && beta < 3 * PI / 4) { axis = 'x'; rot = beta - PI / 2; } else { axis = 'y'; rot = beta < PI / 4 ? beta : beta - PI; }
    if (Math.abs(rot) < 0.1 * D2R) rot = 0;
    const ux = { x: Math.cos(rot), y: Math.sin(rot) }, uy = { x: -Math.sin(rot), y: Math.cos(rot) };
    const m = axis === 'x' ? ux : uy;
    let rest = g.list.map((c) => ({ ...c, coord: dot(c.S, m) }));
    while (rest.length >= 3) {
      // one origin, one sign (values grow with the coordinate, or against it) and one scale
      let best = null;
      const tolOf = (c) => Math.max(SCALE_BAND * c.num.value, 0.5001 * 10 ** -c.num.decimals);
      const tryHyp = (k, s, o) => {
        const members = rest.filter((c) => Math.abs(c.num.value - k * s * (c.coord - o)) <= tolOf(c) + 1e-9 * Math.abs(c.num.value));
        if (!best || members.length > best.members.length) best = { members, s };
      };
      if (scale0 > 0) { for (const c of rest) for (const s of [1, -1]) tryHyp(scale0, s, c.coord - s * c.num.value / scale0); }
      else {
        for (let i = 0; i < rest.length; i++) for (let j = i + 1; j < rest.length; j++) {
          const A = rest[i], B = rest[j], dc = B.coord - A.coord;
          if (Math.abs(dc) < 1e-9 || A.num.value === B.num.value) continue;
          const ks = (B.num.value - A.num.value) / dc;   // k × s
          if (!(Math.abs(ks) > 0)) continue;
          tryHyp(Math.abs(ks), Math.sign(ks), A.coord - A.num.value / ks);
        }
      }
      if (!best || best.members.length < 3 || new Set(best.members.map((c) => Math.round(c.coord / (0.05 * c.num.h)))).size < 2) break;
      // refine the origin on all members (least squares of value on coordinate)
      const mem = best.members, n = mem.length;
      let sx = 0, sy = 0, sxx = 0, sxy = 0;
      for (const c of mem) { sx += c.coord; sy += c.num.value; sxx += c.coord * c.coord; sxy += c.coord * c.num.value; }
      const den = n * sxx - sx * sx;
      let o;
      if (Math.abs(den) > 1e-12 && !(scale0 > 0)) { const a = (n * sxy - sx * sy) / den, b = (sy - a * sx) / n; o = -b / a; }
      else { const k = scale0 > 0 ? scale0 : 1; o = mem.reduce((t, c) => t + c.coord - best.s * c.num.value / k, 0) / n; }
      const first = mem[0];
      const dc = { x: first.S.x + m.x * (o - first.coord), y: first.S.y + m.y * (o - first.coord) };
      for (const c of mem) {
        const num = c.num, pieces = new Set(num.ids);
        for (const s of c.segs) pieces.add(s.id);
        const p1 = (exo > 0) ? { x: c.S.x - c.out.x * exo, y: c.S.y - c.out.y * exo } : { x: c.S.x, y: c.S.y };
        // an object point just beyond the start of the leader is the feature
        let feat = null;
        for (const p of pointGrid.near(c.S, 1.6 * num.h)) {
          if (claimed.has(p.id) || c.segs.some((s) => s.id === p.id)) continue;
          const r = sub(p, c.S), t = -dot(r, c.out), dd = Math.abs(r.y * c.out.x - r.x * c.out.y);
          if (dd > 0.06 * num.h || t < -0.06 * num.h || t > 1.5 * num.h) continue;
          if (!feat || t < feat.t) feat = { t, p };
        }
        if (feat) { p1.x = feat.p.x; p1.y = feat.p.y; }
        finds.push({ kind: 'ordinate', value: num.value, decimals: num.decimals, prefix: '', comma: num.comma, feet: false, unit: num.unit, text: num.raw, textId: num.id, textHeight: num.h,
          layer: c.segs[0]?.layer, flags: { shared: false, far: false, noExt: false }, p1, loc: { x: c.E.x, y: c.E.y }, c: dc, axis, rot, measured: Math.abs(dot(p1, m) - o), pieces: [...pieces] });
      }
      const gone = new Set(mem);
      rest = rest.filter((c) => !gone.has(c));
    }
  }
  return finds;
}

// ------------------------------------------------------------------------------------------------------ the finder

export function findDimensions(entities, opts = {}) {
  const exoPerExe = Number.isFinite(opts.exoPerExe) && opts.exoPerExe >= 0 ? opts.exoPerExe : 0.5;
  const capped = entities.length > MAX_OBJECTS;
  const ents = capped ? entities.slice(0, MAX_OBJECTS) : entities;
  const stats = { looked: ents.length, capped, numbers: 0, marks: 0, kinds: { linear: 0, aligned: 0, radius: 0, diameter: 0, angular: 0, ordinate: 0 }, doubtful: 0 };
  const nums = numbersOf(ents);
  stats.numbers = nums.length;
  const angs = anglesOf(ents);
  if (!nums.length && !angs.length && !ents.some((e) => (e.type === 'text' || e.type === 'mtext') && /^0+(?:[.,]0+)?$/.test(String(e.s ?? '').trim()))) return { finds: [], scale: null, stats };
  const hs = (nums.length ? nums : angs.length ? angs : ents.filter((e) => (e.type === 'text' || e.type === 'mtext') && e.h > 0)).map((n) => n.h).sort((a, b) => a - b);
  const maxH = hs[hs.length - 1], cell = Math.max(hs[hs.length >> 1] * 4, 1e-9);

  const { segs, curves, points } = segmentsOf(ents);
  const segGrid = new Grid(cell);
  for (const s of segs) segGrid.addSegment(s.a, s.b, s);
  const pointGrid = new Grid(cell);
  for (const p of points) pointGrid.addPoint(p, p);

  const entries = findMarks(ents, segs, segGrid, maxH);
  stats.marks = new Set(entries.map((e) => e.mark)).size;

  const spans = spansOf(entries, segGrid);
  const cg = curveGrid(curves, cell);
  const leaders = radialLeaders(entries, cg, segGrid);
  const spanGrid = new Grid(cell);
  for (const sp of spans) spanGrid.addSegment(along(sp.q1, sp.u, -2 * sp.size), along(sp.q2, sp.u, 2 * sp.size), sp);
  const leaderGrid = new Grid(cell);
  for (const L of leaders) leaderGrid.addSegment(L.tip, L.end, L);

  // every way a number can be a dimension, best fits first
  const options = [];
  for (const num of nums) {
    const around = num.w / 2 + 6 * num.h;
    if (num.prefix) for (const L of leaderGrid.near(num.c, around)) {
      const f = fitLeader(L, num, segGrid);
      if (f) options.push({ num, L, fit: f, score: f.score });
    }
    for (const sp of spanGrid.near(num.c, around)) {
      const f = fitSpan(sp, num);
      if (!f) continue;
      let k = null;
      if (num.prefix === 'D' && !sp.outside) {   // two heads on opposite sides of a circle
        const mid = along(sp.q1, sp.u, sp.len / 2);
        for (const c of cg.near(sp.q1, sp.size)) if (hypot(c.cx - mid.x, c.cy - mid.y) <= Math.max(0.15 * sp.size, 0.005 * c.r) && Math.abs(2 * c.r - sp.len) <= Math.max(0.2 * sp.size, 0.002 * c.r)) { k = c; break; }
      }
      options.push({ num, sp, circle: k, fit: f, score: f.score - (k ? 1 : 0) });
    }
  }
  options.sort((a, b) => a.score - b.score);

  const usedNum = new Set(), usedThing = new Set(), usedArrow = new Set(), taken = [];
  const arrowsOf = (o) => (o.sp ? [o.sp.a.mark, o.sp.b.mark] : [o.L.m]).filter((m) => m.type === 'arrow');
  for (const o of options) {
    if (usedNum.has(o.num) || usedThing.has(o.sp || o.L) || arrowsOf(o).some((m) => usedArrow.has(m))) continue;
    usedNum.add(o.num); usedThing.add(o.sp || o.L);
    for (const m of arrowsOf(o)) usedArrow.add(m);
    taken.push(o);
  }
  // a second number just as close to a dimension already given away is listed, doubtful
  for (const o of options) {
    if (usedNum.has(o.num) || !o.sp || !usedThing.has(o.sp) || o.score > 1.4 || o.fit.far) continue;
    usedNum.add(o.num);
    taken.push({ ...o, shared: true });
  }

  const ownSegs = new Set();
  for (const o of taken) for (const s of o.sp ? o.sp.segs.map((x) => x.s) : [...o.L.segs, ...o.fit.extra]) ownSegs.add(s);

  const finds = [];
  const pending = [];
  for (const o of taken) {
    const { num } = o;
    const pieces = new Set(num.ids);
    const lineSegs = o.sp ? o.sp.segs.map((x) => x.s) : [...o.L.segs, ...o.fit.extra];
    for (const s of lineSegs) if (s.single) pieces.add(s.id);
    for (const m of o.sp ? [o.sp.a.mark, o.sp.b.mark] : [o.L.m]) for (const id of m.ids) pieces.add(id);
    const f = { value: num.value, decimals: num.decimals, prefix: num.prefix, comma: num.comma, feet: num.feet, unit: num.unit, text: num.raw, textId: num.id, textHeight: num.h,
      layer: lineSegs[0]?.layer, flags: { shared: !!o.shared, far: o.fit.far, noExt: false } };
    if (o.L || o.circle) {
      const k = o.L ? o.L.k : o.circle;
      const c = { x: k.cx, y: k.cy };
      f.kind = num.prefix === 'R' ? 'radius' : 'diameter';
      f.c = c;
      if (o.L) { f.p1 = { x: o.L.tip.x, y: o.L.tip.y }; f.loc = { x: o.fit.loc.x, y: o.fit.loc.y }; }
      else { f.p1 = { x: o.sp.q2.x, y: o.sp.q2.y }; f.loc = along(o.sp.q1, o.sp.u, Math.max(0, Math.min(o.sp.len, dot(sub(num.c, o.sp.q1), o.sp.u)))); }
      const r = hypot(f.p1.x - c.x, f.p1.y - c.y);
      f.measured = f.kind === 'radius' ? r : 2 * r;
      // the little cross at the centre that goes with it
      const size = o.L ? o.L.size : o.sp.size;
      for (const s of segGrid.near(c, size)) {
        if (!s.single || s.len > 1.3 * size || s.len < 0.7 * size || (between(s.ang, 0) > D2R && between(s.ang, PI / 2) > D2R)) continue;
        if (hypot(s.a.x + s.u.x * s.len / 2 - c.x, s.a.y + s.u.y * s.len / 2 - c.y) < 0.1 * size) { pieces.add(s.id); ownSegs.add(s); }
      }
    } else {
      const sp = o.sp;
      const ends = [sp.q1, sp.q2].map((q) => ({ q, ext: extensionAt(sp, q, num, segGrid, ownSegs, pointGrid) }));
      for (const { ext } of ends) if (ext) for (const s of ext.copies) pieces.add(s.id);
      f.flags.noExt = !ends[0].ext && !ends[1].ext;
      f.measured = sp.len;
      pending.push({ f, sp, ends, num });
    }
    f.pieces = [...pieces];
    finds.push(f);
  }

  // origins last: a dimension's own pieces are never taken for the object it measures
  const claimed = new Set();
  for (const f of finds) for (const id of f.pieces) claimed.add(id);
  for (const { f, sp, ends, num } of pending) {
    const [p1, p2] = ends.map(({ q, ext }) => (ext ? originOf(ext, num, exoPerExe, claimed, pointGrid) : { x: q.x, y: q.y }));
    f.p1 = p1; f.p2 = p2;
    f.loc = along(sp.q1, sp.u, sp.len / 2);
    const level = between(sp.ang, 0) < 0.2 * D2R, upright = between(sp.ang, PI / 2) < 0.2 * D2R;
    const parallel = between(axisOf(sub(p2, p1)), sp.ang) < 1e-4;
    if (level || upright || !parallel) { f.kind = 'linear'; f.rot = level ? 0 : upright ? PI / 2 : sp.ang; }
    else f.kind = 'aligned';
  }

  // angular, then ordinate dimensions (MW.1139): what the older readers took is not taken again
  {
    const taken2 = new Set();
    for (const f of finds) for (const id of f.pieces) taken2.add(id);
    const chains = angs.length ? chainCurves(segs, cell) : [];
    const angFinds = readAngles({ angs, marks: entries.all || [], curves: [...curves, ...chains], claimed: taken2, segGrid, cell });
    for (const f of angFinds) { f.layer = ents.find((e) => e.id === f.textId)?.layer; finds.push(f); for (const id of f.pieces) taken2.add(id); }
    const scale0 = commonScale(finds.filter((f) => !f.flags.shared).map((f) => (f.kind === 'angular' ? null : f.value > 0 && f.measured > 0 ? f.value / f.measured : null)));
    for (const f of readOrdinates({ ents, marks: entries.all || [], claimed: taken2, segGrid, pointGrid, cell, scale0, exo: Number.isFinite(opts.exo) ? opts.exo : 0 })) finds.push(f);
  }
  for (const f of finds) f.ratio = f.kind !== 'angular' && f.value > 0 && f.measured > 0 ? f.value / f.measured : null;
  const scale = commonScale(finds.filter((f) => !f.flags.shared).map((f) => f.ratio));
  for (const f of finds) { f.doubt = doubtAt(f, scale); stats.kinds[f.kind]++; if (f.doubt) stats.doubtful++; }
  finds.sort((a, b) => b.loc.y - a.loc.y || a.loc.x - b.loc.x);
  return { finds, scale, stats };
}
