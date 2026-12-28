#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * browser-addon-xdata.mjs: api.xdata in the real page (/lab/cadcraft), through a throwaway add-on installed in developer mode:
 * write / read extended data under its own application name, XDLIST, REGAPP, LISP entget -3, one undo / redo, DXF and DWG
 * save and open, remove, the refusals, and a reserved name.
 *   tools/gpu-remote/run.sh --session <name> --lab -- tools/cadcraft-test/browser-addon-xdata.mjs
 */
import fs from 'node:fs';
import { launch, labCookie, machine, BASE } from '../gpu-remote/browser.mjs';

let pass = 0, fail = 0;
const ok = (c, m, extra = '') => { if (c) { pass++; console.log('  ok   ' + m); } else { fail++; console.log('  FAIL ' + m + (extra ? ' — ' + extra : '')); } };
fs.mkdirSync('tmp', { recursive: true });
const MAIN = "export function activate(api) { globalThis.__xd = api; }";
const PKG = { manifest: { id: 'test.xdata', name: 'Test xdata', version: '1.0.0', apps: ['cadcraft'], api: '1.8', license: 'Apache-2.0', entry: './main.js', permissions: ['objects'], description: 'Test add-on for browser-addon-xdata.mjs.' }, files: { 'main.js': MAIN } };
const A = '/assets/apps/cadcraft/dev/';

const browser = await launch();
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, serviceWorkers: 'block' });
await ctx.addCookies(labCookie());
await ctx.addInitScript(() => { try { localStorage.setItem('cc-autofocus', 'off'); localStorage.setItem('cc-addons-dev', '1'); } catch { /* none */ } });
const page = await ctx.newPage();
page.setDefaultTimeout(30000);
const problems = [];
page.on('console', (m) => { if (m.type() === 'error') problems.push('console: ' + m.text()); });
page.on('pageerror', (e) => problems.push('pageerror: ' + e.message));
page.on('response', (r) => { if (r.status() >= 400) problems.push(r.status() + ' ' + r.url()); });
const T = (ms) => page.waitForTimeout(ms);
const history = () => page.evaluate(() => document.querySelector('[data-history]')?.textContent || '');
const since = async (n) => (await history()).slice(n);
const run = async (...lines) => { for (const l of lines) { await page.evaluate((x) => { window.cadcraft.engine.text(x); }, l); await T(350); } };
const start = async () => {
  await page.goto(BASE + '/lab/cadcraft', { waitUntil: 'networkidle' });
  await page.waitForFunction(() => !!window.cadcraft && !!window.ccAddons);
  await T(1500);
};
const ITEMS = [[1000, 'hello'], [1040, 2.5], [1070, 7]];
const J = JSON.stringify;
try {
  await start();
  console.log('machine: ' + await machine(page));
  const inst = await page.evaluate((p) => window.ccAddons.installPackage(p), PKG);
  ok(inst.ok, 'the test add-on installs (developer mode)', J(inst));
  await start();
  await page.waitForFunction(() => !!globalThis.__xd);
  ok(true, 'it is active and has its api');

  console.log('\n== 1. write and read');
  await run('LINE', '0,0', '100,0', '');
  const id = await page.evaluate(() => window.cadcraft.doc.all().filter((e) => e.type === 'line').pop().id);
  const one = await page.evaluate(([id, items]) => { const x = globalThis.__xd.xdata; const before = x.apps(id); const r = x.set(id, 'MYAPP', items); return { before, r, apps: x.apps(id), got: x.get(id, 'MYAPP') }; }, [id, ITEMS]);
  ok(J(one.before) === '[]' && one.r.ok && J(one.apps) === '["MYAPP"]' && J(one.got) === J(ITEMS), 'apps [] → set ok → ["MYAPP"], the same three items', J(one));

  console.log('\n== 2. XDLIST, REGAPP, LISP');
  let n = (await history()).length;
  await page.evaluate((i) => window.cadcraft.host.setSelection(new Set([i])), id);
  await run('XDLIST', '');
  let h = await since(n);
  ok(/MYAPP/.test(h) && /hello/.test(h) && /2\.5/.test(h) && /1070/.test(h), 'XDLIST shows MYAPP with the three items', h);
  await page.evaluate(() => { window.cadcraft.engine.escape?.(); window.cadcraft.host.setSelection(new Set()); });
  n = (await history()).length;
  await run('REGAPP', '');
  h = await since(n);
  ok(/MYAPP/.test(h), 'REGAPP alone lists MYAPP', h);
  n = (await history()).length;
  await page.click('[data-cmd-input]'); await page.keyboard.type('(entget (entlast) \'("MYAPP"))'); await page.keyboard.press('Enter');
  await page.waitForFunction((from) => /-3/.test((document.querySelector('[data-history]')?.textContent || '').slice(from)), n, { timeout: 15000 }).catch(() => {});
  h = await since(n);
  ok(/-3/.test(h) && /MYAPP/.test(h) && /hello/.test(h) && /2\.5/.test(h) && /1070 \. 7/.test(h), 'LISP entget returns the -3 group', h.slice(-400));
  await page.screenshot({ path: 'tmp/xdata-1.png' });

  console.log('\n== 3. one undo, redo');
  await run('U');
  const u = await page.evaluate((i) => ({ apps: globalThis.__xd.xdata.apps(i), line: !!window.cadcraft.doc.get(i) }), id);
  ok(J(u.apps) === '[]' && u.line, 'one undo takes the data away, the line stays', J(u));
  await run('REDO');
  const rd = await page.evaluate((i) => globalThis.__xd.xdata.get(i, 'MYAPP'), id);
  ok(J(rd) === J(ITEMS), 'redo brings it back', J(rd));

  console.log('\n== 4. save and open again');
  const rt = await page.evaluate(async (A) => {
    const { writeDxf2000 } = await import(A + 'dxf2000.js'); const { readDxf } = await import(A + 'dxf.js');
    const { saveDwg } = await import(A + 'dwg-save.js'); const { readDwg } = await import(A + 'dwg/read.js'); const { importDwg } = await import(A + 'dwg-import.js');
    const d = window.cadcraft.doc, out = {};
    const files = { dxf: writeDxf2000(d).text, dwg: saveDwg(d, { version: '2018' }).bytes };
    for (const [k, load] of [['dwg', () => importDwg(readDwg(files.dwg))], ['dxf', () => readDxf(files.dxf)]]) {
      d.load({ ...load(), meta: { ...d.meta, name: 'back-' + k } });
      const e = d.all().find((x) => x.type === 'line');
      out[k] = e ? { apps: globalThis.__xd.xdata.apps(e.id), got: globalThis.__xd.xdata.get(e.id, 'MYAPP') } : null;
    }
    return out;
  }, A);
  for (const k of ['dxf', 'dwg']) ok(rt[k] && J(rt[k].got) === J(ITEMS), k.toUpperCase() + ' saved and opened again: the same items', J(rt[k]));

  console.log('\n== 5-6. remove and refusals');
  const r = await page.evaluate(() => {
    const x = globalThis.__xd.xdata, d = window.cadcraft.doc, id = d.all().find((e) => e.type === 'line').id;
    d.change('LINE', () => d.add({ type: 'line', x1: 0, y1: 20, x2: 50, y2: 20 }));
    const other = d.all().filter((e) => e.type === 'line').pop().id;
    x.set(other, 'MYAPP', [[1000, 'a']]);
    const steps = d.undoStack.length, state = () => JSON.stringify(d.all()) + d.undoStack.length;
    const s0 = state();
    const bad = {
      code: x.set(other, 'MYAPP', [[1004, 'z']]), room: x.set(other, 'MYAPP', Array.from({ length: 70 }, () => [1000, 'x'.repeat(255)])),
      id: x.set(999999, 'MYAPP', [[1000, 'a']]), name: x.set(other, 'BAD|NAME', [[1000, 'a']]),
      own: x.set(other, 'CADCRAFT', [[1000, 'a']]), addon: x.remove(other, 'CC_ELECTRICAL'),
    };
    const unchanged = state() === s0;
    const rm = x.remove(other, 'MYAPP');
    return { bad, unchanged, rm, after: x.apps(other), one: d.undoStack.length === steps + 1, key: x.get(other, 'CADCRAFT'), first: x.apps(id) };
  });
  ok(r.rm.ok && J(r.after) === '[]' && r.one, 'remove → apps [] in one undo step', J(r));
  const want = { code: 'code', room: 'room', id: 'id', name: 'name', own: 'reserved', addon: 'reserved' };
  for (const [k, reason] of Object.entries(want)) ok(r.bad[k].ok === false && r.bad[k].reason === reason && r.bad[k].message.length > 10, 'refused (' + reason + '): ' + r.bad[k].message);
  ok(r.unchanged && J(r.first) === '["MYAPP"]', 'refusals changed nothing');
  h = await history();
  ok(h.includes(r.bad.addon.message), 'the refusal is said on the command line');
  await page.screenshot({ path: 'tmp/xdata-2.png' });
  await page.evaluate(() => window.ccAddons.uninstall('test.xdata'));
} finally {
  await browser.close();
}
const real = [...new Set(problems)].filter((p) => !/Service Worker|favicon/i.test(p));
ok(real.length === 0, 'no console error, page error or 404 under the app', real.slice(0, 6).join(' | '));
console.log('\n' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
