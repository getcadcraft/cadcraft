#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * browser-cores.mjs — MW.296 cable cores by number, conductor or color, in /lab/cadcraft. Same set-up as browser.mjs (run under the browser lock):
 * five wires, a cable mark across them with scheme Conductor then Color, the core marks, the cable list, a typed core, a repeated name, a sixth wire.
 *   node .../test/browser-cores.mjs [--shots dir]
 */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../../../../../..');
const BASE = 'https://getcadcraft.com';
const args = process.argv.slice(2);
const si = args.indexOf('--shots');
const SHOTS = si >= 0 ? args[si + 1] : null;
if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });

let pass = 0, fail = 0;
const ok = (c, m, extra = '') => { if (c) { pass++; console.log('  ok   ' + m); } else { fail++; console.log('  FAIL ' + m + (extra ? ' — ' + extra : '')); } };

// The shared test admin of tools/frame/admin.php: a session minted in-process (the admin-login throttle is never touched), disabled again at the end.
const admin = (cmd) => JSON.parse(execFileSync('sudo', ['-u', 'www-data', 'php', path.join(REPO, 'tools/frame/admin.php'), cmd], { encoding: 'utf8' }));
const SESSION = admin('session');
const down = () => { try { admin('down'); } catch { /* reported by the run */ } };

const { chromium } = await import('playwright-core');
const cacheDir = path.join(process.env.HOME || '/root', '.cache/ms-playwright');
const build = fs.readdirSync(cacheDir).filter((d) => /^chromium-\d+$/.test(d)).sort((a, b) => parseInt(b.split('-')[1]) - parseInt(a.split('-')[1]))[0];
const exe = ['chrome-linux64/chrome', 'chrome-linux/chrome'].map((s) => path.join(cacheDir, build, s)).find((p) => fs.existsSync(p));
const browser = await chromium.launch({ executablePath: exe, args: ['--no-sandbox', '--host-resolver-rules=MAP getcadcraft.com 127.0.0.1'] });
const ctx = await browser.newContext({ viewport: { width: 1440, height: 1100 }, serviceWorkers: 'block', acceptDownloads: true });
const problems = [];
const page = await ctx.newPage();
page.on('console', (m) => { if (m.type() === 'error' && !(/ 429 /.test(m.text()) && /\/api\//.test(m.location().url || ''))) problems.push('console: ' + m.text() + ' ' + (m.location().url || '')); });
page.on('pageerror', (e) => problems.push('pageerror: ' + e.message));

const typeCmd = async (s, wait = 150) => { await page.evaluate(() => document.querySelectorAll('.nh-offer').forEach((n) => n.remove())); await page.click('[data-cmd-input]'); await page.keyboard.type(s); await page.keyboard.press('Enter'); await page.waitForTimeout(wait); };
const shot = async (name) => { if (SHOTS) await page.screenshot({ path: path.join(SHOTS, name + '.png') }); };
const idle = () => page.waitForFunction(() => !window.cadcraft.engine.busy, null, { timeout: 15000 });
const scanned = () => page.evaluate(async () => {
  const M = await import('/assets/apps/cadcraft/0.15.1/addons/electrical/lib/model.js');
  const m = M.scan(window.cadcraft.doc);
  return { sheets: m.sheets.length, devices: m.devices.map((d) => ({ sym: d.sym, tag: d.tag, place: d.place, attrs: d.attrs, id: d.id })), wires: m.wires.length, wirenos: m.wirenos.map((w) => w.value) };
});
const grid = (v) => Math.round(v / 2.5) * 2.5;
const xp = (p) => grid(20 + 39 * (p - 0.5));

async function openLab() {
  await page.goto(BASE + '/lab/cadcraft', { waitUntil: 'networkidle' });
  await page.waitForFunction(() => !!window.cadcraft?.host && !!window.ccAddons);
  await page.waitForFunction(() => window.ccAddons.list().some((a) => a.id === 'electrical' && a.state !== 'loading'), null, { timeout: 15000 }).catch(() => {});
  await page.waitForTimeout(300);
  // the first-run tour offer sits over the command line: decline it
  await page.evaluate(() => { for (const b of document.querySelectorAll('.nh-offer button, .tour-toast button')) if (/^(No thanks|Close|Dismiss)$/i.test(b.textContent.trim()) || b.getAttribute('aria-label') === 'Close tour') b.click(); }).catch(() => {});
  await page.waitForTimeout(200);
}

try {
  const ck = SESSION.cookie.split('=');
  await ctx.addCookies([{ name: ck[0], value: ck.slice(1).join('='), domain: 'getcadcraft.com', path: '/', secure: true, httpOnly: true, sameSite: 'Lax' }]);
  await ctx.addInitScript(() => { try { localStorage.setItem('cc-autofocus', 'off'); } catch { /* no storage */ } });
  await openLab();
  await page.evaluate(() => { try { localStorage.removeItem('cc-addon:cadcraft:electrical:settings'); } catch { /* fine */ } });
  await openLab();
  const info = () => page.evaluate(async () => {
    const M = await import('/assets/apps/cadcraft/0.15.1/addons/electrical/lib/model.js');
    const R = await import('/assets/apps/cadcraft/0.15.1/addons/electrical/lib/reports.js');
    const C = await import('/assets/apps/cadcraft/0.15.1/addons/electrical/lib/checks.js');
    const m = M.scan(window.cadcraft.doc);
    const cl = R.cableList(m);
    const texts = [];
    for (const sp of m.spaces) for (const e of sp.map.values()) if (e.type === 'text' && /^EL-CABLE/i.test(e.layer || '')) texts.push(e.s);
    return { cores: cl.rows.map((r) => r.core), colors: cl.rows.map((r) => r.color), cols: cl.columns.map((c) => c.key), texts, attrs: m.cables[0]?.attrs || null,
      checks: C.runChecks(window.cadcraft.doc, m).map((c) => c.code + ': ' + c.message) };
  });
  await typeCmd('ELSHEET'); await typeCmd('A3'); await typeCmd('Control'); await typeCmd(''); await typeCmd('');
  await idle();
  console.log('\n== five wires and a cable mark, scheme Conductor');
  for (const x of [100, 110, 120, 130, 140]) { await typeCmd('ELWIRE'); await typeCmd(`${x},60`); await typeCmd(`#${x},140`); await typeCmd(''); await idle(); }
  await typeCmd('ELCABLE'); await typeCmd('90,100'); await typeCmd('150,102'); await typeCmd('-W1'); await typeCmd('5G1.5'); await typeCmd('2'); await idle();
  let r = await info();
  ok(r.cores.join() === 'L1,L2,L3,N,PE' && r.attrs?.SCHEME === 'conductor', 'the cable list names L1, L2, L3, N, PE', JSON.stringify(r.cores) + JSON.stringify(r.attrs));
  ok(r.texts.slice().sort().join() === ['L1', 'L2', 'L3', 'N', 'PE'].sort().join(), 'five core marks drawn at the crossings', JSON.stringify(r.texts));
  await page.evaluate(() => window.cadcraft.host.zoomExtents?.()); await page.waitForTimeout(300);
  await shot('cores-conductor');
  console.log('\n== scheme Color');
  const setScheme = (v) => page.evaluate(async (v) => {
    const M = await import('/assets/apps/cadcraft/0.15.1/addons/electrical/lib/model.js');
    const S = await import('/assets/apps/cadcraft/0.15.1/addons/electrical/lib/cores.js');
    const R = await import('/assets/apps/cadcraft/0.15.1/addons/electrical/lib/reports.js');
    const doc = window.cadcraft.doc, m = M.scan(doc), c = m.cables[0];
    doc.change('scheme', () => doc.update(c.id, { ...c.e, attrs: { ...c.e.attrs, ...S.schemeAttrs(v, R.cableCores(m, c).length) } }, c.space.map));
  }, v);
  await setScheme('color'); await page.waitForTimeout(500); await idle();
  r = await info();
  ok(r.cores.join() === 'BN,BK,GY,BU,GNYE' && r.colors.join() === 'brown,black,gray,blue,green-yellow', 'the list shows BN BK GY BU GNYE with their colors', JSON.stringify([r.cores, r.colors]));
  ok(r.cols.includes('core') && r.cols.includes('color') && r.texts.slice().sort().join() === ['BN', 'BK', 'GY', 'BU', 'GNYE'].sort().join(), 'Core and Color columns; the marks follow the scheme', JSON.stringify([r.cols, r.texts]));
  await shot('cores-color');
  console.log('\n== typed core, same name twice, a sixth wire');
  const setNames = (v) => page.evaluate(async (v) => {
    const M = await import('/assets/apps/cadcraft/0.15.1/addons/electrical/lib/model.js');
    const doc = window.cadcraft.doc, c = M.scan(doc).cables[0];
    doc.change('names', () => doc.update(c.id, { ...c.e, attrs: { ...c.e.attrs, CORENAMES: v } }, c.space.map));
  }, v);
  await setNames('BN,BK,GY,BU,PE9'); await page.waitForTimeout(500);
  r = await info();
  ok(r.cores[4] === 'PE9' && r.texts.includes('PE9'), 'a typed core: the list and the mark follow', JSON.stringify([r.cores, r.texts]));
  await setNames('BN,BK,BK,BU,PE9'); await page.waitForTimeout(300);
  ok((await info()).checks.some((c) => /^cable-core-twice/.test(c)), 'Checks lists the repeated name', JSON.stringify((await info()).checks));
  await setNames('BN,BK,GY,BU,PE9'); await page.waitForTimeout(300);
  await typeCmd('ELWIRE'); await typeCmd('145,60'); await typeCmd('#145,140'); await typeCmd(''); await idle(); await page.waitForTimeout(400);
  r = await info();
  ok(r.cores.length === 6 && r.checks.some((c) => /^cable-unnamed/.test(c)), 'a sixth wire: the check says more wires than cores', JSON.stringify([r.cores, r.checks]));
  console.log('\n== Properties of the cable mark');
  const cid = await page.evaluate(async () => { const M = await import('/assets/apps/cadcraft/0.15.1/addons/electrical/lib/model.js'); const c = M.scan(window.cadcraft.doc).cables[0]; window.cadcraft.host.setSelection(new Set([c.id])); return c.id; });
  await page.waitForTimeout(800);
  const panel = await page.evaluate(() => document.body.innerText);
  ok(/Core scheme/.test(panel) && /Core 1/.test(panel) && /Core 6/.test(panel) && /Hide core marks/.test(panel), 'Properties: scheme, hide marks, one row per core', (panel.match(/Core[^\n]*/g) || []).join(' | '));
  await shot('cores-properties');
  // the saved drawing keeps the scheme and the typed core (checked in the node test through DXF and DWG)
  ok(!problems.length, 'no console errors', problems.slice(0, 5).join(' | '));
} catch (err) {
  fail++;
  console.log('  FAIL stopped: ' + (err?.stack || err));
  await shot('99-error-cores').catch(() => {});
  console.log('  command history: ' + (await page.$$eval('.cc-history li', (ls) => ls.slice(-8).map((l) => l.textContent)).catch(() => []).then((a) => a.join(' | '))));
} finally {
  await browser.close();
  down();
}
console.log('\n' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
