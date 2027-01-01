/* SPDX-License-Identifier: Apache-2.0 */
/**
 * oops-cmd.js — three small editing commands. Registered through commands.js's registry when imported (cadcraft.js; Node tests).
 *
 *   OOPS     bring back what the last ERASE, BLOCK or WBLOCK took away, and keep what was done since (Undo would take that back too)
 *   BASE     the drawing's base point: the point that goes to the insertion point when this drawing is put into another one (INSBASE)
 *   REVERSE  turn lines, polylines and splines round: their first point becomes the last. A linetype with text reads the other way
 *
 * The commands that erase leave what they took in `doc.erased` ({ map, gone: the removals, blocks: the definitions that went with them, as a
 * table's }), for this session only. DOM-free.
 */
import { t } from './i18n.js';
import { commandRegistry } from './commands.js';
import { changeable } from './propcmds.js';
import { planCopy, applyCopy } from './blockcopy.js';
import { reversePoly } from './spline-cmd.js';
import { reverse as reverseSpline } from './spline.js';
import { turnTies } from './dims-assoc.js';
import { formatLength, unitsOf } from './units.js';

const def = commandRegistry.add;

const sameBlock = (a, b) => a === b || (!!a && !!b && JSON.stringify(a) === JSON.stringify(b));

def('OOPS', [], async (c) => {
  const doc = c.doc, last = doc.erased;
  if (!last) { c.print(t('oops.none')); return; }
  if (last.map !== doc.space) { c.print(t('oops.elsewhere')); return; }
  const away = last.gone.filter((op) => !doc.get(last.now?.get(op.id) ?? op.id)), kept = (last.blocks || []).filter((b) => !sameBlock(b, doc.blocks.get(b.name)));
  const gone = away.filter(({ before: e }) => e.type !== 'insert' || doc.blocks.has(e.block) || kept.some((b) => b.name === e.block));
  if (away.length > gone.length) c.print(t('oops.noblock', { n: away.length - gone.length }));
  if (!gone.length) { if (!away.length) c.print(t('oops.here')); return; }
  let back = [];
  doc.change('OOPS', () => {
    const src = { blocks: kept, entities: gone.map((op) => op.before) };
    const { names } = applyCopy(doc, src, planCopy(doc, src, { refs: true }), 'keep');   // a table drawn since may have taken the name: then it gets another
    back = doc.restoreAll(gone.map((op) => (names.has(op.before.block) ? { ...op, before: { ...op.before, block: names.get(op.before.block) } } : op)));
  });
  last.now = new Map([...(last.now || []), ...back]);   // in a live session they have new ids
  c.print(t('oops.done', { n: gone.length }));
}, { noRepeat: true, keepSelection: true, help: () => t('oops.help') });

def('BASE', [], async (c) => {
  if (!c.doc.inModel) { c.print(t('base.sheet')); if (c.engine.ahead?.().length) await c.point(t('base.ask'), { none: true }); return; }   // a routine's point is read all the same
  const now = c.doc.meta.insbase || { x: 0, y: 0 }, u = unitsOf(c.doc.meta);
  const p = await c.point(t('base.ask') + ' <' + [now.x, now.y].map((v) => formatLength(v, u.lunits, u.luprec)).join(',') + '>', { none: true });
  if (!p || (p.x === now.x && p.y === now.y)) return;
  c.doc.change('BASE', () => c.doc.setMeta({ insbase: { x: p.x, y: p.y } }));
}, { noRepeat: true, keepSelection: true, help: () => t('base.help') });

/** The object turned round, or null for a kind that has no direction to turn. */
export function reversed(e) {
  if (e.type === 'poly') return reversePoly(e);
  if (e.type === 'spline') return reverseSpline(e);
  if (e.type !== 'line') return null;
  const o = { ...e, x1: e.x2, y1: e.y2, x2: e.x1, y2: e.y1 };
  delete o.z1; delete o.z2;
  if (e.z2) o.z1 = e.z2;
  if (e.z1) o.z2 = e.z1;
  return o;
}

def('REVERSE', [], async (c) => {
  const ids = await changeable(c, t('reverse.select'));
  if (!ids.length) return;
  const held = new Set(c.doc.constraints.flatMap((k) => k.refs.map((r) => r.e)));   // a constraint names an end: turning the object would pull it round
  let n = 0, other = 0, tied = 0;
  c.doc.change('REVERSE', () => {
    for (const id of ids) {
      const e = c.doc.get(id), o = reversed(e);
      if (!o) { other++; continue; }
      if (held.has(id)) { tied++; continue; }
      turnTies(c.doc, e);
      c.doc.update(id, o);
      n++;
    }
  });
  if (other) c.print(t('reverse.other', { n: other }));
  if (tied) c.print(t('reverse.constrained', { n: tied }));
  c.print(t('reverse.done', { n }));
}, { help: () => t('reverse.help') });
