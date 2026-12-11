/* SPDX-License-Identifier: Apache-2.0 */
/* i18n-ignore-file: finding codes, property names and undo labels; the words a person reads are in standards-ui.js (keys stds.*). */
/**
 * standards.js — a drawing checked against a standards file (MW.240). DOM-free: tools/cadcraft-test/standards-test.mjs runs it.
 *
 * The standards file (.ccstandards) is our own JSON:
 *   { format: 'cadcraft-standards', version: 1, name, units: { insunits, lunits },
 *     layers: [{ name, color, linetype, lineweight, plot, description }], textStyles: [{ name, font, h, wf, obl }],
 *     dimStyles: [{ name, values: {…} }], linetypes: [{ name, description, pattern }], blocks: [{ name, hash }],
 *     rules: { colorByLayer, linetypeByLayer, lineweightByLayer, textHeights: [] }, routines: [{ id, on }] }
 *
 *   standardsFromDoc(doc, opts) · writeStandards(std) · parseStandards(text) → { standards } | { error }
 *   mergeStandards(list)                several attached files: the first file that names a thing wins
 *   check(doc, std, { routines })       → { findings, ignored }   finding = { key, routine, code, args, ids, fix }
 *   fix(doc, std, finding, { target })  one undo step → { ok, changed, left } | { error: 'target' | 'locked' | 'gone' | 'nofix' }
 *   fixAll(doc, std, code, opts)        every finding of one code, one undo step
 *   attach / detach / ignore / restore  the drawing's record (standards-file.js), each one undo step
 */
import { unitsOf } from './units.js';
import { fontName } from './font.js';
import { STANDARD as LT_STANDARD } from './linetypes.js';
import { findName as findText, styleOf as textStyleOf, listStyles as textStyles, modifyStyle as modifyText } from './textstyles.js';
import { findName as findDim, styleOf as dimStyleOf, listStyles as dimStyles, modifyStyle as modifyDim, differences, currentName as currentDim, isStandard } from './dimstyles.js';
import { auditDoc } from './audit.js';
import { cleanRecord } from './standards-file.js';

export const FORMAT = 'cadcraft-standards';
export const VERSION = 1;
export const EXTENSION = 'ccstandards';
export const MAX_BYTES = 2 * 1024 * 1024;
/** The checks, in their first order. Their words are stds.routine.<id>. */
export const ROUTINES = Object.freeze(['layers-extra', 'layers-diff', 'styles', 'linetypes', 'overrides', 'text-heights', 'blocks', 'units', 'unused-blocks', 'audit']);

const low = (s) => String(s ?? '').toLowerCase();
const isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
const text = (v, n = 255) => String(v ?? '').replace(/[\u0000-\u001f\u007f‪-‮⁦-⁩]/g, ' ').trim().slice(0, n);
const same = (a, b) => (typeof a === 'number' && typeof b === 'number' ? Math.abs(a - b) <= 1e-9 * Math.max(1, Math.abs(a), Math.abs(b)) : a === b);
const list = (v, n) => (Array.isArray(v) ? v.slice(0, n) : []);
/** Names that come from a linked drawing ("file|name") are the linked file's business. */
const fromLink = (name) => String(name).includes('|');
const keptLayer = (name) => name === '0' || low(name) === 'defpoints';
/** Blocks a person made: not anonymous, arrowheads, the app's own records or linked drawings. */
const userBlock = (b) => !!b && !/^[*_]/.test(b.name) && !/^cadcraft_/i.test(b.name) && !b.xref && !fromLink(b.name);

// ---------------------------------------------------------------- block definitions

const SKIP = new Set(['id', 'handle', 'key', 'ccSrc', 'xd', 'xdata', 'raw']);
function canon(v) {
  if (typeof v === 'number') return Number.isFinite(v) ? Number(v.toPrecision(10)) || 0 : 0;
  if (Array.isArray(v)) return v.map(canon);
  if (!isObj(v)) return v;
  const out = {};
  for (const k of Object.keys(v).sort()) {
    const x = v[k];
    if (SKIP.has(k) || x === undefined || x === null || x === false || x === '') continue;
    out[k] = canon(x);
  }
  return out;
}
function fnv(s, seed) {
  let h = seed >>> 0;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
  return h.toString(16).padStart(8, '0');
}
/** A print of what a block draws: its base point, objects and attribute definitions (numbers to 10 digits; order counts). */
export function blockHash(b) {
  const s = JSON.stringify(canon({ base: b.base || { x: 0, y: 0 }, entities: b.entities || [], attdefs: b.attdefs || [] }));
  return fnv(s, 2166136261) + fnv(s, 0x01000193 ^ s.length);
}

// ---------------------------------------------------------------- the file

export function cleanRoutines(v) {
  const out = [], seen = new Set();
  for (const r of list(v, 64)) {
    const id = String(r?.id ?? '');
    if (ROUTINES.includes(id) && !seen.has(id)) { seen.add(id); out.push({ id, on: r.on !== false }); }
  }
  for (const id of ROUTINES) if (!seen.has(id)) out.push({ id, on: true });
  return out;
}

const color = (v) => (Number.isInteger(v) && v >= 1 && v <= 255 ? v : typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v) ? v.toLowerCase() : 7);
function named(v, n, make) {
  const out = [], seen = new Set();
  for (const x of list(v, n)) {
    const name = isObj(x) ? text(x.name) : '';
    if (!name || seen.has(low(name))) continue;
    seen.add(low(name));
    const made = make(x, name);
    if (made) out.push(made);
  }
  return out;
}

/** Untrusted → a well-formed standards object. */
export function cleanStandards(raw) {
  const r = isObj(raw) ? raw : {};
  const u = isObj(r.units) ? r.units : {};
  const rules = isObj(r.rules) ? r.rules : {};
  return {
    format: FORMAT, version: VERSION, name: text(r.name, 120),
    units: { insunits: text(u.insunits, 40), lunits: Number.isInteger(u.lunits) && u.lunits >= 1 && u.lunits <= 5 ? u.lunits : 0 },
    layers: named(r.layers, 5000, (x, name) => ({ name, color: color(x.color), linetype: text(x.linetype) || 'Continuous', lineweight: Number.isFinite(x.lineweight) ? x.lineweight : -3, plot: x.plot !== false, description: text(x.description, 500) })),
    textStyles: named(r.textStyles, 1000, (x, name) => ({ name, font: text(x.font, 80), h: Number.isFinite(x.h) && x.h >= 0 ? x.h : 0, wf: Number.isFinite(x.wf) && x.wf > 0 ? x.wf : 1, obl: Number.isFinite(x.obl) ? x.obl : 0 })),
    dimStyles: named(r.dimStyles, 1000, (x, name) => {
      const values = {};
      for (const [k, v] of Object.entries(isObj(x.values) ? x.values : {}).slice(0, 300)) if (/^[A-Za-z_]\w{0,40}$/.test(k) && k !== '__proto__' && (v === null || typeof v === 'boolean' || (typeof v === 'number' && Number.isFinite(v)) || (typeof v === 'string' && v.length <= 255))) values[k] = v;
      return { name, values };
    }),
    linetypes: named(r.linetypes, 1000, (x, name) => (Array.isArray(x.pattern) && x.pattern.length <= 64 && x.pattern.every(Number.isFinite) ? { name, description: text(x.description), pattern: x.pattern.slice() } : null)),
    blocks: list(r.blocks, 20000).filter((x) => isObj(x) && text(x.name)).map((x) => ({ name: text(x.name), hash: text(x.hash, 32) })),
    rules: { colorByLayer: rules.colorByLayer === true, linetypeByLayer: rules.linetypeByLayer === true, lineweightByLayer: rules.lineweightByLayer === true,
      textHeights: list(rules.textHeights, 50).filter((h) => Number.isFinite(h) && h > 0) },
    routines: cleanRoutines(r.routines),
  };
}

export function parseStandards(src) {
  if (typeof src !== 'string' || src.length > MAX_BYTES) return { error: 'size' };
  let raw;
  try { raw = JSON.parse(src.replace(/^﻿/, '')); } catch { return { error: 'json' }; }
  if (!isObj(raw) || raw.format !== FORMAT) return { error: 'format' };
  if (raw.version !== VERSION) return { error: 'version' };
  return { standards: cleanStandards(raw) };
}
export const writeStandards = (std) => JSON.stringify(cleanStandards(std), null, 1) + '\n';

/** The open drawing's layers, styles, linetypes and (blocks: true) blocks as a standard. */
export function standardsFromDoc(doc, { name = '', rules = {}, blocks = true, routines = null } = {}) {
  return cleanStandards({
    name, units: { insunits: doc.meta.units || '', lunits: unitsOf(doc.meta).lunits },
    layers: [...doc.layers.values()].filter((l) => !fromLink(l.name)).map((l) => ({ name: l.name, color: l.color, linetype: l.linetype, lineweight: l.lineweight, plot: l.plot !== false, description: l.description || '' })),
    textStyles: textStyles(doc).filter((s) => !fromLink(s.name)).map((s) => ({ name: s.name, font: s.font, h: s.h, wf: s.wf, obl: s.obl })),
    dimStyles: dimStyles(doc).filter((s) => !fromLink(s.name)).map((s) => ({ name: s.name, values: dimStyleOf(doc, s.name) || {} })),
    linetypes: [...doc.linetypes.values()].filter((l) => !fromLink(l.name) && !/^(continuous|bylayer|byblock)$/i.test(l.name)).map((l) => ({ name: l.name, description: l.description, pattern: l.pattern })),
    blocks: blocks ? [...doc.blocks.values()].filter(userBlock).map((b) => ({ name: b.name, hash: blockHash(b) })) : [],
    rules, routines,
  });
}

export function mergeStandards(all) {
  const first = (key) => { const seen = new Set(), out = []; for (const s of all) for (const x of s[key]) if (!seen.has(low(x.name))) { seen.add(low(x.name)); out.push(x); } return out; };
  const base = cleanStandards({});
  return {
    ...base,
    name: all.map((s) => s.name).filter(Boolean).join(', '),
    units: { insunits: all.find((s) => s.units.insunits)?.units.insunits || '', lunits: all.find((s) => s.units.lunits)?.units.lunits || 0 },
    layers: first('layers'), textStyles: first('textStyles'), dimStyles: first('dimStyles'), linetypes: first('linetypes'),
    blocks: all.flatMap((s) => s.blocks),   // a block may be allowed in several versions
    rules: { colorByLayer: all.some((s) => s.rules.colorByLayer), linetypeByLayer: all.some((s) => s.rules.linetypeByLayer), lineweightByLayer: all.some((s) => s.rules.lineweightByLayer),
      textHeights: [...new Set(all.flatMap((s) => s.rules.textHeights))].sort((a, b) => a - b) },
    routines: all[0]?.routines || base.routines,
  };
}

// ---------------------------------------------------------------- the check

const spaces = (doc) => [doc.model, ...doc.layouts.map((l) => l.entities)];
const everything = (doc) => spaces(doc).flatMap((m) => [...m.values()]);
/** key → the ids under it: one pass over the objects, however many layers or blocks ask. */
function group(all, keyOf) {
  const m = new Map();
  for (const e of all) { const k = keyOf(e); if (k === undefined) continue; let a = m.get(k); if (!a) m.set(k, a = []); a.push(e.id); }
  return m;
}
const onLayer = (all) => group(all, (e) => e.layer);
const insertsOf = (all) => group(all, (e) => (e.type === 'insert' ? e.block : undefined));

function layerDiffs(have, want) {
  const out = [];
  if (low(have.color) !== low(want.color)) out.push('color');
  if (low(have.linetype || 'Continuous') !== low(want.linetype)) out.push('linetype');
  if (!same(have.lineweight ?? -3, want.lineweight)) out.push('lineweight');
  if ((have.plot !== false) !== want.plot) out.push('plot');
  return out;
}
function textDiffs(have, want) {
  const out = [];
  if (low(fontName(have.font) || '') !== low(fontName(want.font) || '')) out.push('font');
  for (const k of ['h', 'wf', 'obl']) if (!same(have[k], want[k])) out.push(k);
  return out;
}
const dimDiffs = (have, want) => differences(have, { ...have, ...want });
const own = {
  color: (e) => e.type !== 'viewport' && e.color !== null && e.color !== undefined && e.color !== 256,
  linetype: (e) => !!e.lt && !/^bylayer$/i.test(e.lt),
  lineweight: (e) => e.lw !== undefined && e.lw !== null && e.lw !== -1,
};
const byLayer = {
  color: (e) => ({ ...e, color: null }),
  linetype: (e) => { const c = { ...e }; delete c.lt; return c; },
  lineweight: (e) => { const c = { ...e }; delete c.lw; return c; },
};
const hasHeight = (e) => (e.type === 'text' || e.type === 'mleader') && Number.isFinite(e.h);
const allowedHeight = (heights, h) => heights.some((x) => Math.abs(x - h) <= 1e-6 * Math.max(1, x));

const CHECKS = {
  'layers-extra'(doc, std, add, all) {
    if (!std.layers.length) return;
    const ok = new Set(std.layers.map((l) => low(l.name)));
    const on = onLayer(all), inside = new Map();
    for (const b of doc.blocks.values()) for (const e of b.entities || []) inside.set(e.layer, (inside.get(e.layer) || 0) + 1);
    for (const l of doc.layers.values()) {
      if (ok.has(low(l.name)) || keptLayer(l.name) || fromLink(l.name)) continue;
      const ids = on.get(l.name) || [];
      const inBlocks = inside.get(l.name) || 0;
      add('layer-extra', [l.name], { name: l.name, n: ids.length, blocks: inBlocks }, ids, ids.length + inBlocks ? 'move' : 'purge');
    }
  },
  'layers-diff'(doc, std, add, all) {
    const want = new Map(std.layers.map((l) => [low(l.name), l]));
    const on = onLayer(all);
    for (const l of doc.layers.values()) {
      const w = want.get(low(l.name));
      if (!w) continue;
      const props = layerDiffs(l, w);
      if (props.length) add('layer-diff', [l.name, props.join('+')], { name: l.name, props: props.join(','), note: w.description }, on.get(l.name) || [], 'set');
    }
  },
  styles(doc, std, add, all) {
    for (const w of std.textStyles) {
      const n = findText(doc, w.name);
      if (!n) continue;
      const props = textDiffs(textStyleOf(doc, n), w);
      if (props.length) add('textstyle-diff', [n, props.join('+')], { name: n, props: props.join(',') }, all.filter((e) => e.type === 'text' && low(e.style || 'Standard') === low(n)).map((e) => e.id), 'set');
    }
    for (const w of std.dimStyles) {
      const n = findDim(doc, w.name);
      const st = n && dimStyleOf(doc, n);
      if (!st) continue;
      const props = dimDiffs(st, w.values);
      if (props.length) add('dimstyle-diff', [n, props.join('+')], { name: n, props: props.join(',') }, all.filter((e) => e.type === 'dim' && (isStandard(n) ? !e.dimstyle || isStandard(e.dimstyle) : e.dimstyle === n)).map((e) => e.id), 'set');
    }
  },
  linetypes(doc, std, add, all) {
    const have = new Map([...doc.linetypes.values()].map((l) => [low(l.name), l]));
    for (const w of std.linetypes) {
      const l = have.get(low(w.name));
      const ids = () => all.filter((e) => low(e.lt) === low(w.name)).map((e) => e.id);
      if (!l) { if (!LT_STANDARD[w.name.toUpperCase()]) add('linetype-missing', [w.name], { name: w.name }, [], 'add'); }
      else if (l.pattern.length !== w.pattern.length || l.pattern.some((v, i) => !same(v, w.pattern[i]))) add('linetype-diff', [l.name], { name: l.name }, ids(), 'set');
    }
  },
  overrides(doc, std, add, all) {
    for (const prop of ['color', 'linetype', 'lineweight']) {
      if (!std.rules[prop + 'ByLayer']) continue;
      const by = new Map();
      for (const e of all) if (own[prop](e)) { let a = by.get(e.layer); if (!a) by.set(e.layer, a = []); a.push(e.id); }
      for (const [layer, ids] of by) add('own-' + prop, [layer], { layer, n: ids.length }, ids, 'bylayer');
    }
  },
  'text-heights'(doc, std, add, all) {
    const heights = std.rules.textHeights;
    if (!heights.length) return;
    const by = new Map();
    for (const e of all) if (hasHeight(e) && !allowedHeight(heights, e.h)) { let a = by.get(e.h); if (!a) by.set(e.h, a = []); a.push(e.id); }
    for (const [h, ids] of by) add('text-height', [String(h)], { h, n: ids.length, to: nearest(heights, h) }, ids, 'height');
  },
  blocks(doc, std, add, all) {
    if (!std.blocks.length) return;
    const ok = new Map();
    for (const b of std.blocks) { let s = ok.get(low(b.name)); if (!s) ok.set(low(b.name), s = new Set()); s.add(b.hash); }
    const inserts = insertsOf(all);
    for (const b of doc.blocks.values()) {
      if (!userBlock(b)) continue;
      const hashes = ok.get(low(b.name));
      const hash = hashes && blockHash(b);
      if (hashes && hashes.has(hash)) continue;
      const ids = inserts.get(b.name) || [];
      add(hashes ? 'block-changed' : 'block-unknown', hashes ? [b.name, hash] : [b.name], { name: b.name, n: ids.length }, ids, null);
    }
  },
  units(doc, std, add) {
    const have = doc.meta.units || '';
    if (std.units.insunits && low(std.units.insunits) !== low(have)) add('units-insunits', [have], { have, want: std.units.insunits }, [], null);
    const l = unitsOf(doc.meta).lunits;
    if (std.units.lunits && std.units.lunits !== l) add('units-lunits', [String(l)], { have: l, want: std.units.lunits }, [], 'set');
  },
  'unused-blocks'(doc, std, add) {
    const uses = doc.blockUseCounts();
    for (const b of doc.blocks.values()) if (userBlock(b) && !uses.get(b.name)) add('block-unused', [b.name], { name: b.name }, [], 'purge');
  },
  audit(doc, std, add) {
    const n = auditDoc(doc).total;
    if (n) add('audit', [], { n }, [], null);
  },
};
const nearest = (heights, h) => heights.reduce((a, b) => (Math.abs(b - h) < Math.abs(a - h) ? b : a));

/** Every finding of the routines that are on, in their order. */
function findAll(doc, std, routines) {
  const out = [], all = everything(doc);
  for (const r of cleanRoutines(routines || std.routines)) {
    if (!r.on) continue;
    const add = (code, parts, args, ids, fix) => out.push({ key: [code, ...parts.map(low)].join(':').slice(0, 600), routine: r.id, code, args, ids, fix });
    CHECKS[r.id](doc, std, add, all);
  }
  return out;
}

export function check(doc, std, { routines = null } = {}) {
  const gone = new Map((doc.meta.standards?.ignored || []).map((x) => [x.key, x]));
  const findings = findAll(doc, std, routines).filter((f) => !gone.has(f.key));
  return { findings, ignored: [...gone.values()] };
}

// ---------------------------------------------------------------- fixing

/** The standard's linetype into the drawing when the drawing does not have it. */
function needLinetype(doc, std, name) {
  if (!name || /^(continuous|bylayer|byblock)$/i.test(name) || [...doc.linetypes.keys()].some((n) => low(n) === low(name))) return;
  const w = std.linetypes.find((l) => low(l.name) === low(name));
  if (w) doc.setStyle('linetypes', w.name, { name: w.name, description: w.description, pattern: w.pattern.slice() });
}
const lockedLayer = (doc, e) => !!doc.layers.get(e.layer)?.locked;
/** Update the objects with these ids wherever they are; objects on locked layers stay. */
function updateIds(doc, ids, make) {
  const want = new Set(ids);
  let changed = 0, left = 0;
  for (const map of spaces(doc)) for (const e of [...map.values()]) {
    if (!want.has(e.id)) continue;
    if (lockedLayer(doc, e)) { left++; continue; }
    doc.update(e.id, make(e), map);
    changed++;
  }
  return { ok: true, changed, left };
}

const FIXES = {
  'layer-diff'(doc, std, f) {
    const w = std.layers.find((l) => low(l.name) === low(f.args.name));
    const state = doc.layerState();
    const l = state.list.find((x) => x.name === f.args.name);
    if (!w || !l) return { error: 'gone' };
    needLinetype(doc, std, w.linetype);
    Object.assign(l, { color: w.color, linetype: w.linetype, lineweight: w.lineweight, plot: w.plot });
    doc.setLayerState(state);
    return { ok: true, changed: 1, left: 0 };
  },
  'layer-extra'(doc, std, f, { target } = {}) {
    const name = f.args.name;
    const layer = doc.layers.get(name);
    if (!layer) return { error: 'gone' };
    const to = target ? [...doc.layers.keys()].find((n) => low(n) === low(target)) || std.layers.find((l) => low(l.name) === low(target))?.name || (target === '0' ? '0' : null) : null;
    if (f.fix === 'move' && (!to || low(to) === low(name))) return { error: 'target' };
    if (f.fix === 'move' && layer.locked) return { error: 'locked' };
    let state = doc.layerState();
    if (to && !state.list.some((l) => l.name === to)) {
      const w = std.layers.find((l) => l.name === to);
      needLinetype(doc, std, w?.linetype);
      state.list.push({ name: to, color: w?.color ?? 7, on: true, frozen: false, locked: false, plot: w?.plot ?? true, linetype: w?.linetype || 'Continuous', lineweight: w?.lineweight ?? -3 });
      doc.setLayerState(state);
    }
    let changed = 0, left = 0;
    for (const map of spaces(doc)) for (const e of [...map.values()]) {
      const frz = Array.isArray(e.frz) && e.frz.includes(name) ? e.frz.filter((n) => n !== name) : null;
      const lov = e.lov && Object.prototype.hasOwnProperty.call(e.lov, name) ? Object.fromEntries(Object.entries(e.lov).filter(([n]) => n !== name)) : null;
      const here = e.layer === name;
      if (!here && !frz && !lov) continue;
      doc.update(e.id, { ...e, ...(here ? { layer: to } : {}), ...(frz ? { frz } : {}), ...(lov ? { lov } : {}) }, map);
      if (here) changed++;
    }
    const move = (e) => (e.layer === name ? { ...e, layer: to } : e);
    for (const b of [...doc.blocks.values()]) {
      const n = [...(b.entities || []), ...(b.attdefs || []), ...(b.constr || [])].filter((e) => e.layer === name).length;
      if (!n) continue;
      if (b.xref) { left += n; continue; }   // a linked drawing is not ours to change
      doc.defineBlock({ ...b, entities: b.entities.map(move), ...(b.attdefs ? { attdefs: b.attdefs.map(move) } : {}), ...(b.constr ? { constr: b.constr.map(move) } : {}) });
      changed += n;
    }
    if (!left) {
      if (Array.isArray(doc.meta.layerGroups) && doc.meta.layerGroups.some((g) => g.layers.includes(name))) doc.setMeta({ layerGroups: doc.meta.layerGroups.map((g) => ({ ...g, layers: g.layers.filter((n) => n !== name) })) });
      state = doc.layerState();
      state.list = state.list.filter((l) => l.name !== name);
      if (state.current === name) state.current = to || '0';
      doc.setLayerState(state);
    }
    return { ok: true, changed, left };
  },
  'textstyle-diff'(doc, std, f) {
    const w = std.textStyles.find((s) => low(s.name) === low(f.args.name));
    if (!w) return { error: 'gone' };
    const r = modifyText(doc, f.args.name, { font: w.font, h: w.h, wf: w.wf, obl: w.obl });
    return r.error ? { error: 'gone' } : { ok: true, changed: 1, left: 0 };
  },
  'dimstyle-diff'(doc, std, f) {
    const w = std.dimStyles.find((s) => low(s.name) === low(f.args.name));
    const n = w && findDim(doc, w.name);
    if (!n) return { error: 'gone' };
    const patch = Object.fromEntries(dimDiffs(dimStyleOf(doc, n), w.values).map((k) => [k, w.values[k]]));
    const live = n === currentDim(doc) || (isStandard(n) && isStandard(currentDim(doc)));
    const before = { ...doc.current.dim };
    modifyDim(doc, n, patch);
    // the current style's settings live outside the style table: keep them in the same undo step (doc.apply 'dimCurrent')
    if (live) doc.pending.ops.push({ dimCurrent: true, before, after: { ...doc.current.dim } });
    return { ok: true, changed: 1, left: 0 };
  },
  'linetype-missing'(doc, std, f) { needLinetype(doc, std, f.args.name); return { ok: true, changed: 1, left: 0 }; },
  'linetype-diff'(doc, std, f) {
    const w = std.linetypes.find((l) => low(l.name) === low(f.args.name));
    const have = doc.linetypes.get(f.args.name);
    if (!w || !have) return { error: 'gone' };
    const next = { ...have, pattern: w.pattern.slice() };
    delete next.shapes;
    doc.setStyle('linetypes', f.args.name, next);
    return { ok: true, changed: 1, left: 0 };
  },
  'own-color': (doc, std, f) => updateIds(doc, f.ids, byLayer.color),
  'own-linetype': (doc, std, f) => updateIds(doc, f.ids, byLayer.linetype),
  'own-lineweight': (doc, std, f) => updateIds(doc, f.ids, byLayer.lineweight),
  'text-height': (doc, std, f) => updateIds(doc, f.ids, (e) => ({ ...e, h: f.args.to })),
  'units-lunits'(doc, std, f) { doc.setMeta({ lunits: f.args.want }); return { ok: true, changed: 1, left: 0 }; },
  'block-unused'(doc, std, f) {
    if (!doc.blocks.has(f.args.name) || doc.blockUses(f.args.name)) return { error: 'gone' };
    doc.removeBlock(f.args.name);
    return { ok: true, changed: 1, left: 0 };
  },
};

export const LABEL = 'CHECKSTANDARDS';

export function fix(doc, std, finding, opts = {}) {
  const f = FIXES[finding.code];
  if (!f || !finding.fix) return { error: 'nofix' };
  const r = doc.change(LABEL, () => f(doc, std, finding, opts));
  doc.emitLayers();
  return r;
}

/** Every finding of one code, in one undo step. Ignored findings stay as they are. */
export function fixAll(doc, std, code, { routines = null, target = null } = {}) {
  const found = check(doc, std, { routines }).findings.filter((f) => f.code === code && f.fix);
  const sum = { ok: true, fixed: 0, changed: 0, left: 0, errors: [] };
  doc.change(LABEL, () => {
    for (const f of found) {
      const r = FIXES[code](doc, std, f, { target });
      if (r.error) sum.errors.push(r.error);
      else { sum.fixed++; sum.changed += r.changed; sum.left += r.left; }
    }
  });
  doc.emitLayers();
  return sum;
}

// ---------------------------------------------------------------- the drawing's record

export const record = (doc) => cleanRecord(doc.meta.standards) || { files: [], ignored: [] };
const keep = (doc, label, next) => doc.change(label, () => doc.setMeta({ standards: cleanRecord(next) || undefined }));
export function attach(doc, file) {
  const r = record(doc);
  keep(doc, 'STANDARDS', { ...r, files: [...r.files.filter((f) => low(f.name) !== low(file.name)), file] });
}
export function detach(doc, name) {
  const r = record(doc);
  keep(doc, 'STANDARDS', { ...r, files: r.files.filter((f) => low(f.name) !== low(name)) });
}
export function ignore(doc, finding, user, date) {
  const r = record(doc);
  keep(doc, LABEL, { ...r, ignored: [...r.ignored.filter((x) => x.key !== finding.key), { key: finding.key, code: finding.code, args: finding.args, user, date }] });
}
export function restore(doc, key) {
  const r = record(doc);
  keep(doc, LABEL, { ...r, ignored: r.ignored.filter((x) => x.key !== key) });
}
