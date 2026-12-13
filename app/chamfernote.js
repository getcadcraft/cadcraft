/* SPDX-License-Identifier: Apache-2.0 */
/* i18n-ignore-file — format keys are read by code; the words a person sees go through t() in chamfernote-cmd.js. */
/**
 * chamfernote.js — chamfer notes (MW.336): the note of a chamfer, such as 2 x 45°, 2 x 2, C2, or its length and angle, worked out from the
 * chamfer line and the two lines it joins. Pure functions (no DOM), 64-bit maths.
 *
 *   MECH_DEFAULTS, cleanMech(v)                 the drawing's note settings { fmt, mult, place } (untrusted input is cleaned)
 *   segmentsOf(e)                               the straight pieces of a line or polyline: [{ a, b, i }]
 *   chamferAt(doc, id, at)                      → { ok, A, B, V, d1, d2, len, angle, lead, ref } | { ok: false, code }
 *   chamferText(m, st, num)                     → { text, fell } the note's text for the measured chamfer m under settings st
 *   noteXd(ref, st) / readNoteXd(e)             what a note keeps about its chamfer (extended data, so DWG and DXF carry it)
 */
import { cleanHole, cleanThread, cleanCm } from './holenote.js';   // MW.609
export const FORMATS = ['multx', 'multxy', 'c', 'lenang'];
export const MULTS = ['x', '×'];
export const PLACES = ['leader', 'along'];
export const MECH_DEFAULTS = Object.freeze({ fmt: 'multx', mult: 'x', place: 'leader' });
/** The settings; `dec` (decimals of the note, 0 to 8, when it is not the dimensions' own) and `count` (ask how many identical features and write 4x in front) are kept only when set. */
export function cleanMech(v) {
  const o = v && typeof v === 'object' ? v : {};
  const out = { fmt: FORMATS.includes(o.fmt) ? o.fmt : MECH_DEFAULTS.fmt, mult: MULTS.includes(o.mult) ? o.mult : MECH_DEFAULTS.mult, place: PLACES.includes(o.place) ? o.place : MECH_DEFAULTS.place };
  if (Number.isInteger(o.dec) && o.dec >= 0 && o.dec <= 8) out.dec = o.dec;
  if (o.count === true) out.count = true;
  // 0.15 MW.609: hole note, thread note and centre mark settings, written only when set; a build without them drops these keys and keeps the rest
  const grp = (v) => v && typeof v === 'object';
  if (grp(o.hole)) out.hole = cleanHole(o.hole);
  if (grp(o.thread)) out.thread = cleanThread(o.thread);
  if (grp(o.cm)) out.cm = cleanCm(o.cm);
  if (o.scope === 'style') {
    out.scope = 'style';
    const by = {};
    if (grp(o.styles)) for (const [k, v] of Object.entries(o.styles)) if (typeof k === 'string' && k && k.length <= 255 && grp(v)) by[k] = { ...(grp(v.hole) ? { hole: cleanHole(v.hole) } : {}), ...(grp(v.thread) ? { thread: cleanThread(v.thread) } : {}), ...(grp(v.cm) ? { cm: cleanCm(v.cm) } : {}) };
    if (Object.keys(by).length) out.styles = by;
  }
  return out;
}
/** The count written before a note: 4 → "4x " (or "4 × " with the multiplication sign); 1 or less → nothing. */
export const countPrefix = (n, mult) => (Number.isInteger(n) && n > 1 && n <= 999 ? n + (mult === MULTS[1] ? ' × ' : 'x ') : '');
export const APP = 'CADCRAFT_CHAMFERNOTE';

const hyp = Math.hypot;
const D2R = Math.PI / 180;

/** The straight pieces of a line or a polyline (arcs are left out): [{ a, b, i (the piece's place in a polyline) }]. */
export function segmentsOf(e) {
  if (!e) return [];
  if (e.type === 'line') return [{ a: { x: e.x1, y: e.y1 }, b: { x: e.x2, y: e.y2 }, i: 0 }];
  if (e.type === 'poly' && Array.isArray(e.pts) && e.pts.length > 1) {
    const n = e.pts.length, out = [];
    for (let i = 0; i < (e.closed ? n : n - 1); i++) { const p = e.pts[i], q = e.pts[(i + 1) % n]; if (!p.b) out.push({ a: { x: p.x, y: p.y }, b: { x: q.x, y: q.y }, i }); }
    return out;
  }
  return [];
}
const dseg = (p, a, b) => { const dx = b.x - a.x, dy = b.y - a.y, L2 = dx * dx + dy * dy, t = L2 ? Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / L2)) : 0; return hyp(p.x - (a.x + t * dx), p.y - (a.y + t * dy)); };

/**
 * Measure the chamfer at piece `id` (the line, or the polyline piece nearest `at`): the two pieces that touch its ends give the sides; the
 * sides, extended, meet at the corner V that the chamfer cut off. d1 and d2 are the distances from V to the chamfer's ends, `angle` the
 * angle between the chamfer and the side with the longer leg.
 */
export function chamferAt(doc, id, at, piece = null) {
  const e = doc.get(id);
  let segs = segmentsOf(e);
  if (!segs.length) return { ok: false, code: 'notline' };
  let s = segs[0];
  if (e.type === 'poly' && Number.isInteger(piece)) { const f = segs.find((x) => x.i === piece); if (!f) return { ok: false, code: 'notline' }; s = f; }
  else if (e.type === 'poly' && at) s = segs.reduce((m, x) => (dseg(at, x.a, x.b) < dseg(at, m.a, m.b) ? x : m));
  const A = s.a, B = s.b, scale = Math.max(1, Math.abs(A.x), Math.abs(A.y), Math.abs(B.x), Math.abs(B.y));
  const tol = 1e-7 * scale;
  if (hyp(B.x - A.x, B.y - A.y) <= tol) return { ok: false, code: 'notline' };
  const near = (p, q) => hyp(p.x - q.x, p.y - q.y) <= tol;
  // the piece that continues from `end` (not the chamfer itself): its far point
  const far = (end) => {
    const cand = [];   // { p: far point, o: the entity it belongs to }
    if (e.type === 'poly') {
      const n = e.pts.length, i = s.i;
      const prev = e.pts[(i - 1 + n) % n], next = e.pts[(i + 2) % n], pi = e.pts[i], pj = e.pts[(i + 1) % n];
      if (end === A && (e.closed || i > 0) && !prev.b) cand.push({ p: { x: prev.x, y: prev.y }, o: e });
      if (end === B && (e.closed || i + 1 < n - 1) && !pj.b) cand.push({ p: { x: next.x, y: next.y }, o: e });
    }
    for (const o of doc.entities.values()) {
      if (o === e) continue;
      for (const g of segmentsOf(o)) {
        if (near(g.a, end)) cand.push({ p: g.b, o }); else if (near(g.b, end)) cand.push({ p: g.a, o });
      }
      if (o.type === 'arc' && o.r > 0) {   // a chamfer between a line and an arc: the arc's side is its tangent at the shared end, going into the arc
        const c0 = { x: o.cx + o.r * Math.cos(o.a0), y: o.cy + o.r * Math.sin(o.a0) }, c1 = { x: o.cx + o.r * Math.cos(o.a1), y: o.cy + o.r * Math.sin(o.a1) };
        if (near(c0, end)) cand.push({ p: { x: end.x - Math.sin(o.a0), y: end.y + Math.cos(o.a0) }, o });
        else if (near(c1, end)) cand.push({ p: { x: end.x + Math.sin(o.a1), y: end.y - Math.cos(o.a1) }, o });
      }
    }
    return cand.find((c) => !near(c.p, end)) || null;
  };
  const G1 = far(A), G2 = far(B);
  if (!G1 || !G2) return { ok: false, code: 'nosides' };
  const F1 = G1.p, F2 = G2.p;
  const unit = (p, q) => { const L = hyp(q.x - p.x, q.y - p.y); return { x: (q.x - p.x) / L, y: (q.y - p.y) / L }; };
  const w1 = unit(F1, A), w2 = unit(F2, B);   // along each side, toward the corner
  const den = w1.x * w2.y - w1.y * w2.x;
  if (Math.abs(den) < 1e-9) return { ok: false, code: 'parallel' };
  const dx = B.x - A.x, dy = B.y - A.y;
  const d1 = (dx * w2.y - dy * w2.x) / den;
  const d2 = (dx * w1.y - dy * w1.x) / den;   // B + d2 w2 = A + d1 w1  ->  A - B = d2 w2 - d1 w1
  const V = { x: A.x + d1 * w1.x, y: A.y + d1 * w1.y };
  const V2 = { x: B.x + d2 * w2.x, y: B.y + d2 * w2.y };
  if (!(d1 > tol) || !(d2 > tol) || hyp(V.x - V2.x, V.y - V2.y) > 1e-6 * scale) return { ok: false, code: 'nocorner' };
  const len = hyp(dx, dy), longA = d1 >= d2;
  const P = longA ? A : B, Q = longA ? B : A;
  const pq = { x: Q.x - P.x, y: Q.y - P.y }, pv = { x: V.x - P.x, y: V.y - P.y };
  const cos = (pq.x * pv.x + pq.y * pv.y) / (hyp(pq.x, pq.y) * hyp(pv.x, pv.y));
  const angle = Math.acos(Math.max(-1, Math.min(1, cos))) / D2R;
  return { ok: true, A, B, V, d1, d2, len, angle, lead: Math.max(d1, d2), ref: { id, i: s.i }, sides: [G1.o, G2.o] };
}

/** The note's text. `num(v)` writes a length; angles come with at most 2 decimals. → { text, fell: true when "C" had to be written as legs }. */
export function chamferText(m, st, num, ang = (a) => String(Math.round(a * 100) / 100)) {
  const set = cleanMech(st), x = ' ' + set.mult + ' ';
  const equal = Math.abs(m.d1 - m.d2) <= 1e-6 * Math.max(1, m.d1, m.d2);
  const legs = num(Math.max(m.d1, m.d2)) + x + num(Math.min(m.d1, m.d2));
  switch (set.fmt) {
    case 'multxy': return { text: legs, fell: false };
    case 'c': return equal ? { text: 'C' + num(m.d1), fell: false } : { text: legs, fell: true };
    case 'lenang': return { text: num(m.len) + ' / ' + ang(m.angle) + '°', fell: false };
    default: return { text: num(m.lead) + x + ang(m.angle) + '°', fell: false };
  }
}

/** The extended data a note keeps: the chamfer's object key (and the piece in a polyline) and the settings it was written with. */
export const noteXd = (key, i, st, k1 = '', k2 = '', n = 1) => { const s = cleanMech(st); return { [APP]: [[1000, 'CN1'], [1000, String(key)], [1070, i | 0], [1000, s.fmt], [1000, s.mult === MULTS[1] ? 'u' : 'x'], [1000, String(k1)], [1000, String(k2)], ...(n > 1 ? [[1070, n | 0]] : [])] }; };
export function readNoteXd(e) {
  const x = e && e.xd && e.xd[APP];
  if (!Array.isArray(x) || x.length < 5 || x[0][1] !== 'CN1') return null;
  const key = String(x[1][1] ?? ''), i = Number(x[2][1]);
  if (!/^[A-Za-z0-9._-]{1,40}$/.test(key) || !Number.isInteger(i) || i < 0) return null;
  const ok = (v) => (typeof v === 'string' && /^[A-Za-z0-9._-]{1,40}$/.test(v) ? v : '');
  const cnt = x[7] && Number.isInteger(Number(x[7][1])) && Number(x[7][1]) > 1 && Number(x[7][1]) <= 999 ? Number(x[7][1]) : 1;
  return { key, i, n: cnt, ...cleanMech({ fmt: x[3][1], mult: x[4][1] === 'u' ? MULTS[1] : MULTS[0] }), keys: [key, ok(x[5] && x[5][1]), ok(x[6] && x[6][1])].filter(Boolean) };
}
