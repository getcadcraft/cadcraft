/* SPDX-License-Identifier: Apache-2.0 */
/**
 * drawblocks.js — the circuit parts as plain CadCraft blocks (0.12 CL.8). DOM-free, no CadCraft import.
 *
 * A circuit on the main drawing is ordinary drawing content, so it opens, plots and saves as DWG / DXF with or without this add-on:
 *   - a part is an INSERT of a block named CR_<TYPE> (CR_R, CR_NPN, CR_AND …; a switch has CR_SW_CLOSED and CR_SW_OPEN) on layer CR-PART;
 *   - the block holds the part's glyph (parts.js, SVG path data in the 20-unit sheet grid) as lines, polylines, arcs and circles,
 *     and attributes: TAG (R1, C2 …), one attribute per typed value (the parameter key in capitals: VALUE, DC, IS, BF …), the picked
 *     Library component (LIB, MPN, MAKER, PACKAGE) and one invisible CONSTANT attribute CR that says what the block is:
 *         "v=1;role=part;part=NPN;pins=c@20,40|b@-40,0|e@20,-40"
 *     (pin names and their local positions in the DRAWING's axes: y up). Electrical's blocks carry EL, never CR, so the two never mix;
 *   - a wire is a line or polyline on a layer whose name starts with CR-WIRE;
 *   - a net name is an INSERT of CR_NETNAME (attribute NET) on layer CR-NET, its base point on a wire or a pin;
 *   - a junction is the part JUNCTION (CR_JUNCTION, one pin at its base point); the add-on also puts one (attribute AUTO = 1) where wires
 *     meet end-to-side and keeps it up to date (drawkeep.js).
 * Sheet to drawing: x' = ox + x, y' = oy - y (the sheet runs y down), a sheet rotation of k quarter turns clockwise = an insert rotation of
 * -k quarter turns. Units are the sheet's: one grid step (parts.js GRID) is 20 drawing units.
 */
import { PARTS, hasPart, defaults, prefixOf } from './parts.js';

export const META_TAG = 'CR';
export const LAYER_PART = 'CR-PART', LAYER_WIRE = 'CR-WIRE', LAYER_NET = 'CR-NET';
export const LAYER_COLORS = { [LAYER_PART]: 7, [LAYER_WIRE]: 3, [LAYER_NET]: 6 };   // CAD colour indexes: white/black, green, magenta
export const isWireLayer = (name) => /^CR-WIRE/i.test(String(name || ''));
export const TEXT_H = 9, TAG_H = 10;
/** The attributes a picked Library component adds (sheet.js PICK_ATTRS), kept empty and invisible until one is picked. */
export const PICK_TAGS = ['LIB', 'MPN', 'MAKER', 'PACKAGE'];
const TAU = Math.PI * 2;

// ------------------------------------------------------------------------------------------------ names
/** The block name of a part: CR_<TYPE> (≤ 31 of A–Z 0–9 _, so DXF R12 keeps it). A switch has one block per state. */
export function blockName(type, values = {}) {
  if (type === 'SW') return (values.closed ?? defaults('SW').closed) === 'yes' ? 'CR_SW_CLOSED' : 'CR_SW_OPEN';
  return ('CR_' + type).toUpperCase().replace(/[^A-Z0-9_]/g, '_').slice(0, 31);
}
/** An attribute tag of a parameter key: capitals ('Is' → 'IS'). No two keys of one part differ only by case (checked by the tests). */
export const attTag = (key) => String(key).toUpperCase();

// ------------------------------------------------------------------------------------------------ the meta attribute
const num = (n) => String(Math.round(n * 1000) / 1000);
/** {role, part, pins:[{id,x,y}]} → "v=1;role=part;part=R;pins=a@-40,0|b@40,0". */
export function writeMeta(m) {
  const parts = ['v=1'];
  for (const [k, v] of Object.entries(m)) {
    if (v === undefined || v === null || v === '') continue;
    if (k === 'pins') parts.push('pins=' + v.map((p) => p.id + '@' + num(p.x) + ',' + num(p.y)).join('|'));
    else parts.push(k + '=' + String(v).replace(/[;=|]/g, '_'));
  }
  return parts.join(';');
}
/** Read a CR meta string (untrusted: a file's attribute) → {role, part, pins[]} or null. */
export function parseMeta(s) {
  if (typeof s !== 'string' || s.length > 2000 || !s.startsWith('v=1')) return null;
  const m = { pins: [] };
  for (const piece of s.split(';')) {
    const i = piece.indexOf('=');
    if (i < 1) continue;
    const k = piece.slice(0, i), v = piece.slice(i + 1);
    if (!/^[a-z][a-z0-9]{0,15}$/.test(k)) continue;
    if (k === 'pins') {
      for (const p of v.split('|').slice(0, 64)) {
        const mm = /^([a-z][a-z0-9_]{0,15})@(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)$/.exec(p);
        if (mm) m.pins.push({ id: mm[1], x: +mm[2], y: +mm[3] });
      }
    } else if (k !== 'v') m[k] = v.slice(0, 200);
  }
  return m.role ? m : null;
}
/** The meta of a block (its constant CR attribute). */
export function readMeta(blk) {
  if (!blk) return null;
  const d = (blk.attdefs || []).find((a) => a.tag === META_TAG && a.constant);
  return d ? parseMeta(d.def) : null;
}

// ------------------------------------------------------------------------------------------------ glyph path → entities
/**
 * SVG path data (the commands parts.js uses: M L H V Z, a (circular arcs), q t, and the lower-case relative forms) → drawing entities.
 * The path is in sheet axes (y down); the entities come out in drawing axes (y up). Arcs are circular and exact (centre from the
 * endpoints and the flags, as the SVG specification defines them); quadratic curves are flattened into 8 segments.
 */
export function pathEntities(d) {
  const tok = String(d).match(/[MmLlHhVvZzAaQqTt]|-?(?:\d+\.?\d*|\.\d+)(?:e-?\d+)?/g) || [];
  const polys = [], arcs = [];
  let i = 0, cx = 0, cy = 0, sx = 0, sy = 0, cur = null, first = null, lastCtl = null, cmd = '';
  const n = () => parseFloat(tok[i++]);
  const start = (x, y) => { cur = { pts: [[x, y]], closed: false }; polys.push(cur); };
  const line = (x, y) => { if (!cur) start(cx, cy); cur.pts.push([x, y]); cx = x; cy = y; };
  while (i < tok.length) {
    if (/[A-Za-z]/.test(tok[i])) cmd = tok[i++];
    const rel = cmd === cmd.toLowerCase(), C = cmd.toUpperCase();
    if (C === 'Z') {   // closes the subpath: the first piece closes itself; a piece that follows an arc runs back to the start
      if (cur && cur === first) cur.closed = true;
      else if (cur) cur.pts.push([sx, sy]);
      else if (cx !== sx || cy !== sy) polys.push({ pts: [[cx, cy], [sx, sy]], closed: false });
      cx = sx; cy = sy; cur = null; lastCtl = null; continue;
    }
    if (C === 'M') { const x = n(), y = n(); cx = rel ? cx + x : x; cy = rel ? cy + y : y; sx = cx; sy = cy; start(cx, cy); first = cur; cmd = rel ? 'l' : 'L'; lastCtl = null; continue; }
    if (C === 'L') { const x = n(), y = n(); line(rel ? cx + x : x, rel ? cy + y : y); lastCtl = null; continue; }
    if (C === 'H') { const x = n(); line(rel ? cx + x : x, cy); lastCtl = null; continue; }
    if (C === 'V') { const y = n(); line(cx, rel ? cy + y : y); lastCtl = null; continue; }
    if (C === 'A') {
      const r = n(); n(); n(); const fa = n(), fs = n(); let x = n(), y = n();
      if (rel) { x += cx; y += cy; }
      arcs.push({ ...arcOf(cx, cy, x, y, r, fa, fs) });
      cx = x; cy = y; cur = null; lastCtl = null; continue;
    }
    if (C === 'Q' || C === 'T') {
      let qx, qy;
      if (C === 'Q') { qx = n(); qy = n(); if (rel) { qx += cx; qy += cy; } } else if (lastCtl) { qx = 2 * cx - lastCtl[0]; qy = 2 * cy - lastCtl[1]; } else { qx = cx; qy = cy; }
      let x = n(), y = n(); if (rel) { x += cx; y += cy; }
      const x0 = cx, y0 = cy;
      for (let k = 1; k <= 8; k++) { const u = k / 8, a = (1 - u) * (1 - u), b = 2 * (1 - u) * u, c = u * u; line(a * x0 + b * qx + c * x, a * y0 + b * qy + c * y); }
      lastCtl = [qx, qy]; continue;
    }
    throw new Error('glyph path: command ' + cmd + ' is not supported');   // i18n-ignore (a programming error in parts.js data)
  }
  const out = [];
  for (const p of polys) {
    if (p.pts.length < 2) continue;
    const pts = p.pts.map(([x, y]) => ({ x, y: -y, b: 0 }));
    if (!p.closed && pts.length === 2) out.push({ type: 'line', x1: pts[0].x, y1: pts[0].y, x2: pts[1].x, y2: pts[1].y });
    else out.push({ type: 'poly', closed: p.closed, pts });
  }
  for (const a of arcs) out.push(a);
  return out;
}

/** A circular SVG arc (sheet axes) → a counter-clockwise arc entity in drawing axes. */
function arcOf(x1, y1, x2, y2, r, fa, fs) {
  const dx = (x1 - x2) / 2, dy = (y1 - y2) / 2, d2 = dx * dx + dy * dy;
  let rr = r;
  if (d2 > rr * rr) rr = Math.sqrt(d2);
  const f = (fa === fs ? -1 : 1) * Math.sqrt(Math.max(0, (rr * rr - d2) / d2));
  const ccx = f * dy + (x1 + x2) / 2, ccy = -f * dx + (y1 + y2) / 2;
  const ang = (px, py) => Math.atan2(-(py - ccy), px - ccx);   // drawing axes: y up
  const aA = ang(x1, y1), aB = ang(x2, y2);
  // sweep 1 = clockwise on screen (y down) = clockwise in the y-up drawing: as a counter-clockwise arc it runs from B to A
  let a0 = fs ? aB : aA, a1 = fs ? aA : aB;
  if (a1 <= a0) a1 += TAU;
  return { type: 'arc', cx: ccx, cy: -ccy, r: rr, a0, a1 };
}

/** The drawing entities of a part's glyph: path, ring (circle / cy), logic bubble, solid dot, state glyph of a switch. */
export function glyphEntities(def, values = {}) {
  const out = [];
  const d = def.elem === 'SW' ? def.glyph + (((values.closed ?? 'yes') === 'yes') ? def.glyphOn : def.glyphOff) : def.glyph;
  if (d) out.push(...pathEntities(d));
  if (def.circle) out.push({ type: 'circle', cx: 0, cy: -(def.cy || 0), r: def.circle });
  if (def.bubble) out.push({ type: 'circle', cx: def.bubble[0], cy: -def.bubble[1], r: def.bubble[2] });
  if (def.dot) out.push(disc(0, 0, def.dot));
  return out;
}
const disc = (cx, cy, r, n = 16) => { const loop = []; for (let i = 0; i < n; i++) { const a = (i / n) * TAU; loop.push(cx + r * Math.cos(a), cy + r * Math.sin(a)); } return { type: 'hatch', solid: true, loops: [loop] }; };

/** Parts whose glyph alone does not say what they are get their type name written in the body. */
const LABELLED = new Set(['DFF', 'JKFF', 'CNT4', 'CLOCK', 'LSW', 'LLAMP', 'SEG7', 'POT', 'BAT', 'RELAY', 'XFMR', 'TIMER', 'FUSE', 'PUSH', 'ZENER']);

function boundsOf(entities, pins) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  const add = (x, y) => { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; };
  for (const e of entities) {
    if (e.type === 'line') { add(e.x1, e.y1); add(e.x2, e.y2); }
    else if (e.type === 'circle' || e.type === 'arc') { add(e.cx - e.r, e.cy - e.r); add(e.cx + e.r, e.cy + e.r); }
    else if (e.type === 'poly') for (const p of e.pts) add(p.x, p.y);
    else if (e.type === 'hatch') for (const l of e.loops) for (let i = 0; i + 1 < l.length; i += 2) add(l[i], l[i + 1]);
  }
  for (const p of pins) add(p.x, p.y);
  return Number.isFinite(x0) ? { x0, y0, x1, y1 } : { x0: 0, y0: 0, x1: 0, y1: 0 };
}

const ad = (tag, x, y, h, { ha = 'left', va = 'baseline', invisible = false, constant = false, def = '', prompt = '' } = {}) => {
  const a = { tag, prompt: prompt || tag, def, x, y, h, rot: 0, ha, va, wf: 1, layer: '0', color: null };
  if (invisible) a.invisible = true;
  if (constant) a.constant = true;
  return a;
};

/** The pins of a part in drawing axes: [{id, x, y}] (parts.js has y down). */
export const drawingPins = (type) => PARTS[type].pins.map((p) => ({ id: p.id, x: p.x, y: -p.y }));

/**
 * The block definition of a part: { name, base, entities, attdefs }. `values` only matter for a switch (its state picks the drawing).
 * Throws for a type the library does not have.
 */
export function partBlock(type, values = {}) {
  if (!hasPart(type)) throw new Error('unknown part ' + type);   // i18n-ignore (a programming error)
  const def = PARTS[type], pins = drawingPins(type);
  const entities = glyphEntities(def, values).map((e) => ({ layer: '0', color: null, ...e }));
  const bb = boundsOf(entities, pins);
  if (LABELLED.has(type)) entities.push({ layer: '0', color: null, type: 'text', x: (bb.x0 + bb.x1) / 2, y: (bb.y0 + bb.y1) / 2, h: TEXT_H, rot: 0, s: type, ha: 'center', va: 'middle' });
  const attdefs = [];
  const left = bb.x0, top = bb.y1 + 6, low = bb.y0 - 14;
  if (prefixOf(type)) attdefs.push(ad('TAG', left, top, TAG_H, { prompt: 'tag' }));
  def.params.forEach((p, k) => attdefs.push(ad(attTag(p.key), left, low, TEXT_H, { def: String(p.def), invisible: k > 0, prompt: p.key })));
  for (const k of PICK_TAGS) attdefs.push(ad(k, left, low - 12, TEXT_H, { invisible: true, prompt: k }));
  if (type === 'JUNCTION') attdefs.push(ad('AUTO', 0, 0, 1, { invisible: true, def: '', prompt: 'auto' }));
  attdefs.push(ad(META_TAG, 0, 0, 1, { invisible: true, constant: true, def: writeMeta({ role: 'part', part: type, pins }) }));
  return { name: blockName(type, values), base: { x: 0, y: 0 }, entities, attdefs };
}

/** The block of a net name: a small ring at the base point and the name beside it. */
export function netNameBlock() {
  return { name: 'CR_NETNAME', base: { x: 0, y: 0 }, entities: [{ layer: '0', color: null, type: 'circle', cx: 0, cy: 0, r: 2 }],
    attdefs: [ad('NET', 4, 4, TEXT_H, { prompt: 'net' }), ad(META_TAG, 0, 0, 1, { invisible: true, constant: true, def: writeMeta({ role: 'netname' }) })] };
}

/** Attribute values of a new part: the tag, the typed values (defaults + the given), empty picked-component attributes. */
export function partAttrs(type, { tag = '', values = {}, pick = {} } = {}) {
  const out = {};
  if (prefixOf(type)) out.TAG = tag;
  const v = { ...defaults(type), ...values };
  for (const p of PARTS[type].params) out[attTag(p.key)] = String(v[p.key] ?? '');
  for (const k of PICK_TAGS) out[k] = String(pick[k.toLowerCase()] ?? '');
  if (type === 'JUNCTION') out.AUTO = String(values.auto ?? '');
  return out;
}

/**
 * Attribute text on a turned part gets its own place (attloc) so it always reads upright: the text keeps its own direction on the
 * drawing (CL.10, owner polish list: a part turned a quarter turn had its value text standing on end). It covers the same spot: the
 * anchor is chosen from the side of the point the text body lies on once the part is turned (left of the point, right of it, above,
 * below), so the text stays clear of the symbol the way it was drawn.
 */
export function uprightAttloc(blk, rot = 0) {
  const r = (((rot % TAU) + TAU) % TAU), out = {};
  if (r < 1e-9 || TAU - r < 1e-9) return null;
  const norm = (a) => { let x = ((a % TAU) + TAU) % TAU; if (x > Math.PI + 1e-9) x -= TAU; return x; };
  for (const d of blk?.attdefs || []) {
    if (d.invisible || d.constant) continue;
    const dr = d.rot || 0;
    // direction the text body lies in from its anchor, in block terms (before the part is turned)
    const dx = { left: 1, right: -1 }[d.ha || 'left'] || 0, dy = { top: -1, bottom: 1, baseline: 1 }[d.va || 'baseline'] || 0;
    const c = Math.cos(dr), s = Math.sin(dr), bx = dx * c - dy * s, by = dx * s + dy * c;
    const co = Math.cos(r), si = Math.sin(r), wx = bx * co - by * si, wy = bx * si + by * co;
    const ha = wx > 0.5 ? 'left' : wx < -0.5 ? 'right' : 'center';
    const va = wy > 0.5 ? 'bottom' : wy < -0.5 ? 'top' : 'middle';
    out[d.tag] = { x: d.x, y: d.y, h: d.h, rot: norm(dr - r), ha, va, wf: d.wf || 1, layer: d.layer ?? '0', color: d.color ?? null, invisible: false };
  }
  return Object.keys(out).length ? out : null;
}

/** World matrix of an insert: [a, b, c, d, e, f] (x' = a x + c y + e, y' = b x + d y + f). */
export function insertM(e, blk) {
  const base = blk?.base || { x: 0, y: 0 };
  const sx = e.sx ?? 1, sy = e.sy ?? 1, r = e.rot || 0, co = Math.cos(r), si = Math.sin(r);
  const a = co * sx, b = si * sx, c = -si * sy, d = co * sy;
  return [a, b, c, d, e.x - (a * base.x + c * base.y), e.y - (b * base.x + d * base.y)];
}
export const applyM = (m, x, y) => ({ x: m[0] * x + m[2] * y + m[4], y: m[1] * x + m[3] * y + m[5] });
