/* SPDX-License-Identifier: Apache-2.0 */
/**
 * grip-actions.js: what a hot grip can do to the whole selection (MW.1217), DOM-free.
 * Space or Enter steps Stretch → Move → Rotate → Scale → Mirror; the grip is the base point. Stretch is the
 * ordinary grip move (one grip of one object) and is not handled here; the other four go through the same
 * transform MOVE, ROTATE, SCALE and MIRROR use (geom.js txEntity).
 *
 * typed: for move a distance (drawing units) along the pointer's direction, for rotate an angle in radians,
 * for scale a factor. null or undefined: the value comes from the point `to`.
 */
import { txEntity, mTranslate, mRotate, mScale, mMirror, mAbout, angleOf, dist } from './geom.js';

export const ACTIONS = Object.freeze(['stretch', 'move', 'rotate', 'scale', 'mirror']);

/** The action after this one (nothing or unknown counts as stretch); after mirror comes stretch. */
export const next = (action) => ACTIONS[(Math.max(0, ACTIONS.indexOf(action)) + 1) % ACTIONS.length];

/** Grips that keep their own meaning and get no step: hatch, wall, dynamic or parametric block and dimension text grips. */
export function steps(entity, key, shape) {
  return !!entity && !shape && entity.type !== 'hatch' && !/^(wall:|bp:|dyn:)/.test(String(key)) && !(entity.type === 'dim' && key === 'tp');
}

const has = (v) => v !== null && v !== undefined;

/** → { m } (the matrix), { error: 'direction' | 'factor' | 'mirror' } for what cannot be done. */
export function matrix(action, base, to, typed) {
  if (action === 'move') {
    if (!has(typed)) return { m: mTranslate(to.x - base.x, to.y - base.y) };
    const d = dist(base, to);
    if (!(d > 1e-12) || !Number.isFinite(typed)) return { error: 'direction' };
    return { m: mTranslate(((to.x - base.x) / d) * typed, ((to.y - base.y) / d) * typed) };
  }
  if (action === 'rotate') {
    const a = has(typed) ? typed : angleOf(base, to);
    return Number.isFinite(a) ? { m: mAbout(base, mRotate(a)) } : { error: 'direction' };
  }
  if (action === 'scale') {
    const s = has(typed) ? typed : dist(base, to);
    return s > 1e-12 && Number.isFinite(s) ? { m: mAbout(base, mScale(s)) } : { error: 'factor' };
  }
  if (action === 'mirror') return dist(base, to) > 1e-12 ? { m: mMirror(base, to) } : { error: 'mirror' };
  return { error: 'direction' };
}

/** → { m, entities: changed copies (ids kept) } or { error }. The given objects are not touched. */
export function apply(action, entities, base, to, typed) {
  const r = matrix(action, base, to, typed);
  return r.error ? r : { m: r.m, entities: entities.map((e) => txEntity(e, r.m)) };
}
