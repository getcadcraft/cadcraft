/* SPDX-License-Identifier: Apache-2.0 */
/**
 * mtext-draw.js — a line of text with inline format codes on a 2D canvas (0.7 D7.17). The screen (view.js) and the plot
 * preview (plot.js) draw their text the same way; the PDF writer has its own (plot.js `Ops.text`).
 *
 *   fillRichLine(ctx, lay, i, e, { scale, family, color, paint })
 *     ctx     already placed at the text's insertion point, turned, scaled by the width factor and skewed by the oblique
 *             angle — as the plain path leaves it; y runs down, so a baseline above the point is negative
 *     scale   pixels per drawing unit      family  the canvas font family      color  the object's colour (any type)
 *     paint   (color) → fillStyle: view.js maps its 'ink' to the theme's, the preview passes colours through
 * Draws runs left to right from the line's start (by its alignment); fraction, underline, overline and strike are drawn as
 * lines. Bold and italic use the canvas' own synthesis of the one family there is.
 */
import { aciHex } from './doc.js';
import { FONT_EM, STACK_SCALE, fontEm } from './geom.js';
import { familyOf } from './font.js';

/** A run's colour: its own when it sets one, else the object's. Colour 7 (\C7) is the ink, white or black by the background as in
 *  AutoCAD, not the object's colour (a green MTEXT whose words say \C7 shows them white); `ink` is what 7 is drawn as. */
export function runColor(st, base, ink = 'ink') {
  const c = st?.color;
  if (!c) return base;
  if (c.rgb) return c.rgb;
  if (c.aci === 0) return ink;   // \C0 ByBlock: a text on a sheet or in the model is outside any block, so colour 7 as AutoCAD draws it
  const h = aciHex(c.aci);
  return h === 'ink' ? (c.aci === 7 ? ink : base) : h;
}

/**
 * AutoCAD sets a line letter by letter: it moves no pair together (AV, TA, To), so its line is the sum of its letters' widths. A canvas
 * kerns unless told not to, which drew a line of capitals 1.9 % shorter than AutoCAD's (measured: 1861 px in AutoCAD, 1827 kerned, 1862 not).
 */
export const NO_KERNING = 'none';

/**
 * A formatted text's underline (\L) as AutoCAD draws it: a hairline at the foot of the letters' cell, 0.3 of the text height under the
 * baseline, clear of a cedilla (measured on a 17-unit heading: 0.306; Arial's descent is 0.296 of its capitals) — not the thick rule
 * close under the letters that a page draws. UNDERLINE_HAIR: its thickness on paper, in the plot's units (the thinnest rule there).
 */
export const UNDERLINE_DROP = 0.3, UNDERLINE_HAIR = 0.05;

/**
 * One plain line of a text (1.0 ORS.17). `rtl` = the layout's lay.rtl (undefined when the text has nothing right-to-left): the line's
 * direction is set on the canvas, which then orders the letters by the Unicode bidirectional rules and joins Arabic-script letters
 * itself. The direction is always set: a page in a right-to-left language would otherwise hand its own direction to every drawing text.
 */
export function fillPlainLine(ctx, line, x, y, rtl, i) {
  ctx.direction = rtl && rtl[i] ? 'rtl' : 'ltr';
  ctx.fontKerning = NO_KERNING;
  ctx.fillText(line, x, y);
}

export function fillRichLine(ctx, lay, i, e, { scale, family, color, ink = 'ink', paint = (c) => c }) {
  ctx.fontKerning = NO_KERNING;
  const wf = e.wf || 1, W = lay.widths[i] / wf;
  const x0 = ((e.ha === 'center' ? -W / 2 : e.ha === 'right' ? -W : 0) + (lay.dx ? lay.dx[i] / wf : 0)) * scale;   // lay.dx: the paragraph's own alignment (geom.js)
  const y = -lay.baselines[i] * scale;
  ctx.textBaseline = 'alphabetic';
  ctx.direction = 'ltr';   // ORS.17: never the page's own direction
  for (const r of lay.runs[i]) {
    if (r.shx && e.shxDone) continue;   // drawn as strokes already (shx-text.js)
    const x = x0 + (r.x / wf) * scale, w = (r.w / wf) * scale;
    const px = e.h * (r.stack ? FONT_EM : fontEm(r.st?.font || e.font)) * scale * r.hf * (r.stack ? STACK_SCALE : 1);   // a face's capitals are the height (font.js capOf)
    const st = r.st || {};
    ctx.fillStyle = paint(runColor(st, color, ink));
    ctx.font = (st.i ? 'italic ' : '') + (st.b ? 'bold ' : '') + px.toFixed(2) + 'px ' + (familyOf(st.font || e.font, family) || family);
    const thick = Math.max(1, e.h * scale * 0.06);
    if (r.stack) {
      const bar = y - 0.36 * e.h * scale * r.hf;
      ctx.textAlign = 'center';
      ctx.fillText(r.stack.num, x + w / 2, bar - 0.12 * e.h * scale * r.hf);
      ctx.fillText(r.stack.den, x + w / 2, bar + 0.12 * e.h * scale * r.hf + 0.718 * px);
      if (r.stack.sep !== '^') ctx.fillRect(x, bar - thick / 2, w, thick);
    } else {
      ctx.textAlign = 'left';
      if (lay.rtl) ctx.direction = r.level % 2 ? 'rtl' : 'ltr';   // ORS.17: a piece of a right-to-left line; the canvas orders and joins its letters
      if (r.sp) {   // \T tracking: the letters as they are, each set this much further on (geom.js trackOf)
        ctx.letterSpacing = ((r.sp / wf) * scale).toFixed(3) + 'px';
        ctx.fillText(r.draw ?? r.text, x, y);
        ctx.letterSpacing = '0px';
      } else ctx.fillText(r.draw ?? r.text, x, y);
      if (st.u) ctx.fillRect(x, y + UNDERLINE_DROP * e.h * scale * r.hf - 0.5, w, 1);   // a hairline: one pixel at any zoom
      if (st.o) ctx.fillRect(x, y - 1.16 * e.h * scale * r.hf, w, thick);
      if (st.k) ctx.fillRect(x, y - 0.36 * e.h * scale * r.hf, w, thick);
    }
  }
}

/**
 * MW.960: one laid-out text onto `ctx` (already in CSS px of the pane), as view.js draws it; gltext.js calls it with a recorder, so
 * the card's letters are where the canvas's are. scale: px per drawing unit; turn: the view's own angle; (x, y): the insertion point;
 * fill: the object's color as ctx takes it; color: as the drawing has it; family: the drawing font.
 */
export function placeText(ctx, e, lay, { scale: k, turn, x, y, color, fill, family, paint }) {
  ctx.translate(x, y);
  ctx.rotate(-(e.rot || 0) + turn);   // a turned view (DR.8) or a twisted viewport turns the text with it
  if (e.wf && e.wf !== 1) ctx.scale(e.wf, 1);
  if (e.obl) ctx.transform(1, 0, -Math.tan(e.obl), 1, 0, 0);   // oblique angle (P.7): the glyphs lean right for a positive angle
  ctx.fillStyle = fill;
  ctx.font = (e.h * k * fontEm(e.font)).toFixed(2) + 'px ' + (familyOf(e.font, family));
  ctx.textBaseline = 'alphabetic';
  ctx.textAlign = e.ha === 'center' ? 'center' : e.ha === 'right' ? 'right' : 'left';
  if (lay.runs) lay.lines.forEach((_, i) => fillRichLine(ctx, lay, i, e, { scale: k, family, color, paint }));   // inline format codes (mtext.js)
  else lay.lines.forEach((line, i) => fillPlainLine(ctx, line, 0, -lay.baselines[i] * k, lay.rtl, i));   // ORS.17: the line's direction
}
