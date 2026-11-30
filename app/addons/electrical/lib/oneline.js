/* SPDX-License-Identifier: Apache-2.0 */
/**
 * oneline.js — a single-line diagram from the schematic (0.12 EC.2). DOM-free; reading never edits.
 *
 * A schematic shows every conductor; a single-line diagram shows each power device once and each run of parallel conductors as one line with
 * the number of conductors beside it. How this file gets from one to the other (our own plain rules):
 *   - power devices: symbols of the groups "protection" and "power", motors, the transformer and the three-pole main contact; devices that
 *     carry the same tag are one device (a contactor's main contact is the contactor); coils, auxiliary contacts, lamps, buttons and PLC points
 *     are control and are left out; terminals pass their potential through (wires.js netlist, joinTerminals);
 *   - a net (potential) that touches exactly two power devices is a conductor between them; nets between the same two devices are one line
 *     with their count (three for a three-phase run); a net that touches three or more is a busbar;
 *   - a net that touches one power device and nothing else on its line side is the incoming supply; one that also reaches control devices is
 *     a tap to the control circuit (counted, drawn as a short stub);
 *   - which end is up: a pin above its symbol's insertion point is the line side, below it the load side (sideways symbols: left is line);
 *     a link runs from a load side down to a line side; where the pins do not say, the device higher on the sheet is upstream.
 * The picture is plain lines, circles and text on layer EL-ONELINE with glyphs of our own (drawn in the manner of IEC 60617, no table values):
 * it is NOT made of Electrical symbols, so the devices are not counted twice in the lists and checks. It does not follow the schematic: run
 * ELONELINE again after a change.
 *
 *   isPower(device) · kindOf(sym)
 *   onelinePlan(model, nl?) → { nodes: [{ id, tag, kind, desc, part, level, col, parents, supply, taps, devices }], links: [{ from, to, n }],
 *                               buses: [{ id, n, members }], roots, levels, cols, counts }
 *   onelineEnts(plan, { x0, y0, w, h, words }) → [{ type, layer: 'EL-ONELINE', … }] (millimetres on a sheet)
 *   placeOneline(doc, plan, { title, words, values }) → the new sheet (one undo step)
 */
import { netlist } from './wires.js';
import { symbol } from './symbols.js';
import { placeOrder } from './model.js';
import { addSheet, FRAMES } from './project.js';

export const LAYER = 'EL-ONELINE';
const POWER_GROUPS = new Set(['protection', 'power']);
const POWER_SYMS = /^(motor\.|transformer$|contact\.main\.)/;
export function isPower(d) { const s = symbol(d.sym); return !!s && (POWER_GROUPS.has(s.group) || POWER_SYMS.test(s.key)); }

/** The glyph a symbol is drawn with on the single line. */
export function kindOf(sym) {
  const k = String(sym || '');
  if (/^breaker|^rcbo$/.test(k)) return 'breaker';
  if (/^rcd/.test(k)) return 'rcd';
  if (/^fuse/.test(k)) return 'fuse';
  if (/^disconnector/.test(k)) return 'disconnector';
  if (/^contact\.main/.test(k)) return 'contactor';
  if (/^overload/.test(k)) return 'overload';
  if (/^motor/.test(k)) return 'motor';
  if (/^transformer/.test(k)) return 'transformer';
  if (k === 'utility') return 'supply';
  if (k === 'pv.array') return 'pv';
  if (k === 'pv.inverter') return 'inverter';
  if (k === 'panel.board') return 'board';
  return 'box';
}
const RANK = { breaker: 6, rcd: 5, fuse: 5, disconnector: 5, contactor: 4, overload: 3 };

const sideOf = (d, pin) => {
  const dx = pin.x - d.at.x, dy = pin.y - d.at.y;
  if (Math.abs(dy) >= Math.abs(dx)) return dy > 0 ? 'in' : 'out';
  return dx < 0 ? 'in' : 'out';
};
const natural = (a, b) => String(a).localeCompare(String(b), 'en', { numeric: true });

export function onelinePlan(model, nl = netlist(model)) {
  // ---- nodes: power devices, one per tag
  const nodeOf = new Map(), nodes = new Map();
  for (const d of [...model.devices].sort(placeOrder)) {
    if (!isPower(d)) continue;
    const id = d.fullTag || d.tag || d.uid;
    let n = nodes.get(id);
    if (!n) nodes.set(id, (n = { id, tag: d.tag || '', kind: kindOf(d.sym), desc: '', part: '', devices: [], first: d, supply: 0, taps: 0, parents: [], children: [] }));
    else if ((RANK[kindOf(d.sym)] || 0) > (RANK[n.kind] || 0)) n.kind = kindOf(d.sym);
    n.devices.push(d);
    const a = d.attrs || {};
    if (!n.desc && a.DESC) n.desc = String(a.DESC);
    if (!n.part && (a.MFR || a.PART)) n.part = [a.MFR, a.PART].filter(Boolean).join(' ');
    nodeOf.set(d.uid, n);
  }
  // ---- what each net touches
  const links = new Map(), buses = new Map(), supplyNets = new Map();
  for (const net of nl.nets) {
    if (!net.wires.length) continue;
    const touch = new Map();   // node id → Set of sides
    let others = 0;
    for (const p of net.pins) {
      const n = nodeOf.get(p.device.uid);
      if (!n) { if (p.device.role !== 'terminal') others++; continue; }
      (touch.get(n.id) || touch.set(n.id, new Set()).get(n.id)).add(sideOf(p.device, p));
    }
    const ids = [...touch.keys()].sort(natural);
    if (!ids.length) continue;
    if (ids.length === 1) {
      const n = nodes.get(ids[0]);
      if (others) n.taps++;
      else if (touch.get(ids[0]).has('in')) n.supply++;
      else n.open = (n.open || 0) + 1;
      continue;
    }
    if (ids.length === 2) {
      const key = ids.join('\u0000');
      const l = links.get(key) || links.set(key, { a: ids[0], b: ids[1], n: 0, score: 0 }).get(key);
      l.n++;
      const sa = touch.get(ids[0]), sb = touch.get(ids[1]);
      if (sa.has('out') && sb.has('in') && !(sa.has('in') && sb.has('out'))) l.score++;
      else if (sa.has('in') && sb.has('out') && !(sa.has('out') && sb.has('in'))) l.score--;
      continue;
    }
    const key = ids.join('\u0000');
    const b = buses.get(key) || buses.set(key, { members: ids, n: 0, feeders: new Map() }).get(key);
    b.n++;
    for (const id of ids) { const s = touch.get(id); b.feeders.set(id, (b.feeders.get(id) || 0) + (s.has('out') && !s.has('in') ? 1 : 0)); }
    void supplyNets;
  }
  // ---- direction: from → to (downstream)
  const outLinks = [];
  for (const l of links.values()) {
    let from = l.a, to = l.b;
    if (l.score < 0 || (l.score === 0 && placeOrder(nodes.get(l.b).first, nodes.get(l.a).first) < 0)) { from = l.b; to = l.a; }
    outLinks.push({ from, to, n: l.n });
  }
  const busNodes = [];
  let bi = 0;
  for (const b of buses.values()) {
    const id = '#bus' + ++bi;
    const feeders = b.members.filter((m) => b.feeders.get(m) === b.n);
    const node = { id, tag: '', kind: 'bus', desc: '', part: '', devices: [], first: nodes.get(b.members[0]).first, supply: 0, taps: 0, parents: [], children: [], n: b.n };
    nodes.set(id, node); busNodes.push({ id, n: b.n, members: b.members });
    for (const m of b.members) outLinks.push(feeders.includes(m) ? { from: m, to: id, n: b.n } : { from: id, to: m, n: b.n });
    if (!feeders.length) node.supply = 0;
  }
  outLinks.sort((x, y) => natural(x.from, y.from) || placeOrder(nodes.get(x.to).first, nodes.get(y.to).first));
  // ---- levels: the longest way down from a root (a loop is cut where it would close)
  const kids = new Map([...nodes.keys()].map((k) => [k, []])), ups = new Map([...nodes.keys()].map((k) => [k, []]));
  const kept = [];
  const reaches = (from, target, seen = new Set()) => { if (from === target) return true; if (seen.has(from)) return false; seen.add(from); return kids.get(from).some((k) => reaches(k, target, seen)); };
  for (const l of outLinks) {
    if (reaches(l.to, l.from)) { kept.push({ ...l, loop: true }); continue; }
    kids.get(l.from).push(l.to); ups.get(l.to).push(l.from); kept.push(l);
  }
  const level = new Map();
  const depth = (id) => { if (level.has(id)) return level.get(id); level.set(id, 0); const v = ups.get(id).length ? 1 + Math.max(...ups.get(id).map(depth)) : 0; level.set(id, v); return v; };
  for (const id of nodes.keys()) depth(id);
  // ---- columns: leaves left to right in sheet order; a parent sits over the middle of the children it places
  const roots = [...nodes.values()].filter((n) => !ups.get(n.id).length).sort((a, b) => placeOrder(a.first, b.first)).map((n) => n.id);
  const col = new Map();
  let next = 0;
  const place = (id) => {
    if (col.has(id)) return;
    col.set(id, null);
    const mine = kids.get(id).filter((k) => !col.has(k) && ups.get(k)[0] === id);
    const own = [...mine].sort((a, b) => (nodes.get(a).first.at.x - nodes.get(b).first.at.x) || placeOrder(nodes.get(a).first, nodes.get(b).first));
    for (const k of own) place(k);
    const placed = own.map((k) => col.get(k)).filter((v) => v !== null);
    col.set(id, placed.length ? (Math.min(...placed) + Math.max(...placed)) / 2 : next++);
  };
  for (const r of roots) place(r);
  for (const id of nodes.keys()) place(id);
  const list = [...nodes.values()].map((n) => ({ id: n.id, tag: n.tag, kind: n.kind, desc: n.desc, part: n.part, level: level.get(n.id), col: col.get(n.id), parents: ups.get(n.id), supply: n.supply, taps: n.taps, n: n.n || 0, devices: n.devices.map((d) => d.uid) }))
    .sort((a, b) => a.level - b.level || a.col - b.col);
  const devs = list.filter((n) => n.kind !== 'bus');
  return { nodes: list, links: kept, buses: busNodes, roots, levels: list.length ? Math.max(...list.map((n) => n.level)) + 1 : 0, cols: next,
    counts: { devices: devs.length, links: kept.length - busNodes.reduce((s, b) => s + b.members.length, 0), buses: busNodes.length, supplies: devs.filter((n) => n.supply).length } };
}

// ------------------------------------------------------------------------------------------------ the drawing
const L = (x1, y1, x2, y2) => ({ type: 'line', layer: LAYER, color: null, x1, y1, x2, y2 });
const C = (cx, cy, r) => ({ type: 'circle', layer: LAYER, color: null, cx, cy, r });
const A = (cx, cy, r, d0, d1) => ({ type: 'arc', layer: LAYER, color: null, cx, cy, r, a0: (d0 * Math.PI) / 180, a1: (d1 * Math.PI) / 180 });
const T = (x, y, h, s, ha = 'left', va = 'middle') => ({ type: 'text', layer: LAYER, color: null, x, y, h, rot: 0, s: String(s), ha, va });
const R = (x0, y0, x1, y1) => ({ type: 'poly', layer: LAYER, color: null, closed: true, pts: [[x0, y0], [x1, y0], [x1, y1], [x0, y1]].map(([x, y]) => ({ x, y, b: 0 })) });
export const HALF = 6;   // a glyph reaches from y + 6 (line side) to y − 6 (load side)

/** A glyph at (x, y). → entities; `w` = half its width (where the tag text starts). */
export function glyph(kind, x, y, label = '') {
  const blade = [L(x, y + HALF, x, y + 3), L(x, y - 3, x - 2.6, y + 2.4), L(x, y - 3, x, y - HALF)];
  switch (kind) {
    case 'breaker': return { w: 3.5, ents: [...blade, L(x - 1, y + 2, x + 1, y + 4), L(x - 1, y + 4, x + 1, y + 2)] };
    case 'disconnector': return { w: 3.5, ents: [...blade, L(x - 1.2, y + 3, x + 1.2, y + 3)] };
    case 'contactor': return { w: 3.5, ents: [...blade, A(x, y + 2, 1, 180, 360)] };
    case 'rcd': return { w: 4, ents: [...blade, L(x - 1.2, y + 3, x + 1.2, y + 3), C(x, y - 4.2, 1.3), L(x - 1.3, y - 0.3, x - 3.2, y - 0.3), L(x - 3.2, y - 0.3, x - 3.2, y - 4.2), L(x - 3.2, y - 4.2, x - 1.3, y - 4.2)] };
    case 'fuse': return { w: 2.5, ents: [L(x, y + HALF, x, y - HALF), R(x - 1.3, y - 3.2, x + 1.3, y + 3.2)] };
    case 'overload': return { w: 4, ents: [L(x, y + HALF, x, y + 3), L(x, y - 3, x, y - HALF), R(x - 3, y - 3, x + 3, y + 3), L(x - 1.5, y + 1.5, x, y + 1.5), L(x, y + 1.5, x, y - 1.5), L(x, y - 1.5, x + 1.5, y - 1.5)] };
    case 'motor': return { w: 5.5, ents: [L(x, y + HALF, x, y + 4), C(x, y - 1, 5), T(x, y - 1, 3.2, 'M', 'center')] };
    case 'transformer': return { w: 4, ents: [L(x, y + HALF, x, y + 5), C(x, y + 2, 3), C(x, y - 2, 3), L(x, y - 5, x, y - HALF)] };
    case 'supply': return { w: 3, ents: [L(x, y + HALF, x, y - HALF), L(x, y - HALF, x - 1.5, y - 3), L(x, y - HALF, x + 1.5, y - 3)] };
    default: return { w: 5, ents: [L(x, y + HALF, x, y + 3.5), L(x, y - 3.5, x, y - HALF), R(x - 4.5, y - 3.5, x + 4.5, y + 3.5), ...(label ? [T(x, y, 2.2, label, 'center')] : [])] };
  }
}
const BOX_LABEL = { pv: 'PV', inverter: 'INV', board: 'DB', box: '' };

/** n conductors: that many strokes across the line (four or more: one stroke and the number). */
function strokes(x, y, n) {
  if (!(n >= 2)) return [];
  if (n > 3) return [L(x - 1.5, y - 1.2, x + 1.5, y + 1.2), T(x + 2.2, y, 2, String(n))];
  const out = [];
  for (let i = 0; i < n; i++) { const yy = y + (i - (n - 1) / 2) * 1.1; out.push(L(x - 1.5, yy - 1.2, x + 1.5, yy + 1.2)); }
  return out;
}

/**
 * The plan as entities inside the box (x0, y0) … (x0 + w, y0 + h), top row at the top. words = { supply, control, conductors } labels.
 */
export function onelineEnts(plan, { x0 = 30, y0 = 55, w = 370, h = 215, words = {} } = {}) {
  if (!plan.nodes.length) return [];
  const cols = Math.max(1, plan.cols), rows = Math.max(1, plan.levels);
  const px = Math.min(48, w / cols), py = Math.min(42, (h - 14) / rows);
  const th = px < 30 ? 2 : 2.5;
  const X = (c) => x0 + px * (c + 0.5), Y = (lv) => y0 + h - 14 - py * (lv + 0.5);
  const at = new Map(plan.nodes.map((n) => [n.id, { x: X(n.col), y: Y(n.level), n }]));
  const out = [];
  // a busbar spans the columns of what hangs on it
  const span = new Map();
  for (const n of plan.nodes) if (n.kind === 'bus') {
    const xs = [at.get(n.id).x, ...plan.links.filter((l) => l.from === n.id || l.to === n.id).map((l) => at.get(l.from === n.id ? l.to : l.from).x)];
    span.set(n.id, [Math.min(...xs) - 4, Math.max(...xs) + 4]);
  }
  const top = (id) => { const p = at.get(id); return p.n.kind === 'bus' ? p.y : p.y + HALF; };
  const bottom = (id) => { const p = at.get(id); return p.n.kind === 'bus' ? p.y : p.y - HALF; };
  for (const l of plan.links) {
    const a = at.get(l.from), b = at.get(l.to);
    const ya = bottom(l.from), yb = top(l.to);
    if (a.n.kind === 'bus') { out.push(L(b.x, ya, b.x, yb)); out.push(...strokes(b.x, (ya + yb) / 2, l.n)); continue; }
    if (b.n.kind === 'bus') { out.push(L(a.x, ya, a.x, yb)); out.push(...strokes(a.x, (ya + yb) / 2, l.n)); continue; }
    if (Math.abs(a.x - b.x) < 1e-6) out.push(L(a.x, ya, b.x, yb));
    else { const ym = yb + Math.min(4, (ya - yb) / 2); out.push(L(a.x, ya, a.x, ym), L(a.x, ym, b.x, ym), L(b.x, ym, b.x, yb)); }
    out.push(...strokes(b.x, yb + Math.min(2, (ya - yb) / 4), l.n));
  }
  for (const { x, y, n } of at.values()) {
    if (n.kind === 'bus') {
      const [xa, xb] = span.get(n.id);
      out.push(L(xa, y, xb, y), L(xa, y + 0.35, xb, y + 0.35), L(xa, y - 0.35, xb, y - 0.35));
      if (n.n >= 2) out.push(T(xb + 1.5, y, th * 0.8, String(n.n)));
      continue;
    }
    const g = glyph(n.kind, x, y, BOX_LABEL[n.kind] ?? '');
    out.push(...g.ents);
    const lines = [n.tag, n.desc, n.part].filter(Boolean);
    lines.forEach((s, i) => out.push(T(x + g.w + 1.5, y + ((lines.length - 1) / 2 - i) * th * 1.35, i ? th * 0.8 : th, s.length > 34 ? s.slice(0, 33) + '…' : s)));
    if (n.supply && !n.parents.length) {
      out.push(L(x, y + HALF, x, y + HALF + 8), L(x, y + HALF + 8, x - 1.4, y + HALF + 5.4), L(x, y + HALF + 8, x + 1.4, y + HALF + 5.4));
      out.push(...strokes(x, y + HALF + 3, n.supply));
      if (words.supply) out.push(T(x + 3, y + HALF + 7, th * 0.8, words.supply));
    }
    if (n.taps) {
      out.push(L(x, y - HALF, x - 5, y - HALF), L(x - 5, y - HALF, x - 5, y - HALF - 3));
      if (words.control) out.push(T(x - 5, y - HALF - 4, th * 0.7, words.control, 'center', 'top'));
    }
  }
  return out;
}

/** Put the single-line diagram on a new A3 sheet in one change. → the sheet. */
export function placeOneline(doc, plan, { title = '', note = '', words = {}, values = {} } = {}) {
  let sheet = null;
  const f = FRAMES.A3;
  doc.change('ELONELINE', () => {
    if (!doc.layers.has(LAYER)) doc.addLayer({ name: LAYER, color: 7 });
    sheet = addSheet(doc, { size: 'A3', values: { ...values, TITLE: title } });
    for (const e of onelineEnts(plan, { x0: 30, y0: 52, w: f.w - 50, h: f.h - 80, words })) doc.add(e, sheet.entities);
    if (note) doc.add(T(30, 52, 2, note, 'left', 'bottom'), sheet.entities);
  });
  return sheet;
}
