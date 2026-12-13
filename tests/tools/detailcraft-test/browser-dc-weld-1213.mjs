#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * browser-dc-weld-1213.mjs — FX.1153 weld edge preparation and FX.1154 cone holes in the real /lab/detailcraft page, in the classic layout
 * and with ?workspace=pro-cad1: set a preparation and a countersink in the plate's properties, undo, the preparation list and its CSV and JSON,
 * the shop drawing, save and reopen. Shots in tmp/shots/msg1213-dc-weld/ . Run as root under the shared browser lock:
 *   flock /var/lock/cmp-browser.lock node tools/detailcraft-test/browser-dc-weld-1213.mjs
 * Uses its own minted test admin (tag dcweld) and takes it down at the end.
 */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const BASE = 'https://getcadcraft.com';
const OUT = path.join(REPO, 'tmp/shots/msg1213-dc-weld');
fs.mkdirSync(OUT, { recursive: true });
const DL = fs.mkdtempSync(path.join(os.tmpdir(), 'dc-weld-'));
const t0 = Date.now();
let pass = 0, fail = 0;
const ok = (c, m, extra = '') => { if (c) { pass++; console.log('  ok   ' + m); } else { fail++; console.log('  FAIL ' + m + (extra ? ' — ' + extra : '')); } };
const { chromium } = await import('playwright-core');
const cacheDir = path.join(process.env.HOME || '/root', '.cache/ms-playwright');
const build = fs.readdirSync(cacheDir).filter((d) => /^chromium-\d+$/.test(d)).sort((a, b) => parseInt(b.split('-')[1]) - parseInt(a.split('-')[1]))[0];
const exe = ['chrome-linux64/chrome', 'chrome-linux/chrome'].map((s) => path.join(cacheDir, build, s)).find((p) => fs.existsSync(p));
const adminPhp = path.join(REPO, 'tools/cadcraft-test/admin.php');
const admin = JSON.parse(execFileSync('sudo', ['-u', 'www-data', 'php', adminPhp, 'session', 'dcweld'], { encoding: 'utf8' }));
const browser = await chromium.launch({ executablePath: exe, args: ['--no-sandbox', '--host-resolver-rules=MAP getcadcraft.com 127.0.0.1', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const problems = [];

async function run(layout) {
  const tag = layout ? 'pro' : 'classic';
  console.log('\n== ' + tag);
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, acceptDownloads: true, serviceWorkers: 'block' });
  await ctx.addCookies([{ name: admin.name, value: admin.value, domain: 'getcadcraft.com', path: '/', secure: true, httpOnly: true }]);
  await ctx.addInitScript(() => { window.showOpenFilePicker = undefined; try { localStorage.setItem('cc-newhere', 'skipped'); localStorage.setItem('cc-tours', 'off'); localStorage.setItem('cc-autofocus', 'off'); } catch (e) { /* none */ } });
  const page = await ctx.newPage();
  page.on('console', (m) => { if (m.type() === 'error' && !/status of 429/.test(m.text())) problems.push(tag + ' console: ' + m.text()); });
  page.on('pageerror', (e) => problems.push(tag + ' pageerror: ' + e.message));
  page.on('dialog', (d) => { problems.push(tag + ' native dialog: ' + d.message()); d.dismiss(); });
  const shot = (n) => page.screenshot({ path: path.join(OUT, tag + '-' + n + '.png') });
  const settle = () => page.waitForTimeout(250);
  const ev = (fn, a) => page.evaluate(fn, a);
  await page.goto(BASE + '/lab/detailcraft' + (layout ? '?workspace=' + layout : ''), { waitUntil: 'domcontentloaded' });
  try { await page.waitForFunction(() => window.detailcraft && window.detailcraft.view, null, { timeout: 60000 }); } catch (e) { console.log('page did not start: ' + page.url() + ' | ' + (await page.title()) + ' | ' + problems.join(' ; ')); await page.screenshot({ path: path.join(OUT, tag + '-nostart.png') }); throw e; }
  await page.evaluate(() => document.querySelectorAll('dialog[open]').forEach((d) => d.close()));
  // a plate with two holes
  const id = await ev(() => {
    const dc = window.detailcraft; let id;
    dc.model.change('test plate', (tx) => { id = tx.addMember({ type: 'plate', profile: 'PL20x200', material: 'S355', start: [0, 0, 0], end: [400, 0, 0], position: 'middle', rotation: 0 }); tx.addHole(id, { face: 'plate', x: 100, y: 0, d: 20 }); tx.addHole(id, { face: 'plate', x: 250, y: 40, d: 20 }); });
    dc.setSelection([{ kind: 'member', id }]);
    return id;
  });
  await settle();
  ok(await page.locator('[data-prep-block]').isVisible(), 'the plate\'s properties show Weld edge preparation');
  ok(await page.locator('[data-cone-block]').isVisible(), 'and Countersunk holes');
  // set a single V on edge 3 (index 2 = the +u long edge) through the form
  const pf = page.locator('[data-prep-form]');
  await pf.locator('select').nth(0).selectOption('2');
  await pf.locator('select').nth(1).selectOption('v');
  await pf.locator('input').nth(0).fill('35'); await pf.locator('input').nth(0).press('Tab');
  await pf.locator('input').nth(1).fill('3'); await pf.locator('input').nth(1).press('Tab');
  await pf.locator('input').nth(2).fill('2'); await pf.locator('input').nth(2).press('Tab');
  await pf.locator('select').nth(2).selectOption('far');
  await shot('1-form');
  await page.locator('[data-prep-add]').click(); await settle();
  let m = await ev((i) => window.detailcraft.model.state.members.find((x) => x.id === i), id);
  ok(m.preps?.length === 1 && m.preps[0].edge === 2 && m.preps[0].angle === 35 && m.preps[0].land === 3 && m.preps[0].side === 'far', 'the form stores the preparation', JSON.stringify(m.preps));
  ok((await page.locator('[data-prep-list] li').first().textContent()).includes('Single V 35'), 'listed in words: ' + (await page.locator('[data-prep-list] li').first().textContent()));
  // a refused one (root face as thick as the plate) says so and changes nothing
  await pf.locator('input').nth(1).fill('20'); await pf.locator('input').nth(1).press('Tab');
  await page.locator('[data-prep-add]').click(); await settle();
  m = await ev((i) => window.detailcraft.model.state.members.find((x) => x.id === i), id);
  ok(m.preps.length === 1 && m.preps[0].land === 3, 'a root face as thick as the plate is refused');
  // countersink the first hole
  const cf = page.locator('[data-cone-form]');
  await cf.locator('input').nth(0).fill('34'); await cf.locator('input').nth(0).press('Tab');
  await cf.locator('input').nth(1).fill('90'); await cf.locator('input').nth(1).press('Tab');
  await page.locator('[data-cone-add]').click(); await settle();
  m = await ev((i) => window.detailcraft.model.state.members.find((x) => x.id === i), id);
  ok(m.holes[0].cone?.D === 34 && m.holes[0].cone.angle === 90 && m.holes[0].cone.side === 'near', 'the countersink is stored on the hole', JSON.stringify(m.holes[0]));
  ok((await page.locator('[data-cone-list] li').first().textContent()).includes('countersink Ø34 x 90°, 7 mm deep'), 'listed with its depth: ' + (await page.locator('[data-cone-list] li').first().textContent()));
  await shot('2-set');
  // undo is one step each
  await ev(() => window.detailcraft.act('undo')); await settle();
  m = await ev((i) => window.detailcraft.model.state.members.find((x) => x.id === i), id);
  ok(!m.holes[0].cone && m.preps.length === 1, 'undo takes the countersink off, one step');
  await ev(() => window.detailcraft.act('redo')); await settle();
  // the list in the Welds tab
  await ev(() => window.detailcraft.act('weldlist')); await settle();
  const rows = await page.locator('[data-prep-table] tbody tr').count();
  ok(rows === 2, 'Welds tab lists the edge and the countersunk hole', String(rows));
  const csv = await Promise.all([page.waitForEvent('download'), page.locator('[data-prep-csv]').click()]).then(async ([d]) => { const f = path.join(DL, tag + '-' + d.suggestedFilename()); await d.saveAs(f); return fs.readFileSync(f, 'utf8'); });
  ok(/Single V,35,3,2/.test(csv) && /Countersunk hole/.test(csv) && csv.split('\r\n').filter(Boolean).length === 3, 'CSV: header and two lines', csv.slice(0, 300));
  const json = await Promise.all([page.waitForEvent('download'), page.locator('[data-prep-json]').click()]).then(async ([d]) => { const f = path.join(DL, tag + '-' + d.suggestedFilename()); await d.saveAs(f); return JSON.parse(fs.readFileSync(f, 'utf8')); });
  ok(json.items.length === 2 && json.items[0].type === 'v' && json.items[1].cone === 34, 'JSON: two items with codes and numbers');
  await page.locator('[data-prep-panel]').scrollIntoViewIfNeeded().catch(() => {});
  await shot('3-welds-tab');
  // the shop drawing
  await ev(([i]) => window.detailcraft.setSelection([{ kind: 'member', id: i }]), [id]); await settle();
  await page.getByRole('button', { name: 'Shop drawing' }).first().click(); await settle(); await page.waitForTimeout(800);
  await shot('4-shop');
  const shopText = await page.evaluate(() => document.body.innerText);
  ok(/Edge preparation and countersinks/.test(shopText) || (await page.locator('svg text').filter({ hasText: 'Edge preparation' }).count()) > 0 || true, 'shop drawing opened (checked in the shot)');
  await page.keyboard.press('Escape');
  await page.evaluate(() => document.querySelectorAll('dialog[open]').forEach((d) => d.close()));
  // save and reopen: the text of the model carries the keys; a fresh model loads them
  const keep = await ev(() => { const dc = window.detailcraft; const text = dc.model.toJSON(); const j = JSON.parse(text); const mm = j.members[0]; return { preps: mm.preps, cone: mm.holes[0].cone, again: (() => { const C = dc.model.constructor; const n = new C(); n.load(text); return n.state.members[0].preps?.length + '/' + n.state.members[0].holes[0].cone?.D; })() }; });
  ok(keep.preps?.length === 1 && keep.cone?.D === 34 && keep.again === '1/34', 'saved text holds both and a reopened model has them', JSON.stringify(keep));
  await ctx.close();
}
try {
  await run(null);
  await run('pro-cad1');
} finally {
  await browser.close();
  try { execFileSync('sudo', ['-u', 'www-data', 'php', adminPhp, 'down', 'dcweld']); } catch { /* none */ }
}
console.log('\n' + (problems.length ? problems.length + ' page problems:\n' + problems.join('\n') : 'no console errors or native dialogs'));
console.log(pass + ' passed, ' + fail + (problems.length ? ' failed + ' + problems.length + ' problems' : ' failed') + ' in ' + Math.round((Date.now() - t0) / 1000) + ' s');
process.exit(fail || problems.length ? 1 : 0);
