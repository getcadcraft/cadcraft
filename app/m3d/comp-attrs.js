/* SPDX-License-Identifier: Apache-2.0 */
/**
 * comp-attrs.js — components with attributes and formulas (0.16). DOM-free: bin/test-modelcraft-attrs.mjs runs it.
 *
 * The original component definition keeps `def.attrs = {list, rules}`:
 *   list  [{name, kind: 'length' | 'number' | 'choice', text, choices?: [word], axis?: 'x' | 'y' | 'z', label?, min?, max?}]
 *         `label` is what Options shows; `min` and `max` (formulas) are the limits of a length or a number.
 *         `text` is the usual value: a length, a number, a calculation that may name other attributes (and the model's
 *         variables), or one of the choices. An attribute with an `axis` is the component's size along red, green or blue.
 *   rules [{part: placement id in the definition, prop: 'pos' | 'size' | 'copies' | 'spacing' | 'hidden' | 'material',
 *           axis: 'x' | 'y' | 'z' (not for hidden and material), text}]
 * `units` is the unit a bare number means in the table (the model's when it was first set), so the component means the same in a model
 * of another unit; a copy's own values are kept with their unit written (ownText).
 * A formula is data: it is read by lencalc.js (never eval), with `a ? b : c` and one comparison (= != < > <= >=) on top.
 *
 * A placement with its own values points at a copy of the original made from them: `dyn = {src, size, values}`
 * (values: name → typed text, only those that differ from the usual ones). The parts' definitions stay shared.
 */
import { t } from './i18n.js';
import { calc, namesIn } from './lencalc.js';
import { lookupOf, nameKey, nameProblem } from './variables.js';
import { lengthAtom, unitScale, parseLength, formatLength, takenName } from './units.js';
import { mmul, translation } from './vec.js';
import { copyOwnGeometry, isStacked, isPaint } from './model.js';
import { partsOf, partMatrices, placeCopy, scaleAxis } from './dynamic.js';

export const AXES = ['x', 'y', 'z'];
export const KINDS = ['length', 'number', 'choice'];
export const PROPS = ['pos', 'size', 'copies', 'spacing', 'hidden', 'material'];
export const NEEDS_AXIS = new Set(['pos', 'size', 'copies', 'spacing']);
export const MAX_ATTRS = 100;
export const MAX_RULES = 500;
export const MAX_COPIES = 500;
const MAX_TEXT = 500;
const EPS = 1e-6;

const clean = (s, n = MAX_TEXT) => String(s ?? '').replace(/[\u0000-\u001F\u007F]+/g, ' ').trim().slice(0, n);
const word = (s) => nameKey(clean(s, 64));

/** A checked attribute table (a file is untrusted), or null when it holds nothing. */
export function cleanAttrs(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const list = [], rules = [], seen = new Set(), axes = new Set();
  for (const a of Array.isArray(raw.list) ? raw.list.slice(0, MAX_ATTRS) : []) {
    if (!a || typeof a.name !== 'string') continue;
    const name = clean(a.name, 64), key = nameKey(name);
    if (nameProblem(name) || seen.has(key)) continue;
    seen.add(key);
    const kind = KINDS.includes(a.kind) ? a.kind : 'length';
    const out = { name, kind, text: clean(a.text).replace(/^=\s*/, '') };
    if (kind === 'choice') out.choices = (Array.isArray(a.choices) ? a.choices : []).map((c) => clean(c, 64)).filter(Boolean).slice(0, 50);
    const label = clean(a.label, 80);
    if (label) out.label = label;
    if (kind !== 'choice') for (const k of ['min', 'max']) { const v = clean(a[k]).replace(/^=\s*/, ''); if (v) out[k] = v; }
    if (kind === 'length' && AXES.includes(a.axis) && !axes.has(a.axis)) { out.axis = a.axis; axes.add(a.axis); }
    list.push(out);
  }
  for (const r of Array.isArray(raw.rules) ? raw.rules.slice(0, MAX_RULES) : []) {
    if (!r || !Number.isSafeInteger(r.part) || r.part <= 0 || !PROPS.includes(r.prop) || typeof r.text !== 'string') continue;
    if (NEEDS_AXIS.has(r.prop) && !AXES.includes(r.axis)) continue;
    const text = clean(r.text).replace(/^=\s*/, '');
    if (text) rules.push({ part: r.part, prop: r.prop, ...(NEEDS_AXIS.has(r.prop) ? { axis: r.axis } : {}), text });
  }
  const units = typeof raw.units === 'string' && /^[a-z-]{1,8}$/.test(raw.units) ? { units: raw.units } : {};
  return list.length || rules.length ? { list, rules, ...units } : null;
}

/** A placement's own values as a checked object, or null. */
export function cleanValues(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const out = Object.create(null);
  let n = 0;
  for (const [k, v] of Object.entries(raw).slice(0, MAX_ATTRS)) {
    if (typeof v !== 'string' || nameProblem(k)) continue;
    out[k] = clean(v); n++;
  }
  return n ? { ...out } : null;
}

/** Why a name cannot be an attribute's: null, or a message. */
export function attrNameProblem(name) {
  const p = nameProblem(name, takenName);
  return p ? t('m3d.attrs.err.name', { name: clean(name, 64) }) : null;
}

/** The original a definition with attributes was made from (itself when it is the original). */
export function originOf(model, def) {
  return (def?.dyn && model.def(def.dyn.src)) || def;
}
export const hasAttrs = (model, def) => !!originOf(model, def)?.attrs;

class AttrError extends Error {}
const bad = (where, why) => { throw new AttrError(t('m3d.attrs.err.at', { where, why })); };

/** Split at the first `?` and its `:` (nested ones stay with their branch), or null. */
function ternary(s) {
  const q = s.indexOf('?');
  if (q < 0) return null;
  for (let i = q + 1, depth = 0; i < s.length; i++) {
    if (s[i] === '?') depth++;
    else if (s[i] === ':') { if (!depth) return [s.slice(0, q), s.slice(q + 1, i), s.slice(i + 1)]; depth--; }
  }
  return null;
}
const COMPARE = /^(.*?)(<=|>=|!=|<>|==|=|<|>|≤|≥|≠)(.*)$/s;

/**
 * The evaluator of one component: values of the attributes (the placement's own `values` over the usual ones) and of any
 * formula naming them. → {value(name), number(text, where), length(text, where), truth(text, where), paint(text, where)}
 */
export function evaluator(model, src, values = null) {
  const units = src.attrs?.units || model.units, atom = lengthAtom(units), plain = unitScale(units);
  const list = src.attrs?.list || [];
  const byKey = new Map(list.map((a) => [nameKey(a.name), a]));
  const own = new Map(Object.entries(values || {}).map(([k, v]) => [nameKey(k), v]));
  const outer = model.variables?.length ? lookupOf(model.variables, atom, { plain }) : null;
  const done = new Map(), path = new Set();

  function value(key) {
    if (done.has(key)) return done.get(key);
    const a = byKey.get(key);
    if (path.has(key)) bad(a.name, t('m3d.attrs.err.loop'));
    path.add(key);
    const text = own.get(key) ?? a.text;
    let v;
    if (a.kind === 'choice') {
      const at = (a.choices || []).find((c) => word(c) === word(text));
      if (at === undefined) bad(a.name, t('m3d.attrs.err.choice', { text: clean(text, 64), choices: (a.choices || []).join(', ') }));
      v = { kind: 'choice', word: at };
    } else if (a.kind === 'number') v = { kind: 'number', value: number(text, a.name) };
    else v = { kind: 'length', value: length(text, a.name) };
    path.delete(key);
    done.set(key, v);
    // the limits are read after the value is known, so they may name other attributes
    for (const lim of ['min', 'max']) {
      if (a.kind === 'choice' || !a[lim]) continue;
      const at = a.kind === 'number' ? number(a[lim], a.name) : length(a[lim], a.name);
      const tol = 1e-9 * Math.max(1, Math.abs(at));
      if (lim === 'min' ? v.value < at - tol : v.value > at + tol) { done.delete(key); bad(a.label || a.name, t('m3d.attrs.err.' + lim, { limit: a.kind === 'number' ? String(+at.toPrecision(12)) : formatLength(at, model.units) })); }
    }
    return v;
  }
  /** lencalc's result for a plain formula (no ? and no comparison). */
  function run(text, where) {
    const names = new Map();
    for (const id of namesIn(text)) {
      const k = nameKey(id);
      if (byKey.has(k) && byKey.get(k).kind !== 'choice') { const v = value(k); names.set(k, { value: v.value, unit: v.kind === 'length' ? 1 : 0 }); }
    }
    const r = calc(text, atom, { plain, name: (id) => names.get(nameKey(id)) || outer?.(id) || null });
    if (!r.ok) bad(where, r.code === 'name' ? t('m3d.attrs.err.unknown', { text: r.text }) : r.code === 'broken' ? t('m3d.vars.err.broken', { text: r.text, pos: r.pos + 1 }) : t('calc.err.' + r.code, { text: r.text, pos: r.pos + 1 }));
    return r;
  }
  /** The branch of `a ? b : c` that holds. */
  function branch(text, where, depth = 0) {
    const s = clean(text).replace(/^=\s*/, ''), tri = ternary(s);
    if (!tri) return s;
    if (depth > 20) bad(where, t('calc.err.deep', { pos: 1 }));
    return branch(truth(tri[0], where) ? tri[1] : tri[2], where, depth + 1);
  }
  function number(text, where) {
    const r = run(branch(text, where), where);
    if (r.unit) bad(where, t('m3d.attrs.err.need_number'));
    return r.number;
  }
  function length(text, where) { return run(branch(text, where), where).value; }
  function truth(text, where) {
    const s = branch(text, where), m = COMPARE.exec(s);
    if (!m) {
      const k = word(s);
      if (k === 'yes' || k === 'true') return true;   // i18n-ignore: formula words
      if (k === 'no' || k === 'false') return false;   // i18n-ignore: formula words
      return Math.abs(run(s, where).value) > 1e-12;
    }
    const [, L, op, R] = m;
    const choiceOf = (x) => { const a = byKey.get(word(x)); return a?.kind === 'choice' ? value(word(x)).word : null; };
    const cl = choiceOf(L), cr = choiceOf(R);
    if (cl !== null || cr !== null) {
      if (!['=', '==', '!=', '<>', '≠'].includes(op)) bad(where, t('m3d.attrs.err.choice_compare'));
      const same = word(cl ?? L) === word(cr ?? R);
      return op === '=' || op === '==' ? same : !same;
    }
    const a = run(L, where), b = run(R, where);
    // a bare number beside a length is a length in the model's unit
    const av = a.unit ? a.value : b.unit ? a.number * plain : a.number, bv = b.unit ? b.value : a.unit ? b.number * plain : b.number;
    const tol = 1e-9 * Math.max(1, Math.abs(av), Math.abs(bv)), d = av - bv;
    if (op === '=' || op === '==') return Math.abs(d) <= tol;
    if (op === '!=' || op === '<>' || op === '≠') return Math.abs(d) > tol;
    if (op === '<') return d < -tol;
    if (op === '>') return d > tol;
    return op === '<=' || op === '≤' ? d <= tol : d >= -tol;
  }
  function paint(text, where) {
    const s = branch(text, where), a = byKey.get(word(s));
    const c = clean(a ? (a.kind === 'choice' ? value(word(s)).word : own.get(word(s)) ?? a.text) : s, 200);
    if (!isPaint(c.toLowerCase()) && !isPaint(c)) bad(where, t('m3d.attrs.err.paint', { text: c }));
    return isPaint(c) ? c : c.toLowerCase();
  }
  return { value: (name) => value(nameKey(name)), number, length, truth, paint };
}

/** The component's size [x, y, z]: its box, with the size attributes over it. */
function sizeFrom(E, src, B) {
  return [0, 1, 2].map((k) => {
    const a = src.attrs.list.find((x) => x.axis === AXES[k]);
    if (!a) return B.max[k] - B.min[k];
    const v = E.value(a.name).value;
    if (!(v > EPS)) bad(a.name, t('m3d.attrs.err.positive'));
    return v;
  });
}

/** Fill `out` with the parts of `src` as its attributes and formulas say. Throws an Error with a message for the person. */
function fill(model, src, out, values) {
  const B = model.bbox(src);
  if (!B) throw new Error(t('m3d.attrs.err.empty'));
  const E = evaluator(model, src, values), list = src.attrs.list;
  for (const a of list) E.value(a.name);   // a broken attribute is said even when no rule uses it
  const S = sizeFrom(E, src, B);
  copyOwnGeometry(src, out);
  delete out.starter;
  out.insts.clear();
  out.dyn = { src: src.id, size: S.slice(), ...(values && Object.keys(values).length ? { values: { ...values } } : {}) };
  const placed = [];
  for (const part of partsOf(model, src)) {
    const rules = src.attrs.rules.filter((r) => r.part === part.iid);
    const label = (r) => `${part.inst.name || model.def(part.inst.def)?.name || part.iid} ${r.prop}${r.axis ? ' ' + r.axis : ''}`;
    const ofProp = (prop) => rules.filter((r) => r.prop === prop);
    // along an axis where a formula gives the size or the copies, the stretch rules leave the part where it starts
    let base = part;
    const starts = [...ofProp('size'), ...ofProp('copies'), ...ofProp('spacing')];
    if (starts.length) {
      const rule = { ...(part.inst.rule || {}) };
      for (const r of starts) rule[r.axis] = 'start';
      base = { ...part, inst: { ...part.inst, rule } };
    }
    let mats = partMatrices(base, B, S);
    const d = model.def(part.inst.def);
    const boxAt = () => model.bbox(d, mats[0]);
    for (const r of ofProp('size')) {
      const k = AXES.indexOf(r.axis), v = E.length(r.text, label(r)), bb = boxAt(), w = bb.max[k] - bb.min[k];
      if (!(v > EPS)) bad(label(r), t('m3d.attrs.err.positive'));
      if (w > EPS) { const M = scaleAxis(k, v / w, bb.min); mats = mats.map((m) => mmul(M, m)); }
    }
    for (const r of ofProp('pos')) {
      const k = AXES.indexOf(r.axis), v = E.length(r.text, label(r)), move = [0, 0, 0];
      move[k] = v - boxAt().min[k];
      mats = mats.map((m) => mmul(translation(move), m));
    }
    for (const r of ofProp('copies')) {
      const k = AXES.indexOf(r.axis), n = Math.floor(E.number(r.text, label(r)) + 1e-9);
      if (n > MAX_COPIES) bad(label(r), t('m3d.attrs.err.copies', { max: MAX_COPIES }));
      const sp = ofProp('spacing').find((x) => x.axis === r.axis), bb = boxAt();
      const step = sp ? E.length(sp.text, label(sp)) : bb.max[k] - bb.min[k];
      const more = [];
      for (let i = 0; i < n; i++) { const o = [0, 0, 0]; o[k] = i * step; for (const m of mats) more.push(mmul(translation(o), m)); }
      if (more.length > MAX_COPIES * 4) bad(label(r), t('m3d.attrs.err.copies', { max: MAX_COPIES }));
      mats = more;
      if (!mats.length) break;
    }
    // a spacing with no count: as many as fit from where the part starts to the far side
    for (const r of ofProp('spacing')) {
      if (ofProp('copies').some((c) => c.axis === r.axis) || !mats.length) continue;
      const k = AXES.indexOf(r.axis), step = E.length(r.text, label(r)), bb = boxAt(), far = B.min[k] + S[k];
      if (!(step > EPS)) bad(label(r), t('m3d.attrs.err.positive'));
      const n = Math.max(1, Math.floor((far - bb.max[k]) / step + 1e-9) + 1);
      if (n * mats.length > MAX_COPIES) bad(label(r), t('m3d.attrs.err.copies', { max: MAX_COPIES }));
      const more = [];
      for (let i = 0; i < n; i++) { const o = [0, 0, 0]; o[k] = i * step; for (const m of mats) more.push(mmul(translation(o), m)); }
      mats = more;
    }
    let hidden = null, color = null;
    for (const r of ofProp('hidden')) hidden = E.truth(r.text, label(r));
    for (const r of ofProp('material')) color = E.paint(r.text, label(r));
    for (const m of mats) placed.push({ from: part.inst, m, hidden, color });
  }
  for (const p of placed) {
    const ni = placeCopy(model, out, p.from, p.m);
    if (p.hidden === true) ni.hidden = true; else if (p.hidden === false) delete ni.hidden;
    if (p.color) ni.color = p.color;
  }
  return out;
}

/** → a new definition: `src` as the values say. Call inside model.change. */
export function buildParam(model, src, values, name) {
  if (isStacked(src)) throw new Error(t('m3d.model.mods_bake_first'));
  return fill(model, src, model.newDef('component', name), values);
}

/** Make every copy of `src` again (after its attributes or rules changed). Call inside model.change. */
export function rebuildCopies(model, src) {
  let n = 0;
  for (const d of [...model.defs.values()]) {
    if (d === src || d.dyn?.src !== src.id) continue;
    if (src.attrs) { fill(model, src, d, keptValues(src, d.dyn.values)); n++; }
  }
  return n;
}
/** A copy's own values that the table still has (and that are still among a choice's words). */
function keptValues(src, values) {
  const out = {};
  for (const a of src.attrs.list) {
    const v = values?.[a.name];
    if (v !== undefined && (a.kind !== 'choice' || a.choices.some((c) => word(c) === word(v)))) out[a.name] = v;
  }
  return out;
}

/** A length as text that reads back to the same number. */
export function lengthText(v, units) {
  const s = formatLength(v, units), back = parseLength(s, units);
  return back !== null && Math.abs(back - v) < 1e-6 ? s : `${+v.toPrecision(12)} m`;   // within a micrometer the usual way of writing it
}

/** What is kept of a typed value: a bare number for a length gets the unit of the model it was typed in. */
export function ownText(kind, text, units) {
  const s = String(text).trim();
  if (kind !== 'length' || !/^-?[\d.\s/]+$/.test(s)) return s;
  const v = parseLength(s, units);
  return v === null ? s : lengthText(v, units);
}

/**
 * A copy's values with the size attributes set for size [x, y, z] (an axis whose size does not change keeps its text).
 * `def` is the placement's definition now (its own values stay).
 */
export function sizeValues(model, src, size, def = src) {
  const values = { ...(def.dyn?.values || {}) };
  const B = model.bbox(src);
  const now = def.dyn?.size || [0, 1, 2].map((k) => (B ? B.max[k] - B.min[k] : 0));
  for (const a of src.attrs?.list || []) {
    const k = AXES.indexOf(a.axis);
    if (k < 0) continue;
    const E = evaluator(model, src, def.dyn?.values);
    if (Math.abs(E.value(a.name).value - size[k]) < 1e-9 || Math.abs(now[k] - size[k]) < 1e-9) continue;
    values[a.name] = lengthText(size[k], model.units);
  }
  return values;
}

/**
 * The Scale tool on one placement of a component with size attributes: the pull changes the attributes and the component
 * is made again, so nothing is distorted. `m4` is the scale in the open context. → true when done that way (else the
 * caller scales as usual). Call inside model.change or a preview.
 */
export function scaleByAttrs(model, ctxDef, sel, m4) {
  if (sel.length !== 1 || sel[0].t !== 'i') return false;
  const inst = ctxDef.insts.get(sel[0].id), def = inst && model.def(inst.def);
  if (!def) return false;
  const src = originOf(model, def);
  if (!src.attrs?.list.some((a) => a.axis)) return false;
  const M = inst.m, factor = [m4[0], m4[5], m4[10]], fixed = [12, 13, 14];
  const E = evaluator(model, src, def.dyn?.values), B = model.bbox(src);
  const size = sizeFrom(E, src, B).map((v, j) => {
    // how much longer the component's own axis j gets under the scale of the open context's axes
    const c = [M[4 * j], M[4 * j + 1], M[4 * j + 2]], n = Math.hypot(...c);
    const f = n > 0 ? Math.hypot(...c.map((x, i) => x * factor[i])) / n : 1;
    return src.attrs.list.some((a) => a.axis === AXES[j]) ? v * f : v;
  });
  const values = sizeValues(model, src, size, def);
  const before = model.bbox(def, M);
  const nd = buildParam(model, src, values, model.uniqueName(src.name.replace(/#\d+$/, '')));
  const after = model.bbox(nd, M);
  // the point that stays put stays put: each side keeps its share of the distance to it
  const move = [0, 1, 2].map((i) => {
    if (!before || !after || Math.abs(factor[i] - 1) < 1e-12) return 0;
    const a = m4[fixed[i]] / (1 - factor[i]), was = before.max[i] - before.min[i];
    if (!(was > EPS)) return 0;
    return a + (before.min[i] - a) * ((after.max[i] - after.min[i]) / was) - after.min[i];
  });
  inst.def = nd.id;
  inst.m = mmul(translation(move), M);
  return true;
}
