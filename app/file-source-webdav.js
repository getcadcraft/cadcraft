/* SPDX-License-Identifier: Apache-2.0 */
/**
 * file-source-webdav.js (MW.1465): a WebDAV drive as an outside file source (file-sources.js). The page talks to the person's
 * server itself: PROPFIND (depth 0 and 1), GET, PUT (If-Match / If-None-Match) and MKCOL, Basic sign-in over https (http only
 * to this computer). No proxy, no server of ours. Versions come from PROPFIND (getetag, else time and size), so the server
 * does not have to expose any response header to the page.
 */
import { registerSourceType, SourceError, NEW, cleanPath, baseName } from './file-sources.js';

const LOCAL = new Set(['localhost', '127.0.0.1', '[::1]']);
/** null = the address may be used; else 'badurl' | 'https' | 'creds'. */
export function checkUrl(url) {
  let u;
  try { u = new URL(String(url || '').trim()); } catch { return 'badurl'; }
  if (u.protocol !== 'https:' && u.protocol !== 'http:') return 'badurl';
  if (u.username || u.password) return 'creds';
  if (u.protocol === 'http:' && !LOCAL.has(u.hostname)) return 'https';
  return null;
}

export function basicAuth(user, password) {
  let s = '';
  for (const b of new TextEncoder().encode(user + ':' + password)) s += String.fromCharCode(b);
  return 'Basic ' + btoa(s);
}

// ---- multistatus XML: the browser's parser where there is one, else a small one of our own (Node tests) ----
const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };
const unescapeXml = (s) => s.replace(/&(#x[0-9a-f]+|#\d+|\w+);/gi, (m, e) => (e[0] === '#' ? String.fromCodePoint(e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : +e.slice(1)) : ENT[e] ?? m));

/** A tiny XML reader: elements by local name, text and CDATA. → { name, children, text }. Throws on a broken document. */
export function parseXmlTiny(xml) {
  const root = { name: '#root', children: [], text: '' }, stack = [root];
  const re = /<!\[CDATA\[([\s\S]*?)\]\]>|<!--[\s\S]*?-->|<\?[\s\S]*?\?>|<!DOCTYPE[^>]*>|<\/([^\s>]+)\s*>|<([^\s/>!?]+)((?:[^>"']|"[^"]*"|'[^']*')*?)(\/?)>|([^<]+)/g;
  let m, at = 0;
  while ((m = re.exec(xml))) {
    if (m.index !== at) throw new SourceError('server', 'xml');
    at = re.lastIndex;
    const top = stack[stack.length - 1];
    if (m[1] !== undefined) top.text += m[1];
    else if (m[2] !== undefined) { if (stack.length < 2 || top.name !== m[2].replace(/^.*:/, '')) throw new SourceError('server', 'xml'); stack.pop(); }
    else if (m[3] !== undefined) { const n = { name: m[3].replace(/^.*:/, ''), children: [], text: '' }; top.children.push(n); if (!m[5]) stack.push(n); }
    else if (m[6] !== undefined) top.text += unescapeXml(m[6]);
  }
  if (at !== xml.length || stack.length !== 1) throw new SourceError('server', 'xml');
  return root;
}

function domTree(node) {
  const out = { name: node.localName || '#root', children: [], text: '' };
  for (const c of node.childNodes) { if (c.nodeType === 1) out.children.push(domTree(c)); else if (c.nodeType === 3 || c.nodeType === 4) out.text += c.nodeValue; }
  return out;
}
function parseXml(xml) {
  if (typeof DOMParser !== 'function') return parseXmlTiny(xml);
  const d = new DOMParser().parseFromString(xml, 'application/xml');
  if (d.getElementsByTagName('parsererror').length) throw new SourceError('server', 'xml');
  return domTree(d);
}

const kid = (n, name) => n?.children.find((c) => c.name === name) || null;
const kids = (n, name) => n?.children.filter((c) => c.name === name) || [];

/** multistatus → [{ href, dir, size, modified (ms | null), etag (string | '') }] */
export function readMultistatus(xml) {
  const ms = kid(parseXml(xml), 'multistatus');
  if (!ms) throw new SourceError('server', 'multistatus');
  return kids(ms, 'response').map((r) => {
    const out = { href: (kid(r, 'href')?.text || '').trim(), dir: false, size: null, modified: null, etag: '' };
    for (const ps of kids(r, 'propstat')) {
      if (!/\s2\d\d\b/.test(kid(ps, 'status')?.text || ' 200 ')) continue;
      const p = kid(ps, 'prop');
      if (!p) continue;
      if (kid(kid(p, 'resourcetype'), 'collection')) out.dir = true;
      const len = kid(p, 'getcontentlength')?.text.trim(); if (len && /^\d+$/.test(len)) out.size = Number(len);
      const lm = Date.parse(kid(p, 'getlastmodified')?.text.trim() || ''); if (Number.isFinite(lm)) out.modified = lm;
      const tag = kid(p, 'getetag')?.text.trim(); if (tag) out.etag = tag;
    }
    return out;
  }).filter((e) => e.href);
}

/** The version tag of a file: its strong or weak ETag, else its time and size. */
export const versionOf = (e) => e.etag || 'lm:' + (e.modified ?? '') + ':' + (e.size ?? '');

const PROPS = '<?xml version="1.0" encoding="utf-8"?><D:propfind xmlns:D="DAV:"><D:prop><D:resourcetype/><D:getcontentlength/><D:getlastmodified/><D:getetag/></D:prop></D:propfind>';

export function webdavSource(config, { password = '', fetch: fetchFn = (...a) => globalThis.fetch(...a) } = {}) {
  const bad = checkUrl(config.url);
  if (bad) throw new SourceError(bad);
  const base = new URL(String(config.url).trim());
  base.search = ''; base.hash = '';
  if (!base.pathname.endsWith('/')) base.pathname += '/';
  const auth = config.user ? { Authorization: basicAuth(config.user, password) } : {};
  const urlOf = (path, dir = false) => {
    const p = cleanPath(path).slice(1).split('/').map(encodeURIComponent).join('/');
    return base.href + p + (dir && p ? '/' : '');
  };
  const dec = (s) => { try { return decodeURIComponent(s); } catch { return s; } };
  const basePath = cleanPath(dec(base.pathname));
  /** An href in an answer (an address or a path, percent-encoded) → the path below the base. */
  const pathOf = (href) => {
    const full = cleanPath(dec(new URL(href, base).pathname));
    if (basePath === '/') return full;
    return full === basePath ? '/' : full.startsWith(basePath + '/') ? full.slice(basePath.length) : full;
  };

  async function request(method, url, { headers = {}, body } = {}) {
    let res;
    try { res = await fetchFn(url, { method, headers: { ...auth, ...headers }, body, cache: 'no-store', credentials: 'omit', redirect: 'follow' }); }
    catch (err) {
      // the browser gives one TypeError for "server not there" and "server does not allow web pages": a plain request that
      // needs no permission tells them apart
      let there = false;
      try { await fetchFn(base.href, { method: 'GET', mode: 'no-cors', cache: 'no-store', credentials: 'omit' }); there = true; } catch { /* not there */ }
      throw new SourceError(there ? 'cors' : 'network', err?.message || '');
    }
    if (res.ok) return res;
    const code = { 401: 'auth', 403: 'denied', 404: 'notfound', 409: 'notfound', 412: 'conflict', 423: 'locked', 507: 'nospace', 413: 'nospace' }[res.status] || 'server';
    throw new SourceError(code, String(res.status));
  }
  const propfind = async (path, depth, dir) => {
    const res = await request('PROPFIND', urlOf(path, dir), { headers: { Depth: String(depth), 'Content-Type': 'application/xml; charset=utf-8' }, body: PROPS });
    return readMultistatus(await res.text()).map((e) => ({ ...e, path: pathOf(e.href) }));
  };
  const entry = (e) => ({ name: baseName(e.path), path: e.path, dir: e.dir, size: e.dir ? null : e.size, modified: e.modified, version: versionOf(e) });

  const src = {
    type: 'webdav',
    async list(path = '/') {
      const at = cleanPath(path);
      return (await propfind(at, 1, true)).filter((e) => e.path !== at).map(entry)
        .sort((a, b) => Number(b.dir) - Number(a.dir) || a.name.localeCompare(b.name, undefined, { numeric: true }));
    },
    async stat(path) {
      const at = cleanPath(path), all = await propfind(at, 0, at === '/');
      const e = all.find((x) => x.path === at) || all[0];
      if (!e) throw new SourceError('notfound');
      return entry(e);
    },
    async read(path) {
      // the version first, then the bytes: a change between the two shows as a conflict at the next save, never as a silent loss
      const at = await src.stat(path);
      const res = await request('GET', urlOf(path));
      return { bytes: new Uint8Array(await res.arrayBuffer()), version: at.version };
    },
    async write(path, bytes, { ifVersion } = {}) {
      const headers = { 'Content-Type': 'application/octet-stream' };
      const current = () => src.stat(path).catch((err) => { if (err.code === 'notfound') return null; throw err; });
      if (ifVersion === NEW) {
        if (await current()) throw new SourceError('conflict');
        headers['If-None-Match'] = '*';
      } else if (ifVersion) {
        // a strong ETag is checked by the server itself; a weak one or time-and-size is compared here, just before writing
        if (ifVersion.startsWith('"')) headers['If-Match'] = ifVersion;
        else if ((await current())?.version !== ifVersion) throw new SourceError('conflict');
      }
      await request('PUT', urlOf(path), { headers, body: bytes });
      // the file is written; if the server will not say what it holds now, the next save asks instead of guessing
      try { return { version: (await src.stat(path)).version }; } catch { return { version: 'lm::' }; }
    },
    async mkdir(path) {
      try { await request('MKCOL', urlOf(path, true)); } catch (err) { throw err.detail === '405' ? new SourceError('exists') : err; }
    },
  };
  return src;
}

registerSourceType({
  type: 'webdav',
  fields: [{ key: 'url', kind: 'url' }, { key: 'user', kind: 'text' }, { key: 'password', kind: 'password' }],
  check: (c) => checkUrl(c.url),
  create: webdavSource,
});
