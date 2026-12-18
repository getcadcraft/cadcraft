/* SPDX-License-Identifier: Apache-2.0 */
/**
 * erc.js — the electrical rules check of a circuit sheet: every pin has an electrical type, a rule matrix says which two types may share a net,
 * and a finding a person has looked at can be accepted. DOM-free; words are keys (lang/en.json `erc.*`), filled in by the panel.
 * The connections are lib/schematic's (buildNets), the same the solver and the other checks read.
 *
 *   runErc(sheet, settings)  → { rows, open, accepted, counts:{error,warning,accepted} }
 *   ercPins(sheet, settings) → [{ ref, key, tag, pin, type, def, symId }]           the pins whose type a person may change
 *   cleanErc(obj)            → settings { types:{'U1.y':'out'}, matrix:{'out|out':'warning'}, accepted:[key] }   (a file is untrusted)
 *   levelOf(a, b, settings), setLevel(settings, a, b, level), setType(settings, pinKey, type, def), setAccepted(settings, key, on)
 *
 * A finding's key is made of the names a person sees (rule, then the sorted part.pin names), not of internal ids, so an accepted finding stays
 * accepted after the drawing is saved and opened again. When another pin joins the net the key changes and the finding comes back.
 */
import { buildNets } from '../lib/schematic/index.js';
import { PARTS } from './parts.js';

export const TYPES = ['in', 'out', 'io', 'passive', 'power-in', 'power-out', 'nc'];
export const LEVELS = ['ok', 'warning', 'error'];
export const DATA_KEY = 'erc';
const MAX_ACCEPTED = 2000, MAX_TYPES = 3000, MAX_NAME = 80;

const pairKey = (a, b) => (TYPES.indexOf(a) <= TYPES.indexOf(b) ? a + '|' + b : b + '|' + a);
/** The matrix as delivered; every pair not named here is allowed. */
export const DEFAULT_MATRIX = (() => {
  const m = {};
  const set = (a, b, level) => { m[pairKey(a, b)] = level; };
  set('out', 'out', 'error'); set('out', 'power-out', 'error'); set('power-out', 'power-out', 'error');
  set('out', 'io', 'warning'); set('power-out', 'io', 'warning'); set('out', 'power-in', 'warning');
  for (const t of TYPES) set('nc', t, 'warning');
  return m;
})();

export function levelOf(a, b, settings) {
  const k = pairKey(a, b);
  return settings?.matrix?.[k] || DEFAULT_MATRIX[k] || 'ok';
}

export function cleanErc(obj) {
  const out = { types: {}, matrix: {}, accepted: [] };
  if (!obj || typeof obj !== 'object') return out;
  const name = (s) => typeof s === 'string' && s.length > 0 && s.length <= MAX_NAME && !['__proto__', 'constructor', 'prototype'].includes(s);
  if (obj.types && typeof obj.types === 'object') for (const k of Object.keys(obj.types).slice(0, MAX_TYPES)) if (name(k) && TYPES.includes(obj.types[k])) out.types[k] = obj.types[k];
  if (obj.matrix && typeof obj.matrix === 'object') for (const a of TYPES) for (const b of TYPES) { const k = pairKey(a, b), v = obj.matrix[k]; if (LEVELS.includes(v) && v !== (DEFAULT_MATRIX[k] || 'ok')) out.matrix[k] = v; }
  if (Array.isArray(obj.accepted)) for (const k of obj.accepted.slice(0, MAX_ACCEPTED)) if (typeof k === 'string' && k.length <= 600 && !out.accepted.includes(k)) out.accepted.push(k);
  return out;
}
export const isDefaultErc = (s) => !s || (!Object.keys(s.types || {}).length && !Object.keys(s.matrix || {}).length && !(s.accepted || []).length);

export function setLevel(settings, a, b, level) {
  const s = cleanErc(settings), k = pairKey(a, b);
  if (!LEVELS.includes(level)) return s;
  if (level === (DEFAULT_MATRIX[k] || 'ok')) delete s.matrix[k]; else s.matrix[k] = level;
  return s;
}
export function setType(settings, key, type, def) {
  const s = cleanErc(settings);
  if (type === def || !TYPES.includes(type)) delete s.types[key]; else s.types[key] = type;
  return s;
}
export function setAccepted(settings, key, on) {
  const s = cleanErc(settings);
  s.accepted = s.accepted.filter((k) => k !== key);
  if (on) s.accepted.push(key);
  return s;
}

/** The type a pin has before anybody changes it: logic pins say in / out, an op-amp's too, the + end of a voltage source feeds power. */
export function defaultType(sym, pin) {
  if (pin.kind === 'nc') return 'nc';
  if (sym.type === 'OPAMP') return pin.id === 'out' ? 'out' : 'in';
  if ((sym.type === 'V' || sym.type === 'VAC' || sym.type === 'VPULSE') && pin.id === 'p') return 'power-out';
  if (pin.kind === 'in' || pin.kind === 'out' || pin.kind === 'io' || pin.kind === 'power-in' || pin.kind === 'power-out') return pin.kind;
  return 'passive';
}

const WIRING = new Set(['GND', 'JUNCTION']);
const tagOf = (s) => s.tag || s.type + '@' + Math.round(s.attrs?.x || 0) + ',' + Math.round(s.attrs?.y || 0);
const pinName = (p) => p.name || p.id;

function pinInfo(sym, pin, settings) {
  const tag = tagOf(sym), key = tag + '.' + pin.id, def = defaultType(sym, pin);
  return { ref: sym.id + '.' + pin.id, key, symId: sym.id, tag, pin: pinName(pin), def, type: settings.types[key] || def, optional: !!(pin.optional || PARTS[sym.type]?.pins.find((q) => q.id === pin.id)?.optional) };
}

export function ercPins(sch, settings) {
  const s = cleanErc(settings), out = [];
  for (const sym of sch.symbols) if (!WIRING.has(sym.type)) for (const pin of sym.pins) out.push(pinInfo(sym, pin, s));
  return out;
}

export function runErc(sch, settings) {
  const set = cleanErc(settings), rows = [];
  const built = buildNets(sch), info = new Map(ercPins(sch, set).map((p) => [p.ref, p]));
  const add = (rule, level, pins, extra = {}) => {
    const key = rule + ':' + pins.map((p) => p.key).sort().join('+') + (extra.types ? ':' + extra.types : '');
    rows.push({ key, rule, level, pins: pins.map((p) => ({ tag: p.tag, pin: p.pin, type: p.type, symId: p.symId })), symIds: [...new Set(pins.map((p) => p.symId))], vars: extra.vars || {}, types: extra.types || '' });
  };
  for (const net of built.nets) {
    const pins = net.pins.map((r) => info.get(r)).filter(Boolean);
    if (!pins.length) continue;
    const ground = net.names.some((n) => n === '0' || /^gnd$/i.test(n)) || net.pins.some((r) => sch.symbol(r.slice(0, r.lastIndexOf('.')))?.type === 'GND');
    const alone = net.pins.length === 1 && !net.labelled;
    if (alone) {
      const p = pins[0];
      if (p.type === 'nc' || p.optional) continue;
      if (p.type === 'in' || p.type === 'power-in') add('open-input', 'error', [p], { vars: { tag: p.tag, pin: p.pin } });
      else add('open-pin', 'warning', [p], { vars: { tag: p.tag, pin: p.pin } });
      continue;
    }
    // two pins of one net against the matrix; one finding per pair of types, naming every pin concerned
    const found = new Map();
    for (let i = 0; i < pins.length; i++) for (let j = i + 1; j < pins.length; j++) {
      const a = pins[i], b = pins[j];
      // the + end of a source wired to ground (a supply turned over, for a negative rail) is not two supplies fighting
      if (ground && a.type === 'power-out' && b.type === 'power-out') continue;
      const level = levelOf(a.type, b.type, set);
      if (level === 'ok') continue;
      const types = pairKey(a.type, b.type), f = found.get(types) || { level, pins: new Set() };
      f.pins.add(a); f.pins.add(b); found.set(types, f);
    }
    for (const [types, f] of found) { const list = [...f.pins]; add('conflict', f.level, list, { types, vars: { pins: list.map((p) => p.tag + '.' + p.pin).join(', ') } }); }
    // inputs that nothing drives: every pin on the net only listens (a resistor, a source or a named net can drive)
    if (!ground && !net.labelled && pins.every((p) => p.type === 'in') && pins.length === net.pins.filter((r) => info.has(r)).length) add('no-driver', 'warning', pins, { vars: { pins: pins.map((p) => p.tag + '.' + p.pin).join(', ') } });
  }
  const rank = { error: 0, warning: 1 };
  rows.sort((a, b) => rank[a.level] - rank[b.level] || a.key.localeCompare(b.key));
  const acc = new Set(set.accepted);
  const open = rows.filter((r) => !acc.has(r.key)), accepted = rows.filter((r) => acc.has(r.key));
  return { rows, open, accepted, counts: { error: open.filter((r) => r.level === 'error').length, warning: open.filter((r) => r.level === 'warning').length, accepted: accepted.length } };
}

/** The settings kept in a drawing (the add-on's data in the file). */
export const docErc = (doc) => cleanErc(doc?.meta?.addonData?.circuit?.[DATA_KEY]);
export function setDocErc(doc, settings, label = 'CRERC') {
  const s = cleanErc(settings), all = { ...(doc.meta.addonData || {}) }, mine = { ...(all.circuit || {}) };
  if (isDefaultErc(s)) delete mine[DATA_KEY]; else mine[DATA_KEY] = s;
  if (Object.keys(mine).length) all.circuit = mine; else delete all.circuit;
  const value = Object.keys(all).length ? all : undefined;
  if (doc.pending) doc.setMeta({ addonData: value }); else doc.change(label, () => doc.setMeta({ addonData: value }));
}
