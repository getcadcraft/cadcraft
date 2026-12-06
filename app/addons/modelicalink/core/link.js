/* SPDX-License-Identifier: Apache-2.0 */
/**
 * link.js: the DOM-free glue of the OpenModelica link (FX.761). Everything here runs in Node as well as in the page, so bin/test-modelicalink.mjs proves it.
 *
 *   saveModelica(circuit, { name })            -> { ok, text, fileName, problems, map }       the diagram as one self-contained .mo (toModelica)
 *   readResultFile(fileName, bytes, map)       -> { ok, kind: 'csv' | 'mat', result, problems } a result file from a run the person made in their own OpenModelica
 *   differences(ours, other, { win, top })     -> { rows, skipped, common, onlyOurs[], onlyOther[] } the largest difference per series, biggest first
 *   defaultKeys(circuit, result)               -> the series keys to show first (cylinder positions, motor speeds, a few net pressures)
 *   modelVariables(result)                     -> [{ key, last, min, max }] for the plain results view of a person's own model
 *   problemLines(list)                         -> [{ severity, text }] errors first
 * `ours` and `other` are result shapes: { t[], series{}, units{}, events[] } (typed arrays or plain arrays).
 */
import { toModelica } from '../lib/fluidpower/modelica-out.js';
import { readResultCsv, readResultMat } from '../lib/fluidpower/om-results.js';

const NAME_OK = /^[A-Za-z_][A-Za-z0-9_]{0,63}$/;
export const DEFAULT_NAME = 'FluidPowerCircuit';
/** samples within this many seconds of one of our events are left out of the comparison: the engine stores one sample before and one after a jump, OpenModelica its own pair */
export const EVENT_WINDOW = 3e-3;

export function saveModelica(circuit, { name = DEFAULT_NAME } = {}) {
  const nm = String(name || DEFAULT_NAME).trim() || DEFAULT_NAME;
  const w = toModelica(circuit, { name: nm });
  return { ok: !!w.ok, text: w.text || '', fileName: nm + '.mo', problems: w.problems || [], map: w.map || null, nameOk: NAME_OK.test(nm) };
}

const isMat = (name, bytes) => /\.mat$/i.test(String(name || '')) || (bytes instanceof Uint8Array && bytes.length > 20 && bytes.subarray(0, 64).includes(0) && !/\.csv$/i.test(String(name || '')));
export function readResultFile(fileName, bytes, map = null) {
  const data = bytes instanceof Uint8Array ? bytes : typeof bytes === 'string' ? new TextEncoder().encode(bytes) : new Uint8Array(bytes || []);
  const kind = isMat(fileName, data) ? 'mat' : 'csv';
  const result = kind === 'mat' ? readResultMat(data, map) : readResultCsv(data, map);
  return { ok: !!result.ok, kind, result, problems: result.problems || [] };
}

const arr = (a) => (a instanceof Float64Array || Array.isArray(a) ? a : Array.from(a || []));
/** the last index with t[i] <= tq */
function lastAtOrBefore(T, tq) {
  let lo = 0, hi = T.length - 1;
  if (!T.length) return -1;
  if (tq >= T[hi]) return hi;
  if (tq < T[0]) return 0;
  while (hi - lo > 1) { const m = (lo + hi) >> 1; if (T[m] <= tq) lo = m; else hi = m; }
  return lo;
}
function at(T, Y, tq) {
  const i = lastAtOrBefore(T, tq);
  if (i < 0) return NaN;
  if (i >= T.length - 1 || T[i + 1] === T[i]) return Y[i];
  return Y[i] + (Y[i + 1] - Y[i]) * (tq - T[i]) / (T[i + 1] - T[i]);
}

/**
 * The largest difference per series between two results of the same circuit: our own engine (`ours`, interpolated) and OpenModelica (`other`, at its own sample times).
 * The difference is in the unit of the series; `rel` is that difference over the full scale of OUR series (its largest absolute value), the same measure the
 * modelica lane used for its cross-check (docs/fluid-power/modelica.md). Samples within `win` seconds of an event of ours are left out.
 */
export function differences(ours, other, { win = EVENT_WINDOW, top = 0 } = {}) {
  const To = arr(ours.t), Tx = arr(other.t);
  const ev = (ours.events || []).map((e) => e.t).sort((a, b) => a - b);
  const nearEvent = (t) => { let lo = 0, hi = ev.length - 1; while (lo <= hi) { const m = (lo + hi) >> 1; if (ev[m] < t - win) lo = m + 1; else if (ev[m] > t + win) hi = m - 1; else return true; } return false; };
  const keep = [];
  let skipped = 0;
  for (let i = 0; i < Tx.length; i++) { if (nearEvent(Tx[i])) skipped++; else keep.push(i); }
  const common = [], onlyOurs = [], onlyOther = [];
  for (const k of Object.keys(ours.series)) (other.series[k] ? common : onlyOurs).push(k);
  for (const k of Object.keys(other.series)) if (!ours.series[k]) onlyOther.push(k);
  const rows = [];
  for (const k of common) {
    const A = arr(ours.series[k]), B = arr(other.series[k]);
    let scale = 0; for (const v of A) if (Number.isFinite(v)) scale = Math.max(scale, Math.abs(v));
    let mx = 0, tAt = 0, n = 0;
    for (const i of keep) {
      if (i >= B.length || !Number.isFinite(B[i])) continue;
      const d = Math.abs(at(To, A, Tx[i]) - B[i]);
      if (Number.isFinite(d)) { n++; if (d > mx) { mx = d; tAt = Tx[i]; } }
    }
    rows.push({ key: k, unit: (ours.units && ours.units[k]) || (other.units && other.units[k]) || '', scale, abs: mx, rel: mx / (scale || 1), at: tAt, n });
  }
  rows.sort((a, b) => b.rel - a.rel);
  return { rows: top > 0 ? rows.slice(0, top) : rows, skipped, common, onlyOurs, onlyOther, win };
}

/** the series to show first for a circuit: cylinder positions, motor speeds, then the pressure at up to three nets that have a result */
export function defaultKeys(circuit, result) {
  const has = (k) => !!(result && result.series && result.series[k]);
  const keys = [];
  for (const p of (circuit && circuit.parts) || []) {
    if (/^cylinder/.test(p.type) && has(p.id + '.x')) keys.push(p.id + '.x');
    if (p.type === 'motor' && has(p.id + '.w')) keys.push(p.id + '.w');
  }
  const skip = new Set(['tank', 'exhaust', 'primemover']);
  const type = (ref) => { const p = ((circuit && circuit.parts) || []).find((q) => q.id === ref.split('.')[0]); return p ? p.type : ''; };
  let n = 0;
  for (const net of (circuit && circuit.nets) || []) { if (n >= 3) break; if (has(net.id + '.p') && net.ports.some((r) => !skip.has(type(r)))) { keys.push(net.id + '.p'); n++; } }
  if (!keys.length && result && result.series) keys.push(...Object.keys(result.series).slice(0, 4));
  return keys;
}

/** the variables of a result of a person's own model: last, lowest and highest value (the plain results view) */
export function modelVariables(result) {
  const out = [];
  for (const [key, col] of Object.entries((result && result.series) || {})) {
    let mn = Infinity, mxv = -Infinity;
    for (let i = 0; i < col.length; i++) { const v = col[i]; if (Number.isFinite(v)) { if (v < mn) mn = v; if (v > mxv) mxv = v; } }
    out.push({ key, last: col.length ? col[col.length - 1] : NaN, min: mn, max: mxv });
  }
  return out;
}

export function problemLines(list) {
  const rank = { error: 0, warning: 1, info: 2 };
  return (list || []).map((p) => ({ severity: p.severity || 'error', text: String(p.text || p.code || '') })).sort((a, b) => (rank[a.severity] ?? 3) - (rank[b.severity] ?? 3));
}
