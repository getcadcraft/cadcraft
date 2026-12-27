/* SPDX-License-Identifier: Apache-2.0 */
/**
 * book-color.js — the color book name an object keeps with its color (FX.860). No DOM.
 *
 * An object, a layer or the current color settings may hold, next to `color` ('#rrggbb'), a
 * `bookColor: { book, name, color }`. The name belongs to that color: once `color` is anything else, it no longer applies.
 *
 *   makeBookColor(book, name, color) → { book, name, color } | null
 *   bookOf(o)        → o.bookColor while it belongs to o.color, else null
 *   colorFields(o)   → { color, bookColor? }: what a new object made from `o` takes
 *   bookText(b)      → 'book$name', one string as DXF group 430 holds it (Autodesk AutoLISP reference, acad_truecolordlg)
 *   fromBookText(text, color) → { book, name, color } | null
 *   bookLabel(b)     → the words shown to the person
 */
const HEX = /^#[0-9a-f]{6}$/;
const clean = (s) => String(s ?? '').replace(/[\u0000-\u001f\u007f]+/g, ' ').trim().slice(0, 255).trim();

export function makeBookColor(book, name, color) {
  const n = clean(name), c = String(color ?? '').toLowerCase();
  if (!n || !HEX.test(c)) return null;
  return { book: clean(String(book ?? '').replace(/\$/g, ' ')), name: n, color: c };   // no `$` in a book name: the first one ends it
}

export function bookOf(o) {
  const b = o?.bookColor;
  if (!b || typeof b.name !== 'string' || !b.name || typeof b.book !== 'string' || typeof b.color !== 'string') return null;
  return typeof o.color === 'string' && o.color.toLowerCase() === b.color.toLowerCase() ? b : null;
}

export function colorFields(o) {
  const b = bookOf(o);
  return { color: o?.color ?? null, ...(b ? { bookColor: { ...b } } : {}) };
}

export const bookText = (b) => (b.book ? b.book + '$' + b.name : b.name);

export function fromBookText(text, color) {
  const s = String(text ?? ''), at = s.indexOf('$');
  return makeBookColor(at < 0 ? '' : s.slice(0, at), s.slice(at + 1), color);
}

export const bookLabel = (b) => (b.book ? `${b.name} (${b.book})` : b.name);
