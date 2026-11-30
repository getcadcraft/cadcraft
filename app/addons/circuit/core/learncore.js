/* SPDX-License-Identifier: Apache-2.0 */
/**
 * learncore.js — the Learn side of the Circuit simulation add-on (0.12 CL.3), the engine half. DOM-free.
 *
 * Two kinds of file, both plain JSON a teacher can write (the format is described in help/circuit-learn.md):
 *   lesson          format "cadcraft-lesson" v1: title, goal, vars, steps. A step says what to do, the circuit it expects and checks.
 *   fault exercise  format "cadcraft-fault-exercise" v1: a working circuit, the faults it may get, what to read and why each fault reads as it does.
 *
 * A step is passed by what the person's own circuit does: each check is a measurement taken on the person's sheet with our solver (a node voltage, the
 * voltage across or current through a part, a logic level, a counter's value, a peak, an average, the time a signal crosses a level, a period), compared with an
 * expected number and a tolerance. The drawing is never compared. Parts are found by their tag and nets by their name; the step says which.
 * Every expected number is an expression written in the lesson file from the lesson's own constants (closed forms: Ohm's law, the divider, the RC charge
 * and so on); this file evaluates it with a small parser of its own (no eval). The one non-algebraic helper is diode_drop(V, R, Is, n): the voltage across a
 * diode in series with R from a source V, found by bisection on the Shockley equation I = Is (exp(Vd / (n Vt)) - 1) = (V - Vd) / R, with the thermal voltage
 * the solver uses. Sources: Shockley's diode equation and Ohm's / Kirchhoff's laws, any circuits text (e.g. Hayt and Kemmerly, Engineering Circuit Analysis).
 *
 * A fault is a pure change to the solver netlist: { part, kind: 'open' | 'short' | 'value' | 'dead', value? } (optional `pin` for a part with three or more
 * pins, optional `key` for the model value a `value` fault changes). It reaches the solver through netlistHooks in core/netlist.js, so the run, the transient
 * and Live mode all read the faulted circuit while the sheet is drawn healthy.
 */
import * as S from './sheet.js';
import { PARTS, hasPart, defaults, prefixOf } from './parts.js';
import { buildCircuit, netlistHooks } from './netlist.js';
import { checkSheet } from './check.js';
import { runOp } from './sim.js';
import { parseValue } from '../lib/em/index.js';
import { msg } from './messages.js';

export const LESSON_FORMAT = 'cadcraft-lesson', EXERCISE_FORMAT = 'cadcraft-fault-exercise', FILE_VERSION = 1;
export const LIMITS = { bytes: 400000, steps: 40, checks: 24, parts: 120, wires: 400, faults: 40, text: 1200, tranSteps: 20000 };
export const KINDS = ['open', 'short', 'value', 'dead'];
const VT = 0.025852;   // the thermal voltage the solver uses (core/sim.js)
const R_OPEN = 1e15, R_SHORT = 1e-3;   // an open is a petaohm: well above the solver's gmin (1 picosiemens to ground), so an open node reads as floating, not as a leak

// ------------------------------------------------------------------------------------------------ expressions
const FUN = {
  exp: Math.exp, ln: Math.log, log10: Math.log10, sqrt: Math.sqrt, abs: Math.abs, floor: Math.floor, ceil: Math.ceil, round: Math.round, sin: Math.sin, cos: Math.cos, atan: Math.atan,
  min: Math.min, max: Math.max, pow: Math.pow, mod: (a, b) => a - b * Math.floor(a / b),
  and: (a, b) => (a > 0.5 && b > 0.5 ? 1 : 0), or: (a, b) => (a > 0.5 || b > 0.5 ? 1 : 0), xor: (a, b) => ((a > 0.5) !== (b > 0.5) ? 1 : 0), not: (a) => (a > 0.5 ? 0 : 1),
  nand: (a, b) => (a > 0.5 && b > 0.5 ? 0 : 1), nor: (a, b) => (a > 0.5 || b > 0.5 ? 0 : 1),
  diode_drop,
};
const CONST = { pi: Math.PI, Vt: VT };

/** The voltage across a diode (saturation current Is, emission coefficient n) in series with R from a source V: the root of Is (exp(Vd / (n Vt)) - 1) = (V - Vd) / R. */
export function diode_drop(V, R, Is, n = 1) {
  if (!(V > 0)) return V;
  const f = (vd) => Is * (Math.exp(Math.min(vd / (n * VT), 80)) - 1) - (V - vd) / R;
  let lo = 0, hi = V;
  for (let k = 0; k < 200; k++) { const mid = (lo + hi) / 2; if (f(mid) > 0) hi = mid; else lo = mid; }
  return (lo + hi) / 2;
}

const NUM = /^(\d+\.?\d*|\.\d+)(e[+-]?\d+)?(meg|[tgkmunpf])?(?![a-z0-9_.])/i;

/** Evaluate an expression text. Numbers take SPICE suffixes (1k, 4.7u, 2meg); names are the lesson's vars, pi and Vt; operators + - * / ^ and parentheses; functions listed in FUN. Throws on anything else. */
export function evalExpr(src, vars = {}) {
  const s = String(src), toks = [];
  for (let i = 0; i < s.length;) {
    const c = s[i];
    if (/\s/.test(c)) { i++; continue; }
    const m = NUM.exec(s.slice(i));
    if (m && (/[\d.]/.test(c))) { const v = parseValue(m[0]); if (!Number.isFinite(v)) throw new Error(msg('circuit.expr.bad_number', { text: m[0] })); toks.push({ n: v }); i += m[0].length; continue; }
    const id = /^[A-Za-z_][A-Za-z0-9_]*/.exec(s.slice(i));
    if (id) { toks.push({ id: id[0] }); i += id[0].length; continue; }
    if ('+-*/^(),'.includes(c)) { toks.push({ op: c }); i++; continue; }
    throw new Error('unexpected ' + c);
  }
  let p = 0;
  const peek = () => toks[p], eat = (op) => { const t = toks[p]; if (t && t.op === op) { p++; return true; } return false; };
  const lookup = (name) => {
    if (Object.hasOwn(vars, name)) { const v = vars[name]; const x = typeof v === 'number' ? v : parseValue(String(v)); if (!Number.isFinite(x)) throw new Error(msg('circuit.expr.constant_not_number', { name })); return x; }
    if (Object.hasOwn(CONST, name)) return CONST[name];
    throw new Error(msg('circuit.expr.unknown_name', { name }));
  };
  const expr = () => { let a = term(); for (;;) { if (eat('+')) a += term(); else if (eat('-')) a -= term(); else return a; } };
  const term = () => { let a = unary(); for (;;) { if (eat('*')) a *= unary(); else if (eat('/')) a /= unary(); else return a; } };
  const unary = () => { if (eat('-')) return -unary(); if (eat('+')) return unary(); return power(); };
  const power = () => { const a = atom(); return eat('^') ? Math.pow(a, unary()) : a; };
  const atom = () => {
    const t = toks[p++];
    if (!t) throw new Error(msg('circuit.expr.ends_early'));
    if (t.n !== undefined) return t.n;
    if (t.op === '(') { const v = expr(); if (!eat(')')) throw new Error('missing )'); return v; }
    if (t.id) {
      if (peek() && peek().op === '(') {
        p++; const args = []; if (!eat(')')) { do args.push(expr()); while (eat(',')); if (!eat(')')) throw new Error('missing )'); }
        if (!Object.hasOwn(FUN, t.id)) throw new Error(msg('circuit.expr.unknown_function', { name: t.id }));
        return FUN[t.id](...args);
      }
      return lookup(t.id);
    }
    throw new Error('unexpected ' + (t.op || ''));
  };
  const v = expr();
  if (p < toks.length) throw new Error(msg('circuit.expr.trailing_text'));
  if (!Number.isFinite(v)) throw new Error(msg('circuit.expr.not_finite'));
  return v;
}
/** evalExpr that returns NaN instead of throwing, plus the reason. */
export function tryExpr(src, vars) { try { return { v: evalExpr(src, vars) }; } catch (e) { return { v: NaN, why: String(e.message).slice(0, 80) }; } }

// ------------------------------------------------------------------------------------------------ circuit descriptions
const idOk = (s) => typeof s === 'string' && /^[A-Za-z][A-Za-z0-9_]{0,15}$/.test(s) && !['__proto__', 'constructor', 'prototype'].includes(s);
const varText = (vars, v) => { const s = String(v); if (s[0] === '$') { const k = s.slice(1); if (vars && Object.hasOwn(vars, k)) return String(vars[k]); } return s; };

/**
 * A step's circuit as a plain description: { parts: [{ id, type, at: [x, y], rot, values: {key: text} }], wires: [[ 'R1.b', 'C1.a' ]], names: { 'R1.b': 'out' } }.
 * `from: "previous"` starts from the circuit of the step before and applies `set` ({ 'R1.value': '2k' }), `remove` (part ids) and `add` ({ parts, wires, names }).
 */
export function resolveCircuit(steps, index, key = 'circuit') {
  const own = steps[index] && steps[index][key];
  if (!own) { if (index > 0) return resolveCircuit(steps, index - 1, key); return null; }
  if (own.from !== 'previous') return JSON.parse(JSON.stringify(own));
  const base = index > 0 ? resolveCircuit(steps, index - 1, key) : null;
  if (!base) return null;
  const c = JSON.parse(JSON.stringify(base));
  for (const id of own.remove || []) { c.parts = c.parts.filter((q) => q.id !== id); c.wires = c.wires.filter((w) => !w.some((r) => r.split('.')[0] === id)); for (const k of Object.keys(c.names || {})) if (k.split('.')[0] === id) delete c.names[k]; }
  for (const [k, v] of Object.entries(own.set || {})) { const [id, key2] = k.split('.'); const part = c.parts.find((q) => q.id === id); if (part) { if (key2 === 'rot') part.rot = Number(v); else (part.values ||= {})[key2] = String(v); } }
  if (own.add) { c.parts.push(...(own.add.parts || [])); c.wires.push(...(own.add.wires || [])); Object.assign(c.names ||= {}, own.add.names || {}); }
  return c;
}

/** Check a circuit description. Returns problem rows { key, vars }. */
export function checkCircuitDesc(c, where) {
  const out = [], bad = (key, vars = {}) => out.push({ key: 'circuit.learn.bad.' + key, vars: { where, ...vars } });
  if (!c || typeof c !== 'object' || !Array.isArray(c.parts)) { bad('circuit'); return out; }
  if (c.parts.length > LIMITS.parts || (c.wires || []).length > LIMITS.wires) { bad('toolarge'); return out; }
  const ids = new Map();
  for (const p of c.parts) {
    if (!p || !idOk(p.id) || ids.has(p.id)) { bad('partid', { id: String(p && p.id).slice(0, 20) }); continue; }
    if (!hasPart(p.type)) { bad('parttype', { id: p.id, type: String(p.type).slice(0, 20) }); continue; }
    ids.set(p.id, p.type);
    if (p.at !== undefined && !(Array.isArray(p.at) && p.at.length === 2 && p.at.every((x) => Number.isFinite(x) && Math.abs(x) < 1e5))) bad('partat', { id: p.id });
    if (p.rot !== undefined && !Number.isInteger(p.rot)) bad('partrot', { id: p.id });
    const def = defaults(p.type);
    for (const [k, v] of Object.entries(p.values || {})) if (!Object.hasOwn(def, k) || !(typeof v === 'string' || typeof v === 'number')) bad('partvalue', { id: p.id, key: k });
  }
  const pinOk = (ref) => { if (typeof ref !== 'string') return false; const i = ref.lastIndexOf('.'); const ty = ids.get(ref.slice(0, i)); return !!ty && PARTS[ty].pins.some((q) => q.id === ref.slice(i + 1)); };
  for (const w of c.wires || []) if (!Array.isArray(w) || w.length !== 2 || !pinOk(w[0]) || !pinOk(w[1])) bad('wire', { wire: JSON.stringify(w).slice(0, 40) });
  for (const k of Object.keys(c.names || {})) if (!pinOk(k) || typeof c.names[k] !== 'string') bad('netname', { at: k.slice(0, 20) });
  return out;
}

/**
 * Build a sheet from a circuit description. Each part's tag is its id (a ground or junction has none). `vars` fill `$NAME` in values.
 * Returns { sheet, symOf: Map(id → symbol id) }.
 */
export function buildSheet(c, vars = {}, name = '') {
  const sch = S.newSheet(name), symOf = new Map();
  c.parts.forEach((p, k) => {
    const at = p.at || [80 + (k % 5) * 140, 80 + Math.floor(k / 5) * 120];
    const values = {}; for (const [key, v] of Object.entries(p.values || {})) values[key] = varText(vars, v);
    const sym = S.placePart(sch, p.type, at[0], at[1], p.rot || 0, values);
    sym.tag = prefixOf(p.type) === '' ? '' : p.id;
    symOf.set(p.id, sym.id);
  });
  const ref = (r) => { const i = r.lastIndexOf('.'); return symOf.get(r.slice(0, i)) + '.' + r.slice(i + 1); };
  for (const w of c.wires || []) S.connect(sch, ref(w[0]), ref(w[1]));
  for (const [k, nm] of Object.entries(c.names || {})) S.setNetName(sch, ref(k), nm);
  return { sheet: sch, symOf };
}

// ------------------------------------------------------------------------------------------------ reading a file
const str = (v, max = LIMITS.text) => (typeof v === 'string' ? v.replace(/[\u0000-\u0008\u000b-\u001f]/g, ' ').slice(0, max) : '');
const tolOf = (t) => { const o = {}; if (t && typeof t === 'object') { for (const k of ['abs', 'rel']) if (t[k] !== undefined) o[k] = t[k]; } return o; };

function readCheck(c, vars, where, bad) {
  if (!c || typeof c !== 'object' || typeof c.measure !== 'string' || c.measure.length > 200) { bad('check', { where }); return null; }
  const ast = parseMeasure(c.measure);
  if (!ast.ok) { bad('measure', { where, text: c.measure.slice(0, 60) }); return null; }
  const out = { measure: c.measure, label: str(c.label, 120), hint: str(c.hint), unit: typeof c.unit === 'string' ? c.unit.slice(0, 6) : undefined };
  const ex = (k) => { if (c[k] === undefined) return undefined; const e = tryExpr(String(c[k]), vars); if (!Number.isFinite(e.v)) { bad('expr', { where, field: k, text: String(c[k]).slice(0, 60), why: e.why || '' }); return null; } return String(c[k]); };
  for (const k of ['expect', 'below', 'above', 'at']) { const r = ex(k); if (r === null) return null; if (r !== undefined) out[k] = r; }
  if (out.expect === undefined && out.below === undefined && out.above === undefined) { bad('noexpect', { where }); return null; }
  if (c.tol !== undefined) { const t = tolOf(c.tol); for (const k of Object.keys(t)) { const e = tryExpr(String(t[k]), vars); if (!(e.v >= 0)) { bad('expr', { where, field: 'tol', text: String(t[k]).slice(0, 40), why: e.why || '' }); return null; } } out.tol = t; }
  if (c.run !== undefined) { const r = {}; for (const k of ['tstop', 'tstep']) if (c.run && c.run[k] !== undefined) { const e = tryExpr(String(c.run[k]), vars); if (!(e.v > 0)) { bad('expr', { where, field: 'run.' + k, text: String(c.run[k]).slice(0, 40), why: e.why || '' }); return null; } r[k] = String(c.run[k]); } out.run = r; }
  if (c.set !== undefined) { if (!c.set || typeof c.set !== 'object' || Object.keys(c.set).some((k) => !/^[^.\s]+\.\w+$/.test(k) || !(typeof c.set[k] === 'string' || typeof c.set[k] === 'number'))) { bad('set', { where }); return null; } out.set = { ...c.set }; }
  return out;
}

/** Read a lesson or fault exercise (text or object) → { file, problems }. file is null when it cannot be used. Nothing is taken on trust. */
export function readLessonFile(input) {
  let o = input;
  const problems = [], bad = (key, vars = {}) => problems.push({ key: 'circuit.learn.bad.' + key, vars });
  if (typeof input === 'string') { if (input.length > LIMITS.bytes) { bad('big'); return { file: null, problems }; } try { o = JSON.parse(input); } catch { bad('json'); return { file: null, problems }; } }
  if (!o || typeof o !== 'object') { bad('format'); return { file: null, problems }; }
  const exercise = o.format === EXERCISE_FORMAT;
  if (o.format !== LESSON_FORMAT && !exercise) { bad('format'); return { file: null, problems }; }
  if (!Number.isInteger(o.version) || o.version > FILE_VERSION) { bad('version', { v: String(o.version).slice(0, 10) }); return { file: null, problems }; }
  const vars = {};
  for (const [k, v] of Object.entries(o.vars && typeof o.vars === 'object' ? o.vars : {})) { if (!idOk(k) || !(typeof v === 'string' || typeof v === 'number')) { bad('var', { name: k.slice(0, 20) }); continue; } vars[k] = String(v).slice(0, 40); }
  const f = { exercise, id: idOk(o.id) || /^[\w-]{1,40}$/.test(String(o.id)) ? String(o.id) : 'file', title: str(o.title, 120) || 'Untitled', vars };
  if (!str(o.title, 120)) bad('title');
  if (!exercise) {
    f.goal = str(o.goal); f.level = str(o.level, 40);
    if (!Array.isArray(o.steps) || !o.steps.length || o.steps.length > LIMITS.steps) { bad('steps'); return { file: null, problems }; }
    f.steps = [];
    o.steps.forEach((st, i) => {
      const where = (str(o.title, 40) || 'lesson') + ', step ' + (i + 1);
      if (!st || typeof st !== 'object') { bad('step', { where }); return; }
      const step = { title: str(st.title, 120), text: str(st.text), live: st.live === true, note: str(st.note) };
      if (st.circuit !== undefined) { if (st.circuit && st.circuit.from === 'previous') { if (i === 0) bad('first', { where }); step.circuit = st.circuit; } else { const p = checkCircuitDesc(st.circuit, where); problems.push(...p); if (!p.length) step.circuit = st.circuit; } }
      step.checks = [];
      for (const c of Array.isArray(st.checks) ? st.checks.slice(0, LIMITS.checks) : []) { const r = readCheck(c, vars, where, bad); if (r) step.checks.push(r); }
      if (!step.checks.length) bad('nochecks', { where });
      f.steps.push(step);
    });
    // a patch step must resolve to a checked circuit
    f.steps.forEach((st, i) => { if (st.circuit && st.circuit.from === 'previous') { const c = resolveCircuit(f.steps, i); if (!c) bad('first', { where: 'step ' + (i + 1) }); else problems.push(...checkCircuitDesc(c, 'step ' + (i + 1))); } });
  } else {
    f.story = str(o.story);
    const p = checkCircuitDesc(o.circuit, f.title); problems.push(...p); if (p.length) return { file: null, problems };
    f.circuit = o.circuit;
    f.kinds = Array.isArray(o.kinds) ? o.kinds.filter((k) => KINDS.includes(k)) : KINDS.slice();
    if (!f.kinds.length) f.kinds = KINDS.slice();
    f.probes = [];
    for (const c of Array.isArray(o.probes) ? o.probes.slice(0, 12) : []) { const r = readProbe(c, vars, f.title, bad); if (r) f.probes.push(r); }
    f.faults = [];
    const tags = new Set(o.circuit.parts.map((q) => q.id));
    for (const x of Array.isArray(o.faults) ? o.faults.slice(0, LIMITS.faults) : []) {
      if (!x || typeof x.part !== 'string' || !tags.has(x.part) || !KINDS.includes(x.kind)) { bad('fault', { where: f.title }); continue; }
      const fa = { part: x.part, kind: x.kind, why: str(x.why), reads: [] };
      if (x.pin !== undefined) fa.pin = String(x.pin).slice(0, 8); if (x.key !== undefined) fa.key = String(x.key).slice(0, 8);
      if (x.kind === 'value') { const e = tryExpr(varText(vars, x.value), vars); if (!Number.isFinite(e.v)) { bad('faultvalue', { where: f.title, part: x.part }); continue; } fa.value = varText(vars, x.value); }
      for (const c of Array.isArray(x.reads) ? x.reads : []) { const r = readCheck(c, vars, f.title + ', ' + x.part + ' ' + x.kind, bad); if (r) fa.reads.push(r); }
      f.faults.push(fa);
    }
    if (!f.faults.length) { bad('nofaults', { where: f.title }); return { file: null, problems }; }
  }
  return { file: f, problems };
}

function readProbe(c, vars, where, bad) { if (!c || typeof c.measure !== 'string') { bad('check', { where }); return null; } const ast = parseMeasure(c.measure); if (!ast.ok) { bad('measure', { where, text: c.measure.slice(0, 60) }); return null; } const o = { measure: c.measure, label: str(c.label, 120), unit: typeof c.unit === 'string' ? c.unit.slice(0, 6) : undefined }; if (c.at !== undefined) { const e = tryExpr(String(c.at), vars); if (!(e.v >= 0)) { bad('expr', { where, field: 'at', text: String(c.at).slice(0, 40), why: e.why || '' }); return null; } o.at = String(c.at); } if (c.run) o.run = c.run; return o; }

// ------------------------------------------------------------------------------------------------ measurements
const AGG = new Set(['max', 'min', 'avg', 'tcross', 'period']);
const CALLS = new Set(['v', 'vd', 'i', 'p', 'logic', 'bits', 'display', 'abs', ...AGG]);

function splitArgs(s) { const out = []; let d = 0, cur = ''; for (const ch of s) { if (ch === '(') d++; if (ch === ')') d--; if (ch === ',' && d === 0) { out.push(cur.trim()); cur = ''; } else cur += ch; } out.push(cur.trim()); return out; }
/** "max(v(out), 30m)" → { ok, fn, args: [ast or text] }. */
export function parseMeasure(text) {
  const m = /^\s*([a-z_]+)\s*\(([\s\S]*)\)\s*$/.exec(String(text));
  if (!m || !CALLS.has(m[1])) return { ok: false };
  const args = splitArgs(m[2]), out = { ok: true, fn: m[1], args: [] };
  for (const a of args) { if (/^[a-z_]+\s*\(/.test(a)) { const r = parseMeasure(a); if (!r.ok) return { ok: false }; out.args.push(r); } else out.args.push(a); }
  if (!out.args.length || out.args.some((a) => a === '')) return { ok: false };
  return out;
}
const unitOf = (ast) => ({ v: 'V', vd: 'V', i: 'A', p: 'W', max: 'V', min: 'V', avg: 'V', tcross: 's', period: 's', logic: '', bits: '', display: '' })[ast.fn === 'abs' ? (ast.args[0].fn || 'v') : ast.fn] ?? '';

const clone = (sheet) => S.fromFile(S.toFile(sheet)).sheet;
function locator(sheet) {
  const byTag = new Map(); for (const s of sheet.symbols) if (s.tag) byTag.set(s.tag, s);
  return { byTag, sym: (tag) => byTag.get(tag) };
}
const fail = (key, vars = {}) => ({ error: { key: 'circuit.learn.err.' + key, vars } });

/** The node of a net name, or of "Tag.pin", in a built netlist. */
function nodeOfName(net, loc, name) {
  const nm = String(name).trim();
  if (nm === '0' || /^gnd$/i.test(nm)) return '0';
  const m = /^([^.\s]+)\.(\w+)$/.exec(nm);
  if (m && loc.byTag.has(m[1])) { const nd = net.nodeOf.get(loc.byTag.get(m[1]).id + '.' + m[2]); if (nd !== undefined) return nd; }
  const nt = net.nets.find((n) => n.name === nm || (n.names || []).includes(nm));
  return nt ? nt.node : undefined;
}

/**
 * Take one measurement on a sheet. Returns { value } or { error: { key, vars } }. `run` caches solver runs by their kind and settings for the checks of one step.
 * The check says `at` (a time in seconds) or `run` ({ tstop, tstep }) for a transient reading; without them the operating point is read.
 */
export function measure(sheet, chk, vars = {}, cache = new Map()) {
  try {
    const ast = parseMeasure(chk.measure);
    if (!ast.ok) return fail('measure', { text: chk.measure });
    let sh = sheet;
    if (chk.set) {
      sh = clone(sheet); const l = locator(sh);
      for (const [k, v] of Object.entries(chk.set)) { const [tag, key] = k.split('.'); const s = l.sym(tag); if (!s || !S.setValue(sh, s.id, key, String(v))) return fail('noset', { what: k }); }
    }
    const rows = checkSheet(sh).filter((r) => r.severity === 'error');
    if (!sh.symbols.length) return fail('empty');
    if (rows.length) return { error: { key: rows[0].key, vars: rows[0].vars, rule: true } };
    const needsTran = chk.at !== undefined || chk.run !== undefined || AGG.has(ast.fn) || (ast.fn === 'abs' && AGG.has(ast.args[0].fn));
    const loc = locator(sh), net = buildCircuit(sh);
    if (net.problems.length) return fail('netlist');
    const cacheKey = JSON.stringify([chk.set || null, needsTran ? [chk.at ?? null, chk.run || null] : 0]);
    let run = cache.get(cacheKey);
    if (!run) {
      if (needsTran) {
        const at = chk.at !== undefined ? evalExpr(chk.at, vars) : null;
        const tstop = chk.run && chk.run.tstop !== undefined ? evalExpr(chk.run.tstop, vars) : at;
        if (!(tstop > 0)) return fail('notime');
        const tstep = chk.run && chk.run.tstep !== undefined ? evalExpr(chk.run.tstep, vars) : tstop / 400;
        if (tstop / tstep > LIMITS.tranSteps) return fail('toomanysteps');
        const r = net.circuit.tran({ tstop, tstep });
        if (!r.ok) return fail('solve', { text: String((r.problems && r.problems[0] && r.problems[0].message) || '').slice(0, 80) });
        run = { tran: true, t: r.t, v: r.v, at: at === null ? tstop : at, circuit: net.circuit, net, loc };
      } else {
        const r = net.circuit.op();
        if (!r.ok) return fail('solve', { text: String((r.problems && r.problems[0] && r.problems[0].message) || '').slice(0, 80) });
        const ops = runOp(sh);
        run = { tran: false, v: r.v, currents: ops.ok ? ops.currents : {}, circuit: net.circuit, net, loc };
      }
      cache.set(cacheKey, run);
    }
    const value = evalMeasure(ast, run, vars);
    if (value && value.error) return value;
    return { value, unit: chk.unit !== undefined ? chk.unit : unitOf(ast) };
  } catch (e) { return fail('measure', { text: String(e.message).slice(0, 80) }); }
}

const interp = (ts, ys, t) => {
  if (t <= ts[0]) return ys[0]; if (t >= ts[ts.length - 1]) return ys[ys.length - 1];
  let lo = 0, hi = ts.length - 1; while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (ts[mid] <= t) lo = mid; else hi = mid; }
  return ys[lo] + (ys[hi] - ys[lo]) * (t - ts[lo]) / (ts[hi] - ts[lo]);
};

function evalMeasure(ast, run, vars) {
  const node = (nm) => { const nd = nodeOfName(run.net, run.loc, nm); if (nd === undefined) throw Object.assign(new Error('x'), { fail: fail('nonet', { name: String(nm).slice(0, 24) }) }); return nd; };
  const part = (tag) => { const s = run.loc.sym(String(tag).trim()); if (!s) throw Object.assign(new Error('x'), { fail: fail('nopart', { tag: String(tag).slice(0, 24) }) }); return s; };
  const nodeV = (nd) => (nd === '0' ? 0 : run.v[nd]);
  /** a trace (array over run.t) or, at the operating point, a one-point array */
  const trace = (a) => {
    if (a.fn === 'v') { const y = nodeV(node(a.args[0])); return run.tran ? (nd0(y, run)) : [y]; }
    if (a.fn === 'vd') { const s = part(a.args[0]), [p1, p2] = PARTS[s.type].pins, n1 = run.net.nodeOf.get(s.id + '.' + p1.id), n2 = run.net.nodeOf.get(s.id + '.' + p2.id); const y1 = nodeV(n1), y2 = nodeV(n2); return run.tran ? nd0(y1, run).map((v, k) => v - nd0(y2, run)[k]) : [y1 - y2]; }
    throw Object.assign(new Error('x'), { fail: fail('measure', { text: a.fn }) });
  };
  const point = (a) => { const y = trace(a); return run.tran ? interp(run.t, y, run.at) : y[0]; };
  const num = (x) => evalExpr(x, vars);
  const from = (args) => (args[1] !== undefined && !(typeof args[1] === 'object') ? num(args[1]) : 0);
  try {
    switch (ast.fn) {
      case 'v': case 'vd': return point(ast);
      case 'i': case 'p': {
        if (run.tran) return fail('opcurrent');
        const s = part(ast.args[0]), i = run.currents[s.id];
        if (i === undefined) return fail('nocurrent', { tag: s.tag });
        if (ast.fn === 'i') return i;
        const [p1, p2] = PARTS[s.type].pins; return (nodeV(run.net.nodeOf.get(s.id + '.' + p1.id)) - nodeV(run.net.nodeOf.get(s.id + '.' + p2.id))) * i;
      }
      case 'logic': { const y = point(typeof ast.args[0] === 'object' ? ast.args[0] : { fn: 'v', args: [ast.args[0]] }); return y > 2.5 ? 1 : 0; }
      case 'bits': { let n = 0; for (const a of ast.args) { n = n * 2 + (point({ fn: 'v', args: [a] }) > 2.5 ? 1 : 0); } return n; }
      case 'display': { const s = part(ast.args[0]), st = run.circuit.blockState(s.tag); if (!st || st.value === undefined) return fail('nodisplay', { tag: s.tag }); return st.value; }
      case 'abs': { const v = evalMeasure(ast.args[0], run, vars); return v && v.error ? v : Math.abs(v); }
      case 'max': case 'min': case 'avg': case 'tcross': case 'period': {
        if (!run.tran) return fail('needtime');
        const y = trace(ast.args[0]), t = run.t;
        if (ast.fn === 'tcross' || ast.fn === 'period') {
          const lvl = num(ast.args[1] ?? '0'), ups = [], tfrom = ast.args[2] !== undefined ? num(ast.args[2]) : 0;
          for (let k = 1; k < t.length; k++) { if (t[k - 1] < tfrom) continue; const a = y[k - 1] - lvl, b = y[k] - lvl; if (ast.fn === 'tcross' ? ((a < 0 && b >= 0) || (a > 0 && b <= 0)) : (a < 0 && b >= 0)) { ups.push(t[k - 1] + (t[k] - t[k - 1]) * (-a) / (b - a)); if (ast.fn === 'tcross') break; } }
          if (ast.fn === 'tcross') return ups.length ? ups[0] : NaN;
          return ups.length >= 2 ? (ups[ups.length - 1] - ups[0]) / (ups.length - 1) : NaN;
        }
        const t0 = from(ast.args); let k0 = 0; while (k0 < t.length - 1 && t[k0] < t0) k0++;
        if (ast.fn === 'max') return Math.max(...y.slice(k0));
        if (ast.fn === 'min') return Math.min(...y.slice(k0));
        let area = 0; for (let k = Math.max(k0, 1); k < t.length; k++) area += 0.5 * (y[k] + y[k - 1]) * (t[k] - t[k - 1]);
        const span = t[t.length - 1] - t[Math.max(k0, 1) - 1]; return span > 0 ? area / span : NaN;
      }
      default: return fail('measure', { text: ast.fn });
    }
  } catch (e) { if (e.fail) return e.fail; throw e; }
}
const nd0 = (y, run) => (y === 0 || y === undefined ? run.t.map(() => 0) : y);

/** Compare a reading with what the check expects. */
export function judge(chk, value, vars = {}) {
  const out = { got: value };
  if (!Number.isFinite(value)) return { ...out, ok: false, kind: 'nan' };
  if (chk.expect !== undefined) {
    const want = evalExpr(chk.expect, vars), t = chk.tol || {}, ta = t.abs !== undefined ? evalExpr(String(t.abs), vars) : 0, tr = t.rel !== undefined ? evalExpr(String(t.rel), vars) : (t.abs !== undefined ? 0 : 0.02);
    const room = Math.max(ta, tr * Math.abs(want));
    return { ...out, ok: Math.abs(value - want) <= room, kind: 'near', want, room };
  }
  if (chk.below !== undefined) { const want = evalExpr(chk.below, vars); return { ...out, ok: value < want, kind: 'below', want }; }
  const want = evalExpr(chk.above, vars); return { ...out, ok: value > want, kind: 'above', want };
}

/** Run every check of a list on a sheet. → [{ check, ok, got, want, kind, unit, error? }] */
export function runChecks(sheet, checks, vars = {}) {
  const cache = new Map(), out = [];
  for (const c of checks) {
    const m = measure(sheet, c, vars, cache);
    if (m.error) { out.push({ check: c, ok: false, error: m.error, kind: 'error' }); continue; }
    out.push({ check: c, unit: m.unit, ...judge(c, m.value, vars) });
  }
  return out;
}

// ------------------------------------------------------------------------------------------------ faults
const NODE_IDX = { Q: { c: 0, b: 1, e: 2 }, M: { d: 0, g: 1, s: 2 }, OPAMP: { out: 0, inp: 2, inn: 3 } };
const DEFAULT_PIN = { Q: 'b', M: 'g', OPAMP: 'out' };
const MODEL_DEFAULT = { D: 'Is', Q: 'bf', M: 'vto' };
const modelOf = (e) => ({ ...(typeof e.p.model === 'object' && e.p.model ? e.p.model : {}) });

/**
 * Apply a fault to a built netlist (the object buildCircuit returns), in place. { part (a tag), kind, value?, pin?, key? }.
 *   open   the part carries no current: a two-pin part becomes 1 petaohm; a source becomes a current source of zero; a transistor or op-amp pin is cut loose (1 petaohm)
 *   short  the part is a milliohm: two-pin parts; a source becomes 0 V; a transistor's collector and emitter (drain and source) are joined by a milliohm
 *   value  a typed value is wrong: R, C, L, the level of a V or I, an op-amp's gain, or a model value (`key`) of a diode or transistor
 *   dead   the part has stopped doing its job: a passive or diode opens, a source goes to zero, a transistor no longer conducts, an op-amp's gain is zero
 * Returns { ok: true } or { ok: false, key, vars }.
 */
export function applyFault(sch, net, fault) {
  const sym = sch.symbols.find((s) => s.tag === fault.part);
  const nope = (why) => ({ ok: false, key: 'circuit.learn.err.faultpart', vars: { part: String(fault.part).slice(0, 20), why } });
  if (!sym) return nope('none');
  const def = PARTS[sym.type], c = net.circuit, els = c.elements.filter((e) => net.elementOf.get(e.name) === sym.id);
  if (def.elem === 'LAB' || !els.length) return nope('unsupported');
  const e = els[0];
  const cut = (idx) => { const orig = e.nodes[idx], nn = e.name + '#open' + idx; c.R(e.name + '#opn' + idx, orig, nn, R_OPEN); e.nodes[idx] = nn; };
  const pinIndex = () => { const m = NODE_IDX[def.elem]; const id = fault.pin || DEFAULT_PIN[def.elem]; return m && id in m ? m[id] : -1; };
  const asR = (v) => { e.kind = 'R'; e.p = { value: v }; };
  const twoPin = def.elem === 'R' || def.elem === 'C' || def.elem === 'L' || def.elem === 'D' || def.elem === 'SW';
  const source = def.elem === 'V' || def.elem === 'VAC' || def.elem === 'VPULSE' || def.elem === 'I';
  switch (fault.kind) {
    case 'open':
      if (twoPin) { asR(R_OPEN); return { ok: true }; }
      if (source) { e.kind = 'I'; e.p = { wave: { dc: 0 } }; return { ok: true }; }
      { const k = pinIndex(); if (k < 0) return nope('pin'); cut(k); return { ok: true }; }
    case 'short':
      if (twoPin) { asR(R_SHORT); return { ok: true }; }
      if (def.elem === 'V') { e.p = { wave: { dc: 0 } }; return { ok: true }; }
      if (def.elem === 'Q' || def.elem === 'M') { c.R(e.name + '#shrt', e.nodes[0], e.nodes[2], R_SHORT); return { ok: true }; }
      return nope('unsupported');
    case 'value': {
      const v = parseValue(String(fault.value));
      if (!Number.isFinite(v)) return nope('value');
      if (def.elem === 'R' || def.elem === 'C' || def.elem === 'L') { if (!(v > 0)) return nope('value'); e.p.value = v; return { ok: true }; }
      if (def.elem === 'V' || def.elem === 'I') { e.p.wave = { ...e.p.wave, dc: v }; return { ok: true }; }
      if (def.elem === 'OPAMP') { e.p.gain = v; return { ok: true }; }
      if (def.elem === 'D' || def.elem === 'Q' || def.elem === 'M') { e.p.model = { ...modelOf(e), [fault.key || MODEL_DEFAULT[def.elem]]: v }; return { ok: true }; }
      return nope('unsupported');
    }
    case 'dead':
      if (twoPin) { asR(R_OPEN); return { ok: true }; }
      if (def.elem === 'V' || def.elem === 'VAC' || def.elem === 'VPULSE') { e.kind = 'V'; e.p = { wave: { dc: 0 } }; return { ok: true }; }
      if (def.elem === 'I') { e.p = { wave: { dc: 0 } }; return { ok: true }; }
      if (def.elem === 'Q') { cut(1); cut(0); return { ok: true }; }   // base and collector come away: no current in or out, as a transistor that has stopped working
      if (def.elem === 'M') { e.p.model = { ...modelOf(e), kp: 1e-12 }; return { ok: true }; }
      if (def.elem === 'OPAMP') { e.p.gain = 1e-9; return { ok: true }; }
      return nope('unsupported');
    default: return nope('kind');
  }
}

/** The fault the solver netlist carries right now (one at a time), reached by every buildCircuit through netlistHooks. */
const current = { fault: null, hold: 0 };
if (!globalThis.__ccLearnHook) {
  globalThis.__ccLearnHook = true;
  netlistHooks.push((sch, net) => { if (current.fault && !current.hold) { const r = applyFault(sch, net, current.fault); if (!r.ok) net.problems.push({ key: r.key, vars: r.vars, severity: 'error' }); } });
}
export function setFault(f) { current.fault = f ? { ...f } : null; }
export function clearFault() { current.fault = null; }
export function activeFault() { return current.fault ? { ...current.fault } : null; }
/** Run fn with no fault on the netlist (to read the healthy circuit). */
export function withoutFault(fn) { current.hold++; try { return fn(); } finally { current.hold--; } }
/** Run fn with a given fault on the netlist, then put back what was there. */
export function withFault(f, fn) { const was = current.fault, h = current.hold; current.fault = f ? { ...f } : null; current.hold = 0; try { return fn(); } finally { current.fault = was; current.hold = h; } }

// ------------------------------------------------------------------------------------------------ fault exercises
/** The probes of an exercise as readings of a sheet: [{ probe, value, unit, error? }]. With a fault on the netlist when `fault` is given, healthy otherwise. */
export function readProbes(ex, sheet, fault) {
  const cache = new Map();
  return withFault(fault || null, () => ex.probes.map((p) => {
    const chk = { measure: p.measure, ...(p.at !== undefined ? { at: p.at } : {}), ...(p.run ? { run: p.run } : {}), ...(p.unit !== undefined ? { unit: p.unit } : {}) };
    const m = measure(sheet, chk, ex.vars, cache);
    return m.error ? { probe: p, value: NaN, error: m.error } : { probe: p, value: m.value, unit: m.unit };
  }));
}

/** Start an exercise: its working circuit as a sheet and one fault drawn at random from the ones it allows (rng() in [0, 1) so a test can fix the choice). */
export function startExercise(ex, rng = Math.random) {
  const { sheet } = buildSheet(ex.circuit, ex.vars, ex.title);
  const fault = ex.faults[Math.min(ex.faults.length - 1, Math.floor(rng() * ex.faults.length))];
  return { sheet, fault: { ...fault } };
}

/** The answer { part, kind } against the fault. → { ok, partOk, kindOk }. */
export function judgeAnswer(fault, ans) {
  const partOk = !!ans && String(ans.part) === fault.part, kindOk = !!ans && ans.kind === fault.kind;
  return { ok: partOk && kindOk, partOk, kindOk };
}

/** What the person's guess would have read, against what the circuit reads: the first probe where they differ by more than 3 percent of the span, or null. */
export function explainGuess(ex, sheet, fault, ans) {
  const actual = readProbes(ex, sheet, fault);
  const g = { part: ans.part, kind: ans.kind };
  const f0 = ex.faults.find((f) => f.part === ans.part && f.kind === ans.kind);
  if (ans.kind === 'value') { if (f0 && f0.value !== undefined) g.value = f0.value; else return { actual, guess: null }; }
  if (f0) { if (f0.pin) g.pin = f0.pin; if (f0.key) g.key = f0.key; }
  const guess = readProbes(ex, sheet, g);
  let diff = null;
  for (let k = 0; k < actual.length; k++) {
    const a = actual[k].value, b = guess[k].value; if (!Number.isFinite(a) && !Number.isFinite(b)) continue;
    const span = Math.max(Math.abs(a) || 0, Math.abs(b) || 0, 1e-12);
    if (!Number.isFinite(a) || !Number.isFinite(b) || Math.abs(a - b) > 0.03 * span) { diff = { probe: actual[k].probe, actual: a, guess: b, unit: actual[k].unit }; break; }
  }
  return { actual, guess, diff };
}
