/* SPDX-License-Identifier: Apache-2.0 */
/**
 * dimtext-grip.js — a grip on every dimension's text (suggestion #1999, 2026-11-24). Loading this file adds it: a selected
 * dimension shows its usual grips (p1, p2, c, loc) and one more, key 'tp', in the middle of its text. Dragging that grip puts
 * the text there (the dimension's `tp`, dims.js); its lines and arcs stay whole and keep measuring. DIMEDIT / DIMTEDIT Home
 * take the text back to where the style puts it. The place travels in DWG / DXF as the text point (group 11) and, for
 * CadCraft, in the CCDIMX xdata (dims-file.js), so it comes back when the file is opened again.
 *
 * The text sits on or next to the point that places the dimension line or arc (`loc`), so that grip is shown where it cannot
 * hide the text grip: a linear or aligned dimension's at the end of its dimension line (any point of the line places it), an
 * angular one's a fifth of the way along its arc (any point of the arc inside the angle places it).
 *
 *   dimGrips(e) → [{ x, y, key }]        the grips of a dimension, the text grip last
 *   dimGripMove(e, key, to) → dim | null  the 'tp' grip moved (null for the other keys: geom.js moves those)
 */
import { gripHooks } from './geom.js';
import { dimTextPoint, dimLinePoints, angularSweep } from './dims.js';

const POINT_KEYS = ['p1', 'p2', 'c', 'loc'];

/** A dimension's grips: its defining points (as geom.js gives them) and the text grip. */
export function dimGrips(e) {
  const out = POINT_KEYS.filter((k) => e[k] && !(k === 'p2' && (e.kind === 'radius' || e.kind === 'diameter'))).map((k) => ({ x: e[k].x, y: e[k].y, key: k, ...(k === 'loc' ? locShown(e) : {}) }));
  if (!e.kind) return out;
  const p = dimTextPoint(e);
  if (p && Number.isFinite(p.x) && Number.isFinite(p.y)) out.push({ x: p.x, y: p.y, key: 'tp' });
  return out;
}

/** Where the `loc` grip is drawn: away from the text for linear, aligned and angular dimensions; {} = at loc itself. */
function locShown(e) {
  if ((e.kind === 'linear' || e.kind === 'aligned') && e.p1 && e.p2) {
    const { q2 } = dimLinePoints(e);
    return Number.isFinite(q2.x) && Number.isFinite(q2.y) ? { x: q2.x, y: q2.y } : {};
  }
  if (e.kind === 'angular' && e.c && e.p1 && e.p2) {
    const R = Math.hypot(e.loc.x - e.c.x, e.loc.y - e.c.y);
    if (!(R > 1e-12)) return {};
    const { s, sweep } = angularSweep(e), a = s + sweep / 5;
    return { x: e.c.x + R * Math.cos(a), y: e.c.y + R * Math.sin(a) };
  }
  return {};
}

/** The text grip dragged to `to`: the text is put there (the imported picture, if any, is drawn again). */
export function dimGripMove(e, key, to) {
  if (key !== 'tp' || !to || !Number.isFinite(to.x) || !Number.isFinite(to.y)) return null;
  const out = { ...e, tp: { x: to.x, y: to.y } };
  delete out.block;
  return out;
}

gripHooks.add({
  grips: (e) => (e.type === 'dim' ? dimGrips(e) : null),
  gripMove: (e, key, to) => (e.type === 'dim' ? dimGripMove(e, key, to) : null),
});
