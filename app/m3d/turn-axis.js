// SPDX-License-Identifier: Apache-2.0
// 0.14 MW.328: the axis a Rotate turn runs about (DOM-free). The turn about a point and an axis is
// translate to the point, rotate, translate back (vec.js rotation); the axis comes from an edge or from two points.
import { sub, norm, len, dot, cross, rotation, apply, EPS } from './vec.js';

/** Unit direction of the straight edge a→b; null if it is shorter than EPS. */
export function axisFromEdge(a, b) {
  const d = sub(b, a);
  return len(d) <= EPS ? null : norm(d);
}
/** Unit direction through two points (same maths as an edge). */
export const axisFromPoints = axisFromEdge;

/** The turn of a point `p` by `angle` (radians, right hand) about the line through `c` along `dir`. */
export function turnAbout(p, c, dir, angle) {
  return apply(rotation(dir, angle, c), p);
}
/** The 4×4 matrix of that turn. */
export const turnMatrix = (c, dir, angle) => rotation(dir, angle, c);

// ---- 0.15 MW.875: the turn ring you drag (DOM-free maths) ----
/** Below this |cos| of the angle between the pointer ray and the ring's axis the ring is seen edge-on. */
export const EDGE_ON = 0.12;
/** Wrap an angle to (-π, π]. */
export const wrapAngle = (a) => { const t = 2 * Math.PI; let w = a - t * Math.floor(a / t); if (w > Math.PI) w -= t; return w; };
/** The angle (radians, right hand about unit `n`) from `ref` (unit, in the ring plane) to where the ray {o,d} meets the plane through `c`
 *  square to `n`. null when the ring is seen edge-on (|d·n| < EDGE_ON) or the ray misses (plane behind the eye). */
export function ringAngle(ray, c, n, ref) {
  const dn = dot(ray.d, n);
  if (Math.abs(dn) / (len(ray.d) || 1) < EDGE_ON) return null;
  const s = dot(sub(c, ray.o), n) / dn;
  if (!(s > 0)) return null;
  const q = [ray.o[0] + ray.d[0] * s, ray.o[1] + ray.d[1] * s, ray.o[2] + ray.d[2] * s];
  const v = sub(q, c), l = len(v);
  if (l <= EPS) return null;
  return Math.atan2(dot(cross(ref, v), n), dot(ref, v));
}
/** The edge-on fall back: the pointer's angle on the SCREEN about the screen centre `c2` (y down), turned into the ring's right-hand sign.
 *  `viewDir` is the direction the camera looks (the ray's d). Returns the angle from the screen direction `r2` (screen point of the reference). */
export function screenAngle(c2, r2, p2, n, viewDir) {
  const a = Math.atan2(p2[1] - c2[1], p2[0] - c2[0]) - Math.atan2(r2[1] - c2[1], r2[0] - c2[0]);
  // y is down: a counter-clockwise turn (seen from the tip of n, n toward the viewer) is a falling screen angle
  return wrapAngle(dot(n, viewDir) < 0 ? -a : a);
}
/** Snap to `step` (default 15°) unless `free`. */
export const snapAngle = (a, free, step = Math.PI / 12) => (free ? a : Math.round(a / step) * step);
/** Add the smallest turn from `prev` to `a` onto `prev`, so a drag past ±180° keeps counting. */
export const unwrapNear = (a, prev) => prev + wrapAngle(a - prev);
