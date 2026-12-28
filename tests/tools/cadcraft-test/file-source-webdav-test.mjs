#!/usr/bin/env node
// SPDX-License-Identifier: Apache-2.0
/**
 * file-source-webdav-test.mjs: CadCraft's outside file sources and the WebDAV one (row MW.1465) against the in-memory
 * drive of webdav-test-server.mjs: list, read, write, mkdir, conflicts, wrong password, CORS refused, the off switch,
 * what the settings store keeps.
 *   node tools/cadcraft-test/file-source-webdav-test.mjs
 */
import assert from 'node:assert/strict';
import { startDav } from './webdav-test-server.mjs';
const DEV = '../../public_html/assets/apps/cadcraft/dev/';
const S = await import(DEV + 'file-sources.js');
const W = await import(DEV + 'file-source-webdav.js');
const enc = (s) => new TextEncoder().encode(s), dec = (b) => new TextDecoder().decode(b);
let pass = 0, fail = 0;
const test = async (name, fn) => { try { await fn(); pass++; console.log('  ok   ' + name); } catch (e) { fail++; console.log('  FAIL ' + name + ' — ' + (e.stack || e.message)); } };
const code = (c) => (e) => { assert.equal(e.code, c, e.message); return true; };
const memStore = () => { let v = null; return { get: () => v && JSON.parse(v), set: (x) => { v = JSON.stringify(x); }, raw: () => v || '' }; };

const dav = await startDav();
const PW = 'pa ss:wörd';
const cfg = () => ({ url: dav.url, user: 'ann' });
const src = () => W.webdavSource(cfg(), { password: PW });
dav.dirs.add('/Plans & maps');
dav.put('/Plans & maps/Über 1 #2.dxf', 'one');
dav.put('/a.dwg', 'aaaa');
dav.put('/notes.xyz', 'n');

await test('addresses: https, or http to this computer only', () => {
  assert.equal(W.checkUrl('https://files.example/dav/'), null);
  for (const u of ['http://localhost:8080/d', 'http://127.0.0.1/d', 'http://[::1]:5/']) assert.equal(W.checkUrl(u), null, u);
  assert.equal(W.checkUrl('http://files.example/dav'), 'https');
  assert.equal(W.checkUrl('ftp://x'), 'badurl');
  assert.equal(W.checkUrl('nonsense'), 'badurl');
  assert.equal(W.checkUrl('https://u:p@files.example/'), 'creds');
  assert.throws(() => W.webdavSource({ url: 'http://files.example/' }), code('https'));
});

await test('paths: cleaned, never above the root', () => {
  assert.equal(S.cleanPath('a//./b/../c/'), '/a/c');
  assert.equal(S.cleanPath('../../x'), '/x');
  assert.equal(S.joinPath('/', 'f.dxf'), '/f.dxf');
  assert.equal(S.parentPath('/a/b.dxf'), '/a');
  assert.equal(S.parentPath('/b.dxf'), '/');
});

await test('list: folders first, names decoded, size and date', async () => {
  const l = await src().list('/');
  assert.deepEqual(l.map((e) => e.name), ['Plans & maps', 'a.dwg', 'notes.xyz']);
  assert.equal(l[0].dir, true);
  assert.equal(l[1].size, 4);
  assert.ok(l[1].modified > 0);
  const sub = await src().list('/Plans & maps');
  assert.deepEqual(sub.map((e) => e.path), ['/Plans & maps/Über 1 #2.dxf']);
});

await test('read and write with the version', async () => {
  const s = src(), p = '/Plans & maps/Über 1 #2.dxf';
  const r = await s.read(p);
  assert.equal(dec(r.bytes), 'one');
  const w = await s.write(p, enc('two'), { ifVersion: r.version });
  assert.equal(dec(dav.files.get(p).bytes), 'two');
  assert.notEqual(w.version, r.version);
  assert.equal(dav.log.filter((x) => x.method === 'PUT').at(-1).headers['if-match'], r.version);
  await s.write(p, enc('three'), { ifVersion: w.version });
});

await test('conflict: changed on the drive; overwrite without a version; NEW refuses an existing file', async () => {
  const s = src(), r = await s.read('/a.dwg');
  dav.put('/a.dwg', 'theirs');
  await assert.rejects(s.write('/a.dwg', enc('mine'), { ifVersion: r.version }), code('conflict'));
  assert.equal(dec(dav.files.get('/a.dwg').bytes), 'theirs');
  await s.write('/a.dwg', enc('mine'));
  assert.equal(dec(dav.files.get('/a.dwg').bytes), 'mine');
  await assert.rejects(s.write('/a.dwg', enc('x'), { ifVersion: S.NEW }), code('conflict'));
  await s.write('/new.dxf', enc('n'), { ifVersion: S.NEW });
  assert.equal(dec(dav.files.get('/new.dxf').bytes), 'n');
});

for (const mode of ['weak', false]) {
  await test('conflict where the server sends ' + (mode ? 'a weak ETag' : 'no ETag (time and size)'), async () => {
    dav.opts.etags = mode;
    try {
      const s = src();
      dav.put('/w.dxf', 'aa');
      const r = await s.read('/w.dxf');
      const w = await s.write('/w.dxf', enc('bbb'), { ifVersion: r.version });
      assert.equal(dec(dav.files.get('/w.dxf').bytes), 'bbb');
      dav.put('/w.dxf', 'ccc');   // same size, a newer time
      await assert.rejects(s.write('/w.dxf', enc('d'), { ifVersion: w.version }), code('conflict'));
      assert.equal(dec(dav.files.get('/w.dxf').bytes), 'ccc');
    } finally { dav.opts.etags = 'strong'; }
  });
}

await test('mkdir, not found, no room', async () => {
  const s = src();
  await s.mkdir('/New folder');
  assert.ok(dav.dirs.has('/New folder'));
  await assert.rejects(s.mkdir('/New folder'), code('exists'));
  await assert.rejects(s.read('/missing.dxf'), code('notfound'));
  await assert.rejects(s.write('/no/such/x.dxf', enc('1')), code('notfound'));
  dav.opts.full = true;
  try { await assert.rejects(s.write('/full.dxf', enc('1')), code('nospace')); } finally { dav.opts.full = false; }
});

await test('wrong name or password', async () => {
  await assert.rejects(W.webdavSource(cfg(), { password: 'no' }).list('/'), code('auth'));
});

// a page may read an answer only when the server allows it: the browser's rule, played here over Node's fetch
const pageFetch = async (url, o = {}) => {
  const res = await fetch(url, { ...o, mode: undefined, headers: { ...o.headers, origin: 'https://app.example' } });
  if (o.mode !== 'no-cors' && !res.headers.get('access-control-allow-origin')) throw new TypeError('Failed to fetch');
  return res;
};
await test('cross-origin refused, and a server that is not there', async () => {
  assert.equal((await W.webdavSource(cfg(), { password: PW, fetch: pageFetch }).list('/')).length > 0, true);
  dav.opts.cors = false;
  try { await assert.rejects(W.webdavSource(cfg(), { password: PW, fetch: pageFetch }).list('/'), code('cors')); } finally { dav.opts.cors = true; }
  await assert.rejects(W.webdavSource({ url: 'http://localhost:1/dav/' }, { fetch: pageFetch }).list('/'), code('network'));
});

await test('the switch: off = no source listed, nothing opened, no request', async () => {
  const store = memStore();
  let asked = 0;
  const R = S.createSources({ store, fetch: (...a) => { asked++; return fetch(...a); } });
  assert.equal(R.enabled(), false);
  const id = R.save({ type: 'webdav', name: 'Office', url: dav.url, user: 'ann', password: PW });
  assert.deepEqual(R.list(), []);
  assert.deepEqual(R.recent(), []);
  assert.throws(() => R.open(id), code('off'));
  assert.equal(asked, 0);
  R.setEnabled(true);
  assert.equal(R.list()[0].name, 'Office');
  assert.ok((await R.open(id).list('/')).length);
  assert.ok(asked > 0);
});

await test('passwords: kept in the page unless Remember is ticked; recent files hold source and path only', async () => {
  const store = memStore();
  const R = S.createSources({ store });
  R.setEnabled(true);
  const id = R.save({ type: 'webdav', url: dav.url, user: 'ann', password: 'secret-1' });
  assert.ok(!store.raw().includes('secret-1'));
  assert.equal(R.needsPassword(id), false);
  R.addRecent(id, '/a.dwg');
  assert.deepEqual(R.recent().map((r) => [r.source, r.path]), [[id, '/a.dwg']]);
  assert.equal(S.createSources({ store }).needsPassword(id), true);   // a reload asks again
  R.setPassword(id, 'secret-2', true);
  assert.ok(store.raw().includes('secret-2'));
  assert.equal(S.createSources({ store }).needsPassword(id), false);
  assert.ok(!JSON.stringify(R.list()).includes('secret'));
  assert.ok(!JSON.stringify(R.recent()).includes('secret'));
  // the address changes: the remembered password does not follow it, and its recent files go
  R.save({ id, type: 'webdav', url: 'https://other.example/', user: 'ann' });
  assert.ok(!store.raw().includes('secret'));
  assert.equal(R.recent().length, 0);
  assert.throws(() => R.save({ type: 'webdav', url: 'http://other.example/' }), code('https'));
  R.remove(id);
  assert.equal(R.list().length, 0);
});

await test('the small XML reader: prefixes, CDATA, entities, self-closing, broken documents', () => {
  const l = W.readMultistatus('<?xml version="1.0"?><m:multistatus xmlns:m="DAV:"><!-- c --><m:response><m:href>/d/a%20b</m:href><m:propstat><m:prop><m:resourcetype/><m:getetag>&quot;x&amp;1&quot;</m:getetag><m:getcontentlength><![CDATA[12]]></m:getcontentlength></m:prop><m:status>HTTP/1.1 200 OK</m:status></m:propstat><m:propstat><m:prop><m:getlastmodified/></m:prop><m:status>HTTP/1.1 404 Not Found</m:status></m:propstat></m:response></m:multistatus>');
  assert.deepEqual(l, [{ href: '/d/a%20b', dir: false, size: 12, modified: null, etag: '"x&1"' }]);
  assert.throws(() => W.readMultistatus('<a><b></a>'), code('server'));
  assert.throws(() => W.readMultistatus('<html></html>'), code('server'));
});

await dav.close();
console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
