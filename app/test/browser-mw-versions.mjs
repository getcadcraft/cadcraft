#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
// lane: browser
/**
 * browser-mw-versions.mjs — 0.13 lane mw-versions, ORS5.1 named versions, in the real page (/lab/cadcraft) with a stand-in desktop bridge
 * (files in memory, a made-up cloud). The harness is the one of tools/cadcraft-test/browser-history.mjs.
 *   ORS5.1  name the drawing as it is now, name / rename / remove a name on a row, named only, compare two named versions,
 *           restore a named one, names kept after a reload; names on the cloud's versions.
 * Run ONLY as: flock /var/lock/cmp-browser.lock nice -n 10 node <this file> [--shots dir]   (as root: the test admin session)
 */
import { execFileSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../../../..');
const BASE = 'https://getcadcraft.com';
const args = process.argv.slice(2);
const si = args.indexOf('--shots');
const SHOTS = si >= 0 ? args[si + 1] : null;
if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });
let pass = 0, fail = 0;
const ok = (c, m, extra = '') => { if (c) { pass++; console.log('  ok   ' + m); } else { fail++; console.log('  FAIL ' + m + (extra ? ' — ' + extra : '')); } };

const { chromium } = await import('playwright-core');
const cacheDir = path.join(process.env.HOME || '/root', '.cache/ms-playwright');
const build = fs.readdirSync(cacheDir).filter((d) => /^chromium-\d+$/.test(d)).sort((a, b) => parseInt(b.split('-')[1]) - parseInt(a.split('-')[1]))[0];
const exe = ['chrome-linux64/chrome', 'chrome-linux/chrome'].map((s) => path.join(cacheDir, build, s)).find((p) => fs.existsSync(p));
const adminPhp = path.join(REPO, 'tools/cadcraft-test/admin.php');
const admin = JSON.parse(execFileSync('sudo', ['-u', 'www-data', 'php', adminPhp, 'session'], { encoding: 'utf8' }));
const HOUSE = fs.readFileSync(path.join(REPO, 'fixtures/showcase/cadcraft-sample-house.dwg'));
const UUID = '0a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d';
const browser = await chromium.launch({ executablePath: exe, args: ['--no-sandbox', '--host-resolver-rules=MAP getcadcraft.com 127.0.0.1'] });
const problems = [];
// the made-up cloud lives here, in Node, so a second page (another computer) sees what the first one named
const srv = { labels: new Map(), mode: 'ok', calls: [] };   // mode: ok | unsupported (older server: no such route) | forbid (can only view)
function srvHandle(method, p, bodyArr, cloudInit) {
  srv.calls.push(method + ' ' + p);
  const mk = (status, json, bytes) => ({ status, json, bytes: bytes || null, headers: {} });
  if (p.startsWith('/api/v1/sync/versions')) return mk(200, { data: { versions: cloudInit.versions.map((v) => ({ ...v, label: srv.labels.get(v.no) || null })) } });
  if (p === '/api/v1/sync/name' && method === 'POST') {
    if (srv.mode === 'unsupported') return mk(404, null);
    if (srv.mode === 'forbid') return mk(403, { code: 'forbidden' });
    const b = JSON.parse(Buffer.from(bodyArr).toString('utf8'));
    if (b.name) srv.labels.set(b.version, b.name); else srv.labels.delete(b.version);
    return mk(200, { data: { version: { no: b.version, label: b.name || null } } });
  }
  const v = /version=(\d+)/.exec(p)?.[1];
  const b64 = cloudInit.files[v];
  if (!b64) return mk(404, { code: 'not_found' });
  const r = mk(200, {}, Array.from(Buffer.from(b64, 'base64')));
  r.headers = { 'x-cadcraft-sha256': cloudInit.sha[v] };
  return r;
}

async function start(ctx0, cloud) {
  const ctx = ctx0 || await browser.newContext({ viewport: { width: 1440, height: 900 }, serviceWorkers: 'block' });
  if (!ctx0) {
    await ctx.exposeFunction('__srv', (method, p, bodyArr) => srvHandle(method, p, bodyArr, cloud));
    await ctx.addCookies([{ name: admin.name, value: admin.value, domain: 'getcadcraft.com', path: '/', secure: true, httpOnly: true }]);
    await ctx.addInitScript(({ house, cloudInit }) => {
      try { localStorage.setItem('cadcraft.tour', 'skipped'); localStorage.setItem('cc-newhere', 'skipped'); localStorage.setItem('cc-autofocus', 'off'); } catch { /* private */ }
      const files = new Map([['/jobs/house.dwg', Uint8Array.from(atob(house), (c) => c.charCodeAt(0))]]);
      window.__files = files;
      window.cadcraftDesktop = {
        version: 1,
        openDialog: async () => null, saveDialog: async () => null,
        readFile: async (p) => { if (!files.has(p)) throw new Error('not_found: ' + p); return files.get(p).slice(); },
        writeFile: async (p, b) => { files.set(p, Uint8Array.from(b)); },
        stat: async (p) => (files.has(p) ? { size: files.get(p).length, mtime: 0 } : null),
        launchFiles: async () => [], onOpenFiles: (cb) => { window.__deskOpen = cb; },
        cloud: { request: async (o) => {
          const r = await window.__srv(o.method || 'GET', o.path, o.body ? Array.from(o.body) : null);
          return { status: r.status, headers: r.headers, body: r.bytes ? Uint8Array.from(r.bytes) : new Uint8Array(), json: () => r.json };
        } },
      };
    }, { house: HOUSE.toString('base64'), cloudInit: cloud });
  }
  const page = await ctx.newPage();
  page.setDefaultTimeout(25000);
  page.on('console', (m) => { if (m.type() === 'error' && !/429|Too Many/.test(m.text())) problems.push('console: ' + m.text()); });
  page.on('pageerror', (e) => problems.push('pageerror: ' + e.message));
  await page.goto(BASE + '/lab/cadcraft?space=paper', { waitUntil: 'networkidle' });
  await page.waitForFunction(() => !!window.cadcraft);
  return { ctx, page };
}
const cmd = (page, text) => page.evaluate((t) => { window.cadcraft.engine.text(t); }, text);
const settle = (page, ms = 500) => page.waitForTimeout(ms);
const count = (page) => page.evaluate(() => window.cadcraft.doc.count());
const rows = (page) => page.evaluate(() => [...document.querySelectorAll('.cc-hist-row')].map((r) => ({ label: r.querySelector('strong').textContent.trim(), named: !!r.querySelector('[data-hist-label="1"]'), text: r.querySelector('.cc-hist-what').textContent })));
const openHouse = async (page) => {
  await page.evaluate(() => window.__deskOpen(['/jobs/house.dwg']));
  await page.waitForFunction(() => window.cadcraft.doc.meta.source === 'house.dwg' && window.cadcraft.doc.count() > 20, null, { timeout: 30000 });
  await settle(page, 800);
};
const saveNow = async (page) => { await cmd(page, 'SAVE'); await page.waitForFunction(() => !window.cadcraft.doc.dirty, null, { timeout: 30000 }); await settle(page, 900); };
const nameNow = async (page, text) => {
  await page.fill('#cc-hist-nn', text);
  await page.click('[data-hist-name-now] button[type="submit"]');
};

const cloud = {
  versions: [
    { no: 3, size_bytes: 1000, sha256: 'x', saved_at: '2026-10-22T12:00:00Z', saved_by: 'Dana', note: 'moved the kitchen', source: 'desktop-app' },
    { no: 1, size_bytes: 900, sha256: 'y', saved_at: '2026-10-20T09:30:00Z', saved_by: 'Ann', note: '', source: 'web' } ],
  files: { 1: HOUSE.toString('base64') }, sha: { 1: crypto.createHash('sha256').update(HOUSE).digest('hex') },
};

try {
  console.log('\n== ORS5.1 Studio: name the drawing as it is now');
  const { ctx, page } = await start(null, cloud);
  await openHouse(page);
  const n0 = await count(page);
  await cmd(page, 'HISTORY');
  await page.waitForSelector('[data-hist-name-now]');
  await page.waitForSelector('.cc-hist-row');
  ok(true, 'the History panel shows "Name this drawing as it is now" with a field and a button');
  await nameNow(page, '  Issued for permit  ');
  await page.waitForFunction(() => [...document.querySelectorAll('.cc-hist-row [data-hist-label="1"]')].length === 1, null, { timeout: 10000 });
  let r = await rows(page);
  ok(r.filter((x) => x.named).length === 1 && r.some((x) => x.label === 'Issued for permit'), 'the version is listed under its name (trimmed)', JSON.stringify(r.map((x) => x.label)));
  ok(/Named Issued for permit/.test(await page.evaluate(() => document.querySelector('[data-history]')?.textContent || '')), 'the command line says it was named');
  await page.click('[data-hist-close]');

  // edit, save, name again
  await page.evaluate(() => { const d = window.cadcraft.doc; d.change('edit', () => d.add({ type: 'circle', layer: '0', cx: 9000, cy: 9000, r: 400 })); });
  await saveNow(page);
  await page.evaluate(() => { const d = window.cadcraft.doc; d.change('edit2', () => d.add({ type: 'line', layer: '0', x1: 0, y1: 0, x2: 5000, y2: 5000 })); });
  await cmd(page, 'HISTORY');
  await page.waitForSelector('[data-hist-name-now]');
  await nameNow(page, 'Tender set');
  await page.waitForFunction(() => document.querySelectorAll('.cc-hist-row [data-hist-label="1"]').length === 2, null, { timeout: 10000 });
  r = await rows(page);
  ok(r[0].label === 'Tender set' && r[0].named, 'a changed drawing named now is a new copy, newest first', JSON.stringify(r.map((x) => x.label)));
  ok(r.length >= 3, 'the saved versions without a name are still there', String(r.length));
  ok(await page.evaluate(() => [...document.querySelectorAll('#cc-hist-against option')].some((o) => /Issued for permit/.test(o.textContent)) && [...document.querySelectorAll('#cc-hist-against option')].some((o) => /Tender set/.test(o.textContent))), 'the names show in "Compare with"');
  if (SHOTS) await page.screenshot({ path: path.join(SHOTS, 'versions-named.png') });

  console.log('\n== ORS5.1 compare two named versions');
  await page.selectOption('#cc-hist-against', { label: await page.evaluate(() => [...document.querySelectorAll('#cc-hist-against option')].find((o) => /Issued for permit/.test(o.textContent)).textContent) });
  await page.click('.cc-hist-row:first-child [data-act="compare"]');
  await page.waitForSelector('.cc-hist-result', { timeout: 30000 });
  const res = await page.evaluate(() => ({ title: document.querySelector('.cc-hist-h3').textContent, counts: document.querySelector('.cc-hist-result .cc-note').textContent }));
  ok(/Issued for permit/.test(res.title) && /Tender set/.test(res.title) && /2 added/.test(res.counts), 'compare: the result is headed with the two names, older first, and finds the two additions', JSON.stringify(res));
  await page.click('.cc-hist-result .btn-line');

  console.log('\n== ORS5.1 named only, rename, remove the name');
  await page.check('[data-hist-only-named]');
  r = await rows(page);
  ok(r.length === 2 && r.every((x) => x.named), 'named only lists just the two named versions', JSON.stringify(r.map((x) => x.label)));
  await page.click('.cc-hist-row:last-child [data-act="name"]');
  await page.waitForSelector('[data-hist-rename] input');
  ok(await page.evaluate(() => document.querySelector('[data-hist-rename] input').value) === 'Issued for permit', 'Rename opens the field with the current name');
  await page.fill('[data-hist-rename] input', 'Permit set');
  await page.click('[data-hist-rename] [data-act="namesave"]');
  await page.waitForFunction(() => [...document.querySelectorAll('.cc-hist-row strong')].some((x) => x.textContent.trim() === 'Permit set'));
  ok(true, 'the new name replaces the old one');
  await page.uncheck('[data-hist-only-named]');
  const allBefore = (await rows(page)).length;
  await page.click('.cc-hist-row:first-child [data-act="unname"]');
  await page.waitForFunction(() => document.querySelectorAll('.cc-hist-row [data-hist-label="1"]').length === 1);
  r = await rows(page);
  ok(r.length === allBefore && r[0].label === 'Saved here', 'Remove name takes the name off and the version stays in History', JSON.stringify(r.map((x) => x.label)));

  console.log('\n== ORS5.1 restore a named version');
  await page.click('.cc-hist-row:has([data-hist-label="1"]) [data-act="restore"]');
  await page.waitForSelector('dialog.cc-ask[open] [data-key="ok"]');
  ok(/Permit set/.test(await page.evaluate(() => document.querySelector('dialog.cc-ask .cc-ask-text').textContent)), 'Restore asks first and says the name');
  await page.click('dialog.cc-ask [data-key="ok"]');
  await page.waitForFunction((n) => window.cadcraft.doc.count() === n, n0, { timeout: 30000 });
  ok((await count(page)) === n0, 'the drawing is the named version again', String(await count(page)));
  await page.waitForFunction(() => [...document.querySelectorAll('.cc-hist-row')].some((x) => /Before a restore/.test(x.textContent)), null, { timeout: 10000 });
  r = await rows(page);
  ok(r.some((x) => x.label === 'Permit set' && x.named), 'the name is still on the version after the restore');
  await page.click('[data-hist-close]');

  console.log('\n== ORS5.1 names kept after a reload');
  await page.close();
  const p2 = (await start(ctx, cloud)).page;
  await openHouse(p2);
  await cmd(p2, 'HISTORY');
  await p2.waitForFunction(() => document.querySelectorAll('.cc-hist-row').length >= 3, null, { timeout: 10000 });
  r = await rows(p2);
  ok(r.some((x) => x.label === 'Permit set' && x.named), 'a named version is still named in a new session', JSON.stringify(r.map((x) => x.label)));
  await p2.click('[data-hist-close]');

  console.log('\n== ORS5.1 names on the cloud versions: the server keeps them');
  const waiting = () => p2.evaluate(() => JSON.parse(localStorage.getItem('cadcraft.versionlabels') || '{}'));
  const openCloud = async (pg) => {
    await cmd(pg, 'HISTORY');
    await pg.waitForSelector('.cc-hist-tabs');
    await pg.check('input[name="cc-hist-src"][value="cloud"]');
    await pg.waitForFunction(() => [...document.querySelectorAll('.cc-hist-row')].length === 2);
    await settle(pg, 300);
  };
  const nameRow = async (pg, nth, text) => {
    await pg.click('.cc-hist-row:nth-child(' + nth + ') [data-act="name"]');
    await pg.fill('[data-hist-rename] input', text);
    await pg.click('[data-hist-rename] [data-act="namesave"]');
    await settle(pg, 500);
  };
  await p2.evaluate((u) => { window.cadcraft.doc.meta.cloud = { drawing: u, version: 3 }; }, UUID);
  await openCloud(p2);
  await nameRow(p2, 1, 'Client review');
  r = await rows(p2);
  ok(r[0].named && r[0].label === 'Client review' && /Version 3/.test(r[0].text) && /Dana/.test(r[0].text), 'a cloud version shows its name beside its number and who saved it', JSON.stringify(r));
  ok(srv.labels.get(3) === 'Client review' && srv.calls.some((c) => c === 'POST /api/v1/sync/name'), 'the name was sent to the server (POST /api/v1/sync/name)');
  ok(Object.keys(await waiting()).length === 0 && !/not sent/i.test(r[0].text), 'nothing is kept on this computer: the server has it');
  await p2.click('[data-hist-close]');
  // another computer: a new page in a new browser context, same account stand-in, opens the drawing from the cloud
  const b = await start(null, cloud);
  await openHouse(b.page);
  await b.page.evaluate((u) => { window.cadcraft.doc.meta.cloud = { drawing: u, version: 3 }; }, UUID);
  await openCloud(b.page);
  r = await rows(b.page);
  ok(r[0].label === 'Client review' && r[0].named, 'another computer (a fresh browser) sees the name from the server');
  ok(!r[1].named, 'and the unnamed version stays unnamed');
  await nameRow(b.page, 2, 'First draft');
  r = await rows(b.page);
  ok(r.filter((x) => x.named).length === 2 && srv.labels.get(1) === 'First draft', 'a second name goes up too');
  await b.page.selectOption('#cc-hist-against', { label: await b.page.evaluate(() => [...document.querySelectorAll('#cc-hist-against option')].find((o) => /Client review/.test(o.textContent)).textContent) });
  await b.page.click('.cc-hist-row:last-child [data-act="compare"]');
  await b.page.waitForSelector('.cc-hist-result, .cc-hist-error', { timeout: 30000 });
  ok(await b.page.evaluate(() => /First draft/.test(document.querySelector('.cc-hist-result .cc-hist-h3')?.textContent || '') || !!document.querySelector('.cc-hist-error')), 'two named cloud versions compare (the made-up cloud has only version 1 on file, so version 3 can answer with its error)');
  await nameRow(b.page, 2, '');
  ok(!srv.labels.has(1), 'an empty name takes it off the server too');
  await b.page.click('[data-hist-close]');

  console.log('\n== ORS5.1 the server cannot take the name now: kept here, sent later');
  srv.mode = 'unsupported';
  await openCloud(b.page);
  await nameRow(b.page, 2, 'Draft two');
  r = await rows(b.page);
  ok(r[1].label === 'Draft two' && /not sent to the cloud yet/i.test(r[1].text), 'the row shows the name and says it is not sent yet');
  ok(JSON.stringify(await b.page.evaluate(() => JSON.parse(localStorage.getItem('cadcraft.versionlabels') || '{}'))).includes('Draft two') && !srv.labels.has(1), 'it waits on this computer, the server has nothing');
  await b.page.click('[data-hist-close]');
  srv.mode = 'ok';
  await openCloud(b.page);
  await settle(b.page, 600);
  r = await rows(b.page);
  ok(r[1].label === 'Draft two' && !/not sent/i.test(r[1].text) && srv.labels.get(1) === 'Draft two', 'next time the panel opens online it is sent, and the row no longer says "not sent"');
  ok((await b.page.evaluate(() => JSON.parse(localStorage.getItem('cadcraft.versionlabels') || '{}'))[UUID]) === undefined, 'and it is removed from this computer');
  await b.page.click('[data-hist-close]');

  console.log('\n== ORS5.1 someone who can only view cannot name');
  srv.mode = 'forbid';
  await openCloud(b.page);
  await nameRow(b.page, 1, 'Not mine');
  ok(/can view this drawing but not change it/.test(await b.page.evaluate(() => document.querySelector('.cc-hist-error')?.textContent || '')) && srv.labels.get(3) === 'Client review', 'the refusal is shown and the name is unchanged');
  ok(!JSON.stringify(await b.page.evaluate(() => JSON.parse(localStorage.getItem('cadcraft.versionlabels') || '{}'))).includes('Not mine'), 'a refused name is not kept on this computer');
  if (SHOTS) await b.page.screenshot({ path: path.join(SHOTS, 'versions-cloud.png') });
  srv.mode = 'ok';
  await b.ctx.close();
  await ctx.close();
} finally {
  await browser.close();
  execFileSync('sudo', ['-u', 'www-data', 'php', adminPhp, 'down']);
}
const bad = problems.filter((p) => !/favicon|404/.test(p));
if (bad.length) console.log('page problems:\n  ' + [...new Set(bad)].slice(0, 8).join('\n  '));
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
