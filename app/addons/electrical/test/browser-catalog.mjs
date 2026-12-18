#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
* browser-catalog.mjs — MW.297 the parts catalog in /lab/cadcraft: ELCATALOG, the pick in Properties, the lists, take over, CSV.
 * test admin of tools/frame/admin.php). Run as root under the browser lock (flock /var/lock/cadcraft-browser.lock) with root's Playwright Chromium.
 *
 *   node public_html/assets/apps/cadcraft/0.15.1/addons/electrical/test/browser.mjs [--shots dir]
 *
 * The add-on starts from the build's addons/index.json and is listed in Settings › Add-ons; its toolbar group, More menu,
 * right-panel section and Settings fieldset are there; a sheet, a coil, a contact, wires and numbers made by typing at the
 * command line (with the cross-references live); a symbol placed from the panel; the Properties panel's Electrical section;
 * its help in the help panel; switched off and on again in Settings; no console errors.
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
  await page.evaluate(() => { try { localStorage.removeItem('cc-addon:cadcraft:electrical:settings'); const k = 'cc-addons:cadcraft'; const s = JSON.parse(localStorage.getItem(k) || '{}'); if (s.off) delete s.off.electrical; localStorage.setItem(k, JSON.stringify(s)); } catch { /* fine */ } });
  await openLab();

  console.log('\n== a sheet and the catalog window');
  await typeCmd('ELSHEET'); await typeCmd('A3'); await typeCmd('Control'); await typeCmd(''); await typeCmd('');
  await idle();
  await typeCmd('ELCATALOG', 400);
  ok(await page.evaluate(() => !!document.querySelector('dialog.el-catalog[open]')), 'ELCATALOG opens the window');
  const fill = async (o) => { for (const [k, v] of Object.entries(o)) await page.fill('[data-el-cat-field="' + k + '"]', v); };
  const press = async (b) => { await page.click('[data-el-cat="' + b + '"]'); await page.waitForTimeout(300); };
  const status = () => page.$eval('[data-el-cat="status"]', (n) => n.textContent);
  await fill({ type: 'K-9A', maker: 'Acme', partNo: 'CT-9A', orderNo: 'AC-100', description: 'Contactor 9 A' });
  await press('add');
  ok((await status()) === 'Line added.' && await page.$$eval('[data-el-cat-row]', (r) => r.length) === 1, '1: a line is added', await status());
  await press('add');
  ok(/already has a line of type K-9A/.test(await status()), 'the same type twice is refused', await status());
  await shot('c1-window');
  await press('close');

  console.log('\n== three contactors, pick K-9A');
  for (const p of [2, 4, 6]) { await typeCmd('ELSYMBOL'); await typeCmd('coil'); await typeCmd(`${xp(p)},150`); await idle(); }
  await typeCmd('ELSYMBOL'); await typeCmd('lamp'); await typeCmd(`${xp(8)},150`); await idle();
  let m = await scanned();
  const coils = m.devices.filter((d) => d.sym === 'coil'), lamp = m.devices.find((d) => d.sym === 'lamp');
  ok(coils.length === 3 && lamp, 'three coils and a lamp placed', JSON.stringify(m.devices.map((d) => d.sym + d.tag)));
  // pick on the first one through Properties, read what it shows
  const pickIn = async (ids, label) => {
    await page.evaluate((i) => window.cadcraft.host.setSelection(new Set(i)), ids);
    await page.waitForTimeout(600);
    return page.evaluate((lab) => {
      const rows = [...document.querySelectorAll('.cc-pgridhost select, select')];
      for (const s of rows) {
        const r = s.closest('tr, [role="row"], div');
        if ([...s.options].some((o) => /K-9A/.test(o.textContent))) { const opt = [...s.options].find((o) => /K-9A/.test(o.textContent)); s.value = opt.value; s.dispatchEvent(new Event('change', { bubbles: true })); return opt.textContent; }
      }
      return null;
    }, label);
  };
  const picked = await pickIn([coils[0].id], 'Part');
  ok(picked && /K-9A/.test(picked), 'Properties has the Part pick list with K-9A', String(picked));
  await page.waitForTimeout(500);
  const shown = await page.evaluate(() => document.body.innerText.replace(/\s+/g, ' '));
  ok(/Maker \(from the catalog\)/.test(shown) && /Acme/.test(shown) && /CT-9A/.test(shown) && /AC-100/.test(shown), '1: Properties shows the catalog values, read only, "from the catalog"', (shown.match(/Maker[^]{0,160}/) || [''])[0]);
  await pickIn([coils[1].id, coils[2].id], 'Part');
  await page.waitForTimeout(400);
  m = await scanned();
  ok(m.devices.filter((d) => d.sym === 'coil' && d.attrs.CATALOG === 'c1').length === 3 && !m.devices.some((d) => d.attrs.MFR), '1: all three coils carry the pick; none has typed values', JSON.stringify(m.devices.map((d) => d.attrs.CATALOG)));
  await page.evaluate(() => window.cadcraft.host.setSelection(new Set()));

  const tableText = async () => page.evaluate(() => { const d = window.cadcraft.doc; const l = d.layouts.filter((x) => /^Parts list/.test(x.name)).pop(); return l ? [...l.entities.values()].filter((e) => e.type === 'text').map((e) => e.s) : null; });
  await typeCmd('ELREPORT'); await typeCmd('P'); await typeCmd('D'); await idle();
  let tx = await tableText();
  ok(tx && tx.includes('Acme') && tx.includes('CT-9A') && tx.includes('AC-100') && tx.includes('Contactor 9 A') && tx.includes('3'), '1: the parts list has one line, quantity 3, with the catalog values', JSON.stringify(tx));
  await shot('c2-parts-list');

  console.log('\n== change the catalog line');
  await typeCmd('ELCATALOG', 400);
  await page.click('[data-el-cat-row="c1"]');
  ok(await page.$eval('[data-el-cat-field="orderNo"]', (i) => i.value) === 'AC-100' && /3/.test(await page.$eval('[data-el-cat-row="c1"]', (r) => r.lastElementChild.textContent)), 'the window shows the line and its three devices');
  await page.fill('[data-el-cat-field="orderNo"]', 'AC-200');
  await press('change');
  ok((await status()) === 'Line changed.', '2: the line is changed in the window', await status());
  await press('delete');
  ok(/3 devices use this line/.test(await status()), 'delete asks when devices use the line', await status());
  await press('close');
  const before = (await scanned()).devices.map((d) => JSON.stringify(d.attrs)).join();
  await typeCmd('ELREPORT'); await typeCmd('P'); await typeCmd('D'); await idle();
  tx = await tableText();
  ok(tx && tx.includes('AC-200') && !tx.includes('AC-100'), '2: the parts list changed with the catalog', JSON.stringify(tx));
  ok(before === (await scanned()).devices.map((d) => JSON.stringify(d.attrs)).join() && !before.includes('AC-200'), '2: the three devices were not edited');

  console.log('\n== take over, CSV, check');
  await page.evaluate(({ id }) => { const d = window.cadcraft.doc; const sp = d.layouts.find((l) => l.entities.has(id)).entities; d.change('t', () => d.update(id, { ...sp.get(id), attrs: { ...sp.get(id).attrs, MFR: 'Relay Co', PART: 'R-1', ORDER: 'RL 5' } }, sp)); }, { id: lamp.id });
  await typeCmd('ELSYMBOL'); await typeCmd('coil'); await typeCmd(`${xp(9)},100`); await idle();
  m = await scanned();
  const extra = m.devices.find((d) => d.sym === 'coil' && !d.attrs.CATALOG);
  await page.evaluate(({ id }) => { const d = window.cadcraft.doc; const sp = d.layouts.find((l) => l.entities.has(id)).entities; d.change('t', () => d.update(id, { ...sp.get(id), attrs: { ...sp.get(id).attrs, MFR: 'RELAY CO.', PART: 'R-1X', ORDER: 'rl-5' } }, sp)); }, { id: extra.id });
  await typeCmd('ELCATALOG', 400);
  await press('take');
  const st = await status();
  ok(/2 lines made, 2 devices linked/.test(st) && /order number (RL 5|rl-5) is on more than one line/.test(st), '3: take over makes lines and points out two spellings of one order number', st);
  ok(await page.$$eval('[data-el-cat-row]', (r) => r.length) === 3, '3: three lines in the table');
  const [dl] = await Promise.all([page.waitForEvent('download'), page.click('[data-el-cat="export"]')]);
  const csv = fs.readFileSync(await dl.path(), 'utf8');
  ok(/^﻿Type,Maker,Part number,Order number,Description\r\nK-9A,Acme,CT-9A,AC-200,Contactor 9 A\r\n/.test(csv), '4: Export CSV', csv.slice(0, 160));
  await press('close');
  // a new catalog from CSV with a column of its own, in a different order, with semicolons
  const withExtra = '﻿Order number;Type;Weight;Maker\r\nZZ-1;Z-1;4 kg;Zed\r\n';
  fs.writeFileSync('/tmp/mw297-catalog.csv', withExtra);
  await typeCmd('ELCATALOG', 400);
  const [fc] = await Promise.all([page.waitForEvent('filechooser'), page.click('[data-el-cat="import"]')]);
  await fc.setFiles('/tmp/mw297-catalog.csv');
  await page.waitForTimeout(500);
  ok(/1 added, 0 changed, 0 left out, 1 other columns kept/.test(await status()), '4: Import CSV reads other order, semicolons, an extra column', await status());
  const [dl2] = await Promise.all([page.waitForEvent('download'), page.click('[data-el-cat="export"]')]);
  const csv2 = fs.readFileSync(await dl2.path(), 'utf8');
  ok(/,Weight\r\n/.test(csv2) && /Z-1,Zed,,ZZ-1,,4 kg/.test(csv2), '4: the extra column is kept and exported again', csv2.slice(0, 220));
  await press('close');
  fs.unlinkSync('/tmp/mw297-catalog.csv');

  await typeCmd('ELSYMBOL'); await typeCmd('lamp'); await typeCmd(`${xp(10)},60`); await idle();
  await page.evaluate(() => window.cadcraft.host.setSelection(new Set()));
  const n0 = await page.$$eval('.cc-history li', (ls) => ls.length);
  await typeCmd('ELCHECK'); await page.waitForTimeout(400);
  const hist = (await page.$$eval('.cc-history li', (ls) => ls.map((l) => l.textContent))).slice(n0);
  ok(hist.some((l) => /-P\d+ has no part/.test(l)) && hist.some((l) => /Catalog line Z-1: no device uses it/.test(l)), '5: the check lists a device with no part and notes the line no device uses', hist.join(' | '));
  await page.keyboard.press('Escape'); await idle();
  await shot('c3-after');

  ok(!problems.length, 'no console errors', problems.slice(0, 5).join(' | '));
} catch (err) {
  fail++;
  console.log('  FAIL stopped: ' + (err?.stack || err));
  await shot('99-error').catch(() => {});
  console.log('  command history: ' + (await page.$$eval('.cc-history li', (ls) => ls.slice(-8).map((l) => l.textContent)).catch(() => []).then((a) => a.join(' | '))));
  console.log('  prompt: ' + (await page.evaluate(() => document.querySelector('.cc-prompt, [data-cmd-prompt], label[for=cc-cmd]')?.textContent || '').catch(() => '')));
} finally {
  await browser.close();
  down();
}
console.log('\n' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
