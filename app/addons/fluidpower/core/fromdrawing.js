/* SPDX-License-Identifier: Apache-2.0 */
/**
 * fromdrawing.js: read the fluid power circuit on the main drawing (FX.760). DOM-free; never edits the drawing.
 *
 *   scanDrawing(src)                 -> { parts, lines, names, dots, settings }     what is on the drawing (block scheme: blocks.js)
 *   connectivity(scan)               -> { find, groups, junctions }                 what touches what
 *   readCircuit(src, { PARTS })      -> { circuit, problems, notes, info }          the neutral circuit description (lib/fluidpower/README.md)
 *
 * `src` is a CadCraft Doc (its current space is read) or a plain { map: Map|Array of entities, blocks: Map name -> block }.
 * What connects (the rules Electrical and the Circuit Simulator use, written here for this add-on's own layers):
 *   - a line's end on another line's end                       -> connected (two ends = a corner, three or more = a junction)
 *   - a line's end on another line's middle                    -> connected (a T junction, marked with a dot)
 *   - a line's end, or a line passing, on a port               -> connected to that port
 *   - two ports at one point                                   -> connected (touching ports: a pump's shaft port on a prime mover's)
 *   - two lines crossing with no end there                     -> NOT connected (a crossing has no dot)
 * Ports are found from the symbol library and the insert's matrix, so a moved, rotated, mirrored or scaled part has its ports where its geometry says.
 * SHAFT: a pump turns through a "shaft" net that needs a prime mover. The usual drawing is a pump symbol coupled to a motor symbol "M": the
 * pump's M port touches (or is joined by a line to) the prime mover's M port. The reader makes the shaft net from that coupling and logs it in `notes`.
 * A drawing is untrusted input: types come only from the catalogue, values are numbers inside nothing but what the engine's validate checks.
 */
import { readMeta, insertM, applyM, isLineLayer, attTag, PREFIX, SCHED, LOAD_MASS, LOAD_FORCE, LOAD_INERTIA, LOAD_TORQUE, SETTINGS_TAGS } from './blocks.js';
import { symbolOf } from './symbols.js';

export const TOL = 0.25;
const d2 = (a, b) => (a.x - b.x) ** 2 + (a.y - b.y) ** 2;
export function segDist2(p, a, b) {
  const dx = b.x - a.x, dy = b.y - a.y, l2 = dx * dx + dy * dy;
  let u = l2 ? ((p.x - a.x) * dx + (p.y - a.y) * dy) / l2 : 0;
  u = Math.max(0, Math.min(1, u));
  const q = { x: a.x + u * dx, y: a.y + u * dy };
  return { d2: d2(p, q), u, q };
}
function open(src) {
  const map = src?.map ?? src?.space ?? src?.entities ?? src?.model;
  const ents = map instanceof Map ? [...map.values()] : Array.isArray(map) ? map : [];
  return { ents, blocks: src?.blocks instanceof Map ? src.blocks : new Map() };
}
export function linePoints(e) {
  if (e.type === 'line') return [{ x: e.x1, y: e.y1 }, { x: e.x2, y: e.y2 }];
  if (e.type === 'poly' && Array.isArray(e.pts) && e.pts.length >= 2) {
    const pts = e.pts.map((p) => ({ x: p.x, y: p.y }));
    if (e.closed) pts.push({ ...pts[0] });
    return pts;
  }
  return null;
}

/** What is on the drawing. PARTS (the catalogue) decides which block types are known. */
export function scanDrawing(src, PARTS) {
  const { ents, blocks } = open(src);
  const out = { parts: [], lines: [], names: [], dots: [], settings: null, problems: [] };
  for (const e of ents) {
    if (e.type === 'insert') {
      const meta = readMeta(blocks.get(e.block));
      if (!meta) continue;
      const a = e.attrs || {};
      if (meta.role === 'netname') { out.names.push({ id: e.id, e, at: { x: e.x, y: e.y }, name: String(a.NET ?? '') }); continue; }
      if (meta.role === 'dot') { out.dots.push({ id: e.id, e, auto: String(a.AUTO ?? '') === '1' }); continue; }
      if (meta.role === 'settings') { if (!out.settings) out.settings = { id: e.id, e, attrs: a }; continue; }
      if (meta.role !== 'part') continue;
      if (!PARTS[meta.part]) { out.problems.push({ code: 'read.unknownpart', vars: { part: String(meta.part).slice(0, 20) }, about: [{ kind: 'entity', id: String(e.id) }] }); continue; }
      const m = insertM(e, blocks.get(e.block));
      const sym = symbolOf(meta.part, { CENTRE: a.CENTRE, NORMALLYOPEN: a.NORMALLYOPEN }, Number(meta.turns) || 0);
      const ports = sym.ports.map((p) => ({ name: p.name, ...applyM(m, p.x, p.y) }));
      out.parts.push({ id: e.id, e, type: meta.part, ports, attrs: a, mirrored: (e.sx ?? 1) * (e.sy ?? 1) < 0 });
    } else if ((e.type === 'line' || e.type === 'poly') && isLineLayer(e.layer)) {
      const pts = linePoints(e);
      if (pts) out.lines.push({ id: e.id, e, pts, layer: e.layer, pilot: /^FP-PILOT/i.test(e.layer) });
    }
  }
  return out;
}

// ------------------------------------------------------------------------------------------------ connectivity
class DSU {
  constructor() { this.p = new Map(); }
  find(a) { if (!this.p.has(a)) this.p.set(a, a); let r = a; while (this.p.get(r) !== r) r = this.p.get(r); let x = a; while (this.p.get(x) !== r) { const n = this.p.get(x); this.p.set(x, r); x = n; } return r; }
  union(a, b) { const ra = this.find(a), rb = this.find(b); if (ra !== rb) this.p.set(ra, rb); }
}
class Grid {
  constructor(cell) { this.cell = cell; this.m = new Map(); }
  add(p, v) { const k = Math.floor(p.x / this.cell) + ',' + Math.floor(p.y / this.cell); let a = this.m.get(k); if (!a) this.m.set(k, (a = [])); a.push([p, v]); }
  near(p, r) {
    const out = [], c = this.cell, x0 = Math.floor((p.x - r) / c), x1 = Math.floor((p.x + r) / c), y0 = Math.floor((p.y - r) / c), y1 = Math.floor((p.y + r) / c);
    for (let i = x0; i <= x1; i++) for (let j = y0; j <= y1; j++) for (const [q, v] of this.m.get(i + ',' + j) || []) if (d2(p, q) <= r * r) out.push(v);
    return out;
  }
}
class SegGrid {
  constructor(cell) { this.cell = cell; this.m = new Map(); }
  add(a, b, v, pad) {
    const c = this.cell, x0 = Math.floor((Math.min(a.x, b.x) - pad) / c), x1 = Math.floor((Math.max(a.x, b.x) + pad) / c);
    const y0 = Math.floor((Math.min(a.y, b.y) - pad) / c), y1 = Math.floor((Math.max(a.y, b.y) + pad) / c);
    if ((x1 - x0 + 1) * (y1 - y0 + 1) > 1e6) return;
    for (let i = x0; i <= x1; i++) for (let j = y0; j <= y1; j++) { const k = i + ',' + j; let l = this.m.get(k); if (!l) this.m.set(k, (l = [])); l.push(v); }
  }
  at(p) { return this.m.get(Math.floor(p.x / this.cell) + ',' + Math.floor(p.y / this.cell)) || []; }
}
export const portKey = (part, port) => 'p:' + part.id + '.' + port.name;
export const lineKey = (w) => 'w:' + w.id;

/** -> { find(key), groups: Map root -> { ports: [{part, port}], lines: [line] }, junctions: [{x, y, ends, through}] } */
export function connectivity(sc, { tol = TOL } = {}) {
  const dsu = new DSU(), tol2 = tol * tol, cell = Math.max(tol * 20, 1);
  const ends = new Grid(cell), pins = new Grid(cell), sg = new SegGrid(20);
  const parts = sc.parts;
  for (const p of parts) for (const pin of p.ports) dsu.find(portKey(p, pin));
  for (const p of parts) for (const pin of p.ports) pins.add(pin, { p, pin });
  const segsOf = (w) => { const o = []; for (let i = 0; i + 1 < w.pts.length; i++) o.push([w.pts[i], w.pts[i + 1]]); return o; };
  for (const w of sc.lines) {
    dsu.find(lineKey(w));
    ends.add(w.pts[0], { w, i: 0 }); ends.add(w.pts[w.pts.length - 1], { w, i: 1 });
    const ss = segsOf(w);
    ss.forEach(([a, b], k) => sg.add(a, b, { w, k, a, b, last: ss.length - 1 }, tol));
  }
  for (const p of parts) for (const pin of p.ports) for (const o of pins.near(pin, tol)) if (o.p !== p) dsu.union(portKey(p, pin), portKey(o.p, o.pin));   // ports that touch connect
  const candidates = new Map();
  for (const w of sc.lines) {
    for (const [i, p] of [[0, w.pts[0]], [1, w.pts[w.pts.length - 1]]]) {
      for (const o of ends.near(p, tol)) if (o.w !== w || o.i !== i) dsu.union(lineKey(w), lineKey(o.w));
      for (const { p: part, pin } of pins.near(p, tol)) dsu.union(lineKey(w), portKey(part, pin));
      const through = new Set();
      for (const { w: o, k, a, b, last } of sg.at(p)) {
        if (through.has(o) || segDist2(p, a, b).d2 > tol2) continue;
        if ((k === 0 && d2(p, a) <= tol2) || (k === last && d2(p, b) <= tol2)) continue;
        if (o === w && ((i === 0 && k === 0) || (i === 1 && k === last))) continue;
        through.add(o);
        dsu.union(lineKey(w), lineKey(o));
      }
      const key = Math.round(p.x / tol) + ',' + Math.round(p.y / tol);
      let c = candidates.get(key);
      if (!c) candidates.set(key, (c = { x: p.x, y: p.y, ends: new Set(), through: new Set() }));
      c.ends.add(w.id + ':' + i);
      for (const o of through) c.through.add(o.id);
    }
  }
  for (const part of parts) for (const pin of part.ports) {   // a port that a line passes through (not at its end)
    const hit = new Set();
    for (const { w, k, a, b, last } of sg.at(pin)) {
      if (hit.has(w)) continue;
      if (segDist2(pin, a, b).d2 <= tol2 && !(k === 0 && d2(pin, a) <= tol2) && !(k === last && d2(pin, b) <= tol2)) hit.add(w);
    }
    for (const w of hit) dsu.union(lineKey(w), portKey(part, pin));
  }
  const junctions = [];
  for (const c of candidates.values()) {
    if (c.ends.size + 2 * c.through.size < 3) continue;
    if (pins.near(c, tol).length) continue;
    junctions.push({ x: c.x, y: c.y, ends: c.ends.size, through: c.through.size });
  }
  const groups = new Map();
  const g = (root) => { let x = groups.get(root); if (!x) groups.set(root, (x = { ports: [], lines: [] })); return x; };
  for (const w of sc.lines) g(dsu.find(lineKey(w))).lines.push(w);
  for (const p of parts) for (const pin of p.ports) g(dsu.find(portKey(p, pin))).ports.push({ part: p, port: pin });
  return { find: (k) => dsu.find(k), groups, junctions };
}
function groupAt(sc, cn, p, tol = TOL) {
  for (const part of sc.parts) for (const pin of part.ports) if (d2(pin, p) <= tol * tol) return cn.groups.get(cn.find(portKey(part, pin)));
  for (const w of sc.lines) for (let i = 0; i + 1 < w.pts.length; i++) if (segDist2(p, w.pts[i], w.pts[i + 1]).d2 <= tol * tol) return cn.groups.get(cn.find(lineKey(w)));
  return null;
}

// ------------------------------------------------------------------------------------------------ attribute text -> numbers
/** "0:0;0.5:1;3:-1" -> [[0,0],[0.5,1],[3,-1]] or { error } */
export function parseTable(text) {
  const s = String(text ?? '').trim();
  if (!s) return { points: [] };
  const points = [];
  for (const piece of s.split(/[;\n]/)) {
    const q = piece.trim(); if (!q) continue;
    const m = /^([+-]?[\d.]+(?:e[+-]?\d+)?)\s*[:,]\s*([+-]?[\d.]+(?:e[+-]?\d+)?)$/i.exec(q);
    if (!m) return { error: q.slice(0, 30) };
    points.push([Number(m[1]), Number(m[2])]);
  }
  for (let i = 1; i < points.length; i++) if (points[i][0] < points[i - 1][0]) return { error: String(points[i][0]), order: true };
  return { points };
}
export const tableText = (points) => (points || []).map(([t, v]) => String(Number(t.toPrecision(10))) + ':' + String(Number(v.toPrecision(10)))).join(';');
const cleanId = (s) => String(s ?? '').replace(/[^A-Za-z0-9_-]/g, '').slice(0, 24);
/** "density=870;airFraction=0.005" -> object (only finite numbers and the two words the engine knows) */
export function parseMediumOpt(text) {
  const o = {};
  for (const piece of String(text ?? '').split(';')) {
    const i = piece.indexOf('='); if (i < 1) continue;
    const k = piece.slice(0, i).trim(), v = piece.slice(i + 1).trim();
    if (!/^[A-Za-z][A-Za-z0-9]{0,24}$/.test(k)) continue;
    if (k === 'thermal') { if (v === 'isothermal' || v === 'polytropic') o[k] = v; continue; }
    const n = Number(v); if (v !== '' && Number.isFinite(n)) o[k] = n;
  }
  return o;
}
export const mediumOptText = (o) => Object.entries(o || {}).map(([k, v]) => k + '=' + v).join(';');

// ------------------------------------------------------------------------------------------------ the circuit
export const DEFAULT_RUN = { tEnd: 3, maxStep: 0.002 };
/**
 * Build the neutral circuit description (format cadcraft-fluidpower, version 1) the drawing makes.
 * -> { circuit, problems: [{ code, severity, vars, about }], notes: [{ code, vars }], info: { entityOfPart: Map id -> entity id, linesOfNet: Map net -> [entity ids], partOfEntity, netOfEntity, ... } }
 * A part with no tag takes the next free one for its prefix (in this reading only; the drawing is not changed).
 */
export function readCircuit(src, { PARTS, FORMAT = 'cadcraft-fluidpower', VERSION = 1 } = {}) {
  const sc = scanDrawing(src, PARTS), problems = sc.problems.map((p) => ({ ...p, severity: 'warning' })), notes = [];
  const used = new Set(), tagOf = new Map();
  const ent = (id) => [{ kind: 'entity', id: String(id) }];
  for (const p of sc.parts) {   // tags typed on the drawing first
    const t = cleanId(p.attrs.TAG);
    if (t && !used.has(t)) { used.add(t); tagOf.set(p, t); }
    else if (t) problems.push({ code: 'read.duptag', severity: 'error', vars: { tag: t }, about: ent(p.id) });
  }
  for (const p of sc.parts) {
    if (tagOf.has(p)) continue;
    const pre = PREFIX[p.type] || 'X';
    for (let n = 1; ; n++) if (!used.has(pre + n)) { used.add(pre + n); tagOf.set(p, pre + n); break; }
    notes.push({ code: 'read.autotag', vars: { tag: tagOf.get(p), part: p.type } });
  }
  const medKinds = new Set(sc.parts.map((p) => (PARTS[p.type].media.length === 1 ? PARTS[p.type].media[0] : null)).filter(Boolean));
  const set = sc.settings ? sc.settings.attrs : {};
  let kind = String(set.MEDIUM || '').toLowerCase();
  if (kind !== 'oil' && kind !== 'air') kind = medKinds.has('air') && !medKinds.has('oil') ? 'air' : 'oil';
  const num = (s, d) => { const v = Number(String(s ?? '').trim()); return String(s ?? '').trim() !== '' && Number.isFinite(v) ? v : d; };
  const run = { tEnd: num(set.TEND, DEFAULT_RUN.tEnd), maxStep: num(set.MAXSTEP, DEFAULT_RUN.maxStep) };
  if (String(set.INIT) === 'steady') run.init = 'steady';
  const circuit = { format: FORMAT, version: VERSION, medium: { kind, ...parseMediumOpt(set.MEDIUMOPT) }, parts: [], nets: [], inputs: [], loads: [], run };
  const entityOfPart = new Map(), partOfEntity = new Map();
  for (const p of sc.parts) {
    const def = PARTS[p.type], id = tagOf.get(p), params = {};
    for (const spec of def.params) {
      if (spec.media && !spec.media.includes(kind)) continue;
      const raw = p.attrs[attTag(spec.name)];
      if (raw === undefined || String(raw).trim() === '') continue;
      if (spec.type === 'enum') { params[spec.name] = String(raw).trim().toLowerCase(); continue; }
      const v = Number(String(raw).trim().replace(',', '.'));
      if (!Number.isFinite(v)) { problems.push({ code: 'read.value', severity: 'warning', vars: { tag: id, param: spec.name, value: String(raw).slice(0, 20) }, about: ent(p.id) }); continue; }
      params[spec.name] = v;
    }
    if (p.mirrored) problems.push({ code: 'read.mirrored', severity: 'warning', vars: { tag: id }, about: ent(p.id) });
    circuit.parts.push({ id, type: p.type, params, ports: def.ports.map((q) => q.name) });
    entityOfPart.set(id, p.id); partOfEntity.set(p.id, id);
    // the valve command table and the actuator load
    const sched = p.attrs[SCHED];
    if (sched !== undefined && String(sched).trim() !== '') {
      const tb = parseTable(sched), sig = def.signals.find((s) => s.unit === '1');
      if (tb.error !== undefined) problems.push({ code: tb.order ? 'read.tableorder' : 'read.table', severity: 'error', vars: { tag: id, at: tb.error }, about: ent(p.id) });
      else if (tb.points.length && sig) circuit.inputs.push({ part: id, signal: sig.name, points: tb.points });
    }
    const loadMass = p.type.startsWith('cylinder') ? num(p.attrs[LOAD_MASS], 0) : p.type === 'motor' ? num(p.attrs[LOAD_INERTIA], 0) : 0;
    const tabText = p.type.startsWith('cylinder') ? p.attrs[LOAD_FORCE] : p.type === 'motor' ? p.attrs[LOAD_TORQUE] : '';
    const tab = parseTable(tabText);
    if (tab.error !== undefined) problems.push({ code: tab.order ? 'read.tableorder' : 'read.table', severity: 'error', vars: { tag: id, at: tab.error }, about: ent(p.id) });
    else if (loadMass || tab.points.length) {
      const l = { part: id };
      if (p.type.startsWith('cylinder')) { if (loadMass) l.mass = loadMass; if (tab.points.length) l.force = tab.points; }
      else { if (loadMass) l.inertia = loadMass; if (tab.points.length) l.torque = tab.points; }
      circuit.loads.push(l);
    }
  }
  // nets
  const cn = connectivity(sc);
  const idOfPart = new Map(sc.parts.map((p) => [p, tagOf.get(p)]));
  const groups = [...cn.groups.values()].map((g) => ({ ...g, orig: g, refs: g.ports.map((x) => idOfPart.get(x.part) + '.' + x.port.name).sort() })).filter((g) => g.refs.length > 0);
  groups.sort((a, b) => (a.refs[0] < b.refs[0] ? -1 : a.refs[0] > b.refs[0] ? 1 : 0));
  const nameUsed = new Set(), linesOfNet = new Map(), netOfEntity = new Map(), netOfRef = new Map();
  const named = new Map();
  for (const nm of sc.names) {   // a net name tag: the net it sits on
    const label = cleanId(nm.name);
    if (!label) { problems.push({ code: 'read.emptyname', severity: 'warning', vars: {}, about: ent(nm.id) }); continue; }
    const g = groupAt(sc, cn, nm.at);
    if (!g) { problems.push({ code: 'read.nameloose', severity: 'warning', vars: { name: label }, about: ent(nm.id) }); continue; }
    if (named.has(g)) { problems.push({ code: 'read.namedtwice', severity: 'warning', vars: { name: label, first: named.get(g) }, about: ent(nm.id) }); continue; }
    named.set(g, label);
  }
  for (const label of named.values()) nameUsed.add(label);
  let seq = 0;
  for (const g of groups) {
    if (g.refs.length < 2) {
      for (const w of g.lines) netOfEntity.set(w.id, null);
      continue;   // one port alone: the engine says which port is not connected
    }
    let id = named.get(g.orig);
    if (!id) { do { id = 'N' + (++seq); } while (nameUsed.has(id)); nameUsed.add(id); }
    circuit.nets.push({ id, ports: g.refs });
    linesOfNet.set(id, g.lines.map((w) => w.id));
    for (const w of g.lines) netOfEntity.set(w.id, id);
    for (const r of g.refs) netOfRef.set(r, id);
    const doms = new Set(g.ports.map((x) => PARTS[x.part.type].ports.find((q) => q.name === x.port.name)?.domain));
    if (doms.size > 1) problems.push({ code: 'read.domain', severity: 'error', vars: { net: id, ports: g.refs.join(', ') }, about: g.ports.map((x) => ent(x.part.id)[0]) });
    else if (doms.has('shaft')) notes.push({ code: 'read.shaft', vars: { net: id, ports: g.refs.join(', ') } });
  }
  for (const w of sc.lines) if (!netOfEntity.has(w.id)) netOfEntity.set(w.id, null);
  const loose = sc.lines.filter((w) => netOfEntity.get(w.id) === null);
  for (const w of loose) problems.push({ code: 'read.looseline', severity: 'warning', vars: {}, about: ent(w.id) });
  return { circuit, problems, notes, info: { parts: sc.parts.length, lines: sc.lines.length, nets: circuit.nets.length, entityOfPart, partOfEntity, linesOfNet, netOfEntity, netOfRef, junctions: cn.junctions.length, scan: sc, medium: kind } };
}
export { SETTINGS_TAGS };
