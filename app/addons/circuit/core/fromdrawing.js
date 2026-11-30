/* SPDX-License-Identifier: Apache-2.0 */
/**
 * fromdrawing.js — read the circuit on the main drawing (0.12 CL.8). DOM-free; never edits the drawing.
 *
 *   scanDrawing(src)      → { parts, wires, names }            what is on the drawing (block scheme: drawblocks.js)
 *   connectivity(scan)    → { find, groups, junctions }        what touches what
 *   readSheet(src, opts)  → { sheet, problems, info }          the in-memory sheet (core/sheet.js) the solver reads
 *
 * `src` is a CadCraft Doc (its current space is read) or a plain { map: Map|Array of entities, blocks: Map name → block }.
 * What connects (the same rules Electrical uses for its wires, written here for the circuit's own layers):
 *   - a wire's end on another wire's end                       → connected (two ends = a corner, three or more = a junction)
 *   - a wire's end on another wire's middle                    → connected (a T junction)
 *   - a wire's end, or a wire passing, on a part's pin         → connected to that pin
 *   - two pins at one point                                    → connected (touching pins; a junction part on a pin)
 *   - two wires crossing with no end there                     → NOT connected (a crossing)
 * Every pin of a part is found by the part library (parts.js) and the insert's matrix, so a moved, rotated, mirrored or scaled part
 * has its pins where its geometry says. The sheet comes out with one wire per extra pin of a net (a chain), a symbol per part insert
 * (tag, typed values, rotation, position), and a net name where a CR_NETNAME insert sits on a wire or pin.
 * A drawing is untrusted input: types come only from the part library, values are strings cut to the sheet's limit.
 */
import * as S from './sheet.js';
import { PARTS, hasPart, defaults, prefixOf } from './parts.js';
import { readMeta, insertM, applyM, attTag, isWireLayer, PICK_TAGS } from './drawblocks.js';

export const TOL = 0.25;   // drawing units (the grid is 20)
const HALF_PI = Math.PI / 2;

const d2 = (a, b) => (a.x - b.x) ** 2 + (a.y - b.y) ** 2;
export function segDist2(p, a, b) {
  const dx = b.x - a.x, dy = b.y - a.y, l2 = dx * dx + dy * dy;
  let u = l2 ? ((p.x - a.x) * dx + (p.y - a.y) * dy) / l2 : 0;
  u = Math.max(0, Math.min(1, u));
  const q = { x: a.x + u * dx, y: a.y + u * dy };
  return { d2: d2(p, q), u, q };
}

/** The entities and blocks of a source. */
function open(src) {
  const map = src?.map ?? src?.space ?? src?.entities ?? src?.model;
  const ents = map instanceof Map ? [...map.values()] : Array.isArray(map) ? map : [];
  return { ents, blocks: src?.blocks instanceof Map ? src.blocks : new Map() };
}

/** The wire points of a line or polyline (bulges are read as straight: connections only need the ends). */
export function wirePoints(e) {
  if (e.type === 'line') return [{ x: e.x1, y: e.y1 }, { x: e.x2, y: e.y2 }];
  if (e.type === 'poly' && Array.isArray(e.pts) && e.pts.length >= 2) {
    const pts = e.pts.map((p) => ({ x: p.x, y: p.y }));
    if (e.closed) pts.push({ ...pts[0] });
    return pts;
  }
  return null;
}

/** Rotation in quarter turns clockwise on the sheet from an insert's rotation (radians counter-clockwise in the drawing). */
export const quarterTurns = (rot) => ((Math.round(-(rot || 0) / HALF_PI) % 4) + 4) % 4;

/** What is on the drawing: parts (with their pins in world coordinates), wires, net names. */
export function scanDrawing(src) {
  const { ents, blocks } = open(src);
  const out = { parts: [], wires: [], names: [], problems: [] };
  for (const e of ents) {
    if (e.type === 'insert') {
      const meta = readMeta(blocks.get(e.block));
      if (!meta) continue;
      const a = e.attrs || {};
      if (meta.role === 'netname') { out.names.push({ id: e.id, e, at: { x: e.x, y: e.y }, name: String(a.NET ?? '') }); continue; }
      if (meta.role !== 'part') continue;
      if (!hasPart(meta.part)) { out.problems.push({ key: 'circuit.draw.unknownpart', vars: { part: String(meta.part).slice(0, 20) } }); continue; }
      const m = insertM(e, blocks.get(e.block));
      // the pins are the library's: the block's own list is only what other programs can read
      const pins = PARTS[meta.part].pins.map((p) => ({ id: p.id, ...applyM(m, p.x, -p.y) }));
      out.parts.push({ id: e.id, e, type: meta.part, pins, attrs: a, mirrored: (e.sx ?? 1) * (e.sy ?? 1) < 0 });
    } else if ((e.type === 'line' || e.type === 'poly') && isWireLayer(e.layer)) {
      const pts = wirePoints(e);
      if (pts) out.wires.push({ id: e.id, e, pts, layer: e.layer });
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
    if ((x1 - x0 + 1) * (y1 - y0 + 1) > 1e6) return;   // a runaway coordinate is never indexed
    for (let i = x0; i <= x1; i++) for (let j = y0; j <= y1; j++) { const k = i + ',' + j; let l = this.m.get(k); if (!l) this.m.set(k, (l = [])); l.push(v); }
  }
  at(p) { return this.m.get(Math.floor(p.x / this.cell) + ',' + Math.floor(p.y / this.cell)) || []; }
}

export const pinKey = (part, pin) => 'p:' + part.id + '.' + pin.id;
export const wireKey = (w) => 'w:' + w.id;

/**
 * Who touches whom. `ignorePart(part)` leaves a part's pins out (the junction keeper asks without its own auto junctions).
 * → { find(key), groups: Map root → { pins: [{part, pin}], wires: [wire] }, junctions: [{x, y, ends, through}] }
 * `junctions` are the points where a wire end meets two or more other wire ends, or the middle of another wire, with no pin there.
 */
export function connectivity(sc, { tol = TOL, ignorePart = null } = {}) {
  const dsu = new DSU(), tol2 = tol * tol, cell = Math.max(tol * 20, 1);
  const ends = new Grid(cell), pins = new Grid(cell), sg = new SegGrid(20);
  const parts = ignorePart ? sc.parts.filter((p) => !ignorePart(p)) : sc.parts;
  for (const p of sc.parts) for (const pin of p.pins) dsu.find(pinKey(p, pin));
  for (const p of parts) for (const pin of p.pins) pins.add(pin, { p, pin });
  const segsOf = (w) => { const o = []; for (let i = 0; i + 1 < w.pts.length; i++) o.push([w.pts[i], w.pts[i + 1]]); return o; };
  for (const w of sc.wires) {
    dsu.find(wireKey(w));
    ends.add(w.pts[0], { w, i: 0 }); ends.add(w.pts[w.pts.length - 1], { w, i: 1 });
    const ss = segsOf(w);
    ss.forEach(([a, b], k) => sg.add(a, b, { w, k, a, b, last: ss.length - 1 }, tol));
  }
  for (const p of parts) for (const pin of p.pins) for (const o of pins.near(pin, tol)) if (o.p !== p) dsu.union(pinKey(p, pin), pinKey(o.p, o.pin));   // pins that touch connect
  const candidates = new Map();   // junction candidates by rounded point
  for (const w of sc.wires) {
    for (const [i, p] of [[0, w.pts[0]], [1, w.pts[w.pts.length - 1]]]) {
      for (const o of ends.near(p, tol)) if (o.w !== w || o.i !== i) dsu.union(wireKey(w), wireKey(o.w));
      for (const { p: part, pin } of pins.near(p, tol)) dsu.union(wireKey(w), pinKey(part, pin));
      const through = new Set();
      for (const { w: o, k, a, b, last } of sg.at(p)) {
        if (through.has(o) || segDist2(p, a, b).d2 > tol2) continue;
        if ((k === 0 && d2(p, a) <= tol2) || (k === last && d2(p, b) <= tol2)) continue;   // that wire's own end: counted as an end
        if (o === w && ((i === 0 && k === 0) || (i === 1 && k === last))) continue;
        through.add(o);
        dsu.union(wireKey(w), wireKey(o));
      }
      const key = Math.round(p.x / tol) + ',' + Math.round(p.y / tol);
      let c = candidates.get(key);
      if (!c) candidates.set(key, (c = { x: p.x, y: p.y, ends: new Set(), through: new Set() }));
      c.ends.add(w.id + ':' + i);
      for (const o of through) c.through.add(o.id);
    }
  }
  // a pin that a wire passes through (not at its end)
  for (const part of parts) for (const pin of part.pins) {
    const hit = new Set();
    for (const { w, k, a, b, last } of sg.at(pin)) {
      if (hit.has(w)) continue;
      if (segDist2(pin, a, b).d2 <= tol2 && !(k === 0 && d2(pin, a) <= tol2) && !(k === last && d2(pin, b) <= tol2)) hit.add(w);
    }
    for (const w of hit) dsu.union(wireKey(w), pinKey(part, pin));
  }
  const junctions = [];
  for (const c of candidates.values()) {
    if (c.ends.size + 2 * c.through.size < 3) continue;
    if (pins.near(c, tol).length) continue;
    junctions.push({ x: c.x, y: c.y, ends: c.ends.size, through: c.through.size });
  }
  const groups = new Map();
  const g = (root) => { let x = groups.get(root); if (!x) groups.set(root, (x = { pins: [], wires: [] })); return x; };
  for (const w of sc.wires) g(dsu.find(wireKey(w))).wires.push(w);
  for (const p of sc.parts) for (const pin of p.pins) g(dsu.find(pinKey(p, pin))).pins.push({ part: p, pin });
  return { find: (k) => dsu.find(k), groups, junctions };
}

// ------------------------------------------------------------------------------------------------ the sheet
const cleanText = (v) => String(v ?? '').replace(/[\u0000-\u001f]/g, ' ').slice(0, S.LIMITS.text);

/**
 * Build the sheet the drawing's circuit makes. opts: { name }.
 * → { sheet, problems: [{key, vars}], info: { symOfEntity: Map entity id → sheet symbol id, nets, parts, wires } }
 * A part with no tag takes the next free one for its prefix (in this reading only; the drawing is not changed).
 */
export function readSheet(src, { name = '' } = {}) {
  const sc = scanDrawing(src), problems = [...sc.problems];
  const sheet = S.newSheet(name);
  const symOfEntity = new Map(), symOfPart = new Map();
  // tags typed on the drawing first, so a blank one never takes a tag another part has
  for (const p of sc.parts) {
    const pick = {};
    const vals = defaults(p.type);
    for (const k of Object.keys(vals)) { const v = p.attrs[attTag(k)]; if (typeof v === 'string' || typeof v === 'number') vals[k] = cleanText(v); }
    for (const k of PICK_TAGS) { const v = p.attrs[k]; if (typeof v === 'string' && v !== '') pick[k.toLowerCase()] = cleanText(v); }
    p.values = { ...vals, ...pick };
    p.tag = prefixOf(p.type) ? String(p.attrs.TAG ?? '').replace(/\s+/g, '').slice(0, 20) : '';
  }
  const seen = new Set();
  for (const p of sc.parts) {
    if (!prefixOf(p.type)) continue;
    if (!p.tag || seen.has(p.tag)) { if (p.tag) problems.push({ key: 'circuit.draw.duptag', vars: { tag: p.tag } }); p.tag = ''; }
    else seen.add(p.tag);
  }
  for (const p of sc.parts) {
    if (prefixOf(p.type) && !p.tag) {
      const pre = prefixOf(p.type);
      for (let n = 1; ; n++) if (!seen.has(pre + n)) { p.tag = pre + n; seen.add(p.tag); break; }
    }
    if (p.mirrored) problems.push({ key: 'circuit.draw.mirrored', vars: { tag: p.tag || p.type } });
    const sym = sheet.addSymbol({ tag: p.tag, type: p.type, pins: S.pinsOf(p.type), attrs: { x: S.snap(p.e.x), y: S.snap(-p.e.y), rot: quarterTurns(p.e.rot), ...p.values } });
    if (!sym) continue;
    symOfEntity.set(p.id, sym.id); symOfPart.set(p, sym);
  }
  const cn = connectivity(sc);
  const symPin = (p, pin) => symOfPart.get(p).id + '.' + pin.id;
  let wires = 0;
  for (const grp of cn.groups.values()) {
    const refs = grp.pins.filter((x) => symOfPart.has(x.part)).map((x) => symPin(x.part, x.pin));
    for (let i = 1; i < refs.length; i++) if (S.connect(sheet, refs[0], refs[i])) wires++;
  }
  // net names: the pin of the net nearest the name's base point
  let named = 0;
  for (const nm of sc.names) {
    const label = String(nm.name ?? '').replace(/[^\w$.+-]/g, '').slice(0, 24);
    if (!label) { problems.push({ key: 'circuit.draw.emptyname', vars: {} }); continue; }
    const grp = groupAt(sc, cn, nm.at);
    const best = grp && grp.pins.filter((x) => symOfPart.has(x.part)).sort((a, b) => d2(a.pin, nm.at) - d2(b.pin, nm.at))[0];
    if (!best) { problems.push({ key: 'circuit.draw.nameloose', vars: { name: label } }); continue; }
    S.setNetName(sheet, symPin(best.part, best.pin), label); named++;
  }
  const seq = sheet.symbols.map((s) => /^S(\d+)$/.exec(s.id)).filter(Boolean).map((m) => +m[1]);
  sheet._seq = Math.max(sheet._seq, ...seq, 0);
  return { sheet, problems, info: { symOfEntity, parts: sc.parts.length, wires, names: named, nets: cn.groups.size, junctions: cn.junctions.length } };
}

/** The connected group a point lies on: a pin, a wire end or a wire's middle. */
function groupAt(sc, cn, p, tol = TOL) {
  for (const part of sc.parts) for (const pin of part.pins) if (d2(pin, p) <= tol * tol) return cn.groups.get(cn.find(pinKey(part, pin)));
  for (const w of sc.wires) for (let i = 0; i + 1 < w.pts.length; i++) if (segDist2(p, w.pts[i], w.pts[i + 1]).d2 <= tol * tol) return cn.groups.get(cn.find(wireKey(w)));
  return null;
}
