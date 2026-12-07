/* SPDX-License-Identifier: Apache-2.0 */
/**
 * symbols.js: the drawn symbols of the fluid power parts (FX.760). DOM-free, no CadCraft import.
 * Our own code after the usual conventions of ISO 1219-1 (a square per valve position with flow arrows and blocked ports, a spring or a solenoid at
 * each end, a cylinder outline with piston and rod, a circle with a filled triangle for a hydraulic pump, an open triangle for air, a tank, an
 * accumulator, a diamond for a filter, a gauge circle). We have NOT read ISO 1219-1 in the original: the symbols are not checked against the standard.
 *
 * Coordinates are drawing units, y up, the insert point is the origin; the grid is GRID = 10 and every port lies on it.
 *   symbolOf(type, attrs) -> { entities, ports: [{ name, x, y, dx, dy }], live, variant, bounds }
 * `attrs` only picks a variant of the drawing where the parameter changes the picture (a valve that is open at rest, the centre of a 4/3 valve).
 * `live` tells the Live drawing where things move: a cylinder's piston travel and the squares of a valve.
 */
export const GRID = 10;
export const SQ = 40;
const D = Math.PI / 180;
const L = (x1, y1, x2, y2) => ({ type: 'line', x1, y1, x2, y2 });
const PL = (pts, closed = false) => ({ type: 'poly', closed, pts: pts.map(([x, y]) => ({ x, y, b: 0 })) });
const RECT = (x0, y0, x1, y1) => PL([[x0, y0], [x1, y0], [x1, y1], [x0, y1]], true);
const C = (cx, cy, r) => ({ type: 'circle', cx, cy, r });
const A = (cx, cy, r, d0, d1) => ({ type: 'arc', cx, cy, r, a0: d0 * D, a1: d1 * D });
const FILL = (pts) => ({ type: 'hatch', solid: true, loops: [pts.flat()] });
const TX = (x, y, s, h = 8) => ({ type: 'text', x, y, h, rot: 0, s, ha: 'center', va: 'middle' });
/** an arrow from a to b with a filled head at b */
function arrow(x1, y1, x2, y2, hs = 5) {
  const a = Math.atan2(y2 - y1, x2 - x1), c = Math.cos(a), s = Math.sin(a);
  const hx = x2 - c * hs, hy = y2 - s * hs;
  return [L(x1, y1, hx, hy), FILL([[x2, y2], [hx - s * hs * 0.45, hy + c * hs * 0.45], [hx + s * hs * 0.45, hy - c * hs * 0.45]])];
}
/** a zigzag spring along x from x1 to x2 at height y */
function spring(x1, x2, y = 0, amp = 6, n = 4) {
  const pts = [[x1, y]];
  for (let i = 0; i < n; i++) { const a = x1 + (x2 - x1) * (i + 0.25) / n, b = x1 + (x2 - x1) * (i + 0.75) / n; pts.push([a, y + amp], [b, y - amp]); }
  pts.push([x2, y]);
  return PL(pts);
}
const solenoid = (x0, x1) => [RECT(x0, -10, x1, 10), L(x0, -10, x1, 10)];
const stub = (x, y, dx, dy, from) => L(x, y, x - dx * from, y - dy * from);

// ------------------------------------------------------------------------------------------------ valves
/** per valve: squares n, width w, which square the lines connect to (rest), the ports on it, and what each square shows. A path ['P','A'] is a flow arrow, ['T'] a blocked port. */
const VALVES = {
  valve22: { w: 40, ports: { P: [0, 0], A: [0, 1] }, pos: [[['P', 'A']], [['P'], ['A']]], noPos: [[['P'], ['A']], [['P', 'A']]], ends: ['sol', 'spring'] },
  valve32: { w: 40, ports: { P: [-10, 0], T: [10, 0], A: [-10, 1] }, pos: [[['P', 'A'], ['T']], [['A', 'T'], ['P']]], noPos: [[['A', 'T'], ['P']], [['P', 'A'], ['T']]], ends: ['sol', 'spring'] },
  valve42: { w: 40, ports: { P: [-10, 0], T: [10, 0], A: [-10, 1], B: [10, 1] }, pos: [[['P', 'A'], ['B', 'T']], [['P', 'B'], ['A', 'T']]], ends: ['sol', 'spring'] },
  valve52: { w: 60, ports: { EA: [-20, 0], P: [0, 0], EB: [20, 0], A: [-20, 1], B: [20, 1] }, pos: [[['P', 'A'], ['B', 'EB']], [['P', 'B'], ['A', 'EA']]], ends: ['sol', 'spring'] },
  valve43: { w: 40, ports: { P: [-10, 0], T: [10, 0], A: [-10, 1], B: [10, 1] }, ends: ['sol', 'sol'] },
};
const CENTRES = { closed: [['P'], ['T'], ['A'], ['B']], open: [['P', 'T'], ['A', 'B'], ['P', 'A'], ['B', 'T']], tandem: [['P', 'T'], ['A'], ['B']], float: [['A', 'T'], ['B', 'T'], ['P']] };
export const CENTRE_NAMES = Object.keys(CENTRES);
const squarePaths = (ports, w, ox, paths, out) => {
  const pt = (n) => { const [x, top] = ports[n]; return { x: ox + x, y: top ? SQ / 2 : -SQ / 2, top }; };
  for (const path of paths) {
    if (path.length === 1) {   // a blocked port: a short stem and a bar
      const p = pt(path[0]), s = p.top ? -1 : 1;
      out.push(L(p.x, p.y, p.x, p.y + s * 6), L(p.x - 5, p.y + s * 6, p.x + 5, p.y + s * 6));
    } else {
      const a = pt(path[0]), b = pt(path[1]);
      if (a.top === b.top) { const s = a.top ? -1 : 1, yy = a.y + s * 9; out.push(L(a.x, a.y, a.x, yy), L(a.x, yy, b.x, yy), ...arrow(b.x, yy, b.x, b.y, 4)); }
      else out.push(...arrow(a.x, a.y, b.x, b.y, 5));
    }
  }
};
function valveSymbol(type, attrs) {
  const v = VALVES[type], w = v.w, out = [], ports = [];
  let squares, variant = '';
  if (type === 'valve43') {
    const c = CENTRES[attrs.CENTRE] ? attrs.CENTRE : 'closed';
    variant = c === 'closed' ? '' : '_' + c.toUpperCase();
    squares = [[['P', 'A'], ['B', 'T']], CENTRES[c], [['P', 'B'], ['A', 'T']]];   // +1 on the left, the centre, -1 on the right
  } else if (attrs.NORMALLYOPEN === '1' && v.noPos) { variant = '_NO'; squares = v.noPos; }
  else squares = v.pos;
  const n = squares.length, rest = n === 3 ? 1 : n - 1;
  squares.forEach((paths, i) => {
    const ox = (i - rest) * w;
    out.push(RECT(ox - w / 2, -SQ / 2, ox + w / 2, SQ / 2));
    squarePaths(v.ports, w, ox, paths, out);
  });
  for (const [name, [x, top]] of Object.entries(v.ports)) {
    const y = top ? SQ : -SQ, s = top ? 1 : -1;
    out.push(L(x, s * SQ / 2, x, y));
    out.push(TX(x, y + s * 7, name, 6));
    ports.push({ name, x, y, dx: 0, dy: s });
  }
  const xl = -rest * w - w / 2, xr = (n - 1 - rest) * w + w / 2;
  if (v.ends[0] === 'sol') out.push(...solenoid(xl - 20, xl)); else out.push(spring(xl - 30, xl));
  if (v.ends[1] === 'sol') out.push(...solenoid(xr, xr + 20)); else out.push(spring(xr, xr + 30));
  return { entities: out, ports, variant, live: { kind: 'valve', n, w, rest, size: SQ } };
}

// ------------------------------------------------------------------------------------------------ the rest
const BUILD = {
  orifice: () => ({ entities: [L(-40, 0, 40, 0), A(-14, 0, 12, -50, 50), A(14, 0, 12, 130, 230)], ports: [{ name: 'A', x: -40, y: 0, dx: -1, dy: 0 }, { name: 'B', x: 40, y: 0, dx: 1, dy: 0 }] }),
  check: () => ({ entities: [L(-40, 0, -6, 0), L(10, 0, 40, 0), PL([[8, 10], [-6, 0], [8, -10]]), C(1, 0, 5), TX(-30, 8, 'A', 5), TX(30, 8, 'B', 5)], ports: [{ name: 'A', x: -40, y: 0, dx: -1, dy: 0 }, { name: 'B', x: 40, y: 0, dx: 1, dy: 0 }] }),
  flowcontrol1: () => ({ entities: [L(-40, 0, 40, 0), A(-9, 0, 9, -50, 50), A(9, 0, 9, 130, 230), ...arrow(-14, -12, 14, 12, 4),
    PL([[-30, 0], [-30, 24], [-8, 24]]), PL([[8, 24], [30, 24], [30, 0]]), PL([[8, 32], [-4, 24], [8, 16]]), C(2, 24, 4.5)], ports: [{ name: 'A', x: -40, y: 0, dx: -1, dy: 0 }, { name: 'B', x: 40, y: 0, dx: 1, dy: 0 }] }),
  gauge: () => ({ entities: [C(0, 0, 15), L(-6, -6, 7, 9), L(0, -15, 0, -40)], ports: [{ name: 'P', x: 0, y: -40, dx: 0, dy: -1 }] }),
  flowmeter: () => ({ entities: [L(-40, 0, -15, 0), L(15, 0, 40, 0), C(0, 0, 15), TX(0, 0, 'Q', 11)], ports: [{ name: 'A', x: -40, y: 0, dx: -1, dy: 0 }, { name: 'B', x: 40, y: 0, dx: 1, dy: 0 }] }),
  filter: () => ({ entities: [L(-40, 0, -20, 0), L(20, 0, 40, 0), PL([[-20, 0], [0, 20], [20, 0], [0, -20]], true), L(-8, 12, -4, 8), L(0, 4, 4, 0), L(8, -4, 12, -8)], ports: [{ name: 'A', x: -40, y: 0, dx: -1, dy: 0 }, { name: 'B', x: 40, y: 0, dx: 1, dy: 0 }] }),
  line: () => ({ entities: [L(-40, 0, -25, 0), L(25, 0, 40, 0), RECT(-25, -7, 25, 7), TX(0, 0, 'L', 6)], ports: [{ name: 'A', x: -40, y: 0, dx: -1, dy: 0 }, { name: 'B', x: 40, y: 0, dx: 1, dy: 0 }] }),
  tank: () => ({ entities: [L(0, 0, 0, -30), PL([[-30, -10], [-30, -40], [30, -40], [30, -10]])], ports: [{ name: 'T', x: 0, y: 0, dx: 0, dy: 1 }] }),
  primemover: () => ({ entities: [C(0, 0, 20), TX(0, 0, 'M', 14), L(20, 0, 40, 0)], ports: [{ name: 'M', x: 40, y: 0, dx: 1, dy: 0 }] }),
  pump: () => ({ entities: [C(0, 0, 20), FILL([[0, 20], [-10, 3], [10, 3]]), L(0, 20, 0, 40), L(0, -20, 0, -40), L(-20, 0, -40, 0), TX(-7, 40 + 7, 'P', 6), TX(7, -47, 'S', 6)], ports: [{ name: 'P', x: 0, y: 40, dx: 0, dy: 1 }, { name: 'S', x: 0, y: -40, dx: 0, dy: -1 }, { name: 'M', x: -40, y: 0, dx: -1, dy: 0 }] }),
  motor: () => ({ entities: [C(0, 0, 20), FILL([[0, 3], [-10, 18], [10, 18]]), L(0, 20, 0, 40), L(0, -20, 0, -40), L(20, 2, 40, 2), L(20, -2, 40, -2), TX(8, 40, 'A', 6), TX(8, -40, 'B', 6)], ports: [{ name: 'A', x: 0, y: 40, dx: 0, dy: 1 }, { name: 'B', x: 0, y: -40, dx: 0, dy: -1 }] }),
  accumulator: () => ({ entities: [C(0, 0, 20), L(-20, 6, 20, 6), FILL([[-19, 8], [19, 8], [15, 15], [0, 19.5], [-15, 15]]), L(0, -20, 0, -40)], ports: [{ name: 'P', x: 0, y: -40, dx: 0, dy: -1 }] }),
  relief: () => ({ entities: [RECT(-20, -20, 20, 20), ...arrow(-8, -14, -8, 14, 5), L(0, 20, 0, 40), L(0, -20, 0, -40), spring(20, 40, 0), PL([[0, 30], [-30, 30], [-30, 0], [-20, 0]]), TX(8, 46, 'P', 6), TX(8, -46, 'T', 6)], ports: [{ name: 'P', x: 0, y: 40, dx: 0, dy: 1 }, { name: 'T', x: 0, y: -40, dx: 0, dy: -1 }] }),
  reducer: () => ({ entities: [RECT(-20, -20, 20, 20), ...arrow(0, 14, 0, -14, 5), L(0, 20, 0, 40), L(0, -20, 0, -40), spring(20, 40, 0), PL([[0, -30], [-30, -30], [-30, 0], [-20, 0]]), TX(8, 46, 'P', 6), TX(8, -46, 'A', 6)], ports: [{ name: 'P', x: 0, y: 40, dx: 0, dy: 1 }, { name: 'A', x: 0, y: -40, dx: 0, dy: -1 }] }),
  regulator: () => ({ entities: [RECT(-20, -20, 20, 20), ...arrow(0, 14, 0, -14, 5), L(0, 20, 0, 40), L(0, -20, 0, -40), spring(20, 40, 0), PL([[0, -30], [-30, -30], [-30, 0], [-20, 0]]), PL([[-8, 20], [-14, 28], [-2, 28]], true), TX(8, 46, 'P', 6), TX(8, -46, 'A', 6)], ports: [{ name: 'P', x: 0, y: 40, dx: 0, dy: 1 }, { name: 'A', x: 0, y: -40, dx: 0, dy: -1 }] }),
  quickexhaust: () => ({ entities: [RECT(-20, -20, 20, 20), L(-40, 0, -20, 0), L(20, 0, 40, 0), L(0, -20, 0, -40), ...arrow(-12, 0, 12, 0, 5), PL([[-6, -4], [6, -4], [0, -14]], true), TX(-32, 8, 'P', 6), TX(32, 8, 'A', 6), TX(8, -40, 'R', 6)], ports: [{ name: 'P', x: -40, y: 0, dx: -1, dy: 0 }, { name: 'A', x: 40, y: 0, dx: 1, dy: 0 }, { name: 'R', x: 0, y: -40, dx: 0, dy: -1 }] }),
  airsupply: () => ({ entities: [C(0, 0, 14), PL([[-5, 7], [8, 0], [-5, -7]], true), L(14, 0, 40, 0)], ports: [{ name: 'P', x: 40, y: 0, dx: 1, dy: 0 }] }),
  reservoir: () => ({ entities: [C(0, 0, 20), L(0, 20, 0, 40)], ports: [{ name: 'P', x: 0, y: 40, dx: 0, dy: 1 }] }),
  exhaust: () => ({ entities: [L(0, 0, 0, -10), PL([[-10, -10], [10, -10], [0, -28]], true), L(-8, -34, 8, -34)], ports: [{ name: 'P', x: 0, y: 0, dx: 0, dy: 1 }] }),
  cylinder2: () => ({ entities: [RECT(-80, -15, 80, 15), L(-40, -15, -40, 15), L(-37, -15, -37, 15), RECT(-37, -3, 120, 3), L(120, -9, 120, 9), L(-60, 15, -60, 40), L(60, -15, 60, -40), TX(-60, 47, 'A', 6), TX(60, -47, 'B', 6)],
    ports: [{ name: 'A', x: -60, y: 40, dx: 0, dy: 1 }, { name: 'B', x: 60, y: -40, dx: 0, dy: -1 }], live: { kind: 'cylinder', body: [-80, 80], y: [-15, 15], pistonFrom: -40, pistonTo: 40, rodEnd: 120, rodHalf: 3 } }),
  cylinder1: () => ({ entities: [RECT(-60, -15, 60, 15), L(-20, -15, -20, 15), L(-17, -15, -17, 15), L(-17, 0, 100, 0), spring(-17, 56, 0, 7, 5), L(100, -9, 100, 9), L(-40, 15, -40, 40), TX(-40, 47, 'A', 6)],
    ports: [{ name: 'A', x: -40, y: 40, dx: 0, dy: 1 }], live: { kind: 'cylinder', body: [-60, 60], y: [-15, 15], pistonFrom: -20, pistonTo: 40, rodEnd: 100, rodHalf: 0 } }),
};

/** one point turned `k` quarter turns counter-clockwise about the origin */
const turnPt = (k, x, y) => { switch (((k % 4) + 4) % 4) { case 1: return [-y, x]; case 2: return [-x, -y]; case 3: return [y, -x]; default: return [x, y]; } };
/** the geometry of a symbol turned k quarter turns: lines and shapes turn, TEXT STAYS UPRIGHT (only its place turns), so a part drawn turned still reads */
function turnSymbol(s, k) {
  if (!k) return s;
  const P = (x, y) => turnPt(k, x, y), r = k * Math.PI / 2;
  const entities = s.entities.map((e) => {
    if (e.type === 'line') { const [x1, y1] = P(e.x1, e.y1), [x2, y2] = P(e.x2, e.y2); return { ...e, x1, y1, x2, y2 }; }
    if (e.type === 'poly') return { ...e, pts: e.pts.map((q) => { const [x, y] = P(q.x, q.y); return { ...q, x, y }; }) };
    if (e.type === 'circle') { const [cx, cy] = P(e.cx, e.cy); return { ...e, cx, cy }; }
    if (e.type === 'arc') { const [cx, cy] = P(e.cx, e.cy); return { ...e, cx, cy, a0: e.a0 + r, a1: e.a1 + r }; }
    if (e.type === 'hatch') return { ...e, loops: e.loops.map((l) => { const o = []; for (let i = 0; i + 1 < l.length; i += 2) o.push(...P(l[i], l[i + 1])); return o; }) };
    if (e.type === 'text') { const [x, y] = P(e.x, e.y); return { ...e, x, y }; }
    return e;
  });
  const ports = s.ports.map((p) => { const [x, y] = P(p.x, p.y), [dx, dy] = P(p.dx, p.dy); return { ...p, x, y, dx, dy }; });
  return { ...s, entities, ports };
}
/** the symbol of a part type; `attrs` pick the variant where the parameter changes the picture; `turns` = quarter turns counter-clockwise (the block is drawn turned, text upright) */
export function symbolOf(type, attrs = {}, turns = 0) {
  let s;
  if (VALVES[type]) s = valveSymbol(type, attrs);
  else if (BUILD[type]) s = BUILD[type](attrs);
  else throw new Error('no symbol for ' + type);   // i18n-ignore (a programming error)
  s.variant = s.variant || '';
  const k = ((turns % 4) + 4) % 4, t = turnSymbol(s, k);
  return { ...t, turns: k, turn: (x, y) => turnPt(k, x, y), bounds: boundsOf(t.entities, t.ports) };
}
export const SYMBOL_TYPES = [...Object.keys(VALVES), ...Object.keys(BUILD)];
/** the variants a type can have: [{ suffix, attrs }] (the block name gets the suffix) */
export function variantsOf(type) {
  if (type === 'valve43') return CENTRE_NAMES.map((c) => ({ suffix: c === 'closed' ? '' : '_' + c.toUpperCase(), attrs: { CENTRE: c } }));
  if (type === 'valve22' || type === 'valve32') return [{ suffix: '', attrs: {} }, { suffix: '_NO', attrs: { NORMALLYOPEN: '1' } }];
  return [{ suffix: '', attrs: {} }];
}
/** which variant a part's attributes ask for (the keeper switches the block to match) */
export function variantFor(type, attrs = {}) {
  if (type === 'valve43') { const c = String(attrs.CENTRE || 'closed').toLowerCase(); return c === 'closed' || !CENTRES[c] ? '' : '_' + c.toUpperCase(); }
  if (type === 'valve22' || type === 'valve32') return String(attrs.NORMALLYOPEN) === '1' ? '_NO' : '';
  return '';
}

function boundsOf(entities, ports) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  const add = (x, y) => { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); };
  for (const e of entities) {
    if (e.type === 'line') { add(e.x1, e.y1); add(e.x2, e.y2); }
    else if (e.type === 'circle' || e.type === 'arc') { add(e.cx - e.r, e.cy - e.r); add(e.cx + e.r, e.cy + e.r); }
    else if (e.type === 'poly') for (const p of e.pts) add(p.x, p.y);
    else if (e.type === 'hatch') for (const l of e.loops) for (let i = 0; i + 1 < l.length; i += 2) add(l[i], l[i + 1]);
    else if (e.type === 'text') add(e.x, e.y);
  }
  for (const p of ports) add(p.x, p.y);
  return { x0, y0, x1, y1 };
}
