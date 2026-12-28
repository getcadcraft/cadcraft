/* SPDX-License-Identifier: Apache-2.0 */
/**
 * grip-readout.js — what the end grip of a line tells: the length, the angle and, while the end is moved, the change in length.
 * No DOM (tools/cadcraft-test/test-grip-readout.mjs runs it in Node); pline-grips-ui.js writes the tag.
 *
 *   endReadout(e, key, moved?) → { length, angle, dLength } or null
 *     e      a line (grips 'p1', 'p2') or an open polyline whose first or last side is straight (grips 'v0', 'v<last>')
 *     angle  degrees 0..360: the direction from the start to the end, as Properties shows it, at both ends; null at length 0
 *     moved  the same object with the end moved (gripMove): the values are its own, dLength is its length less e's (else null)
 */
import { deg, normAngle } from './geom.js';
import { isArcSeg } from './pline-grips.js';

const ZERO = 1e-9;

/** The two points of the side the grip ends, start first, or null when the grip has no such side. */
function side(e, key) {
  if (e?.type === 'line') return key === 'p1' || key === 'p2' ? [{ x: e.x1, y: e.y1 }, { x: e.x2, y: e.y2 }] : null;
  if (e?.type !== 'poly' || e.closed || !(e.pts?.length >= 2)) return null;
  const last = e.pts.length - 1;
  const i = key === 'v0' ? 0 : key === 'v' + last ? last - 1 : -1;
  return i < 0 || isArcSeg(e, i) ? null : [e.pts[i], e.pts[i + 1]];
}

export function endReadout(e, key, moved = null) {
  const was = side(e, key), now = moved ? side(moved, key) : was;
  if (!was || !now) return null;
  const len = ([a, b]) => Math.hypot(b.x - a.x, b.y - a.y);
  const [a, b] = now;
  let length = len(now);
  if (length < ZERO) length = 0;
  const angle = length ? deg(normAngle(Math.atan2(b.y - a.y, b.x - a.x))) : null;
  if (!moved) return { length, angle, dLength: null };
  const d = length - len(was);
  return { length, angle, dLength: Math.abs(d) < ZERO * Math.max(1, length) ? 0 : d };
}
