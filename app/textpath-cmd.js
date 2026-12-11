/* SPDX-License-Identifier: Apache-2.0 */
/**
 * textpath-cmd.js — TEXTPATH: text along a line, arc, circle, polyline, spline or ellipse (suggestion 2177). The geometry is
 * textpath.js. One TEXT per character on the current layer, in the current text style, joined in an unnamed group (a click picks
 * the whole word; groups.js), made in one undo step. The text does not follow the curve if the curve is edited later.
 *   TEXTPATH (ARCTEXT, TEXTONPATH)   curve, text, height, then options Side / Offset / Justify / SPacing / Reverse / Point;
 *                                    Enter places the text.
 */
import { t } from './i18n.js';
import { commandRegistry } from './commands.js';
import { textWidth } from './geom.js';
import * as TS from './textstyles.js';
import { makeGroup, unnamedName } from './groups.js';
import { pathOf, layoutText, splitText, needsShaping } from './textpath.js';

const def = commandRegistry.add, opt = commandRegistry.option;
const kw = (r, d) => (r && typeof r === 'object' ? r.option : r) || d;
const num = (x) => String(Number(Number(x).toPrecision(4)));
const JUST = { L: 'left', C: 'center', R: 'right', F: 'fit' };

def('TEXTPATH', ['ARCTEXT', 'TEXTONPATH'], async (c) => {
  const S = (c.engine.textPath ??= { side: 'above', offset: 0, just: 'center', spacing: 0 });
  let curve = null, path = null;
  for (;;) {
    const pick = await c.entity(t('textpath.pick'));
    if (!pick || pick.option) return;
    curve = c.doc.get(pick.id ?? pick);
    path = curve && pathOf(curve);
    if (path) break;
    c.print(t('textpath.err.type'));
  }
  const text = String((await c.string(t('textpath.text'))) || '');
  if (!text.trim()) return;
  if (needsShaping(text)) { c.print(t('textpath.err.shaping')); return; }
  const chars = splitText(text);
  const sty = TS.newTextProps(c.doc), fixed = TS.fixedHeight(c.doc);   // MW.568: on paper when the style is annotative
  const h = fixed || await c.distance(t('cmd.mtext.height'), { default: c.doc.current.textHeight });
  if (!h) return;
  c.doc.current.textHeight = h;
  const proto = { type: 'text', h, wf: 1, ...sty };
  const widths = chars.map((s) => textWidth(s, { ...proto, s }));
  let flip = false, anchor = null;
  const build = () => {
    const r = layoutText(path, chars, widths, { h, ...S, flip, at: anchor });
    if (r.error) return r;
    const base = { layer: c.doc.current.layer, color: c.doc.current.color, ...c.doc.currentStyle() };
    return { ...r, entities: r.glyphs.map((g) => ({ ...base, ...proto, x: g.x, y: g.y, rot: g.rot, s: g.ch, ha: 'center', va: 'baseline' })) };
  };
  const why = (r) => (r.error === 'long' ? t('textpath.err.long', { need: num(r.need), have: num(r.have) }) : r.error === 'tight' ? t('textpath.err.tight') : t('textpath.err.empty'));
  for (;;) {
    const shown = build();
    c.preview(shown.error ? null : () => shown.entities);
    if (shown.error) c.print(why(shown));
    const options = [opt('S', t('textpath.opt.side')), opt('O', t('textpath.opt.offset')), opt('J', t('textpath.opt.justify')), opt('SP', t('textpath.opt.spacing')), opt('R', t('textpath.opt.reverse')),
      ...(path.closed ? [opt('P', t('textpath.opt.point'))] : []), opt('PL', t('textpath.opt.place'))];
    const k = kw(await c.keyword(t('textpath.ask', { side: t('textpath.side.' + S.side), offset: num(S.offset), justify: t('textpath.just.' + S.just), spacing: num(S.spacing) }), { options, default: 'PL' }), 'PL');
    c.preview(null);
    if (k === 'S') S.side = S.side === 'above' ? 'below' : 'above';
    else if (k === 'O') { const v = await c.number(t('textpath.offset'), { default: S.offset, length: true }); if (typeof v === 'number') S.offset = v; }
    else if (k === 'SP') { const v = await c.number(t('textpath.spacing'), { default: S.spacing, length: true }); if (typeof v === 'number') S.spacing = v; }
    else if (k === 'J') S.just = JUST[kw(await c.keyword(t('textpath.justify'), { options: Object.keys(JUST).map((x) => opt(x, t('textpath.just.' + JUST[x]))), default: Object.keys(JUST).find((x) => JUST[x] === S.just) }), 'C')] || S.just;
    else if (k === 'R') flip = !flip;
    else if (k === 'P' && path.closed) { const p = await c.point(t('textpath.point'), { none: true }); if (p && !p.option) anchor = { x: p.x, y: p.y }; }
    else {
      const r = build();
      if (r.error) { c.print(why(r)); if (r.error === 'empty') return; continue; }
      c.doc.change('TEXTPATH', () => {
        const ids = r.entities.map((e) => c.doc.add(e).id);
        if (ids.length > 1) makeGroup(c.doc, unnamedName(c.doc), ids, { desc: text.slice(0, 200) });
      });
      c.print(t('textpath.made', { n: r.entities.length }) + (r.overlap ? ' ' + t('textpath.overlap') : ''));
      return;
    }
  }
}, { help: () => t('textpath.help') });
