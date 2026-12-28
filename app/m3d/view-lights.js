/* SPDX-License-Identifier: Apache-2.0 */
/**
 * view-lights.js — MW.1729: the light sources of the modeling view (Settings › 3D look › Light sources), as data.
 * Canonical in lib/view-lights/; apps carry copies (node tools/view-lights/sync.mjs). DOM-free, no three.js, no words.
 *
 *   LIGHTS = main, fill, back, around. Each {on, strength 0…3}; main, fill and back also {az -180…180, el -90…90,
 *   follow 'view' | 'model'}. az 0 = from the front (the viewer's side), positive to the right; el positive from above.
 *   A look key is 'classic' | 'soft' (PartCraft's two lightings) or 'model' (ModelCraft). What is stored is only what the
 *   person changed, per key: { classic: { fill: { on: true } } }. Nothing stored = the picture as it always was.
 */
export const LIGHTS = Object.freeze(['main', 'fill', 'back', 'around']);
export const AIMED = Object.freeze(['main', 'fill', 'back']);
export const LIGHT_KEYS = Object.freeze(['classic', 'soft', 'model']);
export const MAX_STRENGTH = 3;

const DEG = 180 / Math.PI;
const tenth = (v) => Math.round(v * 10) / 10;
const aim = (x, y, z) => ({ az: tenth(Math.atan2(x, z) * DEG), el: tenth(Math.atan2(y, Math.hypot(x, z)) * DEG) });
const light = (on, strength, az, el, follow = 'view') => ({ on, strength, az, el, follow });

// PartCraft: the one directional light sits at [0.4, 0.8, 1] on the camera; around = the two-colour light (classic) or the surround (soft).
const PC = aim(0.4, 0.8, 1);
// ModelCraft: the sun light comes from [0.45, -0.75, 1] in the model (Z up): as view axes (right, up, front) that is [0.45, 1, 0.75].
const MC = aim(0.45, 1, 0.75);
const SIDE = { fill: light(false, 0.5, -50, 10), back: light(false, 0.4, 150, 45) };

const DEFAULTS = {
  classic: { main: light(true, 1.5, PC.az, PC.el), ...SIDE, around: { on: true, strength: 2.0 } },
  soft: { main: light(true, 0.65, PC.az, PC.el), ...SIDE, around: { on: true, strength: 0.85 } },
  model: { main: light(true, 1.4, MC.az, MC.el, 'model'), ...SIDE, around: { on: true, strength: 1.9 } },
};

/** The named set behind the Balanced button. */
export const BALANCED = Object.freeze({
  main: Object.freeze(light(true, 1.1, 35, 40)),
  fill: Object.freeze(light(true, 0.5, -55, 5)),
  back: Object.freeze(light(true, 0.4, 150, 45)),
  around: Object.freeze({ on: true, strength: 1.0 }),
});

const isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
const num = (v, lo, hi) => (typeof v === 'number' && Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : undefined);

/** One look's adjustments, untrusted → only known lights and fields, numbers clamped. */
export function cleanLights(v) {
  const out = {};
  if (!isObj(v)) return out;
  for (const name of LIGHTS) {
    const s = v[name];
    if (!isObj(s)) continue;
    const o = {};
    if (typeof s.on === 'boolean') o.on = s.on;
    const k = num(s.strength, 0, MAX_STRENGTH);
    if (k !== undefined) o.strength = k;
    if (name !== 'around') {
      const az = num(s.az, -180, 180), el = num(s.el, -90, 90);
      if (az !== undefined) o.az = az;
      if (el !== undefined) o.el = el;
      if (s.follow === 'view' || s.follow === 'model') o.follow = s.follow;
    }
    if (Object.keys(o).length) out[name] = o;
  }
  return out;
}
/** The stored value (all looks), untrusted → only known looks, only what differs from nothing. */
export function cleanAllLights(v) {
  const out = {};
  if (!isObj(v)) return out;
  for (const key of LIGHT_KEYS) {
    const c = cleanLights(v[key]);
    if (Object.keys(c).length) out[key] = c;
  }
  return out;
}
/** A full, fresh set: the numbers that reproduce the picture as it is without any adjustment. */
export function defaultsFor(key) {
  const d = DEFAULTS[LIGHT_KEYS.includes(key) ? key : 'classic'];
  return Object.fromEntries(LIGHTS.map((n) => [n, { ...d[n] }]));
}
/** Defaults with one look's adjustments on top. */
export function resolveLights(key, adjust) {
  const out = defaultsFor(key), a = cleanLights(adjust);
  for (const n of Object.keys(a)) Object.assign(out[n], a[n]);
  return out;
}
/** True when the light's direction or what it is fixed to is not the default one. */
export function isAimed(key, cfg, name) {
  const d = defaultsFor(key)[name], c = cfg[name];
  return c.az !== d.az || c.el !== d.el || c.follow !== d.follow;
}
/** The stored value with one field of one light changed (a value equal to the default is not kept). */
export function withLight(all, key, name, field, value) {
  const next = cleanAllLights(all);
  const look = { ...next[key] }, one = { ...look[name], [field]: value };
  if (value === defaultsFor(key)[name]?.[field]) delete one[field];
  look[name] = one;
  next[key] = look;
  return cleanAllLights(next);
}
/** The stored value with one look set to Balanced, or (null) back to its defaults. */
export function withSet(all, key, set) {
  const next = cleanAllLights(all);
  if (!set) delete next[key];
  else next[key] = cleanLights(set);
  return cleanAllLights(next);
}
/** Unit vector towards the light in view axes: x right, y up, z towards the viewer. */
export function lightDirection(az, el) {
  const a = az / DEG, e = el / DEG;
  return [Math.cos(e) * Math.sin(a), Math.sin(e), Math.cos(e) * Math.cos(a)];
}
