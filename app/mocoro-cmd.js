/* SPDX-License-Identifier: Apache-2.0 */
/**
 * mocoro-cmd.js — MOCORO: move, copy, rotate and scale the same objects in one command, picked once.
 *   pick objects (or take the selection), a base point, then: Move, Copy, Rotate, Scale, Base, Undo, eXit.
 * Move, Rotate and Scale act on the picked objects, which stay picked; Copy leaves copies behind and keeps the originals picked.
 * Every change goes through apply() of commands.js (MOVE, COPY, ROTATE, SCALE), so dimensions, hatches, attributes and constraints
 * follow as they do there. Enter, Escape or eXit ends; the whole run is one undo step. Undo inside takes back the last step.
 */
import { t } from './i18n.js';
import { commandRegistry, apply, followed } from './commands.js';
import { txEntity, mTranslate, mRotate, mScale, mAbout, angleOf, dist } from './geom.js';
import { moveAids } from './plan2d-aids-cmd.js';

const def = commandRegistry.add, opt = commandRegistry.option;

def('MOCORO', [], async (c) => {
  const ids = await c.select();
  if (!ids.size) return;
  const doc = c.doc;
  const top = () => doc.undoStack[doc.undoStack.length - 1];
  const start = top();   // the step under this run: what comes after it is folded into one at the end
  const steps = [];      // for Undo inside the command: { top, base } as they were before each step
  const menu = () => [opt('M', 'Move'), opt('C', 'Copy'), opt('R', 'Rotate'), opt('S', 'Scale'), opt('B', 'Base'), opt('U', 'Undo'), opt('X', 'eXit')];
  let base = await c.point(t('cmd.stretch.base'));
  let mode = '';

  const change = (src, m, copy, newBase = null) => {
    const before = { top: top(), base };
    apply(c, src, m, copy);
    if (top() === before.top) return;   // refused (a constraint, a Library size): nothing to take back, the base stays
    if (newBase) base = newBase;
    steps.push(before);
  };
  const undo = () => {
    const s = steps.pop();
    if (!s) { c.print(t('cmd.extend.nothing_undo_command')); return; }
    // one step may be more than one change (live drawings take back one at a time, as COPY's Undo does)
    while (top() !== s.top && doc.undo()) { doc.redoStack.length = 0; if (doc.liveHook) break; }
    base = s.base;
  };

  try {
    for (;;) {
      const src = [...ids].map((id) => doc.get(id)).filter(Boolean);
      if (!src.length) return;
      c.preview(null);
      c.host.setSelection(new Set(src.map((e) => e.id)));
      const options = menu();
      const from = base, solve = {};
      let r;
      if (mode === 'M') {
        c.preview((cur) => [...followed(c, src.map((e) => ({ id: e.id, entity: txEntity(e, mTranslate(cur.x - from.x, cur.y - from.y)) })), solve, false), ...moveAids(c, src, cur, from)]);
        r = await c.point(t('mocoro.move'), { base: from, none: true, options });
      } else if (mode === 'C') {
        c.preview((cur) => [...src.map((e) => txEntity(e, mTranslate(cur.x - from.x, cur.y - from.y))), ...moveAids(c, src, cur, from)]);
        r = await c.point(t('mocoro.copy'), { base: from, none: true, options });
      } else if (mode === 'R') {
        c.preview((cur) => followed(c, src.map((e) => ({ id: e.id, entity: txEntity(e, mAbout(from, mRotate(angleOf(from, cur)))) })), solve, false));
        r = await c.angle(t('cmd.mtext.rot'), { base: from, none: true, options });
      } else if (mode === 'S') {
        c.preview((cur) => { const k = Math.max(dist(from, cur), 1e-9); return src.map((e) => txEntity(e, mAbout(from, mScale(k)))); });
        r = await c.distance(t('cmd.scale.specify_scale_factor'), { base: from, none: true, options });
      } else if (mode === 'B') {
        r = await c.point(t('mocoro.base'), { base: from, none: true, options });
      } else {
        r = await c.keyword(t('mocoro.choose'), { options });
      }
      c.preview(null);
      if (r === null || r === undefined) return;   // Enter
      if (r.option) {
        if (r.option === 'X') return;
        if (r.option === 'U') undo();   // the mode stays: Copy goes on copying
        else mode = r.option;
        continue;
      }
      if (mode === 'M') { change(src, mTranslate(r.x - from.x, r.y - from.y), false, { x: r.x, y: r.y }); mode = ''; }
      else if (mode === 'C') change(src, mTranslate(r.x - from.x, r.y - from.y), true);
      else if (mode === 'R') { c.engine.lastRotation = r; change(src, mAbout(from, mRotate(r)), false); mode = ''; }
      else if (mode === 'S') {
        if (!(r > 0)) { c.print(t('cmd.invalid.distance')); continue; }
        change(src, mAbout(from, mScale(r)), false); mode = '';
      } else if (mode === 'B') { steps.push({ top: top(), base }); base = { x: r.x, y: r.y }; mode = ''; }
    }
  } finally {
    // one undo step for the run (the engine does the same; this also holds when the undo list is full)
    const at = start ? doc.undoStack.lastIndexOf(start) : -1;
    if (!start || at >= 0) doc.squash(at + 1, 'MOCORO');
  }
}, { helpKey: 'mocoro.help' });
