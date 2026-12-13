/* SPDX-License-Identifier: Apache-2.0 */
/* i18n-ignore-file — format keys are read by code; the words a person sees go through t() in holenote-cmd.js. The note wording itself (THRU, DEEP, DIA) is the drawing's house wording, chosen on the Mechanical page. */
/**
 * holenote.js — hole notes, thread notes and the centre-mark settings (MW.609). Pure functions (no DOM), 64-bit maths.
 *
 *   HOLE_DEFAULTS / THREAD_DEFAULTS / CM_DEFAULTS     the Mechanical page's three groups
 *   cleanHole(v) / cleanThread(v) / cleanCm(v)        untrusted input is cleaned to known values
 *   holeText(set, { dia, depth, count }, num)         "4x Ø6.5 THRU"
 *   threadText(set, { name, pitch, depth, count }, num)   "2x M6x1 ↧12"
 *   threadsNear(dia)                                  the metric coarse sizes a hole of that diameter can be: [{ name, d, pitch }]
 *   equalCircles(doc, id)                             ids of the circles of the same radius on the same layer (the picked one first)
 *   noteXd / readNoteXd                               what a note keeps about its circle (extended data, so DXF and DWG carry it)
 *   cmLength(cm, r)                                   how far a centre mark's lines pass the circle, in drawing units
 * Thread sizes: the metric coarse series M1.6 to M64 (ISO 261), the same rows as PartCraft's `threads.js` ISO_METRIC (the test
 * compares them). The inch tables there are marked "not yet proofed against the standard", so they are not offered here.
 */
export const HOLE_ORDERS = ['cdp', 'dpc'];       // count, diameter, depth  |  diameter, depth, count
export const HOLE_SEPS = [' ', ', ', ' - '];
export const SYMBOLS = ['sym', 'words'];
export const THRU_WORDS = ['THRU', 'THROUGH', 'THRU ALL'];
export const HOLE_DEFAULTS = Object.freeze({ ord: 'cdp', sep: ' ', sym: 'sym', thru: 'THRU', up: true });
export const THREAD_DEFAULTS = Object.freeze({ pitch: false, dword: 'sym', sep: ' ' });
export const CM_DEFAULTS = Object.freeze({ size: 0, lines: false, over: 0, pct: false });
export const APP = 'CADCRAFT_HOLENOTE';
export const SCOPES = ['drawing', 'style'];

const pick = (v, list, d) => (list.includes(v) ? v : d);
export function cleanHole(v) {
  const o = v && typeof v === 'object' ? v : {};
  return { ord: pick(o.ord, HOLE_ORDERS, HOLE_DEFAULTS.ord), sep: pick(o.sep, HOLE_SEPS, HOLE_DEFAULTS.sep), sym: pick(o.sym, SYMBOLS, HOLE_DEFAULTS.sym), thru: pick(o.thru, THRU_WORDS, HOLE_DEFAULTS.thru), up: o.up === false ? false : true };
}
export function cleanThread(v) {
  const o = v && typeof v === 'object' ? v : {};
  return { pitch: o.pitch === true, dword: pick(o.dword, SYMBOLS, THREAD_DEFAULTS.dword), sep: pick(o.sep, HOLE_SEPS, THREAD_DEFAULTS.sep) };
}
const nn = (v, max) => (typeof v === 'number' && Number.isFinite(v) && v >= 0 && v <= max ? v : 0);
export function cleanCm(v) {
  const o = v && typeof v === 'object' ? v : {};
  return { size: nn(o.size, 1e6), lines: o.lines === true, over: nn(o.over, 1e6), pct: o.pct === true };
}
/** How far the lines pass the circle: a length, or (pct) a share of the radius in percent. */
export const cmLength = (cm, r) => { const c = cleanCm(cm); return c.pct ? (r * c.over) / 100 : c.over; };

const DEPTH_SYM = '↧';
const DIA_SYM = 'Ø';
/** "4x " in front of a note; 1 or fewer → nothing. */
export const countText = (n) => (Number.isInteger(n) && n > 1 && n <= 999 ? n + 'x' : '');

/** The words of a depth: null / 'thru' → the THRU wording; a number → the depth with its symbol or word. */
export function depthText(depth, sym, thru, num) {
  if (typeof depth === 'number' && Number.isFinite(depth) && depth > 0) return (sym === 'words' ? 'DEEP ' : DEPTH_SYM) + num(depth);
  return thru;
}
export function holeText(st, { dia, depth = null, count = 1 }, num) {
  const s = cleanHole(st);
  const d = (s.sym === 'words' ? 'DIA ' : DIA_SYM) + num(dia), p = depthText(depth, s.sym, s.thru, num), n = countText(count);
  const core = d + (s.sep === ' ' ? ' ' : s.sep) + p;
  const parts = s.ord === 'dpc' ? [core, n] : [n, core];
  const text = parts.filter(Boolean).join(s.ord === 'dpc' ? s.sep : ' ');
  return s.up ? text.toUpperCase() : text;
}
export function threadText(st, hole, { name, pitch = 0, depth = null, count = 1 }, num) {
  const s = cleanThread(st), h = cleanHole(hole);
  const desig = s.pitch && pitch > 0 && /^M\d/.test(name) ? name + 'x' + num(pitch) : String(name);
  const p = depthText(depth, s.dword, h.thru, num), n = countText(count);
  const text = [n, desig + s.sep + p].filter(Boolean).join(' ');
  return h.up ? text.toUpperCase() : text;
}

/** ISO 261 coarse pitches, M1.6 to M64: [name, nominal diameter, pitch]. Checked against PartCraft's table in the test. */
export const METRIC_COARSE = [
  ['M1.6', 1.6, 0.35], ['M2', 2, 0.4], ['M2.5', 2.5, 0.45], ['M3', 3, 0.5], ['M3.5', 3.5, 0.6], ['M4', 4, 0.7], ['M5', 5, 0.8], ['M6', 6, 1],
  ['M8', 8, 1.25], ['M10', 10, 1.5], ['M12', 12, 1.75], ['M14', 14, 2], ['M16', 16, 2], ['M18', 18, 2.5], ['M20', 20, 2.5], ['M22', 22, 2.5],
  ['M24', 24, 3], ['M27', 27, 3], ['M30', 30, 3.5], ['M33', 33, 3.5], ['M36', 36, 4], ['M39', 39, 4], ['M42', 42, 4.5], ['M45', 45, 4.5],
  ['M48', 48, 5], ['M52', 52, 5], ['M56', 56, 5.5], ['M60', 60, 5.5], ['M64', 64, 6],
];
/**
 * The sizes a circle of diameter `dia` can stand for: the circle is the thread's outside (nominal) diameter or the hole to tap
 * (nominal less the pitch, at the smallest the minor diameter D − 1.0825 P). Nearest first.
 */
export function threadsNear(dia) {
  if (!(dia > 0)) return [];
  const out = [];
  for (const [name, d, pitch] of METRIC_COARSE) {
    const minor = d - 1.0825 * pitch;
    if (dia >= minor - 1e-9 && dia <= d + 1e-9) out.push({ name, d, pitch, gap: Math.min(Math.abs(dia - d), Math.abs(dia - (d - pitch))) });
  }
  return out.sort((a, b) => a.gap - b.gap).map(({ name, d, pitch }) => ({ name, d, pitch }));
}

/** The circles equal to the picked one: same radius (to 1e-9 of its size) and same layer; the picked one first. */
export function equalCircles(doc, id) {
  const e = doc.get(id);
  if (!e || e.type !== 'circle') return [];
  const out = [id];
  for (const o of doc.entities.values()) {
    if (o.id === id || o.type !== 'circle' || o.layer !== e.layer) continue;
    if (Math.abs(o.r - e.r) <= 1e-9 * Math.max(1, e.r)) out.push(o.id);
  }
  return out;
}

/**
 * The extended data a note keeps: the circle's key, what kind it is (h hole, t thread), the depth, the thread's name and pitch,
 * the count, where on the circle the leader starts (angle, radians) and the settings it was written with (JSON).
 */
export const noteXd = (key, kind, { depth = 0, name = '', pitch = 0, count = 1, ang = 0, hole = null, thread = null } = {}) => ({
  [APP]: [[1000, 'HN1'], [1000, String(key)], [1000, kind === 't' ? 't' : 'h'], [1000, String(depth > 0 ? depth : 0)], [1000, String(name)], [1000, String(pitch || 0)], [1070, count | 0], [1000, String(ang)], [1000, JSON.stringify({ h: cleanHole(hole), t: cleanThread(thread) })]],
});
export function readNoteXd(e) {
  const x = e && e.xd && e.xd[APP];
  if (!Array.isArray(x) || x.length < 9 || x[0][1] !== 'HN1') return null;
  const key = String(x[1][1] ?? '');
  if (!/^[A-Za-z0-9._-]{1,40}$/.test(key)) return null;
  const num = (v) => { const n = Number(v); return Number.isFinite(n) ? n : 0; };
  let set = {}; try { set = JSON.parse(String(x[8][1])); } catch { set = {}; }
  const count = Math.trunc(num(x[6][1]));
  return { key, kind: x[2][1] === 't' ? 't' : 'h', depth: Math.max(0, num(x[3][1])), name: String(x[4][1] ?? '').slice(0, 80), pitch: Math.max(0, num(x[5][1])),
    count: count > 1 && count <= 999 ? count : 1, ang: num(x[7][1]), hole: cleanHole(set.h), thread: cleanThread(set.t) };
}

// ---- counterbore and countersink notes (found from concentric circles) ----
export const APP2 = 'CADCRAFT_HOLENOTE2';       // a note over two circles; a build that does not know it keeps the leader and its text as drawn
export const CM_APP = 'CADCRAFT_CENTERMARK';     // a center mark's lines remember their circle, so Update notes can draw them again
const SAME = (a, b) => Math.abs(a - b) <= 1e-9 * Math.max(1, Math.abs(a), Math.abs(b));
/**
 * The two circles of a counterbore or countersink: the picked circle and one that shares its center on the same layer.
 * A picked circle with a larger partner is the hole (the nearest larger one is the bore); else it is the bore of the nearest smaller one.
 * → { hole, outer } entities, or null.
 */
export function concentricPair(doc, id) {
  const e = doc.get(id);
  if (!e || e.type !== 'circle') return null;
  const mates = [];
  for (const o of doc.entities.values()) if (o.id !== id && o.type === 'circle' && o.layer === e.layer && SAME(o.cx, e.cx) && SAME(o.cy, e.cy) && !SAME(o.r, e.r)) mates.push(o);
  const bigger = mates.filter((o) => o.r > e.r).sort((a, b) => a.r - b.r)[0], smaller = mates.filter((o) => o.r < e.r).sort((a, b) => b.r - a.r)[0];
  if (bigger) return { hole: e, outer: bigger };
  if (smaller) return { hole: smaller, outer: e };
  return null;
}
/** How many holes match this pair: circles of the hole's radius with a same-center circle of the outer radius, same layer (the pair itself counts). */
export function equalPairs(doc, pair) {
  let n = 0;
  for (const o of doc.entities.values()) {
    if (o.type !== 'circle' || o.layer !== pair.hole.layer || !SAME(o.r, pair.hole.r)) continue;
    for (const p of doc.entities.values()) if (p.type === 'circle' && p.layer === o.layer && SAME(p.cx, o.cx) && SAME(p.cy, o.cy) && SAME(p.r, pair.outer.r)) { n++; break; }
  }
  return Math.max(1, n);
}
/**
 * "4x Ø6.5 THRU ⌴ Ø11 ↧6.5" (kind 'b', counterbore: bore diameter and depth) or "Ø6.5 THRU ⌵ Ø13 x 90°" (kind 's', countersink: diameter at the
 * surface and the included angle). The hole part follows the hole settings; words mode writes CBORE / CSK.
 */
export function boreText(st, { kind, dia, depth = null, outer, cdepth = 0, angle = 90, count = 1 }, num) {
  const s = cleanHole(st), w = s.sym === 'words';
  const main = holeText({ ...s, up: false }, { dia, depth, count }, num);
  const extra = kind === 's'
    ? (w ? 'CSK DIA ' + num(outer) + ' X ' + num(angle) + ' DEG' : '⌵ ' + DIA_SYM + num(outer) + ' x ' + num(angle) + '°')
    : (w ? 'CBORE DIA ' + num(outer) + (cdepth > 0 ? ' DEEP ' + num(cdepth) : '') : '⌴ ' + DIA_SYM + num(outer) + (cdepth > 0 ? ' ' + DEPTH_SYM + num(cdepth) : ''));
  const text = main + ' ' + extra;
  return s.up ? text.toUpperCase() : text;
}
/** Extended data of a bore note: hole circle key, outer circle key, kind (b / s), hole depth, bore depth or angle, count, angle of the leader, settings. */
export const noteXd2 = (key, key2, kind, { depth = 0, cdepth = 0, count = 1, ang = 0, hole = null } = {}) => ({
  [APP2]: [[1000, 'HN2'], [1000, String(key)], [1000, String(key2)], [1000, kind === 's' ? 's' : 'b'], [1000, String(depth > 0 ? depth : 0)], [1000, String(cdepth || 0)], [1070, count | 0], [1000, String(ang)], [1000, JSON.stringify({ h: cleanHole(hole) })]],
});
export function readNoteXd2(e) {
  const x = e && e.xd && e.xd[APP2];
  if (!Array.isArray(x) || x.length < 9 || x[0][1] !== 'HN2') return null;
  const k = (i) => String(x[i][1] ?? ''), okKey = (s) => /^[A-Za-z0-9._-]{1,40}$/.test(s);
  if (!okKey(k(1)) || !okKey(k(2))) return null;
  const num = (v) => { const n = Number(v); return Number.isFinite(n) ? n : 0; };
  let set = {}; try { set = JSON.parse(k(8)); } catch { set = {}; }
  const count = Math.trunc(num(x[6][1]));
  return { key: k(1), key2: k(2), kind: k(3) === 's' ? 's' : 'b', depth: Math.max(0, num(x[4][1])), cdepth: Math.max(0, num(x[5][1])), count: count > 1 && count <= 999 ? count : 1, ang: num(x[7][1]), hole: cleanHole(set.h) };
}
/** What a drawn center mark keeps: its circle's key and the turn of its cross (radians). */
export const cmXd = (key, rot = 0) => ({ [CM_APP]: [[1000, 'CM1'], [1000, String(key)], [1000, String(rot)]] });
export function readCmXd(e) {
  const x = e && e.xd && e.xd[CM_APP];
  if (!Array.isArray(x) || x.length < 3 || x[0][1] !== 'CM1') return null;
  const key = String(x[1][1] ?? ''), rot = Number(x[2][1]);
  return /^[A-Za-z0-9._-]{1,40}$/.test(key) ? { key, rot: Number.isFinite(rot) ? rot : 0 } : null;
}
