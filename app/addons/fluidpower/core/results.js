/* SPDX-License-Identifier: Apache-2.0 */
/**
 * results.js: the data side of the Results palette (FX.760). DOM-free.
 * A result is what lib/fluidpower solve.js returns: { ok, t[], series: { "C1.x": [...] }, units, events: [{ t, part, what }], problems, stats }.
 * The add-on keeps results in a list: ours from the page's own engine, and any other put there with showResult (the OpenModelica link does this),
 * each labelled with its source. Plots draw every selected series of every result in the list (ours solid, the others dashed).
 *   makeResult(raw, { id, label, source })   -> a result with Float64Array columns, its label and source
 *   valueAt(res, key, t)                     -> the series value at time t (linear between samples; the sample after an event for a step)
 *   describeSeries(key, unit, circuit, t)    -> { key, group, label, unit, part, quantity }
 *   groupOf(unit)                            -> 'pressure' | 'flow' | 'position' | 'speed' | 'force' | 'rotation' | 'torque' | 'volume' | 'signal'
 *   toCsv(results, { system })               -> text (SI, one time column per result when the times differ)
 *   defaultSeries(res, circuit)              -> the keys shown at first
 *   exportResult(res)                        -> a plain copy of a result for another add-on or a page script: arrays, not typed arrays (FX.788)
 */
import { seriesUnit } from './units.js';

export const GROUPS = ['position', 'speed', 'force', 'pressure', 'flow', 'rotation', 'torque', 'volume', 'signal'];
export const groupOf = (unit) => ({ Pa: 'pressure', 'm3/s': 'flow', 'kg/s': 'flow', m: 'position', 'm/s': 'speed', N: 'force', 'rad/s': 'rotation', 'N m': 'torque', m3: 'volume' }[unit] || 'signal');

export function makeResult(raw, { id = 'ours', label = '', source = '' } = {}) {
  const f = (a) => (a instanceof Float64Array ? a : Float64Array.from(a || []));
  const series = {};
  for (const [k, v] of Object.entries(raw.series || {})) series[k] = f(v);
  return { id, label, source, ok: !!raw.ok, t: f(raw.t), series, units: { ...(raw.units || {}) }, events: (raw.events || []).map((e) => ({ t: +e.t, part: String(e.part), what: String(e.what) })), problems: raw.problems || [], stats: raw.stats || {} };
}
/**
 * What ccFluidPower.results() hands out for each result in the list (FX.788): the label, source and state, and the data itself as plain arrays
 * (t, series, units, events, problems, stats). A copy: changing it changes nothing in the palette. `ms` and `stale` are ours only (a result from elsewhere has none).
 */
export function exportResult(res) {
  const series = {};
  for (const [k, v] of Object.entries(res.series || {})) series[k] = Array.from(v);
  return { id: res.id, label: res.label, source: res.source, ok: !!res.ok, stale: !!res.stale, ms: res.ms ?? null, t: Array.from(res.t || []), series, units: { ...(res.units || {}) }, events: (res.events || []).map((e) => ({ ...e })), problems: (res.problems || []).map((p) => ({ ...p })), stats: { ...(res.stats || {}) } };
}
/** the index of the last sample at or before t (the samples are non-decreasing in time; an event stores two samples at one time) */
function lastAtOrBefore(T, t) {
  let lo = 0, hi = T.length - 1;
  if (!T.length) return -1;
  if (t >= T[hi]) return hi;
  if (t < T[0]) return 0;
  while (hi - lo > 1) { const m = (lo + hi) >> 1; if (T[m] <= t) lo = m; else hi = m; }
  return lo;
}
export function valueAt(res, key, t) {
  const y = res.series[key], T = res.t;
  if (!y || !T.length) return NaN;
  const i = lastAtOrBefore(T, t);
  if (i < 0) return NaN;
  if (i >= T.length - 1 || T[i + 1] === T[i]) return y[i];
  return y[i] + (y[i + 1] - y[i]) * (t - T[i]) / (T[i + 1] - T[i]);
}
export const tEndOf = (res) => (res.t.length ? res.t[res.t.length - 1] : 0);

/** a series key "<owner>.<name>" -> what it is, for the series list and the plot legend. `t` is the add-on's text function. */
export function describeSeries(key, unit, circuit, t) {
  const i = key.indexOf('.'), owner = key.slice(0, i), name = key.slice(i + 1);
  const part = circuit && circuit.parts.find((p) => p.id === owner);
  const net = circuit && circuit.nets.find((n) => n.id === owner);
  const nm = name.startsWith('q') && name.length === 3 ? 'qpath' : name;
  const q0 = t('fluidpower.series.' + nm, { path: name.slice(1) }), quantity = q0 === 'fluidpower.series.' + nm ? name : q0;
  let where = owner;
  if (net) where = owner + ' (' + net.ports.slice(0, 3).join(', ') + (net.ports.length > 3 ? ', ...' : '') + ')';
  return { key, group: groupOf(unit), label: quantity + ' ' + where, unit, owner, part: part ? part.id : null, net: net ? net.id : null, quantity, where };
}
/** the quantity's name for a path series: "qPA" -> "P to A" */
export const pathWords = (name, t) => t('fluidpower.series.qpath', { path: name.slice(1) });

export function defaultSeries(res, circuit) {
  const keys = [];
  for (const p of circuit.parts) {
    if (p.type.startsWith('cylinder') && res.series[p.id + '.x']) keys.push(p.id + '.x');
    if (p.type === 'motor' && res.series[p.id + '.w']) keys.push(p.id + '.w');
  }
  // pressure at the nets that join a pump or air supply, a cylinder port or a gauge, at most four, supply first
  const rank = (n) => (n.ports.some((r) => /^(PU|AS)/.test(r) || /\.P$/.test(r) && circuit.parts.find((p) => p.id === r.split('.')[0])?.type === 'pump') ? 0 : n.ports.some((r) => circuit.parts.find((p) => p.id === r.split('.')[0])?.type.startsWith('cylinder')) ? 1 : 2);
  const nets = circuit.nets.filter((n) => res.series[n.id + '.p'] && n.ports.some((r) => { const ty = circuit.parts.find((p) => p.id === r.split('.')[0])?.type; return ty && !['tank', 'exhaust', 'primemover'].includes(ty); }) && !n.ports.every((r) => circuit.parts.find((p) => p.id === r.split('.')[0])?.type === 'primemover'));
  nets.sort((a, b) => rank(a) - rank(b));
  for (const n of nets.slice(0, 4)) keys.push(n.id + '.p');
  return keys;
}

const num = (v) => (Number.isFinite(v) ? String(Number(v.toPrecision(10))) : '');
/** CSV of one or more results in SI: a time column then every series (a second result's columns are labelled with its source). */
export function toCsv(results, { keys = null, unitsLabel = true } = {}) {
  const lines = [];
  const head = [], cols = [];
  results.forEach((res, ri) => {
    const tag = results.length > 1 ? ' [' + (res.label || res.source || res.id) + ']' : '';
    head.push('time' + (unitsLabel ? ' (s)' : '') + tag);
    cols.push(res.t);
    for (const k of (keys || Object.keys(res.series)).filter((x) => res.series[x])) { head.push(k + (unitsLabel && res.units[k] && res.units[k] !== '1' ? ' (' + res.units[k] + ')' : '') + tag); cols.push(res.series[k]); }
  });
  lines.push(head.map((h) => (/[",\n]/.test(h) ? '"' + h.replace(/"/g, '""') + '"' : h)).join(','));
  const rows = Math.max(0, ...cols.map((c) => c.length));
  for (let i = 0; i < rows; i++) lines.push(cols.map((c) => (i < c.length ? num(c[i]) : '')).join(','));
  return lines.join('\n') + '\n';
}
/** an "events" CSV (time, part, what) */
export const eventsCsv = (res) => 'time (s),part,what\n' + res.events.map((e) => num(e.t) + ',' + e.part + ',"' + e.what.replace(/"/g, '""') + '"').join('\n') + '\n';
export { seriesUnit };
