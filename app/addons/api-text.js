/* SPDX-License-Identifier: Apache-2.0 */
/* i18n-ignore-file — the thrown messages here are errors for add-on developers, never shown to people. */
/**
 * addons/api-text.js: api.text for CadCraft add-ons (add-on API 1.8, 0.15 VX.8; docs/ADDONS-SPEC.md § 5.4): the app's own text layout, the letters
 * as paths, and text along a curve. Nothing here lays text out or builds a text object of its own: geom.js textLayout (what the renderer draws with),
 * walk.js with the stroke-font hook (SHX), dwf.js glyphOutline over pdf-textfont.js (TrueType) and textpath.js (the TEXTPATH command's builder).
 *
 *   api.text.measure(text, { style?, font?, height, bold?, italic?, wf? }) → { width, height, ascent, descent, advances: [per character] }
 *   await api.text.outlines(idOrSpec, { curve? }) → [{ points: [{x, y}…], closed, fill, glyph?, char? }…] | null
 *   api.text.onPath({ path: id | [{x, y}…], text, height, style?, font?, start?, side?, align?, spacing?, offset?, reverse?, closed?, layer? }) → [ids]
 */
import { textLayout, textWidth, fontEm } from '../geom.js';
import { walk } from '../walk.js';
import { fontName } from '../font.js';
import { parse } from '../mtext.js';
import { loadStyleFont } from '../pdf-textfont.js';
import { ttfTextPaths } from '../glyph-paths.js';
import { pathOf, textPathEntities, splitText, needsShaping } from '../textpath.js';
import * as TS from '../textstyles.js';
import { makeGroup, unnamedName } from '../groups.js';

const bad = (what) => { throw new Error('api.text.' + what); };
const MAX_TEXT = 4000;
const rich = (s) => String(s).replace(/\\/g, '\\\\').replace(/\{/g, '\\{').replace(/\}/g, '\\}').replace(/\n/g, '\\P');

export function makeTextApi(ctx) {
  const doc = () => ctx.doc;
  const styleFontOf = (style) => { const st = style ? doc().textStyles?.get?.(style) : null; return st && st.font ? st.font : null; };

  /** A text object (not in the drawing) for these properties; bold or italic make it a formatted text (\f…|b1|i1;), as the editor does. */
  function entityOf(text, o, where = {}) {
    const s = String(text ?? '');
    if (s.length > MAX_TEXT) bad('a text of at most ' + MAX_TEXT + ' characters');
    const h = Number(o.height);
    if (!(h > 0) || !Number.isFinite(h)) bad('height: a number above 0');
    const style = o.style !== undefined && o.style !== null ? String(o.style) : undefined;
    if (style !== undefined && !doc().textStyles?.has?.(style) && style.toLowerCase() !== 'standard') bad('style: no text style ' + style.slice(0, 60));
    const font = o.font ? fontName(o.font) : undefined;
    const e = { type: 'text', layer: '0', x: Number(where.x) || 0, y: Number(where.y) || 0, rot: Number(where.rot) || 0, h, s, ha: 'left', va: 'baseline',
      ...(style ? { style } : {}), ...(font ? { font } : {}), ...(Number(o.wf) > 0 ? { wf: Number(o.wf) } : {}), ...(Number(o.obl) ? { obl: Number(o.obl) } : {}) };
    if (o.bold || o.italic) {
      const face = fontName(font || styleFontOf(style)) || 'Arial';
      const mt = '\\f' + face + (o.bold ? '|b1' : '') + (o.italic ? '|i1' : '') + ';' + rich(s);
      const p = parse(mt);
      return { ...e, mt, s: p.plain };
    }
    return e;
  }

  function measure(text, o = {}) {
    if (!o || typeof o !== 'object') bad('measure: (text, { height, … })');
    const e = entityOf(text, o);
    const lay = textLayout(e);
    const b = lay.box, base = lay.baselines[0] ?? 0;
    const advances = [];
    for (const ch of splitText(e.mt ? e.s : String(text ?? ''))) {
      const one = e.mt ? { ...e, mt: e.mt.replace(/;.*$/s, ';') + rich(ch), s: ch } : { ...e, s: ch };
      advances.push(e.mt ? textLayout(one).widths[0] : textWidth(ch, one));
    }
    return { width: lay.widths.length ? Math.max(...lay.widths) : 0, height: b.h, ascent: b.y + b.h - base, descent: base - b.y, advances };
  }

  /** The text object an id or a spec stands for. */
  function textOf(x) {
    if (x && typeof x === 'object' && !Array.isArray(x) && typeof x.text !== 'string' && x.type === 'text') return { ...x, layer: '0' };
    if (Number.isFinite(x) || typeof x === 'string') {
      const e = doc().get(Number.isFinite(x) ? x : Number(x));
      if (!e || e.type !== 'text') bad('outlines: object ' + x + ' is not a text');
      return { ...e, layer: '0' };
    }
    if (x && typeof x === 'object' && typeof x.text === 'string') return entityOf(x.text, x, x);
    bad('outlines: a text id or { text, height, x?, y?, rot?, style?, font? }');
  }

  async function outlines(x, o = {}) {
    const te = textOf(x);
    // 1. stroke fonts (SHX): the walk's own hook gives the strokes the screen draws
    const lines = []; let canvas = false;
    walk(doc(), [te], { stroke: (c, prims) => { for (const p of prims) if (p && p.k === 'L') lines.push(p); }, fill() {}, point() {}, text: () => { canvas = true; } });
    if (lines.length) {
      const paths = [];
      let cur = null, last = null;
      const tol = 1e-9 * Math.max(1, te.h);
      for (const l of lines) {
        if (cur && last && Math.abs(last.x - l.x1) <= tol && Math.abs(last.y - l.y1) <= tol) cur.points.push({ x: l.x2, y: l.y2 });
        else { cur = { points: [{ x: l.x1, y: l.y1 }, { x: l.x2, y: l.y2 }], closed: false, fill: false }; paths.push(cur); }
        last = { x: l.x2, y: l.y2 };
      }
      for (const p of paths) { const a = p.points[0], b = p.points.at(-1); if (p.points.length > 2 && Math.abs(a.x - b.x) <= tol && Math.abs(a.y - b.y) <= tol) { p.points.pop(); p.closed = true; } }
      return paths;
    }
    if (!canvas) return /\S/.test(te.s) ? null : [];
    // 2. TrueType: the face's own outlines (the built-in face is drawn in a face with Helvetica's widths: Liberation Sans, which CadCraft carries)
    const named = fontName(te.font || styleFontOf(te.style));
    const got = await loadStyleFont(named || 'Liberation Sans');
    if (!got || !got.font) return null;   // a stroke font that is not loaded, a face this computer does not give, a CFF face or one that forbids embedding
    const steps = Number.isInteger(o && o.curve) ? Math.max(2, Math.min(32, o.curve)) : 8;
    return ttfTextPaths(got.font, te, textLayout(te), { steps, size: fontEm(named) });
  }

  function onPath(o = {}) {
    if (!o || typeof o !== 'object') bad('onPath: ({ path, text, height, … })');
    const d = doc();
    let curve;
    if (Array.isArray(o.path)) {
      const pts = o.path.map((p) => ({ x: Number(p && p.x), y: Number(p && p.y), b: Number(p && p.b) || 0 }));
      if (pts.length < 2 || !pts.every((p) => Number.isFinite(p.x) && Number.isFinite(p.y))) bad('onPath: path points are [{x, y}, …] (two or more)');
      curve = { type: 'poly', pts, closed: !!o.closed };
    } else {
      curve = d.get(o.path);
      if (!curve) bad('onPath: no object ' + o.path);
    }
    const path = pathOf(curve);
    if (!path) bad('onPath: the path must be a line, arc, circle, polyline, spline or ellipse');
    const text = String(o.text ?? '');
    if (!text.trim()) bad('onPath: text');
    if (needsShaping(text)) bad('onPath: right-to-left and Arabic-script text cannot be set letter by letter');
    const h = Number(o.height);
    if (!(h > 0)) bad('onPath: height: a number above 0');
    const side = o.side === undefined || o.side === 'left' ? 'above' : o.side === 'right' ? 'below' : bad("onPath: side: 'left' or 'right'");
    const just = o.align === undefined || o.align === 'start' ? 'left' : o.align === 'center' ? 'center' : o.align === 'end' ? 'right' : bad("onPath: align: 'start', 'center' or 'end'");
    let start = null;
    if (o.start !== undefined && o.start !== null) {
      if (typeof o.start === 'number' && Number.isFinite(o.start)) start = o.start >= 0 && o.start <= 1 ? { frac: o.start } : { dist: o.start };
      else if (o.start && Number.isFinite(o.start.distance)) start = { dist: o.start.distance };
      else bad('onPath: start: a share 0..1 of the path, or { distance } in drawing units');
    }
    const chars = splitText(text);
    const sty = TS.newTextProps(d);
    const proto = { type: 'text', h, wf: 1, ...sty, ...(o.style ? { style: String(o.style) } : {}), ...(o.font ? { font: fontName(o.font) || undefined } : {}) };
    if (proto.font === undefined) delete proto.font;
    const widths = chars.map((s) => textWidth(s, { ...proto, s }));
    const base = { layer: typeof o.layer === 'string' && d.layers.has(o.layer) ? o.layer : d.current.layer, color: d.current.color, ...d.currentStyle() };
    const r = textPathEntities(path, chars, widths, proto, { h, side, offset: Number(o.offset) || 0, just, spacing: Number(o.spacing) || 0, flip: !!o.reverse, keep: true, start }, base);
    if (r.error) bad('onPath: ' + (r.error === 'long' ? 'the text is longer than the path (needs ' + Number(r.need).toPrecision(4) + ', room ' + Number(r.have).toPrecision(4) + ')' : r.error === 'tight' ? 'the path bends too sharply for the letters' : 'nothing to place'));
    const ids = [];
    d.change('TEXTPATH', () => {
      for (const e of r.entities) ids.push(d.add(e).id);
      if (ids.length > 1) makeGroup(d, unnamedName(d), ids, { desc: text.slice(0, 200) });
    });
    ctx.redraw?.();
    return ids;
  }

  return { measure, outlines, onPath };
}
