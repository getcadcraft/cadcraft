/* SPDX-License-Identifier: Apache-2.0 */
/**
 * supportfolder-ui.js — the page side of the support folders (MW.592; the rules are supportfolder.js). Two folders can be in use:
 *   • the person's own ("Support folder" in Options, MW.1177): kept on this computer, loaded at start for every drawing;
 *   • the open sheet set's: a path inside the set's folder (set.supportFolder) or, MW.1177, a folder anywhere (the set file keeps
 *     only its name, set.supportOutsideV1; the folder handle stays in this browser's storage).
 * Your own folder loads first, then the set's: on a name both hold, the set's wins and the history says so.
 *
 *   const sf = installSupportFolder({ doc, engine, host, t, ask, print, store })      → host.supportFolder
 *   sf.attach(set, folder, setKey)  the open set, the folder its file is in, and a key for the set (the panel calls it on open and on a change)
 *   sf.load()                       read the folders, load each kind in order, say what was loaded; → { ok, loaded, pending, … }
 *   sf.intoDoc()                    put the loaded line types into the drawing now open (a drawing keeps its own)
 *   sf.check()                      read the folders again and compare with what was loaded → { changed, added, removed, any }
 *   sf.state()                      the set's folder: { path, entries, counts, scripts, loaded, outside, pending, expected }
 *   sf.ownState()                   your folder: { name, entries, counts, loaded, pending, canPick, forgotten }
 *   sf.chooseOutside() / sf.chooseOwn() / sf.forgetOwn() / sf.start() / sf.grant() / sf.forgetAnswer()
 *
 * Scripts are code from someone else: they run only after the person said yes for that folder (the answer is kept on this computer,
 * per folder: an inside folder by set folder and path, an outside or own folder by kind and name), and never in the background.
 * A stored handle that needs permission again is never asked on its own: the page shows one line with a button (a click is needed).
 * Plot style tables of a folder are listed for every drawing and copied into a drawing only when it plots with one (plotstyle.js).
 * Studio's own folder access is checked in code only until the release build.
 */

import { scan, loadSupport, changes, summary, KINDS } from './supportfolder.js';
import { wordsName, wordsRank, checkWords, wordsFileText } from './words-file.js';
import { builtinWords, keepWords, swapLabels, wordsNow } from './words-page.js';
import { UI_LABELS } from './cmdnames.js';
import { locale, catalog } from './i18n.js';
import { readLin } from './lin-file.js';
import { parsePat } from './patfile.js';
import { LIB } from './shx-text.js';
import { readCtb } from './ctb.js';
import { readTableBytes } from './stb.js';
import { readLibrary } from './plotstyle-lib.js';
import { setSupportTables } from './plotstyle.js';
import { backupStore } from './backup-save.js';
import { folderFromHandle, folderFromFiles } from './sheetset-panel.js';

const ANSWER_KEY = 'cadcraft.support.scripts';
const read = () => { try { return JSON.parse(localStorage.getItem(ANSWER_KEY) || '{}') || {}; } catch { return {}; } };
const write = (o) => { try { localStorage.setItem(ANSWER_KEY, JSON.stringify(o)); } catch { /* private mode: asked again next time */ } };
const NONE = { any: false, changed: [], added: [], removed: [] };

export function installSupportFolder({ doc, engine, host, t, ask, print, store = backupStore() }) {
  const S = { set: null, folder: null, setKey: '', own: null, setSrc: null, session: new Map(), asked: new Set(), ownForgotten: false };
  const canPick = () => typeof window !== 'undefined' && typeof window.showDirectoryPicker === 'function';
  const fresh = (o) => ({ scan: null, loaded: false, lins: [], words: [], tables: [], names: new Set(), lines: [], pending: null, folder: null, handle: null, ...o });

  // ---- the two sources ----
  function setSource() {
    const s = S.set;
    if (s?.supportFolder) return fresh({ id: 'set', inside: true, prefix: s.supportFolder, label: s.supportFolder, key: (S.folder?.name || '') + '/' + s.supportFolder, folder: S.folder });
    if (s?.supportOutsideV1) return fresh({ id: 'set', outside: true, prefix: '', label: s.supportOutsideV1, key: 'outside:' + s.supportOutsideV1, name: s.supportOutsideV1, store: 'support:set:' + S.setKey });
    return null;
  }
  const sameSource = (a, b) => !!a && !!b && a.key === b.key && (!a.inside || a.folder === b.folder);
  const sources = () => [S.own, S.setSrc].filter(Boolean);

  const own = {
    has(kind, name) {
      if (kind === 'font') return LIB.has(name) && !LIB.item(name)?.support;
      if (kind === 'linetype') return [...doc.linetypes.keys()].some((k) => k.toUpperCase() === String(name).toUpperCase());
      if (kind === 'pattern') return !!engine.hatchLib?.has(name);
      if (kind === 'plotstyle') return readLibrary().some((x) => String(x.name).toLowerCase() === String(name).toLowerCase());
      return false;
    },
  };

  function putLinetypes(list) {
    doc.change('LINETYPE', () => {
      for (const l of list) {
        const old = [...doc.linetypes.keys()].find((k) => k.toUpperCase() === l.name.toUpperCase());
        if (old && old !== l.name) doc.setStyle('linetypes', old, null);
        doc.setStyle('linetypes', l.name, { name: l.name, description: l.description || '', pattern: l.pattern.slice(), ...(l.shapes ? { shapes: l.shapes.map((s) => ({ ...s })) } : {}) });
      }
    });
    return list.length;
  }

  function hooksFor(src) {
    const note = (kind, name) => src.names.add(kind + ':' + String(name).toLowerCase());
    return {
      // MW.1225: your own folder only (the set folder has no hook, so its words file is listed as not loaded)
      ...(src.id === 'own' ? { words(name, bytes) {
        const { lang } = wordsName(name), rank = wordsRank(lang, locale());
        if (!rank) { src.words.push({ name, other: lang, rank, take: {}, same: [], refused: [] }); return { other: lang }; }
        const r = checkWords(new TextDecoder('utf-8').decode(bytes), builtinWords());
        const n = Object.keys(r.take).length + r.same.length;
        src.words.push({ name, rank, n, ...r });
        return { n, refused: r.refused.length };
      } } : {}),
      font(name, bytes) {
        if (/\.shx$/i.test(name)) { const ok = LIB.addSession(name, bytes).ok; if (ok) note('font', name.replace(/\.[^.]+$/, '')); return ok ? 1 : 0; }
        if (typeof FontFace === 'undefined' || typeof document === 'undefined') return 0;   // .ttf / .otf: the browser's own font loader
        const family = name.replace(/\.[^.]+$/, '');
        try {
          const f = new FontFace(family, bytes.slice().buffer);
          // FontFace.load() is async: text drawn before it resolves stays in the fallback, so the page is told to draw again
          f.load().then(() => { document.fonts.add(f); note('font', family); host.supportFolderChanged?.(); }, () => {});
          note('font', family);
          return 1;
        } catch { return 0; }
      },
      linetype(list) { src.lins.push(list); for (const l of list) note('linetype', l.name); return putLinetypes(list); },
      pattern(map) { engine.hatchLib ??= new Map(); for (const [k, v] of map) { engine.hatchLib.set(k, v); note('pattern', k); } return map.size; },
      async plotstyle(name, bytes) {   // listed for every drawing, not copied into the page storage (plotstyle.js setSupportTables)
        const c = await readTableBytes(bytes, readCtb);
        if (!c.ok) return false;
        const tb = { ...c.table, name: name.replace(/\.(ctb|stb)$/i, ''), support: src.label || src.name || 'support' };
        src.tables.push(tb); note('plotstyle', tb.name);
        return tb.name;
      },
      get palette() { return host.toolPalettes?.mergeText ? (text) => host.toolPalettes.mergeText(text, { trusted: !!src.trusted }) : null; },   // MW.1185: a trusted folder's command tools skip the question   // the page installs these after this: look when used
      get alias() { return host.applyAliasText ? (text) => host.applyAliasText(text) : null; },
      get script() { return host.runLispFiles ? (files) => host.runLispFiles(files) : null; },
    };
  }

  /** MW.1225: what your folder's words files gave, the language's file over words.json; nothing = the built-in words are back. */
  function useWords(src) {
    const merged = {};
    for (const w of [...(src?.words || [])].sort((a, b) => a.rank - b.rank)) {
      Object.assign(merged, w.take);
      for (const k of w.same) delete merged[k];
    }
    const before = JSON.stringify(wordsNow());
    if (!keepWords(merged)) print(t('support.words.notkept'));
    swapLabels(UI_LABELS);
    if (before !== JSON.stringify(wordsNow())) S.wordsChanged = true;
  }
  /** Every key and its current text, for "Save words file". */
  const wordsSave = () => ({ name: 'words.' + locale() + '.json', text: wordsFileText(catalog().strings) });

  /** The tables of both folders, your own first, the set's over them on a name both hold. */
  function supportTables() {
    const m = new Map();
    for (const src of sources()) for (const tb of src.tables) m.set(tb.name.toLowerCase(), tb);
    return [...m.values()];
  }
  setSupportTables(supportTables);

  /** MW.1185: where the trusted folders look for this source: the host folder and the path inside it. */
  const trustPlace = (src) => (src.inside ? [S.folder, src.prefix] : [src.folder, '']);
  const isTrusted = async (src) => { try { const tf = host.trustedFolders; return !!(tf && src.folder && await tf.trustedFolder(...trustPlace(src))); } catch { return false; } };

  async function askScripts(src, names) {
    src.byTrust = null;
    if (src.trusted || await isTrusted(src)) { src.byTrust = names; return true; }   // a folder in Options, Trusted folders: no question
    const k = src.key, saved = read()[k];
    if (saved === 'yes') return true;
    if (saved === 'no') return false;
    const tf = host.trustedFolders;
    const canTrust = !!(tf?.trustFolder && src.folder?.handle);
    const a = await ask({ title: t('support.script.title'), text: t('support.script.text', { path: src.label, names: names.join(', ') }),
      buttons: [['later', t('support.script.later'), 'btn-line'], ['no', t('support.script.no'), 'btn-line'], ...(canTrust ? [['trust', t('support.script.trust'), 'btn-line']] : []), ['yes', t('support.script.yes'), 'btn-plot']] });
    if (a === 'trust' && canTrust) { try { if (await tf.trustFolder(...trustPlace(src))) print(t('trust.added', { path: src.label })); } catch { /* the answer below still holds for this folder */ } }
    if (a === 'yes' || a === 'no') { const o = read(); o[k] = a; write(o); }   // Trust this folder is kept in the trusted list, not here
    return a === 'yes' || a === 'trust';
  }

  // ---- handles: kept in the browser's own storage (the same store the backup folder uses), asked again with a click ----
  async function permission(handle, click) {
    if (!handle?.queryPermission) return true;
    try {
      let p = await handle.queryPermission({ mode: 'read' });
      if (p !== 'granted' && click && handle.requestPermission) p = await handle.requestPermission({ mode: 'read' });
      return p === 'granted';
    } catch { return false; }
  }
  const storeKey = (src) => (src.id === 'own' ? 'support:own' : src.store);
  async function openStored(src, click = false) {
    const mem = S.session.get(storeKey(src));
    if (mem) { src.folder = mem.folder; src.handle = mem.handle || null; src.pending = null; return true; }
    let rec = null;
    try { rec = await store.get(storeKey(src)); } catch { rec = null; }
    if (!rec?.handle) { src.pending = 'choose'; src.expected = src.id === 'own' ? '' : src.name; return false; }
    if (src.id === 'set' && src.name && rec.name !== src.name) { src.pending = 'choose'; src.expected = src.name; return false; }
    if (!(await permission(rec.handle, click))) { src.pending = 'permission'; src.handle = rec.handle; src.name = rec.name; return false; }
    src.folder = folderFromHandle(rec.handle); src.handle = rec.handle; src.name = rec.name; src.pending = null;
    return true;
  }

  /** Ask for a folder (from a click). → { folder, handle|null } | null. Without a folder picker: the read-only pick, for this session only. */
  function pickOne() {
    if (canPick()) {
      return window.showDirectoryPicker({ id: 'cadcraft-support', mode: 'read' }).then((h) => ({ folder: folderFromHandle(h), handle: h }),
        (err) => { if (err?.name !== 'AbortError') print(err.message); return null; });
    }
    return new Promise((done) => {
      const inp = document.createElement('input');
      inp.type = 'file'; inp.webkitdirectory = true; inp.hidden = true;
      inp.addEventListener('change', () => { const files = [...inp.files]; inp.remove(); done(files.length ? { folder: folderFromFiles(files), handle: null } : null); });
      inp.addEventListener('cancel', () => { inp.remove(); done(null); });
      document.body.append(inp);
      inp.click();
    });
  }
  async function keep(key, picked) {
    S.session.set(key, { folder: picked.folder, handle: picked.handle });   // this session; the handle also stays on this computer
    if (picked.handle) { try { await store.set(key, { name: picked.folder.name, handle: picked.handle }); } catch { /* kept for this visit */ } }
  }

  // ---- loading ----
  function attach(set, folder, setKey = '') {
    const was = S.setSrc;
    Object.assign(S, { set, folder, setKey: setKey || S.setKey });
    const now = setSource();
    if (!sameSource(was, now)) S.setSrc = now;
  }

  async function loadSource(src, ownSrc = null) {
    src.tables = []; src.lins = []; src.words = []; src.names = new Set(); src.byTrust = null;
    src.trusted = await isTrusted(src);
    const sc = await scan(src.folder, src.prefix);
    if (!sc.ok || (src.inside && !sc.entries.length && !(await src.folder.list().catch(() => [])).some((p) => p.startsWith(src.prefix + '/')))) {
      print(t('support.missing', { path: src.label, folder: src.folder.name }));
      if (src.id === 'own') useWords(null);
      return { ok: false, missing: true };
    }
    const r = await loadSupport(sc, hooksFor(src), { own, askScripts: (names) => askScripts(src, names), readLin, parsePat });
    if (src.id === 'own') useWords(src);   // before the lines below, so they are in the person's words
    src.scan = sc; src.loaded = true; src.lines = r.lines; src.scripts = r.scripts;
    print(t('support.line.head', { n: r.loaded.length, path: src.label }));
    for (const l of r.lines) print('  ' + l);
    if (src.byTrust && r.scripts === 'yes') print('  ' + t('trust.ran', { names: src.byTrust.join(', '), path: src.label }));
    if (ownSrc) {   // a name both folders hold: the set's wins
      const both = [...src.names].filter((k) => ownSrc.names.has(k)).map((k) => k.slice(k.indexOf(':') + 1));
      if (both.length) print('  ' + t('support.line.setwins', { names: both.join(', '), own: ownSrc.label || ownSrc.name || '' }));
    }
    return { ok: true, ...r };
  }

  async function load() {
    let result = { ok: false, none: true };
    const own0 = S.own;
    if (own0) {
      own0.loaded = false;
      if (!own0.folder) await openStored(own0);
      if (own0.folder) { const r = await loadSource(own0); if (r.ok && !S.setSrc) result = r; } else own0.loaded = false;
    }
    const sset = S.setSrc;
    if (sset) {
      sset.loaded = false;
      if (sset.outside && !sset.folder) await openStored(sset);
      if (sset.pending) { result = { ok: false, pending: sset.pending }; showPending(sset); }
      else if (sset.folder) result = await loadSource(sset, own0?.loaded ? own0 : null);
    }
    host.supportFolderChanged?.();
    return result;
  }
  const showPending = (src) => {
    if (src.said === src.pending || !['permission', 'choose'].includes(src.pending)) return;
    src.said = src.pending;
    print(src.pending === 'permission' ? t('support.pending.permission', { name: src.name || src.label }) : t('support.pending.choose', { name: src.expected || src.name || '' }));
  };

  /** Start of a session: your own folder, once stored: loaded when the browser allows it without a question, else one line and a button. */
  async function start() {
    if (S.own) return S.own;
    S.own = fresh({ id: 'own', label: '', key: 'own:' });
    const ok = await openStored(S.own);
    if (!ok && S.own.pending === 'choose') { S.own = null; useWords(null); return null; }   // nothing stored: no folder of your own
    S.own.label = S.own.name || ''; S.own.key = 'own:' + (S.own.name || '');
    if (ok) await load();
    else { showPending(S.own); swapLabels(UI_LABELS); }   // the kept words, on the labels already printed
    host.supportFolderChanged?.();
    return S.own;
  }

  /** The click on "Load support folder": the browser asks for permission again, then every waiting folder loads. */
  async function grant() {
    for (const src of sources().filter((s) => s.pending === 'permission')) {
      const ok = await openStored(src, true);
      if (!ok && src.pending === 'permission') { print(t('support.pending.denied', { name: src.name })); src.pending = 'denied'; }
    }
    if (S.own && S.own.folder) { S.own.label = S.own.name; S.own.key = 'own:' + S.own.name; }
    await load();
    intoDoc();
    return state();
  }

  async function chooseOwn() {
    const p = await pickOne();
    if (!p) return null;
    const key = 'support:own';
    await keep(key, p);
    S.ownForgotten = false;
    S.own = fresh({ id: 'own', folder: p.folder, handle: p.handle, name: p.folder.name, label: p.folder.name, key: 'own:' + p.folder.name });
    await load(); intoDoc();
    return ownState();
  }

  /** Forget: the next start has no folder of your own; what was loaded this session stays until the page is loaded again. */
  async function forgetOwn() {
    S.session.delete('support:own');
    try { await store.set('support:own', null); } catch { /* nothing kept */ }
    useWords(null);
    if (S.own) S.own.words = [];
    S.ownForgotten = !!S.own?.loaded;
    if (S.own && !S.own.loaded) S.own = null;
    if (S.own) S.own.forgotten = true;
    host.supportFolderChanged?.();
    return ownState();
  }

  /** A folder outside the set's folder for the open set → the folder's name (the panel writes it into the set), or null. */
  async function chooseOutside() {
    const p = await pickOne();
    if (!p) return null;
    return p;
  }
  async function useOutside(p) {
    await keep('support:set:' + S.setKey, p);
    const src = fresh({ id: 'set', outside: true, prefix: '', label: p.folder.name, key: 'outside:' + p.folder.name, name: p.folder.name, folder: p.folder, handle: p.handle, store: 'support:set:' + S.setKey });
    S.setSrc = src;
    await load(); intoDoc();
  }

  /** The line types the folders gave, into the drawing that is open now (opening a drawing replaced the document's own list). */
  function intoDoc() { for (const src of sources()) for (const list of src.lins) putLinetypes(list); }

  async function checkOne(src) {
    if (!src?.loaded || !src.folder) return NONE;
    const now = await scan(src.folder, src.prefix);
    return now.ok ? changes(src.scan, now) : NONE;
  }
  async function check() {
    const a = await checkOne(S.own).catch(() => NONE), b = await checkOne(S.setSrc).catch(() => NONE);
    const j = (k) => [...a[k], ...b[k]];
    return { changed: j('changed'), added: j('added'), removed: j('removed'), any: a.any || b.any };
  }

  const entriesOf = (src) => (src?.scan?.entries || []).map((e) => ({ name: e.name, kind: e.kind }));
  function state() {
    const src = S.setSrc, entries = entriesOf(src);
    const ans = src ? read()[src.key] : null;
    const pend = [S.own, src].filter((x) => x?.pending && x.pending !== 'denied');
    return { path: src?.label || '', entries, counts: summary(entries), loaded: sources().every((x) => x.loaded || x.pending) && (!!src || !!S.own), outside: !!src?.outside, folder: src?.outside ? (src.folder?.name || '') : '',
      pending: pend.length ? (pend.some((x) => x.pending === 'permission') ? 'permission' : 'choose') : null, expected: src?.pending === 'choose' ? src.expected : '',
      scripts: !entries.some((e) => e.kind === 'script') ? 'none' : ans || 'ask', kinds: KINDS };
  }
  function ownState() {
    const o = S.own, entries = entriesOf(o);
    return { has: !!o, name: o?.name || '', entries, counts: summary(entries), loaded: !!o?.loaded, pending: o?.pending || null, canPick: canPick(), forgotten: !!o?.forgotten,
      scripts: !entries.some((e) => e.kind === 'script') ? 'none' : (o && read()[o.key]) || 'ask',
      words: (o?.words || []).map((w) => ({ name: w.name, other: w.other || '', n: w.n || 0, refused: w.refused })), wordsChanged: !!S.wordsChanged, wordsKept: Object.keys(wordsNow()).length };
  }

  function forgetAnswer() { const o = read(); if (S.setSrc) delete o[S.setSrc.key]; write(o); }

  return (host.supportFolder = { attach, load, intoDoc, check, state, ownState, forgetAnswer, start, grant, chooseOwn, forgetOwn, wordsSave, chooseOutside, useOutside, canPick });
}
