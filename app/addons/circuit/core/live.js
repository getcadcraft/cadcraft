/* SPDX-License-Identifier: Apache-2.0 */
/**
 * live.js — Live mode of the Circuit add-on (0.12 CL.1), the engine half. DOM-free.
 *
 * A live session keeps one solver state and moves it forward in small time steps, one at a time, as the page asks for them. It drives lib/em's own
 * transient machinery (the same companion models and Newton iteration as Circuit.tran: trapezoidal after the first step, backward Euler on the first,
 * a failed step halved up to twelve times), so a live run and a run-then-read transient on the same sheet and the same step give the same numbers
 * (the Node test compares them to rounding). Parts keep their state across a change made while it runs: a switch flipped, a value turned, a source
 * changed take effect at the next step, with the capacitor charges and inductor currents as they were. A change the solver cannot take in place
 * (a new wire, a part added, a series resistance of a device model) asks for a fresh session; the caller restarts from the operating point.
 *
 * Also here: which part parameters are live controls (contract with the parts lane: a parameter with `live: true`, `min` / `max` for a number,
 * `kind: 'bool'` for a two-state part; today's switch and every value are controls too), the voltage colour scale, the current in each drawn wire
 * (Kirchhoff on the wires of each net: a spanning tree, flows summed from the leaves), and the readings shown on hover.
 *
 * Methods and sources: modified nodal analysis with trapezoidal / backward-Euler companion models (Ho, Ruehli, Brennan 1975; Nagel, SPICE2 memo
 * ERL-M520, 1975) are the solver's own, in lib/em/circuit.js; nothing here changes them.
 */
import { parseValue, waveAt } from '../lib/em/index.js';
import { buildCircuit } from './netlist.js';
import { checkSheet } from './check.js';
import { PARTS } from './parts.js';
import { eng } from './charts.js';
import { indicators, indicatorRows } from './liveind.js';

const fromEngine = (probs) => (probs || []).map((p) => ({ key: 'run.engine', vars: { text: String(p.message || p.id) } }));
const isGnd = (n) => n === '0' || /^gnd$/i.test(n);

// ------------------------------------------------------------------------------------------------ live controls
/** The parameters that are controls today, before the parts lane flags any (a flag `live: false` on a parameter takes it out). */
export const DEFAULT_CONTROLS = {
  SW: ['closed'], R: ['value'], C: ['value'], L: ['value'], V: ['dc'], I: ['dc'], VAC: ['amp', 'freq'],
};

/**
 * controlsOf(sch) → [{ sym, tag, type, key, kind: 'bool' | 'num', min, max, log, unit, value (the text now) }].
 * A parameter is a control when the part says `live: true` or it is one of DEFAULT_CONTROLS (unless it says `live: false`).
 */
export function controlsOf(sch) {
  const out = [];
  for (const s of sch.symbols) {
    const def = PARTS[s.type]; if (!def) continue;
    for (const p of def.params) {
      const flag = p.live === true || (p.live !== false && (DEFAULT_CONTROLS[s.type] || []).includes(p.key));
      if (!flag) continue;
      const value = String(s.attrs[p.key] ?? '');
      if (p.kind === 'bool') { out.push({ sym: s.id, tag: s.tag, type: s.type, key: p.key, kind: 'bool', unit: '', value, momentary: !!p.momentary }); continue; }   // momentary: held down while the pointer is down (a push button)
      const sc = scaleFor(s.type, p, parseValue(value));
      out.push({ sym: s.id, tag: s.tag, type: s.type, key: p.key, kind: 'num', unit: p.unit || '', value, ...sc });
    }
  }
  return out;
}

/**
 * The range of a number control: the part's own min / max when it gives them; else a decade-per-step log scale from a hundredth to a hundred times
 * the value now for a value that must be positive, and twice its size either way for a source level.
 */
export function scaleFor(type, param, v0) {
  const pos = new Set(['R.value', 'C.value', 'L.value', 'VAC.amp', 'VAC.freq']).has(type + '.' + param.key);
  if (Number.isFinite(param.min) && Number.isFinite(param.max) && param.max > param.min) return { min: param.min, max: param.max, log: param.min > 0 && param.max / param.min >= 100 };
  if (pos && v0 > 0) return { min: v0 / 100, max: v0 * 100, log: true };
  const a = Number.isFinite(v0) && v0 !== 0 ? Math.abs(v0) : (param.unit === 'A' ? 1e-3 : 1);
  return { min: -2 * a, max: 2 * a, log: false };
}

export const valueToFrac = (c, v) => { const lo = c.log ? Math.log(c.min) : c.min, hi = c.log ? Math.log(c.max) : c.max, x = c.log ? Math.log(Math.max(v, c.min)) : v; return Math.max(0, Math.min(1, (x - lo) / (hi - lo))); };
export function fracToValue(c, f) {
  f = Math.max(0, Math.min(1, f));
  const v = c.log ? Math.exp(Math.log(c.min) + f * (Math.log(c.max) - Math.log(c.min))) : c.min + f * (c.max - c.min);
  return Number(v.toPrecision(3));
}

/** A number as a typed value the sheet and parseValue read back: 3 significant digits, SPICE suffixes (meg, not M). */
export function fmtSpice(v) {
  if (!Number.isFinite(v)) return '0';
  if (v === 0) return '0';
  const a = Math.abs(v), tab = [[1e12, 't'], [1e9, 'g'], [1e6, 'meg'], [1e3, 'k'], [1, ''], [1e-3, 'm'], [1e-6, 'u'], [1e-9, 'n'], [1e-12, 'p'], [1e-15, 'f']];
  for (const [m, s] of tab) if (a >= m * 0.9995) return String(Number((v / m).toPrecision(3))) + s;
  return String(Number(v.toPrecision(3)));
}

// ------------------------------------------------------------------------------------------------ voltage colours
/** Cold to hot through four stops; f in 0..1. Returns '#rrggbb'. */
const STOPS = ['#2563eb', '#0d9488', '#ca8a04', '#dc2626'];
export function voltageColor(f) {
  f = Number.isFinite(f) ? Math.max(0, Math.min(1, f)) : 0;
  const x = f * (STOPS.length - 1), i = Math.min(STOPS.length - 2, Math.floor(x)), u = x - i;
  const a = STOPS[i], b = STOPS[i + 1], ch = (s, k) => parseInt(s.slice(1 + 2 * k, 3 + 2 * k), 16);
  const m = (k) => Math.round(ch(a, k) + (ch(b, k) - ch(a, k)) * u).toString(16).padStart(2, '0');
  return '#' + m(0) + m(1) + m(2);
}
export const COLOR_STOPS = STOPS;

/** Round a bound outwards to 1, 2, 5 times a power of ten, so the scale moves rarely. */
function niceUp(x) { if (!(x > 0)) return 0; const p = Math.pow(10, Math.floor(Math.log10(x))), m = x / p; return (m <= 1 ? 1 : m <= 2 ? 2 : m <= 5 ? 5 : 10) * p; }

// ------------------------------------------------------------------------------------------------ the time scale of a circuit
/**
 * The resistance a dynamic element works against (0.12 round 2): the Thevenin resistance across its two terminals in the resistor network around it.
 * Method: nodal analysis (Ho, Ruehli, Brennan 1975), conductance matrix G of the resistors; the resistance between nodes a and b is Z_aa + Z_bb - 2 Z_ab with
 * Z the inverse of G, one node of the connected group taken as the reference (the effective resistance of a resistor network; Klein and Randic 1993).
 * Voltage sources and the output of an E source are shorts; current sources, capacitors, inductors, diodes, transistors, S switches and resistors of
 * 1e8 ohm and more are open. A relay coil driven by a gate with 50 ohm output resistance therefore sees 70 + 50 ohm, and a 10 megohm logic input on another
 * node does not count. resistanceReach(elements) → { between(a, b), near(a, b) }:
 *   between = the resistance as above, 0 when sources join the two nodes, null when no resistive path joins them (or the group has over 400 nodes);
 *   near = { rmin, rmax } of the resistors in the groups the two nodes belong to (the loop's own resistors), or null when they have none.
 */
const MAX_COMP = 400, R_OPEN = 1e8;
export function resistanceReach(els) {
  const up = new Map();                                                   // node -> parent: nodes joined by a source are one node
  const find = (a) => { if (!up.has(a)) up.set(a, a); let r = a; while (up.get(r) !== r) r = up.get(r); return r; };
  const join = (m, a, b) => { const ra = find2(m, a), rb = find2(m, b); if (ra !== rb) m.set(ra, rb); };
  const find2 = (m, a) => { if (!m.has(a)) m.set(a, a); let r = a; while (m.get(r) !== r) r = m.get(r); return r; };
  for (const e of els) if (e.kind === 'V' || e.kind === 'E') join(up, e.nodes[0], e.nodes[1]);
  const edges = [];                                                       // [node, node, conductance, resistance] on the merged nodes
  for (const e of els) if (e.kind === 'R' && e.p.value > 0 && e.p.value < R_OPEN) edges.push([find2(up, e.nodes[0]), find2(up, e.nodes[1]), 1 / e.p.value, e.p.value]);
  const grp = new Map();                                                  // merged node -> group (nodes joined by resistors)
  for (const [a, b] of edges) join(grp, a, b);
  const info = new Map();                                                 // group root -> { nodes, rmin, rmax, solved }
  for (const [a, b, , r] of edges) {
    const root = find2(grp, a); let g = info.get(root); if (!g) info.set(root, g = { nodes: new Set(), rmin: Infinity, rmax: 0, solved: undefined });
    g.nodes.add(a); g.nodes.add(b); g.rmin = Math.min(g.rmin, r); g.rmax = Math.max(g.rmax, r);
  }
  const groupOf = (n) => { if (!grp.has(n)) return null; return info.get(find2(grp, n)) || null; };
  const gnd = find2(up, '0');
  const solve = (g, root) => {
    if (g.solved) return g.solved;
    const nodes = [...g.nodes], ref = g.nodes.has(gnd) ? gnd : nodes[0], order = nodes.filter((n) => n !== ref), m = order.length, idx = new Map(order.map((n, i) => [n, i]));
    const out = { idx, Z: null };
    g.solved = out;
    if (nodes.length > MAX_COMP) return out;
    if (m === 0) { out.Z = []; return out; }
    const A = Array.from({ length: m }, () => new Float64Array(2 * m));
    for (const [a, b, c] of edges) {
      if (find2(grp, a) !== root || a === b) continue;
      const ia = idx.get(a), ib = idx.get(b);
      if (ia !== undefined) A[ia][ia] += c;
      if (ib !== undefined) A[ib][ib] += c;
      if (ia !== undefined && ib !== undefined) { A[ia][ib] -= c; A[ib][ia] -= c; }
    }
    for (let i = 0; i < m; i++) A[i][m + i] = 1;
    for (let c = 0; c < m; c++) {                                         // Gauss-Jordan with partial pivoting
      let p = c; for (let r = c + 1; r < m; r++) if (Math.abs(A[r][c]) > Math.abs(A[p][c])) p = r;
      if (!(Math.abs(A[p][c]) > 0)) return out;
      if (p !== c) { const tmp = A[p]; A[p] = A[c]; A[c] = tmp; }
      const d = A[c][c]; for (let k = 0; k < 2 * m; k++) A[c][k] /= d;
      for (let r = 0; r < m; r++) if (r !== c && A[r][c] !== 0) { const f = A[r][c]; for (let k = 0; k < 2 * m; k++) A[r][k] -= f * A[c][k]; }
    }
    out.Z = A.map((row) => row.slice(m));
    return out;
  };
  const between = (a, b) => {
    const na = find2(up, a), nb = find2(up, b);
    if (na === nb) return 0;
    const ga = groupOf(na), gb = groupOf(nb);
    if (!ga || ga !== gb) return null;
    const s = solve(ga, find2(grp, na)); if (!s.Z) return null;
    const ia = s.idx.get(na), ib = s.idx.get(nb), z = (i, j) => (i === undefined || j === undefined ? 0 : s.Z[i][j]);
    return Math.max(0, z(ia, ia) + z(ib, ib) - 2 * z(ia, ib));
  };
  const near = (a, b) => {
    const gs = new Set([groupOf(find2(up, a)), groupOf(find2(up, b))]); gs.delete(null);
    if (!gs.size) return null;
    let rmin = Infinity, rmax = 0; for (const g of gs) { rmin = Math.min(rmin, g.rmin); rmax = Math.max(rmax, g.rmax); }
    return { rmin, rmax };
  };
  return { between, near };
}

/**
 * A step and a characteristic time for a circuit. tau is the smallest of: C times the resistance it works against (at least 1 ohm), L over the
 * resistance it works against, and a fiftieth of a source period; the step is a fiftieth of that (clamped to 1 ns .. 10 ms). A typed step overrides it.
 * "The resistance it works against" is resistanceReach().between: the Thevenin resistance across the element's own terminals, so a relay coil next to a
 * 10 megohm logic input is judged by its own 70 ohm and its driver's output resistance, not by the 10 megohm elsewhere on the sheet (the whole-sheet rule gave
 * a 1 ns step there and a sheet that could not reach 20 ms). With no resistive path across it (a coil driven through a transistor), the resistors of its own
 * loop stand in (L over the largest of them, C times the smallest, from 1 ohm up); with none at all it adds no limit.
 */
export function timeScale(net) {
  const els = net.circuit.elements, reach = resistanceReach(els);
  let tau = Infinity;
  for (const e of els) {
    if (e.kind === 'C' || e.kind === 'L') {
      const r = reach.between(e.nodes[0], e.nodes[1]);
      if (r !== null) { if (e.kind === 'C') tau = Math.min(tau, e.p.value * Math.max(1, r)); else if (r > 0) tau = Math.min(tau, e.p.value / r); }
      else { const n = reach.near(e.nodes[0], e.nodes[1]); if (n) tau = Math.min(tau, e.kind === 'C' ? e.p.value * Math.max(1, n.rmin) : e.p.value / n.rmax); }
    }
    else if ((e.kind === 'V' || e.kind === 'I') && e.p.wave) {
      const w = e.p.wave;
      if (w.sin && w.sin.freq > 0) tau = Math.min(tau, 1 / w.sin.freq / 2);
      if (w.pulse) { const p = w.pulse; if (p.per > 0) tau = Math.min(tau, p.per / 2); if (p.pw > 0) tau = Math.min(tau, p.pw); }
    }
  }
  if (!Number.isFinite(tau)) tau = 1e-3;
  const dt = Math.min(1e-2, Math.max(1e-9, tau / 50));
  return { tau, dt };
}

// ------------------------------------------------------------------------------------------------ the session
const SERIES_KEYS = new Set(['rs', 'rc', 'rb', 're', 'rd']);

/**
 * createLive(sch, { dt }) → { ok:false, problems } or a session:
 *   t, dt, steps, setStep(dt), step() one step to the next multiple of dt, advance(seconds) steps until that much time has passed,
 *   setParam(symId, key, text) → 'ok' | 'rebuild', frame() → { t, nodeV, pinI, wireFlow, lo, hi }, readings(symId), wireReading(wireId),
 *   watch(node) / trace(node) → { t[], v[] }, failed (a problem row, once a step cannot be solved), net, tau.
 */
export function createLive(sch0, opts = {}) {
  let sch = sch0;
  if (!sch.symbols.length) return { ok: false, problems: [{ key: 'run.empty', vars: {} }] };
  const errors = checkSheet(sch).filter((r) => r.severity === 'error');
  if (errors.length) return { ok: false, problems: errors.map((r) => ({ key: r.key, vars: r.vars })) };
  const net = buildCircuit(sch), c = net.circuit;
  const ts = timeScale(net);
  const dt0 = opts.dt > 0 ? opts.dt : ts.dt;
  const method = opts.method || 'trap';
  // as Circuit.tran begins: expand, index, operating point, then the history of the dynamic elements
  c._els = c._expand();
  const op = c.op();
  if (!op.ok) return { ok: false, problems: fromEngine(op.problems) };
  const ix = c._index(), state = c._freshState(), o = c.opts, n = ix.size;
  let x = Float64Array.from(c._x0);
  const vfx = (nd) => (isGnd(nd) ? 0 : x[ix.map.get(nd) - 1]);
  const chargesAt = (e) => { const nl = c._nl(e, vfx, {}); return nl && nl.charges ? nl.charges.map((q) => q.q) : null; };
  for (const e of c._els) {
    const st = state.get(e.name);
    if (e.kind === 'C') { st.v = vfx(e.nodes[0]) - vfx(e.nodes[1]); st.i = 0; }
    if (e.kind === 'L') { st.i = x[ix.br.get(e.name)]; st.v = 0; }
    if ('DQM'.includes(e.kind)) { const q = chargesAt(e); if (q) { st.q = q; st.iq = q.map(() => 0); } }
  }
  const commitHistory = (h, trap) => {
    for (const e of c._els) {
      const st = state.get(e.name);
      if (e.kind === 'C') { const vn = vfx(e.nodes[0]) - vfx(e.nodes[1]), geq = (trap ? 2 : 1) * e.p.value / h; st.i = geq * (vn - st.v) - (trap ? st.i : 0); st.v = vn; }
      if (e.kind === 'L') { st.v = vfx(e.nodes[0]) - vfx(e.nodes[1]); st.i = x[ix.br.get(e.name)]; }
      if (st.q) { const q = chargesAt(e), kk = trap ? 2 : 1; st.iq = q.map((v, j) => kk * (v - st.q[j]) / h - (trap ? st.iq[j] : 0)); st.q = q; }
    }
  };

  const sim = { ok: true, net, tau: ts.tau, t: 0, dt: dt0, steps: 0, failed: null, attrs: new Map(), ix };
  let first = true, k = 0, t0 = 0;
  const watched = new Map();
  const sample = () => { for (const [node, tr] of watched) { tr.t.push(sim.t); tr.v.push(node === '0' ? 0 : vfx(node)); if (tr.t.length > 8000) { tr.t = tr.t.filter((_, i) => i % 2 === 0); tr.v = tr.v.filter((_, i) => i % 2 === 0); } } };
  for (const s of sch.symbols) sim.attrs.set(s.id, { ...s.attrs });

  /** The sheet object was replaced by one with the same parts and wires (undo, redo): look values up there from now on. */
  sim.rebind = (s) => { sch = s; };
  sim.setStep = (dt) => { if (!(dt > 0)) return; sim.dt = dt; t0 = sim.t; k = 0; };
  /** One step to the next multiple of dt (Circuit.tran's loop for one target). false once the solver cannot continue. */
  sim.step = () => {
    if (sim.failed) return false;
    k++; const target = t0 + k * sim.dt; let guard = 0, t = sim.t;
    while (target - t > sim.dt * 1e-9) {
      let h = target - t, ok = false;
      for (let tries = 0; tries < 12 && !ok; tries++) {
        const trap = method === 'trap' && !first, snap = new Map([...state].map(([kk, v]) => [kk, { ...v }]));
        const r = c._newton(ix, x, { t: t + h, h, trap, src: 1, gmin: o.gmin, state });
        if (r.ok) { x = r.x; commitHistory(h, trap); t += h; ok = true; first = false; }
        else { for (const [kk, v] of snap) state.set(kk, v); h /= 2; }
      }
      if (!ok || ++guard > 4096) { sim.failed = { key: 'circuit.live.nosolve', vars: { t: eng(t, 's') } }; sim.t = t; return false; }
    }
    sim.t = target; sim.steps++; sample(); return true;
  };
  /** Step until `seconds` of circuit time have passed (whole steps). */
  sim.advance = (seconds) => { const end = sim.t + seconds - sim.dt * 1e-9; while (sim.t < end) if (!sim.step()) return false; return true; };
  sim.watch = (node) => { if (!watched.has(node)) watched.set(node, { t: [], v: [] }); return watched.get(node); };
  sim.trace = (node) => watched.get(node) || null;
  sim.v = (node) => (node === '0' || isGnd(node) ? 0 : (ix.map.has(node) ? x[ix.map.get(node) - 1] : 0));
  sim.branchI = (name) => (ix.br.has(name) ? x[ix.br.get(name)] : 0);
  sim.nodeOfPin = (ref) => net.nodeOf.get(ref);

  // ---- a change made while it runs
  const elOf = (symId) => c.elements.find((e) => net.elementOf.get(e.name) === symId);
  const num = (a, key) => parseValue(String(a[key] ?? '').trim());
  /** Take a typed value into the running solver. 'ok' = taken (or nothing to take); 'rebuild' = this one needs a fresh session. */
  sim.setParam = (symId, key, text) => {
    const s = sch.symbol(symId), prev = sim.attrs.get(symId); if (!s || !prev) return 'rebuild';
    const a = { ...prev, [key]: String(text) }; sim.attrs.set(symId, a);
    const def = PARTS[s.type], e = elOf(symId); if (!e) return 'rebuild';
    const v = num(a, key), bad = !Number.isFinite(v);
    const r = take(def, e, a, key, v, bad);
    if (r === 'ok' && String(prev[key]) !== String(text)) first = true;   // as SPICE does at a break point: the next step is backward Euler, which starts the history afresh (trapezoidal would ring on the jump)
    return r;
  };
  const take = (def, e, a, key, v, bad) => {
    switch (def.elem) {
      case 'R': case 'C': case 'L': if (key !== 'value') return key === 'ic' ? 'ok' : 'rebuild'; if (!(v > 0)) return 'rebuild'; e.p.value = v; return 'ok';
      case 'SW': {
        const r = num(a, a.closed === 'yes' ? 'ron' : 'roff'); if (!(r > 0)) return 'rebuild';
        e.p.value = r; return 'ok';
      }
      case 'V': case 'I': if (key === 'dc' && !bad && !e.p.wave.sin && !e.p.wave.pulse) { e.p.wave.dc = v; return 'ok'; } return key === 'ac' ? 'ok' : 'rebuild';
      case 'VAC': {
        const w = e.p.wave.sin; if (bad || !w) return 'rebuild';
        if (key === 'amp') { w.amp = v; if (e.p.wave.ac) e.p.wave.ac.mag = v; return 'ok'; }
        if (key === 'off') { w.off = v; return 'ok'; }
        if (key === 'freq' && v > 0) { // keep the phase continuous: 2 pi f t + phi is the same just before and after
          const th = 2 * Math.PI * w.freq * sim.t + (w.phase || 0) * Math.PI / 180;
          w.phase = ((th - 2 * Math.PI * v * sim.t) * 180 / Math.PI) % 360; w.freq = v; return 'ok';
        }
        return 'rebuild';
      }
      case 'VPULSE': { const p = e.p.wave.pulse; if (bad || !p || !['v1', 'v2', 'td', 'tr', 'tf', 'pw', 'per'].includes(key)) return key === 'ac' ? 'ok' : 'rebuild'; p[key] = v; return 'ok'; }
      case 'OPAMP': if (key === 'gain' && v > 0) { e.p.gain = v; return 'ok'; } return 'rebuild';
      case 'D': case 'Q': case 'M': {
        if (key === 'imax') return 'ok';   // the LED's typed rating is read by liveind.js only, never by the solver
        const m = e.p.model; if (!m || typeof m !== 'object' || SERIES_KEYS.has(key)) return 'rebuild';
        const raw = String(a[key] ?? '').trim(); if (raw === '') { delete m[key]; return 'ok'; }
        if (bad) return 'rebuild'; m[key] = v; return 'ok';
      }
      default: return transplant(a, e);
    }
  };
  /**
   * A part the table above does not know (the parts lane's own: a potentiometer, a battery, a clock, a push button, a motor load): build the sheet's netlist again
   * and copy the values of this part's own solver elements into the running ones, in place, so their state stays. Blocks and elements added by the solver are not
   * touched; if the netlist does not come out the same shape, ask for a fresh session.
   */
  const transplant = (a, e) => {
    const symId = net.elementOf.get(e.name), fresh = buildCircuit(sch);
    if (fresh.problems.length || fresh.circuit.elements.length !== c.elements.length) return 'rebuild';
    for (const el of c.elements) {
      if (net.elementOf.get(el.name) !== symId) continue;
      const el2 = fresh.circuit.elements.find((q) => q.name === el.name && q.kind === el.kind);
      if (!el2) return 'rebuild';
      for (const k of Object.keys(el2.p)) { if (k === 'mutual') continue; el.p[k] = el2.p[k]; }
    }
    void a; return 'ok';
  };

  // ---- currents, per pin and per drawn wire
  /**
   * The current into each pin of each part. Every solver element a part made (a pot is two resistors, a battery a source and a resistor, a relay a coil and
   * contacts) gives the current it takes at each of its nodes; a part's pin then has the sum at the node it sits on, so the nodes inside the part cancel.
   */
  const pinCurrents = () => {
    const acc = new Map(), v = (nd) => sim.v(nd);
    const put = (symId, node, i) => { const nd = isGnd(node) ? '0' : node; let m = acc.get(symId); if (!m) acc.set(symId, (m = new Map())); m.set(nd, (m.get(nd) || 0) + i); };
    for (const e of c.elements) {
      const symId = net.elementOf.get(e.name); if (!symId) continue;
      const st = state.get(e.name), into = new Array(e.nodes.length).fill(0);
      if (e.kind === 'R') { into[0] = (v(e.nodes[0]) - v(e.nodes[1])) / e.p.value; into[1] = -into[0]; }
      else if (e.kind === 'S') { into[0] = c._swG(e, vfx) * (v(e.nodes[0]) - v(e.nodes[1])); into[1] = -into[0]; }
      else if (e.kind === 'C') { into[0] = st.i; into[1] = -st.i; }
      else if (e.kind === 'L' || e.kind === 'V' || e.kind === 'E') { into[0] = sim.branchI(e.name); into[1] = -into[0]; }
      else if (e.kind === 'I') { into[0] = waveAt(e.p.wave, sim.t); into[1] = -into[0]; }
      else if (e.kind === 'G') { into[0] = e.p.gm * (v(e.nodes[2]) - v(e.nodes[3])); into[1] = -into[0]; }
      else if ('DQM'.includes(e.kind)) {
        const e2 = c._els.find((q) => q.name === e.name) || e, nl = c._nl(e2, vfx, { ...state.get(e.name) });
        if (nl) e2.nodes.forEach((nd, i) => { let sum = 0; for (const r of nl.rows) if (r.node === nd) sum += r.i0; into[i] = sum; });
      }
      e.nodes.forEach((nd, i) => put(symId, nd, into[i]));
    }
    const out = new Map();
    for (const s of sch.symbols) { const m = acc.get(s.id); if (!m) continue; for (const p of PARTS[s.type].pins) { const nd = net.nodeOf.get(s.id + '.' + p.id); if (nd !== undefined) out.set(s.id + '.' + p.id, m.get(nd) || 0); } }
    return out;
  };

  /** Current in each drawn wire, signed from its `from` pin to its `to` pin: Kirchhoff on the wires of a net (a spanning tree, summed from the leaves). */
  const wireFlows = (pinI) => {
    const adj = new Map(), flow = new Map();
    for (const w of sch.wires) { for (const r of [w.from, w.to]) if (!adj.has(r)) adj.set(r, []); adj.get(w.from).push({ to: w.to, w }); adj.get(w.to).push({ to: w.from, w }); flow.set(w.id, 0); }
    const seen = new Set(), isGroundPin = (r) => { const s = sch.symbol(r.slice(0, r.lastIndexOf('.'))); return s && s.type === 'GND'; };
    const starts = [...adj.keys()].sort((p, q) => (isGroundPin(q) ? 1 : 0) - (isGroundPin(p) ? 1 : 0));
    for (const root of starts) {
      if (seen.has(root)) continue;
      const order = [], parent = new Map([[root, null]]); seen.add(root);
      for (let i = 0, q = [root]; i < q.length; i++) { const u = q[i]; order.push(u); for (const { to, w } of adj.get(u)) if (!seen.has(to)) { seen.add(to); parent.set(to, { u, w }); q.push(to); } }
      const sum = new Map(order.map((r) => [r, -(pinI.get(r) || 0)]));   // current the pin puts into the wires
      for (let i = order.length - 1; i > 0; i--) {
        const r = order[i], { u, w } = parent.get(r), f = sum.get(r);
        flow.set(w.id, w.from === r ? f : -f);   // f runs from r to its parent u
        sum.set(u, sum.get(u) + f);
      }
    }
    return flow;
  };

  // the colour scale only widens (to 1, 2, 5 steps), so the colours of a held circuit do not shimmer
  let lo = 0, hi = 0;
  sim.resetScale = () => { lo = 0; hi = 0; };
  sim.frame = () => {
    const nodeV = new Map();
    for (const nt of net.nets) if (!nodeV.has(nt.node)) nodeV.set(nt.node, nt.node === '0' ? 0 : sim.v(nt.node));
    let mn = 0, mx = 0; for (const v of nodeV.values()) { if (v < mn) mn = v; if (v > mx) mx = v; }
    if (mn < lo) lo = -niceUp(-mn); if (mx > hi) hi = niceUp(mx);
    if (hi - lo < 1e-3) { lo = Math.min(lo, -0.5e-3); hi = Math.max(hi, 0.5e-3); }
    const pinI = pinCurrents();
    return { t: sim.t, nodeV, pinI, wireFlow: wireFlows(pinI), lo, hi, ind: indicators(sch, net, pinI) };
  };
  sim.colorOf = (v, f) => voltageColor((v - f.lo) / (f.hi - f.lo));
  sim.nodeOfWire = (w) => net.nodeOf.get(w.from);

  /** What a hover shows for a part: lines `{ key, vars }` (words from lang `circuit.live.*`). */
  sim.readings = (symId, f = sim.frame()) => {
    const s = sch.symbol(symId), def = s && PARTS[s.type], lines = [];
    if (!s || !def || s.type === 'GND' || s.type === 'JUNCTION') return lines;
    const vOf = (pin) => { const nd = net.nodeOf.get(symId + '.' + pin); return nd === undefined ? NaN : (f.nodeV.get(nd) ?? 0); };
    for (const p of def.pins) lines.push({ key: 'circuit.live.vat', vars: { pin: p.name, v: eng(vOf(p.id), 'V') } });
    if (def.group === 'instrument') return lines;
    lines.push(...indicatorRows(f.ind && f.ind.get(symId), eng));   // what a lamp, LED, display, buzzer, relay or fuse shows (liveind.js)
    if (def.pins.length === 2) {
      const [a, b] = def.pins, vab = vOf(a.id) - vOf(b.id), i = f.pinI.get(symId + '.' + a.id);
      lines.push({ key: 'circuit.live.across', vars: { v: eng(vab, 'V') } });
      if (i !== undefined) { lines.push({ key: 'circuit.live.through', vars: { i: eng(i, 'A'), from: a.name, to: b.name } }); const p = vab * i; lines.push({ key: p >= 0 ? 'circuit.live.pabs' : 'circuit.live.pdel', vars: { p: eng(Math.abs(p), 'W') } }); }
    } else {
      for (const p of def.pins) { const i = f.pinI.get(symId + '.' + p.id); if (i !== undefined) lines.push({ key: 'circuit.live.pincur', vars: { pin: p.name, i: eng(i, 'A') } }); }
    }
    return lines;
  };
  sim.wireReading = (wireId, f = sim.frame()) => {
    const w = sch.wires.find((q) => q.id === wireId); if (!w) return [];
    const nd = net.nodeOf.get(w.from), nm = (net.nets.find((q) => q.node === nd) || {}).name || nd, lines = [{ key: 'circuit.live.net', vars: { net: nd === '0' ? '0' : nm, v: eng(f.nodeV.get(nd) ?? 0, 'V') } }];
    lines.push({ key: 'circuit.live.wirecur', vars: { i: eng(Math.abs(f.wireFlow.get(wireId) || 0), 'A') } });
    return lines;
  };
  return sim;
}

/** A signature of everything that changes the solver's netlist apart from typed values: parts, wires and net names. Moving a part does not change it. */
export function structureKey(sch) {
  return JSON.stringify([sch.symbols.map((s) => [s.id, s.type, s.tag]), sch.wires.map((w) => [w.id, w.from, w.to]), sch.labels.map((l) => [l.at, l.name])]);
}
