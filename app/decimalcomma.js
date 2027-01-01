/* SPDX-License-Identifier: Apache-2.0 */
/**
 * decimalcomma.js — a decimal comma for TYPED values, as a setting that is off by default (0.12 ORS2.7). DOM-free.
 *
 * Where 2,5 means two and a half, the comma cannot also separate x from y. With the setting on, what a person types at the
 * command line or in the cursor boxes is read like this (the rule help/commands also states):
 *   - a number prompt (distance, number, angle) or a cursor box: a comma is the decimal mark, 2,5 = 2.5;
 *   - a point prompt: x and y are separated with a semicolon, 2,5;3,5 = (2.5, 3.5); in the cursor boxes Tab moves from the
 *     X box to the Y box (or the distance box to the angle box) and the comma stays the decimal mark; polar stays 2,5<90;
 *   - a point prompt with the cursor boxes off: one comma with no semicolon and no < is still x,y (10,20), as always.
 * Typed input only: scripts, LISP and command files never pass through here and keep the point form.
 *
 *   decimalComma.on                   the switch (cadui-settings.js sets it; saved as settings.decimalComma)
 *   numberText(text)                  → the text with decimal commas written as points (a number or arithmetic: 2,5  1,5+2,25)
 *   pointText(text, { boxes })        → a typed point with the setting's rule applied, in the point form the engine reads (x,y / d<a)
 *   typedText(kind, text, { boxes })  → what to send for a prompt of that kind ('point' | 'distance' | 'number' | 'angle'; others as typed)
 *
 * The boxes of the panels and dialogs, and the cells of a table, hold one number and never x,y, so there a decimal comma is read
 * whatever the setting is: 1,5 is 1.5, never 15 and never nothing. The rule is CivilCraft's (its units.js readCommas).
 *   readCommas(text, comma)           → the text with its decimal comma as a point and its thousands commas dropped
 *   typedNumber(text)                 → the number a box holds, NaN when it is none ('' is 0, as Number reads it)
 *   leadingNumber(text)               → the number a typed text starts with (0,35 mm), NaN when it starts with none
 */
import { locale } from './i18n.js';

export const decimalComma = { on: false };
export const setDecimalComma = (on) => { decimalComma.on = !!on; };

/** Commas that are decimal marks (a digit on one side, or a bare ,5) → points. Nothing else is touched. */
export function numberText(text) {
  const s = String(text ?? '');
  if (!s.includes(',')) return s;
  return s.replace(/(\d),(?=\d)/g, '$1.').replace(/(^|[^\d.]),(?=\d)/g, '$1.');
}

/** Does the language the app is shown in write 2,5 for two and a half? */
export function writesComma(lang = locale()) {
  try { return new Intl.NumberFormat(lang).formatToParts(1.5).some((p) => p.type === 'decimal' && p.value === ','); } catch { return false; }
}
/**
 * The commas of one typed number (never of a file, a list or a point): a decimal comma becomes a point. Commas in groups of three
 * are thousands and drop out ("1,250,400.25"); a lone "1,200" is one thousand two hundred, or 1.2 with `comma` (the setting on, or a
 * language that writes a decimal comma). A comma that is neither stays, or leaves two points ("1.234,5"), and the text is no number.
 */
export function readCommas(text, comma = decimalComma.on || writesComma()) {
  const s = String(text ?? '');
  if (!s.includes(',')) return s;
  return s
    .replace(/(^|[^\d.,])([1-9]\d{0,2}(?:,\d{3})+)(\.\d*)?(?![\d,])/g, (all, lead, n, dec = '') => (comma && !dec && n.indexOf(',') === n.lastIndexOf(',') ? all : lead + n.replace(/,/g, '') + dec))
    .replace(/(\d),(?=\d)/g, '$1.')
    .replace(/(^|[^\d.,]),(?=\d)/g, '$1.');
}
/** What a box holds, its commas read; "5," is 5, as "5." is. */
export const typedCommas = (text) => readCommas(String(text ?? '').trim().replace(/^([-+]?\d+),$/, '$1'));
export const typedNumber = (text) => Number(typedCommas(String(text)));   // no value at all is no number, and not 0
export function leadingNumber(text) {
  const m = /^[-+]?[\d.,]+(?:e[-+]?\d+)?/i.exec(String(text ?? '').trim());
  return m ? typedNumber(m[0]) : NaN;
}

const PREFIX = /^\s*[@#]?\s*\*?\s*/;

/**
 * A typed point under the setting's rule. Returns the text unchanged when it is not one of the shapes the rule covers (a
 * script's form, a number, a word), so the engine refuses what it always refused.
 */
export function pointText(text, { boxes = false } = {}) {
  const raw = String(text ?? '');
  if (!raw.includes(',') && !raw.includes(';')) return raw;
  const m = PREFIX.exec(raw), head = m ? m[0].replace(/\s+/g, '') : '', body = raw.slice(m ? m[0].length : 0).trim();
  if (body.includes(';')) {   // x;y — commas inside each part are decimal marks
    const parts = body.split(';').map((p) => p.trim());
    if (parts.length !== 2 || !parts[0] || !parts[1] || parts.some((p) => p.includes('<'))) return raw;
    return head + numberText(parts[0]) + ',' + numberText(parts[1]);
  }
  if (body.includes('<')) {   // d<a — both parts may hold a decimal comma
    const parts = body.split('<');
    if (parts.length !== 2 || !parts[0] || !parts[1] || parts.some((p) => p.includes(';'))) return raw;
    return head + numberText(parts[0]) + '<' + numberText(parts[1]);
  }
  if (boxes) return head + numberText(body);   // a value for the box that has the focus: 2,5 is 2.5
  return raw;   // boxes off: a lone a,b is x,y
}

export function typedText(kind, text, { boxes = false } = {}) {
  if (!decimalComma.on) return String(text ?? '');
  if ((kind === 'distance' || kind === 'number' || kind === 'angle') && !String(text ?? '').includes(';')) return numberText(text);
  if (kind === 'point') return pointText(text, { boxes });
  if (kind === 'distance' || kind === 'number' || kind === 'angle') return pointText(text);   // x;y: a point to measure to
  return String(text ?? '');
}
