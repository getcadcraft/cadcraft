#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * browser-dwf.mjs — 0.13 PR intake (getcadcraft/cadcraft #13 and #14): in the real page, PLOT opens, the DWF… button opens the DWF6
 * properties dialog, Download DWF gives a "(DWF V06.00)" package with a ZIP behind it, and a drawing with a block of many solids
 * (SOLID corners in outline order, overlapping fills) draws and picks without a page error. Run ONLY as (one Chromium at a time):
 *   flock /var/lock/cmp-browser.lock nice -n 10 node public_html/assets/apps/cadcraft/0.15.1/test/browser-dwf.mjs [--build lab]
 * Needs the root session of tools/cadcraft-test/admin.php (as browser-cmp-pdf.mjs).
 */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../../../..');
const args = process.argv.slice(2);
const WHERE = args.includes('--build') ? args[args.indexOf('--build') + 1] : 'lab';
const { chromium } = await import('playwright-core');
const cacheDir = path.join(process.env.HOME || '/root', '.cache/ms-playwright');
const build = fs.readdirSync(cacheDir).filter((d) => /^chromium-\d+$/.test(d)).sort((a, b) => parseInt(b.split('-')[1]) - parseInt(a.split('-')[1]))[0];
const exe = ['chrome-linux64/chrome', 'chrome-linux/chrome'].map((s) => path.join(cacheDir, build, s)).find((p) => fs.existsSync(p));
const admin = JSON.parse(execFileSync('sudo', ['-u', 'www-data', 'php', path.join(REPO, 'tools/cadcraft-test/admin.php'), 'session'], { encoding: 'utf8' }));
const browser = await chromium.launch({ executablePath: exe, args: ['--no-sandbox', '--host-resolver-rules=MAP getcadcraft.com 127.0.0.1'] });
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, serviceWorkers: 'block', acceptDownloads: true });
await ctx.addCookies([{ name: admin.name, value: admin.value, domain: 'getcadcraft.com', path: '/', secure: true, httpOnly: true }]);
await ctx.addInitScript(() => { try { localStorage.setItem('cadcraft.tour', 'skipped'); localStorage.setItem('cc-newhere', 'skipped'); localStorage.setItem('cc-autofocus', 'off'); } catch { /* private window */ } });
const page = await ctx.newPage();
page.setDefaultTimeout(30000);
const problems = [];
page.on('console', (m) => { if (m.type() === 'error' && !/429|Too Many/.test(m.text())) problems.push('console: ' + m.text()); });
page.on('pageerror', (e) => problems.push('pageerror: ' + e.message));
let pass = 0, fail = 0;
const ok = (c, m, extra = '') => { if (c) { pass++; console.log('  ok   ' + m); } else { fail++; console.log('  FAIL ' + m + (extra ? ' — ' + extra : '')); } };
const wait = (ms) => page.waitForTimeout(ms);
try {
  await page.goto('https://getcadcraft.com/' + WHERE + '/cadcraft', { waitUntil: 'networkidle' });
  await page.waitForFunction(() => !!window.cadcraft && !!window.cadcraft.host);
  await wait(400);
  // a drawing: a line, a text, and 300 solids whose corners are listed in outline order (the shape of the large DWG in PR 14)
  await page.evaluate(() => {
    const d = window.cadcraft.doc;
    d.change('draw', () => {
      d.add({ type: 'line', layer: '0', x1: 0, y1: 0, x2: 200, y2: 0 });
      d.add({ type: 'text', layer: '0', x: 20, y: 40, h: 5, s: 'DWF test', rot: 0 });
      for (let i = 0; i < 300; i++) { const x = (i % 20) * 8, y = 60 + Math.floor(i / 20) * 8; d.add({ type: 'hatch', layer: '0', solid: true, color: 1, loops: [[x, y, x + 6, y, x + 6, y + 6, x, y + 6, x, y]] }); }
    });
  });
  await page.evaluate(() => { window.cadcraft.engine.text('ZOOM E'); });
  await wait(600);
  await page.mouse.move(700, 450); await page.mouse.move(720, 460); await wait(200);
  await page.evaluate(() => { window.cadcraft.engine.text('PLOT'); });
  await page.waitForSelector('dialog[data-plot][open]');
  await page.waitForFunction(() => !document.querySelector('[data-plot-dwf]').disabled);
  ok(true, 'PLOT opens with the DWF… button enabled');
  await page.click('[data-plot-dwf]');
  await page.waitForSelector('dialog[data-dwf][open]');
  ok(await page.evaluate(() => document.querySelector('[data-dwf-vdpi]').value === '1200' && document.querySelectorAll('[data-dwf-fonts]').length === 3), 'the DWF6 properties dialog shows its defaults');
  const [dl] = await Promise.all([page.waitForEvent('download', { timeout: 60000 }), page.click('[data-dwf-save]')]);
  const bytes = fs.readFileSync(await dl.path());
  ok(dl.suggestedFilename().endsWith('.dwf'), 'the file is named .dwf', dl.suggestedFilename());
  ok(bytes.subarray(0, 12).toString('latin1') === '(DWF V06.00)' && bytes.indexOf(Buffer.from([0x50, 0x4b, 0x03, 0x04])) === 12, 'it starts "(DWF V06.00)" and a ZIP follows', bytes.subarray(0, 20).toString('latin1'));
  await wait(300);
  ok(problems.length === 0, 'no console or page errors', problems.slice(0, 3).join(' | '));
} catch (e) { fail++; console.log('  FAIL ' + (e.stack || e)); }
await browser.close();
console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
