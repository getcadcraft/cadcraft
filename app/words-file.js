/* SPDX-License-Identifier: Apache-2.0 */
/* i18n-ignore-file — file names and reason codes; the words the person sees are the loaded language file's own. */
/**
 * words-file.js — a person's own words for the interface (MW.1225): words.json (every language) and words.<lang>.json (one)
 * in their support folder. DOM-free: Node tests drive it; words-page.js puts the result on the page.
 *
 *   wordsName(name)               → { lang: '' | 'de' | 'pt-BR' } for words.json / words.<lang>.json, else null
 *   wordsRank(lang, locale)       → 0 not for this language · 1 every language · 2 the language · 3 the exact locale
 *   checkWords(text, catalog)     → { take: {key: text}, same: [keys equal to the built-in text], refused: [{ key, why }] }
 *   wordsFileText(catalog)        → the text "Save words file" writes: every key and its text, sorted, one per line
 *
 * The texts are data. A value with "<" or "&" is refused (the app has places that build markup from its own words), unless it is
 * exactly the built-in text, which changes nothing.
 */
import { fillsOf } from './i18n.js';

export const MAX_TEXT = 2000;
const NAME = /^words(?:\.([a-z]{2,3}(?:[-_](?:[a-z]{2}|[a-z]{4}|[0-9]{3}))?))?\.json$/i;
const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k);

export function wordsName(name) {
  const m = NAME.exec(String(name || ''));
  return m ? { lang: (m[1] || '').replace('_', '-') } : null;
}

export function wordsRank(lang, locale) {
  if (!lang) return 1;
  const a = String(lang).toLowerCase(), b = String(locale).toLowerCase();
  return a === b ? 3 : a === b.split('-')[0] ? 2 : 0;
}

const isPlural = (v) => !!v && typeof v === 'object' && !Array.isArray(v) && typeof v.other === 'string';
const sameList = (a, b) => a.length === b.length && a.every((x, i) => x === b[i]);

/** Why this text cannot stand for the built-in one, or '' when it can. */
function fault(value, built) {
  const plural = isPlural(built);
  if (plural ? !isPlural(value) : typeof value !== 'string') return plural || isPlural(value) ? 'forms' : 'value';
  if (plural && !sameList(Object.keys(value).sort(), Object.keys(built).sort())) return 'forms';
  const texts = plural ? Object.values(value) : [value];
  if (texts.some((s) => typeof s !== 'string')) return 'value';
  if (texts.some((s) => s.length > MAX_TEXT)) return 'long';
  if (texts.some((s) => /[<&]/.test(s))) return 'markup';
  if (texts.some((s) => !s.trim())) return 'empty';
  return sameList(fillsOf(value), fillsOf(built)) ? '' : 'fills';
}

export function checkWords(text, catalog) {
  const take = {}, same = [], refused = [];
  let data = null;
  try { data = JSON.parse(String(text).replace(/^﻿/, '')); } catch { data = null; }
  if (!data || typeof data !== 'object' || Array.isArray(data)) return { take, same, refused: [{ key: '', why: 'json' }] };
  for (const [key, value] of Object.entries(data)) {
    if (key.startsWith('@')) continue;   // notes, as the app's own language files keep them
    if (!(key in catalog) || !own(catalog, key)) { refused.push({ key, why: 'unknown' }); continue; }
    const built = catalog[key];
    if (JSON.stringify(value) === JSON.stringify(built)) { same.push(key); continue; }
    const why = fault(value, built);
    if (why) refused.push({ key, why }); else take[key] = value;
  }
  return { take, same, refused };
}

export function wordsFileText(catalog) {
  const keys = Object.keys(catalog).filter((k) => !k.startsWith('@')).sort();
  return '{\n' + keys.map((k) => '  ' + JSON.stringify(k) + ': ' + JSON.stringify(catalog[k])).join(',\n') + '\n}\n';
}
