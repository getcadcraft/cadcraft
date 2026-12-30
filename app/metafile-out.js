/* SPDX-License-Identifier: Apache-2.0 */
/**
 * metafile-out.js — MW.1326: the selected objects as a Windows metafile (.emf or .wmf). DOM-free, so the tests run in Node.
 * No second walk of the drawing: svgout.js selectionList gives the plot's display list (the one SVGOUT writes: colors by layer, line weights,
 * hatch lines, curves as Bezier pieces), turned here into the plain picture cvt2d/emf-write.js and cvt2d/wmf-write.js write (millimeters,
 * origin at the top-left of the selection's bounds, y down). WMF gets its letters as filled outlines of the font's own shapes.
 *
 *   buildMetafile(doc, ids, kind: 'emf' | 'wmf') → { bytes, report: { count, pictures, missing, reduced, w, h, texts } }   throws Error('empty')
 */
import { selectionList } from './svgout.js';
import { flatList, plotFont } from './plot.js';
import { textLayout, lineLeft, FONT_EM, STACK_SCALE } from './geom.js';
import { runColor, UNDERLINE_DROP, UNDERLINE_HAIR } from './mtext-draw.js';
import { plainVisual, hasGlyph, hasRtl } from './bidi-text.js';
import { loadStyleFont, wantOf } from './pdf-textfont.js';
import { glyphOutline, ownFamily } from './dwf.js';
import { writeEmf } from './cvt2d/emf-write.js';
import { writeWmf } from './cvt2d/wmf-write.js';

const PEN = 0.25;   // mm: what an object with no line weight of its own is drawn with (as SVGOUT)
const BEZ_MAX = Math.PI / 4;   // an arc goes out as Bezier pieces of at most 45 degrees (within 0.000005 of the radius)

/** The fonts the texts name (a TrueType style font when its file can be read), else the plot's own. */
async function facesFor(styleFonts) {
  const base = { name: 'Arial', font: await plotFont().catch(() => null) };
  const map = new Map();
  for (const [style, file] of Object.entries(styleFonts || {})) {
    const want = wantOf(file);
    if (!want) continue;
    let got = null;
    try { got = await loadStyleFont(file); } catch { got = null; }
    map.set(style, got?.font ? { name: ownFamily(got.font) || want.family, font: got.font } : { name: want.family, font: base.font });
  }
  return (style) => map.get(style || 'Standard') || base;
}

/** A TrueType contour ([x, y, onCurve] font units) as flat points through T, quadratic pieces cut to about 0.01 mm. */
function contourPts(contour, T) {
  const n = contour.length;
  if (n < 2) return [];
  let start = contour.findIndex((q) => q[2]);
  const seq = [];
  if (start < 0) { seq.push([(contour[0][0] + contour[1][0]) / 2, (contour[0][1] + contour[1][1]) / 2, 1]); start = 1; }
  for (let i = 0; i < n; i++) seq.push(contour[(start + i) % n]);
  const first = T(seq[0][0], seq[0][1]), out = [first[0], first[1]];
  let cur = first;
  for (let i = 1; i <= seq.length; i++) {
    const q = seq[i % seq.length], p = T(q[0], q[1]);
    if (q[2]) { if (i < seq.length) out.push(p[0], p[1]); cur = p; continue; }
    const nx = seq[(i + 1) % seq.length], np = T(nx[0], nx[1]), end = nx[2] ? np : [(p[0] + np[0]) / 2, (p[1] + np[1]) / 2];
    const dev = Math.hypot(cur[0] - 2 * p[0] + end[0], cur[1] - 2 * p[1] + end[1]), m = Math.max(1, Math.min(32, Math.ceil(Math.sqrt(dev / 0.04))));
    for (let k = 1; k <= m; k++) { const t = k / m, u = 1 - t; out.push(u * u * cur[0] + 2 * u * t * p[0] + t * t * end[0], u * u * cur[1] + 2 * u * t * p[1] + t * t * end[1]); }
    cur = end;
    if (nx[2]) i++;
  }
  return out;
}

export async function buildMetafile(doc, ids, kind = 'emf') {
  const sel = await selectionList(doc, ids);
  const list = flatList(sel.list), box = sel.box;
  const wmf = kind === 'wmf';
  const faceOf = await facesFor(list.styleFonts);
  const X = (x) => x - box.x0, Y = (y) => box.y1 - y;
  const items = [];
  let pictures = 0, texts = 0, missing = 0;

  /** A stroke group's primitives chained into paths (a new one wherever the next does not start where the last ended). */
  const paths = (prims, circle) => {
    const out = [];
    let cur = null, lx = Infinity, ly = Infinity;
    const begin = (x, y) => { if (!cur || Math.abs(x - lx) > 1e-7 || Math.abs(y - ly) > 1e-7) out.push((cur = { start: [X(x), Y(y)], segs: [] })); };
    const to = (x, y) => { lx = x; ly = y; };
    for (const q of prims) {
      if (q.k === 'L') { begin(q.x1, q.y1); cur.segs.push(['L', X(q.x2), Y(q.y2)]); to(q.x2, q.y2); }
      else if (q.k === 'B') { begin(q.x1, q.y1); cur.segs.push(['C', X(q.c1x), Y(q.c1y), X(q.c2x), Y(q.c2y), X(q.x2), Y(q.y2)]); to(q.x2, q.y2); }
      else {
        const from = q.rev ? q.a1 : q.a0, end = q.rev ? q.a0 : q.a1, sweep = end - from;
        if (Math.abs(sweep) >= 2 * Math.PI - 1e-9) { circle(X(q.cx), Y(q.cy), q.r); cur = null; continue; }
        const n = Math.max(1, Math.ceil(Math.abs(sweep) / BEZ_MAX - 1e-9)), d = sweep / n, h = 4 / 3 * Math.tan(d / 4);
        for (let i = 0; i < n; i++) {
          const t0 = from + d * i, t1 = t0 + d, c0 = Math.cos(t0), s0 = Math.sin(t0), c1 = Math.cos(t1), s1 = Math.sin(t1);
          const ax = q.cx + q.r * c0, ay = q.cy + q.r * s0, bx = q.cx + q.r * c1, by = q.cy + q.r * s1;
          begin(ax, ay);
          cur.segs.push(['C', X(ax - q.r * h * s0), Y(ay + q.r * h * c0), X(bx + q.r * h * s1), Y(by - q.r * h * c1), X(bx), Y(by)]);
          to(bx, by);
        }
      }
    }
    return out;
  };

  const line = (color, width, x1, y1, x2, y2) => items.push({ k: 'stroke', color, width, paths: [{ start: [X(x1), Y(y1)], segs: [['L', X(x2), Y(y2)]] }] });

  /** One piece of text: `str` with its baseline start at (lx, ly) in the text's own frame, `size` its em in mm. */
  const piece = (e, color, str, size, lx, ly, st = {}) => {
    if (!str) return;
    const face = faceOf(e.style), f = face.font;
    const c = Math.cos(e.rot || 0), s = Math.sin(e.rot || 0), wf = (e.wf || 1) * (st.w || 1), lean = Math.tan(e.obl || 0) + (st.i ? 0.2126 : 0);
    const x = e.x + lx * c - ly * s, y = e.y + lx * s + ly * c;
    const k = f ? size / f.unitsPerEm : 0;
    const dx = [], outlines = [];
    let pen = 0;
    for (const ch of str) {
      const gid = f ? f.glyph(ch.codePointAt(0)) || 0 : 0;
      if (f && !gid && /\S/.test(ch)) missing++;
      const adv = f ? f.advance(gid) * k * wf : size * 0.55 * wf;
      if (wmf && f && gid) {
        const T = (gx, gy) => { const px = pen + (gx * wf + gy * lean) * k, py = gy * k; return [X(x + px * c - py * s), Y(y + px * s + py * c)]; };
        for (const ct of glyphOutline(f, gid)) { const p = contourPts(ct, T); if (p.length >= 6) outlines.push(p); }
      }
      dx.push(adv); if (ch.length > 1) dx.push(0);
      pen += adv;
    }
    items.push({ k: 'text', color, x: X(x), y: Y(y), em: size, rot: e.rot || 0, str, dx, face: face.name, bold: !!st.b, italic: !!st.i, ...(wmf ? { outlines } : {}) });
  };

  const text = (t) => {
    const e = t.e, lay = textLayout(e), base = e.h * FONT_EM, wf = e.wf || 1;
    let shown = false;
    lay.lines.forEach((ln, i) => {
      if (!ln) return;
      const x0 = lineLeft(lay, i, e), ly = lay.baselines[i];
      if (!lay.runs) {
        const f = faceOf(e.style).font;
        piece(e, t.color, lay.rtl && f ? plainVisual(ln, lay.rtl[i], hasGlyph(f)) : ln, base, x0, ly);
        shown = true;
        return;
      }
      for (const r of lay.runs[i]) {   // a multi-line text with format codes: each run where the layout puts it
        if (r.shx && e.shxDone) continue;   // already strokes
        const st = r.st || {}, col = runColor(st, null, t.ink7) || t.color, size = base * r.hf * (r.stack ? STACK_SCALE : 1), lx = x0 + r.x, thick = Math.max(0.05, e.h * 0.06);
        const c = Math.cos(e.rot || 0), s = Math.sin(e.rot || 0);
        const rule = (y, width) => line(col, width, e.x + lx * c - y * s, e.y + lx * s + y * c, e.x + (lx + r.w) * c - y * s, e.y + (lx + r.w) * s + y * c);
        if (r.stack) {
          const bar = ly + 0.36 * e.h * r.hf;
          piece(e, col, r.stack.num, size, lx, bar + 0.12 * e.h * r.hf, st);
          piece(e, col, r.stack.den, size, lx, bar - 0.12 * e.h * r.hf - 0.718 * size, st);
          if (r.stack.sep !== '^') rule(bar, thick);
        } else {
          piece(e, col, r.text, size, lx, ly, st);
          if (st.u) rule(ly - UNDERLINE_DROP * e.h * r.hf, UNDERLINE_HAIR);
          if (st.o) rule(ly + 1.16 * e.h * r.hf, thick);
          if (st.k) rule(ly + 0.36 * e.h * r.hf, thick);
        }
        shown = true;
      }
    });
    if (shown) texts++;
  };

  const flat = (l) => { const o = []; for (let i = 0; i + 1 < l.length; i += 2) o.push(X(l[i]), Y(l[i + 1])); return o; };
  for (const v of list.views) {
    pictures += (v.pictures || []).length;
    for (const f of v.fills) items.push({ k: 'fill', color: f.gradient ? f.gradient.stops[0][1] : f.color, rule: 'evenodd', loops: f.loops.map(flat) });
    for (const s of v.strokes) {
      const width = s.lw >= 0 ? Math.max(s.lw, 0.05) : PEN, circles = [];
      const p = paths(s.prims, (cx, cy, r) => circles.push({ k: 'circle', color: s.color, width, cx, cy, r }));
      if (p.length) items.push({ k: 'stroke', color: s.color, width, paths: p });
      items.push(...circles);
    }
    for (const mk of v.masks || []) items.push({ k: 'fill', color: mk.color, rule: 'evenodd', loops: [flat(mk.loop)] });
    for (const p of v.points) line(p.color, PEN, p.x, p.y, p.x + 0.01, p.y);
    for (const t of v.texts) text(t);
  }
  if (!items.length && !pictures) throw new Error('empty');

  const pic = { width: box.x1 - box.x0, height: box.y1 - box.y0, items };
  let bytes, reduced = 1;
  if (wmf) ({ bytes, reduced } = writeWmf(pic));
  else bytes = writeEmf(pic, { title: doc.meta.name || 'Drawing1' });
  return { bytes, report: { count: sel.count, pictures, missing, reduced, texts, w: pic.width, h: pic.height } };
}
