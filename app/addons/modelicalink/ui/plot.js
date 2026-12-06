/* SPDX-License-Identifier: Apache-2.0 */
/**
 * plot.js: a small time plot in SVG for the plain results view of a Modelica model of the person's own (FX.761). No library.
 *   plot({ series: [{ x, y, color }], width, height, yLabel }) -> <svg>
 */
const NS = 'http://www.w3.org/2000/svg';
const sv = (name, attrs = {}, text = null) => { const n = document.createElementNS(NS, name); for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, String(v)); if (text !== null) n.textContent = text; return n; };
export const COLORS = ['#2f7ed8', '#d9534f', '#2e9e5b', '#b0489b', '#c58a00', '#17a2b8'];
export const short = (v) => { if (!Number.isFinite(v)) return '-'; const a = Math.abs(v); if (a === 0) return '0'; return a >= 1e5 || a < 1e-3 ? v.toExponential(2).replace(/\.?0+e/, 'e').replace('e+', 'e') : String(Number(v.toPrecision(4))); };
function ticks(lo, hi, n) {
  if (!(hi > lo)) { const d = Math.abs(lo) || 1; lo -= d / 2; hi += d / 2; }
  const raw = (hi - lo) / n, mag = Math.pow(10, Math.floor(Math.log10(raw))), f = raw / mag, step = (f < 1.5 ? 1 : f < 3 ? 2 : f < 7 ? 5 : 10) * mag, out = [];
  for (let v = Math.ceil(lo / step) * step; v <= hi + step * 1e-9; v += step) out.push(Math.abs(v) < step * 1e-9 ? 0 : v);
  return out;
}
export function plot(o) {
  const W = Math.max(220, Math.min(720, o.width || 300)), H = o.height || 160, L = 46, R = 8, T = 16, B = 22, pw = W - L - R, ph = H - T - B;
  const svg = sv('svg', { viewBox: `0 0 ${W} ${H}`, class: 'ml-chart', role: 'img', 'aria-label': o.yLabel || '' });
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  for (const s of o.series) for (let i = 0; i < s.y.length; i++) { const x = s.x[i], v = s.y[i]; if (Number.isFinite(x) && Number.isFinite(v)) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (v < y0) y0 = v; if (v > y1) y1 = v; } }
  if (!Number.isFinite(x0)) { x0 = 0; x1 = 1; y0 = 0; y1 = 1; }
  if (!(x1 > x0)) x1 = x0 + 1;
  if (y1 - y0 < 1e-12 * Math.max(1, Math.abs(y0))) { const d = Math.abs(y0) * 0.1 || 1; y0 -= d; y1 += d; } else { const p = (y1 - y0) * 0.06; y0 -= p; y1 += p; }
  const X = (t) => L + ((t - x0) / (x1 - x0)) * pw, Y = (v) => T + ph - ((v - y0) / (y1 - y0)) * ph;
  svg.append(sv('rect', { x: L, y: T, width: pw, height: ph, fill: 'none', stroke: 'currentColor', 'stroke-opacity': 0.35 }));
  for (const v of ticks(x0, x1, 5)) { const px = X(v); if (px < L - 0.5 || px > L + pw + 0.5) continue; svg.append(sv('line', { x1: px, y1: T, x2: px, y2: T + ph, stroke: 'currentColor', 'stroke-opacity': 0.12 }), sv('text', { x: px, y: T + ph + 12, 'text-anchor': 'middle', 'font-size': 10, fill: 'currentColor' }, short(v))); }
  for (const v of ticks(y0, y1, 4)) { const py = Y(v); if (py < T - 0.5 || py > T + ph + 0.5) continue; svg.append(sv('line', { x1: L, y1: py, x2: L + pw, y2: py, stroke: 'currentColor', 'stroke-opacity': 0.12 }), sv('text', { x: L - 4, y: py + 3, 'text-anchor': 'end', 'font-size': 10, fill: 'currentColor' }, short(v))); }
  svg.append(sv('text', { x: L + pw, y: H - 2, 'text-anchor': 'end', 'font-size': 10, fill: 'currentColor' }, o.xLabel || 's'));
  if (o.yLabel) svg.append(sv('text', { x: 3, y: 11, 'font-size': 10, fill: 'currentColor', 'font-weight': 600 }, o.yLabel));
  o.series.forEach((s, si) => {
    const n = s.x.length, step = Math.max(1, Math.floor(n / (pw * 2)));   // thin a long series; a jump keeps its two samples because every sample of a short one is drawn
    let d = '';
    for (let i = 0; i < n; i += step) { const v = s.y[i]; if (!Number.isFinite(v)) continue; d += (d ? 'L' : 'M') + X(s.x[i]).toFixed(1) + ' ' + Y(v).toFixed(1); }
    svg.append(sv('path', { d, fill: 'none', stroke: s.color || COLORS[si % COLORS.length], 'stroke-width': 1.5, 'stroke-linejoin': 'round' }));
  });
  return svg;
}
