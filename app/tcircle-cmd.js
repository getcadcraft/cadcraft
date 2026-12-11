/* SPDX-License-Identifier: Apache-2.0 */
/**
 * tcircle-cmd.js — TCIRCLE (0.14 MW.163): a circle, slot or rectangle round each chosen text. Registered through
 * commands.js's registry when imported (cadcraft.js; Node tests).
 *
 *   TCIRCLE  select texts → offset factor (0–5, the gap as a share of the text height) → [Circles / Slots / Rectangles]
 *            → [Variable / Constant] size → (Constant slots and rectangles: hold [Width / Height / Both])
 *
 * The box is the text's own measured box (geom.js textLayout: its real lines, not a paragraph's frame width) in its turned
 * frame, grown by factor × text height on every side. A circle is centered on it with its diagonal as diameter. A rectangle
 * is the grown box. A slot is the grown box with a half circle added outward on each of its two short sides. The frames are
 * plain circles and closed polylines on their text's layer, color ByLayer, made in one undo step; they do not follow the text.
 */
import { t } from './i18n.js';
import { commandRegistry } from './commands.js';
import { textLayout } from './geom.js';

const opt = commandRegistry.option;
export const TCIRCLE_OFFSET = 0.35;

/** A text TCIRCLE can frame: it has a height and some words. */
export const framable = (e) => e?.type === 'text' && e.h > 0 && String(e.s ?? '').trim() !== '';

/** The text's box grown by factor × height → { cx, cy (world center), w, h, rot }. */
export function frameBox(e, factor = TCIRCLE_OFFSET) {
  const b = textLayout(e).box, m = factor * e.h, rot = e.rot || 0;
  const x = b.x + b.w / 2, y = b.y + b.h / 2, c = Math.cos(rot), s = Math.sin(rot);
  return { cx: e.x + x * c - y * s, cy: e.y + x * s + y * c, w: b.w + 2 * m, h: b.h + 2 * m, rot };
}

/**
 * Frames of one size. `hold` = 'W' | 'H' | 'B' for slots and rectangles; circles take the largest diameter whatever it says.
 * Each frame keeps its own center and turn.
 */
export function constantBoxes(boxes, shape, hold = 'B') {
  if (!boxes.length) return [];
  let w = 0, h = 0, d = 0;
  for (const b of boxes) { w = Math.max(w, b.w); h = Math.max(h, b.h); d = Math.max(d, Math.hypot(b.w, b.h)); }
  if (shape === 'C') return boxes.map((b) => ({ ...b, d }));
  return boxes.map((b) => ({ ...b, w: hold === 'H' ? b.w : w, h: hold === 'W' ? b.h : h }));
}

/** One box → the frame's geometry: shape 'C' circle, 'S' slot, 'R' rectangle. */
export function frameEntity(box, shape) {
  const { cx, cy, w, h, rot } = box;
  if (shape === 'C') return { type: 'circle', cx, cy, r: (box.d ?? Math.hypot(w, h)) / 2 };
  const c = Math.cos(rot), s = Math.sin(rot);
  // corners counterclockwise from bottom left; a bulge of 1 on a side is a half circle outward from it
  const pts = [[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]]
    .map(([x, y]) => ({ x: cx + x * c - y * s, y: cy + x * s + y * c, b: 0 }));
  if (shape === 'S') {
    const first = h <= w ? 1 : 0;   // the short sides: left and right (sides 1 and 3) unless the box is taller than wide
    pts[first].b = 1; pts[first + 2].b = 1;
  }
  return { type: 'poly', closed: true, pts };
}

/** The frames for `texts` (all framable), each on its text's layer and at its elevation, color ByLayer. */
export function framesFor(texts, { factor = TCIRCLE_OFFSET, shape = 'C', constant = false, hold = 'B' } = {}) {
  let boxes = texts.map((e) => frameBox(e, factor));
  if (constant) boxes = constantBoxes(boxes, shape, hold);
  return boxes.map((b, i) => {
    const e = texts[i];
    return { ...frameEntity(b, shape), layer: e.layer, color: null, ...(Number.isFinite(e.z) && e.z ? { z: e.z } : {}) };
  });
}

const choose = async (c, prompt, options, def) => {
  const k = await c.keyword(prompt, { options, default: def });
  return k?.option ?? k;
};

commandRegistry.add('TCIRCLE', [], async (c) => {
  const set = await c.select(t('tcircle.select'));
  const picked = [...(set || [])].map((id) => c.doc.get(id)).filter(Boolean);
  if (!picked.length) { c.print(t('tcircle.none')); return; }
  const texts = picked.filter(framable);
  const other = picked.filter((e) => e.type !== 'text');
  const empty = picked.length - texts.length - other.length;
  const skipped = () => {
    if (other.length) c.print(t('tcircle.nottext', { n: other.length }));
    if (other.some((e) => e.type === 'insert')) c.print(t('tcircle.inblock'));
    if (empty) c.print(t('tcircle.empty', { n: empty }));
  };
  if (!texts.length) { skipped(); c.print(t('tcircle.none')); return; }
  let factor;
  for (;;) {
    factor = await c.number(t('tcircle.offset'), { default: c.engine.lastTcircleOffset ?? TCIRCLE_OFFSET });
    if (typeof factor === 'number' && factor >= 0 && factor <= 5) break;
    if (typeof factor !== 'number') return;
    c.print(t('tcircle.badoffset'));
  }
  c.engine.lastTcircleOffset = factor;
  const shape = await choose(c, t('tcircle.shape'), [opt('C', 'Circles'), opt('S', 'Slots'), opt('R', 'Rectangles')], 'C');
  if (!shape) return;
  const size = await choose(c, t('tcircle.size'), [opt('V', 'Variable'), opt('C', 'Constant')], 'V');
  if (!size) return;
  const constant = size === 'C';
  let hold = 'B';
  if (constant && shape !== 'C') {
    hold = await choose(c, t('tcircle.hold'), [opt('W', 'Width'), opt('H', 'Height'), opt('B', 'Both')], 'B');
    if (!hold) return;
  }
  const frames = framesFor(texts, { factor, shape, constant, hold });
  c.doc.change('TCIRCLE', () => { for (const f of frames) c.doc.add(f); });
  c.print(t('tcircle.done', { n: frames.length }));
  skipped();
}, { help: () => t('tcircle.help') });
