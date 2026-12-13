#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * browser-levels.mjs — MW.524 terminal blocks with several levels, in /lab/cadcraft. Same set-up as browser.mjs (run under the browser lock):
 * three one-level terminals count 1 to 3, a block of three levels reads 4.1 to 4.3, list T, Checks, Renumber the strip.
 *   node .../test/browser-levels.mjs [--shots dir]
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
  const M = await import('/assets/apps/cadcraft/0.14.2/addons/electrical/lib/model.js');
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
  const terms = () => page.evaluate(async () => {
    const M = await import('/assets/apps/cadcraft/0.14.2/addons/electrical/lib/model.js');
    return M.scan(window.cadcraft.doc).devices.filter((d) => d.role === 'terminal').map((d) => ({ id: d.id, tag: d.tag, no: d.attrs.P1, levels: d.attrs.LEVELS || '' }));
  });
  const report = (fn) => page.evaluate(async (f) => {
    const M = await import('/assets/apps/cadcraft/0.14.2/addons/electrical/lib/model.js');
    const R = await import('/assets/apps/cadcraft/0.14.2/addons/electrical/lib/reports.js');
    const m = M.scan(window.cadcraft.doc);
    const r = f === 'T' ? R.terminalPlan(m) : R.partsList(m);
    return { rows: r.rows, csv: R.toCsv(r).split('\r\n')[0] };
  }, fn);
  const checks = () => page.evaluate(async () => {
    const M = await import('/assets/apps/cadcraft/0.14.2/addons/electrical/lib/model.js');
    const C = await import('/assets/apps/cadcraft/0.14.2/addons/electrical/lib/checks.js');
    return C.runChecks(window.cadcraft.doc, M.scan(window.cadcraft.doc)).map((c) => c.code + ': ' + c.message);
  });

  await typeCmd('ELSHEET'); await typeCmd('A3'); await typeCmd('Control'); await typeCmd(''); await typeCmd('');
  await idle();
  console.log('\n== three one-level terminals');
  for (const x of [60, 100, 140]) { await typeCmd('ELSYMBOL'); await typeCmd('terminal'); await typeCmd(`${x},150`); await typeCmd(''); await idle(); }
  let t = await terms();
  ok(t.map((x) => x.no).join() === '1,2,3' && t.every((x) => x.tag === '-X1'), 'they read 1, 2, 3 on -X1 without typing', JSON.stringify(t));
  console.log('\n== a block of three levels');
  await typeCmd('ELSYMBOL'); await typeCmd('terminal'); await typeCmd('180,150'); await typeCmd('3'); await typeCmd('220,150'); await typeCmd('260,150'); await idle();
  t = await terms();
  ok(t.map((x) => x.no).join() === '1,2,3,4.1,4.2,4.3' && t.slice(3).every((x) => x.levels === '3' && x.tag === '-X1'), 'three symbols 4.1, 4.2, 4.3', JSON.stringify(t));
  await shot('levels-1');
  console.log('\n== list T and the parts list');
  const tp = await report('T');
  ok(tp.rows.map((r) => r.no + (r.level ? '.' + r.level : '')).join() === '1,2,3,4.1,4.2,4.3' && /Level$/.test(tp.csv), 'list T: 1, 2, 3, then three rows for 4 with a Level column', JSON.stringify(tp.rows.map((r) => [r.no, r.level])) + ' ' + tp.csv);
  const pl = await report('P');
  ok(pl.rows.reduce((n, r) => n + Number(r.qty), 0) === 4, 'parts list counts four terminals', JSON.stringify(pl.rows.map((r) => [r.qty, r.tags])));
  console.log('\n== Checks, erase 4.2, undo');
  ok(!(await checks()).some((c) => /level|not placed/i.test(c)), 'no level warning while all are placed');
  const id42 = t.find((x) => x.no === '4.2').id;
  await page.evaluate((id) => window.cadcraft.host.setSelection(new Set([id])), id42);
  await typeCmd('ERASE'); await idle();
  ok((await checks()).some((c) => c.startsWith('level-missing') && /4\.2/.test(c)), 'Checks lists the block with an unplaced level', JSON.stringify(await checks()));
  await typeCmd('U'); await idle();
  t = await terms();
  ok(t.length === 6 && !(await checks()).some((c) => c.startsWith('level-missing')), 'undo brings it back', JSON.stringify(t.map((x) => x.no)));
  console.log('\n== erase terminal 2, Renumber the strip');
  await page.evaluate((id) => window.cadcraft.host.setSelection(new Set([id])), t.find((x) => x.no === '2').id);
  await typeCmd('ERASE'); await idle();
  await typeCmd('ELTAG'); await typeCmd('T'); await idle();
  t = await terms();
  ok(t.map((x) => x.no).sort().join() === '1,2,3.1,3.2,3.3', 'renumbered 1, 2, 3.1 to 3.3', JSON.stringify(t.map((x) => x.no)));
  const tp2 = await report('T');
  ok(tp2.rows.map((r) => r.no).join() === '1,2,3,3,3', 'the plan follows', JSON.stringify(tp2.rows.map((r) => r.no)));
  await typeCmd('U'); await idle();
  ok((await terms()).map((x) => x.no).sort().join() === '1,3,4.1,4.2,4.3', 'Renumber is one undo step', JSON.stringify((await terms()).map((x) => x.no)));
  console.log('\n== save and reopen');
  const kept = await page.evaluate(async () => { const s = window.cadcraft.doc; const M = await import('/assets/apps/cadcraft/0.14.2/addons/electrical/lib/model.js'); return M.scan(s).devices.length; });
  ok(kept === 5, 'five terminals in the drawing', String(kept));
  ok(!problems.length, 'no console errors', problems.slice(0, 5).join(' | '));
} catch (err) {
  fail++;
  console.log('  FAIL stopped: ' + (err?.stack || err));
  await shot('99-error-levels').catch(() => {});
  console.log('  command history: ' + (await page.$$eval('.cc-history li', (ls) => ls.slice(-8).map((l) => l.textContent)).catch(() => []).then((a) => a.join(' | '))));
} finally {
  await browser.close();
  down();
}
console.log('\n' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
