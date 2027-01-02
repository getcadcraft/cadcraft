/* SPDX-License-Identifier: Apache-2.0 */
/**
 * purge-line.js — -PURGE with its answers, as LISP routines and scripts of other programs give them: the kind, the names and whether
 * to ask for each one: (command "_.-PURGE" "_LA" "*" "_N"). DOM-free; what nothing uses is purge-list.js.
 *
 *   purgeLine(c)        → true when the routine, script or button that started the command gives these answers next, and they were used.
 *                         false = nothing of the kind comes next: -PURGE then removes unused blocks without a question, as it always did
 *   sayPurged(print, r) the lines after a purge (also the PURGE dialog's)
 *
 * `engine.ahead`, set by whoever types the answers (lisp/host-cad.js, agents.js, mytools-ui.js), returns what it will type next; null = a person types.
 */
import { t } from './i18n.js';
import { unused, purge, KINDS } from './purge-list.js';
import { wcmatch } from './lisp/wild.js';
import { kindWords } from './materials-words.js';

/** Key, English word, and our kind of thing; without one the drawing keeps nothing of it, so there is nothing to purge. */
const TYPES = [['B', 'Blocks', 'block'], ['DE', 'DEtailviewstyles'], ['D', 'Dimstyles', 'dimStyle'], ['G', 'Groups'], ['LA', 'LAyers', 'layer'], ['LT', 'LTypes', 'linetype'], ['MA', 'MAterials', 'material'],
  ['MU', 'MUltileaderstyles', 'mleaderStyle'], ['P', 'Plotstyles'], ['SH', 'SHapes'], ['ST', 'textSTyles', 'textStyle'], ['M', 'Mlinestyles'], ['SE', 'SEctionviewstyles'], ['T', 'Tablestyles', 'tableStyle'], ['V', 'Visualstyles'],
  ['R', 'Regapps'], ['A', 'All']];
const word = (s) => (typeof s === 'string' ? s.trim().replace(/^_/, '').toUpperCase() : '');
const typeOf = (s) => { const w = word(s); return w ? TYPES.find(([k]) => k === w) || TYPES.find(([k, name]) => w.length >= k.length && name.toUpperCase().startsWith(w)) : undefined; };
const YES_NO = /^(Y|YES|N|NO)$/;
const kindName = (kind) => (kind === 'material' ? kindWords() : t('purgeui.kind.' + kind.toLowerCase()));

export function sayPurged(print, r) {
  if (!r.removed.length) { print(t('purgeui.nothing')); return; }
  const by = new Map();
  for (const x of r.removed) (by.get(x.kind) || by.set(x.kind, []).get(x.kind)).push(x.name);
  print(t('purgeui.removed', { n: r.removed.length, count: r.removed.length }));
  for (const [kind, names] of by) print('  ' + kindName(kind) + ': ' + names.slice(0, 40).join(', ') + (names.length > 40 ? ' …' : ''));
  if (r.freed) print(t('purgeui.again'));
}

export async function purgeLine(c) {
  const next = c.engine.ahead?.() || [];
  if (!typeOf(next[0]) || typeof next[1] !== 'string' || !YES_NO.test(word(next[2]))) return false;
  if (/^B/.test(word(next[0])) && (Array.isArray(next[3]) || /[,<@]/.test(next[3]))) return false;   // BLOCK, a name there is, Yes and the base point
  const yesNo = [{ key: 'Y', label: t('opt.yes'), en: 'Yes' }, { key: 'N', label: t('opt.no'), en: 'No' }];
  const k = await c.keyword(t('purgeline.type'), { options: TYPES.map(([key, label]) => ({ key, label })) });
  const names = String(await c.string(t('purgeline.names'), { word: true, default: '*' }) ?? '').trim() || '*';
  const each = ((await c.keyword(t('purgeline.verify'), { options: yesNo, default: 'Y' }))?.option ?? 'Y') === 'Y';
  const type = typeOf(k?.option ?? k), kinds = type[0] === 'A' ? KINDS : [type[2]];
  const picks = unused(c.doc, { sizes: false }).filter((g) => kinds.includes(g.kind)).flatMap((g) => g.items.map(({ name }) => ({ kind: g.kind, name }))).filter((p) => wcmatch(p.name.toUpperCase(), names.toUpperCase()));
  const keep = [];
  for (const p of picks) {
    if (!each || ((await c.keyword(t('purgeline.one', { kind: kindName(p.kind), name: p.name }), { options: yesNo, default: 'N' }))?.option ?? 'N') === 'Y') keep.push(p);
  }
  sayPurged((s) => c.print(s), keep.length ? purge(c.doc, keep) : { removed: [], freed: 0 });
  return true;
}
