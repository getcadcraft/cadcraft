/* SPDX-License-Identifier: Apache-2.0 */
/* i18n-ignore-file (the error messages here are for the console and reach people only inside newtemplate.unreadable) */
/**
 * new-template.js — a drawing of your own as the template every new drawing starts from (0.16 MW.1111). DOM-free: the store is passed in,
 * so Node tests it with a fake one. The bytes of the drawing (our own DWG, or a DWG / DXF a person picked, kept as picked) live in
 * IndexedDB (a drawing is far too large for localStorage); only the name, date and counts sit in the small keyed store.
 *
 *   const tpl = createNewTemplate({ store, small })
 *     store  { get(key), set(key, value), del(key) }   async; the bytes (an object { bytes, name, format })
 *     small  { get(key), set(key, value), del(key) }   sync, tiny (localStorage); the info line
 *   tpl.templateInfo()                       → { name, size, savedAt, objects, layers, format } | null
 *   tpl.saveTemplate(bytes, { name, format, objects, layers, replace })
 *                                            → { ok: true } | { ok: false, why: 'size' | 'exists' | 'empty' | 'store', max? }
 *                                              'exists': one is kept already; the caller asks, then passes { replace: true }
 *   tpl.readTemplate()                       → { bytes, name, format } | null     (read at every NEW, never cached: two tabs share the store)
 *   tpl.clearTemplate()
 *   templateWins(template, policy)           → true when Default Policies must not be applied (a template is kept)
 *   idbStore() / localSmall()                the browser's stores
 */
export const MAX_TEMPLATE_BYTES = 20 * 1024 * 1024;
const KEY = 'cadcraft.newtemplate', BYTES_KEY = 'template';

export function createNewTemplate({ store, small }) {
  const info = () => {
    try { const o = JSON.parse(small.get(KEY) || 'null'); return o && typeof o.name === 'string' ? o : null; } catch { return null; }
  };
  return {
    templateInfo: () => info(),
    async saveTemplate(bytes, { name = 'template', format = 'dwg', objects = 0, layers = 0, replace = false } = {}) {
      if (!bytes || !bytes.length) return { ok: false, why: 'empty' };
      if (bytes.length > MAX_TEMPLATE_BYTES) return { ok: false, why: 'size', max: MAX_TEMPLATE_BYTES, size: bytes.length };
      if (info() && !replace) return { ok: false, why: 'exists', current: info() };
      try {
        await store.set(BYTES_KEY, { bytes, name: String(name).slice(0, 120), format });
        small.set(KEY, JSON.stringify({ name: String(name).slice(0, 120), size: bytes.length, savedAt: new Date().toISOString(), objects: objects | 0, layers: layers | 0, format }));
      } catch (err) { return { ok: false, why: 'store', error: err?.message || String(err) }; }
      return { ok: true };
    },
    /** The kept drawing, or null when there is none. A store that fails throws, so the caller can say why once. */
    async readTemplate() {
      if (!info()) return null;
      const rec = await store.get(BYTES_KEY);
      if (!rec || !rec.bytes || !rec.bytes.length) throw Object.assign(new Error('The template is missing from this browser.'), { missing: true });
      return { bytes: rec.bytes, name: rec.name, format: rec.format };
    },
    async clearTemplate() {
      small.del(KEY);
      try { await store.del(BYTES_KEY); } catch { /* the info line is gone: the template is off */ }
    },
  };
}

/** With a template the template's own units, length format and text height stand: the Default Policies are not applied. */
export function templateWins(templateKept) { return !!templateKept; }

/** The page's small store (localStorage, falling back to memory when it is off). */
export function localSmall(ls = globalThis.localStorage) {
  const mem = new Map();
  return {
    get: (k) => { try { return ls.getItem(k); } catch { return mem.get(k) ?? null; } },
    set: (k, v) => { try { ls.setItem(k, v); } catch { mem.set(k, v); } },
    del: (k) => { try { ls.removeItem(k); } catch { /* off */ } mem.delete(k); },
  };
}

/** IndexedDB with one object store, opened as the autosave store is (its own database). */
export function idbStore(factory = globalThis.indexedDB, name = 'cadcraft-newtemplate') {
  if (!factory) throw Object.assign(new Error('IndexedDB is not available here.'), { code: 'unavailable' });
  let dbp = null;
  const open = () => dbp || (dbp = new Promise((resolve, reject) => {
    const req = factory.open(name, 1);
    req.onupgradeneeded = () => { if (!req.result.objectStoreNames.contains('kv')) req.result.createObjectStore('kv'); };
    req.onsuccess = () => { const db = req.result; db.onversionchange = () => { db.close(); dbp = null; }; resolve(db); };
    req.onerror = () => { dbp = null; reject(req.error); };
    req.onblocked = () => { dbp = null; reject(new Error('The template store is blocked by another tab.')) };
  }));
  const run = async (mode, fn) => {
    const db = await open();
    return new Promise((resolve, reject) => {
      const tx = db.transaction('kv', mode);
      let out;
      tx.oncomplete = () => resolve(out);
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error || new Error('aborted'));
      out = fn(tx.objectStore('kv'));
    }).then((v) => (v && typeof v === 'object' && 'result' in v ? v.result : v));
  };
  const req = (r) => { const h = { result: undefined }; r.onsuccess = () => { h.result = r.result; }; return h; };
  return {
    get: (k) => run('readonly', (s) => req(s.get(k))),
    set: (k, v) => run('readwrite', (s) => { s.put(v, k); }),
    del: (k) => run('readwrite', (s) => { s.delete(k); }),
  };
}
