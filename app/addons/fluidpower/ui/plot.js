/* SPDX-License-Identifier: Apache-2.0 */
/**
 * plot.js: a time plot in SVG for the Results palette (FX.760). No library.
 *   plot({ series: [{ x, y, label, color, dash }], tEnd, yLabel, unit: { k, label }, cursor, onCursor(t), height, events: [t] }) -> <svg>
 * Values are converted for display with unit.k (display = SI / k). A column of the picture shows the min and max of the samples that fall in it, so a narrow
 * peak is never lost. Pressing on the plot moves the cursor (a vertical line on every plot of the palette). Colours are fixed and the legend names each line.
 */
const NS = 'http://www.w3.org/2000/svg';
const sv = (name, attrs = {}, text = null) => { const n = document.createElementNS(NS, name); for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, String(v)); if (text !== null) n.textContent = text; return n; };
export const COLORS = ['#2f7ed8', '#d9534f', '#2e9e5b', '#b0489b', '#c58a00', '#17a2b8', '#7a5af8', '#6b7280'];
export const DASHES = ['', '6 3', '2 3', '8 3 2 3'];

export function niceTicks(lo, hi, n = 5) {
  if (!(hi > lo)) { const d = Math.abs(lo) || 1; lo -= d / 2; hi += d / 2; }
  const raw = (hi - lo) / n, mag = Math.pow(10, Math.floor(Math.log10(raw))), f = raw / mag, step = (f < 1.5 ? 1 : f < 3 ? 2 : f < 7 ? 5 : 10) * mag, out = [];
  for (let v = Math.ceil(lo / step) * step; v <= hi + step * 1e-9; v += step) out.push(Math.abs(v) < step * 1e-9 ? 0 : v);
  return out;
}
export const short = (v) => { if (!Number.isFinite(v)) return '-'; const a = Math.abs(v); if (a === 0) return '0'; return a >= 1e5 || a < 1e-3 ? v.toExponential(2).replace(/\.?0+e/, 'e').replace('e+', 'e') : String(Number(v.toPrecision(4))); };

export function plot(o) {
  const W = Math.max(220, Math.min(720, o.width || 300)), H = o.height || 150, L = 46, R = 8, T = 18, Bm = 22, pw = W - L - R, ph = H - T - Bm;
  const k = o.unit && o.unit.k ? o.unit.k : 1;
  const svg = sv('svg', { viewBox: `0 0 ${W} ${H}`, class: 'fp-chart', role: 'img', 'aria-label': o.yLabel || '' });
  const tEnd = o.tEnd > 0 ? o.tEnd : 1;
  let y0 = Infinity, y1 = -Infinity;
  for (const s of o.series) for (let i = 0; i < s.y.length; i++) { const v = s.y[i] / k; if (Number.isFinite(v)) { if (v < y0) y0 = v; if (v > y1) y1 = v; } }
  if (!Number.isFinite(y0)) { y0 = 0; y1 = 1; }
  if (y1 - y0 < 1e-12 * Math.max(1, Math.abs(y0))) { const d = Math.abs(y0) * 0.1 || 1; y0 -= d; y1 += d; } else { const p = (y1 - y0) * 0.06; y0 -= p; y1 += p; }
  const X = (t) => L + (t / tEnd) * pw, Y = (v) => T + ph - ((v - y0) / (y1 - y0)) * ph;
  svg.append(sv('rect', { x: L, y: T, width: pw, height: ph, fill: 'none', stroke: 'currentColor', 'stroke-opacity': 0.35 }));
  for (const v of niceTicks(0, tEnd, 5)) { const px = X(v); if (px < L - 0.5 || px > L + pw + 0.5) continue; svg.append(sv('line', { x1: px, y1: T, x2: px, y2: T + ph, stroke: 'currentColor', 'stroke-opacity': 0.12 })); svg.append(sv('text', { x: px, y: T + ph + 12, 'text-anchor': 'middle', 'font-size': 10, fill: 'currentColor' }, short(v))); }
  for (const v of niceTicks(y0, y1, 4)) { const py = Y(v); if (py < T - 0.5 || py > T + ph + 0.5) continue; svg.append(sv('line', { x1: L, y1: py, x2: L + pw, y2: py, stroke: 'currentColor', 'stroke-opacity': v === 0 ? 0.45 : 0.12 })); svg.append(sv('text', { x: L - 4, y: py + 3, 'text-anchor': 'end', 'font-size': 10, fill: 'currentColor' }, short(v))); }
  svg.append(sv('text', { x: L + pw, y: H - 2, 'text-anchor': 'end', 'font-size': 10, fill: 'currentColor' }, o.xLabel || 's'));
  if (o.yLabel) svg.append(sv('text', { x: 3, y: 11, 'font-size': 10, fill: 'currentColor', 'font-weight': 600 }, o.yLabel));
  const clip = 'fpclip' + Math.random().toString(36).slice(2, 8), defs = sv('defs'), cp = sv('clipPath', { id: clip });
  cp.append(sv('rect', { x: L, y: T, width: pw, height: ph })); defs.append(cp); svg.append(defs);
  const g = sv('g', { 'clip-path': `url(#${clip})` }); svg.append(g);
  for (const t of o.events || []) g.append(sv('line', { x1: X(t), y1: T + ph - 4, x2: X(t), y2: T + ph, stroke: 'currentColor', 'stroke-opacity': 0.5 }));
  o.series.forEach((s, si) => {
    const n = s.x.length;
    let d = '';
    if (n > 0) {
      const cols = Math.max(1, Math.floor(pw * 1.5));
      if (n <= cols * 2) { for (let i = 0; i < n; i++) { const v = s.y[i] / k; if (!Number.isFinite(v)) continue; d += (d ? 'L' : 'M') + X(s.x[i]).toFixed(1) + ' ' + Y(v).toFixed(1); } }
      else {   // min and max of every column, in time order
        let i = 0;
        for (let c = 0; c < cols; c++) {
          const tc1 = ((c + 1) / cols) * tEnd;
          let lo = Infinity, hi = -Infinity, lo_t = 0, hi_t = 0, first = NaN, last = NaN, any = false;
          while (i < n && (s.x[i] <= tc1 || c === cols - 1)) { const v = s.y[i] / k; if (Number.isFinite(v)) { if (!any) first = v; last = v; any = true; if (v < lo) { lo = v; lo_t = s.x[i]; } if (v > hi) { hi = v; hi_t = s.x[i]; } } i++; }
          if (!any) continue;
          const pts = lo_t <= hi_t ? [[lo_t, lo], [hi_t, hi]] : [[hi_t, hi], [lo_t, lo]];
          for (const [tt, vv] of pts) d += (d ? 'L' : 'M') + X(tt).toFixed(1) + ' ' + Y(vv).toFixed(1);
        }
      }
    }
    g.append(sv('path', { d, fill: 'none', stroke: s.color || COLORS[si % COLORS.length], 'stroke-width': 1.5, 'stroke-linejoin': 'round', ...(s.dash ? { 'stroke-dasharray': s.dash } : {}) }));
  });
  let cur = null;
  const setCursor = (t) => { if (!cur) { cur = sv('line', { y1: T, y2: T + ph, stroke: '#dc2626', 'stroke-width': 1 }); svg.append(cur); } cur.setAttribute('x1', X(t)); cur.setAttribute('x2', X(t)); };
  if (Number.isFinite(o.cursor)) setCursor(o.cursor);
  svg.setCursor = setCursor;
  const at = (ev) => { const r = svg.getBoundingClientRect(); const px = (ev.clientX - r.left) / r.width * W; return Math.max(0, Math.min(tEnd, ((px - L) / pw) * tEnd)); };
  let down = false;
  svg.addEventListener('pointerdown', (ev) => { down = true; try { svg.setPointerCapture(ev.pointerId); } catch { /* none */ } if (o.onCursor) o.onCursor(at(ev)); });
  svg.addEventListener('pointermove', (ev) => { if (down && o.onCursor) o.onCursor(at(ev)); });
  svg.addEventListener('pointerup', () => { down = false; });
  return svg;
}
