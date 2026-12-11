/* SPDX-License-Identifier: Apache-2.0 */
/**
 * supportfolder-ui.js — the page side of a sheet set's support folder (MW.592; the rules are supportfolder.js).
 *
 *   const sf = installSupportFolder({ doc, engine, host, t, ask, print })      → host.supportFolder
 *   sf.attach(set, folder)        the open set and the folder its file is in (the panel calls it on open and on a change)
 *   sf.load()                     read the support folder, load each kind in order, say what was loaded; → { ok, loaded, … }
 *   sf.intoDoc()                  put the loaded line types into the drawing now open (a drawing keeps its own)
 *   sf.check()                    read the folder again and compare with what was loaded → { changed, added, removed, any }
 *   sf.state()                    → { path, entries: [{ name, kind }], counts, scripts: 'yes' | 'no' | 'ask' | 'none', loaded }
 *   sf.forgetAnswer()             the question about scripts is asked again
 *
 * Where the folder comes from: a path inside the folder the set file is in (set.supportFolder), read through the set's own folder
 * (Chromium handle, a picked folder, or Studio's folder access). Scripts are code from someone else: they run only after the
 * person said yes for that folder (the answer is kept per folder name on this computer), and never in the background.
 * Studio's own folder access is checked in code only until the release build.
 */

import { scan, loadSupport, changes, summary, KINDS } from './supportfolder.js';
import { readLin } from './lin-file.js';
import { parsePat } from './patfile.js';
import { LIB } from './shx-text.js';
import { readCtb } from './ctb.js';
import { readTableBytes } from './stb.js';
import { keepInLibrary, readLibrary } from './plotstyle-lib.js';

const ANSWER_KEY = 'cadcraft.support.scripts';
const read = () => { try { return JSON.parse(localStorage.getItem(ANSWER_KEY) || '{}') || {}; } catch { return {}; } };
const write = (o) => { try { localStorage.setItem(ANSWER_KEY, JSON.stringify(o)); } catch { /* private mode: asked again next time */ } };

export function installSupportFolder({ doc, engine, host, t, ask, print }) {
  const S = { set: null, folder: null, scan: null, lines: [], lins: [], loaded: false, session: false };
  const keyOf = () => (S.folder?.name || '') + '/' + (S.set?.supportFolder || '');
  const path = () => S.set?.supportFolder || '';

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

  const hooks = {
    font(name, bytes) {
      if (/\.shx$/i.test(name)) return LIB.addSession(name, bytes).ok ? 1 : 0;
      if (typeof FontFace === 'undefined' || typeof document === 'undefined') return 0;   // .ttf / .otf: the browser's own font loader
      const family = name.replace(/\.[^.]+$/, '');
      try { const f = new FontFace(family, bytes.slice().buffer); f.load().then(() => { document.fonts.add(f); }, () => {}); return 1; } catch { return 0; }
    },
    linetype(list) { S.lins.push(list); return putLinetypes(list); },
    pattern(map) { engine.hatchLib ??= new Map(); for (const [k, v] of map) engine.hatchLib.set(k, v); return map.size; },
    async plotstyle(name, bytes) {
      const c = await readTableBytes(bytes, readCtb);
      if (!c.ok) return false;
      const tb = { ...c.table, name: name.replace(/\.(ctb|stb)$/i, '') };
      return keepInLibrary(tb) ? tb.name : false;
    },
    get palette() { return host.toolPalettes?.mergeText ? (text) => host.toolPalettes.mergeText(text) : null; },   // the page installs these after this: look when used
    get alias() { return host.applyAliasText ? (text) => host.applyAliasText(text) : null; },
    get script() { return host.runLispFiles ? (files) => host.runLispFiles(files) : null; },
  };

  async function askScripts(names) {
    const k = keyOf(), saved = read()[k];
    if (saved === 'yes') return true;
    if (saved === 'no') return false;
    const a = await ask({ title: t('support.script.title'), text: t('support.script.text', { path: path(), names: names.join(', ') }),
      buttons: [['later', t('support.script.later'), 'btn-line'], ['no', t('support.script.no'), 'btn-line'], ['yes', t('support.script.yes'), 'btn-plot']] });
    if (a === 'yes' || a === 'no') { const o = read(); o[k] = a; write(o); }
    return a === 'yes';
  }

  function attach(set, folder) {
    if (S.set?.supportFolder !== set?.supportFolder || S.folder !== folder) Object.assign(S, { scan: null, loaded: false, lins: [], lines: [] });
    S.set = set; S.folder = folder;
  }

  async function load() {
    if (!path() || !S.folder) return { ok: false, none: true };
    S.lins = [];
    const sc = await scan(S.folder, path());
    if (!sc.ok || (!sc.entries.length && !(await S.folder.list().catch(() => [])).some((p) => p.startsWith(path() + '/')))) {
      print(t('support.missing', { path: path(), folder: S.folder.name }));
      return { ok: false, missing: true };
    }
    const r = await loadSupport(sc, hooks, { own, askScripts, readLin, parsePat });
    S.scan = sc; S.loaded = true; S.lines = r.lines; S.scripts = r.scripts;
    print(t('support.line.head', { n: r.loaded.length, path: path() }));
    for (const l of r.lines) print('  ' + l);
    host.supportFolderChanged?.();
    return { ok: true, ...r };
  }

  /** The line types the folder gave, into the drawing that is open now (opening a drawing replaced the document's own list). */
  function intoDoc() { for (const list of S.lins) putLinetypes(list); }

  async function check() {
    if (!S.loaded || !path() || !S.folder) return { any: false, changed: [], added: [], removed: [] };
    const now = await scan(S.folder, path());
    return now.ok ? changes(S.scan, now) : { any: false, changed: [], added: [], removed: [] };
  }

  function state() {
    const entries = (S.scan?.entries || []).map((e) => ({ name: e.name, kind: e.kind }));
    const ans = read()[keyOf()];
    return { path: path(), entries, counts: summary(entries), loaded: S.loaded, scripts: !entries.some((e) => e.kind === 'script') ? 'none' : ans || 'ask', kinds: KINDS };
  }

  function forgetAnswer() { const o = read(); delete o[keyOf()]; write(o); }

  return (host.supportFolder = { attach, load, intoDoc, check, state, forgetAnswer });
}
