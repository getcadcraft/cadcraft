// SPDX-License-Identifier: Apache-2.0
/**
 * webdav-test-server.mjs: a small in-memory WebDAV drive for the MW.1465 tests (Node `http`): OPTIONS, PROPFIND (depth 0
 * and 1), GET, PUT with If-Match / If-None-Match, MKCOL, Basic sign-in, CORS headers on or off. Not a server for real use.
 */
import http from 'node:http';

const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/** → { url, files (path → {bytes, mtime, etag}), dirs, log, opts, put(path, bytes), close() } */
export async function startDav({ user = 'ann', password = 'pa ss:wörd', cors = true, etags = 'strong', full = false, root = '/dav', port = 0 } = {}) {
  const opts = { cors, etags, full, password };
  const files = new Map(), dirs = new Set(['/']), log = [];
  let rev = 0, clock = Date.UTC(2026, 0, 1);
  const put = (p, bytes) => { rev++; clock += 2000; files.set(p, { bytes: Buffer.from(bytes), mtime: new Date(clock), etag: '"r' + rev + '"' }); };
  const etagOf = (f) => (opts.etags === 'weak' ? 'W/' + f.etag : f.etag);
  const parent = (p) => p.slice(0, p.lastIndexOf('/')) || '/';
  const response = (p, dir) => {
    const f = files.get(p), href = root + p.split('/').map(encodeURIComponent).join('/') + (dir && p !== '/' ? '/' : '');
    const props = dir ? '<D:resourcetype><D:collection/></D:resourcetype>'
      : `<D:resourcetype/><D:getcontentlength>${f.bytes.length}</D:getcontentlength><D:getlastmodified>${f.mtime.toUTCString()}</D:getlastmodified>${opts.etags ? `<D:getetag>${esc(etagOf(f))}</D:getetag>` : ''}`;
    return `<D:response><D:href>${esc(href)}</D:href><D:propstat><D:prop>${props}</D:prop><D:status>HTTP/1.1 200 OK</D:status></D:propstat></D:response>`;
  };
  const server = http.createServer((req, res) => {
    const chunks = [];
    req.on('data', (c) => chunks.push(c));
    req.on('end', () => {
      const body = Buffer.concat(chunks);
      const head = opts.cors ? {
        'Access-Control-Allow-Origin': req.headers.origin || '*',
        'Access-Control-Allow-Methods': 'GET, PUT, PROPFIND, MKCOL, OPTIONS',
        'Access-Control-Allow-Headers': 'Authorization, Content-Type, Depth, If-Match, If-None-Match',
        'Access-Control-Allow-Private-Network': 'true',
      } : {};
      const send = (code, text = '', h = {}) => { res.writeHead(code, { ...head, ...h }); res.end(text); };
      log.push({ method: req.method, url: req.url, headers: req.headers });
      if (req.method === 'OPTIONS') return send(204);
      const want = 'Basic ' + Buffer.from(user + ':' + opts.password, 'utf8').toString('base64');
      if (user && req.headers.authorization !== want) return send(401, '', { 'WWW-Authenticate': 'Basic realm="t"' });
      let p;
      try { p = decodeURIComponent(new URL(req.url, 'http://x').pathname); } catch { return send(400); }
      if (p !== root && !p.startsWith(root + '/')) return send(404);
      p = p.slice(root.length).replace(/\/+$/, '') || '/';
      const f = files.get(p), dir = dirs.has(p);
      if (req.method === 'PROPFIND') {
        if (!f && !dir) return send(404);
        const list = [response(p, dir)];
        if (dir && req.headers.depth === '1') {
          for (const d of dirs) if (d !== '/' && parent(d) === p) list.push(response(d, true));
          for (const k of files.keys()) if (parent(k) === p) list.push(response(k, false));
        }
        return send(207, `<?xml version="1.0" encoding="utf-8"?><D:multistatus xmlns:D="DAV:">${list.join('')}</D:multistatus>`, { 'Content-Type': 'application/xml; charset=utf-8' });
      }
      if (req.method === 'GET') return f ? send(200, f.bytes, { 'Content-Type': 'application/octet-stream' }) : send(404);
      if (req.method === 'PUT') {
        if (opts.full) return send(507);
        if (dir || !dirs.has(parent(p))) return send(409);
        const m = req.headers['if-match'];
        if (m !== undefined && (!f || (m !== '*' && m !== f.etag))) return send(412);
        if (req.headers['if-none-match'] === '*' && f) return send(412);
        put(p, body);
        return send(f ? 204 : 201);
      }
      if (req.method === 'MKCOL') {
        if (dir || f) return send(405);
        if (!dirs.has(parent(p))) return send(409);
        dirs.add(p);
        return send(201);
      }
      send(405);
    });
  });
  await new Promise((ok) => server.listen(port, '127.0.0.1', ok));
  return {
    url: `http://localhost:${server.address().port}${root}/`, files, dirs, log, opts, put,
    close: () => new Promise((ok) => { server.closeAllConnections?.(); server.close(ok); }),
  };
}
