/* SPDX-License-Identifier: Apache-2.0 */
/**
 * laser-text.js — a drawing's text as paths the laser can burn (MW.383), through CadCraft's own text code: the walk that draws
 * the screen and the plot gives stroke (SHX) letters as lines; letters of a typeface are taken as outlines from the style's
 * TrueType file, or from Liberation Sans, the plot's own font (the way a DWF with text as geometry does it).
 *
 *   textShapes(doc, onReady) → shapes(entry, words)   (entry from laser-cad.js textEntities) → [{ layer, loops, closed }] in millimetres | null while a font loads
 *     (onReady is called when it has)
 */
import { walk } from './walk.js';
import { textLayout, lineLeft, FONT_EM, STACK_SCALE } from './geom.js';
import { SUBST } from './font.js';
import { glyphOutline } from './dwf.js';
import { plotFont } from './plot.js';
import { loadStyleFont, wantOf } from './pdf-textfont.js';
import { chainPrims } from './laser-cad.js';
import { mmPerDrawingUnit } from './units.js';

const TOL = 0.01;   // mm: how far a letter's curve may lie from its chords
const SLANT = 0.2126;   // an italic face that is not there: the same lean the DWF writer uses

/** One TrueType contour [[x, y, onCurve]] through T (font units → drawing units) → [{ x, y }], curves in chords within `tol`. */
function contourPoints(contour, T, tol) {
  const n = contour.length;
  if (n < 2) return [];
  const pts = contour.map(([x, y, on]) => ({ ...T(x, y), on }));
  const mid = (a, b) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, on: 1 });
  let start = pts.findIndex((q) => q.on);
  const seq = [];
  if (start < 0) { seq.push(mid(pts[0], pts[1])); start = 1; }
  for (let i = 0; i < n; i++) seq.push(pts[(start + i) % n]);
  const out = [{ x: seq[0].x, y: seq[0].y }];
  let cur = seq[0];
  const quad = (c, e) => {
    const bend = Math.hypot(cur.x - 2 * c.x + e.x, cur.y - 2 * c.y + e.y) / 4;
    const m = Math.max(1, Math.min(64, Math.ceil(Math.sqrt(bend / tol))));
    for (let k = 1; k <= m; k++) { const t = k / m, u = 1 - t; out.push({ x: u * u * cur.x + 2 * u * t * c.x + t * t * e.x, y: u * u * cur.y + 2 * u * t * c.y + t * t * e.y }); }
    cur = e;
  };
  for (let i = 1; i <= seq.length; i++) {
    const q = seq[i % seq.length];
    if (q.on) {
      if (seq[i - 1].on) { out.push({ x: q.x, y: q.y }); cur = q; }
    } else {
      const next = seq[(i + 1) % seq.length];
      quad(q, next.on ? next : mid(q, next));
      if (next.on) i++;
    }
  }
  const a = out[0], b = out[out.length - 1];
  if (out.length > 2 && Math.hypot(a.x - b.x, a.y - b.y) < 1e-9) out.pop();
  return out;
}

const glyphOf = (font, ch) => font.glyph(ch.codePointAt(0)) || (SUBST[ch] ? font.glyph(SUBST[ch].codePointAt(0)) : 0);
const widthOf = (font, s, size) => { let w = 0; for (const ch of s) w += font.advance(glyphOf(font, ch)); return w / font.unitsPerEm * size; };

/** The outlines of a text laid out as the screen lays it out, in `font` → loops in drawing units. */
function outlines(te, font, tol) {
  const lay = textLayout(te), fs = te.h * FONT_EM, wf = te.wf || 1, rot = te.rot || 0;
  const c = Math.cos(rot), sn = Math.sin(rot), loops = [];
  const fit = (want, got) => (want > 0 && got > 0 && Math.abs(want / got - 1) > 0.005 && want / got > 0.5 && want / got < 2 ? want / got : 1);
  const put = (str, lx0, ly0, size, wx, italic) => {
    const k = size / font.unitsPerEm, lean = Math.tan(te.obl || 0) + (italic ? SLANT : 0);
    let pen = 0;
    for (const ch of str) {
      const g = glyphOf(font, ch);
      const T = (gx, gy) => { const lx = lx0 + (pen + gx * wx + gy * lean) * k, ly = ly0 + gy * k; return { x: te.x + lx * c - ly * sn, y: te.y + lx * sn + ly * c }; };
      if (ch.trim()) for (const ct of glyphOutline(font, g)) { const pts = contourPoints(ct, T, tol); if (pts.length >= 3) loops.push(pts); }
      pen += font.advance(g) * wx;
    }
  };
  lay.lines.forEach((line, i) => {
    const ly = lay.baselines[i];
    if (!lay.runs) {
      if (!line) return;
      const wx = wf * fit(lay.widths[i], widthOf(font, line, fs) * wf), W = widthOf(font, line, fs) * wx;
      put(line, lineLeft(lay, i, te, W), ly, fs, wx, false);
      return;
    }
    const x0 = lineLeft(lay, i, te);
    for (const r of lay.runs[i]) {
      if (r.shx && te.shxDone) continue;   // drawn as strokes already (shx-text.js)
      const st = r.st || {}, size = fs * r.hf * (r.stack ? STACK_SCALE : 1);
      if (r.stack) {
        const bar = ly + 0.36 * te.h * r.hf;
        for (const [str, y] of [[r.stack.num, bar + 0.12 * te.h * r.hf], [r.stack.den, bar - 0.12 * te.h * r.hf - 0.718 * size]]) put(str, x0 + r.x + (r.w - widthOf(font, str, size) * wf) / 2, y, size, wf, st.i);
        continue;
      }
      put(r.text, x0 + r.x, ly, size, wf * fit(r.w, widthOf(font, r.text, size) * wf), st.i);
    }
  });
  return loops;
}

export function textShapes(doc, onReady) {
  const fonts = new Map();   // the style's font name ('' = the plot's own) → font | 'loading' | 'failed'
  let cache = new Map(), seen = '';
  function fontFor(style) {
    const file = doc.textStyles?.get(style || 'Standard')?.font || '';
    const name = file && wantOf(file) ? file : '';
    const have = fonts.get(name);
    if (have && have !== 'loading' && have !== 'failed') return have;
    if (have === 'loading') return null;
    fonts.set(name, 'loading');
    (async () => (name ? (await loadStyleFont(name)).font : null) || plotFont())()
      .then((font) => { fonts.set(name, font); onReady(); })
      .catch(() => fonts.set(name, 'failed'));   // asked again at the next redraw; until then nothing is saved or sent
    return null;
  }
  return function shapes(entry, words) {
    if (seen !== doc.version) { seen = doc.version; cache = new Map(); }
    let mine = cache.get(entry.e);
    if (!mine) cache.set(entry.e, (mine = new Map()));
    const hit = mine.get(words);
    if (hit) return hit;
    const k = mmPerDrawingUnit(doc.meta?.lunits, doc.meta?.units) || 1;
    let e = entry.e;
    if (words !== entry.words) { e = { ...e, s: words }; delete e.mt; delete e.id; }
    const open = [], closed = [];
    let waiting = false;
    const toMm = (pts) => pts.map((p) => ({ ...p, x: p.x * k, y: p.y * k }));
    const none = () => {};
    walk(doc, [e], {
      stroke: (color, prims) => { for (const p of chainPrims(prims)) (p.closed ? closed : open).push(toMm(p.pts)); },
      text: (color, te) => { const font = fontFor(te.style); if (!font) { waiting = true; return; } for (const l of outlines(te, font, TOL / k)) closed.push(toMm(l)); },
      fill: none, mask: none, glyphs: none, point: none, image: none,
    });
    if (waiting) return null;
    const out = [];
    if (closed.length) out.push({ layer: entry.layer, loops: closed, closed: true });
    if (open.length) out.push({ layer: entry.layer, loops: open, closed: false });
    mine.set(words, out);
    return out;
  };
}
