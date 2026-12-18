#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * browser-parts.mjs — the Circuit lab parts (0.12 CL.2) in the real page: /lab/cadcraft in Chromium, a signed-in test session minted in-process by
 * tools/addons-test/admin.php (the same way as browser.mjs). Switches the add-on on, opens the CIRCUIT window, reads the palette (the new groups and parts),
 * loads a digital sheet (clock → 4-bit counter → seven-segment display, and two logic switches → AND → lamp) built with the add-on's own sheet module, checks the
 * rule check is clean, runs the operating point and a transient from the buttons and reads the counter's value in every clock period from the solver's result,
 * then a battery → fuse → lamp sheet. Screenshots go to --shots.
 *   flock /var/lock/cadcraft-browser.lock node public_html/assets/apps/cadcraft/0.15.1/addons/circuit/test/browser-parts.mjs [--shots dir] [--base https://getcadcraft.com]
 */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../../../../../..');
const args = process.argv.slice(2), opt = (k, d) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
const BASE = opt('--base', 'https://getcadcraft.com');
const SHOTS = opt('--shots', path.join(ROOT, 'tmp/shots/circuit-parts'));
fs.mkdirSync(SHOTS, { recursive: true });
let pass = 0, fail = 0;
const ok = (c, m, extra = '') => { if (c) { pass++; console.log('  ok   ' + m); } else { fail++; console.log('  FAIL ' + m + (extra ? ' — ' + extra : '')); } };
const admin = (cmd) => JSON.parse(execFileSync('sudo', ['-u', 'www-data', 'php', 'tools/addons-test/admin.php', cmd], { cwd: ROOT }).toString());

const { chromium } = await import('playwright-core');
const cacheDir = path.join(process.env.HOME || '/root', '.cache/ms-playwright');
const build = fs.readdirSync(cacheDir).filter((d) => /^chromium-\d+$/.test(d)).sort((a, b) => parseInt(b.split('-')[1]) - parseInt(a.split('-')[1]))[0];
const exe = ['chrome-linux64/chrome', 'chrome-linux/chrome'].map((s) => path.join(cacheDir, build, s)).find((p) => fs.existsSync(p));
const browser = await chromium.launch({ executablePath: exe, args: ['--no-sandbox', '--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--host-resolver-rules=MAP getcadcraft.com 127.0.0.1'] });
const ctx = await browser.newContext({ viewport: { width: 1440, height: 1000 }, serviceWorkers: 'block' });
const SESSION = admin('session'), [cname, cvalue] = SESSION.cookie.split('=');
await ctx.addCookies([{ name: cname, value: cvalue, domain: 'getcadcraft.com', path: '/', secure: true, httpOnly: true, sameSite: 'Lax' }]);
await ctx.addInitScript(() => localStorage.setItem('cc-autofocus', 'off'));
const errors = [];
const page = await ctx.newPage();
page.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
await page.route(/\/dev\/addons\/index\.json(\?.*)?$/, async (route) => {
  const r = await route.fetch(); const j = await r.json();
  if (!j.addons.includes('circuit')) j.addons.push('circuit');
  await route.fulfill({ response: r, json: j });
});
const shot = (n) => page.screenshot({ path: path.join(SHOTS, n + '.png') });
const typeCmd = async (s) => { await page.click('[data-cmd-input]'); await page.keyboard.type(s); await page.keyboard.press('Enter'); await page.waitForTimeout(250); };
/** Build a sheet in the page with the add-on's own sheet module (the very instance it loaded) from a list of steps, and put it on the editor. */
const load = (spec) => page.evaluate(async (sp) => {
  const url = performance.getEntriesByType('resource').map((r) => r.name).find((n) => /circuit\/core\/sheet\.js/.test(n)) || '/assets/apps/cadcraft/0.15.1/addons/circuit/core/sheet.js';
  const S = await import(url), sh = S.newSheet(sp.name), ids = {};
  for (const p of sp.parts) { const s = S.placePart(sh, p.type, p.x, p.y, p.rot || 0, p.values || {}); ids[p.key] = s.id; }
  for (const [a, b] of sp.wires) { const [ka, pa] = a.split('.'), [kb, pb] = b.split('.'); S.connect(sh, ids[ka] + '.' + pa, ids[kb] + '.' + pb); }
  for (const [ref, name] of sp.names || []) { const [k, p] = ref.split('.'); S.setNetName(sh, ids[k] + '.' + p, name); }
  window.ccCircuit.editor.setSheet(sh); window.ccCircuit.recheck();
  return ids;
}, spec);

try {
  await page.goto(BASE + '/lab/cadcraft', { waitUntil: 'domcontentloaded' });
  await page.evaluate(() => { for (const k of Object.keys(localStorage)) if (k.startsWith('cc-addon:cadcraft:circuit:')) localStorage.removeItem(k); });
  await page.goto(BASE + '/lab/cadcraft', { waitUntil: 'networkidle' });
  await page.waitForFunction(() => !!window.cadcraft?.host && !!window.ccAddons);
  await page.waitForFunction(() => window.ccAddons.list().some((a) => a.id === 'circuit' && a.state !== 'loading'), null, { timeout: 20000 }).catch(() => {});
  await page.evaluate(() => window.ccAddons.loader.setEnabled('circuit', true));
  await page.waitForTimeout(800);
  ok((await page.evaluate(() => window.ccAddons.list().find((a) => a.id === 'circuit')))?.state === 'active', 'the add-on is on');
  await typeCmd('CIRCUIT');
  ok((await page.$$eval('[data-cr-fold]', (b) => b.map((x) => x.getAttribute('aria-expanded')))).join() === 'false,false', 'the Logic and Practical parts groups start folded (caret at the right)');
  for (const g of ['logic', 'practical']) await page.click(`[data-cr-fold="${g}"]`);
  ok(await page.isVisible('[data-cr-part="SEG7"]') && await page.isVisible('[data-cr-part="BUZZER"]'), 'opening the groups shows their parts');
  const parts = await page.$$eval('[data-cr-part]', (b) => b.map((x) => x.getAttribute('data-cr-part')));
  const NEW = ['AND', 'OR', 'NOT', 'NAND', 'NOR', 'XOR', 'DFF', 'JKFF', 'CNT4', 'CLOCK', 'LSW', 'LLAMP', 'SEG7', 'POT', 'BAT', 'LAMP', 'FUSE', 'RELAY', 'XFMR', 'ZENER', 'TIMER', 'MOTOR', 'PUSH', 'BUZZER'];
  ok(NEW.every((p) => parts.includes(p)) && parts.length === 44, 'the palette has all 24 new parts beside the 20 old ones', parts.length + ' ' + NEW.filter((p) => !parts.includes(p)).join());
  const groups = await page.$$eval('[data-cr-group] .cr-grouplabel', (g) => g.map((x) => x.textContent));
  ok(groups.includes('Logic') && groups.includes('Practical parts'), 'the groups Logic and Practical parts are on the palette', groups.join());
  const names = await page.$$eval('[data-cr-part]', (b) => b.map((x) => x.textContent.trim()));
  ok(names.includes('Seven-segment display with decoder') && names.includes('Timer circuit') && names.includes('D flip-flop'), 'the parts carry their names', names.slice(-8).join(' | '));
  await shot('01-palette');

  // ---- a digital sheet
  const ids = await load({ name: 'counter', parts: [
    { key: 'ck', type: 'CLOCK', x: 0, y: -20, values: { freq: '100k' } }, { key: 'cn', type: 'CNT4', x: 200, y: 0 }, { key: 'ds', type: 'SEG7', x: 400, y: 0 },
    { key: 'a', type: 'LSW', x: 0, y: 180, values: { state: 'yes' } }, { key: 'b', type: 'LSW', x: 0, y: 260, values: { state: 'yes' } }, { key: 'g', type: 'AND', x: 160, y: 200 }, { key: 'l', type: 'LLAMP', x: 320, y: 200 }, { key: 'gnd', type: 'GND', x: 200, y: 340 },
  ], wires: [['ck.out', 'cn.clk'], ['cn.q0', 'ds.d0'], ['cn.q1', 'ds.d1'], ['cn.q2', 'ds.d2'], ['cn.q3', 'ds.d3'], ['a.out', 'g.a'], ['b.out', 'g.b'], ['g.y', 'l.in']],
  names: [['cn.q0', 'q0'], ['cn.q1', 'q1'], ['cn.q2', 'q2'], ['cn.q3', 'q3'], ['g.y', 'y']] });
  const rows = await page.evaluate(() => window.ccCircuit.recheck().map((r) => r.rule + ':' + r.severity));
  ok(rows.length === 0, 'the rule check is clean (open reset pin and a lone ground symbol draw nothing)', rows.join());
  await page.click('[data-cr-run="op"]'); await page.waitForTimeout(300);
  const op = await page.evaluate(() => { const r = window.ccCircuit.last(); return { ok: r.ok, y: r.v && r.v.y, q: [0, 1, 2, 3].map((i) => r.v && r.v['q' + i]) }; });
  ok(op.ok && op.y > 4.99 && op.q.every((v) => v < 0.01), 'Operating point: the AND output is high (5 V) with both switches on, the counter starts at 0', JSON.stringify(op));
  await page.fill('[data-cr-arg="tstop"]', '175u'); await page.fill('[data-cr-arg="tstep"]', '100n');
  const t0 = Date.now(); await page.click('[data-cr-run="tran"]'); await page.waitForFunction(() => { const r = window.ccCircuit.last(); return r && r.kind === 'tran'; }, null, { timeout: 60000 });
  const dt = Date.now() - t0;
  const seq = await page.evaluate(() => { const r = window.ccCircuit.last(), at = (y, when) => { let i = 0; while (i < r.t.length - 1 && r.t[i + 1] <= when) i++; return y[i]; }; const out = []; for (let k = 0; k < 17; k++) out.push([0, 1, 2, 3].reduce((a, i) => a + ((at(r.v['q' + i], (k + 0.5) * 1e-5) > 2.5 ? 1 : 0) << i), 0)); return { ok: r.ok, n: r.t.length, out }; });
  ok(seq.ok && seq.out.join() === Array.from({ length: 17 }, (_, k) => (k + 1) % 16).join(), 'Transient (100 kHz clock, 100 ns step, ' + dt + ' ms): the counter shows 1, 2 … 15, 0, 1 in successive clock periods', JSON.stringify(seq));
  await page.click('[data-cr-run="op"]'); await page.waitForTimeout(200);
  await page.evaluate(() => document.querySelector('[data-cr-canvas]')?.scrollIntoView());
  await shot('02-digital-circuit');
  const palShot = await page.$('dialog.cr-dialog[open]'); if (palShot) await palShot.screenshot({ path: path.join(SHOTS, '03-window.png') });

  // ---- battery → fuse → lamp
  await load({ name: 'practical', parts: [
    { key: 'b', type: 'BAT', x: 0, y: 80 }, { key: 'f', type: 'FUSE', x: 140, y: 0 }, { key: 'l', type: 'LAMP', x: 300, y: 80, rot: 1 }, { key: 'g', type: 'GND', x: 140, y: 200 },
  ], wires: [['b.p', 'f.a'], ['f.b', 'l.a'], ['l.b', 'g.g'], ['b.n', 'g.g']], names: [['f.b', 'lamp']] });
  ok((await page.evaluate(() => window.ccCircuit.recheck().length)) === 0, 'battery, fuse and lamp: the rule check is clean');
  await page.click('[data-cr-run="op"]'); await page.waitForTimeout(300);
  const lamp = await page.evaluate(() => window.ccCircuit.last().v.lamp);
  // 9 V, 0.5 ohm inside, 10 mohm fuse, a 12 V 5 W lamp (28.8 ohm): 9 · 28.8 / (28.8 + 0.5 + 0.01)
  ok(Math.abs(lamp - 9 * 28.8 / 29.31) < 1e-3, 'Operating point: the lamp sees 9 · 28.8 / 29.31 = 8.844 V', String(lamp));
  await shot('04-battery-fuse-lamp');
  ok(errors.length === 0, 'no console errors', errors.slice(0, 3).join(' | '));
} catch (e) {
  fail++; console.log('  FAIL ' + (e && e.stack || e)); await shot('99-failure').catch(() => {});
}
await browser.close();
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
