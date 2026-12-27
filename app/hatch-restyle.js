/* SPDX-License-Identifier: Apache-2.0 */
/**
 * hatch-restyle.js — a hatch's look (pattern, scale, angle, colour, transparency) read and put back. DOM-free.
 *
 *   lookOf(h) → { pattern, scale, angle, color, tr }   pattern: 'SOLID', 'GRADIENT' or the pattern's name; angle in radians
 *   restyle(h, look, lib?) → hatch                     the hatch with that look, its boundary and origin as they were.
 *        lib: Map name → { lines } (a .pat file's patterns, engine.hatchLib); a gradient is left as it is (the hatch bar does not make one)
 *   scaleStep(v, dir) → number                         the next scale up (dir > 0) or down: one at a time within each power of ten
 *        (… 0.09, 0.1, 0.2 … 0.9, 1, 2 … 9, 10, 20 …), so the arrows shrink or grow a pattern gradually and never reach 0
 *
 * A file's hatch can carry its pattern lines as the file wrote them (patlines: already scaled and turned). They stay while the pattern
 * does: a new scale or angle scales and turns them by the change, so the pattern keeps its own lines; another pattern drops them.
 */
import { gradOf, withGradient } from './hatch-gradient.js';

export function lookOf(h) {
  const pattern = gradOf(h) ? 'GRADIENT' : h.solid ? 'SOLID' : String(h.pattern || 'ANSI31');
  return { pattern, scale: h.pscale > 0 ? h.pscale : 1, angle: h.pangle || 0, color: h.color, tr: h.tr > 0 ? h.tr : 0 };
}

/** The file's own pattern lines, scaled by k and turned by da (radians) about the origin, as patternFamilies places a pattern. */
function turnScale(lines, k, da) {
  const c = Math.cos(da), s = Math.sin(da);
  return lines.map((f) => ({ ...f, angle: (f.angle || 0) + da * 180 / Math.PI, x: (f.x * c - f.y * s) * k, y: (f.x * s + f.y * c) * k,
    dx: (f.dx || 0) * k, dy: (f.dy || 0) * k, dashes: (f.dashes || []).map((d) => d * k) }));
}

export function restyle(h, look, lib = null) {
  const was = lookOf(h), L = { ...was, ...look };
  let o = { ...h };
  if (L.pattern !== 'GRADIENT') {
    if (was.pattern === 'GRADIENT') o = withGradient(o, null);
    if (L.pattern === 'SOLID') { o.solid = true; delete o.pattern; delete o.patdef; delete o.patlines; }
    else {
      const name = L.pattern, same = was.pattern.toUpperCase() === name.toUpperCase(), own = lib && lib.get ? lib.get(name) : null;
      o.solid = false; o.pattern = name;
      if (same && Array.isArray(h.patlines) && h.patlines.length) {
        if (L.scale !== was.scale || L.angle !== was.angle) o.patlines = turnScale(h.patlines, L.scale / was.scale, L.angle - was.angle);
      } else if (!same) {
        delete o.patlines;
        if (own && own.lines) o.patdef = own.lines; else delete o.patdef;
      }
      o.pscale = L.scale; o.pangle = L.angle;
    }
  }
  if ('color' in look) o.color = look.color;
  if ('bookColor' in look) o.bookColor = look.bookColor;   // FX.860
  if ('tr' in look) { if (look.tr > 0) o.tr = Math.min(90, Math.round(look.tr)); else delete o.tr; }
  return o;
}

export function scaleStep(v, dir) {
  if (!(v > 0) || !Number.isFinite(v)) return 1;
  const lg = Math.log10(v), e = dir > 0 ? Math.floor(lg + 1e-9) : Math.ceil(lg - 1e-9) - 1, step = 10 ** e;
  const n = dir > 0 ? (Math.floor(v / step + 1e-9) + 1) * step : (Math.ceil(v / step - 1e-9) - 1) * step;
  return +n.toPrecision(12);
}
