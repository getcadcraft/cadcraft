/* SPDX-License-Identifier: Apache-2.0 */
/**
 * file-sources.js (MW.1465): outside file sources, DOM-free. A source is a place outside this computer that holds drawings.
 * Every kind of source implements one small interface (all paths are '/'-rooted, below the address the person gave):
 *   list(path)                        → [{ name, dir, size, modified }]
 *   stat(path)                        → { name, dir, size, modified, version } (rejects 'notfound')
 *   read(path)                        → { bytes: Uint8Array, version }
 *   write(path, bytes, { ifVersion }) → { version }   ifVersion: a version from read/stat = write only if unchanged;
 *                                       NEW = write only if there is no such file; omitted = write whatever is there
 *   mkdir(path)
 * A failure is a SourceError with a code the dialogs put into words. A new kind of source is a new file that calls
 * registerSourceType(); the dialogs draw its form from `fields`.
 *
 * The registry of the person's sources (createSources) lives in the app's settings store, never in a drawing. Outside file
 * sources are OFF until switched on; while off, no source is listed or opened, so no request is made.
 */

/** `ifVersion` for a file that must not exist yet. */
export const NEW = 'new';

export class SourceError extends Error {
  constructor(code, detail = '') { super(code + (detail ? ': ' + detail : '')); this.name = 'SourceError'; this.code = code; this.detail = detail; }
}

const TYPES = new Map();
/** def = { type, fields: [{ key, kind: 'url' | 'text' | 'password' }], check(config) → null | error code, create(config, { password, fetch }) → source } */
export function registerSourceType(def) { TYPES.set(def.type, def); }
export const sourceType = (type) => TYPES.get(type) || null;
export const sourceTypes = () => [...TYPES.values()];

export const STORE_KEY = 'cadcraft.outsideSources';
const RECENT_MAX = 8;

/** A settings store over localStorage (or memory when there is none / it is closed). */
export function localStore(key = STORE_KEY, ls = globalThis.localStorage) {
  let mem = null;
  return {
    get() { try { const v = JSON.parse(ls.getItem(key)); return v && typeof v === 'object' ? v : mem; } catch { return mem; } },
    set(v) { mem = v; try { ls.setItem(key, JSON.stringify(v)); } catch { /* private window: kept for this page */ } },
  };
}

/** '/a/./b//c' → '/a/b/c'; '..' never climbs above the root. */
export function cleanPath(p) {
  const out = [];
  for (const s of String(p || '').split('/')) { if (!s || s === '.') continue; if (s === '..') out.pop(); else out.push(s); }
  return '/' + out.join('/');
}
export const joinPath = (dir, name) => cleanPath(dir + '/' + name);
export const parentPath = (p) => cleanPath(p.slice(0, p.lastIndexOf('/')));
export const baseName = (p) => cleanPath(p).split('/').pop() || '';

export function createSources({ store = localStore(), fetch: fetchFn = null } = {}) {
  const session = new Map();   // source id → password typed in this page (never stored unless Remember is ticked)
  const data = () => {
    const d = store.get() || {};
    return { on: d.on === true, sources: Array.isArray(d.sources) ? d.sources.filter((s) => s && s.id && TYPES.has(s.type)) : [], recent: Array.isArray(d.recent) ? d.recent : [] };
  };
  const put = (d) => store.set(d);
  const find = (id) => data().sources.find((s) => s.id === id) || null;

  const api = {
    enabled: () => data().on,
    setEnabled(on) { const d = data(); d.on = !!on; put(d); if (!d.on) session.clear(); },
    /** The person's sources; [] while the switch is off. Passwords are not handed out. */
    list() { const d = data(); return d.on ? d.sources.map(({ password, ...s }) => ({ ...s, remembered: password !== undefined })) : []; },
    get(id) { return api.list().find((s) => s.id === id) || null; },
    /** config = { id?, type, name, url, user, …, password, remember } → the id. Rejects a config its type refuses. */
    save(config) {
      const T = TYPES.get(config.type);
      if (!T) throw new SourceError('type');
      const bad = T.check(config);
      if (bad) throw new SourceError(bad);
      const d = data(), { password, remember, ...rest } = config;
      const old = d.sources.find((s) => s.id === config.id);
      const id = old ? old.id : 's' + Date.now().toString(36) + Math.floor(Math.random() * 1e6).toString(36);
      const rec = { ...rest, id, name: String(config.name || '').trim() || hostOf(config.url) };
      delete rec.remembered;
      // an empty password box on an edit keeps what there was — unless the address or the user changed: a password never goes elsewhere
      const same = old && old.url === rec.url && old.user === rec.user;
      const pw = password || (same ? session.get(id) ?? old.password : '') || '';
      session.delete(id);
      if (pw) { session.set(id, pw); if (remember) rec.password = pw; }
      if (old && !same) d.recent = d.recent.filter((r) => r.source !== id);
      d.sources = old ? d.sources.map((s) => (s.id === id ? rec : s)) : [...d.sources, rec];
      put(d);
      return id;
    },
    remove(id) { const d = data(); d.sources = d.sources.filter((s) => s.id !== id); d.recent = d.recent.filter((r) => r.source !== id); session.delete(id); put(d); },
    /** true = a password is still to be asked for (a user name with no password in this page or in the store). */
    needsPassword(id) { const s = find(id); return !!s && !!s.user && !session.has(id) && s.password === undefined; },
    setPassword(id, password, remember = false) {
      const d = data(), s = d.sources.find((x) => x.id === id);
      if (!s) return;
      session.set(id, password);
      if (remember) s.password = password; else delete s.password;
      put(d);
    },
    forgetPassword(id) { const d = data(), s = d.sources.find((x) => x.id === id); session.delete(id); if (s) { delete s.password; put(d); } },
    /** The live source. Throws 'off' while the switch is off (nothing is ever requested then). */
    open(id) {
      const d = data();
      if (!d.on) throw new SourceError('off');
      const s = d.sources.find((x) => x.id === id);
      if (!s) throw new SourceError('gone');
      return TYPES.get(s.type).create(s, { password: session.get(id) ?? s.password ?? '', ...(fetchFn ? { fetch: fetchFn } : {}) });
    },
    /** Recent files on sources: source and path, never a password. */
    recent() { const d = data(); return d.on ? d.recent.filter((r) => d.sources.some((s) => s.id === r.source)) : []; },
    addRecent(source, path) {
      const d = data();
      if (!d.on) return;
      d.recent = [{ source, path: cleanPath(path), when: Date.now() }, ...d.recent.filter((r) => !(r.source === source && r.path === cleanPath(path)))].slice(0, RECENT_MAX);
      put(d);
    },
  };
  return api;
}

function hostOf(url) { try { return new URL(url).host; } catch { return ''; } }
