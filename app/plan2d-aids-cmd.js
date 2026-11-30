/* SPDX-License-Identifier: Apache-2.0 */
/**
 * plan2d-aids-cmd.js — the host side of the drafting aids (0.12 PLAN2D.7). Rules: plan2d/aids.js (DOM-free).
 *
 *   moveAids(c, src, cur, base) → [preview objects]   while MOVE / COPY drags walls: a dimension line and the clear distance to the
 *        nearest wall that runs parallel to the moving one (the walls being moved do not count). [] for anything else.
 *   wallLengthLabel(c, a, b) → text object | null      the wall being drawn shows its own length on the preview
 *
 * A typed distance at the second point of MOVE (M, base point, then 500) already moves the objects that far towards the pointer
 * (the point prompt's direct distance entry); nothing here changes that.
 */
import { t } from './i18n.js';
import { isWall, model } from './plan2d/walls.js';
import { nearestParallel } from './plan2d/aids.js';
import { shapeLabel } from './fill-edit.js';

const fmt = (c, v) => (c.engine?.fmtDistance ? c.engine.fmtDistance(v) : String(Math.round(v * 1e4) / 1e4));
const cache = new WeakMap();   // doc → { version, walls }

function wallsOf(doc) {
  const hit = cache.get(doc);
  if (hit && hit.version === doc.version) return hit.walls;
  const walls = [];
  for (const e of doc.space.values()) if (isWall(e)) { const m = model(e); if (m) walls.push({ id: e.id, a: { x: m.a.x, y: m.a.y }, b: { x: m.b.x, y: m.b.y }, t: m.t }); }
  cache.set(doc, { version: doc.version, walls });
  return walls;
}

/** A preview aid must never get in the way of the move: any trouble means no aid (the last one is kept in c.engine.aidsError for the tests). */
export function moveAids(c, src, cur, base) {
  try { return moveAidsNow(c, src, cur, base); } catch (err) { if (c.engine) c.engine.aidsError = String(err && err.stack || err); return []; }
}
function moveAidsNow(c, src, cur, base) {
  if (!src.some(isWall)) return [];
  const dx = cur.x - base.x, dy = cur.y - base.y;
  if (!(Math.hypot(dx, dy) > 1e-9)) return [];
  const moving = new Set(src.map((e) => e.id));
  const others = wallsOf(c.doc).filter((w) => !moving.has(w.id));
  if (!others.length) return [];
  let best = null;
  for (const e of src) {
    if (!isWall(e)) continue;
    const m = model(e);
    if (!m) continue;
    const seg = { id: e.id, a: { x: m.a.x + dx, y: m.a.y + dy }, b: { x: m.b.x + dx, y: m.b.y + dy }, t: m.t };
    const np = nearestParallel(seg, others);
    if (np && (!best || np.centre < best.centre)) best = np;
  }
  if (!best) return [];
  const out = [{ type: 'line', x1: best.from.x, y1: best.from.y, x2: best.to.x, y2: best.to.y }];
  const lab = shapeLabel(c, best.from, best.to, t('plan2d.aids.gap', { d: fmt(c, best.gap) }));
  if (lab) out.push(lab);
  return out;
}

export function wallLengthLabel(c, a, b, clear = 0) {
  const L = Math.hypot(b.x - a.x, b.y - a.y);
  if (!(L > 1e-9)) return null;
  return shapeLabel(c, a, b, fmt(c, L), clear);
}
