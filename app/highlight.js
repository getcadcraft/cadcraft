/* SPDX-License-Identifier: Apache-2.0 */
/* i18n-ignore-file — rules only; the words a person sees are in highlight-ui.js and highlight-cmd.js. */
/**
 * highlight.js — the person's own look for the hover highlight, selected objects and grips (Settings › Highlight).
 * DOM-free: the stored settings and their limits, what view.js draws from them, and the fill of a highlighted hatch.
 * The settings are kept in this browser (localStorage cadcraft.settings → highlight); a drawing does not carry them.
 *
 *   colours   '' = as the theme (the standard look), else '#rrggbb': hover, sel (selected), grip, gripHot (under the
 *             pointer; as the theme: like the other grips), gripPick (the grip being moved)
 *   width     1 to 14 pixels added to the 1 pixel object line under the pointer (standard 2: a 3 pixel stroke)
 *   strength  10 to 100 percent (standard 45)
 *   soft      a second, wider and fainter stroke around the highlight
 * A selected object keeps its dashed line; a halo is drawn under it only when width, strength or soft edge differ from
 * the standard, so the standard look has none. A value that is not valid is ignored: the standard is used for it.
 */

export const COLOR_KEYS = ['hover', 'sel', 'grip', 'gripHot', 'gripPick'];
export const WIDTH = { min: 1, max: 14, std: 2 };
export const STRENGTH = { min: 10, max: 100, std: 45 };

const HEX = /^#[0-9a-f]{6}$/i;
const whole = (v, r) => (typeof v === 'number' && Number.isInteger(v) && v >= r.min && v <= r.max ? v : r.std);

/** What was stored (anything at all: it is untrusted) → a complete, safe set of settings. */
export function cleanHighlight(o) {
  const s = o && typeof o === 'object' ? o : {};
  const out = {};
  for (const k of COLOR_KEYS) out[k] = typeof s[k] === 'string' && HEX.test(s[k]) ? s[k].toLowerCase() : '';
  out.width = whole(s.width, WIDTH);
  out.strength = whole(s.strength, STRENGTH);
  out.soft = s.soft === true;
  return out;
}

/** The colour each part is drawn in: the person's, else the theme's (`c`: the view's colours). */
export function highlightColors(H, c) {
  const own = c.select || c.action;   // c.select: the color theme's selection color (Settings › Color theme)
  const grip = H?.grip || own;
  return { hover: H?.hover || own, sel: H?.sel || own, grip, gripHot: H?.gripHot || grip, gripPick: H?.gripPick || c.snap };
}

const haloChanged = (H) => !!H && (H.width !== WIDTH.std || H.strength !== STRENGTH.std || H.soft);

/** The strokes of a highlight, widest first: [{ slot, lw, alpha }]. */
export function haloStrokes(H, slot) {
  const width = H ? H.width : WIDTH.std, alpha = (H ? H.strength : STRENGTH.std) / 100;
  const core = { slot, lw: 1 + width, alpha };
  return H?.soft ? [{ slot: slot + 'Soft', lw: core.lw + Math.max(4, width), alpha: alpha * 0.35 }, core] : [core];
}
/** The halo under selected objects: none with the standard width, strength and edge. */
export const selectionStrokes = (H) => (haloChanged(H) ? haloStrokes(H, 'selHalo') : []);

/** How strongly a highlighted hatch is filled, inside its outline's picture (0 = not: a view without these settings). */
export const hoverFill = (H) => (H ? 0.25 : 0);
export const selectionFill = (H) => (H ? Math.min(0.3, 0.1 * H.strength / STRENGTH.std) : 0);

/** Fill the areas of the hatches in `ents` (even-odd, one hatch at a time) on `g` with its stroke colour. */
export function fillHatches(g, ents, toScreen, alpha) {
  if (!alpha || typeof g.fill !== 'function') return;
  const was = g.globalAlpha;
  g.globalAlpha = (was ?? 1) * alpha;
  g.fillStyle = g.strokeStyle;
  for (const e of ents) {
    if (e.type !== 'hatch' || e.wipe || !e.loops?.length) continue;
    g.beginPath();
    for (const l of e.loops) {
      for (let i = 0; i + 1 < l.length; i += 2) { const q = toScreen(l[i], l[i + 1]); if (i) g.lineTo(q.x, q.y); else g.moveTo(q.x, q.y); }
      g.closePath();
    }
    g.fill('evenodd');
  }
  g.globalAlpha = was;
}

/** The grip the pointer is over, as a click would take it (cadui-cycle-grips.js gripAt): the first within `tol` pixels. */
export function gripUnder(grips, cursor, toScreen, tol) {
  const at = toScreen(cursor.x, cursor.y);
  for (const g of grips) {
    const s = toScreen(g.x, g.y);
    if (Math.abs(s.x - at.x) <= tol && Math.abs(s.y - at.y) <= tol) return g;
  }
  return null;
}
