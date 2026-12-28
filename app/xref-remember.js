/* SPDX-License-Identifier: Apache-2.0 */
/**
 * xref-remember.js — linked drawings come back when their drawing is opened again (s-3363).
 *
 * A saved drawing names its linked files, but a web page cannot open a file by a name or a path. What it can keep, on this computer
 * only (IndexedDB), is what the browser gave it when the person picked the file: a file handle (Chrome, Edge and other browsers with
 * the file picker that returns one). On opening the drawing again the file is read through that handle: at once where the browser
 * still allows it, else after one click on the card (the browser asks to allow it). Where there is no handle (Firefox, Safari, a
 * first time on this computer) the card asks for the files, all at once. CadCraft Studio remembers the path of the file picked in
 * its own dialog. Nothing here is written into the drawing and nothing leaves the computer.
 *
 *   const m = installXrefRemember({ root, el, t, doc, print, readLink(file, ifc) → { drawing, fileName }, desktop, redraw, watched })
 *   m.remember({ name, handle?, path? })   a file was picked for a link
 *   await m.choose(multiple)               the picker → [{ file, handle?, path? }] ([] cancelled); what it returns is remembered
 *   await m.afterOpen()                    another drawing is open: load what can be loaded, show the card for the rest
 *   await m.pathFor(linkPath)              Studio: the remembered path of that file name, or null
 */
import { loadLink, xrefTree, flatTree, fileKey, nestedLines } from './xref-nested.js';

const DB = 'cc-xref-files', STORE = 'files', MAX = 500;
const EXT = /\.(dwg|dxf|cbor|ifc|lbrn2?)$/i;
const lower = (s) => fileKey(s || '');

export function memoryStore(factory = globalThis.indexedDB) {
  const mem = new Map();
  const plain = { async all() { return [...mem.values()]; }, async put(r) { mem.set(r.id, r); }, async del(id) { mem.delete(id); } };
  if (!factory) return plain;
  let dbp = null;
  const open = () => dbp || (dbp = new Promise((ok, no) => {
    const q = factory.open(DB, 1);
    q.onupgradeneeded = () => q.result.createObjectStore(STORE, { keyPath: 'id' });
    q.onsuccess = () => ok(q.result);
    q.onerror = () => { dbp = null; no(q.error); };
  }));
  const run = async (mode, fn) => {
    const db = await open();
    return new Promise((ok, no) => {
      const tx = db.transaction(STORE, mode), q = fn(tx.objectStore(STORE));
      tx.oncomplete = () => ok(q?.result);
      tx.onerror = tx.onabort = () => no(tx.error);
    });
  };
  return {   // a browser that refuses the database (private window) keeps them for this visit
    all: () => run('readonly', (s) => s.getAll()).catch(() => plain.all()),
    put: (r) => run('readwrite', (s) => s.put(r)).catch(() => plain.put(r)),
    del: (id) => run('readwrite', (s) => s.delete(id)).catch(() => plain.del(id)),
  };
}

/** The record to use for a file name: the newest one this drawing used; else the only file of that name; else none (not guessed). */
export function pickRecord(records, name, host) {
  const same = records.filter((r) => r.key === lower(name)).sort((a, b) => b.when - a.when);
  return (host && same.find((r) => r.hosts.includes(host))) || (same.length === 1 ? same[0] : null);
}

export function createMemory(store = memoryStore()) {
  let n = 0;
  /** → the record's id. The same file (same entry, or same path) is one record. */
  async function remember({ name, handle = null, path = null, host = '' }) {
    if (!handle && !path) return null;
    let id = null, hosts = [];
    for (const r of await store.all()) {
      if (r.key !== lower(name)) continue;
      let same = !!(path && r.path === path);
      if (!same && handle && r.handle) { try { same = await handle.isSameEntry(r.handle); } catch { same = false; } }
      if (same) { id = r.id; hosts = r.hosts; break; }
    }
    id ||= Date.now().toString(36) + '-' + (n++) + Math.random().toString(36).slice(2, 7);
    if (host && !hosts.includes(host)) hosts = [...hosts, host].slice(-20);
    await store.put({ id, key: lower(name), name, ...(handle ? { handle } : {}), ...(path ? { path } : {}), hosts, when: Date.now() });
    const all = await store.all();
    if (all.length > MAX) for (const r of all.sort((a, b) => a.when - b.when).slice(0, all.length - MAX)) await store.del(r.id);
    return id;
  }
  async function noteHost(id, host) {
    const r = host && (await store.all()).find((x) => x.id === id);
    if (r && !r.hosts.includes(host)) await store.put({ ...r, hosts: [...r.hosts, host].slice(-20) });
  }
  return { remember, noteHost, find: async (name, host) => pickRecord(await store.all(), name, host) };
}

export function installXrefRemember({ root, el, t, doc, print, readLink, desktop = null, redraw = () => {}, watched = () => {}, win = window, store = undefined }) {
  const memory = createMemory(store);
  const hostName = () => lower(doc.meta?.savedFile || doc.meta?.source || '');
  const desk = () => (desktop && typeof desktop.openDialog === 'function' && typeof desktop.readFile === 'function' ? desktop : null);
  const used = new Map();   // file key → record id read or picked in this visit
  let card = null, turn = 0, busy = false;
  let held = new Map();   // files chosen for the drawing on screen: a nested file asked for later needs the one that links it again

  async function remember({ name, handle = null, path = null }) {
    try { const id = await memory.remember({ name, handle, path, host: hostName() }); if (id) used.set(lower(name), id); } catch (err) { console.warn('xref-remember:', err); }
  }

  async function choose(multiple = true, inside = null) {
    const d = desk();
    let out = [];
    if (d) {
      const paths = (await d.openDialog({ multiple, filters: [{ name: t('files.type.drawings'), extensions: ['dwg', 'dxf', 'cbor', 'lbrn', 'lbrn2', 'ifc'] }] })) || [];
      for (const p of paths) out.push({ path: p, file: new File([await d.readFile(p)], p.replace(/^.*[\\/]/, '')) });
    } else if (typeof win.showOpenFilePicker === 'function') {
      try {
        const hs = await win.showOpenFilePicker({ multiple, types: [{ description: t('files.type.drawings'), accept: { 'application/octet-stream': ['.dwg', '.dxf', '.cbor', '.lbrn', '.lbrn2', '.ifc'] } }] });
        for (const h of hs) out.push({ handle: h, file: await h.getFile() });
      } catch { return []; }   // cancelled
    } else {
      out = await new Promise((done) => {
        const inp = el('input', { type: 'file', multiple, accept: '.dwg,.dxf,.cbor,.lbrn,.lbrn2,.ifc', className: 'visually-hidden', tabIndex: -1, 'aria-hidden': 'true', dataset: { xrefFiles: '' } });
        const finish = (v) => { inp.remove(); done(v); };
        inp.addEventListener('change', () => finish([...inp.files].map((file) => ({ file }))));
        inp.addEventListener('cancel', () => finish([]));
        (inside || root).append(inp);
        inp.click();
      });
    }
    out = out.filter((c) => EXT.test(c.file.name));
    for (const c of out) await remember({ name: c.file.name, handle: c.handle || null, path: c.path || null });
    return out;
  }

  const links = () => flatTree(xrefTree(doc));
  const broken = () => links().filter((n) => n.state === 'unloaded' || n.state === 'missing');

  /**
   * Load what can be read. click: the browser may ask to allow a file (only right after a click). pool: files chosen just now.
   * → { ask: names waiting for the browser's OK, unknown: names no file is remembered for }
   */
  async function load(click, pool = new Map()) {
    const ask = new Set(), unknown = new Set(), got = new Map();
    const mine = turn, host = hostName();
    for (const [k, v] of pool) held.set(k, v);
    const fileFor = async (name) => {
      const key = lower(name);
      if (got.has(key)) return got.get(key);
      if (held.has(key)) { got.set(key, held.get(key)); return held.get(key); }
      const rec = await memory.find(name, host);
      let out = null;
      try {
        if (rec?.handle) {
          let p = rec.handle.queryPermission ? await rec.handle.queryPermission({ mode: 'read' }) : 'granted';
          if (p !== 'granted' && click) p = await rec.handle.requestPermission({ mode: 'read' }).catch(() => 'prompt');
          if (p === 'granted') out = { handle: rec.handle, file: await rec.handle.getFile() };
          else ask.add(rec.name);
        } else if (rec?.path && desk()) out = { path: rec.path, file: new File([await desk().readFile(rec.path)], rec.name) };
      } catch { out = null; }   // moved, renamed or deleted: it is asked for
      if (out) { got.set(key, out); used.set(key, rec.id); }
      return out;
    };
    const entries = new Map();
    const find = async (path, parent, ifc) => {
      const c = await fileFor(path);
      if (!c) return null;
      const k = lower(path) + '|' + JSON.stringify(ifc || null);
      if (!entries.has(k)) entries.set(k, readLink(c.file, ifc).catch((err) => { print(t('app.insertf.read_failed', { file: c.file.name, why: err.message })); return null; }));
      return entries.get(k);
    };
    const tops = [...new Set(broken().map((n) => n.top))];
    const wasDirty = doc.dirty;
    let loaded = 0;
    for (const name of tops) {
      const node = xrefTree(doc).find((n) => n.name === name);
      if (!node) continue;
      const block = doc.blocks.get(name), path = block.xref.path || name;
      if (node.state === 'loaded') {   // only something nested is missing: read it again only when a nested file can now be had
        let can = false;
        for (const c of flatTree(node.children)) if (c.state !== 'loaded' && c.state !== 'circle' && c.state !== 'depth' && await fileFor(c.path)) can = true;
        if (!can) continue;
      }
      const entry = await find(path, null, block.xref.ifc);
      if (mine !== turn) return null;   // another drawing meanwhile
      if (!entry) { if (node.state !== 'loaded') unknown.add(String(path).replace(/^.*[\\/]/, '')); continue; }
      const r = await loadLink(doc, name, entry, { find, byName: true, savePath: block.xref.path });
      for (const line of nestedLines({ ...r, missing: [] }, t)) print(line);
      if (r.refused) continue;
      loaded++;
      print(t('xref.again.loaded', { name, file: entry.fileName }));
      const c = got.get(lower(path));
      if (c?.handle) watched(name, { handle: c.handle, file: c.file });
    }
    if (loaded) { if (!wasDirty) doc.markSaved(); doc.emitLayers?.(); redraw(); }
    for (const n of broken()) {
      const file = String(n.path).replace(/^.*[\\/]/, '');
      if (file && !ask.has(file)) unknown.add(file);
    }
    for (const a of ask) unknown.delete(a);
    return { ask: [...ask], unknown: [...unknown] };
  }

  function close() { card?.remove(); card = null; }

  /** The card at the top of the drawing: which files, and the one button that loads them. Not a dialog: the drawing stays usable. */
  function show({ ask, unknown }) {
    close();
    const names = [...ask, ...unknown];
    if (!names.length) return;
    const pick = !ask.length;
    const keeps = !!desk() || typeof win.showOpenFilePicker === 'function';
    const go = el('button', { type: 'button', className: 'btn-plot btn-sm-cc', dataset: { xrefAgain: pick ? 'choose' : 'load' } }, t(pick ? 'xref.ask.choose' : 'xref.again.load'));
    const later = el('button', { type: 'button', className: 'btn-line btn-sm-cc', dataset: { xrefAgain: 'later' } }, t('xref.watch.later'));
    card = el('div', { role: 'region', 'aria-label': t('xref.again.title'), dataset: { xrefAgainCard: '' },
      style: 'position:fixed;left:50%;transform:translateX(-50%);top:30%;z-index:60;width:min(30rem,calc(100vw - 1.5rem));max-height:50vh;overflow:auto;background:var(--sheet-2,#fff);color:var(--ink,#111);border:2px solid var(--pen-2,#333);border-radius:.4rem;box-shadow:var(--card-shadow,0 6px 24px rgba(0,0,0,.35));padding:.8rem 1rem' },
      el('strong', {}, t('xref.again.title')),
      el('p', { style: 'margin:.4rem 0' }, t(pick ? (keeps ? 'xref.again.choose' : 'xref.again.choose.each') : 'xref.again.allow')),
      el('ul', { style: 'margin:.2rem 0 .6rem' }, names.map((x) => el('li', {}, x))),
      el('div', { style: 'display:flex;gap:.5rem;justify-content:flex-end' }, later, go));
    later.addEventListener('click', close);
    go.addEventListener('click', async () => {
      if (busy) return;
      busy = true; go.disabled = true;
      const mine = turn;
      try {
        let left;
        if (pick) {
          const chosen = await choose(true, card);
          if (!chosen.length || mine !== turn) { go.disabled = false; return; }
          left = await load(true, new Map(chosen.map((c) => [lower(c.file.name), c])));
        } else {
          left = await load(true);
          if (left && left.ask.length && left.ask.join('|') === ask.join('|')) print(t('xref.again.refused'));
        }
        if (left && mine === turn) show(left);
      } catch (err) { print(t('xref.panel.failed', { why: String(err?.message || err) })); go.disabled = false; } finally { busy = false; }
    });
    root.append(card);
  }

  async function afterOpen() {
    turn++; close(); held = new Map();
    if (!broken().length) return;
    const mine = turn;
    busy = true;
    try { const left = await load(false); if (left && mine === turn) show(left); } catch (err) { console.warn('xref-remember:', err); } finally { busy = false; }
  }

  let soon = 0;
  doc.on?.((kind) => {
    if (kind === 'load') { turn++; close(); return; }
    if (kind === 'view') return;
    win.clearTimeout(soon);
    soon = win.setTimeout(async () => {
      if (card && !busy && !broken().length) close();   // loaded another way (XREF Reload, the panel)
      const host = hostName();   // saved: these files belong to the drawing of this name
      if (!doc.dirty && host) for (const n of links()) { const id = used.get(lower(n.path)); if (id) await memory.noteHost(id, host).catch(() => {}); }
    }, 300);
  });

  return { remember, choose, afterOpen, pathFor: async (p) => (await memory.find(p, hostName()).catch(() => null))?.path || null };
}
