/* SPDX-License-Identifier: Apache-2.0 */
/* i18n-ignore-file: unit symbols (bar, L/min, lbf ft ...), not words */
/**
 * units.js: the units a person works in, and the SI the engine reads (FX.760). DOM-free.
 * The engine is SI throughout (lib/fluidpower/README.md): gauge pascals, m3/s, m3 per radian, rad/s. A person works in bar, L/min, cm3/rev, mm, rev/min.
 * Two systems: 'si' (bar, L/min, mm, kg ...) and 'us' (psi, gpm, in, lb ...). Conversion factors are exact definitions (the inch is 25.4 mm, the
 * pound 0.45359237 kg, the pound-force 4.4482216152605 N, the US gallon 231 in3) or derived from them; 1 bar = 1e5 Pa.
 *   toDisplay(spec, si, system)  -> number in the display unit
 *   toSI(spec, shown, system)    -> number in SI
 *   unitOf(spec, system)         -> { label, k }   (display = SI / k)
 * `spec` is a catalogue parameter ({ name, unit }); a few parameters get their own unit by name (ISO 6358 conductance).
 */
const IN = 0.0254, LB = 0.45359237, LBF = 4.4482216152605, GAL = 231 * IN ** 3, TAU = 2 * Math.PI;
const PSI = LBF / (IN * IN);
const T = {
  Pa: { si: ['bar', 1e5], us: ['psi', PSI] },
  m: { si: ['mm', 1e-3], us: ['in', IN] },
  m2: { si: ['mm2', 1e-6], us: ['in2', IN * IN] },
  m3: { si: ['L', 1e-3], us: ['gal', GAL] },
  'm3/s': { si: ['L/min', 1e-3 / 60], us: ['gpm', GAL / 60] },
  'm3/rad': { si: ['cm3/rev', 1e-6 / TAU], us: ['in3/rev', IN ** 3 / TAU] },
  'm3/(s Pa)': { si: ['L/(min bar)', 1e-3 / 60 / 1e5], us: ['gpm/psi', GAL / 60 / PSI] },
  'm3/(s Pa) or kg/(s Pa)': { si: ['m3/(s Pa)', 1], us: ['m3/(s Pa)', 1] },
  kg: { si: ['kg', 1], us: ['lb', LB] },
  N: { si: ['N', 1], us: ['lbf', LBF] },
  'N s/m': { si: ['N s/m', 1], us: ['lbf s/in', LBF / IN] },
  'N/m': { si: ['N/mm', 1000], us: ['lbf/in', LBF / IN] },
  'N m': { si: ['N m', 1], us: ['lbf ft', LBF * 0.3048] },
  'N m s': { si: ['N m s', 1], us: ['lbf ft s', LBF * 0.3048] },
  'kg m2': { si: ['kg m2', 1], us: ['lb ft2', LB * 0.3048 ** 2] },
  'rad/s': { si: ['rev/min', TAU / 60], us: ['rev/min', TAU / 60] },
  s: { si: ['s', 1], us: ['s', 1] },
};
/** by parameter name where the unit string alone is not what a person reads (ISO 6358 sonic conductance C: dm3/(s bar) = 1e-8 m3/(s Pa), as the catalogue says) */
const BY_NAME = { C: { si: ['dm3/(s bar)', 1e-8], us: ['dm3/(s bar)', 1e-8] }, freeC: { si: ['dm3/(s bar)', 1e-8], us: ['dm3/(s bar)', 1e-8] }, exhC: { si: ['dm3/(s bar)', 1e-8], us: ['dm3/(s bar)', 1e-8] } };
export const SYSTEMS = ['si', 'us'];
export function unitOf(spec, system = 'si') {
  const sys = system === 'us' ? 'us' : 'si';
  const row = BY_NAME[spec.name] || T[spec.unit];
  if (row) { const [label, k] = row[sys]; return { label, k }; }
  return { label: spec.unit === '1' ? '' : String(spec.unit || ''), k: 1 };
}
export const toDisplay = (spec, si, system) => si / unitOf(spec, system).k;
export const toSI = (spec, shown, system) => shown * unitOf(spec, system).k;
/** A number as text: 6 significant digits, no trailing zeros, no exponent for ordinary sizes. */
export function fmt(v) {
  if (!Number.isFinite(v)) return String(v);
  if (v === 0) return '0';
  const a = Math.abs(v);
  return String(Number((a >= 1e7 || a < 1e-4 ? v.toExponential(5) : v.toPrecision(6))));
}
/** Parse what a person typed: a number with an optional exponent; a comma is a decimal point. null when it is not one. */
export function parseNumber(s) {
  const x = String(s ?? '').trim().replace(',', '.');
  if (!/^[+-]?(\d+\.?\d*|\.\d+)(e[+-]?\d+)?$/i.test(x)) return null;
  const v = Number(x);
  return Number.isFinite(v) ? v : null;
}
/** The unit a signal (a result series) is shown in: pressure in bar / psi, flow in L/min / gpm, position in mm / in, speed in mm/s or in/s, force in N / lbf, speed of a motor in rev/min. */
export function seriesUnit(unit, system = 'si') {
  const sys = system === 'us' ? 'us' : 'si';
  const row = { Pa: T.Pa, 'm3/s': T['m3/s'], m: T.m, N: T.N, 'rad/s': T['rad/s'], 'N m': T['N m'], m3: T.m3 }[unit];
  if (row) { const [label, k] = row[sys]; return { label, k }; }
  if (unit === 'm/s') return sys === 'us' ? { label: 'in/s', k: IN } : { label: 'mm/s', k: 1e-3 };
  if (unit === 'kg/s') return { label: 'g/s', k: 1e-3 };
  return { label: unit === '1' ? '' : unit || '', k: 1 };
}
