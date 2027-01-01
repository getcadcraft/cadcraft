/* SPDX-License-Identifier: Apache-2.0 */
/**
 * donut-cmd.js — DONUT and SOLID: filled rings and dots, and filled areas of three or four corners. Registered through commands.js's
 * registry when imported (cadcraft.js; Node tests).
 *
 *   DONUT  inside diameter → outside diameter → centers, one donut each, until Enter. Inside 0 is a filled dot.
 *   SOLID  first, second and third point → fourth point (Enter: a triangle) → the next third and fourth point, on the last edge, until Enter
 *
 * A donut is a closed polyline of two half circles with a width, as drawings keep one. A solid is the filled area a SOLID of a DWG or DXF
 * file becomes here (a solid hatch with its corners in `sol`), and is saved as a SOLID. Points 1 and 2 are one side; 3 and 4 may come in
 * either order, 3-4 below 1-2 or all the way round, and give the same area. FILL off shows both as outlines.
 */
import { t } from './i18n.js';
import { commandRegistry } from './commands.js';
import { solidOutline } from './geom.js';

const own = (c, e) => ({ layer: c.doc.current.layer, color: c.doc.current.color, ...c.doc.currentStyle(), ...e });

/** The donut round `p`: inside and outside diameter in either order. */
export function donutAt(p, inside, outside) {
  const r = (inside + outside) / 4, w = Math.abs(outside - inside) / 2;
  return { type: 'poly', closed: true, pts: [{ x: p.x - r, y: p.y, b: 1 }, { x: p.x + r, y: p.y, b: 1 }], ...(w > 0 ? { w } : {}) };
}

/** The filled area of three or four points, or null when they are all on one line. */
export function solidOf(points) {
  const o = solidOutline(points.map((p) => [p.x, p.y])), [a, b, c, d = c] = o;
  const size = Math.max(...o.map((q) => Math.hypot(q[0] - a[0], q[1] - a[1])));
  const beside = (q, r) => Math.abs((q[0] - a[0]) * (r[1] - a[1]) - (q[1] - a[1]) * (r[0] - a[0])) > 1e-9 * size * size;
  if (!beside(b, c) && !beside(c, d) && !beside(b, d)) return null;
  return { type: 'hatch', solid: true, loops: [[...o.flat(), ...a]], sol: [...a, ...b, ...d, ...c] };   // a SOLID's corners run 1, 2, 4, 3
}

commandRegistry.add('DONUT', ['DO', 'DOUGHNUT'], async (c) => {
  const last = c.engine.donut || { inside: 0.5, outside: 1 };
  const inside = await c.distance(t('donut.inside'), { default: last.inside });
  let outside;
  for (;;) {
    outside = await c.distance(t('donut.outside'), { default: Math.max(last.outside, inside) });
    if (outside > 0 || inside > 0) break;
    c.print(t('donut.zero'));
  }
  c.engine.donut = { inside: Math.min(inside, outside), outside: Math.max(inside, outside) };
  for (;;) {
    c.preview((cur) => [donutAt(cur, inside, outside)]);
    const p = await c.point(t('donut.center'), { none: true });
    if (!p) return;
    c.add(own(c, donutAt(p, inside, outside)));
  }
}, { help: () => t('donut.help') });

commandRegistry.add('SOLID', ['SO'], async (c) => {
  const line = (a, b) => ({ type: 'line', x1: a.x, y1: a.y, x2: b.x, y2: b.y });
  let a = await c.point(t('solid.first'));
  c.preview((cur) => [line(a, cur)]);
  let b = await c.point(t('solid.second'), { base: a });
  for (;;) {
    const show = (...p) => { const s = solidOf(p); return s ? [s] : [line(p[0], p[p.length - 1])]; };
    c.preview((cur) => show(a, b, cur));
    const p = await c.point(t('solid.third'), { base: b, none: true });
    if (!p) return;
    c.preview((cur) => show(a, b, p, cur));
    let q = await c.point(t('solid.fourth'), { base: p, none: true });
    if (q && [a, b, p].some((v) => Math.hypot(v.x - q.x, v.y - q.y) <= 1e-9 * Math.hypot(a.x - b.x, a.y - b.y))) q = null;   // back on a corner: three corners
    const s = solidOf(q ? [a, b, p, q] : [a, b, p]);
    if (s) c.add(own(c, s)); else c.print(t('solid.flat'));
    [a, b] = q ? [p, q] : [b, p];   // the next area starts on the last edge
  }
}, { help: () => t('solid.help') });
