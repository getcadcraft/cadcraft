/* SPDX-License-Identifier: Apache-2.0 */
/**
 * params.js — the parametric engine: global variables + equations, resolved in both directions
 * (DOM-free). CANONICAL COPY: CadCraft keeps a byte-identical copy (cadcraft/dev/params.js; its test
 * checks it) — change both or neither. Imports only ./expr.js.
 *
 *   params = { vars: [{ name, expr, note?, from?, slider?, fav?, scale?, measure? }], links: [{ target, expr }], shared? }
 *
 *   `measure` (0.16 MW.899, written only when set) marks a size measured on the part: { kind: 'distance' | 'length' |
 *            'diameter' | 'radius' | 'angle', a: Ref, b?: Ref } (PartCraft params-measure.js works it out again after a
 *            rebuild). `expr` holds the last number, `from` is measured. It is never driving: nothing here gives it
 *            another value. A reader that does not know the key builds from the number.
 *   `kind` ('word' | 'choice', 0.16 MW.1149, written only when set) makes the variable a piece of text: `text` is its value (200 characters at most), a choice also
 *            holds `choices` (1 to 50 strings of 60 at most). `expr` is "0" beside them so a reader that does not know the key opens the part with a harmless number.
 *            A word or choice is no number: a formula that names it is an error in words, and sliders, driveBack, measuring and the sweep skip it. Links to
 *            sketch text (adapter.textTargets(doc) → Map(key → { label, kind: 'text' | 'font', allowed?, get(), set(str) → error text or null })) live in
 *            `wlinks: [{ target, name }]`, written only when there are any (an older reader ignores the key and keeps the text as last baked).
 *   `fav` (true, written only when set) marks a favourite (0.14 MW.227).
 *   `scale` (false, written only when set) marks a size that Keeps its value when a configuration is made by a factor; absent = Scales
 *            (0.14 MW.378; a reader that does not know the key ignores it).
 *   `shared` (0.14 MW.227) is a copy of a parameter file several documents take their sizes from:
 *            { id, name, hash, readAt, vars: [{ name, expr, note? }] }. Its names are used like local ones; a local
 *            variable of the same name wins; nothing here writes to it (allVars, sharedOnly). A target an app marks
 *            `idle` (its feature is not built just now) keeps its value and reports nothing.
 *
 *   vars   — global variables (the parameter table). `expr` is text: a number ("40", "1.5in") or an
 *            expression of other variables ("width / 2 + wall"). A variable whose expr is a plain number
 *            is a *driving* variable; the rest are *driven*. `from` records where the value came from:
 *            { kind: 'measured' | 'drawing' | 'datasheet' | 'guess', how? (text, 120) }; written only when set, an
 *            unknown kind is dropped on read, and a reader that does not know the key ignores it (0.14 MW.127).
 *            `slider` offers the value as a slider: { min, max, step? , stops?: number[] | 'nozzle' } (0.14 MW.177);
 *            only a driving variable shows it, a formula keeps it for later, and a wrong one is dropped on read.
 *   links  — equations: the document value named by `target` = `expr`. Targets are keys an app adapter
 *            hands out (PartCraft: "f3.depth", "f1.k7" for a sketch dimension; CadCraft: "d:<handle>").
 *            A linked value is driven: its stored number is always the last resolved result, so a reader
 *            that knows nothing of params still builds the same geometry.
 *
 * Forward:  applyParams(doc, params, adapter) evaluates every variable (in dependency order; cycles are
 *           reported, never looped), then every link, writes changed values through the adapter and lets
 *           it re-solve (sketches, constraints). One call = one consistent state.
 * Backward: driveBack(params, adapter, key, value) — someone edited a driven value (typed a new depth,
 *           dragged a dimension). The driving variable behind it is solved for numerically (expr.js
 *           solveFor through the whole chain), so "depth = width / 2" typed 30 sets width to 60. Several
 *           driving variables behind one value → the caller picks (`prefer`), else the reply lists them.
 *           driveVar(params, name, value) does the same for a driven variable typed in the table.
 *
 * Adapter: { targets(doc) → Map(key → { label, kind: 'length'|'angle'|'count'|'number', get(), set(v),
 *            min?, max?, integer? }), afterApply?(doc, changedKeys) → { errors?: [{ where, message }] } }.
 */
import { parse, evaluate, literal, formatNumber, renameIn, NAME_RE, RESERVED, ExprError } from './expr.js';

import { t as tr } from './i18n.js';   // tr: these parsers call their tokens t
export const LIMITS = Object.freeze({ word: 200, choices: 50, choice: 60, vars: 500, links: 4000, expr: 1000, note: 200, how: 120, link: 300, page: 60, quote: 400, stops: 50, positions: 10000 });
export const NOZZLE = Object.freeze({ min: 0.1, max: 2, std: 0.4 });   // mm: the line width of a printer's nozzle (0.14 MW.177)
export const SOURCE_KINDS = Object.freeze(['measured', 'drawing', 'datasheet', 'guess']);
export const TARGET_RE = /^[A-Za-z0-9_.:@#-]{1,120}$/;

export const emptyParams = () => ({ vars: [], links: [] });
export const hasParams = (p) => !!p && ((p.vars && p.vars.length) || (p.links && p.links.length) || (p.wlinks && p.wlinks.length) || !!p.shared || !!p.precise);
export const varByName = (p, name) => p.vars.find((v) => v.name === name) || null;
export const linkFor = (p, key) => p.links.find((l) => l.target === key) || null;
export const isDriving = (v) => !v.measure && !isText(v) && literal(v.expr) !== null;
/** 0.16 MW.1149: a word or choice parameter (`kind`, written only when set; `expr` stays "0" so an older reader opens the part with a harmless number). */
export const isText = (v) => v?.kind === 'word' || v?.kind === 'choice';
export const TEXT_KINDS = Object.freeze(['word', 'choice']);
export const textVars = (p) => allVars(p).filter(isText);
/** A typed word: control characters stripped, at most 200 characters (refused, not cut, when typed) → { ok, text } | { ok: false, error }. */
export function checkWord(raw) {
  const s = String(raw ?? '').replace(/[\u0000-\u001f\u007f]/g, '');
  if (s.length > LIMITS.word) return { ok: false, error: tr('param.word_too_long', { max: LIMITS.word }) };
  return { ok: true, text: s };
}
/** A choice list (array of strings) → { ok, choices } | { ok: false, error }. */
export function checkChoices(raw) {
  const l = (Array.isArray(raw) ? raw : []).map((x) => String(x ?? '').replace(/[\u0000-\u001f\u007f]/g, '').trim()).filter((x) => x !== '');
  if (!l.length) return { ok: false, error: tr('param.choices_none') };
  if (l.length > LIMITS.choices) return { ok: false, error: tr('param.choices_many', { max: LIMITS.choices }) };
  for (const c of l) if (c.length > LIMITS.choice) return { ok: false, error: tr('param.choice_long', { max: LIMITS.choice }) };
  const seen = new Set();
  for (const c of l) { if (seen.has(c)) return { ok: false, error: tr('param.choice_repeat', { c }) }; seen.add(c); }
  return { ok: true, choices: l };
}
/** A value for a word or choice variable → { ok, text } | { ok: false, error }. */
export function checkTextValue(v, raw) {
  if (v.kind === 'choice') return v.choices.includes(raw) ? { ok: true, text: raw } : { ok: false, error: tr('param.choice_not_listed', { name: v.name, value: text(raw, 40) }) };
  return checkWord(raw);
}
/** 0.16 MW.1149: the text links: { target: "f1.t3.text" | "f1.t3.font", name } (kept in `wlinks`, which an older reader ignores). */
export const textLinkFor = (p, key) => (p.wlinks || []).find((l) => l.target === key) || null;
export const MEASURE_KINDS = Object.freeze(['distance', 'length', 'diameter', 'radius', 'angle']);
/** Untrusted `measure` → a clean copy, or null. */
export function cleanMeasure(raw) {
  if (!raw || typeof raw !== 'object' || !MEASURE_KINDS.includes(raw.kind)) return null;
  const name = (n) => typeof n === 'string' && /^[A-Za-z0-9_.:@~#|?-]{1,400}$/.test(n);
  const ref = (r) => {
    if (!r || typeof r !== 'object' || !name(r.name) || !Array.isArray(r.at) || r.at.length !== 3 || !r.at.every((x) => Number.isFinite(x) && Math.abs(x) <= 1e7)) return null;
    const at = [...r.at];
    if (r.kind === undefined) return { name: r.name, at };
    if (r.kind === 'vertex') return { kind: 'vertex', name: r.name, at };
    if (r.kind !== 'edge' || !Array.isArray(r.faces) || r.faces.length !== 2 || !r.faces.every(name)) return null;
    return { kind: 'edge', name: r.name, faces: [...r.faces], at, ...(r.pt === 'mid' || r.pt === 'center' ? { pt: r.pt } : {}) };
  };
  const a = ref(raw.a), b = raw.b === undefined ? undefined : ref(raw.b);
  if (!a || b === null || ((raw.kind === 'distance' || raw.kind === 'angle') && !b)) return null;
  return b ? { kind: raw.kind, a, b } : { kind: raw.kind, a };
}
/** The sentence that refuses a new value for a measured variable, or null. */
export const measuredRefusal = (p, name) => (varByName(p, name)?.measure ? tr('param.measured_refused', { name }) : null);
/** The shared file's variables a local one does not stand in front of. */
export function sharedOnly(p) {
  const list = p?.shared?.vars;
  if (!list?.length) return [];
  const own = new Set(p.vars.map((v) => v.name));
  return list.filter((v) => !own.has(v.name));
}
/** Every name an expression may use: the shared file's (first) and the local variables. */
export const allVars = (p) => { const s = sharedOnly(p); return s.length ? [...s, ...p.vars] : p?.vars || []; };
/** The params with the shared variables written in as local ones (unlink, and writers that know one list). */
export const flatParams = (p) => ({ vars: allVars(p).map((v) => ({ ...v, ...(v.choices ? { choices: [...v.choices] } : {}) })), links: p.links.map((l) => ({ ...l })), ...(p.wlinks?.length ? { wlinks: p.wlinks.map((l) => ({ ...l })) } : {}) });

const text = (s, max) => String(s ?? '').replace(/[\u0000-\u001f\u007f]/g, '').slice(0, max);

/** Untrusted `from` → { kind, how? }, or null (no known kind). */
export function cleanFrom(raw) {
  if (!raw || typeof raw !== 'object' || !SOURCE_KINDS.includes(raw.kind)) return null;
  const how = typeof raw.how === 'string' ? text(raw.how, LIMITS.how).trim() : '';
  const out = how ? { kind: raw.kind, how } : { kind: raw.kind };
  // 0.14 MW.541: a link (http, https or a plain file name; data, never run), a page and a quote
  const link = cleanLink(raw.link); if (link) out.link = link;
  const page = typeof raw.page === 'string' ? text(raw.page, LIMITS.page).trim() : ''; if (page) out.page = page;
  const quote = typeof raw.quote === 'string' ? text(raw.quote, LIMITS.quote).trim() : ''; if (quote) out.quote = quote;
  return out;
}
/** Untrusted link text → http(s) address or plain file name, or '' (any other scheme, a path or a script is dropped). */
export function cleanLink(raw) {
  const x = typeof raw === 'string' ? text(raw, LIMITS.link).trim() : '';
  if (!x) return '';
  if (/^https?:\/\/[^\s<>"'`\\]+$/i.test(x)) return x;
  if (/^[^\s:\/\\<>"'`|?*]{1,200}$/.test(x) && !/^\.+$/.test(x)) return x;
  return '';
}
/** 0.14 MW.541: the names of the variables with no source, or marked a guess, in table order. */
export const unsourced = (p) => (p?.vars || []).filter((v) => !v.from || v.from.kind === 'guess').map((v) => v.name);
/** Precise mode on: a size with no source (or a guess) is refused a new value. → the sentence, or null. */
export function preciseRefusal(p, name, from) {
  if (!p?.precise) return null;
  const v = varByName(p, name);
  const f = from !== undefined ? cleanFrom(from) : v?.from;
  return !f || f.kind === 'guess' ? tr('param.precise_refused', { name }) : null;
}
/** Switch Precise mode on or off (mutates `p`). */
export function setPrecise(p, on) { if (on) p.precise = true; else delete p.precise; return { ok: true }; }
/** The names of the variables whose value is still a guess, in table order. */
export const guesses = (p) => (p?.vars || []).filter((v) => v.from?.kind === 'guess').map((v) => v.name);

/** The guessed variables an expression rests on, named directly or reached through other variables. */
export function guessesBehind(p, src) {
  if (!guesses(p).length) return [];
  const r = parse(src);
  if (!r.ok) return [];
  const byName = new Map(allVars(p).map((v) => [v.name, v]));
  const seen = new Set(), stack = [...r.uses];
  while (stack.length) {
    const n = stack.pop();
    const v = byName.get(n);
    if (!v || seen.has(n)) continue;
    seen.add(n);
    const u = parse(v.expr);
    if (u.ok) stack.push(...u.uses);
  }
  return guesses(p).filter((n) => seen.has(n));
}

// ---------------------------------------------------------------- sliders (0.14 MW.177)

const num = (x) => typeof x === 'number' && Number.isFinite(x);
/** 12 significant digits: 0.1 × 3 reads 0.3, not 0.30000000000000004. */
const tidy = (x) => Number(x.toPrecision(12));

/** Untrusted `slider` → { min, max } with `stops` (a list, or 'nozzle') or `step`, or null when anything in it is wrong. */
export function cleanSlider(raw) {
  if (!raw || typeof raw !== 'object' || !num(raw.min) || !num(raw.max) || !(raw.min < raw.max) || !num(raw.max - raw.min)) return null;
  const out = { min: raw.min, max: raw.max };
  if (raw.stops === 'nozzle') out.stops = 'nozzle';
  else if (raw.stops !== undefined) {
    const l = raw.stops;
    if (!Array.isArray(l) || !l.length || l.length > LIMITS.stops || !l.every((x) => num(x) && x >= raw.min && x <= raw.max)) return null;
    out.stops = [...new Set(l)].sort((a, b) => a - b);
  } else if (raw.step !== undefined) {
    if (!num(raw.step) || !(raw.step > 0) || (raw.max - raw.min) / raw.step > LIMITS.positions) return null;
    out.step = raw.step;
  }
  return out;
}

/** A part's nozzle width in mm: its own, or the usual 0.4. */
export const nozzleOf = (part) => (num(part?.nozzle) && part.nozzle >= NOZZLE.min && part.nozzle <= NOZZLE.max ? part.nozzle : NOZZLE.std);

/** A slider with neither a step nor stops moves in 1, 2 or 5 × 10ⁿ, about a hundredth of its range. */
export function plainStep(min, max) {
  const raw = (max - min) / 100, p = 10 ** Math.floor(Math.log10(raw));
  return tidy(p * (raw / p < 1.5 ? 1 : raw / p < 3.5 ? 2 : raw / p < 7.5 ? 5 : 10));
}

/** The values the slider of variable `v` snaps to, ascending (may be empty: no nozzle width fits the range). */
export function sliderStops(v, part) {
  const s = cleanSlider(v?.slider);
  if (!s) return [];
  if (Array.isArray(s.stops)) return s.stops;
  const out = [];
  if (s.stops === 'nozzle') {
    const n = nozzleOf(part);
    for (let k = Math.ceil(s.min / n - 1e-9); k <= Math.floor(s.max / n + 1e-9) && out.length < LIMITS.positions; k++) out.push(tidy(k * n));
    return out;
  }
  const step = s.step ?? plainStep(s.min, s.max);
  const last = Math.min(LIMITS.positions, Math.floor((s.max - s.min) / step + 1e-9));
  for (let i = 0; i <= last; i++) out.push(tidy(s.min + i * step));
  return out;
}

/** The index of the stop nearest `x` (the lower one on a tie); −1 for an empty list. */
export function nearestStop(stops, x) {
  let best = -1;
  for (let i = 0; i < stops.length; i++) if (best < 0 || Math.abs(stops[i] - x) < Math.abs(stops[best] - x) - 1e-9) best = i;
  return best;
}
/** Is `x` one of the stops? */
export const onStop = (stops, x) => { const i = nearestStop(stops, x); return i >= 0 && Math.abs(stops[i] - x) <= 1e-9 * Math.max(1, Math.abs(x)); };

/** The nozzle width changed: every driving variable on nozzle stops moves to its nearest one. Mutates `p`. → [{ name, from, to }]. */
export function snapToNozzle(p, part) {
  const moved = [];
  for (const v of p?.vars || []) {
    if (v.slider?.stops !== 'nozzle') continue;
    const x = literal(v.expr);
    if (x === null) continue;
    const stops = sliderStops(v, part), i = nearestStop(stops, x);
    if (i < 0 || onStop(stops, x)) continue;
    v.expr = formatNumber(stops[i]);
    moved.push({ name: v.name, from: x, to: stops[i] });
  }
  return moved;
}

/** Why a name can't be a variable, or null. */
export function nameProblem(name, p = null, self = null) {
  if (typeof name !== 'string' || !NAME_RE.test(name)) return tr('param.name_starts_letter_has');
  if (RESERVED.has(name) || RESERVED.has(name.toLowerCase())) return tr('param.function_constant_unit_name', { name });
  if (/^(__proto__|constructor|prototype)$/.test(name)) return tr('param.is_reserved', { name });
  if (p && p.vars.some((v) => v.name === name && v !== self)) return tr('param.there_already_parameter_called', { name });
  return null;
}

/** Check untrusted params (from a file). `targetKeys` (Set) drops nothing: an unknown target throws. */
export function readParams(raw, { targetKeys = null, textKeys = null } = {}) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) throw new Error(tr('param.parameters_file_bad'));
  const vars = raw.vars ?? [], links = raw.links ?? [];
  if (!Array.isArray(vars) || vars.length > LIMITS.vars) throw new Error(tr('param.parameter_list_file_bad'));
  if (!Array.isArray(links) || links.length > LIMITS.links) throw new Error(tr('param.equation_list_file_bad'));
  const out = emptyParams();
  for (const v of vars) {
    if (!v || typeof v !== 'object') throw new Error(tr('param.parameter_file_bad'));
    const bad = nameProblem(v.name, out);
    if (bad) throw new Error(tr('param.parameter', { name: text(v.name, 40), bad }));
    let g;
    if (v.kind !== undefined) {   // 0.16 MW.1149: a word or a choice
      if (!TEXT_KINDS.includes(v.kind) || typeof v.text !== 'string') throw new Error(tr('param.word_file_bad', { name: text(v.name, 40) }));
      const w = checkWord(v.text);
      if (!w.ok) throw new Error(`${text(v.name, 40)}: ${w.error}`);
      g = { name: v.name, expr: '0', kind: v.kind, text: w.text };
      if (v.kind === 'choice') {
        const c = checkChoices(v.choices);
        if (!c.ok) throw new Error(`${text(v.name, 40)}: ${c.error}`);
        if (!c.choices.includes(w.text)) throw new Error(tr('param.choice_not_listed', { name: v.name, value: text(w.text, 40) }));
        g.choices = c.choices;
      }
    } else {
      if (typeof v.expr !== 'string' || v.expr.length > LIMITS.expr || !parse(v.expr).ok) throw new Error(tr('param.parameter_value_not_valid', { name: v.name }));
      g = { name: v.name, expr: v.expr };
    }
    if (v.note) g.note = text(v.note, LIMITS.note);
    const from = cleanFrom(v.from);
    if (from) g.from = from;
    const slider = isText(g) ? null : cleanSlider(v.slider);
    if (slider) g.slider = slider;
    if (v.fav === true) g.fav = true;
    if (v.scale === false) g.scale = false;
    const measure = isText(g) ? null : cleanMeasure(v.measure);   // 0.16 MW.899
    if (measure && literal(g.expr) !== null) { g.measure = measure; if (g.from?.kind !== 'measured') g.from = { kind: 'measured' }; delete g.slider; }
    out.vars.push(g);
  }
  const seen = new Set();
  for (const l of links) {
    if (!l || typeof l.target !== 'string' || !TARGET_RE.test(l.target) || seen.has(l.target)) throw new Error(tr('param.equation_file_bad'));
    if (targetKeys && !targetKeys.has(l.target)) throw new Error(tr('param.equation_drives_which_file', { target: text(l.target, 60) }));
    if (typeof l.expr !== 'string' || l.expr.length > LIMITS.expr || !parse(l.expr).ok) throw new Error(tr('param.equation_not_valid_expression', { target: l.target }));
    seen.add(l.target);
    out.links.push({ target: l.target, expr: l.expr });
  }
  if (Array.isArray(raw.wlinks)) {   // 0.16 MW.1149: a link to a word that no longer exists, or whose target is gone, is dropped
    const wl = [];
    for (const l of raw.wlinks.slice(0, LIMITS.links)) {
      const w = l && typeof l.name === 'string' ? out.vars.find((x) => x.name === l.name) : null;
      if (!l || typeof l.target !== 'string' || !TARGET_RE.test(l.target) || !w || !isText(w) || wl.some((x) => x.target === l.target)) continue;
      if (textKeys && !textKeys.has(l.target)) continue;
      wl.push({ target: l.target, name: l.name });
    }
    if (wl.length) out.wlinks = wl;
  }
  if (raw.shared !== undefined && raw.shared !== null) out.shared = cleanShared(raw.shared);
  if (raw.precise === true) out.precise = true;   // 0.14 MW.541
  return out;
}

/** Check an untrusted `shared` block. */
export function cleanShared(raw) {
  if (!raw || typeof raw !== 'object' || !Array.isArray(raw.vars) || raw.vars.length > LIMITS.vars) throw new Error(tr('param.parameter_list_file_bad'));
  const seen = emptyParams();
  for (const v of raw.vars) {
    if (!v || typeof v !== 'object') throw new Error(tr('param.parameter_file_bad'));
    const bad = nameProblem(v.name, seen);
    if (bad) throw new Error(tr('param.parameter', { name: text(v.name, 40), bad }));
    if (typeof v.expr !== 'string' || v.expr.length > LIMITS.expr || !parse(v.expr).ok) throw new Error(tr('param.parameter_value_not_valid', { name: v.name }));
    seen.vars.push(v.note ? { name: v.name, expr: v.expr, note: text(v.note, LIMITS.note) } : { name: v.name, expr: v.expr });
  }
  const id = typeof raw.id === 'string' && /^[a-z0-9]{6,32}$/.test(raw.id) ? raw.id : 'shared';
  return { id, name: text(raw.name, 200), hash: text(raw.hash, 40), readAt: text(raw.readAt, 40), vars: seen.vars };
}

/** A deep copy (params are plain data). */
export const cloneParams = (p) => ({ ...(p.precise ? { precise: true } : {}), vars: p.vars.map((v) => ({ ...v, ...(v.choices ? { choices: [...v.choices] } : {}) })), links: p.links.map((l) => ({ ...l })), ...(p.wlinks?.length ? { wlinks: p.wlinks.map((l) => ({ ...l })) } : {}), ...(p.shared ? { shared: { ...p.shared, vars: p.shared.vars.map((v) => ({ ...v })) } } : {}) });

// ---------------------------------------------------------------- forward

/**
 * Evaluate every variable. → { values: Map, errors: Map(name → message), order: [names], uses: Map(name → [names]) }.
 * `overrides` (name → number) replace those variables' values (design tables, solving backward).
 */
export function evaluateVars(p, overrides = null) {
  const all = allVars(p);
  const list = all.filter((v) => !isText(v)), texts = new Map(all.filter(isText).map((v) => [v.name, v.text]));   // 0.16 MW.1149: words are no numbers: a formula naming one is an error in words
  const names = new Set(all.map((v) => v.name));
  const parsed = new Map(), uses = new Map(), errors = new Map();
  for (const v of list) {
    if (overrides && overrides.has(v.name)) { uses.set(v.name, []); continue; }
    const r = parse(v.expr, [...names]);
    if (!r.ok) { errors.set(v.name, r.error); uses.set(v.name, []); continue; }
    const word = r.uses.find((u) => texts.has(u));
    if (word) { errors.set(v.name, tr('param.word_not_number', { name: word })); uses.set(v.name, []); continue; }
    parsed.set(v.name, r.ast); uses.set(v.name, r.uses);
  }
  // dependency order (DFS); a cycle marks every variable on it
  const order = [], state = new Map(), stack = [];
  const visit = (n) => {
    if (state.get(n) === 2) return;
    if (state.get(n) === 1) {
      const loop = stack.slice(stack.indexOf(n));
      for (const m of loop) errors.set(m, `${loop.join(', ')} ${loop.length === 1 ? tr('param.uses_itself') : tr('param.use_each_other')}.`);
      return;
    }
    state.set(n, 1); stack.push(n);
    for (const d of uses.get(n) || []) visit(d);
    stack.pop(); state.set(n, 2); order.push(n);
  };
  for (const v of list) visit(v.name);
  const values = new Map();
  for (const n of order) {
    if (overrides && overrides.has(n)) { values.set(n, overrides.get(n)); continue; }
    if (errors.has(n)) continue;
    const missing = (uses.get(n) || []).filter((d) => !values.has(d));
    if (missing.length) { errors.set(n, tr('param.uses_which_no_value', { v: missing.join(', '), n: missing.length })); continue; }
    try { values.set(n, evaluate(parsed.get(n), values)); } catch (e) {
      if (!(e instanceof ExprError)) throw e;
      errors.set(n, e.message);
    }
  }
  return { values, errors, order, uses, texts };
}

/** Check a value against a target's kind/limits; → message or null. */
export function valueProblem(t, v) {
  if (!Number.isFinite(v)) return tr('param.not_number');
  if (t.integer || t.kind === 'count') { if (Math.abs(v - Math.round(v)) > 1e-9) return tr('param.has_whole_number_came', { label: t.label, v: formatNumber(v) }); }
  if (t.min !== undefined && v < t.min - 1e-12) return tr('param.has_least_came_out', { label: t.label, min: formatNumber(t.min), v: formatNumber(v) });
  if (t.max !== undefined && v > t.max + 1e-12) return tr('param.can_most_came_out', { label: t.label, max: formatNumber(t.max), v: formatNumber(v) });
  return null;
}

/**
 * Resolve everything and write it into the document. → { ok, values, errors: [{ where, message }], changed: [keys] }.
 * A link with an error leaves its target as it was; everything else still applies.
 */
export function applyParams(doc, p, adapter, { overrides = null } = {}) {
  const ev = evaluateVars(p, overrides);
  const errors = [...ev.errors].map(([name, message]) => ({ where: name, message }));
  const targets = adapter.targets(doc);
  const changed = [];
  for (const l of p.links) {
    const t = targets.get(l.target);
    if (!t) { errors.push({ where: l.target, message: tr('param.equation_drives_something_gone') }); continue; }
    const wrong = (message) => { if (!t.idle) errors.push({ where: l.target, message }); };
    const r = parse(l.expr, [...ev.values.keys(), ...ev.errors.keys(), ...ev.texts.keys()]);
    if (!r.ok) { wrong(r.error); continue; }
    const word = r.uses.find((n) => ev.texts.has(n));
    if (word) { wrong(tr('param.word_not_number', { name: word })); continue; }
    const bad = r.uses.filter((n) => !ev.values.has(n));
    if (bad.length) { wrong(tr('param.uses_which_no_value', { v: bad.join(', '), n: bad.length })); continue; }
    let v;
    try { v = evaluate(r.ast, ev.values); } catch (e) { if (!(e instanceof ExprError)) throw e; wrong(e.message); continue; }
    if ((t.integer || t.kind === 'count') && !t.exact) v = Math.round(v);   // an exact count is refused, not rounded
    const vp = valueProblem(t, v);
    if (vp) { wrong(vp); continue; }
    const cur = t.get();
    if (!(Math.abs(cur - v) <= 1e-12 * Math.max(1, Math.abs(v)))) { t.set(v); changed.push(l.target); }
  }
  if (adapter.afterApply) {
    const r = adapter.afterApply(doc, changed) || {};
    if (r.errors) errors.push(...r.errors);
  }
  if (p.wlinks?.length && adapter.textTargets) {   // 0.16 MW.1149: words and choices into sketch text; a failure is an error on that link, never a throw
    const tt = adapter.textTargets(doc);
    for (const l of p.wlinks) {
      const t = tt.get(l.target), v = allVars(p).find((x) => x.name === l.name);
      if (!t) { errors.push({ where: l.target, message: tr('param.equation_drives_something_gone') }); continue; }
      if (!v || !isText(v)) { errors.push({ where: l.target, message: tr('param.link_needs_word', { label: t.label, name: l.name }) }); continue; }
      const bad = textLinkProblem(t, v);
      if (bad) { errors.push({ where: l.target, message: bad }); continue; }
      let cur;
      try { cur = t.get(); } catch { cur = undefined; }
      if (cur === v.text || (t.same && t.same(v.text))) continue;
      let res = null;
      try { res = t.set(v.text); } catch (e) { res = String(e?.message || e); }
      if (typeof res === 'string' && res) errors.push({ where: l.target, message: tr('param.text_bake_failed', { label: t.label, why: res }) });
      else changed.push(l.target);
    }
  }
  return { ok: errors.length === 0, values: ev.values, errors, changed };
}

/** Each link's current value, its parse uses, and whether it resolves (for panels and the CLI). */
export function describeLinks(doc, p, adapter, targets = adapter.targets(doc)) {
  const ev = evaluateVars(p);
  return p.links.map((l) => {
    const t = targets.get(l.target);
    const r = compute(l.expr, ev.values);
    return { target: l.target, expr: l.expr, label: t ? t.label : l.target, kind: t?.kind, value: t ? t.get() : null, result: r.ok ? r.value : null, error: t ? (r.ok ? null : r.error) : tr('param.equation_drives_something_gone') };
  });
}
function compute(src, values) {
  const r = parse(src, [...values.keys()]);
  if (!r.ok) return r;
  try { return { ok: true, value: evaluate(r.ast, values) }; } catch (e) { if (!(e instanceof ExprError)) throw e; return { ok: false, error: e.message }; }
}

// ---------------------------------------------------------------- backward

/** Driving variables an expression ends up depending on (through driven variables). */
export function drivingBehind(p, src) {
  const r = parse(src);
  if (!r.ok) return [];
  const ev = evaluateVars(p);
  const out = new Set(), seen = new Set();
  const walk = (n) => {
    if (seen.has(n)) return; seen.add(n);
    const v = allVars(p).find((x) => x.name === n);
    if (!v) return;
    if (isDriving(v)) { if (varByName(p, n)) out.add(n); return; }
    for (const d of ev.uses.get(n) || []) walk(d);
  };
  r.uses.forEach(walk);
  return [...out];
}

/**
 * Solve expression `src` = `value` for one driving variable. → { ok, var, from, to } |
 * { ok: false, error, choices? } (choices = the driving variables to pick from).
 */
function solveBack(p, src, value, prefer, label) {
  const behind = drivingBehind(p, src);
  if (!behind.length) {
    const held = (parse(src).uses || []).map((n) => measuredRefusal(p, n)).find(Boolean);   // 0.16 MW.899
    return { ok: false, error: held || tr('param.fixed_expression_change_equation', { label, src }), choices: [] };
  }
  let name = prefer;
  if (name && !behind.includes(name)) return { ok: false, error: tr('param.does_not_depend', { label, name }), choices: behind };
  if (!name) {
    if (behind.length > 1) return { ok: false, error: tr('param.depends_pick_which_one', { label, v: behind.join(', ') }), choices: behind };
    name = behind[0];
  }
  const ast = parse(src).ast;
  const base = evaluateVars(p);
  const from = base.values.get(name);
  // f(x): re-evaluate the whole chain with `name` = x, then the expression
  const chain = (x) => { const ev = evaluateVars(p, new Map([[name, x]])); return evaluate(ast, ev.values); };
  const res = solveChain(chain, from, value);
  if (!res.ok) return { ok: false, error: tr('param.cannot_changing', { label, value: formatNumber(value), name }), choices: behind };
  return { ok: true, var: name, from, to: res.value };
}

/** Root-find chain(x) = value from x0 (secant, then bracket outward + bisect: expr.js solveFor's strategy on a function). */
function solveChain(chain, x0, value) {
  const f = (x) => { try { return chain(x) - value; } catch { return NaN; } };
  const scale = Math.max(1, Math.abs(value), Math.abs(x0));
  const close = (y) => Number.isFinite(y) && Math.abs(y) <= 1e-10 * scale;
  let a = x0, fa = f(a);
  if (close(fa)) return { ok: true, value: a };
  let b = x0 === 0 ? 1e-3 : x0 * (1 + 1e-4), fb = f(b);
  for (let k = 0; k < 80 && Number.isFinite(fa) && Number.isFinite(fb) && fb !== fa; k++) {
    const c = b - fb * (b - a) / (fb - fa), fc = f(c);
    if (close(fc)) return { ok: true, value: nice(c, f, close) };
    a = b; fa = fb; b = c; fb = fc;
  }
  const g0 = f(x0);
  for (let step = Math.max(1e-6, Math.abs(x0) * 1e-3); step < 1e9; step *= 2) {
    for (const s of [x0 + step, x0 - step]) {
      const gs = f(s);
      if (close(gs)) return { ok: true, value: nice(s, f, close) };
      if (Number.isFinite(g0) && Number.isFinite(gs) && Math.sign(gs) !== Math.sign(g0)) {
        let lo = x0, hi = s, glo = g0;
        for (let k = 0; k < 200; k++) {
          const mid = (lo + hi) / 2, gm = f(mid);
          if (close(gm) || Math.abs(hi - lo) <= 1e-15 * Math.max(1, Math.abs(mid))) return { ok: true, value: nice(mid, f, close) };
          if (Math.sign(gm) === Math.sign(glo)) { lo = mid; glo = gm; } else hi = mid;
        }
      }
    }
  }
  return { ok: false };
}
/** The roundest number near x that still solves it (fewest decimals, then 12 significant digits). */
function nice(x, f, close) {
  for (let d = 0; d <= 10; d++) { const r = Math.round(x * 10 ** d) / 10 ** d; if (close(f(r))) return r; }
  const r = Number(x.toPrecision(12)); return close(f(r)) ? r : x;
}

/**
 * Someone set the document value `key` to `value`. Unlinked → { ok, direct: true } (the caller writes it).
 * Linked → the driving variable behind the equation is changed in `p` (mutated): { ok, var, from, to }.
 * A link to a constant expression is rewritten to the new number: { ok, link: key, from, to }.
 */
export function driveBack(p, adapter, doc, key, value, { prefer = null } = {}) {
  const l = linkFor(p, key);
  if (!l) return { ok: true, direct: true };
  const t = adapter.targets(doc).get(key);
  const label = t ? t.label : key;
  if (t) { const vp = valueProblem(t, value); if (vp) return { ok: false, error: vp }; }
  if (literal(l.expr) !== null || !parse(l.expr).ok || !parse(l.expr).uses.length) {
    const from = l.expr; l.expr = formatNumber(value); return { ok: true, link: key, from, to: l.expr };
  }
  const r = solveBack(p, l.expr, value, prefer, label);
  if (!r.ok) return r;
  varByName(p, r.var).expr = formatNumber(r.to);
  return r;
}

/** Someone typed a value for variable `name`. Driving → set. Driven → solve its driving variable(s). */
export function driveVar(p, name, value, { prefer = null } = {}) {
  const v = varByName(p, name);
  if (!v) return { ok: false, error: tr('param.there_no_parameter_called', { name }) };
  const held = measuredRefusal(p, name); if (held) return { ok: false, error: held };
  const refused = preciseRefusal(p, name); if (refused) return { ok: false, error: refused };
  if (isDriving(v)) { const from = v.expr; v.expr = formatNumber(value); return { ok: true, var: name, from, to: v.expr }; }
  const r = solveBack(p, v.expr, value, prefer, name);
  if (!r.ok) return r;
  const refusedBack = preciseRefusal(p, r.var); if (refusedBack) return { ok: false, error: refusedBack };
  varByName(p, r.var).expr = formatNumber(r.to);
  return r;
}

// ---------------------------------------------------------------- editing helpers (mutate p; callers wrap them in one undo step)

/** Add or change a variable. → { ok } | { ok: false, error }. */
export function setVar(p, name, expr, { note, rename, from, slider, fav, scale } = {}) {
  const r = parse(expr);
  if (!r.ok) return { ok: false, error: r.error };
  {   // 0.16 MW.1149: a word is no number
    const word = r.uses.find((n) => isText(varByName(p, n) || sharedOnly(p).find((x) => x.name === n)));
    if (word) return { ok: false, error: tr('param.word_not_number', { name: word }) };
    const cur = varByName(p, rename ?? name);
    if (cur && isText(cur) && String(expr) !== cur.expr) return { ok: false, error: tr('param.word_not_number', { name: cur.name }) };
  }
  const before = cloneParams(p);
  const undo = () => { p.vars = before.vars; p.links = before.links; if (before.wlinks) p.wlinks = before.wlinks; };
  {   // 0.14 MW.541: Precise mode refuses a new value for an existing size with no source, unless this edit gives one
    const cur = varByName(p, rename ?? name);
    if (cur && String(expr) !== cur.expr) { const refused = preciseRefusal(p, rename ?? name, from);   // a new parameter is let in: it shows in Problems until it has a source
      if (refused) return { ok: false, error: refused }; }
  }
  let v = varByName(p, rename ?? name);
  if (v?.measure && String(expr) !== v.expr) return { ok: false, error: tr('param.measured_refused', { name: v.name }) };   // 0.16 MW.899
  if (v?.measure && from !== undefined) from = undefined;
  if (v?.measure && slider !== undefined) slider = undefined;
  if (rename !== undefined && rename !== name) {
    if (!v) return { ok: false, error: tr('param.there_no_parameter_called_2', { rename }) };
    const bad = nameProblem(name, p, v);
    if (bad) return { ok: false, error: bad };
    for (const w of p.vars) w.expr = renameIn(w.expr, rename, name);
    for (const l of p.links) l.expr = renameIn(l.expr, rename, name);
    for (const l of p.wlinks || []) if (l.name === rename) l.name = name;
    v.name = name;
  }
  if (!v) {
    const bad = nameProblem(name, p);
    if (bad) return { ok: false, error: bad };
    if (p.vars.length >= LIMITS.vars) return { ok: false, error: tr('param.part_holds_parameters_most', { vars: LIMITS.vars }) };
    v = { name, expr: String(expr) }; p.vars.push(v);
  }
  v.expr = String(expr);
  if (note !== undefined) { if (note) v.note = text(note, LIMITS.note); else delete v.note; }
  if (from !== undefined) { const f = cleanFrom(from); if (f) v.from = f; else delete v.from; }
  if (slider !== undefined) { const s = cleanSlider(slider); if (s) v.slider = s; else delete v.slider; }
  if (fav !== undefined) { if (fav === true) v.fav = true; else delete v.fav; }
  if (scale !== undefined) { if (scale === false) v.scale = false; else delete v.scale; }   // 0.14 MW.378
  const ev = evaluateVars(p);
  if (ev.errors.has(name) && /each other|itself/.test(ev.errors.get(name))) { const error = ev.errors.get(name); undo(); return { ok: false, error, cycle: true }; }
  return { ok: true };
}

/** Where a variable is used (other variables and link targets). */
export function usesOf(p, name) {
  const vars = p.vars.filter((v) => v.name !== name && parse(v.expr).uses?.includes(name)).map((v) => v.name);
  const links = p.links.filter((l) => parse(l.expr).uses?.includes(name)).map((l) => l.target);
  const wl = (p.wlinks || []).filter((l) => l.name === name).map((l) => l.target);
  return { vars, links: [...links, ...wl] };
}

/** Remove a variable; refused while anything uses it unless `inline` (then its current value is written in). */
export function removeVar(p, name, { inline = false } = {}) {
  const v = varByName(p, name);
  if (!v) return { ok: false, error: tr('param.there_no_parameter_called', { name }) };
  const u = usesOf(p, name);
  // a local variable standing in front of a shared one goes freely: its users take the shared value
  if ((u.vars.length || u.links.length) && !inline && !p.shared?.vars.some((s) => s.name === name)) return { ok: false, error: tr('param.is_used_by', { name, v: [...u.vars, ...u.links].join(', ') }), uses: u };
  if (inline) {
    const val = isText(v) ? 0 : evaluateVars(p).values.get(name);
    if (val === undefined) return { ok: false, error: tr('param.has_no_value_write', { name }) };
    const lit = `(${formatNumber(val)})`;
    for (const w of p.vars) if (w !== v) w.expr = renameIn(w.expr, name, lit);
    for (const l of p.links) l.expr = renameIn(l.expr, name, lit);
    if (p.wlinks) p.wlinks = p.wlinks.filter((l) => l.name !== name);   // the text stays as it was last set
    if (p.wlinks && !p.wlinks.length) delete p.wlinks;
  }
  p.vars.splice(p.vars.indexOf(v), 1);
  return { ok: true };
}

/** Link (or relink) a document value to an expression. Validates against current values. */
export function setLink(p, adapter, doc, key, expr) {
  const t = adapter.targets(doc).get(key);
  if (!t) return { ok: false, error: tr('param.value_cannot_driven_equation') };
  const ev = evaluateVars(p);
  const pr = parse(expr);
  const word = pr.ok ? pr.uses.find((n) => ev.texts.has(n)) : null;
  if (word) return { ok: false, error: tr('param.word_not_number', { name: word }) };
  const r = compute(expr, ev.values);
  if (!r.ok) return { ok: false, error: r.error };
  const vp = valueProblem(t, (t.integer || t.kind === 'count') && !t.exact ? Math.round(r.value) : r.value);
  if (vp) return { ok: false, error: vp };
  const l = linkFor(p, key);
  if (l) l.expr = String(expr);
  else { if (p.links.length >= LIMITS.links) return { ok: false, error: tr('param.too_many_equations') }; p.links.push({ target: key, expr: String(expr) }); }
  return { ok: true, value: r.value };
}
export function removeLink(p, key) {
  const i = p.links.findIndex((l) => l.target === key);
  if (i >= 0) p.links.splice(i, 1);
  return i >= 0;
}
/** Drop links whose targets are gone (after deleting features/entities); returns the dropped keys. */
export function pruneLinks(p, adapter, doc) {
  const keys = adapter.targets(doc);
  const gone = p.links.filter((l) => !keys.has(l.target)).map((l) => l.target);
  p.links = p.links.filter((l) => keys.has(l.target));
  if (p.wlinks && adapter.textTargets) {   // 0.16 MW.1149
    const tk = adapter.textTargets(doc);
    for (const l of p.wlinks) if (!tk.has(l.target)) gone.push(l.target);
    p.wlinks = p.wlinks.filter((l) => tk.has(l.target));
    if (!p.wlinks.length) delete p.wlinks;
  }
  return gone;
}

// ---------------------------------------------------------------- words and choices (0.16 MW.1149)

/** Why a target (adapter.textTargets entry) cannot take variable `v`, or null. A font takes a choice whose every choice is a font of the app. */
export function textLinkProblem(t, v) {
  if (t.kind !== 'font') return null;
  if (v.kind !== 'choice') return tr('param.font_needs_choice', { label: t.label, name: v.name, fonts: (t.allowed || []).join(', ') });
  const bad = v.choices.filter((c) => !(t.allowed || []).some((f) => f.toLowerCase() === c.toLowerCase()));   // Sans, sans: the same font
  return bad.length ? tr('param.font_not_listed', { label: t.label, c: bad.join(', '), fonts: (t.allowed || []).join(', ') }) : null;
}

/**
 * Add or change a word or choice. `kind` 'word' | 'choice'; `text` its value; `choices` a list (choice only).
 * A new kind on an existing parameter is refused while anything depends on it. → { ok } | { ok: false, error }.
 */
export function setTextVar(p, name, { kind, text: value, choices, note, rename, from, fav } = {}) {
  if (!TEXT_KINDS.includes(kind)) return { ok: false, error: tr('param.word_file_bad', { name }) };
  const w = checkWord(value);
  if (!w.ok) return w;
  let list = null;
  if (kind === 'choice') {
    const c = checkChoices(choices);
    if (!c.ok) return c;
    if (!c.choices.includes(w.text)) return { ok: false, error: tr('param.choice_not_listed', { name, value: text(w.text, 40) }) };
    list = c.choices;
  }
  const cur = varByName(p, rename ?? name);
  if (cur) {
    if (cur.measure) return { ok: false, error: tr('param.measured_refused', { name: cur.name }) };
    if ((cur.kind || 'number') !== kind) {
      const u = usesOf(p, cur.name);
      if (u.vars.length || u.links.length) return { ok: false, error: tr('param.kind_locked', { name: cur.name, v: [...u.vars, ...u.links].join(', ') }) };
    }
    if (rename !== undefined && rename !== name) {
      const bad = nameProblem(name, p, cur);
      if (bad) return { ok: false, error: bad };
      for (const l of p.wlinks || []) if (l.name === rename) l.name = name;
      for (const x of p.vars) x.expr = renameIn(x.expr, rename, name);
      for (const l of p.links) l.expr = renameIn(l.expr, rename, name);
      cur.name = name;
    }
  } else {
    const bad = nameProblem(name, p);
    if (bad) return { ok: false, error: bad };
    if (p.vars.length >= LIMITS.vars) return { ok: false, error: tr('param.part_holds_parameters_most', { vars: LIMITS.vars }) };
    p.vars.push({ name, expr: '0' });
  }
  const v = varByName(p, name);
  v.expr = '0'; v.kind = kind; v.text = w.text;
  delete v.slider; delete v.measure; delete v.choices;
  if (list) v.choices = list;
  if (note !== undefined) { if (note) v.note = text(note, LIMITS.note); else delete v.note; }
  if (from !== undefined) { const f = cleanFrom(from); if (f) v.from = f; else delete v.from; }
  if (fav !== undefined) { if (fav === true) v.fav = true; else delete v.fav; }
  return { ok: true };
}
/** Make a word or choice a plain number again (nothing may depend on it as text). */
export function setNumberKind(p, name, expr = '0') {
  const v = varByName(p, name);
  if (!v) return { ok: false, error: tr('param.there_no_parameter_called', { name }) };
  if (!isText(v)) return { ok: true };
  const u = usesOf(p, name);
  if (u.vars.length || u.links.length) return { ok: false, error: tr('param.kind_locked', { name, v: [...u.vars, ...u.links].join(', ') }) };
  delete v.kind; delete v.text; delete v.choices; v.expr = String(expr);
  return { ok: true };
}
/** Someone typed a value for word/choice `name`. → { ok, from, to } | { ok: false, error }. */
export function setTextValue(p, name, value) {
  const v = allVars(p).find((x) => x.name === name);
  if (!v || !isText(v)) return { ok: false, error: tr('param.there_no_parameter_called', { name }) };
  const r = checkTextValue(v, value);
  if (!r.ok) return r;
  const from = v.text;
  if (varByName(p, name)) v.text = r.text;
  return { ok: true, from, to: r.text };
}
/** Link a sketch text's words or font (adapter.textTargets key) to a word or choice. */
export function setTextLink(p, adapter, doc, key, name) {
  const t = adapter.textTargets?.(doc).get(key);
  if (!t) return { ok: false, error: tr('param.value_cannot_driven_equation') };
  const v = allVars(p).find((x) => x.name === name);
  if (!v || !isText(v)) return { ok: false, error: tr('param.link_needs_word', { label: t.label, name }) };
  const bad = textLinkProblem(t, v);
  if (bad) return { ok: false, error: bad };
  const l = textLinkFor(p, key);
  if (l) l.name = name; else (p.wlinks ||= []).push({ target: key, name });
  return { ok: true, value: v.text };
}
export function removeTextLink(p, key) {
  const i = (p.wlinks || []).findIndex((l) => l.target === key);
  if (i < 0) return false;
  p.wlinks.splice(i, 1);
  if (!p.wlinks.length) delete p.wlinks;
  return true;
}
/** The words a person may find a parameter by: its name, note, text and choices (search). */
export const textSearchable = (v) => (isText(v) ? [v.text, ...(v.choices || [])] : []);

// ---------------------------------------------------------------- design tables

/**
 * Parse a design table (CSV text; first row = header). The first column may be a configuration name
 * ("name", "config" or "configuration"); every other header must be a variable, or "<variable> source" /
 * "<variable> source note" (where that value came from; optional). → { ok, rows: [{ name, overrides: Map }],
 * columns, sources: Map(variable → from) } | { ok: false, error }. Cells are expressions of numbers (units allowed);
 * empty = keep. A source column's first filled cell counts.
 */
export function readDesignTable(csv, p) {
  const lines = String(csv).replace(/^﻿/, '').split(/\r?\n/).filter((l) => l.trim() !== '');
  if (lines.length < 2) return { ok: false, error: tr('param.design_table_needs_header') };
  if (lines.length > 10001) return { ok: false, error: tr('param.design_table_has_10') };
  const cells = lines.map((l) => splitCsv(l));
  const head = cells[0].map((h) => h.trim());
  const named = /^(name|config|configuration)$/i.test(head[0]);
  const all = named ? head.slice(1) : head;
  const cols = [], valueAt = [], sourceAt = new Map(), scaleAt = new Map();
  for (let j = 0; j < all.length; j++) {
    const c = all[j];
    const m = /^(\S+) +source( +(?:note|link|page|quote))?$/i.exec(c);
    const sm = /^(\S+) +scales$/i.exec(c);   // 0.14 MW.378: "<name> scales": yes / no
    if (sm && varByName(p, sm[1])) scaleAt.set(sm[1], j + (named ? 1 : 0));
    else if (m && varByName(p, m[1])) {
      const s = sourceAt.get(m[1]) || {};
      s[m[2] ? ({ note: 'how' })[m[2].trim().toLowerCase()] || m[2].trim().toLowerCase() : 'kind'] = j + (named ? 1 : 0);
      sourceAt.set(m[1], s);
    } else if (measuredRefusal(p, c)) return { ok: false, error: measuredRefusal(p, c) };   // 0.16 MW.899
    else if (isText(varByName(p, c))) return { ok: false, error: tr('param.word_not_number', { name: c }) };   // 0.16 MW.1149
    else if (varByName(p, c)) { cols.push(c); valueAt.push(j + (named ? 1 : 0)); }
    else return { ok: false, error: tr('param.design_table_has_column', { c: text(c, 40) }) };
  }
  const sources = new Map();
  for (const [n, at] of sourceAt) {
    const cell = (j) => { for (let r = 1; j !== undefined && r < cells.length; r++) { const x = (cells[r][j] ?? '').trim(); if (x) return x; } return ''; };
    const how = cell(at.how).replace(/^'(?='*[=+\-@\t\r])/, '');   // the guard a CSV writer puts before a formula character
    const x = (j) => cell(j).replace(/^'(?='*[=+\-@\t\r])/, '');
    const from = cleanFrom({ kind: cell(at.kind).toLowerCase(), how, link: x(at.link), page: x(at.page), quote: x(at.quote) });
    if (from) sources.set(n, from);
  }
  const scales = new Map();   // name → false (no: Keeps) | true (yes: Scales); the first filled cell counts, others are ignored
  for (const [n, j] of scaleAt) for (let r = 1; r < cells.length; r++) {
    const x = (cells[r][j] ?? '').trim().toLowerCase();
    if (/^(no|n|false|0|keeps?)$/.test(x)) { scales.set(n, false); break; }
    if (/^(yes|y|true|1|scales?)$/.test(x)) { scales.set(n, true); break; }
  }
  const rows = [];
  for (let r = 1; r < cells.length; r++) {
    const row = cells[r];
    const name = named ? text(String(row[0] ?? '').replace(/^'(?='*[=+\-@\t\r])/, ''), 60).trim() || tr('param.row', { r }) : tr('param.row', { r });
    const overrides = new Map();
    cols.forEach((c, j) => {
      const cell = (row[valueAt[j]] ?? '').trim();
      if (cell === '') return;
      const v = literal(cell);
      if (v === null) throw new Error(tr('param.design_table_row_not', { r, c, cell: text(cell, 30) }));
      overrides.set(c, v);
    });
    rows.push({ name, overrides });
  }
  return { ok: true, rows, columns: cols, sources, scales };
}
/** One CSV line → its cells. `seps`: the characters that part cells. */
export function splitCsv(line, seps = ',;\t') {
  const out = []; let cur = '', q = false;
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (q) { if (c === '"' && line[i + 1] === '"') { cur += '"'; i++; } else if (c === '"') q = false; else cur += c; }
    else if (c === '"') q = true; else if (seps.includes(c)) { out.push(cur); cur = ''; } else cur += c;
  }
  out.push(cur);
  return out;
}

/** Overrides as variable edits (a design-table row made permanent, or CLI --set name=value). */
export function applyOverrides(p, overrides) {
  for (const [n, v] of overrides) { const w = varByName(p, n); if (!w) throw new Error(tr('param.there_no_parameter_called_3', { n })); if (w.measure) throw new Error(measuredRefusal(p, n)); if (isText(w)) throw new Error(tr('param.word_not_number', { name: n })); w.expr = formatNumber(v); }
}
