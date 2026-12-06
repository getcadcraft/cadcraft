/* SPDX-License-Identifier: Apache-2.0 */
/**
 * htmlpage.js (MW.49): a drawing as ONE web page that opens offline in any browser: the plotted sheet as inline SVG with each
 * layer in its own <g data-layer>, a style block, the data for measuring as a JSON block, and the viewer script
 * (htmlpage-viewer.js) as text. Nothing is fetched. No DOM: runs in Node (test-htmlpage.mjs) and in the page.
 *
 * Safety: nothing from the drawing is ever joined into script or into an attribute here. Layer names, text and the drawing name
 * reach the page as escaped SVG text (plot.js toSvg escapes them), or inside the JSON block (every `<` written as <, so
 * `</script>` can never end it), and the viewer writes them with textContent.
 */
import { toSvg, flatList } from './plot.js';
import { nOf } from './sheets.js';
import { VIEWER_SOURCE } from './htmlpage-viewer.js';
import { escXml as xml } from './util.js';

export const SNAP_CAP = 200000;

/** The first tag of the head. */
export const CSP = "default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; img-src data:";

/** English words, for Node and for a caller that passes none (the app passes its own, through the language system). */
export const DEFAULT_LABELS = {
  fit: 'Fit', zoomIn: 'Zoom in', zoomOut: 'Zoom out', measure: 'Measure', layers: 'Layers', all: 'All', none: 'None',   // i18n-ignore: fallback English for Node and callers with no words; the app passes plot.html.* in the page's language
  pickFirst: 'Click the first point', pickSecond: 'Click the second point', distance: 'Distance {d} {u}   dx {dx}   dy {dy}',   // i18n-ignore: fallback English, as above
  units: 'Units: {u}', scale: 'Scale {s}', mixed: 'Viewports differ in scale: distances use the first one',   // i18n-ignore: fallback English, as above
  pictures: '{n} picture(s) left out', cap: 'Measuring snaps to the first {n} points only', made: 'Made with CadCraft',   // i18n-ignore: fallback English, as above
};

const STYLE = `html,body{margin:0;height:100%;font:14px system-ui,sans-serif;color:#222;background:#e8e8e8}
body{display:flex;flex-direction:column}
#cc-bar{display:flex;gap:6px;align-items:center;padding:6px 8px;background:#f6f6f6;border-bottom:1px solid #bbb;flex-wrap:wrap}
#cc-bar button,#cc-layers button{font:inherit;padding:4px 10px;border:1px solid #888;border-radius:4px;background:#fff;cursor:pointer}
#cc-bar button[aria-pressed=true]{background:#cde;border-color:#357}
#cc-read{margin-left:8px;min-height:1.2em}
#cc-main{flex:1;display:flex;min-height:0}
#cc-stage{flex:1;position:relative;overflow:hidden;touch-action:none;cursor:grab;min-width:0}
#cc-stage.measuring{cursor:crosshair}
#cc-svg{display:block;width:100%;height:100%;user-select:none}
#cc-svg path{vector-effect:non-scaling-stroke}
#cc-svg .ov{fill:none;stroke:#d00;stroke-width:1.5px;vector-effect:non-scaling-stroke}
#cc-svg .ov.snap{stroke:#090}
#cc-layers{width:220px;overflow:auto;padding:6px 8px;background:#f6f6f6;border-left:1px solid #bbb}
#cc-layers h2{font-size:14px;margin:0 0 6px}
#cc-layers ul{list-style:none;margin:6px 0 0;padding:0}
#cc-layers li{padding:2px 0;word-break:break-word}
#cc-foot{padding:4px 8px;background:#f6f6f6;border-top:1px solid #bbb;font-size:12px}
button:focus-visible,input:focus-visible{outline:2px solid #05c;outline-offset:1px}
@media(max-width:600px){#cc-layers{width:120px}}`;

const r6 = (v) => Math.round(v * 1e6) / 1e6 || 0;   // a number (not text), 6 decimals, never -0
const inClip = (clip, x, y) => {   // a point inside a viewport's outline (even-odd)
  let inside = false;
  for (let i = 0, j = clip.length - 1; i < clip.length; j = i++) {
    const a = clip[i], b = clip[j];
    if ((a.y > y) !== (b.y > y) && x < ((b.x - a.x) * (y - a.y)) / (b.y - a.y) + a.x) inside = !inside;
  }
  return inside;
};

/**
 * The points a measure can snap to: line and arc ends, arc centres, the corners of filled areas, points. In the page's SVG
 * units (mm, y down). → { pts: flat [x, y, layerIndex, …], layers: [names], capped, total }
 */
export function snapPoints(list, cap = SNAP_CAP) {
  list = flatList(list);
  const layers = [], index = new Map();
  const lay = (n) => { let i = index.get(n); if (i == null) { i = layers.length; index.set(n, i); layers.push(n); } return i; };
  const pts = [], seen = new Set();
  let capped = false, total = 0;
  for (const v of list.views) {
    const clip = v.clip && v.clip.length >= 3 ? v.clip : null;
    const add = (x, y, layer) => {
      if (!Number.isFinite(x) || !Number.isFinite(y)) return;
      if (clip && !inClip(clip, x, y)) return;
      const key = r6(x) + ',' + r6(y) + ',' + layer;
      if (seen.has(key)) return;
      seen.add(key); total++;
      if (pts.length / 3 >= cap) { capped = true; return; }
      pts.push(r6(x), r6(list.h - y), layer);
    };
    for (const f of v.fills) { const li = lay(f.layer); for (const l of f.loops) for (let i = 0; i + 1 < l.length; i += 2) add(l[i], l[i + 1], li); }
    for (const s of v.strokes) {
      const li = lay(s.layer);
      for (const q of s.prims) {
        if (q.k === 'L') { add(q.x1, q.y1, li); add(q.x2, q.y2, li); }
        else {
          add(q.cx + q.r * Math.cos(q.a0), q.cy + q.r * Math.sin(q.a0), li); add(q.cx + q.r * Math.cos(q.a1), q.cy + q.r * Math.sin(q.a1), li); add(q.cx, q.cy, li);
        }
      }
    }
    for (const p of v.points) add(p.x, p.y, lay(p.layer));
  }
  return { pts, layers, capped, total };
}

/** Paper millimetres per drawing unit, for reading a distance in the drawing's units. A model plot: the plot's scale; a sheet:
 *  the first viewport's (`mixed` when the viewports differ). → { mmPerUnit, label, mixed } */
export function drawingScale(doc, sheet) {
  if (sheet?.scale?.s > 0) return { mmPerUnit: sheet.scale.s, label: sheet.scale.label, mixed: false };
  const ss = (sheet?.views || []).filter((v) => v.clip && v.m).map((v) => Math.hypot(v.m[0], v.m[1])).filter((s) => s > 0);
  if (!ss.length) return { mmPerUnit: 1, label: '1:1', mixed: false };
  const n = nOf(doc, 'mm', ss[0]);
  const label = n >= 1 ? '1:' + +n.toPrecision(6) : +(1 / n).toPrecision(6) + ':1';
  return { mmPerUnit: ss[0], label, mixed: ss.some((s) => Math.abs(s - ss[0]) > ss[0] * 1e-6) };
}

const json = (o) => JSON.stringify(o).replace(/</g, '\\u003c').replace(/[\u2028\u2029]/g, (c) => '\\u' + c.charCodeAt(0).toString(16));
const baseName = (s) => String(s ?? '').split(/[\\/]/).pop();

/**
 * The page. list: plot.js displayList (a sheet). opts: name (drawing name), date ('2026-12-04'), units (words: "Millimeters"),
 * mmPerUnit, scale (words, "1:50"), mixed, pen, font, lang, labels (the viewer's words).
 * → { text, report: { layers, snapPoints, capped, pictures, texts } }
 */
export function toHtmlPage(list, { name = 'Drawing1', date = '', units = '', mmPerUnit = 1, scale = '', mixed = false, pen = 0.25, font, lang = 'en', labels = {}, cap = SNAP_CAP } = {}) {
  const dn = baseName(name) || 'Drawing1';
  const svg = toSvg(list, { pen, title: dn, ...(font ? { font } : {}), byLayer: true });
  const sp = snapPoints(list, cap);
  // the SVG for inline use: no XML prolog, no namespace URL (HTML knows it), sized by the page
  const body = svg.text.replace(/^<\?xml[^\n]*\n/, '').replace(/^<svg [^>]*>/, `<svg id="cc-svg" viewBox="0 0 ${+list.w.toFixed(4)} ${+list.h.toFixed(4)}" preserveAspectRatio="xMidYMid meet" role="img" aria-label="${xml(dn)}">`);
  const layerNames = sp.layers.slice();
  for (const m of body.matchAll(/<g data-layer="([^"]*)">/g)) { /* names with geometry but no snap point still get a tick */
    const n = m[1].replace(/&quot;/g, '"').replace(/&gt;/g, '>').replace(/&lt;/g, '<').replace(/&amp;/g, '&');
    if (!layerNames.includes(n)) layerNames.push(n);
  }
  const safeLang = /^[a-z]{2,3}(-[A-Za-z0-9]{2,8})*$/.test(lang) ? lang : 'en';
  const data = {
    v: 1, name: dn, date: String(date), units: String(units), scale: String(scale), mixed: !!mixed, mmPerUnit,
    sheet: { w: +list.w.toFixed(4), h: +list.h.toFixed(4) }, layers: layerNames, snap: sp.pts, snapN: sp.pts.length / 3, snapCap: sp.capped,
    leftOut: { pictures: svg.report.pictures }, labels: { ...DEFAULT_LABELS, ...labels },
  };
  const text = `<!DOCTYPE html>
<html lang="${safeLang}">
<head>
<meta http-equiv="Content-Security-Policy" content="${CSP}">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${xml(dn)}</title>
<style>${STYLE}</style>
</head>
<body>
<div id="cc-bar" role="toolbar"><span id="cc-read" role="status" aria-live="polite"></span></div>
<div id="cc-main">
<div id="cc-stage">
${body.replace(/<\/svg>\s*$/, '<g id="cc-over"></g>\n</svg>')}</div>
<aside id="cc-layers"></aside>
</div>
<div id="cc-foot"></div>
<script type="application/json" id="cc-data">${json(data)}</script>
<script>${VIEWER_SOURCE}</script>
</body>
</html>
`;
  return { text, report: { layers: layerNames.length, snapPoints: sp.pts.length / 3, capped: sp.capped, pictures: svg.report.pictures, texts: svg.report.texts } };
}
