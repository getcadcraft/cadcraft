/* SPDX-License-Identifier: Apache-2.0 */
/**
 * backup-save.js — Settings › Files, "Keep a backup when saving" (MW.260): on each save the drawing as it was before that
 * save is written as <name>.bak, beside the drawing or into one folder for all. Off by default.
 *
 *   const bk = createBackupKeeper({ mode: () => 'off' | 'beside' | 'folder', fileHost, store, ask, print, t, win })
 *   bk.opened(doc, file, hostFile)        remember the drawing as it was opened
 *   const job = await bk.prepare(doc, target)     BEFORE the save writes: holds the previous bytes while they are still there
 *   await job.commit({ result, data, handle })    after a save that worked: writes the backup, remembers what was saved
 * A backup that cannot be written is said in the command line and never stops the save.
 *
 * Browser: Save downloads a copy, so the previous state is the one this keeper holds, and a folder must be allowed once
 * (showDirectoryPicker; the handle is kept in IndexedDB). Desktop: the shell lets the app write only what the person chose,
 * so a folder is asked for the first time it is needed.
 */
import { folderBackupName, numberedBackupName, safeFileName } from './backupfile.js';

const dirOfPath = (p) => String(p).slice(0, Math.max(String(p).lastIndexOf('/'), String(p).lastIndexOf('\\')));
const joinPath = (dir, name) => dir + (dir.includes('\\') && !dir.includes('/') ? '\\' : '/') + name;
const fileOfPath = (p) => String(p).split(/[\\/]/).pop();
const stemOf = (name) => String(name || 'Drawing1').replace(/\.[^.]+$/, '');
const asBytes = async (data) => (typeof data === 'string' ? new TextEncoder().encode(data) : data instanceof Blob ? new Uint8Array(await data.arrayBuffer()) : new Uint8Array(data.buffer ? data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength) : data));

/** Can this host keep a backup at all? The desktop app, or a browser with folder access. */
export const canKeepBackups = (fileHost, win = globalThis) => !!(fileHost?.desktop ? typeof fileHost.desktop.writeFile === 'function' && typeof fileHost.desktop.openFolderDialog === 'function' : typeof win.showDirectoryPicker === 'function');

/** get(key) / set(key, value) over IndexedDB (folder handles can be stored there, not in localStorage); memory without it. */
export function backupStore(factory = globalThis.indexedDB) {
  const mem = new Map();
  let dbp = null;
  const open = () => (dbp ||= new Promise((res, rej) => {
    const q = factory.open('cadcraft-backup', 1);
    q.onupgradeneeded = () => q.result.createObjectStore('kv');
    q.onsuccess = () => res(q.result);
    q.onerror = () => rej(q.error);
  }));
  const run = async (mode, fn) => { const db = await open(); return new Promise((res, rej) => { const tx = db.transaction('kv', mode), r = fn(tx.objectStore('kv')); tx.oncomplete = () => res(r.result); tx.onerror = tx.onabort = () => rej(tx.error); }); };
  return {
    async get(k) { if (mem.has(k)) return mem.get(k); try { return factory ? await run('readonly', (s) => s.get(k)) : undefined; } catch { return undefined; } },
    async set(k, v) { mem.set(k, v); try { if (factory) { await run('readwrite', (s) => s.put(v, k)); mem.delete(k); } } catch { /* private window: kept for this visit */ } },
  };
}

export function createBackupKeeper({ mode, fileHost, store = backupStore(), ask, print, t, win = globalThis }) {
  const last = new Map();   // doc.meta.backupId → { data, name, path, handle }: the drawing as last opened or saved
  let seq = 0;
  const idOf = (doc) => (doc.meta.backupId ||= 'b' + Date.now().toString(36) + '-' + (++seq));
  const on = () => mode() !== 'off' && canKeepBackups(fileHost, win);
  const desk = () => fileHost.desktop;
  const same = async (a, b) => !!(a && b && typeof a.isSameEntry === 'function' && (await a.isSameEntry(b).catch(() => false)));

  async function allowed(dir) {
    if (!dir) return false;
    if (typeof dir.queryPermission !== 'function') return true;
    if ((await dir.queryPermission({ mode: 'readwrite' })) === 'granted') return true;
    try { return (await dir.requestPermission({ mode: 'readwrite' })) === 'granted'; } catch { return false; }   // needs a click: the question below gives one
  }
  /** A question first: its button is the click the browser wants before it shows a folder window or asks permission. */
  async function question(text, go) { return (await ask({ title: t('backup.ask.title'), text, buttons: [['cancel', t('backup.ask.skip'), 'btn-line'], ['go', go, 'btn-plot']] })) === 'go'; }
  async function pickDir() {
    try { return await win.showDirectoryPicker({ id: 'cadcraft-backup', mode: 'readwrite' }); }
    catch (e) { if (e?.name === 'AbortError') return null; throw e; }
  }

  /** The folder chosen for "one folder for all" → { name, path } (desktop) | { name, handle } | null. */
  const chosen = async () => (await store.get('folder')) || null;
  async function choose() {
    if (desk()) {
      const f = await fileHost.pickFolder({ write: true, id: 'cadcraft-backup', title: t('backup.folder.title') });
      if (!f) return null;
      await store.set('folder', { name: f.name, path: f.path });
    } else {
      const h = await pickDir();
      if (!h) return null;
      await store.set('folder', { name: h.name, handle: h });
    }
    return chosen();
  }

  async function writeHandle(dir, name, bytes) {
    const w = await (await dir.getFileHandle(name, { create: true })).createWritable();
    await w.write(bytes);
    await w.close();
  }

  /** Browser, beside: the folder the person allowed that holds this file → { dir (the file's own folder), label } | null. */
  async function holding(handle) {
    for (const root of (await store.get('roots')) || []) {
      const rel = typeof root.resolve === 'function' ? await root.resolve(handle).catch(() => null) : null;
      if (!rel || !(await allowed(root))) continue;
      let d = root;
      for (const part of rel.slice(0, -1)) d = await d.getDirectoryHandle(part);
      return { dir: d, label: [root.name, ...rel.slice(0, -1)].join('/') };
    }
    return null;
  }
  async function besideBrowser(handle, bytes, name) {
    let at = await holding(handle);
    if (!at) {
      if (!(await question(t('backup.ask.beside', { file: handle.name }), t('backup.ask.choose')))) return { skipped: true };
      at = await holding(handle);   // a folder allowed before, now permitted again by that click
      if (!at) {
        const root = await pickDir();
        if (!root) return { skipped: true };
        if (!(await root.resolve(handle))) return { why: t('backup.why.not_in_folder', { file: handle.name, folder: root.name }) };
        const roots = [root];
        for (const r of (await store.get('roots')) || []) if (!(await same(r, root))) roots.push(r);
        await store.set('roots', roots.slice(0, 20));
        at = await holding(handle);
      }
    }
    if (!at) return { why: t('backup.why.permission') };
    await writeHandle(at.dir, name, bytes);
    return { where: at.label + '/' + name };
  }

  /** Browser, one folder: the page is not told a drawing's folder, so drawings of one name are told apart by a number. */
  async function nameIn(dir, folderName, stem, prev, doc) {
    const reg = (await store.get('names')) || [];
    for (let n = 1; n < 1000; n++) {
      const name = numberedBackupName(stem, n);
      let mine = null;
      for (const r of reg) if (r.name === name && (await same(r.dir, dir))) { mine = r; break; }
      if (mine) {
        if (prev.handle ? await same(mine.file, prev.handle) : mine.id === idOf(doc)) return name;
        continue;
      }
      if (await dir.getFileHandle(name).then(() => true, (e) => e?.name !== 'NotFoundError')) continue;   // a file we did not write stays
      await store.set('names', [{ name, dir, folderName, file: prev.handle || null, id: idOf(doc) }, ...reg].slice(0, 500));
      return name;
    }
    throw new Error(t('backup.why.names'));
  }

  async function write(doc, prev, dest) {
    const bytes = prev.data, name = numberedBackupName(stemOf(dest.name));
    if (mode() === 'beside') {
      if (desk()) {
        if (!dest.path) return { why: t('backup.why.no_place') };
        const dir = dirOfPath(dest.path), to = joinPath(dir, name);
        try { await desk().writeFile(to, bytes); }
        catch (err) {
          if (!/not_allowed/.test(String(err?.message || err))) throw err;
          if (!(await question(t('backup.ask.beside', { file: dest.name }), t('backup.ask.choose')))) return { skipped: true };
          if (!(await fileHost.pickFolder({ write: true, id: 'cadcraft-backup', title: t('backup.folder.title') }))) return { skipped: true };
          await desk().writeFile(to, bytes);
        }
        return { where: to };
      }
      return dest.handle ? besideBrowser(dest.handle, bytes, name) : { why: t('backup.why.no_place') };
    }
    let folder = await chosen();
    if (!folder) {
      if (!(await question(t('backup.ask.folder'), t('backup.ask.choose')))) return { skipped: true };
      if (!(folder = await choose())) return { skipped: true };
    }
    if (desk()) {
      const to = joinPath(folder.path, dest.path ? folderBackupName(dest.path) : safeFileName(name));
      await desk().writeFile(to, bytes);
      return { where: to };
    }
    if (!(await allowed(folder.handle))) {
      if (!(await question(t('backup.ask.again', { folder: folder.name }), t('backup.ask.allow')))) return { skipped: true };
      if (!(await allowed(folder.handle))) return { why: t('backup.why.permission') };
    }
    const to = await nameIn(folder.handle, folder.name, stemOf(dest.name), dest, doc);
    await writeHandle(folder.handle, to, bytes);
    return { where: folder.name + '/' + to };
  }

  return {
    can: () => canKeepBackups(fileHost, win),
    chosen, choose,
    async opened(doc, file, hf = null) {
      const id = idOf(doc), place = { data: null, name: file.name, path: hf?.path || null, handle: hf?.handle || null };
      last.set(id, place);   // where it came from is kept even with the setting off, so it can be switched on later
      if (!on()) return;
      try { place.data = new Uint8Array(await file.arrayBuffer()); } catch (err) { console.warn('backup:', err); }
    },
    /** target: the HostFile Save will write or came from (the drawing opened before the setting was on is read from it). */
    async prepare(doc, target = null) {
      const id = idOf(doc);
      let prev = last.get(id) || null;
      // a save made with the setting off leaves what is held (and the file on disk, after a download) out of date
      if (!on()) { if (prev) Object.assign(prev, { data: null, stale: true }); return null; }
      const disk = target?.path ? target : !prev?.data && !prev?.stale ? target || prev : null;
      if (disk && (disk.path || disk.handle)) {
        try {   // the file on disk, while it is still the previous save
          const data = disk.path ? new Uint8Array(await desk().readFile(disk.path)) : new Uint8Array(await (await disk.handle.getFile()).arrayBuffer());
          prev = { data, name: disk.path ? fileOfPath(disk.path) : disk.handle.name, path: disk.path || null, handle: disk.handle || null };
        } catch (err) { console.warn('backup:', err); }   // moved or no longer readable: what is remembered, if anything
      }
      return {
        /** result: the save's {how, name, path, target}; handle: the file the browser's save window gave. → what happened */
        async commit({ result, data, handle = null }) {
          const downloaded = result.how === 'downloaded';
          const dest = { name: result.name, path: result.path || (downloaded ? prev?.path || null : null), handle: handle || result.target?.handle || (downloaded ? prev?.handle || null : null) };
          // a backup is of the same drawing file only: a Save as to another name or place starts afresh
          const sameFile = !!prev && (result.path ? prev.path === result.path : !downloaded && dest.handle ? await same(prev.handle, dest.handle) : String(prev.name).toLowerCase() === String(dest.name).toLowerCase());
          let out = { none: true };
          try {
            if (sameFile && prev.data) {
              out = await write(doc, prev, dest);
              if (out.where) print(t('backup.done', { file: out.where }));
              else if (out.why) print(t('backup.failed', { why: out.why }));
              else print(t('backup.skipped'));
            }
          } catch (err) { console.warn('backup:', err); out = { why: String(err?.message || err) }; print(t('backup.failed', { why: out.why })); }
          try { last.set(id, { data: await asBytes(data), ...dest }); } catch (err) { console.warn('backup:', err); last.delete(id); }
          return out;
        },
      };
    },
  };
}

/** The Settings fieldset (settings.inc [data-cc-backup-set]): the folder button and its line; where backups cannot work, why. */
export function mountBackupSetting({ settingsDlg, keeper, mode, t }) {
  const set = settingsDlg?.querySelector('[data-cc-backup-set]');
  if (!set) return () => {};
  const row = set.querySelector('[data-backup-folder]'), name = set.querySelector('[data-backup-folder-name]'), none = set.querySelector('[data-backup-unavailable]');
  const can = keeper.can();
  none.hidden = can;
  if (!can) for (const r of set.querySelectorAll('input[name="ccBackup"]')) r.disabled = true;
  const picked = () => set.querySelector('input[name="ccBackup"]:checked')?.value || mode();   // the dialog saves the choice after this hears of it
  const paint = async () => {
    row.hidden = !can || picked() !== 'folder';
    const f = await keeper.chosen();
    name.textContent = f ? t('backup.folder.chosen', { folder: f.path || f.name }) : t('backup.folder.none');
  };
  set.querySelector('[data-backup-choose]').addEventListener('click', async () => { try { await keeper.choose(); } catch (err) { console.warn('backup:', err); } paint(); });
  set.addEventListener('change', async (e) => {
    if (e.target.name !== 'ccBackup') return;
    paint();
    if (e.target.value === 'folder' && !(await keeper.chosen())) { try { await keeper.choose(); } catch (err) { console.warn('backup:', err); } paint(); }
  });
  settingsDlg.addEventListener('cc-settings-reset', () => setTimeout(paint, 0));
  paint();
  return paint;
}
