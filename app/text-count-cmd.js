/* SPDX-License-Identifier: Apache-2.0 */
/**
 * text-count-cmd.js — TCOUNT and TORIENT: texts of a drawing in one go. Registered through commands.js's registry when imported
 * (cadcraft.js; Node tests).
 *
 *   TCOUNT   select texts → the order (left to right, top to bottom, or as selected) → first number and step → before the text, after it, or
 *            in its place. Numbers keep the decimals typed: 1.0 and 0.5 give 1.0, 1.5, 2.0
 *   TORIENT  select texts → Enter: those that read upside down are turned round; or an angle for all. Each turns about its own middle
 *
 * Both take text, paragraph text and attribute definitions. DOM-free.
 */
import { t } from './i18n.js';
import { commandRegistry } from './commands.js';
import { changeable } from './propcmds.js';
import { mAbout, mRotate, normAngle, textCorners, txEntity } from './geom.js';
import { withPlain } from './mtext.js';
import { readNumber } from './units.js';

const def = commandRegistry.add, opt = commandRegistry.option;

async function texts(c, prompt) {
  const ids = await changeable(c, prompt), list = ids.filter((id) => c.doc.get(id).type === 'text');
  if (ids.length > list.length) c.print(t('scaletext.other', { n: ids.length - list.length }));
  return list;
}

/** "1,0.5" or "1" → { start, step, places }, or null. */
export function countSpec(text) {
  const parts = String(text).split(/[,;\s]+/).filter(Boolean);
  if (!parts.length || parts.length > 2) return null;
  const read = parts.map((p) => readNumber(p));
  if (!read.every((r) => r.ok)) return null;
  return { start: read[0].value, step: read[1]?.value ?? 1, places: Math.max(...parts.map((p) => (/\.(\d+)$/.exec(p)?.[1].length || 0))) };
}

/** The texts in counting order: 'X' left to right, 'Y' top to bottom, else as they came. Texts in one row (or column) count as level. */
export function countOrder(list, by) {
  if (by !== 'X' && by !== 'Y') return list;
  const near = Math.max(...list.map((e) => e.h)) / 2, a = by === 'X' ? (e) => e.x : (e) => -e.y, b = by === 'X' ? (e) => -e.y : (e) => e.x;
  const rows = [];
  for (const e of list.slice().sort((p, q) => a(p) - a(q))) { const row = rows[rows.length - 1]; if (row && a(e) - a(row[0]) <= near) row.push(e); else rows.push([e]); }
  return rows.flatMap((row) => row.sort((p, q) => b(p) - b(q)));
}

def('TCOUNT', [], async (c) => {
  const ids = await texts(c, t('tcount.select'));
  if (!ids.length) return;
  const last = (c.engine.tcount ||= { by: 'S', spec: '1,1', place: 'P' });
  const by = await c.keyword(t('tcount.order'), { options: [opt('X', 'X'), opt('Y', 'Y'), opt('S', t('tcount.selected'))], default: last.by });
  last.by = by?.option || by;
  let spec;
  for (;;) {
    const s = (await c.string(t('tcount.numbers'), { default: last.spec })).trim();
    spec = countSpec(s);
    if (spec) { last.spec = s; break; }
    c.print(t('tcount.bad'));
  }
  const pl = await c.keyword(t('tcount.place'), { options: [opt('O', t('tcount.overwrite')), opt('P', t('tcount.prefix')), opt('S', t('tcount.suffix'))], default: last.place });
  const place = last.place = pl?.option || pl;
  c.doc.change('TCOUNT', () => {
    countOrder(ids.map((id) => c.doc.get(id)), last.by).forEach((e, i) => {
      const n = (spec.start + spec.step * i).toFixed(spec.places), put = (s) => (place === 'O' ? n : place === 'P' ? n + ' ' + s : s + ' ' + n);
      const o = withPlain(e, { ...e, s: put(String(e.s)) });
      if (o.field) delete o.field;   // a number now, no field any more
      c.doc.update(e.id, o);
    });
  });
  c.print(t('tcount.done', { n: ids.length }));
}, { help: () => t('tcount.help') });

/** The text turned to `rot` about its middle (null: turned half round when it reads upside down). The same object when it stays. */
export function oriented(e, rot) {
  const now = normAngle(e.rot || 0), deg = now * 180 / Math.PI;
  const to = rot === null ? (deg > 90.001 && deg <= 270.001 ? now + Math.PI : now) : rot;
  if (Math.abs(Math.sin((to - now) / 2)) < 1e-9) return e;
  const k = textCorners(e), mid = { x: (k[0].x + k[2].x) / 2, y: (k[0].y + k[2].y) / 2 };
  return txEntity(e, mAbout(mid, mRotate(to - now)));
}

def('TORIENT', [], async (c) => {
  const ids = await texts(c, t('torient.select'));
  if (!ids.length) return;
  const a = await c.angle(t('torient.ask'), { none: true });
  const made = ids.map((id) => c.doc.get(id)).map((e) => [e, oriented(e, typeof a === 'number' ? a : null)]).filter(([e, o]) => o !== e);
  if (made.length) c.doc.change('TORIENT', () => { for (const [e, o] of made) c.doc.update(e.id, o); });
  c.print(t('torient.done', { n: made.length }));
}, { help: () => t('torient.help') });
