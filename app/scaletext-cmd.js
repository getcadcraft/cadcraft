/* SPDX-License-Identifier: Apache-2.0 */
/**
 * scaletext-cmd.js — SCALETEXT and JUSTIFYTEXT: many texts at once, each in its own place. Registered through commands.js's registry when
 * imported (cadcraft.js; Node tests).
 *
 *   SCALETEXT    select objects → the point of each text that stays (Existing: its own insertion point) → a new height, or Match object or Scale
 *                factor. A paragraph's width grows with it, so its lines break where they did.
 *   JUSTIFYTEXT  select objects → a justification: the insertion point moves, the text does not
 *
 * Both take text, paragraph text and attribute definitions; other objects in the selection are left out. DOM-free.
 */
import { t } from './i18n.js';
import { commandRegistry } from './commands.js';
import { changeable } from './propcmds.js';
import { mAbout, mScale, textCorners, txEntity } from './geom.js';
import { formatLength, unitsOf } from './units.js';

const def = commandRegistry.add, opt = commandRegistry.option;

/** Every justification by its letters, as TEXT has them. */
const JUST = {
  L: ['left', 'baseline'], C: ['center', 'baseline'], M: ['center', 'middle'], R: ['right', 'baseline'],
  TL: ['left', 'top'], TC: ['center', 'top'], TR: ['right', 'top'], ML: ['left', 'middle'], MC: ['center', 'middle'], MR: ['right', 'middle'],
  BL: ['left', 'bottom'], BC: ['center', 'bottom'], BR: ['right', 'bottom'],
};
const justOptions = () => [opt('L', 'Left'), opt('C', 'Center'), opt('M', 'Middle'), opt('R', 'Right'), ...Object.keys(JUST).slice(4).map((k) => opt(k, k))];
const lines = (e) => e.ww > 0 || e.ml || String(e.s).includes('\n');

/** The text with justification `key`, where it is now: only its insertion point moves. A paragraph has no baseline: Left, Center and Right are its top. */
export function rejustify(e, key) {
  const [ha, v] = JUST[key], va = v === 'baseline' && lines(e) ? 'top' : v;
  if ((e.ha || 'left') === ha && (e.va || 'baseline') === va) return e;
  const o = { ...e, ha, va }, a = textCorners(e)[0], b = textCorners(o)[0];
  return { ...o, x: e.x + a.x - b.x, y: e.y + a.y - b.y };
}

/** The text at height `h`, its point for `key` (E: the insertion point) left where it is. */
export function resized(e, h, key) {
  const p = key === 'E' ? e : rejustify(e, key), k = h / e.h;
  return txEntity(e, mAbout({ x: p.x, y: p.y }, mScale(k, k)));
}

/** The texts of a selection that can be changed; says how many other objects are left out. */
async function texts(c, prompt) {
  const ids = await changeable(c, prompt), list = ids.filter((id) => c.doc.get(id).type === 'text');
  if (ids.length > list.length) c.print(t('scaletext.other', { n: ids.length - list.length }));
  return list;
}
const change = (c, label, ids, fn) => {
  const made = ids.map((id) => [id, c.doc.get(id)]).map(([id, e]) => [id, fn(e), e]).filter(([, o, e]) => o !== e);
  if (made.length) c.doc.change(label, () => { for (const [id, o] of made) c.doc.update(id, o); });
  return made.length;
};

def('SCALETEXT', [], async (c) => {
  const ids = await texts(c, t('scaletext.select'));
  if (!ids.length) return;
  const E = c.engine, last = (E.scaletext ||= { base: 'E', k: 1 });
  const b = await c.keyword(t('scaletext.base'), { options: [opt('E', t('opt.existing')), ...justOptions()], default: last.base });
  last.base = b?.option || b;
  let h = null, k = null;
  for (;;) {
    const a = await c.distance(t('scaletext.height'), { default: c.doc.get(ids[0]).h, options: [opt('M', t('scaletext.match')), opt('S', t('scaletext.factor'))] });
    if (a?.option === 'M') {
      const p = await c.entity(t('scaletext.pick'), { none: true }), e = p && c.doc.get(p.id);
      if (!e) continue;
      if (e.type !== 'text') { c.print(t('scaletext.nottext')); continue; }
      h = e.h;
      const u = unitsOf(c.doc.meta);
      c.print(t('scaletext.matched', { h: formatLength(h, u.lunits, u.luprec) }));
    } else if (a?.option === 'S') {
      k = await c.number(t('scaletext.askfactor'), { default: last.k });
      if (!(k > 0)) { k = null; c.print(t('scaletext.positive')); continue; }
      last.k = k;
    } else if (a > 0) h = a;
    else { c.print(t('scaletext.positive')); continue; }
    break;
  }
  const n = change(c, 'SCALETEXT', ids, (e) => { const to = h ?? e.h * k; return to === e.h ? e : resized(e, to, last.base); });
  c.print(t('scaletext.done', { n }));
}, { help: () => t('scaletext.help') });

def('JUSTIFYTEXT', [], async (c) => {
  const ids = await texts(c, t('justifytext.select'));
  if (!ids.length) return;
  const k = await c.keyword(t('justifytext.ask'), { options: justOptions(), default: c.engine.justifytext || 'L' });
  const key = c.engine.justifytext = k?.option || k;
  c.print(t('justifytext.done', { n: change(c, 'JUSTIFYTEXT', ids, (e) => rejustify(e, key)) }));
}, { help: () => t('justifytext.help') });
