/* SPDX-License-Identifier: Apache-2.0 */
/**
 * livedrawing.js — Live mode on the MAIN drawing, the data half (0.12 CL.11). DOM-free; never edits the drawing.
 *
 *   readLiveModel(src)               → { sheet, read, scan, cn, parts, wires, ... }   the circuit on the drawing, plus the geometry the overlay needs
 *   createLiveDrawing(src, opts)     → { ok:false, problems } | a session (below)
 *
 * The solver is the add-on's own live engine (core/live.js, unchanged): the sheet it is fed is the one core/fromdrawing.js reads from the drawing, so a
 * live run of a drawing and a live run of the sheet it was drawn from take the same steps (the Node test compares them to 1e-12).
 *
 * What a session adds on top of createLive():
 *   - per DRAWN wire (an entity on a CR-WIRE layer): the colour of its net's voltage, and per drawn segment the current through it, signed from the
 *     segment's first point to its second. The sheet's own wires are chains between pins and do not match the drawn ones, so the currents are found on the
 *     drawing's own wire graph: vertices are wire ends, bends, pins and the points where an end or a pin lies on another wire's middle; Kirchhoff on a spanning
 *     tree of each connected piece with the pin currents as the sources, summed from the leaves (the same method as live.js wireFlows, on the drawn graph).
 *   - per part: the entity, its screen-independent box, its state (lamp, LED, seven-segment, buzzer, relay, fuse) and its controls (a switch or push button,
 *     a number that can be turned), keyed by the part's ENTITY id.
 *   - changes made while it runs (a switch flipped, a value turned) live in the session's own sheet only. changes() lists the ones that differ from the drawing;
 *     the caller decides whether they are written back (the overlay does it only when the person says keep). The drawing is never touched here.
 */
import * as S from './sheet.js';
import { PARTS } from './parts.js';
import { parseValue } from '../lib/em/index.js';
import { eng } from './charts.js';
import { createLive, controlsOf, valueToFrac, fracToValue, fmtSpice, structureKey } from './live.js';
import { scanDrawing, connectivity, readSheet, pinKey, wireKey, segDist2, TOL } from './fromdrawing.js';
import { insertM, applyM, attTag } from './drawblocks.js';

const GREY = '#9ca3af';

/** The box of a part in drawing coordinates, from its block's own geometry through the insert's matrix; its pins when the block has none. */
export function partBox(e, blk, pins) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  const add = (p) => { if (p.x < x0) x0 = p.x; if (p.y < y0) y0 = p.y; if (p.x > x1) x1 = p.x; if (p.y > y1) y1 = p.y; };
  if (blk && Array.isArray(blk.entities)) {
    const m = insertM(e, blk);
    for (const g of blk.entities) {
      if (g.type === 'line') { add(applyM(m, g.x1, g.y1)); add(applyM(m, g.x2, g.y2)); }
      else if (g.type === 'poly' && Array.isArray(g.pts)) for (const q of g.pts) add(applyM(m, q.x, q.y));
      else if ((g.type === 'circle' || g.type === 'arc') && Number.isFinite(g.r)) for (const [dx, dy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) add(applyM(m, g.cx + dx * g.r, g.cy + dy * g.r));
    }
  }
  for (const p of pins) add(p);
  if (!(x1 >= x0)) return { x0: e.x - 10, y0: e.y - 10, x1: e.x + 10, y1: e.y + 10 };
  return { x0, y0, x1, y1 };
}

/** The circuit on the drawing and the geometry around it. `src` = a Doc, or { map, blocks }. */
export function readLiveModel(src) {
  const read = readSheet(src, { name: '' });
  const scan = scanDrawing(src), cn = connectivity(scan);
  const blocks = src.blocks instanceof Map ? src.blocks : new Map();
  const symOfEntity = read.info.symOfEntity;
  const parts = [];
  for (const p of scan.parts) {
    const symId = symOfEntity.get(p.id); if (!symId) continue;
    const blk = blocks.get(p.e.block);
    parts.push({ id: p.id, e: p.e, type: p.type, symId, pins: p.pins, block: blk, box: partBox(p.e, blk, p.pins), tag: read.sheet.symbol(symId)?.tag || '' });
  }
  // ---- the drawn wire graph, for the currents
  const cell = 20, vg = new Map(), verts = [];
  const vkey = (x, y) => Math.floor(x / cell) + ',' + Math.floor(y / cell);
  const vertex = (p) => {
    const cx = Math.floor(p.x / cell), cy = Math.floor(p.y / cell);
    for (let i = cx - 1; i <= cx + 1; i++) for (let j = cy - 1; j <= cy + 1; j++) for (const v of vg.get(i + ',' + j) || []) if ((v.x - p.x) ** 2 + (v.y - p.y) ** 2 <= TOL * TOL) return v;
    const v = { x: p.x, y: p.y, i: verts.length, pins: [] };
    verts.push(v); const k = vkey(p.x, p.y); let l = vg.get(k); if (!l) vg.set(k, (l = [])); l.push(v);
    return v;
  };
  for (const w of scan.wires) for (const p of w.pts) vertex(p);
  const pinVert = new Map();   // 'symId.pinId' → vertex
  for (const part of parts) for (const pin of part.pins) { const v = vertex(pin); const ref = part.symId + '.' + pin.id; v.pins.push(ref); pinVert.set(ref, v); }
  const edges = [];            // { a, b (vertex), wire (entity id), seg: index }
  const wireSegs = new Map();  // wire entity id → [edge index]
  const vertsNear = (a, b) => {   // vertices on the open segment a-b
    const out = [], x0 = Math.min(a.x, b.x) - TOL, x1 = Math.max(a.x, b.x) + TOL, y0 = Math.min(a.y, b.y) - TOL, y1 = Math.max(a.y, b.y) + TOL;
    const cx0 = Math.floor(x0 / cell), cx1 = Math.floor(x1 / cell), cy0 = Math.floor(y0 / cell), cy1 = Math.floor(y1 / cell);
    if ((cx1 - cx0 + 1) * (cy1 - cy0 + 1) > 4e4) return out;
    for (let i = cx0; i <= cx1; i++) for (let j = cy0; j <= cy1; j++) for (const v of vg.get(i + ',' + j) || []) {
      const r = segDist2(v, a, b);
      if (r.d2 <= TOL * TOL && r.u > 0 && r.u < 1 && (v.x - a.x) ** 2 + (v.y - a.y) ** 2 > TOL * TOL && (v.x - b.x) ** 2 + (v.y - b.y) ** 2 > TOL * TOL) out.push({ v, u: r.u });
    }
    return out.sort((p, q) => p.u - q.u);
  };
  for (const w of scan.wires) {
    const list = [];
    for (let i = 0; i + 1 < w.pts.length; i++) {
      const a = vertex(w.pts[i]), b = vertex(w.pts[i + 1]);
      list.push(a);
      for (const { v } of vertsNear(a, b)) list.push(v);
      if (i + 2 === w.pts.length) list.push(b);
    }
    const mine = [];
    for (let i = 0; i + 1 < list.length; i++) {
      if (list[i] === list[i + 1]) continue;
      mine.push(edges.length); edges.push({ a: list[i], b: list[i + 1], wire: w.id, seg: mine.length - 1 });
    }
    wireSegs.set(w.id, mine);
  }
  // spanning trees (ground pins first), computed once: the order and each vertex's parent edge
  const adj = verts.map(() => []);
  edges.forEach((ed, k) => { adj[ed.a.i].push({ to: ed.b.i, k }); adj[ed.b.i].push({ to: ed.a.i, k }); });
  const isGround = (v) => v.pins.some((r) => read.sheet.symbol(r.slice(0, r.lastIndexOf('.')))?.type === 'GND');
  const seen = new Uint8Array(verts.length), trees = [];
  const starts = verts.filter((v) => adj[v.i].length).sort((p, q) => (isGround(q) ? 1 : 0) - (isGround(p) ? 1 : 0));
  for (const r of starts) {
    if (seen[r.i]) continue;
    const order = [r.i], parent = new Map([[r.i, null]]); seen[r.i] = 1;
    for (let q = 0; q < order.length; q++) for (const { to, k } of adj[order[q]]) if (!seen[to]) { seen[to] = 1; parent.set(to, { u: order[q], k }); order.push(to); }
    trees.push({ order, parent });
  }
  return { sheet: read.sheet, read, scan, cn, parts, wires: scan.wires, symOfEntity, verts, edges, wireSegs, trees, pinVert, src };
}

/** The current in each drawn segment: Map edge index → amperes, from the edge's `a` vertex to its `b`. pinI = the session's pin currents (into the part). */
function edgeFlows(model, pinI) {
  const flow = new Float64Array(model.edges.length);
  const sum = new Float64Array(model.verts.length);
  for (const v of model.verts) { let s = 0; for (const r of v.pins) s -= pinI.get(r) || 0; sum[v.i] = s; }
  for (const { order, parent } of model.trees) {
    for (let q = order.length - 1; q > 0; q--) {
      const r = order[q], { u, k } = parent.get(r), f = sum[r];   // f runs from r to its parent u
      flow[k] = model.edges[k].a.i === r ? f : -f;
      sum[u] += f;
    }
  }
  return flow;
}

/**
 * A live session on the drawing. opts: { dt, overrides: Map('entityId|key' → text) — changes to put back after a restart }.
 *   sim              the add-on's live session (t, dt, steps, step(), advance(s), setStep, tau, failed, net ...)
 *   model            readLiveModel's result
 *   frame()          → { t, f (live.js frame), wires: Map(entity id → { color, node, volts, segs: [{ x1, y1, x2, y2, flow }] }), ind: Map(entity id → state) }
 *   controls()       → [{ id (entity), key, kind, momentary, frac, text, ... }]
 *   set(id, key, text) → 'ok' | 'rebuild' | 'locked';  toggle(id, key);  knob(id, key, frac)
 *   changes()        → [{ id, key, from, to }]  every control whose value now differs from the drawing
 *   hoverRows(kind, id, frame)  → [{ key, vars }]
 */
export function createLiveDrawing(src, opts = {}) {
  const model = readLiveModel(src), sheet = model.sheet;
  if (!sheet.symbols.length) return { ok: false, problems: [{ key: 'circuit.live.draw.empty', vars: {} }] };
  const entOf = new Map(), idOf = new Map(); for (const [ent, sym] of model.symOfEntity) { entOf.set(sym, ent); idOf.set(String(ent), ent); }
  const base = new Map(), over = new Map();
  for (const c of controlsOf(sheet)) base.set(String(entOf.get(c.sym)) + '|' + c.key, String(c.value));
  // changes made before a restart are put back, unless the drawing's own value for that control has changed since (the drawing wins)
  for (const [k, text] of opts.overrides || []) {
    if (opts.oldBase && opts.oldBase.get(k) !== base.get(k)) continue;
    const [ent, key] = k.split('|'), sym = model.symOfEntity.get(idOf.get(ent));
    if (sym && S.setValue(sheet, sym, key, text)) over.set(k, text);
  }
  const sim = createLive(sheet, { dt: opts.dt > 0 ? opts.dt : undefined });
  if (!sim.ok) return { ok: false, problems: [...sim.problems], read: model.read.problems };
  // the node of each connected group (wires and pins that touch)
  const nodeOfRoot = new Map();
  for (const [root, g] of model.cn.groups) {
    for (const { part, pin } of g.pins) {
      const sym = model.symOfEntity.get(part.id); if (!sym) continue;
      const n = sim.nodeOfPin(sym + '.' + pin.id); if (n !== undefined) { nodeOfRoot.set(root, n); break; }
    }
  }
  const nameOf = (node) => (node === '0' ? '0' : (sim.net.nets.find((q) => q.node === node) || {}).name || node);
  const scales = new Map();
  const s = {
    ok: true, sim, model, base, overrides: over, skey: structureKey(sheet),
    nodeOfWire(w) { return nodeOfRoot.get(model.cn.find(wireKey(w))); },
    frame() {
      const f = sim.frame(), flow = edgeFlows(model, f.pinI), wires = new Map(), ind = new Map();
      for (const w of model.wires) {
        const node = s.nodeOfWire(w), volts = node === undefined ? NaN : (f.nodeV.get(node) ?? 0);
        const segs = (model.wireSegs.get(w.id) || []).map((k) => { const ed = model.edges[k]; return { x1: ed.a.x, y1: ed.a.y, x2: ed.b.x, y2: ed.b.y, flow: flow[k] }; });
        wires.set(w.id, { color: node === undefined ? GREY : sim.colorOf(volts, f), node, volts, segs });
      }
      for (const [sym, st] of f.ind) { const ent = entOf.get(sym); if (ent !== undefined) ind.set(ent, st); }
      return { t: f.t, f, wires, ind };
    },
    controls() {
      const out = [];
      for (const c of controlsOf(sheet)) {
        const id = entOf.get(c.sym); if (id === undefined) continue;
        if (c.kind === 'bool') { out.push({ ...c, id, frac: c.value === 'yes' ? 1 : 0 }); continue; }
        // the range of a knob is fixed when it is first seen (live.js scaleFor builds it around the value NOW, so a drag would run away with it); it only widens
        const k = id + '|' + c.key; let sc = scales.get(k);
        if (!sc) { sc = { min: c.min, max: c.max, log: c.log }; scales.set(k, sc); }
        const v = parseValue(c.value);
        if (Number.isFinite(v)) { if (v < sc.min) sc.min = sc.log ? v : v - Math.abs(sc.max - sc.min) * 0.1; if (v > sc.max) sc.max = sc.log ? v : v + Math.abs(sc.max - sc.min) * 0.1; }
        const cc = { ...c, ...sc };
        out.push({ ...cc, id, frac: Number.isFinite(v) ? valueToFrac(cc, v) : 0.5, text: eng(v, c.unit) });
      }
      return out;
    },
    set(id, key, text) {
      const sym = model.symOfEntity.get(id); if (!sym) return 'ok';
      text = String(text);
      if (!S.setValue(sheet, sym, key, text)) return 'ok';
      over.set(String(id) + '|' + key, text);
      return sim.setParam(sym, key, text);
    },
    toggle(id, key) { const sym = model.symOfEntity.get(id), cur = String(sheet.symbol(sym)?.attrs[key] ?? ''); return s.set(id, key, cur === 'yes' ? 'no' : 'yes'); },
    knob(id, key, frac) { const c = s.controls().find((q) => q.id === id && q.key === key); return c ? s.set(id, key, fmtSpice(fracToValue(c, frac))) : 'ok'; },
    changes() {
      const out = [];
      for (const [k, to] of over) { const from = base.get(k); if (from !== undefined && from !== to) { const [id, key] = k.split('|'); out.push({ id: idOf.get(id), key, from, to }); } }
      return out;
    },
    hoverRows(kind, id, fr) {
      if (kind === 'part') { const sym = model.symOfEntity.get(id); return sym ? sim.readings(sym, fr.f) : []; }
      const w = fr.wires.get(id); if (!w) return [];
      const rows = [];
      if (w.node !== undefined) rows.push({ key: 'circuit.live.net', vars: { net: nameOf(w.node), v: eng(w.volts, 'V') } });
      rows.push({ key: 'circuit.live.wirecur', vars: { i: eng(Math.max(0, ...w.segs.map((q) => Math.abs(q.flow))), 'A') } });
      return rows;
    },
  };
  return s;
}

/** The value the drawing holds for a control, as written on the block: attribute names are the parameter key in capitals. */
export const attrKeyOf = attTag;
export { PARTS };
