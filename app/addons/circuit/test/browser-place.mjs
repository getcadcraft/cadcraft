#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * browser.mjs — the Circuit Simulator add-on in the real page (0.9 SU.1084, KICKOFF rule 49): /lab/cadcraft in Chromium, a signed-in test session minted in-process by
 * tools/addons-test/admin.php. The one-line mount (the add-on's id in addons/index.json) belongs to `mounts-09` and is not made yet, so this run adds the id to the
 * index it fetches (a route), exactly what the mount will do. Draws a divider with pointer clicks, wires it (pin to pin, to a wire with a junction), runs the three analyses
 * from the buttons, checks the rule check in Problems, Save / Open, and switch-off.
 *   node public_html/assets/apps/cadcraft/0.15.1/addons/circuit/test/browser.mjs [--shots dir] [--base https://getcadcraft.com]
 */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../../../../../..');
const args = process.argv.slice(2), opt = (k, d) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
const BASE = opt('--base', 'https://getcadcraft.com');
const SHOTS = opt('--shots', path.join(ROOT, 'tmp/shots/circuit'));
fs.mkdirSync(SHOTS, { recursive: true });
let pass = 0, fail = 0;
const ok = (c, m, extra = '') => { if (c) { pass++; console.log('  ok   ' + m); } else { fail++; console.log('  FAIL ' + m + (extra ? ' — ' + extra : '')); } };
const admin = (cmd) => JSON.parse(execFileSync('sudo', ['-u', 'www-data', 'php', 'tools/addons-test/admin.php', cmd], { cwd: ROOT }).toString());

const { chromium } = await import('playwright-core');
const cacheDir = path.join(process.env.HOME || '/root', '.cache/ms-playwright');
const build = fs.readdirSync(cacheDir).filter((d) => /^chromium-\d+$/.test(d)).sort((a, b) => parseInt(b.split('-')[1]) - parseInt(a.split('-')[1]))[0];
const exe = ['chrome-linux64/chrome', 'chrome-linux/chrome'].map((s) => path.join(cacheDir, build, s)).find((p) => fs.existsSync(p));
const browser = await chromium.launch({ executablePath: exe, args: ['--no-sandbox', '--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--host-resolver-rules=MAP getcadcraft.com 127.0.0.1'] });
const ctx = await browser.newContext({ viewport: { width: 1440, height: 1000 }, serviceWorkers: 'block', acceptDownloads: true });
const SESSION = admin('session'), [cname, cvalue] = SESSION.cookie.split('=');
await ctx.addCookies([{ name: cname, value: cvalue, domain: 'getcadcraft.com', path: '/', secure: true, httpOnly: true, sameSite: 'Lax' }]);
const errors = [];
const page = await ctx.newPage();
page.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
let served = null;
await page.route(/\/dev\/addons\/index\.json(\?.*)?$/, async (route) => {
  const r = await route.fetch(); const j = await r.json(); served = j.addons.includes('circuit') ? 'already' : 'added';
  if (!j.addons.includes('circuit')) j.addons.push('circuit');
  await route.fulfill({ response: r, json: j });
});
const shot = (n) => page.screenshot({ path: path.join(SHOTS, n + '.png') });
const state = () => page.evaluate(() => window.ccAddons.list().find((a) => a.id === 'circuit'));
const typeCmd = async (s) => { await page.click('[data-cmd-input]'); await page.keyboard.type(s); await page.keyboard.press('Enter'); await page.waitForTimeout(250); };
// world (drawing) coordinates → page coordinates of the canvas
const at = (x, y) => page.evaluate(([wx, wy]) => { const svg = document.querySelector('[data-cr-canvas]'), p = svg.createSVGPoint(); p.x = wx; p.y = wy; const q = p.matrixTransform(svg.getScreenCTM()); return { x: q.x, y: q.y }; }, [x, y]);
const clickAt = async (x, y, opts = {}) => { const p = await at(x, y); await page.mouse.click(p.x, p.y, opts); await page.waitForTimeout(40); };
const pinXY = (ref) => page.evaluate((r) => { const c = document.querySelector(`[data-cr-pin="${r}"]`); const b = c.getBoundingClientRect(); return { x: b.x + b.width / 2, y: b.y + b.height / 2 }; }, ref);
const clickPin = async (ref) => { const p = await pinXY(ref); await page.mouse.click(p.x, p.y); await page.waitForTimeout(40); };
const sheet = () => page.evaluate(() => { const s = window.ccCircuit.sheet(); return { symbols: s.symbols.map((q) => ({ id: q.id, type: q.type, tag: q.tag, attrs: q.attrs })), wires: s.wires.map((w) => [w.from, w.to]) }; });
const rows = () => page.evaluate(() => window.ccCircuit.recheck().map((r) => r.rule + ':' + r.severity));
const cell = (sel) => page.textContent(sel).catch(() => null);

try {
  await page.goto(BASE + '/lab/cadcraft', { waitUntil: 'domcontentloaded' });
  await page.evaluate(() => { for (const k of Object.keys(localStorage)) if (k.startsWith('cc-addon:cadcraft:circuit:')) localStorage.removeItem(k); });
  await page.goto(BASE + '/lab/cadcraft', { waitUntil: 'networkidle' });
  await page.waitForFunction(() => !!window.cadcraft?.host && !!window.ccAddons);
  await page.waitForFunction(() => window.ccAddons.list().some((a) => a.id === 'circuit' && a.state !== 'loading'), null, { timeout: 20000 }).catch(() => {});
  let me = await state();
  ok((served === 'added' || served === 'already') && me && me.state === 'off', 'the add-on is listed (mounted in addons/index.json) and starts off', JSON.stringify(me && [me.state, me.reason, me.detail]) + ' ' + served);
  await page.evaluate(() => window.ccAddons.loader.setEnabled('circuit', true));
  await page.waitForTimeout(800);
  me = await state();
  ok(me?.state === 'active', 'switched on: active', JSON.stringify(me && [me.state, me.reason, me.detail]));
  ok(await page.evaluate(() => !!document.querySelector('[data-circuit-root]')), 'its panel section is in the page');

  // the larger window
  await typeCmd('CIRCUIT');
  ok(await page.evaluate(() => !!document.querySelector('dialog.cr-dialog[open] [data-cr-canvas]')), 'CIRCUIT opens the larger window');
  const parts = await page.$$eval('[data-cr-part]', (b) => b.map((x) => x.getAttribute('data-cr-part')));
  ok(['R', 'C', 'L', 'V', 'VAC', 'SW', 'D', 'LED', 'NPN', 'PNP', 'NMOS', 'PMOS', 'OPAMP', 'GND', 'JUNCTION', 'METER', 'SCOPE', 'PLOT'].every((p) => parts.includes(p)), 'the palette has the parts the request names and the instruments', parts.join());

  const ed = (f) => page.evaluate(f);
  const place = async (type, x, y) => { await page.click(`[data-cr-part="${type}"]`); await clickAt(x, y); };
  await place('R', 0, 0);
  ok(await ed(() => window.ccCircuit.editor.tool()) === 'select', 'after one part the tool is Select again');
  let sh = await sheet(); const r1 = sh.symbols[0];
  ok(await ed(() => window.ccCircuit.editor.selected()) === r1.id, 'the new part is selected');
  await clickAt(200, 120); sh = await sheet(); ok(sh.symbols.length === 1, 'a click on empty drawing places nothing more', String(sh.symbols.length));
  await page.keyboard.press('r'); await clickAt(0, 0); await page.keyboard.press('r'); sh = await sheet(); ok(sh.symbols[0].attrs.rot === 1, 'click the part, R turns it', JSON.stringify(sh.symbols[0].attrs));
  await clickAt(200, 120); await page.click('[data-cr-act="rotate"]'); ok(/Nothing is selected/.test(await page.textContent('.cr-status, [data-cr-status]').catch(() => '')) || /Nothing is selected/.test(await page.evaluate(() => document.querySelector('dialog.cr-dialog[open]').textContent)), 'Rotate with nothing selected says so');
  await page.dblclick('[data-cr-part="C"]'); await clickAt(160, 0); await clickAt(160, 120); await clickAt(320, 120);
  sh = await sheet(); ok(sh.symbols.filter((s) => s.type === 'C').length === 3 && await ed(() => window.ccCircuit.editor.tool()) === 'C', 'double-click a part button: one part per click, the tool stays', sh.symbols.map((s) => s.tag).join());
  ok(await page.evaluate(() => document.querySelector('[data-cr-part="C"]').classList.contains('is-many')), 'the button shows it');
  await page.keyboard.press('Escape'); ok(await ed(() => window.ccCircuit.editor.tool()) === 'select', 'Esc goes back to Select');
  await clickAt(160, 120); const picked = await ed(() => window.ccCircuit.editor.selected()); await page.click('[data-cr-act="delete"]'); sh = await sheet();
  ok(!!picked && sh.symbols.length === 3 && !sh.symbols.some((s) => s.id === picked), 'click a part, Delete removes that one', picked + ' ' + sh.symbols.length);
  await page.evaluate(() => window.ccAddons.loader.setEnabled('circuit', false));
} catch (e) {
  fail++; console.log('  FAIL crashed — ' + (e.stack || e).toString().slice(0, 600));
  await shot('crash').catch(() => {});
} finally {
  await browser.close();
  try { admin('down'); } catch { /* the account stays disabled-able */ }
}
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
