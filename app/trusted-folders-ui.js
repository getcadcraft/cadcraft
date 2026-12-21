/* SPDX-License-Identifier: Apache-2.0 */
/**
 * trusted-folders-ui.js — the page side of the trusted folders (the rules are trusted-folders.js).
 *
 *   const tf = createTrustedFolders({ fileHost, t, store })      → host.trustedFolders
 *   tf.ready                    resolves once the list is read from this computer
 *   tf.list()                   → [{ id, name, deep, where }]
 *   tf.can()                    a folder can be picked here (Chrome, Edge, Studio)
 *   tf.add()                    pick a folder and add it ("this folder only") → entry | null
 *   tf.remove(id) / tf.setDeep(id, deep)
 *   tf.trustedFolder(folder, sub)   is the folder `sub` inside the host folder `folder` covered? → entry | null
 *   tf.trustedFile(handle)          is this file (a browser file handle) covered? → entry | null
 *   tf.trustFolder(folder, sub)     add that folder ("this folder only"), for the answer "Trust this folder"
 *   mountTrustedSetting({ settingsDlg, trusted, t, el })     the section in Options
 *
 * The list stays on this computer (the browser's own store, the same one the backup folder uses; in Studio a path). It is never written
 * into a drawing, a set file or an account setting: a file must not be able to trust itself.
 */
import { backupStore } from './backup-save.js';
import { MAX_TRUSTED, isTrusted, relationByPath, newEntry, addEntry, removeEntry, setDeep } from './trusted-folders.js';

const STORE_KEY = 'trusted-folders';

export function createTrustedFolders({ fileHost, t, store = backupStore(), win = globalThis }) {
  let items = [];   // [{ id, name, deep, where, handle? }]
  const listeners = new Set();
  const desktop = !!fileHost?.desktop;
  const can = () => (desktop ? typeof fileHost.desktop.openFolderDialog === 'function' : typeof win.showDirectoryPicker === 'function');
  const ready = (async () => { try { const v = await store.get(STORE_KEY); if (Array.isArray(v)) items = v.slice(0, MAX_TRUSTED); } catch { /* none kept */ } })();
  const keep = async () => { try { await store.set(STORE_KEY, items); } catch { /* kept for this visit */ } for (const f of listeners) f(); };
  const plain = (e) => ({ id: e.id, name: e.name, deep: e.deep, where: e.where });

  async function relHandle(entry, handle) {
    if (!entry.handle || typeof entry.handle.resolve !== 'function' || !handle) return null;
    const r = await entry.handle.resolve(handle);
    return r ? r.join('/') : r === null ? null : '';   // an empty path = the folder itself
  }
  async function walkDir(folder, sub) {
    let d = folder.handle;
    for (const p of String(sub || '').split('/').filter(Boolean)) d = await d.getDirectoryHandle(p);
    return d;
  }
  const relOfFolder = (folder, sub) => async (entry) => {
    if (folder?.path && entry.where) return relationByPath(entry.where, folder.path.replace(/[\\/]+$/, '') + (sub ? '/' + sub : ''));
    if (folder?.handle) return relHandle(entry, await walkDir(folder, sub));
    return null;
  };

  async function addFrom(folder) {
    if (!folder) return null;
    const entry = newEntry(folder.name, folder.path || '', false);
    const e = folder.path ? entry : { ...entry, handle: folder.handle };
    let same = () => false;
    if (!folder.path && folder.handle) {
      const dups = [];
      for (const o of items) { try { if (o.handle && await o.handle.isSameEntry(folder.handle)) dups.push(o.id); } catch { /* skip */ } }
      same = (o) => dups.includes(o.id);
    }
    const r = addEntry(items, e, same);
    items = r.list;
    if (r.added) await keep();
    return r.added || r.same || null;
  }

  return {
    ready, can, list: () => items.map(plain), onChange: (f) => { listeners.add(f); return () => listeners.delete(f); },
    isFull: () => items.length >= MAX_TRUSTED,
    async add() {
      await ready;
      if (!can()) return null;
      const folder = await fileHost.pickFolder({ id: 'cadcraft-trust', title: t('trust.pick') });
      return addFrom(folder);
    },
    async remove(id) { await ready; items = removeEntry(items, id); await keep(); },
    async setDeep(id, deep) { await ready; items = setDeep(items, id, deep); await keep(); },
    async trustedFolder(folder, sub) { await ready; return isTrusted(items, relOfFolder(folder, sub), 'folder'); },
    async trustedFile(handle) { await ready; return isTrusted(items, (e) => relHandle(e, handle), 'file'); },
    async trustedFileIn(folder, subFile) { await ready; return isTrusted(items, relOfFolder(folder, subFile), 'file'); },
    async trustFolder(folder, sub) {
      await ready;
      if (folder?.path) return addFrom({ name: String(sub || folder.name).split('/').pop() || folder.name, path: folder.path.replace(/[\\/]+$/, '') + (sub ? '/' + sub : '') });
      if (folder?.handle) { const d = await walkDir(folder, sub); return addFrom({ name: d.name, handle: d }); }
      return null;
    },
    canTrust: (folder) => !!(folder && (folder.path || folder.handle)),
  };
}

/** The Options fieldset (settings.inc [data-cc-trust-set]): the list, add, the choice per row, remove. */
export function mountTrustedSetting({ settingsDlg, trusted, t }) {
  const set = settingsDlg?.querySelector('[data-cc-trust-set]');
  if (!set) return () => {};
  const listEl = set.querySelector('[data-trust-list]'), none = set.querySelector('[data-trust-unavailable]'), empty = set.querySelector('[data-trust-empty]'), add = set.querySelector('[data-trust-add]'), full = set.querySelector('[data-trust-full]');
  const can = trusted.can();
  none.hidden = can; add.disabled = !can;
  const paint = async () => {
    await trusted.ready;
    const l = trusted.list();
    empty.hidden = l.length > 0;
    full.hidden = !trusted.isFull();
    add.disabled = !can || trusted.isFull();
    listEl.replaceChildren(...l.map((e) => {
      const li = document.createElement('li');
      li.dataset.trustRow = e.id;
      const nm = document.createElement('span'); nm.className = 'cc-trust-name'; nm.textContent = e.where || e.name; nm.title = e.where || e.name; nm.dataset.trustName = '';
      const sel = document.createElement('select'); sel.dataset.trustDeep = ''; sel.setAttribute('aria-label', t('trust.reach'));
      for (const [v, k] of [['one', 'trust.one'], ['deep', 'trust.deep']]) { const o = document.createElement('option'); o.value = v; o.textContent = t(k); sel.append(o); }
      sel.value = e.deep ? 'deep' : 'one';
      sel.addEventListener('change', async () => { await trusted.setDeep(e.id, sel.value === 'deep'); });
      const rm = document.createElement('button'); rm.type = 'button'; rm.className = 'btn-line btn-sm-cc'; rm.dataset.trustRemove = ''; rm.textContent = t('trust.remove');
      rm.addEventListener('click', async () => { await trusted.remove(e.id); });
      li.append(nm, ' ', sel, ' ', rm);
      return li;
    }));
  };
  add.addEventListener('click', async () => { try { await trusted.add(); } catch (err) { console.warn('trusted folders:', err); } paint(); });
  trusted.onChange(paint);
  paint();
  return paint;
}
