#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/** MW.1215 in the lab app: CLOSEALL — the one question, Cancel, close all without saving, ask for each, no question without changes,
 *  the menu entries and their disabled rule, during a running command, and no recovery copy left behind.
 *  flock -w 1500 /var/lock/cmp-browser.lock tools/gpu-remote/run.sh --session mw1215 --lab --timeout 600 -- tools/cadcraft-test/browser-closeall.mjs */
import fs from 'node:fs';
import path from 'node:path';
import { launch, labCookie, BASE } from '../gpu-remote/browser.mjs';

let pass = 0, fail = 0;
const ok = (c, m, extra = '') => { if (c) { pass++; console.log('  ok   ' + m); } else { fail++; console.log('  FAIL ' + m + (extra ? ' - ' + extra : '')); } };
const SHOTS = path.resolve('tmp/shots/mw1215'); fs.mkdirSync(SHOTS, { recursive: true });
const problems = [];
const browser = await launch();
try {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, serviceWorkers: 'block' });
  await ctx.addCookies(labCookie());
  await ctx.addInitScript(() => { try { localStorage.setItem('cadcraft.tour', 'skipped'); localStorage.setItem('cc-newhere', 'skipped'); localStorage.setItem('cc-tours', 'off'); localStorage.setItem('cc-fit', 'never'); localStorage.removeItem('cadcraft.cmdline'); } catch {} });
  const page = await ctx.newPage();
  page.on('console', (m) => { if (m.type() === 'error') problems.push('console: ' + m.text()); });
  page.on('pageerror', (e) => problems.push('pageerror: ' + e.message));
  const load = async () => {
    await page.goto(BASE + '/lab/cadcraft', { waitUntil: 'load' });
    await page.waitForFunction(() => !!window.cadcraft?.commands && !!window.cadcraft.host.tabs, null, { timeout: 90000 });
    await page.waitForTimeout(1500);
  };
  await load();
  await page.evaluate(() => document.querySelectorAll('dialog[open]').forEach((d) => d.close()));
  const cc = (fn, arg) => page.evaluate(fn, arg);
  const wait = (ms = 250) => page.waitForTimeout(ms);
  const key = async (k) => { await page.keyboard.press(k); await wait(150); };
  const type = async (s) => { await page.click('[data-cmd-input]'); await page.keyboard.type(s); await key('Enter'); };
  const state = () => cc(() => { const k = window.cadcraft.host.tabs; return { active: k.docOf(k.active).meta.name, tabs: k.list.map((r) => { const d = k.docOf(r.id); return d.meta.name + ':' + d.count() + (d.dirty ? '*' : ''); }).join(' ') }; });
  const history = () => cc(() => document.querySelector('.cc-history')?.textContent || '');
  const dialog = () => cc(() => { const d = document.querySelector('dialog.cc-ask[open]'); return d ? { title: d.querySelector('h2').textContent, text: d.querySelector('.cc-ask-text').textContent, buttons: [...d.querySelectorAll('button[data-key]')].map((b) => b.textContent) } : null; });
  const press = async (k) => { await page.click(`dialog.cc-ask[open] button[data-key="${k}"]`); await wait(400); };
  const line = async () => { await cc(() => { const d = window.cadcraft.doc; d.change('line', () => d.add({ type: 'line', x1: 0, y1: 0, x2: 50, y2: 50, layer: '0' })); }); await wait(200); };
  const three = async (dirty) => {   // three tabs; a line in each drawing whose place (0..2) is listed
    await type('NEW'); await wait(400);
    // a new drawing is used in place while untouched, so the tabs are made through the strip's own call
    await cc(async () => { const k = window.cadcraft.host.tabs; while (k.list.length < 3) await k.add(); });
    for (const i of dirty) { await cc(async (i) => { const k = window.cadcraft.host.tabs; await k.switchTo(k.list[i].id); }, i); await wait(); await line(); }
    await wait(300);
  };

  // 1: Cancel
  await three([1]);
  const s1 = await state();
  await type('CLOSEALL'); await wait(300);
  let d = await dialog();
  ok(d && d.title === 'Unsaved changes' && d.text.startsWith(s1.tabs.split(' ')[1].split(':')[0] + ':'), 'one question naming the second drawing', JSON.stringify([d, s1]));
  ok(d && d.buttons.join('|') === 'Cancel|Close all without saving|Ask for each', 'its three buttons', d?.buttons.join('|'));
  await page.screenshot({ path: path.join(SHOTS, '1-question.png') });
  await press('cancel');
  ok(!(await dialog()) && (await state()).tabs === s1.tabs, 'Cancel: three tabs, nothing changed', JSON.stringify(await state()));

  // 2: close all without saving (wait first so the autosave copy exists)
  await wait(4000);
  await type('CLOSEALL'); await wait(300); await press('discard');
  let s = await state();
  ok(s.tabs === 'Drawing1:0', 'one empty drawing is left', s.tabs);
  ok((await history()).includes('Closed 3 drawings.'), 'the history says 3 were closed', (await history()).slice(-200));
  await wait(4000);   // the autosave sweep drops the copies
  await load(); await wait(2500);
  ok(await cc(() => !document.querySelector('[data-autosave-recover]')), 'after a reload nothing is offered for recovery');
  await cc(() => document.querySelectorAll('dialog[open]').forEach((d) => d.close()));

  // 3: ask for each; Save a copy first on the first, Cancel on the second
  await three([0, 2]);
  const names = (await state()).tabs.split(' ').map((x) => x.split(':')[0]);
  await cc(async () => { const k = window.cadcraft.host.tabs; await k.switchTo(k.list[1].id); });
  await type('CLOSEALL'); await wait(300);
  await press('each');
  d = await dialog(); s = await state();
  ok(d && d.text.startsWith(names[0] + ' has changes') && s.active === names[0], 'the first changed drawing is shown behind its question', JSON.stringify([d, s]));
  ok(await cc(() => document.querySelector('.cc-doctab[aria-selected="true"] .cc-doctab-name')?.textContent) === names[0], 'its tab is the selected one');
  await page.screenshot({ path: path.join(SHOTS, '3-each-first.png') });
  await press('discard');
  d = await dialog(); s = await state();
  ok(d && d.text.startsWith(names[2] + ' has changes') && s.active === names[2], 'then the next changed one', JSON.stringify([d, s]));
  await press('cancel');
  s = await state();
  ok(s.tabs === `${names[1]}:0 ${names[2]}:1*`, 'Cancel keeps that drawing and those not yet closed', s.tabs);
  ok((await history()).includes('Drawings closed: 1. 2 drawings stayed open.'), 'the history says how many closed and stayed', (await history()).slice(-200));
  // Save a copy first goes on to the end
  await cc(async () => { const k = window.cadcraft.host.tabs; while (k.list.length < 3) await k.add(); });
  const dl = page.waitForEvent('download', { timeout: 30000 }).catch(() => null);
  await cc(() => { window.showSaveFilePicker = undefined; });
  await type('CLOSEALL'); await wait(300); await press('each'); await press('save');
  const got = await dl; await wait(1500);
  s = await state();
  ok(!!got && s.tabs === 'Drawing1:0' && !(await dialog()), 'Save a copy first saves and goes on', JSON.stringify([got?.suggestedFilename(), s]));
  ok((await history()).includes('Closed 3 drawings.'), 'and counts them', (await history()).slice(-200));

  // 4: no changes, no question
  await cc(async () => { const k = window.cadcraft.host.tabs; while (k.list.length < 3) await k.add(); });
  await type('CLOSEALL'); await wait(500);
  ok(!(await dialog()) && (await state()).tabs === 'Drawing1:0', 'no changes: asks nothing', (await state()).tabs);
  const runs = async () => (await history()).split('Command: CLOSEALL').length;
  const before = await runs(); await page.click('[data-cmd-input]'); await key('Enter'); await key('Escape'); await page.click('[data-cmd-input]'); await key('Space'); await key('Escape');
  ok((await runs()) === before, 'Enter and Space do not repeat it', (await history()).slice(-200));

  // 6: while LINE asks for a point
  await cc(async () => { const k = window.cadcraft.host.tabs; while (k.list.length < 3) await k.add(); });
  await type('LINE'); await type('CLOSE');
  const closeSaid = (await history()).slice(-60);
  await type('CLOSEALL'); await wait(600);
  ok(closeSaid.includes('required') && !(await dialog()) && (await state()).tabs.split(' ').length === 3, 'typed at a point prompt it is read as CLOSE is there', closeSaid);
  ok(await cc(() => document.querySelector('.cc-tools [data-cmd="CLOSEALL"]') !== null), 'entry present');
  await cc(() => document.querySelector('.cc-tools [data-cmd="CLOSEALL"]').click()); await wait(600);   // the menu entry, while LINE still asks
  d = await dialog(); if (d) await press('discard');
  ok((await state()).tabs === 'Drawing1:0' && (await history()).includes('*Cancel*'), 'run from the menu while LINE asks: LINE ends first, then the drawings close', JSON.stringify([await state(), (await history()).slice(-200)]));

  // 5: the View, More entry, its disabled rule, autocomplete and ?
  const btn = () => cc(() => ({ all: document.querySelector('.cc-tools [data-cmd="CLOSEALL"]')?.disabled, one: document.querySelector('.cc-tools [data-cmd="CLOSE"]')?.disabled }));
  let b = await btn();
  ok(b.all === true && b.one === true, 'disabled, as Close, with one untouched drawing', JSON.stringify(b));
  await line();
  b = await btn();
  ok(b.all === false && b.one === false, 'enabled once there is work', JSON.stringify(b));
  const menuSel = await cc(() => document.querySelector('.cc-tools [data-cmd="CLOSEALL"]').closest('details')?.dataset.groupMenu);
  await page.click(`[data-group-menu="${menuSel}"] > summary`).catch(() => {}); await wait(300);
  const seen = await page.isVisible('.cc-tools [data-cmd="CLOSEALL"]');
  console.log('  View More entry visible:', seen, menuSel);
  await page.screenshot({ path: path.join(SHOTS, '5-view-more.png') });
  if (seen) await page.click('.cc-tools [data-cmd="CLOSEALL"]'); else await cc(() => document.querySelector('.cc-tools [data-cmd="CLOSEALL"]').click());
  await wait(400);
  ok(!!(await dialog()), 'the View, More entry asks the question');
  if (await dialog()) await press('discard');
  await page.click('[data-cmd-input]'); await page.keyboard.type('CLOSEA'); await wait(600);
  const ac = await cc(() => [...document.querySelectorAll('body *')].filter((x) => !x.children.length && x.getClientRects().length && !x.closest('.cc-history') && x.textContent.includes('CLOSEALL')).map((x) => x.textContent + ' <' + x.parentElement.className + '>').join(' | '));
  ok(ac.includes('CLOSEALL'), 'autocomplete offers it', ac.slice(0, 200));
  await key('Escape'); await cc(() => { const i = document.querySelector('[data-cmd-input]'); i.value = ''; });
  await type('?'); await wait(500);
  ok((await history()).includes('CLOSEALL — Close every open drawing'), 'the ? list has it');

  // the menu layouts, each in a fresh browser profile with no saved workspace (the test account's own may be another layout)
  for (const style of ['cadcraft', 'ribbon', 'drafting']) {
    const c2 = await browser.newContext({ viewport: { width: 1600, height: 900 }, serviceWorkers: 'block' });
    await c2.addCookies(labCookie());
    await c2.addInitScript((s) => { try { localStorage.setItem('cadcraft.tour', 'skipped'); localStorage.setItem('cc-newhere', 'skipped'); localStorage.setItem('cc-tours', 'off'); localStorage.setItem('cadcraft.input', JSON.stringify({ style: s })); localStorage.removeItem('cc-workspace'); } catch {} }, style);
    const p = await c2.newPage();
    p.on('pageerror', (e) => problems.push('pageerror: ' + e.message));
    await p.goto(BASE + '/lab/cadcraft', { waitUntil: 'load' });
    await p.waitForFunction(() => !!window.cadcraft?.commands && !!window.ccInput, null, { timeout: 90000 });
    await p.waitForTimeout(1500);
    await p.evaluate(() => { document.querySelectorAll('dialog[open]').forEach((d) => d.close()); });
    const was = await p.evaluate(() => window.ccShellWorkspace?.get?.() || null);   // the account's saved layout: put back below
    await p.evaluate((s) => window.ccShellWorkspace?.set(s === 'cadcraft' ? 'standard' : 'docked'), style); await p.waitForTimeout(1500);
    await p.evaluate((s) => window.ccInput.setStyle(s), style); await p.waitForTimeout(1500);
    console.log(`  ${style}: layout was ${was}, now`, await p.evaluate(() => window.ccShellWorkspace?.get?.()));
    await p.evaluate(() => { document.querySelectorAll('dialog[open]').forEach((d) => d.close()); const d = window.cadcraft.doc; d.change('line', () => d.add({ type: 'line', x1: 0, y1: 0, x2: 50, y2: 50, layer: '0' })); });
    await p.waitForTimeout(500);
    const vis = () => p.evaluate(() => [...document.querySelectorAll('button, [role="menuitem"], summary')].filter((n) => n.getClientRects().length && getComputedStyle(n).visibility !== 'hidden').map((n) => n.textContent.trim().replace(/\s+/g, ' ')).filter(Boolean));
    if (style === 'cadcraft') {
      const sum = p.locator('.cc-tools [data-group-menu="View"] > summary');
      const can = await sum.isVisible();
      if (can) { await sum.click(); await p.waitForTimeout(300); }
      const seen = await p.isVisible('.cc-tools [data-cmd="CLOSEALL"]');
      console.log(`  ${style}: View More summary visible ${can}, entry visible ${seen}`);
      await p.screenshot({ path: path.join(SHOTS, '5-' + style + '.png') });
      if (seen) { await p.click('.cc-tools [data-cmd="CLOSEALL"]'); await p.waitForTimeout(500); ok(!!(await p.$('dialog.cc-ask[open]')), 'View, More, Close all asks the question'); }
    } else {
      const file = p.locator('button, summary, [role="menuitem"]').filter({ hasText: /^\s*File\s*$/ }).first();
      if (await file.isVisible().catch(() => false)) await file.click();
      await p.waitForTimeout(700);
      const items = await vis();
      const at = items.findIndex((x) => x.startsWith('Close the drawing'));
      console.log(`  ${style}:`, JSON.stringify(items.filter((x) => /Close|Save|Open|Plot|^File/.test(x))));
      await p.screenshot({ path: path.join(SHOTS, '5-' + style + '.png') });
      ok(at >= 0 && items.slice(at + 1, at + 2).some((x) => x.startsWith('Close all drawings')), style + ' File menu: Close all under Close');
    }
    if (was) { await p.evaluate((w) => { window.ccInput.setStyle('cadcraft'); window.ccShellWorkspace?.set(w); }, was); await p.waitForTimeout(3000); }
    await c2.close();
  }
} catch (e) { fail++; console.log('  FAIL run: ' + (e.stack || e)); }
await browser.close();
const real = problems.filter((p) => !/429|favicon|ERR_|Failed to load resource/.test(p));
ok(real.length === 0, 'no page errors', real.slice(0, 5).join(' | '));
console.log(`\nbrowser-closeall: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
