/* SPDX-License-Identifier: Apache-2.0 */
/**
 * units-line.js — UNITS as scripts and LISP routines answer -UNITS: length format 1 to 5, its precision, angle format 1 to 5, its precision,
 * the direction of angle 0, and whether angles run clockwise. DOM-free.
 *   unitsLine(c) → true when the answers that come are in that order (then it is done), false for UNITS' own questions
 */
import { t } from './i18n.js';
import { nextAnswers } from './routine-answers.js';
import { setLengthFormat, setAngleFormat, lengthFormatLabel, angleFormatName } from './commands.js';
import { unitsOf, aunitCode } from './units.js';

export async function unitsLine(c) {
  if (!c.engine.ahead || !/^\s*[1-5]\s*$/.test(String(nextAnswers(c)[0]?.i ?? nextAnswers(c)[0]))) return false;
  const m = c.doc.meta, cur = unitsOf(m);
  /** A whole number the check takes; Enter keeps `was`. Anything else is refused, so a routine stops there. */
  const whole = async (prompt, was, check) => {
    const r = await c.keyword(prompt, { none: true, options: [], accept: (s) => (/^\s*\d+\s*$/.test(s) && check(+s) !== null ? { n: check(+s) } : null) });
    return r?.value ? r.value.n : was;
  };
  const upTo8 = (n) => (n <= 8 ? n : null);
  const format = await whole(t('unitsline.length'), cur.lunits, (n) => (n >= 1 && n <= 5 ? n : null));
  const prec = format >= 4
    ? await whole(t('cmd.units.den'), format === cur.lunits ? cur.prec : 4, (n) => (Number.isInteger(Math.log2(n)) ? upTo8(Math.log2(n)) : null))
    : await whole(t('cmd.units.dec'), format === cur.lunits ? cur.prec : 4, upTo8);
  const was = aunitCode(m.aunits ?? 0), angle = await whole(t('unitsline.angle'), was + 1, (n) => (n >= 1 && n <= 5 ? n : null));
  const places = await whole(t('cmd.aunits.prec'), angle - 1 === was ? m.auprec ?? 4 : 4, upTo8);
  const zero = await c.keyword(t('unitsline.zero'), { none: true, options: [], accept: (s) => (Number.isFinite(parseFloat(s)) ? { a: parseFloat(s) } : null) });
  const turn = await c.keyword(t('unitsline.clockwise'), { options: [{ key: 'Y', label: t('opt.yes') }, { key: 'N', label: t('opt.no') }], default: 'N' });
  c.doc.change('UNITS', () => { setLengthFormat(c.doc, format, prec); setAngleFormat(c.doc, angle - 1, places); });   // all of it at the end, as one change
  c.print(t('unitsline.done', { length: lengthFormatLabel(format, prec), angle: angleFormatName(angle - 1) }));
  if (zero?.value?.a || (turn?.option || turn) === 'Y') c.print(t('unitsline.east'));
  return true;
}
