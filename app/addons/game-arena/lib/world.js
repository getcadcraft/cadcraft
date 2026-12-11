/* SPDX-License-Identifier: Apache-2.0 */
/**
 * world.js — the level of Blueprint Arena: the walls of an open drawing as segments in metres, and everything that asks where a wall is.
 * No DOM (bin/test-arena.mjs runs it in Node).
 *
 * What counts as a wall: the lines, polylines (arcs by their bulge), circles and arcs of the drawing, on any layer that is on and not
 * frozen, except the add-on's own marker layers. The longest side of the drawing's walls is taken to be LONG_SIDE metres, whatever
 * units the drawing uses, so any drawing plays; `unit` is the number of drawing units in one metre of the game.
 *
 * Layers the add-on reads (everything else is an ordinary wall):
 *   ARENA-LOW      waist-high cover: stops walking, shots and sight pass over it
 *   ARENA-GLASS    glass: stops walking, you see and shoot through it
 *   ARENA-START    a point (or any object): where you begin
 *   ARENA-BOT      points: where bots may appear
 *   ARENA-HEALTH / ARENA-ARMOR / ARENA-AMMO   points: pickups
 *   ARENA-TRAIL / ARENA-SHEET                 the add-on's own output, never walls
 *
 * Coordinates here are metres with the lower left of the walls at 0, 0 and y up, as in the drawing. A heading is an angle in
 * radians, counter-clockwise from +x.
 */

export const LONG_SIDE = 60;          // metres: the longest side of the walls
export const MAX_SEGMENTS = 1500;     // more walls than this and the rest are left out
export const PLAYER_R = 0.35;         // metres
export const BOT_R = 0.38;
export const CELL = 0.5;              // metres: the walking grid (reach, paths)
export const GRID = 3;                // metres: the grid that makes rays and collisions fast
export const WALL_H = 3.0, LOW_H = 1.0;
export const LAYERS = {
  walls: 'ARENA-WALLS', low: 'ARENA-LOW', glass: 'ARENA-GLASS', start: 'ARENA-START', bots: 'ARENA-BOT',
  health: 'ARENA-HEALTH', armor: 'ARENA-ARMOR', ammo: 'ARENA-AMMO', trail: 'ARENA-TRAIL', sheet: 'ARENA-SHEET',
};
const MARKERS = new Set([LAYERS.start, LAYERS.bots, LAYERS.health, LAYERS.armor, LAYERS.ammo, LAYERS.trail, LAYERS.sheet]);
const KIND_OF = { [LAYERS.low]: 'low', [LAYERS.glass]: 'glass' };
const PICKUP_OF = { [LAYERS.health]: 'health', [LAYERS.armor]: 'armor', [LAYERS.ammo]: 'ammo' };

/** A small seeded random generator: the same seed, the same match (the tests rely on it). */
export function rng(seed = 1) {
  let s = (seed >>> 0) || 1;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** The points of the arc a polyline's bulge makes from p0 to p1 (p0 not included, p1 included). bulge = tan(sweep / 4). */
export function bulgeArc(p0, p1, b) {
  const dx = p1.x - p0.x, dy = p1.y - p0.y, d = Math.hypot(dx, dy);
  if (!(Math.abs(b) > 1e-9) || d < 1e-12) return [{ x: p1.x, y: p1.y }];
  const sweep = 4 * Math.atan(b), r = d / (2 * Math.sin(Math.abs(sweep) / 2));
  const mx = (p0.x + p1.x) / 2, my = (p0.y + p1.y) / 2;
  // the centre lies on the left of p0 -> p1 for a counter-clockwise arc under a half turn, on the right for a clockwise one
  const off = r * Math.cos(sweep / 2) * Math.sign(b);
  const ccx = mx - (dy / d) * off, ccy = my + (dx / d) * off;
  const a0 = Math.atan2(p0.y - ccy, p0.x - ccx);
  const n = Math.max(2, Math.ceil(Math.abs(sweep) / (Math.PI / 12)));
  const out = [];
  for (let i = 1; i < n; i++) { const a = a0 + (sweep * i) / n; out.push({ x: ccx + r * Math.cos(a), y: ccy + r * Math.sin(a) }); }
  out.push({ x: p1.x, y: p1.y });
  return out;
}

function arcPoints(cx, cy, r, a0, a1, step = Math.PI / 12) {
  let sweep = a1 - a0;
  if (sweep <= 0) sweep += Math.PI * 2;
  const n = Math.max(2, Math.ceil(sweep / step)), out = [];
  for (let i = 0; i <= n; i++) { const a = a0 + (sweep * i) / n; out.push({ x: cx + r * Math.cos(a), y: cy + r * Math.sin(a) }); }
  return out;
}

/** The wall polylines (arrays of points) an entity stands for, in drawing units; [] for what is not a wall. */
export function wallsOf(e) {
  if (!e || typeof e !== 'object') return [];
  if (e.type === 'line') return [{ pts: [{ x: e.x1, y: e.y1 }, { x: e.x2, y: e.y2 }], closed: false }];
  if (e.type === 'poly' && Array.isArray(e.pts) && e.pts.length > 1) {
    const pts = [{ x: e.pts[0].x, y: e.pts[0].y }], n = e.pts.length, last = e.closed ? n : n - 1;
    for (let i = 0; i < last; i++) {
      const p0 = e.pts[i], p1 = e.pts[(i + 1) % n];
      for (const q of bulgeArc(p0, p1, p0.b || 0)) pts.push(q);
    }
    return [{ pts, closed: false }];
  }
  if (e.type === 'circle' && e.r > 0) { const p = arcPoints(e.cx, e.cy, e.r, 0, Math.PI * 2 - 1e-9, Math.PI / 8); return [{ pts: p, closed: false }]; }
  if (e.type === 'arc' && e.r > 0) return [{ pts: arcPoints(e.cx, e.cy, e.r, e.a0, e.a1), closed: false }];
  return [];
}

const centreOf = (e) => {
  if (Number.isFinite(e.x) && Number.isFinite(e.y)) return { x: e.x, y: e.y };
  if (Number.isFinite(e.cx) && Number.isFinite(e.cy)) return { x: e.cx, y: e.cy };
  if (e.type === 'line') return { x: (e.x1 + e.x2) / 2, y: (e.y1 + e.y2) / 2 };
  return null;
};

function segment(ax, ay, bx, by, kind = 'wall', border = false) {
  const dx = bx - ax, dy = by - ay, len = Math.hypot(dx, dy);
  return { ax, ay, bx, by, dx, dy, len, nx: len ? -dy / len : 0, ny: len ? dx / len : 0, border, kind, solid: kind === 'wall', h: kind === 'low' ? LOW_H : WALL_H };
}

/**
 * buildWorld(entities, { layers }) → the level, or null when the entities hold no wall.
 *   layers: the drawing's layer table (a Map name → {on, frozen}); a layer that is off or frozen is left out.
 * The result: { segs, width, height, unit, minX, minY, start, botSpawns, pickups, truncated, cols, rows, mask, toDrawing(x, y), fromDrawing(x, y) }.
 */
export function buildWorld(entities, { layers = null } = {}) {
  const lines = [], starts = [], botPts = [], pickPts = [];
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  const shown = (name) => { const l = layers && layers.get ? layers.get(name) : null; return !(l && (l.on === false || l.frozen)); };
  for (const e of entities || []) {
    if (!e || !shown(e.layer)) continue;
    if (e.layer === LAYERS.start) { const c = centreOf(e); if (c) starts.push(c); continue; }
    if (e.layer === LAYERS.bots) { const c = centreOf(e); if (c) botPts.push(c); continue; }
    if (PICKUP_OF[e.layer]) { const c = centreOf(e); if (c) pickPts.push({ ...c, kind: PICKUP_OF[e.layer] }); continue; }
    if (MARKERS.has(e.layer)) continue;
    const kind = KIND_OF[e.layer] || 'wall';
    for (const w of wallsOf(e)) {
      if (w.pts.some((p) => !Number.isFinite(p.x) || !Number.isFinite(p.y))) continue;
      lines.push({ pts: w.pts, kind });
      for (const p of w.pts) { minX = Math.min(minX, p.x); minY = Math.min(minY, p.y); maxX = Math.max(maxX, p.x); maxY = Math.max(maxY, p.y); }
    }
  }
  if (!lines.length) return null;
  const long = Math.max(maxX - minX, maxY - minY);
  if (!(long > 0)) return null;
  const unit = long / LONG_SIDE;
  const width = (maxX - minX) / unit, height = (maxY - minY) / unit;
  const segs = [];
  let truncated = false;
  for (const { pts, kind } of lines) {
    for (let i = 0; i + 1 < pts.length; i++) {
      const a = pts[i], b = pts[i + 1];
      if (a.x === b.x && a.y === b.y) continue;
      if (segs.length >= MAX_SEGMENTS) { truncated = true; break; }
      segs.push(segment((a.x - minX) / unit, (a.y - minY) / unit, (b.x - minX) / unit, (b.y - minY) / unit, kind));
    }
  }
  // the edge of the world: a wall round the drawing, so nobody walks out of an open plan
  const pad = 1;
  const x0 = -pad, y0 = -pad, x1 = width + pad, y1 = height + pad;
  segs.push(segment(x0, y0, x1, y0, 'wall', true), segment(x1, y0, x1, y1, 'wall', true), segment(x1, y1, x0, y1, 'wall', true), segment(x0, y1, x0, y0, 'wall', true));
  const world = {
    segs, width, height, unit, minX, minY, truncated, x0, y0, x1, y1,
    start: null, botSpawns: [], pickups: [],
    toDrawing: (x, y) => ({ x: x * unit + minX, y: y * unit + minY }),
    fromDrawing: (x, y) => ({ x: (x - minX) / unit, y: (y - minY) / unit }),
  };
  buildSegGrid(world);
  buildGrid(world);
  const inside = (p) => p.x >= x0 && p.x <= x1 && p.y >= y0 && p.y <= y1;
  const snap = (p) => { const m = world.fromDrawing(p.x, p.y); return inside(m) ? nearestOpen(world, m.x, m.y) : null; };
  world.start = starts.length ? snap(starts[0]) : null;
  world.botSpawns = botPts.map(snap).filter(Boolean);
  world.pickups = pickPts.map((p) => { const q = snap(p); return q ? { ...q, kind: p.kind } : null; }).filter(Boolean);
  return world;
}

// ---- a grid of the walls, so a ray or a body looks only at the walls near it ------------------------------------------------------------

function segHitsBox(s, bx0, by0, bx1, by1) {
  let t0 = 0, t1 = 1;
  const p = [-s.dx, s.dx, -s.dy, s.dy], q = [s.ax - bx0, bx1 - s.ax, s.ay - by0, by1 - s.ay];
  for (let i = 0; i < 4; i++) {
    if (Math.abs(p[i]) < 1e-12) { if (q[i] < 0) return false; continue; }
    const r = q[i] / p[i];
    if (p[i] < 0) { if (r > t1) return false; if (r > t0) t0 = r; } else { if (r < t0) return false; if (r < t1) t1 = r; }
  }
  return true;
}

function buildSegGrid(world) {
  const gc = Math.max(1, Math.ceil((world.x1 - world.x0) / GRID)), gr = Math.max(1, Math.ceil((world.y1 - world.y0) / GRID));
  const cells = Array.from({ length: gc * gr }, () => []);
  world.segs.forEach((s, idx) => {
    s.i = idx;
    const i0 = Math.max(0, Math.floor((Math.min(s.ax, s.bx) - world.x0) / GRID)), i1 = Math.min(gc - 1, Math.floor((Math.max(s.ax, s.bx) - world.x0) / GRID));
    const j0 = Math.max(0, Math.floor((Math.min(s.ay, s.by) - world.y0) / GRID)), j1 = Math.min(gr - 1, Math.floor((Math.max(s.ay, s.by) - world.y0) / GRID));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const bx = world.x0 + i * GRID, by = world.y0 + j * GRID;
      if (i0 === i1 || j0 === j1 || segHitsBox(s, bx - 1e-6, by - 1e-6, bx + GRID + 1e-6, by + GRID + 1e-6)) cells[j * gc + i].push(s);
    }
  });
  world.sg = { gc, gr, cells, stamp: new Int32Array(world.segs.length), ray: 0 };
}

/** The walls in the grid cells a circle at x, y of radius r reaches into (each once). */
export function nearSegs(world, x, y, r) {
  const g = world.sg, out = [];
  if (++g.ray > 2e9) { g.ray = 1; g.stamp.fill(0); }
  const i0 = Math.max(0, Math.floor((x - r - world.x0) / GRID)), i1 = Math.min(g.gc - 1, Math.floor((x + r - world.x0) / GRID));
  const j0 = Math.max(0, Math.floor((y - r - world.y0) / GRID)), j1 = Math.min(g.gr - 1, Math.floor((y + r - world.y0) / GRID));
  for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) for (const s of g.cells[j * g.gc + i]) { if (g.stamp[s.i] !== g.ray) { g.stamp[s.i] = g.ray; out.push(s); } }
  return out;
}

// ---- where is a wall -------------------------------------------------------------------------------------------------------------

/** Distance from a point to the segment s. */
export function distToSeg(s, x, y) {
  if (!s.len) return Math.hypot(x - s.ax, y - s.ay);
  const t = Math.max(0, Math.min(1, ((x - s.ax) * s.dx + (y - s.ay) * s.dy) / (s.len * s.len)));
  return Math.hypot(x - (s.ax + t * s.dx), y - (s.ay + t * s.dy));
}

/** A circle of radius r at x, y touches no wall (of any kind: glass and low cover stop a body too). */
export function freeAt(world, x, y, r) {
  if (x < world.x0 + r || x > world.x1 - r || y < world.y0 + r || y > world.y1 - r) return false;
  for (const s of nearSegs(world, x, y, r)) if (distToSeg(s, x, y) < r) return false;
  return true;
}

/**
 * The first thing a ray meets. Sight and shots are stopped by solid walls only (glass and low cover let them pass); `collect`, when
 * given, is an array that gets every see-through surface met before that, each { t, seg, u }. Returns { t, seg, u } or null within maxT.
 */
export function castRay(world, ox, oy, dx, dy, maxT = Infinity, collect = null) {
  const g = world.sg;
  if (++g.ray > 2e9) { g.ray = 1; g.stamp.fill(0); }
  const rid = g.ray;
  let i = Math.floor((ox - world.x0) / GRID), j = Math.floor((oy - world.y0) / GRID);
  i = Math.max(0, Math.min(g.gc - 1, i)); j = Math.max(0, Math.min(g.gr - 1, j));
  const stepX = dx > 0 ? 1 : -1, stepY = dy > 0 ? 1 : -1;
  const tDX = Math.abs(dx) > 1e-12 ? GRID / Math.abs(dx) : Infinity, tDY = Math.abs(dy) > 1e-12 ? GRID / Math.abs(dy) : Infinity;
  let tMX = Math.abs(dx) > 1e-12 ? (world.x0 + (dx > 0 ? i + 1 : i) * GRID - ox) / dx : Infinity;
  let tMY = Math.abs(dy) > 1e-12 ? (world.y0 + (dy > 0 ? j + 1 : j) * GRID - oy) / dy : Infinity;
  let best = maxT, hit = null, hu = 0, seen = collect ? [] : null;
  for (let guard = 0; guard < 4000; guard++) {
    for (const s of g.cells[j * g.gc + i]) {
      if (g.stamp[s.i] === rid) continue;
      g.stamp[s.i] = rid;
      const den = dx * s.dy - dy * s.dx;
      if (den > -1e-12 && den < 1e-12) continue;
      const wx = s.ax - ox, wy = s.ay - oy;
      const t = (wx * s.dy - wy * s.dx) / den;
      if (t <= 1e-6 || t >= best) continue;
      const u = (wx * dy - wy * dx) / den;
      if (u < 0 || u > 1) continue;
      if (s.solid) { best = t; hit = s; hu = u; } else if (seen) seen.push({ t, seg: s, u });
    }
    const exit = Math.min(tMX, tMY);
    if (exit >= best || exit > maxT) break;
    if (tMX < tMY) { i += stepX; tMX += tDX; } else { j += stepY; tMY += tDY; }
    if (i < 0 || j < 0 || i >= g.gc || j >= g.gr) break;
  }
  if (collect) { for (const h of seen) if (h.t < best) collect.push(h); collect.sort((a, b) => a.t - b.t); }
  return hit ? { t: best, seg: hit, u: hu } : null;
}

/** Nothing solid between two points. */
export function clearLine(world, x0, y0, x1, y1) {
  const dx = x1 - x0, dy = y1 - y0, d = Math.hypot(dx, dy);
  if (d < 1e-9) return true;
  return !castRay(world, x0, y0, dx / d, dy / d, d - 1e-3);
}

/** Move a circle by (dx, dy) and slide along what it meets: → { x, y, hit } (hit: it touched a wall). A long move is taken in small
 *  steps, so it never jumps through a thin wall. */
export function moveCircle(world, x, y, dx, dy, r) {
  const steps = Math.max(1, Math.ceil(Math.hypot(dx, dy) / (r * 0.8)));
  let nx = x, ny = y, hit = false;
  for (let k = 0; k < steps; k++) {
    nx += dx / steps; ny += dy / steps;
    const near = nearSegs(world, nx, ny, r + 0.1);
    for (let pass = 0; pass < 4; pass++) {
      let moved = false;
      for (const s of near) {
        const t = s.len ? Math.max(0, Math.min(1, ((nx - s.ax) * s.dx + (ny - s.ay) * s.dy) / (s.len * s.len))) : 0;
        const px = s.ax + t * s.dx, py = s.ay + t * s.dy;
        const vx = nx - px, vy = ny - py, d = Math.hypot(vx, vy);
        if (d < r) {
          hit = true; moved = true;
          if (d > 1e-9) { nx = px + (vx / d) * (r + 1e-4); ny = py + (vy / d) * (r + 1e-4); }
          else { nx += s.nx * (r + 1e-4); ny += s.ny * (r + 1e-4); }
        }
      }
      if (!moved) break;
    }
  }
  return { x: nx, y: ny, hit };
}

// ---- the walking grid: where a person can be, and how to get there ------------------------------------------------------------------

function buildGrid(world) {
  const cols = Math.max(1, Math.ceil((world.x1 - world.x0) / CELL)), rows = Math.max(1, Math.ceil((world.y1 - world.y0) / CELL));
  const blocked = new Uint8Array(cols * rows);
  const R = 0.45;
  for (const s of world.segs) {
    const i0 = Math.max(0, Math.floor((Math.min(s.ax, s.bx) - R - world.x0) / CELL)), i1 = Math.min(cols - 1, Math.floor((Math.max(s.ax, s.bx) + R - world.x0) / CELL));
    const j0 = Math.max(0, Math.floor((Math.min(s.ay, s.by) - R - world.y0) / CELL)), j1 = Math.min(rows - 1, Math.floor((Math.max(s.ay, s.by) + R - world.y0) / CELL));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      if (distToSeg(s, world.x0 + (i + 0.5) * CELL, world.y0 + (j + 0.5) * CELL) < R) blocked[j * cols + i] = 1;
    }
  }
  // the largest open region is the level; a pocket a wall closes off is nobody's place
  const comp = new Int32Array(cols * rows).fill(-1), sizes = [];
  const stack = [];
  for (let k = 0; k < comp.length; k++) {
    if (blocked[k] || comp[k] >= 0) continue;
    const id = sizes.length; let n = 0;
    stack.push(k); comp[k] = id;
    while (stack.length) {
      const c = stack.pop(); n++;
      const ci = c % cols, cj = (c - ci) / cols;
      for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const i = ci + di, j = cj + dj;
        if (i < 0 || j < 0 || i >= cols || j >= rows) continue;
        const q = j * cols + i;
        if (!blocked[q] && comp[q] < 0) { comp[q] = id; stack.push(q); }
      }
    }
    sizes.push(n);
  }
  let big = 0;
  for (let i = 1; i < sizes.length; i++) if (sizes[i] > sizes[big]) big = i;
  const mask = new Uint8Array(cols * rows);
  let open = 0;
  for (let k = 0; k < mask.length; k++) if (sizes.length && comp[k] === big) { mask[k] = 1; open++; }
  Object.assign(world, { cols, rows, mask, open });
}

export const cellOf = (world, x, y) => {
  const i = Math.floor((x - world.x0) / CELL), j = Math.floor((y - world.y0) / CELL);
  return i < 0 || j < 0 || i >= world.cols || j >= world.rows ? -1 : j * world.cols + i;
};
export const cellCentre = (world, k) => { const i = k % world.cols, j = (k - i) / world.cols; return { x: world.x0 + (i + 0.5) * CELL, y: world.y0 + (j + 0.5) * CELL }; };

/** The open place nearest to x, y (the same point when it is open). */
export function nearestOpen(world, x, y) {
  const k0 = cellOf(world, x, y);
  if (k0 >= 0 && world.mask[k0]) return { x, y };
  let best = null, bd = Infinity;
  for (let k = 0; k < world.mask.length; k++) {
    if (!world.mask[k]) continue;
    const c = cellCentre(world, k), d = (c.x - x) ** 2 + (c.y - y) ** 2;
    if (d < bd) { bd = d; best = c; }
  }
  return best;
}

/** A random open place: { x, y }; `away` = [{x, y}] places to keep far from (tries a few and takes the farthest). */
export function sampleOpen(world, rand, away = [], tries = 1) {
  const open = world.openList || (world.openList = (() => { const l = []; for (let k = 0; k < world.mask.length; k++) if (world.mask[k]) l.push(k); return l; })());
  if (!open.length) return { x: world.width / 2, y: world.height / 2 };
  let best = null, bd = -1;
  for (let n = 0; n < Math.max(1, tries); n++) {
    const c = cellCentre(world, open[Math.floor(rand() * open.length)]);
    const p = { x: c.x + (rand() - 0.5) * CELL * 0.6, y: c.y + (rand() - 0.5) * CELL * 0.6 };
    const d = away.length ? Math.min(...away.map((a) => Math.hypot(a.x - p.x, a.y - p.y))) : 0;
    if (d > bd) { bd = d; best = p; }
  }
  return best;
}

/** A shortest walk from one place to another over the grid: [{x, y}] (the first step to the last, the goal itself last), or null. */
export function findPath(world, x0, y0, x1, y1) {
  const a = cellOf(world, x0, y0), b = cellOf(world, x1, y1);
  if (a < 0 || b < 0) return null;
  const from = nearestCell(world, a), to = nearestCell(world, b);
  if (from < 0 || to < 0) return null;
  const prev = new Int32Array(world.mask.length).fill(-2);
  const queue = [from]; prev[from] = -1;
  let head = 0;
  while (head < queue.length && prev[to] === -2) {
    const c = queue[head++], ci = c % world.cols, cj = (c - ci) / world.cols;
    for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
      const i = ci + di, j = cj + dj;
      if (i < 0 || j < 0 || i >= world.cols || j >= world.rows) continue;
      const q = j * world.cols + i;
      if (!world.mask[q] || prev[q] !== -2) continue;
      if (di && dj && (!world.mask[cj * world.cols + i] || !world.mask[j * world.cols + ci])) continue;   // no cutting a corner
      prev[q] = c; queue.push(q);
    }
  }
  if (prev[to] === -2) return null;
  const out = [];
  for (let c = to; c >= 0 && c !== from; c = prev[c]) out.push(cellCentre(world, c));
  out.reverse();
  out.push({ x: x1, y: y1 });
  return out;
}

function nearestCell(world, k) {
  if (k >= 0 && world.mask[k]) return k;
  const c = k >= 0 ? cellCentre(world, k) : null;
  if (!c) return -1;
  let best = -1, bd = Infinity;
  for (let q = 0; q < world.mask.length; q++) {
    if (!world.mask[q]) continue;
    const p = cellCentre(world, q), d = (p.x - c.x) ** 2 + (p.y - c.y) ** 2;
    if (d < bd) { bd = d; best = q; }
  }
  return best;
}
