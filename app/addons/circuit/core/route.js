/* SPDX-License-Identifier: Apache-2.0 */
/**
 * route.js — let the add-on draw the wires (MW.134). DOM-free, tested in Node (test/test-route.mjs). Our own grid search.
 *
 * It works on what is ON THE DRAWING (parts with their pins, wires with their points: fromdrawing.js), not on the sheet model, because
 * the sheet keeps only which pins are joined, not where the wires run.
 *
 *   routeConnection(obstacles, from, to, opts) → { pts } | { pts: null, why: 'noway' | 'cap' }     one run with square corners
 *   routeNet(src, terminals, opts)             → plan                                             join pins and wires, nearest first
 *   reroute(src, { wireIds, partIds, memory }) → plan                                             draw a net's wires again
 *   applyPlan(doc, plan, label)                                                                   write a plan, ONE undo step
 *   noteMoves(doc, ops, memory)                                                                   remember what a moved part was joined to
 *
 * Rules of the search: cost = length + a charge per corner + a larger charge per crossing of another net's wire. A part's box grown by one
 * grid step is closed, except the straight way out of the pins being joined. Running along another net's wire, turning or ending on it,
 * or passing through another net's pin is closed; crossing it at a right angle is allowed. The same input gives the same route.
 * Safety: after every connection the net list is read again; if any net gained or lost a pin it was not meant to, nothing is written.
 */
import { buildNets } from '../lib/schematic/index.js';
import { PARTS, GRID } from './parts.js';
import { scanDrawing, connectivity, readSheet, segDist2, pinKey, wireKey, TOL } from './fromdrawing.js';
import { readMeta, insertM, applyM, LAYER_WIRE, LAYER_COLORS } from './drawblocks.js';

export const COSTS = { corner: GRID, cross: 3 * GRID };
export const CAP = 600000;          // search states opened before it gives up
const MAX_NODES = 2e6;              // a window larger than this is not searched
const ALONG = GRID / 4;             // a run closer than this beside another net's wire counts as running along it
const PAD = 4 * GRID;
const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];

// ------------------------------------------------------------------------------------------------ one connection
/** Sorted coordinate lines: the exact ones (pins, wire corners) first, grid multiples only where no exact line is near. */
function lines(exact, lo, hi) {
  const e = [...exact].sort((a, b) => a - b), out = [];
  for (const v of e) if (!out.length || v - out[out.length - 1] > TOL) out.push(v);
  const near = (v) => { let a = 0, b = out.length; while (a < b) { const m = (a + b) >> 1; if (out[m] < v) a = m + 1; else b = m; } return (a < out.length && out[a] - v < ALONG) || (a > 0 && v - out[a - 1] < ALONG); };
  const extra = [];
  for (let k = Math.floor(lo / GRID); k <= Math.ceil(hi / GRID); k++) if (!near(k * GRID)) extra.push(k * GRID);
  return Float64Array.from([...out, ...extra].sort((a, b) => a - b));
}
const lower = (a, v) => { let l = 0, h = a.length; while (l < h) { const m = (l + h) >> 1; if (a[m] < v) l = m + 1; else h = m; } return l; };
/** Index of the line at v (within TOL), or -1. */
const lineAt = (a, v) => { const i = lower(a, v - TOL); return i < a.length && Math.abs(a[i] - v) <= TOL ? i : -1; };

/** The sides of its box a pin leaves from (directions as DIRS indexes). */
export function wayOut(rect, p) {
  const d = [rect.x1 - p.x, p.x - rect.x0, rect.y1 - p.y, p.y - rect.y0];
  const on = [0, 1, 2, 3].filter((i) => d[i] <= TOL);
  if (on.length) return on;
  return [d.indexOf(Math.min(...d))];
}

class Heap {
  constructor() { this.a = []; this.n = 0; }
  less(x, y) { return x[0] < y[0] || (x[0] === y[0] && x[1] < y[1]); }
  push(f, v) { const a = this.a, it = [f, this.n++, v]; let i = a.length; a.push(it); while (i > 0) { const p = (i - 1) >> 1; if (!this.less(it, a[p])) break; a[i] = a[p]; i = p; } a[i] = it; }
  pop() {
    const a = this.a, top = a[0], last = a.pop();
    if (a.length) { let i = 0; for (;;) { let c = 2 * i + 1; if (c >= a.length) break; if (c + 1 < a.length && this.less(a[c + 1], a[c])) c++; if (!this.less(a[c], last)) break; a[i] = a[c]; i = c; } a[i] = last; }
    return top;
  }
}

/**
 * obstacles: { boxes: [{ x0, y0, x1, y1 }], pins: [{x, y}] (other nets'), wires: [{ pts }] (other nets') }
 * from, to:  { points: [{ x, y, box? (index into boxes: the pin's own part) }], wires: [{ pts }] (this net's: a run may start or end on them) }
 * opts:      { margin = GRID (clearance round parts), cap }
 */
export function routeConnection(obstacles, from, to, opts = {}) {
  const margin = opts.margin ?? GRID, cap = opts.cap ?? CAP;
  const boxes = obstacles.boxes || [], opins = obstacles.pins || [], owires = obstacles.wires || [];
  const ex = [], ey = [];
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  const see = (x, y) => { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; };
  const exact = (p) => { ex.push(p.x); ey.push(p.y); see(p.x, p.y); };
  for (const b of boxes) { see(b.x0, b.y0); see(b.x1, b.y1); }
  for (const p of opins) exact(p);
  for (const w of owires) for (const p of w.pts) exact(p);
  for (const side of [from, to]) { for (const p of side.points || []) exact(p); for (const w of side.wires || []) for (const p of w.pts) exact(p); }
  if (!Number.isFinite(x0) || x1 - x0 > 1e6 || y1 - y0 > 1e6) return { pts: null, why: 'cap' };
  x0 -= PAD; y0 -= PAD; x1 += PAD; y1 += PAD;
  const xs = lines(ex, x0, x1), ys = lines(ey, y0, y1), nx = xs.length, ny = ys.length;
  if (nx * ny > MAX_NODES) return { pts: null, why: 'cap' };
  const closed = new Uint8Array(nx * ny), hB = new Uint8Array(nx * ny), vB = new Uint8Array(nx * ny);   // hB: edge to the right of a node, vB: edge up
  const mayH = new Uint8Array(nx * ny), mayV = new Uint8Array(nx * ny);   // another net's wire lies here: the only way through is straight across it
  const at = (i, j) => j * nx + i;

  // ---- parts: the grown box is closed, except the way out of the pins being joined
  const lanes = new Map();
  for (const side of [from, to]) for (const p of side.points || []) {
    if (p.box === undefined || !boxes[p.box]) continue;
    for (const d of wayOut(boxes[p.box], p)) { if (!lanes.has(p.box)) lanes.set(p.box, []); lanes.get(p.box).push({ x: p.x, y: p.y, dx: DIRS[d][0], dy: DIRS[d][1], len: margin + GRID }); }
  }
  const inLane = (list, x, y) => !!list && list.some((l) => {
    const t = (x - l.x) * l.dx + (y - l.y) * l.dy, off = Math.abs((x - l.x) * l.dy) + Math.abs((y - l.y) * l.dx);
    return off <= TOL && t >= -TOL && t <= l.len + TOL;
  });
  boxes.forEach((b, k) => {
    const g = margin > 0 ? margin : 2 * TOL, ax = b.x0 - g, ay = b.y0 - g, bx = b.x1 + g, by = b.y1 + g, own = lanes.get(k);
    const i0 = Math.max(0, lower(xs, ax) - 1), i1 = Math.min(nx - 1, lower(xs, bx)), j0 = Math.max(0, lower(ys, ay) - 1), j1 = Math.min(ny - 1, lower(ys, by));
    const inX = (x) => x > ax + TOL && x < bx - TOL, inY = (y) => y > ay + TOL && y < by - TOL;
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const x = xs[i], y = ys[j], n = at(i, j), mine = inLane(own, x, y);
      if (inX(x) && inY(y) && !mine) closed[n] = 1;
      if (i + 1 < nx && inY(y) && x < bx - TOL && xs[i + 1] > ax + TOL && !(mine && inLane(own, xs[i + 1], y))) hB[n] = 1;
      if (j + 1 < ny && inX(x) && y < by - TOL && ys[j + 1] > ay + TOL && !(mine && inLane(own, x, ys[j + 1]))) vB[n] = 1;
    }
  });

  // ---- other nets' wires: never along them, never a corner or an end on them; straight across is allowed
  for (const w of owires) {
    for (let s = 0; s + 1 < w.pts.length; s++) {
      const a = w.pts[s], b = w.pts[s + 1];
      const horiz = Math.abs(a.y - b.y) <= TOL, vert = Math.abs(a.x - b.x) <= TOL;
      const lx = Math.min(a.x, b.x), hx = Math.max(a.x, b.x), ly = Math.min(a.y, b.y), hy = Math.max(a.y, b.y);
      const i0 = Math.max(0, lower(xs, lx - ALONG) - 1), i1 = Math.min(nx - 1, lower(xs, hx + ALONG)), j0 = Math.max(0, lower(ys, ly - ALONG) - 1), j1 = Math.min(ny - 1, lower(ys, hy + ALONG));
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
        const x = xs[i], y = ys[j], n = at(i, j);
        if (horiz) {
          if (Math.abs(y - a.y) < ALONG && i + 1 < nx && x < hx - TOL && xs[i + 1] > lx + TOL) hB[n] = 1;
          if (Math.abs(y - a.y) <= TOL && x >= lx - TOL && x <= hx + TOL) mayV[n] = 1;
        } else if (vert) {
          if (Math.abs(x - a.x) < ALONG && j + 1 < ny && y < hy - TOL && ys[j + 1] > ly + TOL) vB[n] = 1;
          if (Math.abs(x - a.x) <= TOL && y >= ly - TOL && y <= hy + TOL) mayH[n] = 1;
        } else {   // a slanted wire somebody drew: nothing may touch or cross it
          if (segDist2({ x, y }, a, b).d2 <= ALONG * ALONG) closed[n] = 1;
          if (i + 1 < nx && crosses({ x, y }, { x: xs[i + 1], y }, a, b)) hB[n] = 1;
          if (j + 1 < ny && crosses({ x, y }, { x, y: ys[j + 1] }, a, b)) vB[n] = 1;
        }
      }
    }
    for (const p of w.pts) { const i = lineAt(xs, p.x), j = lineAt(ys, p.y); if (i >= 0 && j >= 0) closed[at(i, j)] = 1; }   // its ends and corners
  }
  for (const p of opins) { const i = lineAt(xs, p.x), j = lineAt(ys, p.y); if (i >= 0 && j >= 0) closed[at(i, j)] = 1; }

  // ---- where a run may start and end
  const nodesOf = (side) => {
    const set = new Set();
    for (const p of side.points || []) { const i = lineAt(xs, p.x), j = lineAt(ys, p.y); if (i >= 0 && j >= 0) set.add(at(i, j)); }
    for (const w of side.wires || []) for (let s = 0; s + 1 < w.pts.length; s++) {
      const a = w.pts[s], b = w.pts[s + 1];
      const i0 = lower(xs, Math.min(a.x, b.x) - TOL), j0 = lower(ys, Math.min(a.y, b.y) - TOL);
      for (let j = j0; j < ny && ys[j] <= Math.max(a.y, b.y) + TOL; j++) for (let i = i0; i < nx && xs[i] <= Math.max(a.x, b.x) + TOL; i++) if (segDist2({ x: xs[i], y: ys[j] }, a, b).d2 <= TOL * TOL) set.add(at(i, j));
    }
    return [...set].filter((n) => !closed[n] && !mayH[n] && !mayV[n]).sort((a, b) => a - b);
  };
  const starts = nodesOf(from), goals = nodesOf(to);
  if (!starts.length || !goals.length) return { pts: null, why: 'noway' };
  const isGoal = new Uint8Array(nx * ny);
  let gx0 = Infinity, gy0 = Infinity, gx1 = -Infinity, gy1 = -Infinity;
  for (const n of goals) { isGoal[n] = 1; const x = xs[n % nx], y = ys[(n / nx) | 0]; gx0 = Math.min(gx0, x); gx1 = Math.max(gx1, x); gy0 = Math.min(gy0, y); gy1 = Math.max(gy1, y); }
  const h = (n) => { const x = xs[n % nx], y = ys[(n / nx) | 0]; return Math.max(0, gx0 - x, x - gx1) + Math.max(0, gy0 - y, y - gy1); };

  // ---- A* over (node, direction arrived by); direction 4 = starting
  const cost = new Float64Array(nx * ny * 5).fill(Infinity), came = new Int32Array(nx * ny * 5).fill(-1), done = new Uint8Array(nx * ny * 5);
  const open = new Heap();
  for (const n of starts) { const s = n * 5 + 4; cost[s] = 0; open.push(h(n), s); }
  let opened = 0;
  while (open.a.length) {
    const s = open.pop()[2];
    if (done[s]) continue;
    done[s] = 1;
    const n = (s / 5) | 0, dir = s % 5, i = n % nx, j = (n / nx) | 0;
    if (isGoal[n]) {
      const pts = [];
      for (let k = s; k >= 0; k = came[k]) { const m = (k / 5) | 0; pts.push({ x: xs[m % nx], y: ys[(m / nx) | 0] }); }
      return { pts: straighten(pts.reverse()) };
    }
    if (++opened > cap) return { pts: null, why: 'cap' };
    const mustGoOn = mayH[n] || mayV[n];
    for (let d = 0; d < 4; d++) {
      if (dir < 4 && d === (dir ^ 1)) continue;          // no turning back
      if (mustGoOn && d !== dir) continue;               // on another wire: straight on only
      const ti = i + DIRS[d][0], tj = j + DIRS[d][1];
      if (ti < 0 || tj < 0 || ti >= nx || tj >= ny) continue;
      if (d === 0 ? hB[n] : d === 1 ? hB[n - 1] : d === 2 ? vB[n] : vB[n - nx]) continue;
      const m = at(ti, tj);
      if (closed[m]) continue;
      if ((mayH[m] && mayV[m]) || (mayH[m] && d > 1) || (mayV[m] && d < 2)) continue;
      const t = m * 5 + d;
      const c = cost[s] + Math.abs(xs[ti] - xs[i]) + Math.abs(ys[tj] - ys[j]) + (dir < 4 && d !== dir ? COSTS.corner : 0) + (mayH[m] || mayV[m] ? COSTS.cross : 0);
      if (c < cost[t]) { cost[t] = c; came[t] = s; open.push(c + h(m), t); }
    }
  }
  return { pts: null, why: 'noway' };
}

function crosses(a, b, c, d) {
  const o = (p, q, r) => Math.sign((q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x));
  return o(a, b, c) * o(a, b, d) <= 0 && o(c, d, a) * o(c, d, b) <= 0;
}

/** Drop the points in the middle of a straight run. */
export function straighten(pts) {
  const out = [], r = (v) => Math.round(v * 1e6) / 1e6 + 0;   // a turned part's pins carry dust in the last digits
  for (const q of pts) {
    const p = { x: r(q.x), y: r(q.y) };
    if (out.length > 1) {
      const a = out[out.length - 2], b = out[out.length - 1];
      if ((a.x === b.x && b.x === p.x) || (a.y === b.y && b.y === p.y)) out.pop();
    }
    out.push(p);
  }
  return out;
}

// ------------------------------------------------------------------------------------------------ the drawing
const isAutoJunction = (e, blocks) => e.type === 'insert' && String(e.attrs?.AUTO ?? '') === '1' && readMeta(blocks.get(e.block))?.part === 'JUNCTION';

/** A copy of the drawing to try the new wires on, without the add-on's own junction dots (they follow the wires). */
export function workCopy(src) {
  const map = new Map();
  for (const [id, e] of src.map) if (!isAutoJunction(e, src.blocks)) map.set(id, e);
  return { map, blocks: src.blocks };
}

/** The box of a part on the drawing (its drawn shape and pins), or null for a junction, which is only a point. */
function partBox(part, blocks) {
  if (part.type === 'JUNCTION') return null;
  const blk = blocks.get(part.e.block), m = insertM(part.e, blk);
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  const raw = (x, y) => { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; };
  const add = (x, y) => { const q = applyM(m, x, y); raw(q.x, q.y); };
  for (const e of blk.entities || []) {
    if (e.type === 'line') { add(e.x1, e.y1); add(e.x2, e.y2); }
    else if (e.type === 'circle' || e.type === 'arc') for (const [dx, dy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) add(e.cx + dx * e.r, e.cy + dy * e.r);
    else if (e.type === 'poly') for (const p of e.pts) add(p.x, p.y);
  }
  for (const p of part.pins) raw(p.x, p.y);
  // quarter turns leave dust in the last digits
  const r = (v) => Math.round(v * 1e6) / 1e6;
  return { x0: r(x0), y0: r(y0), x1: r(x1), y1: r(y1) };
}

export const pinRef = (ent, pin) => ent + '.' + pin;

/** "R1.a" for messages: the part's tag (or type) and the pin's name. */
export function pinLabel(part, pinId) {
  const name = PARTS[part.type].pins.find((p) => p.id === pinId)?.name || pinId;
  return (String(part.attrs.TAG ?? '').trim() || part.type) + '.' + name;
}

/** The net list read the way a run reads it: pin ref ("entity.pin") → net number. */
export function netsOf(src) {
  const r = readSheet(src), entOf = new Map();
  for (const [ent, sym] of r.info.symOfEntity) entOf.set(sym, ent);
  const out = new Map();
  buildNets(r.sheet).nets.forEach((n, k) => { for (const ref of n.pins) { const i = ref.lastIndexOf('.'), e = entOf.get(ref.slice(0, i)); if (e !== undefined) out.set(pinRef(e, ref.slice(i + 1)), k); } });
  return out;
}

class Join {
  constructor() { this.p = new Map(); }
  find(a) { if (!this.p.has(a)) this.p.set(a, a); let r = a; while (this.p.get(r) !== r) r = this.p.get(r); this.p.set(a, r); return r; }
  union(a, b) { const x = this.find(a), y = this.find(b); if (x !== y) this.p.set(x, y); }
}
const joinOf = (nets) => { const j = new Join(), first = new Map(); for (const [ref, k] of nets) { j.find(ref); if (first.has(k)) j.union(ref, first.get(k)); else first.set(k, ref); } return j; };
/** Is the grouping of `nets` exactly the grouping the join describes? */
function same(nets, want) {
  const a = new Map(), b = new Map();
  for (const [ref, k] of nets) {
    if (!want.p.has(ref)) return false;
    const r = want.find(ref);
    if (!a.has(k)) a.set(k, r); else if (a.get(k) !== r) return false;
    if (!b.has(r)) b.set(r, k); else if (b.get(r) !== k) return false;
  }
  return true;
}

const wireEntity = (pts) => (pts.length === 2 ? { type: 'line', layer: LAYER_WIRE, color: null, x1: pts[0].x, y1: pts[0].y, x2: pts[1].x, y2: pts[1].y }
  : { type: 'poly', layer: LAYER_WIRE, color: null, closed: false, pts: pts.map((q) => ({ x: q.x, y: q.y, b: 0 })) });

let temp = 0;
const addTemp = (work, pts) => { const id = 'new' + (++temp); work.map.set(id, { ...wireEntity(pts), id }); return id; };

/**
 * Join the terminals (pins { ent, pin } or wires { wire }) on the work copy, nearest first; a connection may end on a wire of the same
 * net (a junction). → { added: [{ id, pts }], failed: [{ from, to, why }], bad: null | { from, to } }. `bad` = the net list came out
 * wrong: nothing of the plan may be written.
 */
function joinTerminals(work, terminals, opts) {
  const added = [], failed = [], stranded = new Set();
  let want = joinOf(netsOf(work));
  for (let guard = 0; guard <= terminals.length * 2; guard++) {
    const sc = scanDrawing(work), cn = connectivity(sc), byId = new Map(sc.parts.map((p) => [p.id, p]));
    const rootOf = (t) => cn.find(t.wire !== undefined ? wireKey({ id: t.wire }) : pinKey({ id: t.ent }, { id: t.pin }));
    const groups = [], seen = new Set();
    for (const t of terminals) { const r = rootOf(t); if (!seen.has(r) && !stranded.has(r)) { seen.add(r); groups.push({ root: r, t }); } }
    if (groups.length < 2) break;
    const tree = groups[0], others = groups.slice(1);
    const label = (g) => {
      if (g.t.wire === undefined) return pinLabel(byId.get(g.t.ent), g.t.pin);
      const x = cn.groups.get(g.root).pins[0];
      return x ? pinLabel(x.part, x.pin.id) : '-';
    };
    const boxes = [], boxOfPart = new Map();
    for (const p of sc.parts) { const b = partBox(p, work.blocks); if (b) { boxOfPart.set(p, boxes.length); boxes.push(b); } }
    const side = (roots) => {
      const points = [], wires = [];
      for (const r of roots) {
        const g = cn.groups.get(r);
        for (const { part, pin } of g.pins) points.push({ x: pin.x, y: pin.y, box: boxOfPart.get(part) });
        wires.push(...g.wires);
      }
      return { points, wires };
    };
    const mine = new Set(groups.map((g) => g.root));
    const obstacles = { boxes, pins: [], wires: [] };
    for (const [root, g] of cn.groups) if (!mine.has(root)) { obstacles.wires.push(...g.wires); for (const { pin } of g.pins) obstacles.pins.push({ x: pin.x, y: pin.y }); }
    for (const nm of sc.names) { const k = nameGroup(sc, cn, nm.at); if (k !== null && !mine.has(k)) obstacles.pins.push(nm.at); }
    const from = side([tree.root]), to = side(others.map((g) => g.root));
    // a pin of another net with no wire yet keeps its way out free, where there is room for that
    const keep = [];
    for (const [root, g] of cn.groups) if (!mine.has(root) && !g.wires.length) for (const { part, pin } of g.pins) {
      const k = boxOfPart.get(part);
      if (k !== undefined) for (const d of wayOut(boxes[k], pin)) keep.push({ x: pin.x + DIRS[d][0] * GRID, y: pin.y + DIRS[d][1] * GRID });
    }
    // clear of the parts by one grid step; only when there is no such way, closer to them
    let res = routeConnection({ ...obstacles, pins: [...obstacles.pins, ...keep] }, from, to, opts);
    if (!res.pts && res.why === 'noway') res = routeConnection(obstacles, from, to, opts);
    if (!res.pts && res.why === 'noway') res = routeConnection(obstacles, from, to, { ...opts, margin: 0 });
    const middle = (s) => { const l = [...s.points, ...s.wires.flatMap((w) => w.pts)]; return l.length ? l : [{ x: 0, y: 0 }]; };
    const dist = (g) => Math.min(...middle(from).flatMap((a) => middle(side([g.root])).map((b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y))));
    if (!res.pts) {
      const near = [...others].sort((a, b) => dist(a) - dist(b))[0];
      failed.push({ from: label(tree), to: label(near), why: res.why });
      stranded.add(tree.root);
      continue;
    }
    const end = res.pts[res.pts.length - 1], t2 = TOL * TOL;
    const reached = others.find((g) => { const x = cn.groups.get(g.root); return x.pins.some(({ pin }) => (pin.x - end.x) ** 2 + (pin.y - end.y) ** 2 <= t2) || x.wires.some((w) => w.pts.some((p, i) => i + 1 < w.pts.length && segDist2(end, p, w.pts[i + 1]).d2 <= t2)); }) || others[0];
    const id = addTemp(work, res.pts);
    const a = cn.groups.get(tree.root).pins, b = cn.groups.get(reached.root).pins;
    if (a.length && b.length) want.union(pinRef(a[0].part.id, a[0].pin.id), pinRef(b[0].part.id, b[0].pin.id));
    if (!same(netsOf(work), want)) return { added, failed, bad: { from: label(tree), to: label(reached) } };
    added.push({ id, pts: res.pts });
  }
  return { added, failed, bad: null };
}

/** The connected group a net name sits on, or null (a loose name). */
function nameGroup(sc, cn, p) {
  for (const part of sc.parts) for (const pin of part.pins) if ((pin.x - p.x) ** 2 + (pin.y - p.y) ** 2 <= TOL * TOL) return cn.find(pinKey(part, pin));
  for (const w of sc.wires) for (let i = 0; i + 1 < w.pts.length; i++) if (segDist2(p, w.pts[i], w.pts[i + 1]).d2 <= TOL * TOL) return cn.find(wireKey(w));
  return null;
}

/** What a click picks: a pin first, else a wire; null when neither is within `tol`. */
export function pickTerminal(src, p, tol = GRID * 0.45) {
  const sc = scanDrawing(workCopy(src));
  let best = null;
  for (const part of sc.parts) for (const pin of part.pins) { const d = (pin.x - p.x) ** 2 + (pin.y - p.y) ** 2; if (d <= tol * tol && (!best || d < best.d)) best = { d, ent: part.id, pin: pin.id, label: pinLabel(part, pin.id), x: pin.x, y: pin.y }; }
  if (best) return best;
  for (const w of sc.wires) for (let i = 0; i + 1 < w.pts.length; i++) { const r = segDist2(p, w.pts[i], w.pts[i + 1]); if (r.d2 <= tol * tol && (!best || r.d2 < best.d)) best = { d: r.d2, wire: w.id, label: null, x: r.q.x, y: r.q.y }; }
  return best;
}

/** Join the picked pins and wires. → plan { remove: [], add: [pts], moveNames: [], failed, bad, joined: bool (they already were) } */
export function routeNet(src, terminals, opts = {}) {
  const work = workCopy(src);
  const r = joinTerminals(work, terminals, opts);
  return { remove: [], add: r.added.map((a) => a.pts), moveNames: [], failed: r.failed, bad: r.bad, already: !r.added.length && !r.failed.length && !r.bad };
}

// ------------------------------------------------------------------------------------------------ route again
/**
 * The remembered moves that still apply. `off`: pins the move itself put on something else (it lost what it had, or landed on what another
 * pin of the same part had left): that connection is not one to keep.
 */
function lostPins(sc, cn, memory) {
  const out = [], off = new Set();
  if (!memory) return { lost: out, off };
  const pins = new Map();
  for (const part of sc.parts) for (const pin of part.pins) pins.set(pinRef(part.id, pin.id), { part, pin, root: cn.find(pinKey(part, pin)) });
  const t2 = TOL * TOL, partOf = (ref) => ref.slice(0, ref.lastIndexOf('.'));
  for (const [ref, rec] of memory) {
    const me = pins.get(ref);
    if (!me) continue;
    const mates = rec.mates.filter((m) => pins.has(m));
    const landed = (rec.gained || []).filter((m) => pins.has(m) && pins.get(m).root === me.root);
    if (!mates.length) {
      const siblings = new Set([...memory].filter(([r]) => r !== ref && partOf(r) === partOf(ref)).flatMap(([, x]) => x.mates));
      if (landed.length && landed.every((m) => siblings.has(m))) off.add(ref);
      continue;
    }
    if (mates.every((m) => pins.get(m).root === me.root)) continue;
    const wires = sc.wires.filter((w) => w.pts.some((p, i) => i + 1 < w.pts.length && segDist2(rec.at, p, w.pts[i + 1]).d2 <= t2));
    const pinThere = mates.some((m) => (pins.get(m).pin.x - rec.at.x) ** 2 + (pins.get(m).pin.y - rec.at.y) ** 2 <= t2);
    if (!wires.length && !pinThere) continue;
    if (landed.length) off.add(ref);
    out.push({ ref, mates, roots: wires.map((w) => cn.find(wireKey(w))) });
  }
  return { lost: out, off };
}

/**
 * Draw wires again. partIds: every wire of the nets of those parts is drawn afresh (also the ones a moved part left behind).
 * wireIds: only those wires. memory: Map pin ref → { mates, gained, at } (noteMoves). A net that cannot be drawn completely keeps its old
 * wires. → plan { remove, add, moveNames, failed, bad, nothing: bool }
 */
export function reroute(src, { wireIds = [], partIds = [], memory = null } = {}, opts = {}) {
  const work = workCopy(src), sc = scanDrawing(work), cn = connectivity(sc);
  const { lost, off } = lostPins(sc, cn, memory);
  const nets = new Join();   // pin refs that belong together: as drawn now, plus what a move took apart, less what a move ran into
  const refsOfRoot = (root) => cn.groups.get(root).pins.map((x) => pinRef(x.part.id, x.pin.id)).filter((r) => !off.has(r));
  for (const root of cn.groups.keys()) { const refs = refsOfRoot(root); for (const r of refs) nets.union(r, refs[0]); }
  for (const r of off) nets.find(r);
  for (const l of lost) { for (const m of l.mates) nets.union(l.ref, m); for (const root of l.roots) for (const r of refsOfRoot(root)) nets.union(l.ref, r); }

  const chosen = new Set(), wanted = new Set(wireIds), parts = new Set(partIds);
  for (const p of sc.parts) if (parts.has(p.id)) for (const pin of p.pins) chosen.add(nets.find(pinRef(p.id, pin.id)));
  for (const w of sc.wires) if (wanted.has(w.id)) {
    const root = cn.find(wireKey(w));
    for (const r of refsOfRoot(root)) chosen.add(nets.find(r));
    for (const l of lost) if (l.roots.includes(root)) chosen.add(nets.find(l.ref));
  }

  // per net: its pins, and the wires to take away: those on its pins and the leftovers where a moved pin used to be
  const jobs = [];
  for (const net of chosen) {
    const members = [], roots = new Set();
    for (const p of sc.parts) for (const pin of p.pins) { const ref = pinRef(p.id, pin.id); if (nets.find(ref) === net) { members.push({ ent: p.id, pin: pin.id }); roots.add(cn.find(pinKey(p, pin))); } }
    const mine = lost.filter((l) => nets.find(l.ref) === net);
    for (const l of mine) for (const r of l.roots) roots.add(r);
    const drop = [];
    for (const r of roots) for (const w of cn.groups.get(r).wires) if (parts.size || wanted.has(w.id)) drop.push(w);
    if (drop.length || mine.length) jobs.push({ net, members, drop });
  }

  const plan = { remove: [], add: [], moveNames: [], failed: [], bad: null, nothing: !jobs.length };
  const skip = new Set();
  let trial, drops, added;
  for (let again = true; again;) {
    again = false;
    // a net left as it was keeps its wires, and so does any net that shares one of them
    const kept = new Set(jobs.filter((j) => skip.has(j)).flatMap((j) => j.drop.map((w) => w.id)));
    for (const j of jobs) if (!skip.has(j) && j.drop.some((w) => kept.has(w.id))) { skip.add(j); again = true; }
    if (again) continue;
    const todo = jobs.filter((j) => !skip.has(j));
    drops = new Map(todo.flatMap((j) => j.drop.map((w) => [w.id, w])));
    trial = { map: new Map(work.map), blocks: work.blocks };
    for (const id of drops.keys()) trial.map.delete(id);
    added = [];
    for (const j of todo) {
      const res = joinTerminals(trial, j.members, opts);
      if (res.bad) { plan.bad = res.bad; return plan; }
      if (res.failed.length) { plan.failed.push(...res.failed); skip.add(j); again = true; break; }
      added.push(...res.added.map((a) => ({ ...a, net: j.net })));
    }
  }
  const done = new Set(jobs.filter((j) => !skip.has(j)).map((j) => j.net));
  plan.remove = [...drops.keys()];
  plan.add = added.map((a) => a.pts);

  // a net name that sat on a wire taken away goes onto the new one
  const on = (nm, list) => list.some((w) => w.pts.some((p, i) => i + 1 < w.pts.length && segDist2(nm.at, p, w.pts[i + 1]).d2 <= TOL * TOL));
  for (const nm of sc.names) {
    if (nameGroup({ parts: sc.parts, wires: [] }, cn, nm.at) !== null || !on(nm, [...drops.values()])) continue;   // on a pin it stays with the pin
    if (on(nm, scanDrawing(trial).wires)) continue;
    const old = nameGroup(sc, cn, nm.at), net = old === null ? null : refsOfRoot(old).map((r) => nets.find(r))[0] ?? jobs.find((j) => j.drop.some((w) => cn.find(wireKey(w)) === old))?.net;
    let best = null;
    for (const a of added) if (a.net === net) for (let i = 0; i + 1 < a.pts.length; i++) { const r = segDist2(nm.at, a.pts[i], a.pts[i + 1]); if (!best || r.d2 < best.d2) best = r; }
    if (!best) { const p = sc.parts.flatMap((q) => q.pins.map((pin) => ({ q, pin }))).find(({ q, pin }) => nets.find(pinRef(q.id, pin.id)) === net); if (p) best = { q: p.pin }; }
    if (best) { const at = { x: best.q.x, y: best.q.y }; plan.moveNames.push({ id: nm.id, ...at }); trial.map.set(nm.id, { ...trial.map.get(nm.id), ...at }); }
  }

  // the whole run once more against the net list it must give: the old one, with the moved pins back where they belong
  if (plan.add.length || plan.remove.length) {
    const was = netsOf(workCopy(src));
    let alone = -1;
    for (const r of off) if (done.has(nets.find(r))) was.set(r, alone--);
    const want = joinOf(was);
    for (const l of lost) if (done.has(nets.find(l.ref))) for (const m of l.mates) want.union(l.ref, m);
    if (!same(netsOf(trial), want)) {
      const first = done.values().next().value, p = sc.parts.find((q) => q.pins.some((pin) => nets.find(pinRef(q.id, pin.id)) === first));
      const label = p ? pinLabel(p, p.pins.find((pin) => nets.find(pinRef(p.id, pin.id)) === first).id) : '-';
      plan.bad = { from: label, to: label };
    }
  }
  return plan;
}

/** Write a plan on the drawing: wires removed and added (as CRWIRE writes them), net names moved. One undo step. */
export function applyPlan(doc, plan, label = 'CRROUTE') {
  if (plan.bad || (!plan.add.length && !plan.remove.length)) return false;
  doc.change(label, () => {
    for (const [name, color] of Object.entries(LAYER_COLORS)) if (!doc.layers.has(name)) doc.addLayer({ name, color });
    for (const id of plan.remove) doc.remove(id, doc.space);
    for (const pts of plan.add) doc.add(wireEntity(pts), doc.space);
    for (const m of plan.moveNames) { const e = doc.space.get(m.id); if (e) doc.update(m.id, { ...e, x: m.x, y: m.y }, doc.space); }
  });
  return true;
}

// ------------------------------------------------------------------------------------------------ what a move took apart
const moved = (a, b) => a.x !== b.x || a.y !== b.y || (a.rot || 0) !== (b.rot || 0) || (a.sx ?? 1) !== (b.sx ?? 1) || (a.sy ?? 1) !== (b.sy ?? 1);

/**
 * From a drawing change: for every pin of a part that was moved or turned and so left what it was joined to, keep which pins those were
 * and where the pin used to be. `memory`: WeakMap space → Map pin ref → { mates, gained, at }. Kept while the add-on runs; never written to the drawing.
 */
export function noteMoves(doc, ops, memory) {
  const maps = new Set();
  for (const o of ops) if (o.map && o.before && o.after && o.before.type === 'insert' && moved(o.before, o.after) && readMeta(doc.blocks.get(o.before.block))?.role === 'part') maps.add(o.map);
  for (const map of maps) {
    const before = new Map(map);
    for (let i = ops.length - 1; i >= 0; i--) { const o = ops[i]; if (o.map !== map) continue; if (o.before) before.set(o.id, o.before); else before.delete(o.id); }
    const was = scanDrawing(workCopy({ map: before, blocks: doc.blocks })), cw = connectivity(was);
    const now = scanDrawing(workCopy({ map, blocks: doc.blocks })), cnow = connectivity(now);
    const partNow = new Map(now.parts.map((p) => [p.id, p]));
    for (const part of was.parts) {
      const after = partNow.get(part.id);
      if (!after || !moved(part.e, after.e)) continue;
      for (const pin of part.pins) {
        const ref = pinRef(part.id, pin.id);
        const others = (cn, p, q) => cn.groups.get(cn.find(pinKey(p, q))).pins.map((x) => pinRef(x.part.id, x.pin.id)).filter((r) => r !== ref);
        const had = others(cw, part, pin), has = others(cnow, after, after.pins.find((p) => p.id === pin.id));
        const prev = memory.get(map)?.get(ref);
        // moved again before the wires were drawn again: what it had before this move was nothing, or only what the last move ran into
        const keep = prev && had.every((m) => (prev.gained || []).includes(m));
        const mates = keep ? prev.mates : had, gained = has.filter((m) => !mates.includes(m));
        if (!gained.length && mates.every((m) => has.includes(m))) continue;
        if (!memory.has(map)) memory.set(map, new Map());
        memory.get(map).set(ref, { mates, gained, at: keep ? prev.at : { x: pin.x, y: pin.y } });
      }
    }
  }
}
