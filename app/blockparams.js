/* SPDX-License-Identifier: Apache-2.0 */
/**
 * blockparams.js — block parameters and several visibility parameters in one block (0.10 SU.1804, session cad-10). DOM-free.
 * What DWG can hold of this, and what it cannot, is written in docs/DWG-DYNAMIC-BLOCKS.md § SU.1804; the file side is blockparams-file.js.
 *
 * A block definition may carry `bp` (blocks that came from a DWG with its own dynamic data, `block.dyn`, do not: they keep their one visibility parameter):
 *
 *   bp = { params: [{ name, expr, kind?, note? }],                                the Parameters manager's table (params.js: the same engine as the
 *                                                                                 Parameters panel and PartCraft, expr.js; never eval)
 *          vis:    [{ name, objects: [key…], states: [{ name, show: [key…], when? }], expr?, def? }] }
 *
 *   kind   'number' (default) | 'length' | 'angle' | 'count' (a whole number from 0) | 'yesno' (0 or 1). A kind checks the value; it does not convert:
 *          a number is a number (a unit suffix in an expression converts to millimetres and degrees, expr.js).
 *   key    the block object's own `bpk` (an integer the block editor writes on an object when it is put under a visibility parameter). An object of the
 *          block that no visibility parameter lists is always shown; one that a parameter lists is shown in the states that list it.
 *   state  which state a visibility parameter shows, for one reference: its `expr` (a formula over the parameters: the state whose `when` equals the
 *          result, else the state at that 1-based place) when it has one, else the reference's own choice (`insert.bp.vis[name]`), else `def`, else the first.
 *   insert.bp = { vals: { [param name]: expr text } (this reference's own value for a parameter), vis: { [visibility name]: state name } }
 *
 * A reference is drawn, picked, measured and exploded through `bpParts(block, insert)` (walk.js, geom.js), so every part of the program sees the same objects.
 *
 * Parametric blocks (0.12 PB.1; the sums are paramblock.js's, the shared library): a `bp` may also carry
 *   params[i].min / max / step / list   the values a parameter may take
 *   acts    what the parameters do to the objects (stretch, move, rotate, scale, mirror, array, polar, set, label, show)
 *   grips   handles on a placed block (linear, angle, flip, list)
 *   tables  size tables (a row sets several parameters at once)
 *   k       drawing units per parameter unit (a Library block is in millimetres whatever the drawing's unit)
 * bpParts() runs the actions after the visibility states; `BP_OPS` is how CadCraft's objects move, turn and stretch.
 */
import { evaluateVars, nameProblem, setVar, removeVar, usesOf, LIMITS as PLIM } from './params.js';
import { parse, evaluate, formatNumber, literal } from './expr.js';
import * as PB from './paramblock.js';
import { txEntity, stretchEntity, mTranslate, mRotate, mScale, mAbout, mMirror, normAngle, insertMatrix, mInverse, mApply } from './geom.js';   // used inside functions only (geom.js imports this file)

export const KINDS = ['number', 'length', 'angle', 'count', 'yesno'];
export const BP_LIMITS = Object.freeze({ params: 200, vis: 20, states: 64, objects: 100000, name: 40, expr: PLIM.expr, label: 64 });

const text = (s, max) => String(s ?? '').replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, max);
const isKey = (k) => Number.isInteger(k) && k >= 0 && k <= 1e9;
export const emptyBp = () => ({ params: [], vis: [] });
export const hasBp = (b) => !!b && typeof b === 'object' && ((b.params?.length || 0) + (b.vis?.length || 0)) > 0;
/** Does this block's shape follow its parameters (0.12 PB.1)? */
export const isParametric = (b) => !!b && PB.hasDyn(b);
export const cloneBp = (b) => JSON.parse(JSON.stringify(b || emptyBp()));
/** Does a block take part (a block with its own file dynamic data keeps its own single visibility parameter)? */
export const takesBp = (blk) => !!blk && !blk.dyn && !blk.xref;

// -------------------------------------------------------------------------------------------------------- cleaning

/** Untrusted `bp` (a file, a pasted drawing) → a clean copy, or null when it holds nothing. Never throws. */
export function cleanBp(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const out = emptyBp();
  const names = new Set();
  for (const p of (Array.isArray(raw.params) ? raw.params : []).slice(0, BP_LIMITS.params)) {
    if (!p || typeof p.name !== 'string' || nameProblem(p.name, { vars: out.params }) || typeof p.expr !== 'string' || p.expr.length > BP_LIMITS.expr || !parse(p.expr).ok) continue;
    const q = { name: p.name, expr: p.expr };
    if (KINDS.includes(p.kind) && p.kind !== 'number') q.kind = p.kind;
    if (p.note) q.note = text(p.note, PLIM.note);
    Object.assign(q, PB.cleanValueSet(p));   // 0.12 PB.1: min, max, step, list
    out.params.push(q); names.add(p.name);
  }
  const seenVis = new Set();
  for (const v of (Array.isArray(raw.vis) ? raw.vis : []).slice(0, BP_LIMITS.vis)) {
    const name = text(v?.name, BP_LIMITS.label);
    if (!name || seenVis.has(name.toLowerCase())) continue;
    const objects = [...new Set((Array.isArray(v.objects) ? v.objects : []).filter(isKey))].slice(0, BP_LIMITS.objects);
    const own = new Set(objects);
    const states = [], seenSt = new Set();
    for (const s of (Array.isArray(v.states) ? v.states : []).slice(0, BP_LIMITS.states)) {
      const sn = text(s?.name, BP_LIMITS.label);
      if (!sn || seenSt.has(sn.toLowerCase())) continue;
      seenSt.add(sn.toLowerCase());
      const st = { name: sn, show: [...new Set((Array.isArray(s.show) ? s.show : []).filter((k) => isKey(k) && own.has(k)))] };
      if (Number.isFinite(s.when)) st.when = s.when;
      states.push(st);
    }
    if (!states.length) continue;
    seenVis.add(name.toLowerCase());
    const q = { name, objects, states };
    if (typeof v.expr === 'string' && v.expr.trim() && v.expr.length <= BP_LIMITS.expr && parse(v.expr).ok) q.expr = v.expr.trim();
    if (typeof v.def === 'string' && states.some((s) => s.name === v.def)) q.def = v.def;
    out.vis.push(q);
  }
  // 0.12 PB.1: the parametric lists (paramblock.js checks every formula against the parameter names)
  const dyn = PB.cleanDyn(raw, out.params.map((p) => p.name), out.vis.map((v) => v.name));
  if (dyn.acts.length) out.acts = dyn.acts;
  if (dyn.grips.length) out.grips = dyn.grips;
  if (dyn.tables.length) out.tables = dyn.tables;
  if (dyn.k && (out.acts || out.grips)) out.k = dyn.k;
  return hasBp(out) ? out : null;
}

// -------------------------------------------------------------------------------------------------------- how CadCraft's objects follow an action (paramblock.js ops)

/*
 * Review P8: the same bits in every engine. geom.js's txEntity turns an arc's ends with Math.cos / Math.sin and reads them back with Math.atan2, and
 * a circle's radius goes through Math.hypot, even for a plain move; engines may differ in the last bit there. A parametric block's objects move,
 * turn, scale and mirror here instead: the matrix comes from paramblock.js's sinCos / atan2 (plain arithmetic) and arcs, circles, text and
 * references take their new angle by adding, never by measuring. Other kinds go through txEntity with that matrix (points only: no trig).
 */
const TURNS = new Set(['circle', 'arc', 'text', 'insert']);
/** e through the matrix m (x' = m0·x + m2·y + m4), where m turns by `dr` radians and scales by `s` (`th2` set: a mirror across a line at th2 / 2). */
function bpTx(e, m, { dr = 0, s = 1, th2 = null } = {}) {
  if (!TURNS.has(e.type)) return txEntity(e, m);
  const P = (x, y) => ({ x: m[0] * x + m[2] * y + m[4], y: m[1] * x + m[3] * y + m[5] });
  if (e.type === 'circle') { const c = P(e.cx, e.cy); return { ...e, cx: c.x, cy: c.y, r: e.r * s }; }
  if (e.type === 'arc') {
    const c = P(e.cx, e.cy);
    const [a0, a1] = th2 === null ? [e.a0 + dr, e.a1 + dr] : [th2 - e.a1, th2 - e.a0];
    return { ...e, cx: c.x, cy: c.y, r: e.r * s, a0: normAngle(a0), a1: normAngle(a1) };
  }
  const a = P(e.x, e.y);
  if (e.type === 'text') {
    let rot = th2 === null ? (e.rot || 0) + dr : th2 - (e.rot || 0);
    if (th2 !== null && PB.sinCos(normAngle(rot))[1] < -1e-9) rot += Math.PI;   // mirrored text stays readable (MIRRTEXT 0), as txEntity does
    return { ...e, x: a.x, y: a.y, h: e.h * s, rot: normAngle(rot), ...(e.ww ? { ww: e.ww * s } : {}) };
  }
  const rot = th2 === null ? (e.rot || 0) + dr : th2 + Math.PI - (e.rot || 0);   // insert
  return { ...e, x: a.x, y: a.y, rot: normAngle(rot), sx: (e.sx ?? 1) * s * (th2 === null ? 1 : -1), sy: (e.sy ?? 1) * s };
}
/** A distance with √ only (IEEE makes it exact to the bit; Math.hypot is not). */
const dd = (a, b) => { const x = b.x - a.x, y = b.y - a.y; return Math.sqrt(x * x + y * y); };
const keepSag = (b, c0, c1) => (!(Math.abs(b) > 1e-12) || !(c1 > 1e-9) ? b : (b * c0 / 2) * 2 / c1);   // geom.js keepSagitta: the arc keeps its height
/** geom.js bulgeArc with the engine's own trig: the arc from p to q with bulge b → { cx, cy, r, a0, a1 } (stored CCW). */
function bulgeArcD(p, q, b) {
  const [sh, ch] = PB.sinCos(2 * PB.atan2(b, 1));   // half the swept angle (θ = 4 atan b)
  const c = dd(p, q), r = Math.abs(c / (2 * sh)), h = r * ch;
  const ux = (q.x - p.x) / c, uy = (q.y - p.y) / c, sg = b > 0 ? 1 : -1;
  const cx = (p.x + q.x) / 2 - uy * h * sg, cy = (p.y + q.y) / 2 + ux * h * sg;
  let a0 = PB.atan2(p.y - cy, p.x - cx), a1 = PB.atan2(q.y - cy, q.x - cx);
  if (b < 0) [a0, a1] = [a1, a0];
  return { cx, cy, r, a0: normAngle(a0), a1: normAngle(a1) };
}
/** geom.js insertMatrix with the engine's own trig (a turned reference's grips land on the same bits everywhere). */
export function bpInsertMatrix(e, blk) {
  const b = blk?.base || { x: 0, y: 0 }, [sn, c] = PB.sinCos(e.rot || 0), sx = e.sx ?? 1, sy = e.sy ?? 1;
  const a = c * sx, bb = sn * sx, cc = -sn * sy, d = c * sy;
  return [a, bb, cc, d, e.x - a * b.x - cc * b.y, e.y - bb * b.x - d * b.y];
}
const arcEnds = (e) => { const [s0, c0] = PB.sinCos(e.a0), [s1, c1] = PB.sinCos(e.a1); return [{ x: e.cx + e.r * c0, y: e.cy + e.r * s0 }, { x: e.cx + e.r * c1, y: e.cy + e.r * s1 }]; };

const SET_FIELDS = { line: ['x1', 'y1', 'x2', 'y2'], circle: ['cx', 'cy', 'r'], arc: ['cx', 'cy', 'r', 'a0', 'a1'], text: ['x', 'y', 'h', 'rot'], point: ['x', 'y'] };
const SET_ANGLES = new Set(['a0', 'a1', 'rot']), SET_POSITIVE = new Set(['r', 'h']);
export const BP_OPS = {
  key: (e) => e.bpk,
  move: (e, dx, dy) => bpTx(e, [1, 0, 0, 1, dx, dy]),
  rotate(e, r, cx, cy, deg) {
    const [sn, c] = Number.isFinite(deg) ? PB.sinCosDeg(deg) : PB.sinCos(r);
    return bpTx(e, [c, sn, -sn, c, cx - c * cx + sn * cy, cy - sn * cx - c * cy], { dr: Number.isFinite(deg) ? deg * Math.PI / 180 : r });
  },
  scale: (e, s, cx, cy) => bpTx(e, [s, 0, 0, s, cx - s * cx, cy - s * cy], { s }),
  mirror(e, x0, y0, x1, y1) {
    const dx = x1 - x0, dy = y1 - y0, L2 = dx * dx + dy * dy, a = (dx * dx - dy * dy) / L2, b = 2 * dx * dy / L2;
    return bpTx(e, [a, b, b, -a, x0 - a * x0 - b * y0, y0 - b * x0 + a * y0], { th2: 2 * PB.atan2(dy, dx) });
  },
  stretch(e, inside, dx, dy) {
    if (e.type === 'arc') {   // whole (or only its centre in the frame): it moves; one end in the frame: it is reshaped below
      const [s0, s1] = arcEnds(e), a = inside(s0), b = inside(s1);
      if (a && b) return bpTx(e, [1, 0, 0, 1, dx, dy]);
      if (!a && !b) return inside({ x: e.cx, y: e.cy }) ? bpTx(e, [1, 0, 0, 1, dx, dy]) : null;
      // one end in the frame: that end moves and the arc keeps its height (geom.js stretchEntity's rule, with this file's trig)
      const sweep = normAngle(e.a1 - e.a0) || 2 * Math.PI, [sq, cq] = PB.sinCos(sweep / 4);
      const p = a ? { x: s0.x + dx, y: s0.y + dy } : s0, q = b ? { x: s1.x + dx, y: s1.y + dy } : s1;
      if (dd(p, q) <= 1e-9) return null;
      const g = bulgeArcD(p, q, keepSag(sq / cq, dd(s0, s1), dd(p, q)));
      return { ...e, cx: g.cx, cy: g.cy, r: g.r, a0: g.a0, a1: g.a1 };
    }
    if (e.type === 'poly') {   // geom.js's rule; an arc segment with one end moved keeps its height (distances by √, not Math.hypot)
      const n = e.pts.length, hit = e.pts.map((p) => inside(p));
      if (!hit.some(Boolean)) return null;
      const pts = e.pts.map((p, i) => (hit[i] ? { ...p, x: p.x + dx, y: p.y + dy } : { ...p }));
      for (let i = 0, segs = e.closed ? n : n - 1; i < segs; i++) {
        const j = (i + 1) % n;
        if (hit[i] !== hit[j] && Math.abs(e.pts[i].b || 0) > 1e-12) pts[i].b = keepSag(e.pts[i].b, dd(e.pts[i], e.pts[j]), dd(pts[i], pts[j]));
      }
      return { ...e, pts };
    }
    if (TURNS.has(e.type)) { const p = e.type === 'circle' ? { x: e.cx, y: e.cy } : { x: e.x, y: e.y }; return inside(p) ? bpTx(e, [1, 0, 0, 1, dx, dy]) : null; }
    return stretchEntity(e, inside, dx, dy);
  },
  /** One object's own numbers: lengths in parameter units (× k), angles in degrees. A polyline's vertices are x0, y0, b0, x1, … */
  set(e, f, k) {
    const out = { ...e };
    let any = false;
    if (e.type === 'poly') {
      const pts = e.pts.map((p) => ({ ...p }));
      for (const [name, v] of Object.entries(f)) {
        const m = /^([xyb])(\d{1,5})$/.exec(name), p = m && pts[+m[2]];
        if (!p) continue;
        if (m[1] === 'b') p.b = v; else p[m[1]] = v * k;
        any = true;
      }
      return any ? { ...e, pts } : null;
    }
    for (const name of SET_FIELDS[e.type] || []) {
      const v = f[name];
      if (v === undefined) continue;
      if (SET_POSITIVE.has(name) && !(v > 0)) return null;
      out[name] = SET_ANGLES.has(name) ? normAngle(v * Math.PI / 180) : v * k;
      any = true;
    }
    return any ? out : null;
  },
  label: (e, s) => (e.type === 'text' && s ? { ...e, s } : null),
};

// -------------------------------------------------------------------------------------------------------- evaluation

const pset = (bp, vals) => ({
  vars: bp.params.map((p) => (vals && typeof vals[p.name] === 'string' && parse(vals[p.name]).ok ? { ...p, expr: vals[p.name] } : p)),
  links: [],
});

/** Every parameter's value for one reference (`vals`: its own expressions over the definition's). → { values: Map, errors: Map(name → message) } plus the kind problems. */
export function evalParams(bp, vals = null) {
  const r = evaluateVars(pset(bp, vals));
  const errors = new Map(r.errors);
  for (const p of bp.params) {
    const v = r.values.get(p.name);
    if (v === undefined) continue;
    const bad = kindProblem(p.kind, v);
    if (bad) errors.set(p.name, bad);
  }
  return { values: r.values, errors };
}

/** Why a value does not fit a kind, or null (messages are keys the UI translates: blockparams.err.*). */
export function kindProblem(kind, v) {
  if (kind === 'count' && !(Number.isInteger(v) && v >= 0)) return 'blockparams.err.count';
  if (kind === 'yesno' && v !== 0 && v !== 1) return 'blockparams.err.yesno';
  if (kind === 'length' && !(Math.abs(v) < 1e12)) return 'blockparams.err.range';
  return null;
}

/** The state a visibility parameter shows → { state, error? } (`values`: evalParams's Map; `chosen`: insert.bp.vis). */
export function stateOf(vis, values, chosen = null) {
  const pick = (n) => vis.states.find((s) => s.name === n) || null;
  if (vis.expr) {
    const r = parse(vis.expr, [...values.keys()]);
    if (!r.ok) return { state: pick(vis.def) || vis.states[0], error: r.error };
    const miss = (r.uses || []).filter((u) => !values.has(u));
    if (miss.length) return { state: pick(vis.def) || vis.states[0], error: 'blockparams.err.novalue:' + miss.join(', ') };
    let n;
    try { n = evaluate(r.ast, values); } catch (e) { return { state: pick(vis.def) || vis.states[0], error: String(e?.message || e) }; }
    const byWhen = vis.states.find((s) => Number.isFinite(s.when) && Math.abs(s.when - n) < 1e-9);
    if (byWhen) return { state: byWhen };
    if (!vis.states.some((s) => Number.isFinite(s.when))) { const s = vis.states[Math.round(n) - 1]; if (s && Math.abs(n - Math.round(n)) < 1e-9) return { state: s }; }
    return { state: pick(vis.def) || vis.states[0], error: 'blockparams.err.nostate:' + formatNumber(n) };
  }
  return { state: pick(chosen && chosen[vis.name]) || pick(vis.def) || vis.states[0] };
}

/** Everything a reference shows: { values, errors, states: { visName: state }, hidden: Set(key) }. */
export function resolveBp(bp, ref = null) {
  const { values, errors } = evalParams(bp, ref?.vals);
  const states = {}, hidden = new Set(), problems = [];
  for (const v of bp.vis) {
    const r = stateOf(v, values, ref?.vis);
    states[v.name] = r.state.name;
    if (r.error) problems.push({ vis: v.name, error: r.error });
    const on = new Set(r.state.show);
    for (const k of v.objects) if (!on.has(k)) hidden.add(k);
  }
  return { values, errors, states, hidden, problems };
}

const memo = new WeakMap();   // block.entities (the array) → { bp, byRef: Map(key → parts) }
/** The objects of a block one reference shows (the block's own array when nothing is hidden). */
export function bpParts(blk, ref = null) {
  const bp = blk.bp;
  if (!bp || (!bp.vis.length && !bp.acts?.length)) return blk.entities;
  let m = memo.get(blk.entities);
  if (!m || m.bp !== bp) memo.set(blk.entities, (m = { bp, byRef: new Map() }));
  const key = ref && (ref.vals || ref.vis) ? JSON.stringify([ref.vals || null, ref.vis || null]) : '';
  let parts = m.byRef.get(key);
  if (!parts) {
    const { hidden, values } = resolveBp(bp, ref);
    parts = hidden.size ? blk.entities.filter((e) => !(Number.isInteger(e.bpk) && hidden.has(e.bpk))) : blk.entities;
    if (bp.acts?.length) parts = PB.applyActs(bp, parts, values, BP_OPS).parts;   // 0.12 PB.1: the shape follows the parameters
    if (m.byRef.size > 200) m.byRef.clear();
    m.byRef.set(key, parts);
  }
  return parts;
}

/** The objects shown in a given state of every visibility parameter (the default state's view for a file other programs read). */
export function defaultParts(blk) {
  if (!blk.bp || (!blk.bp.vis.length && !blk.bp.acts?.length)) return blk.entities;
  return bpParts(blk, null);
}

// -------------------------------------------------------------------------------------------------------- editing (pure: each takes a bp and changes it)

const byName = (list, name) => list.find((x) => x.name === name) || null;
const fail = (error, extra = {}) => ({ ok: false, error, ...extra });   // `error`: a lang key (blockparams.err.*) or a params.js message

/** Add or change a parameter: { name, expr, kind?, note?, rename? } → { ok } | { ok: false, error }. */
export function setParam(bp, { name, expr, kind, note, rename }) {
  if (kind !== undefined && !KINDS.includes(kind)) return fail('blockparams.err.kind');
  const p = { vars: bp.params.map((v) => ({ ...v })), links: [] };   // a copy: nothing changes unless the whole edit is good
  if (rename !== undefined && rename !== name && PB.dynUses(bp).has(rename)) return fail('blockparams.err.usedbydyn');   // 0.12 PB.1: its actions and grips name it
  const r = setVar(p, name, expr, { note, rename });
  if (!r.ok) return r;
  const v = byName(p.vars, name);
  if (kind !== undefined) { if (kind === 'number') delete v.kind; else v.kind = kind; }
  const ev = evalParams({ params: p.vars });
  const bad = ev.errors.get(name);
  if (bad) return fail(bad);   // a value that does not fit its kind, an unknown name, a name with no value: refused
  bp.params = p.vars;
  return { ok: true };
}

/** Remove a parameter; refused while another parameter or a visibility formula uses it. */
export function removeParam(bp, name, { inline = false } = {}) {
  const used = bp.vis.filter((v) => v.expr && (parse(v.expr).uses || []).includes(name)).map((v) => v.name);
  if (used.length) return fail('blockparams.err.usedby', { by: used });
  if (PB.dynUses(bp).has(name)) return fail('blockparams.err.usedbydyn');   // 0.12 PB.1: an action, a grip or a size table works with it
  const p = { vars: bp.params, links: [] };
  const r = removeVar(p, name, { inline });
  if (r.ok) bp.params = p.vars;
  return r;
}

/** Where a parameter is used: other parameters and visibility formulas. */
export function paramUses(bp, name) {
  const u = usesOf({ vars: bp.params, links: [] }, name);
  return { params: u.vars, vis: bp.vis.filter((v) => v.expr && (parse(v.expr).uses || []).includes(name)).map((v) => v.name) };
}

/** A new visibility parameter with its first state. */
export function addVis(bp, name, firstState = 'State 1') {
  const n = text(name, BP_LIMITS.label);
  if (!n) return fail('blockparams.err.name');
  if (bp.vis.length >= BP_LIMITS.vis) return fail('blockparams.err.limit');
  if (bp.vis.some((v) => v.name.toLowerCase() === n.toLowerCase())) return fail('blockparams.err.dupvis');
  bp.vis.push({ name: n, objects: [], states: [{ name: text(firstState, BP_LIMITS.label) || 'State 1', show: [] }] });
  return { ok: true };
}
export function removeVis(bp, name) {
  const i = bp.vis.findIndex((v) => v.name === name);
  if (i < 0) return fail('blockparams.err.novis');
  bp.vis.splice(i, 1);
  return { ok: true };
}
export function renameVis(bp, from, to) {
  const v = byName(bp.vis, from), n = text(to, BP_LIMITS.label);
  if (!v) return fail('blockparams.err.novis');
  if (!n) return fail('blockparams.err.name');
  if (bp.vis.some((x) => x !== v && x.name.toLowerCase() === n.toLowerCase())) return fail('blockparams.err.dupvis');
  v.name = n;
  return { ok: true };
}
/** Set (or with '' clear) the formula of a visibility parameter. */
export function setVisExpr(bp, name, expr) {
  const v = byName(bp.vis, name);
  if (!v) return fail('blockparams.err.novis');
  const e = String(expr ?? '').trim();
  if (!e) { delete v.expr; return { ok: true }; }
  if (e.length > BP_LIMITS.expr) return fail('blockparams.err.long');
  const r = parse(e, bp.params.map((p) => p.name));
  if (!r.ok) return fail(r.error);
  v.expr = e;
  return { ok: true };
}
export function setVisDefault(bp, name, state) {
  const v = byName(bp.vis, name);
  if (!v || !v.states.some((s) => s.name === state)) return fail('blockparams.err.nostate0');
  v.def = state;
  return { ok: true };
}
/** A state, optionally copying what another state shows. `how`: 'copy' (of `from`) | 'all' | 'none'. */
export function addState(bp, visName, name, { how = 'none', from = null, when } = {}) {
  const v = byName(bp.vis, visName), n = text(name, BP_LIMITS.label);
  if (!v) return fail('blockparams.err.novis');
  if (!n) return fail('blockparams.err.name');
  if (v.states.length >= BP_LIMITS.states) return fail('blockparams.err.limit');
  if (v.states.some((s) => s.name.toLowerCase() === n.toLowerCase())) return fail('blockparams.err.dupstate');
  const src = from && byName(v.states, from);
  const st = { name: n, show: how === 'all' ? [...v.objects] : how === 'copy' && src ? [...src.show] : [] };
  if (Number.isFinite(when)) st.when = when;
  v.states.push(st);
  return { ok: true };
}
export function renameState(bp, visName, from, to) {
  const v = byName(bp.vis, visName), s = v && byName(v.states, from), n = text(to, BP_LIMITS.label);
  if (!s) return fail('blockparams.err.nostate0');
  if (!n) return fail('blockparams.err.name');
  if (v.states.some((x) => x !== s && x.name.toLowerCase() === n.toLowerCase())) return fail('blockparams.err.dupstate');
  s.name = n;
  if (v.def === from) v.def = n;
  return { ok: true };
}
/** Delete a state (the last one stays). → { ok, renamed? } ; references that chose it fall back to the default (resolved at draw time). */
export function removeState(bp, visName, name) {
  const v = byName(bp.vis, visName), i = v ? v.states.findIndex((s) => s.name === name) : -1;
  if (i < 0) return fail('blockparams.err.nostate0');
  if (v.states.length < 2) return fail('blockparams.err.laststate');
  v.states.splice(i, 1);
  if (v.def === name) delete v.def;
  return { ok: true };
}
export function setStateWhen(bp, visName, name, when) {
  const v = byName(bp.vis, visName), s = v && byName(v.states, name);
  if (!s) return fail('blockparams.err.nostate0');
  if (when === null || when === '' || when === undefined) delete s.when;
  else if (Number.isFinite(+when)) s.when = +when;
  else return fail('blockparams.err.when');
  return { ok: true };
}

/**
 * Put objects (their keys) under a visibility parameter, shown or hidden in one state; the other states keep what they had.
 * `show`: true = the objects are shown in `state` | false = hidden in it (still governed by the parameter). Objects new to the parameter start hidden in
 * every other state (they were not part of them), shown in this one when `show`.
 */
export function assignObjects(bp, visName, state, keys, show = true) {
  const v = byName(bp.vis, visName), s = v && byName(v.states, state);
  if (!s) return fail('blockparams.err.nostate0');
  const ks = [...new Set(keys.filter(isKey))];
  if (v.objects.length + ks.length > BP_LIMITS.objects) return fail('blockparams.err.limit');
  const have = new Set(v.objects);
  for (const k of ks) if (!have.has(k)) { have.add(k); v.objects.push(k); }
  const on = new Set(s.show);
  for (const k of ks) { if (show) on.add(k); else on.delete(k); }
  s.show = [...on];
  return { ok: true, n: ks.length };
}
/** Take objects out of a visibility parameter altogether (always shown as far as it is concerned). */
export function releaseObjects(bp, visName, keys) {
  const v = byName(bp.vis, visName);
  if (!v) return fail('blockparams.err.novis');
  const gone = new Set(keys);
  v.objects = v.objects.filter((k) => !gone.has(k));
  for (const s of v.states) s.show = s.show.filter((k) => !gone.has(k));
  return { ok: true };
}
/** Drop keys no object of the block carries any more (after the block editor deleted objects). */
export function pruneBp(bp, entities) {
  const have = new Set(entities.filter((e) => Number.isInteger(e.bpk)).map((e) => e.bpk));
  for (const v of bp.vis) { v.objects = v.objects.filter((k) => have.has(k)); for (const s of v.states) s.show = s.show.filter((k) => have.has(k)); }
  return bp;
}
/** The next free `bpk` for a block's objects. */
export const nextKey = (entities, bp = null) => {
  let m = 0;
  for (const e of entities) if (Number.isInteger(e.bpk)) m = Math.max(m, e.bpk + 1);
  for (const v of bp?.vis || []) for (const k of v.objects) m = Math.max(m, k + 1);
  return m;
};

// -------------------------------------------------------------------------------------------------------- a reference

/** Set a reference's own value of a parameter (expr text; '' = the definition's). → the new insert.bp (null when nothing is left). */
export function refSetValue(ref, bp, name, expr) {
  const out = { ...(ref || {}), vals: { ...(ref?.vals || {}) } };
  const def = byName(bp.params, name);
  const e = String(expr ?? '').trim();
  if (!def) return { ok: false, error: 'blockparams.err.noparam' };
  if (!e || e === def.expr) delete out.vals[name];
  else {
    const r = parse(e, bp.params.map((p) => p.name));
    if (!r.ok) return { ok: false, error: r.error };
    out.vals[name] = e;
  }
  const ev = evalParams(bp, out.vals);
  if (ev.errors.has(name)) return { ok: false, error: ev.errors.get(name) };
  const why = PB.valueSetProblem(def, ev.values.get(name));   // 0.12 PB.1: the values the parameter may take
  if (why) return { ok: false, error: 'blockparams.err.set.' + why + ':' + valueSetText(def) };
  return { ok: true, bp: tidyRef(out) };
}
/** Set which state a reference shows for a visibility parameter. */
export function refSetState(ref, bp, visName, state) {
  const v = byName(bp.vis, visName);
  if (!v || !v.states.some((s) => s.name === state)) return { ok: false, error: 'blockparams.err.nostate0' };
  const out = { ...(ref || {}), vis: { ...(ref?.vis || {}) } };
  if (state === (v.def || v.states[0].name)) delete out.vis[visName]; else out.vis[visName] = state;
  return { ok: true, bp: tidyRef(out) };
}
function tidyRef(r) {
  const o = {};
  if (r.vals && Object.keys(r.vals).length) o.vals = r.vals;
  if (r.vis && Object.keys(r.vis).length) o.vis = r.vis;
  return Object.keys(o).length ? o : null;
}
/** Untrusted insert.bp → clean (or null). */
export function cleanRef(raw, bp = null) {
  if (!raw || typeof raw !== 'object') return null;
  const o = {};
  if (raw.vals && typeof raw.vals === 'object') {
    const v = {};
    for (const [k, x] of Object.entries(raw.vals).slice(0, BP_LIMITS.params)) if (typeof x === 'string' && x.length <= BP_LIMITS.expr && parse(x).ok && (!bp || bp.params.some((p) => p.name === k))) v[k] = x;
    if (Object.keys(v).length) o.vals = v;
  }
  if (raw.vis && typeof raw.vis === 'object') {
    const v = {};
    for (const [k, x] of Object.entries(raw.vis).slice(0, BP_LIMITS.vis)) if (typeof x === 'string' && x.length <= BP_LIMITS.label && (!bp || bp.vis.some((s) => s.name === k && s.states.some((q) => q.name === x)))) v[k] = x;
    if (Object.keys(v).length) o.vis = v;
  }
  return Object.keys(o).length ? o : null;
}

/** The state names a visibility parameter offers, with the one a reference shows now: [{ name, current, when? }]. */
export function statesFor(bp, visName, ref = null) {
  const v = byName(bp.vis, visName);
  if (!v) return [];
  const cur = resolveBp(bp, ref).states[visName];
  return v.states.map((s) => ({ name: s.name, current: s.name === cur, ...(Number.isFinite(s.when) ? { when: s.when } : {}) }));
}

// -------------------------------------------------------------------------------------------------------- parametric blocks (0.12 PB.1; paramblock.js)

/** A parameter's value set in words a message can carry: '300 to 2400, step 50' | '6, 8, 10'. */
export function valueSetText(p) {
  if (Array.isArray(p?.list) && p.list.length) return p.list.map((v) => formatNumber(v)).join(', ');
  const parts = [];
  if (Number.isFinite(p?.min) || Number.isFinite(p?.max)) parts.push((Number.isFinite(p.min) ? formatNumber(p.min) : '…') + ' – ' + (Number.isFinite(p.max) ? formatNumber(p.max) : '…'));
  if (Number.isFinite(p?.step)) parts.push('± ' + formatNumber(p.step));
  return parts.join(', ');
}
/** Set (or with {} clear) the values a parameter may take: { min?, max?, step?, list? }. The definition's own value must fit. */
export function setValueSet(bp, name, set) {
  const p = byName(bp.params, name);
  if (!p) return fail('blockparams.err.noparam');
  const clean = PB.cleanValueSet(set || {});
  const trial = { ...p };
  for (const k of ['min', 'max', 'step', 'list']) delete trial[k];
  Object.assign(trial, clean);
  const v = evalParams(bp).values.get(name);
  const why = PB.valueSetProblem(trial, v);
  if (why) return fail('blockparams.err.set.' + why + ':' + valueSetText(trial));
  bp.params = bp.params.map((q) => (q === p ? trial : q));
  return { ok: true };
}

const dynNames = (bp) => [bp.params.map((p) => p.name), bp.vis.map((v) => v.name)];
/** Replace one of the parametric lists ('acts' | 'grips' | 'tables') with `list`; refused (nothing kept) when any entry is not sound. */
export function setDynList(bp, which, list) {
  if (!['acts', 'grips', 'tables'].includes(which) || !Array.isArray(list)) return fail('blockparams.err.dyn');
  const trial = { acts: bp.acts || [], grips: bp.grips || [], tables: bp.tables || [], k: bp.k, [which]: list };
  const c = PB.cleanDyn(trial, ...dynNames(bp));
  if (c[which].length !== list.length) return fail('blockparams.err.dyn.' + which);
  if (which === 'tables') c.grips = PB.cleanDyn({ ...trial, tables: c.tables }, ...dynNames(bp)).grips;   // a grip of a table that went away goes with it
  for (const k of ['acts', 'grips', 'tables']) { if (c[k].length) bp[k] = c[k]; else delete bp[k]; }
  return { ok: true };
}
export const addAct = (bp, act) => setDynList(bp, 'acts', [...(bp.acts || []), act]);
export const removeAct = (bp, i) => (bp.acts?.[i] ? setDynList(bp, 'acts', bp.acts.filter((_, j) => j !== i)) : fail('blockparams.err.dyn'));
export const addGrip = (bp, grip) => setDynList(bp, 'grips', [...(bp.grips || []), grip]);
export const removeGrip = (bp, i) => (bp.grips?.[i] ? setDynList(bp, 'grips', bp.grips.filter((_, j) => j !== i)) : fail('blockparams.err.dyn'));
/** Add a size table or replace the one of that name. */
export function setTable(bp, table) {
  const name = text(table?.name, BP_LIMITS.label);
  if (!name) return fail('blockparams.err.name');
  const rest = (bp.tables || []).filter((t) => t.name.toLowerCase() !== name.toLowerCase());
  return setDynList(bp, 'tables', [...rest, { ...table, name }]);
}
export const removeTable = (bp, name) => ((bp.tables || []).some((t) => t.name === name) ? setDynList(bp, 'tables', bp.tables.filter((t) => t.name !== name)) : fail('blockparams.err.notable'));

// ---- 0.16 MW.451: the author's grid for a size table (lookup table): new table, add / remove columns and rows, edit a cell, rename. One call = one edit;
// each goes through the same cleaning as a table made with PBLOCK, and is refused (nothing kept) when the result is not sound.
const tableByName = (bp, name) => (bp.tables || []).find((t) => t.name === name);
/** Put `table` where the table `from` is (same place in the list). A table, row or column the cleaning would drop is refused instead. */
function putTable(bp, from, table) {
  const name = text(table.name, BP_LIMITS.label);
  if (!name) return fail('blockparams.err.name');
  if ((bp.tables || []).some((t) => t.name !== from && t.name.toLowerCase() === name.toLowerCase())) return fail('blockparams.err.tablename');
  const next = { ...table, name };
  const list = (bp.tables || []).map((t) => (t.name === from ? next : t));
  const got = PB.cleanDyn({ acts: bp.acts || [], grips: bp.grips || [], tables: list, k: bp.k }, ...dynNames(bp)).tables.find((t) => t.name === name);
  if (!got || got.cols.length !== next.cols.length || got.rows.length !== next.rows.length) return fail('blockparams.err.tablecell');
  const grips = bp.grips;
  if (from !== name && grips) bp.grips = grips.map((g) => (g.table === from ? { ...g, table: name } : g));   // a list grip follows its table's new name
  const r = setDynList(bp, 'tables', list);
  if (!r.ok && grips) bp.grips = grips;
  return r;
}
const editTable = (bp, name, fn) => { const tb = tableByName(bp, name); if (!tb) return fail('blockparams.err.notable'); const c = JSON.parse(JSON.stringify(tb)); const r = fn(c); return r || putTable(bp, name, c); };
const paramOf = (bp, name) => bp.params.find((p) => p.name === name);
/** A new size table of one column (a parameter of the block) and one row, named for the parameter's formula now. */
export function newTable(bp, name, col, rowName = '') {
  const n = text(name, BP_LIMITS.label), p = paramOf(bp, col);
  if (!n) return fail('blockparams.err.name');
  if (tableByName(bp, n) || (bp.tables || []).some((t) => t.name.toLowerCase() === n.toLowerCase())) return fail('blockparams.err.tablename');
  if (!p) return fail('blockparams.err.tablecol');
  return setTable(bp, { name: n, cols: [col], rows: [{ name: text(rowName, BP_LIMITS.label) || 'Row 1', vals: [p.expr] }] });
}
export const renameTable = (bp, name, to) => editTable(bp, name, (tb) => { tb.name = to; });
/** Add a column (a parameter not yet in the table); every row starts with that parameter's own formula. */
export const addTableColumn = (bp, name, col) => editTable(bp, name, (tb) => {
  const p = paramOf(bp, col);
  if (!p || tb.cols.includes(col)) return fail('blockparams.err.tablecol');
  tb.cols.push(col); for (const r of tb.rows) r.vals.push(p.expr);
});
/** Remove a column; the last one goes only with the table (removeTable). */
export const removeTableColumn = (bp, name, col) => editTable(bp, name, (tb) => {
  const i = tb.cols.indexOf(col);
  if (i < 0 || tb.cols.length < 2) return fail('blockparams.err.tablelast');
  tb.cols.splice(i, 1); for (const r of tb.rows) r.vals.splice(i, 1);
});
/** Add a row; its values are the block's own formulas for the columns (the row you would have with nothing changed), then edit them. */
export const addTableRow = (bp, name, rowName, vals = null) => editTable(bp, name, (tb) => {
  tb.rows.push({ name: text(rowName, BP_LIMITS.label), vals: tb.cols.map((c, i) => (vals && vals[i] != null ? String(vals[i]) : paramOf(bp, c)?.expr ?? '0')) });
});
export const removeTableRow = (bp, name, rowName) => editTable(bp, name, (tb) => {
  if (tb.rows.length < 2 || !tb.rows.some((r) => r.name === rowName)) return fail('blockparams.err.tablelast');
  tb.rows = tb.rows.filter((r) => r.name !== rowName);
});
export const renameTableRow = (bp, name, rowName, to) => editTable(bp, name, (tb) => { const r = tb.rows.find((x) => x.name === rowName); if (!r) return fail('blockparams.err.notable'); r.name = text(to, BP_LIMITS.label); });
/** Set one cell: the formula (a number, or a formula over the parameters) the row gives that column's parameter. */
export const setTableCell = (bp, name, rowName, col, expr) => editTable(bp, name, (tb) => {
  const r = tb.rows.find((x) => x.name === rowName), i = tb.cols.indexOf(col);
  if (!r || i < 0) return fail('blockparams.err.notable');
  r.vals[i] = String(expr ?? '').trim();
});

/** Choose a size table's row for a reference: every column's parameter takes the row's value. → { ok, bp } */
export function refSetTable(ref, bp, tableName, rowName) {
  const tb = (bp.tables || []).find((t) => t.name === tableName), vals = tb && PB.tableValues(tb, rowName);
  if (!vals) return { ok: false, error: 'blockparams.err.notable' };
  let cur = ref || null;
  for (const [name, expr] of Object.entries(vals)) {
    const r = refSetValue(cur, bp, name, expr);
    if (!r.ok) return r;
    cur = r.bp;
  }
  return { ok: true, bp: cur };
}
/** The row of a size table a reference shows now (its name), or null when its values match no row. */
export const refTableRow = (bp, ref, tableName) => PB.tableRow((bp.tables || []).find((t) => t.name === tableName), resolveBp(bp, ref).values)?.name ?? null;

/**
 * A reference's parametric grips, in world coordinates: [{ x, y, key: 'bp:<i>', shape, kind, name, drag, ux?, uy?, param?, table?, vis? }]
 * shape: 'arrow' (linear) | 'point' (angle) | 'flip' | 'vis' (a list). [] for a block with none.
 */
export function refGrips(blk, e) {
  const bp = blk?.bp;
  if (!bp?.grips?.length) return [];
  const m = bpInsertMatrix(e, blk), { values } = resolveBp(bp, e.bp);   // review P8: the same bits everywhere, also on a turned reference
  const base = blk.base || { x: 0, y: 0 };
  return PB.gripList(bp, values).map((g) => {
    const w = mApply(m, { x: g.x, y: g.y });
    const o = { x: w.x, y: w.y, key: 'bp:' + g.i, shape: { linear: 'arrow', angle: 'point', flip: 'flip', list: 'vis' }[g.t], kind: g.t, name: g.name, drag: g.drag };
    for (const f of ['param', 'table', 'vis']) if (g[f]) o[f] = g[f];
    if (g.t === 'linear') { const a = mApply(m, { x: g.x + g.ux, y: g.y + g.uy }); o.ux = a.x - w.x; o.uy = a.y - w.y; }
    if (g.t === 'flip') { o.ux = m[0]; o.uy = m[1]; }
    return o;
  });
}
/** A dragged grip ('bp:<i>') put at the world point `to` → the reference with its new value (a new object), or null when nothing changes. */
export function refGripMove(blk, e, key, to) {
  const bp = blk?.bp, i = /^bp:(\d+)$/.exec(String(key))?.[1];
  if (!bp?.grips || i === undefined) return null;
  const inv = mInverse(bpInsertMatrix(e, blk));
  if (!inv) return null;
  const { values } = resolveBp(bp, e.bp);
  const hit = PB.gripDrag(bp, +i, values, mApply(inv, to), bp.params);
  if (!hit) return null;
  const r = refSetValue(e.bp, bp, hit.param, formatNumber(hit.value));
  if (!r.ok) return null;
  const out = { ...e };
  if (r.bp) out.bp = r.bp; else delete out.bp;
  return out;
}
/** A flip grip clicked: the yes/no parameter switches. → { ok, bp } */
export function refFlip(ref, bp, name) {
  const v = resolveBp(bp, ref).values.get(name);
  return refSetValue(ref, bp, name, v ? '0' : '1');
}
/** The list a list grip opens: { title, rows: [{ name, current, pick() → { ok, bp } }] } for a parameter's values, a size table or a visibility parameter. */
export function refChoices(bp, ref, g) {
  const r = resolveBp(bp, ref);
  if (g.table) {
    const tb = (bp.tables || []).find((t) => t.name === g.table), cur = tb && PB.tableRow(tb, r.values)?.name;
    return tb ? { title: tb.name, rows: tb.rows.map((row) => ({ name: row.name, current: row.name === cur, pick: () => refSetTable(ref, bp, tb.name, row.name) })) } : null;
  }
  if (g.vis) {
    const v = byName(bp.vis, g.vis);
    return v ? { title: v.name, rows: statesFor(bp, v.name, ref).map((s) => ({ name: s.name, current: s.current, pick: () => refSetState(ref, bp, v.name, s.name) })) } : null;
  }
  const p = byName(bp.params, g.param), cur = r.values.get(g.param);
  if (!p) return null;
  return { title: p.name, rows: PB.listChoices(p).map((c) => ({ name: c.name, current: Number.isFinite(cur) && Math.abs(c.value - cur) < 1e-9, pick: () => refSetValue(ref, bp, p.name, c.name) })) };
}
/** A reference's value of a parameter as plain text for a field: its own formula, else the definition's. */
export const refValueText = (bp, ref, name) => ref?.vals?.[name] ?? byName(bp.params, name)?.expr ?? '';
/** A formula that is a plain number → the number, else null (a worked-out parameter). */
export const literal0 = (src) => literal(src);

/** A value set as people type it: '' (any value) | '6, 8, 10' (a list) | '300..2400' | '300..2400 step 50' | '..2400' | 'step 5'. → { ok, set } | { ok: false } */
export function parseValueSet(src) {
  const s = String(src ?? '').trim();
  if (!s || /^(-|any|none)$/i.test(s)) return { ok: true, set: {} };   // a dash: any value (PBLOCK's Enter keeps the values shown)
  const num = (x) => { const v = literal(String(x).trim()); return v === null || !Number.isFinite(v) ? null : v; };
  const m = /^(.*?)\s*\.\.\s*(.*?)(?:\s+step\s+(.+))?$/i.exec(s) || /^()()step\s+(.+)$/i.exec(s);
  if (m) {
    const set = {};
    for (const [k, x] of [['min', m[1]], ['max', m[2]], ['step', m[3]]]) { if (x === undefined || String(x).trim() === '') continue; const v = num(x); if (v === null) return { ok: false }; set[k] = v; }
    if (set.min !== undefined && set.max !== undefined && set.max < set.min) return { ok: false };
    if (set.step !== undefined && !(set.step > 0)) return { ok: false };
    return { ok: true, set };
  }
  const list = s.split(/[,;]/).map(num);
  return list.length && list.every((v) => v !== null) ? { ok: true, set: { list } } : { ok: false };
}
/** The same, written back for a field. */
export function valueSetInput(p) {
  if (Array.isArray(p?.list) && p.list.length) return p.list.map((v) => formatNumber(v)).join(', ');
  const has = (k) => Number.isFinite(p?.[k]);
  if (!has('min') && !has('max')) return has('step') ? 'step ' + formatNumber(p.step) : '';
  return (has('min') ? formatNumber(p.min) : '') + '..' + (has('max') ? formatNumber(p.max) : '') + (has('step') ? ' step ' + formatNumber(p.step) : '');
}
/** One action, grip or table in a line of plain text (lists in BPARAMS and PBLOCK). */
export function describeDyn(which, x) {
  if (which === 'tables') return x.name + ': ' + x.cols.join(', ') + ' (' + x.rows.map((r) => r.name).join(', ') + ')';
  if (which === 'grips') return x.t + ' ' + (x.param || x.table || x.vis || '') + ' @ ' + x.x + ', ' + x.y;
  const rest = Object.entries(x).filter(([k]) => !['t', 'keys', 'key', 'f'].includes(k)).map(([k, v]) => k + ' = ' + v);
  if (x.f) rest.push(...Object.entries(x.f).map(([k, v]) => k + ' = ' + v));
  const n = x.t === 'set' || x.t === 'label' ? 1 : x.keys ? x.keys.length : null;
  return x.t + (n === null ? '' : ' [' + n + ']') + ': ' + rest.join('; ');
}
