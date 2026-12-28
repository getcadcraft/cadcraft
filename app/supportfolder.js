/* SPDX-License-Identifier: Apache-2.0 */
/**
 * supportfolder.js — a sheet set's support folder (MW.592): one shared folder of fonts, line types, hatch patterns, plot
 * styles, tool palettes, command aliases and start-up scripts, so everyone on the project draws with the same set. DOM-free:
 * Node tests drive it; supportfolder-ui.js is the page side that gives it the app's own loaders.
 *
 * The set file keeps `supportFolder`: a path (cleanPath) inside the folder the set file is in ("support", "shared/cad"). A path
 * outside it is asked for once per session by the page (a Chromium folder handle; Studio keeps the path).
 *
 *   KINDS · kindOf(name) → 'words' | 'font' | 'linetype' | 'pattern' | 'plotstyle' | 'palette' | 'alias' | 'script' | null
 *   scan(folder, prefix) → { entries: [{ name, path, kind, bytes: Uint8Array, hash }], skipped: [{ name, why }] }  in load order
 *   loadSupport(scan, hooks, { own, askScripts }) → { lines, loaded: [{ name, kind, count, wins }], scripts: 'none'|'asked'|'yes'|'no', ... }
 *   Order: fonts, line types, patterns (before a drawing shows); plot styles, palettes, aliases (for the session); scripts last,
 *   and only when askScripts() answers true (it is not called when the folder holds no script).
 *   changes(before, after) → { changed, added, removed } by name, from the hashes of two scans
 *   summary(entries) → { font: n, … } the panel's counts
 */

import { t } from './i18n.js';
import { wordsName } from './words-file.js';

export const KINDS = ['words', 'font', 'linetype', 'pattern', 'plotstyle', 'palette', 'alias', 'script'];
const EXT = { shx: 'font', ttf: 'font', otf: 'font', lin: 'linetype', pat: 'pattern', ctb: 'plotstyle', stb: 'plotstyle', cctoolpalette: 'palette', pgp: 'alias', lsp: 'script' };
export const MAX_FILE = 8 * 1024 * 1024, MAX_FILES = 400;

export function kindOf(name) { if (wordsName(name)) return 'words';   // MW.1225: by the whole name, so other .json files are left alone
  const m = String(name || '').match(/\.([A-Za-z0-9]+)$/); return (m && EXT[m[1].toLowerCase()]) || null; }

/** A 32-bit FNV-1a of the bytes: enough to tell that a file changed on disk. */
export function hashBytes(b) { let h = 0x811c9dc5; for (let i = 0; i < b.length; i++) { h ^= b[i]; h = Math.imul(h, 0x01000193) >>> 0; } return (h >>> 0).toString(16) + ':' + b.length; }

/** Every support file under `prefix` of the folder (not deeper than one level), read, in load order. folder = { list(), read(path) }. */
export async function scan(folder, prefix = '') {
  const pre = prefix ? prefix.replace(/\/+$/, '') + '/' : '';
  const entries = [], skipped = [];
  let names;
  try { names = await folder.list(); } catch { return { entries, skipped: [{ name: prefix, why: 'read' }], ok: false }; }
  const mine = names.filter((p) => p.startsWith(pre) && !p.slice(pre.length).includes('/') && kindOf(p));
  for (const path of mine.slice(0, MAX_FILES)) {
    const name = path.slice(pre.length);
    try {
      const bytes = new Uint8Array(await folder.read(path));
      if (bytes.length > MAX_FILE) { skipped.push({ name, why: 'size' }); continue; }
      entries.push({ name, path, kind: kindOf(name), bytes, hash: hashBytes(bytes) });
    } catch { skipped.push({ name, why: 'read' }); }
  }
  if (mine.length > MAX_FILES) skipped.push({ name: '', why: 'many' });
  const rank = (e) => KINDS.indexOf(e.kind);
  entries.sort((a, b) => rank(a) - rank(b) || a.name.localeCompare(b.name));
  return { entries, skipped, ok: true };
}

const text = (b) => new TextDecoder('utf-8').decode(b).replace(/^﻿/, '');

/**
 * Load a scan through the page's hooks, in order. hooks: { font(name, bytes) → count|false, linetype(list) → n, pattern(map) → n,
 * plotstyle(name, bytes) → table name|false, palette(text, name) → n, alias(text, name) → n, script(files) }; a hook the page lacks
 * leaves that kind out with a line. own: { has(kind, name) → bool } says a name already exists in the person's own settings, so
 * the line says the folder wins. Nothing here throws for a bad file: it is left out with its line.
 */
export async function loadSupport(sc, hooks = {}, { own = null, askScripts = null, readLin = null, parsePat = null } = {}) {
  const lines = [], loaded = [];
  let scripts = 'none';
  const stem = (n) => n.replace(/\.[^.]+$/, '');
  const done = (e, count, wins, say) => { loaded.push({ name: e.name, kind: e.kind, count, wins: !!wins }); lines.push(say); };
  const bad = (e, why) => lines.push(t('support.line.bad', { name: e.name, why: t('support.why.' + why) }));
  for (const e of sc.entries) {
    if (e.kind === 'script') continue;
    const hook = hooks[e.kind];
    if (!hook) { bad(e, 'nohook'); continue; }
    try {
      if (e.kind === 'words') {
        const r = await hook(e.name, e.bytes);
        if (r.other) { lines.push(t('support.line.words.lang', { name: e.name, lang: r.other })); continue; }
        done(e, r.n, false, t('support.line.words', { name: e.name, n: r.n }));
        if (r.refused) lines.push(t('support.line.words.refused', { name: e.name, n: r.refused }));
      } else if (e.kind === 'font') {
        const n = await hook(e.name, e.bytes);
        if (!n) { bad(e, 'font'); continue; }
        const w = own?.has('font', stem(e.name));
        done(e, 1, w, t(w ? 'support.line.wins' : 'support.line.font', { name: e.name, kind: t('support.kind.font') }));
      } else if (e.kind === 'linetype') {
        const r = readLin(text(e.bytes));
        if (!r.linetypes.length) { bad(e, 'empty'); continue; }
        const dup = r.linetypes.filter((l) => own?.has('linetype', l.name)).map((l) => l.name);
        await hook(r.linetypes);
        done(e, r.linetypes.length, dup.length, t(dup.length ? 'support.line.wins.n' : 'support.line.lin', { name: e.name, n: r.linetypes.length, names: dup.join(', ') }));
      } else if (e.kind === 'pattern') {
        const r = parsePat(text(e.bytes));
        if (!r.patterns.length) { bad(e, 'empty'); continue; }
        const map = new Map(r.patterns.map((q) => [q.name, { description: q.description, lines: q.lines }]));
        const dup = [...map.keys()].filter((k) => own?.has('pattern', k));
        await hook(map);
        done(e, map.size, dup.length, t(dup.length ? 'support.line.wins.n' : 'support.line.pat', { name: e.name, n: map.size, names: dup.join(', ') }));
      } else if (e.kind === 'plotstyle') {
        const nm = await hook(e.name, e.bytes);
        if (!nm) { bad(e, 'plotstyle'); continue; }
        const w = own?.has('plotstyle', nm);
        done(e, 1, w, t(w ? 'support.line.wins' : 'support.line.ctb', { name: e.name, kind: t('support.kind.plotstyle') }));
      } else {
        const n = await hook(text(e.bytes), e.name);
        if (!n) { bad(e, 'empty'); continue; }
        done(e, n, false, t(e.kind === 'palette' ? 'support.line.palette' : 'support.line.alias', { name: e.name, n }));
      }
    } catch { bad(e, 'read'); }
  }
  const sc2 = sc.entries.filter((e) => e.kind === 'script');
  if (sc2.length) {
    const yes = askScripts ? await askScripts(sc2.map((e) => e.name)) : false;
    if (yes && hooks.script) {
      scripts = 'yes';
      await hooks.script(sc2.map((e) => ({ name: e.name, text: text(e.bytes), kind: 'lsp', startup: true, support: true })));
      for (const e of sc2) done(e, 1, false, t('support.line.script', { name: e.name }));
    } else { scripts = 'no'; lines.push(t('support.line.noscript', { n: sc2.length })); }
  }
  for (const s of sc.skipped) lines.push(t('support.line.bad', { name: s.name || '…', why: t('support.why.' + s.why) }));
  return { lines, loaded, scripts };
}

/** What changed between two scans (by name and hash). */
export function changes(before, after) {
  const a = new Map(before.entries.map((e) => [e.name, e.hash])), b = new Map(after.entries.map((e) => [e.name, e.hash]));
  const changed = [], added = [], removed = [];
  for (const [n, h] of b) { if (!a.has(n)) added.push(n); else if (a.get(n) !== h) changed.push(n); }
  for (const n of a.keys()) if (!b.has(n)) removed.push(n);
  return { changed, added, removed, any: !!(changed.length || added.length || removed.length) };
}

export function summary(entries) { const o = {}; for (const e of entries) o[e.kind] = (o[e.kind] || 0) + 1; return o; }
