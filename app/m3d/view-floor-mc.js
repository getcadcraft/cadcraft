/* SPDX-License-Identifier: Apache-2.0 */
/**
 * view-floor-mc.js: the floor grid and the turntable of ModelCraft's view (0.13 ORS4.33; session model-13). DOM-free apart from
 * the animation frame the spin asks for; the numbers are plain 64-bit doubles (rule: numerical accuracy).
 *
 *   niceStep(span)            a step of 1, 2 or 5 x 10^k that puts about ten lines across `span` (model units)
 *   floorGridLines(R, step)   the grid lines of a square floor [-n step, n step]^2 as flat [x1,y1,x2,y2, ...] pairs in the floor's
 *                             own frame; the two lines through the origin are listed LAST (so a caller can draw them stronger);
 *                             never more than 2 x 81 lines whatever R is
 *   belowAmount(dir, up, eyeHeight), belowFade(), belowLines()   MW.1551: the grid and ground seen from underneath
 *   createSpin({cam, onFrame, speed})   .start() / .stop() / .toggle() / .on; turns the camera about its target at `speed`
 *                             degrees a second, with the real elapsed time (not a step per frame), and stops by itself when
 *                             .stop() is called by the pointer or keyboard
 */

/** 1, 2 or 5 times a power of ten, at least span / 10 (so there are never fewer than about ten lines). */
export function niceStep(span) {
  if (!(span > 0) || !Number.isFinite(span)) return 1;
  const raw = span / 10, p = Math.pow(10, Math.floor(Math.log10(raw))), m = raw / p;
  const k = m <= 1 ? 1 : m <= 2 ? 2 : m <= 5 ? 5 : 10;
  return k * p;
}

/** The lines of a floor grid reaching at least `R` from the origin. Returns { step, n, lines: Float64Array } (x1,y1,x2,y2 per line). */
export function floorGridLines(R, step = niceStep(R)) {
  const n = Math.min(40, Math.max(1, Math.ceil(R / step)));
  const e = n * step, out = [];
  for (let i = -n; i <= n; i++) {
    if (i === 0) continue;
    const c = i * step;
    out.push(c, -e, c, e, -e, c, e, c);
  }
  out.push(0, -e, 0, e, -e, 0, e, 0);   // the two through the origin last
  return { step, n, extent: e, lines: Float64Array.from(out) };
}

/** The view counts as fully from below once it looks up this steeply; between edge-on and there the change is eased. */
export const BELOW_EASE = Math.sin((6 * Math.PI) / 180);

/**
 * How far the view looks at a flat grid or ground from its under side: 0 (from above or edge-on) … 1, eased so turning
 * through edge-on never jumps. `dir` = the unit view direction (from the eye into the scene), `up` = the plane's unit up
 * direction, both [x, y, z]. `eyeHeight` (perspective only) = the eye's height above the plane: an eye above the plane
 * sees its top side however far up the view tilts.
 */
export function belowAmount(dir, up, eyeHeight = null) {
  if (eyeHeight !== null && eyeHeight > 0) return 0;
  const d = dir[0] * up[0] + dir[1] * up[1] + dir[2] * up[2];
  const t = Math.max(0, Math.min(1, d / BELOW_EASE));
  return t * t * (3 - 2 * t);
}

/** The strength left of a fill or shadow: 1 from above; from fully below the setting (0 … 100 %). */
export const belowFade = (amount, percent) => 1 - amount * (1 - cleanBelow(percent) / 100);

/** The setting as a whole number of percent, 0 … 100 (100 = as without it). */
export const cleanBelow = (v) => (Number.isFinite(v) ? Math.max(0, Math.min(100, Math.round(v))) : 100);

/** The floor grid's lines thin to a third of their strength at 0 %, so the lines alone remain and the underside reads. */
export const belowLines = (amount, percent) => 1 - (1 - belowFade(amount, percent)) * (2 / 3);

/** A turntable: the camera goes round its target about the blue axis. `now` and `raf` can be replaced by a test. */
export function createSpin({ cam, onFrame = () => {}, speed = 15, now = () => performance.now(), raf = (f) => requestAnimationFrame(f), cancel = (h) => cancelAnimationFrame(h) }) {
  let on = false, last = 0, handle = 0, dir = 1;
  function tick() {
    handle = 0;
    if (!on) return;
    const t = now(), dt = Math.min(0.1, Math.max(0, (t - last) / 1000)); last = t;
    // cam.orbit(dx, 0) turns by dx * 0.008 * orbitSpeed radians; ask for the angle this frame covers
    const rad = (speed * dt * Math.PI) / 180 * dir, k = 0.008 * (cam.orbitSpeed || 1);
    cam.orbit(-rad / k, 0, null, cam.orbitStyle && cam.orbitStyle !== 'upright' ? 'vertical' : 'upright');   // MW.1782: a turntable keeps a rolled view's tilt
    onFrame();
    handle = raf(tick);
  }
  const api = {
    get on() { return on; },
    start(d = 1) { if (on) return; dir = d < 0 ? -1 : 1; on = true; last = now(); handle = raf(tick); },
    stop() { if (!on) return false; on = false; if (handle) cancel(handle); handle = 0; return true; },
    toggle() { if (on) api.stop(); else api.start(); return on; },
    get speed() { return speed; }, set speed(v) { if (Number.isFinite(v)) speed = Math.max(1, Math.min(90, v)); },
  };
  return api;
}
