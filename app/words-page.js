/* SPDX-License-Identifier: Apache-2.0 */
/* i18n-ignore-file — storage names; no words of its own. */
/**
 * words-page.js — puts a person's own words (MW.1225, words-file.js) on the page: over the catalog t() reads (i18n.js overlay),
 * over the shell's copy (window.ccWords, app-shell.js ccShellT), and into labels already printed. The texts taken are kept in
 * this browser, one entry for the page's language, so the next start has them before the folder may be read again.
 *
 *   startWords()            apply the kept copy (words-start.js calls it before anything builds a menu)
 *   keepWords(map)          keep and apply; an empty map drops the copy and brings the built-in words back
 *   builtinWords()          the catalog as it is without the person's words (what a file is checked against)
 *   swapLabels(cmdKeys)     change printed labels in place; cmdKeys = [[command, label key]] tells toolbar buttons apart
 *
 * A printed label is changed when the page knows which key printed it (data-words on the element or a parent, or the button's
 * command), or when every key with that built-in text was given the same new text. Nothing is ever sent anywhere.
 */
import { overlay, lazyStrings, catalog, locale, fillsOf } from './i18n.js';

const PREFIX = 'cadcraft.words.';
const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
let current = {}, original = {}, swapped = [];

export const wordsNow = () => current;

export function builtinWords() {
  return new Proxy(lazyStrings(), { get: (o, k) => (own(original, k) ? original[k] : o[k]) });
}

function apply(map) {
  overlay(null);
  original = {}; current = {};
  const base = lazyStrings();
  for (const [k, v] of Object.entries(map)) {   // a key the app no longer has, or whose fills changed, is left out
    if (!(k in base) || !own(base, k)) continue;
    const b = base[k];
    if (typeof b !== typeof v || fillsOf(b).join() !== fillsOf(v).join()) continue;
    original[k] = b; current[k] = v;
  }
  overlay(current);
  if (typeof window !== 'undefined') window.ccWords = current;
}

const entries = () => { try { return Object.keys(localStorage).filter((k) => k.startsWith(PREFIX)); } catch { return []; } };
const drop = (keys) => { for (const k of keys) { try { localStorage.removeItem(k); } catch { /* blocked */ } } };

export function startWords() {
  let map = null;
  try { map = JSON.parse(localStorage.getItem(PREFIX + locale()) || 'null'); } catch { map = null; }
  drop(entries().filter((k) => k !== PREFIX + locale()));   // another language's copy no longer matches
  if (map && typeof map === 'object') apply(map);
}

/** → false when the browser would not keep the copy (the words are on the page for this visit only). */
export function keepWords(map) {
  const any = !!map && Object.keys(map).length > 0;
  drop(entries().filter((k) => !any || k !== PREFIX + locale()));
  apply(any ? map : {});
  if (!any) return true;
  try { localStorage.setItem(PREFIX + locale(), JSON.stringify(current)); return true; } catch { return false; }
}

const SKIP = new Set(['SCRIPT', 'STYLE', 'TEXTAREA', 'PRE', 'CODE', 'CANVAS', 'NOSCRIPT']);
const ATTRS = ['title', 'aria-label', 'placeholder'];

export function swapLabels(cmdKeys = []) {
  if (typeof document === 'undefined' || !document.body) return;
  for (const s of swapped.reverse()) {   // the last change first: back to what was printed
    const now = s.attr ? s.node.getAttribute(s.attr) : s.node.data;
    if (now === s.to) { if (s.attr) s.node.setAttribute(s.attr, s.from); else s.node.data = s.from; }
  }
  swapped = [];
  const plain = Object.keys(current).filter((k) => typeof current[k] === 'string' && !fillsOf(original[k]).length);
  if (!plain.length) return;
  // built-in text → the one new text, when every key that reads that way was given it
  const all = catalog().strings, byText = new Map();
  for (const k of plain) byText.set(original[k], current[k]);
  for (const [k, v] of Object.entries(all)) {
    const built = own(original, k) ? original[k] : v;
    if (typeof built === 'string' && byText.has(built) && (!own(current, k) || current[k] !== byText.get(built))) byText.set(built, null);
  }
  const byCmd = new Map();
  for (const [cmd, key] of cmdKeys) byCmd.set(cmd, [...(byCmd.get(cmd) || []), key]);
  const keysFor = (el) => {
    const out = [];
    const marked = el.closest('[data-words]'), cmd = el.closest('[data-cmd]');
    if (marked) out.push(...marked.dataset.words.split(' '));
    if (cmd) out.push(...(byCmd.get(cmd.dataset.cmd) || []));
    return out;
  };
  const to = (el, text) => {
    const keys = keysFor(el);
    const mine = keys.find((k) => own(current, k) && original[k] === text);
    if (mine) return current[mine];
    if (keys.some((k) => !own(current, k) && all[k] === text)) return null;   // this label's own key was not changed
    return byText.get(text) || null;
  };
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT, {
    acceptNode: (n) => (n.nodeType === 1 && (SKIP.has(n.nodeName) || n.matches('[data-history], [data-no-translate], [contenteditable]')) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT),
  });
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    if (n.nodeType === 3) {
      const text = n.data.trim(), next = text ? to(n.parentElement, text) : null;
      if (next) { const data = n.data.replace(text, () => next); swapped.push({ node: n, from: n.data, to: data }); n.data = data; }
      continue;
    }
    for (const a of ATTRS) {
      const v = n.getAttribute(a), next = v ? to(n, v) : null;
      if (next) { swapped.push({ node: n, attr: a, from: v, to: next }); n.setAttribute(a, next); }
    }
  }
}
