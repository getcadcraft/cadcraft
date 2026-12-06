/* SPDX-License-Identifier: Apache-2.0 */
/**
 * liveframe.js: what the Live view of a result draws at one time (FX.760). DOM-free: the page paints it over the canvas (ui/live.js) and the Node test reads it.
 *   buildModel(read, PARTS, circuit)        -> a static description of the drawing for Live: lines with their nets, valves, cylinders, ports with flow
 *   frameAt(model, result, t, { pMax })     -> { t, pMax, lines: [{ id, pts, net, p, level }], arrows: [{ x, y, dx, dy, q, level }], valves: [{ tag, alphas: [..], squares: [{ x0, y0, x1, y1 or the four corners, alpha }] }], cylinders: [{ tag, piston: [...], rod: [...] , frac }] }
 * The picture is never part of the drawing: nothing here edits it. Flow arrows show the direction of the flow into each part at the end of each line that touches it;
 * a cylinder's port flow is its speed times the piston area (oil compressibility and leakage are not in that arrow).
 */
import { insertM, applyM, readMeta } from './blocks.js';
import { symbolOf, SQ } from './symbols.js';
import { valueAt } from './results.js';

const turnsOf = (blk) => { const m = blk ? readMeta(blk) : null; return m && Number(m.turns) ? Number(m.turns) : 0; };
const PATHS = (ports) => { const out = []; for (const a of ports) for (const b of ports) if (a !== b) out.push([a, b]); return out; };

export function buildModel(read, PARTS, circuit, blocks = null) {
  const sc = read.info.scan, model = { lines: [], valves: [], cylinders: [], ports: [], tags: new Map() };
  for (const w of sc.lines) model.lines.push({ id: w.id, pts: w.pts, net: read.info.netOfEntity.get(w.id) || null });
  for (const p of sc.parts) {
    const tag = read.info.partOfEntity.get(p.id);
    if (!tag) continue;
    const e = p.e, blk = blocks ? blocks.get(e.block) : null;
    const m = insertM(e, blk || { base: { x: 0, y: 0 } });
    const sym = symbolOf(p.type, { CENTRE: p.attrs.CENTRE, NORMALLYOPEN: p.attrs.NORMALLYOPEN }, turnsOf(blk));
    const part = circuit.parts.find((q) => q.id === tag);
    if (sym.live && sym.live.kind === 'valve') model.valves.push({ tag, type: p.type, m, turn: sym.turn, ...sym.live });
    if (sym.live && sym.live.kind === 'cylinder') model.cylinders.push({ tag, type: p.type, m, turn: sym.turn, live: sym.live, stroke: (part && part.params.stroke) || 0.3, bore: (part && part.params.bore) || 0.05, rod: (part && part.params.rod) || 0 });
    for (const port of p.ports) model.ports.push({ tag, type: p.type, name: port.name, x: port.x, y: port.y });
  }
  model.circuit = circuit; model.pmax = 0;
  return model;
}

/** flow INTO each port of a part at time t, from the series the engine recorded: { portName: q } (m3/s oil, kg/s air); ports with no figure are left out */
export function portFlows(part, res, t, PARTS) {
  const at = (k) => valueAt(res, part.id + '.' + k, t);
  const out = {};
  const ports = PARTS[part.type].ports.map((p) => p.name);
  const add = (name, q) => { if (Number.isFinite(q)) out[name] = (out[name] || 0) + q; };
  switch (part.type) {
    case 'pump': { const q = at('q'); add('P', -q); add('S', q); break; }
    case 'relief': { const q = at('q'); add('P', q); add('T', -q); break; }
    case 'orifice': case 'check': case 'flowcontrol1': case 'filter': case 'flowmeter': case 'line': { const q = at('q'); add('A', q); add('B', -q); break; }
    case 'cylinder2': case 'cylinder1': {
      const v = at('v'), bore = part.params.bore ?? 0.05, rod = part.params.rod ?? 0, Ap = Math.PI * bore * bore / 4, Ar = Math.PI * rod * rod / 4;
      if (Number.isFinite(v)) { add('A', v * Ap); if (part.type === 'cylinder2') add('B', -v * (Ap - Ar)); }
      break;
    }
    default: {
      for (const key of Object.keys(res.series)) {   // a valve: one series per path qXY
        if (!key.startsWith(part.id + '.q') || key.length <= part.id.length + 2) continue;
        const name = key.slice(part.id.length + 2);
        for (const [a, b] of PATHS(ports)) if (a + b === name) { const q = valueAt(res, key, t); add(a, q); add(b, -q); }
      }
    }
  }
  return out;
}

const clamp01 = (x) => Math.max(0, Math.min(1, x));
/** the frame at time t */
export function frameAt(model, res, t, { pMax = null, PARTS } = {}) {
  const circuit = model.circuit;
  if (pMax === null) { pMax = 0; for (const n of circuit.nets) { const y = res.series[n.id + '.p']; if (y) for (let i = 0; i < y.length; i++) if (y[i] > pMax) pMax = y[i]; } }
  const scale = pMax > 0 ? pMax : 1;
  const netP = new Map();
  for (const n of circuit.nets) netP.set(n.id, valueAt(res, n.id + '.p', t));
  const lines = model.lines.map((w) => { const p = w.net ? netP.get(w.net) : NaN; return { id: w.id, pts: w.pts, net: w.net, p, level: Number.isFinite(p) ? clamp01(p / scale) : null }; });
  // flow arrows: at the end of each line that touches a port with a flow
  const arrows = [];
  const flowsOf = new Map();
  for (const part of circuit.parts) flowsOf.set(part.id, portFlows(part, res, t, PARTS));
  let qMax = 0;
  for (const m of flowsOf.values()) for (const q of Object.values(m)) qMax = Math.max(qMax, Math.abs(q));
  for (const pt of model.ports) {
    const q = (flowsOf.get(pt.tag) || {})[pt.name];
    if (!Number.isFinite(q) || qMax <= 0 || Math.abs(q) < qMax * 1e-3) continue;
    for (const w of model.lines) {
      const a = w.pts[0], b = w.pts[w.pts.length - 1];
      let from = null, next = null;
      if ((a.x - pt.x) ** 2 + (a.y - pt.y) ** 2 < 0.25) { from = a; next = w.pts[1]; } else if ((b.x - pt.x) ** 2 + (b.y - pt.y) ** 2 < 0.25) { from = b; next = w.pts[w.pts.length - 2]; }
      if (!from) continue;
      const len = Math.hypot(next.x - from.x, next.y - from.y); if (!len) continue;
      const ux = (next.x - from.x) / len, uy = (next.y - from.y) / len, d = Math.min(12, len / 2);
      // the arrow points along the flow: into the part (q > 0) = from the line toward the port, i.e. direction -u; out of it = +u
      const dir = q > 0 ? -1 : 1;
      arrows.push({ x: from.x + ux * d, y: from.y + uy * d, dx: dir * ux, dy: dir * uy, q, level: clamp01(Math.abs(q) / qMax), tag: pt.tag, port: pt.name });
    }
  }
  // valves: which square is active
  const valves = model.valves.map((v) => {
    const pos = valueAt(res, v.tag + '.pos', t);
    const alphas = [];
    for (let i = 0; i < v.n; i++) alphas.push(0);
    const p = Number.isFinite(pos) ? pos : 0;
    if (v.n === 3) { alphas[0] = clamp01(p); alphas[2] = clamp01(-p); alphas[1] = 1 - Math.min(1, Math.abs(p)); }
    else { alphas[0] = clamp01(p); alphas[1] = 1 - clamp01(p); }
    const squares = alphas.map((a, i) => {
      const ox = (i - v.rest) * v.w, x0 = ox - v.w / 2, x1 = ox + v.w / 2, y0 = -v.size / 2, y1 = v.size / 2;
      return { alpha: a, corners: [[x0, y0], [x1, y0], [x1, y1], [x0, y1]].map(([x, y]) => { const [tx, ty] = v.turn(x, y); return applyM(v.m, tx, ty); }) };
    });
    return { tag: v.tag, pos: p, squares };
  });
  // cylinders: the piston and rod where the series says
  const cylinders = model.cylinders.map((c) => {
    const x = valueAt(res, c.tag + '.x', t), frac = Number.isFinite(x) ? clamp01(x / c.stroke) : 0, L = c.live;
    const px = L.pistonFrom + (L.pistonTo - L.pistonFrom) * frac, y0 = L.y[0], y1 = L.y[1];
    const rodStart = L.rodHalf ? px : px, rodEnd = L.rodEnd + (px - L.pistonFrom);
    const P = (lx, ly) => { const [tx, ty] = c.turn(lx, ly); return applyM(c.m, tx, ty); };
    return {
      tag: c.tag, frac, x,
      body: [[L.body[0] + 1, y0 + 1], [L.body[1] - 1, y0 + 1], [L.body[1] - 1, y1 - 1], [L.body[0] + 1, y1 - 1]].map(([lx, ly]) => P(lx, ly)),   // the inside, to wipe the drawn piston
      piston: [P(px, y0), P(px, y1)], rod: [P(rodStart, 0), P(rodEnd, 0)], rodHalf: L.rodHalf || 2, rodEnd: P(rodEnd, 0),
    };
  });
  return { t, pMax: scale, lines, arrows, valves, cylinders };
}
