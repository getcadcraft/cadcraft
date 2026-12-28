#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/** WORKSPACE / WSSAVE on the lab page.
 *  tools/gpu-remote/run.sh --session mw1323 --lab --timeout 600 -- tools/cadcraft-test/browser-workspace-cmd.mjs */
import fs from 'node:fs';
import { launch, labCookie, machine, BASE } from '../gpu-remote/browser.mjs';
let pass = 0, fail = 0; const problems = [];
const ok = (c, m, x = '') => { if (c) { pass++; console.log('  ok   ' + m); } else { fail++; console.log('  FAIL ' + m + (x ? ' - ' + x : '')); } };
const SHOTS = 'tmp/shots/mw1323';   // MW.1678's checks are at the end
fs.mkdirSync(SHOTS, { recursive: true });
const browser = await launch();
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, serviceWorkers: 'block' });
await ctx.addCookies(labCookie());
await ctx.addInitScript(() => { try {
  for (const [k, v] of [['cadcraft.tour', 'skipped'], ['cc-newhere', 'skipped'], ['cc-tours', 'off'], ['cc-autofocus', 'off'], ['cc-fit', 'never']]) localStorage.setItem(k, v);
  if (!localStorage.getItem('mw1323-set')) { localStorage.setItem('mw1323-set', '1'); localStorage.setItem('cc-workspace', 'rail'); }
} catch {} });
const p = await ctx.newPage();
p.on('console', (m) => { if (m.type() === 'error' && !/status of 429/.test(m.text())) problems.push('console: ' + m.text()); });
p.on('pageerror', (e) => problems.push('pageerror: ' + e.message));
const wait = (ms = 350) => p.waitForTimeout(ms);
const ready = async () => {
  await p.waitForFunction(() => !!window.cadcraft?.commands && !!window.ccWorkspaceEngine, null, { timeout: 90000 });
  await wait(2000);
  await p.evaluate(() => document.querySelectorAll('dialog[open]').forEach((d) => d.close()));
};
const type = async (line) => { await p.click('[data-cmd-input]'); await p.keyboard.type(line); await p.keyboard.press('Enter'); await wait(700); };
const esc = async () => { await p.keyboard.press('Escape'); await p.keyboard.press('Escape'); await wait(200); };
const hist = () => p.evaluate(() => [...document.querySelectorAll('.cc-history')].map((h) => h.innerText).join('\n').slice(-900));
const prompt = () => p.evaluate(() => (document.querySelector('[data-cmd-input]')?.closest('.cc-cmdline, .cc-cmd, form, div')?.parentElement?.innerText || '').slice(-200));
/** Settings › Global › Layout: what it lists and which is chosen (opened, read, closed). */
const sw = async () => {
  await p.evaluate(() => document.querySelector('[data-settings-open]').click());
  await wait(1200);
  const r = await p.evaluate(() => { const rows = [...document.querySelectorAll('input[name="workspace"]')].map((i) => ({ key: i.value, checked: i.checked, name: (i.closest('label')?.querySelector('.shell-ws-name')?.textContent || i.closest('label')?.textContent || '').replace(/\s*\([^)]*\)\s*$/, '').trim() })); const c = rows.find((x) => x.checked); return { now: c?.name, key: c?.key, all: rows.map((x) => x.name), keys: rows.map((x) => x.key) }; });
  await p.evaluate(() => document.querySelectorAll('dialog[open]').forEach((d) => d.close()));
  await wait(300);
  return r;
};
const layout = () => p.evaluate(() => window.ccWorkspaceEngine.layout);
/** Where the layout in use puts its tool rail, and where it is on screen. */
const palettesAt = () => p.evaluate(() => { const place = window.ccWorkspaceEngine.editor.derive()?.blocks.find((b) => b.block === 'toolrail')?.place;
  const n = document.querySelector('[data-ws-blk="toolrail"], .ws-toolrail') || document.querySelector(`[data-ws-region="${place}"]`); const r = n?.getBoundingClientRect(); return { place, x: r ? Math.round(r.x) : null, w: r ? Math.round(r.width) : 0 }; });
try {
  await p.goto(BASE + '/lab/cadcraft', { waitUntil: 'load', timeout: 90000 });
  await ready();
  console.log(await machine(p));
  // the lab account keeps settings and saved layouts between runs: start from none
  await p.evaluate(() => { localStorage.removeItem('cc-workspace-files'); window.ccShellWorkspace.set('rail');
    for (const k of Object.keys(localStorage)) if (/^cadcraft\./.test(k)) { try { const o = JSON.parse(localStorage.getItem(k)); if (o && typeof o === 'object' && 'wsSwitch' in o) { o.wsSwitch = 'off'; localStorage.setItem(k, JSON.stringify(o)); } } catch (e) { /* not this one */ } } });
  await p.reload({ waitUntil: 'load' }); await ready();
  await p.evaluate(() => document.querySelector('[data-settings-open]').click()); await wait(1200);
  await p.evaluate(() => { document.querySelector('input[name="ccWsSwitch"][value="off"]').click(); document.querySelectorAll('dialog[open]').forEach((d) => d.close()); }); await wait(600);
  let s = await sw();
  ok(s.key === 'rail' && await layout() === 'rail', 'starts in Rail, chosen in Settings', JSON.stringify(s));
  const offered = await p.evaluate(() => window.ccWorkspaceEngine.layouts().filter((l) => l.ok).map((l) => l.name));

  const only = !!process.env.MW1678_ONLY;   // the whole file is over five minutes on a loaded server: the older checks can be left out
  if (only) { await type('WSSAVE'); await type('Site work'); await wait(1200); }
  else {
  // 1
  await type('WORKSPACE');
  let h = await hist();
  ok(offered.every((n) => h.includes(n)) && h.includes('Rail (in use)'), 'lists the layouts, the one in use marked', h);
  console.log('--- history\n' + h + '\n--- prompt: ' + await prompt());
  await p.screenshot({ path: SHOTS + '/list.png' });
  await type('pro');
  h = await hist(); ok(/fits more than one/.test(h), 'a start that fits several says so', h.slice(-250));
  await type('zzz');
  h = await hist(); ok(/No layout begins with zzz/.test(h), 'none says so');
  await type('?');
  await type('ribbon and');
  h = await hist(); s = await sw();
  ok(await layout() === 'docked' && s.key === 'docked', 'a unique start switches; Settings shows it chosen', JSON.stringify([await layout(), s?.now, h.slice(-200)]));
  await type('WSCURRENT'); await type('rAiL');
  ok(await layout() === 'rail' && (await sw()).key === 'rail', 'WSCURRENT, capitals do not matter', await layout());
  await type('WORKSPACE'); await type('');
  ok(await layout() === 'rail', 'Enter alone leaves it');

  // 2: move a panel as Arrange mode does, then save
  const x0 = await palettesAt();
  const moved = await p.evaluate(() => window.ccWorkspaceEngine.editor.moveBlock('toolrail', 'stage-right'));
  await wait(1500);
  const x1 = await palettesAt();
  ok(moved && x1.place === 'stage-right' && x1.w > 0 && x1.x > x0.x, 'the tool rail moved to the right', JSON.stringify([moved, x0, x1, await layout()]));
  await type('WSSAVE'); await type('Site work');
  await wait(1200);
  s = await sw(); h = await hist();
  ok(await layout() === 'file:my-site-work' && s.key === 'file:my-site-work' && s.now === 'Site work' && /Layout saved as Site work/.test(h), 'saved, listed and in use', JSON.stringify([await layout(), s, h.slice(-150)]));
  ok(JSON.stringify(await palettesAt()) === JSON.stringify(x1), 'the saved layout keeps the moved tool rail', JSON.stringify([x1, await palettesAt()]));
  await p.screenshot({ path: SHOTS + '/saved.png' });
  await p.reload({ waitUntil: 'load' }); await ready();
  s = await sw();
  ok(await layout() === 'file:my-site-work' && s.key === 'file:my-site-work' && JSON.stringify(await palettesAt()) === JSON.stringify(x1), 'still there after a reload', JSON.stringify([await layout(), s.now, await palettesAt()]));

  // 3
  await type('WSSAVE'); await type('site work');
  const stored = () => p.evaluate(() => localStorage.getItem('cc-workspace-files'));
  const before = await stored();
  console.log('--- prompt: ' + await prompt());
  await type('N');
  h = await hist();
  ok(/Nothing changed/.test(h) && await stored() === before, 'No changes nothing', h.slice(-150));
  await type('WSSAVE'); await type('Site work'); await type('Y'); await wait(800);
  ok(Object.keys(JSON.parse(await stored())).length === Object.keys(JSON.parse(before)).length && await layout() === 'file:my-site-work', 'Yes replaces');
  const b2 = await stored();
  await type('WSSAVE'); await type('Rail');
  h = await hist();
  ok(/Rail comes with/.test(h) && await stored() === b2, 'a built-in name is refused', h.slice(-150));

  // 4
  await type('WORKSPACE'); await type('Rail');
  await type('(command "WORKSPACE" "Site work")'); await wait(3500);
  h = await hist();
  ok(await layout() === 'file:my-site-work' && (await sw()).key === 'file:my-site-work' && !/routine was stopped|Layout name or \[\?\]: *$/.test(h.slice(-200)), 'from LISP it switches, no further question, not stopped', h.slice(-250));
  await type('(progn (command "WORKSPACE" "Rail") (command "LINE" "0,0" "10,0" ""))'); await wait(3000);
  const lines = await p.evaluate(() => [...window.cadcraft.doc.model.values()].filter((e) => e.type === 'line').length);
  ok(await layout() === 'rail' && lines === 1, 'a routine carries on after the switch', JSON.stringify([await layout(), lines, (await hist()).slice(-300)]));

  // 6
  await esc(); await p.click('[data-cmd-input]'); await p.keyboard.type('WSC'); await wait(600);
  const body = await p.evaluate(() => document.body.innerText);
  ok(/WSCURRENT|WORKSPACE/.test(body), 'completion offers it');
  await p.screenshot({ path: SHOTS + '/completion.png' });
  await esc(); await p.keyboard.press('Control+a'); await p.keyboard.press('Backspace');
  await p.click('[data-cmd-input]'); await p.keyboard.type('WSS'); await wait(600);
  ok(/WSSAVE/.test(await p.evaluate(() => document.body.innerText)), 'completion offers WSSAVE');

  }

  // ---- MW.1678: the 3D layout and the layout switcher on the status bar ----
  await esc(); await p.keyboard.press('Control+a'); await p.keyboard.press('Backspace');
  const ribbonNow = () => p.evaluate(() => ({ tab: document.querySelector('.ws-ribbon-tabs [role="tab"][aria-selected="true"]')?.textContent || '', tools: document.querySelector('.ws-ribbon')?.innerText || '' }));
  const places = () => p.evaluate(() => ({ props: !!document.querySelector('.cc-left [data-props]'), layers: !!document.querySelector('.cc-right [data-layers-sec]') }));
  const foot = () => p.evaluate(() => { const b = document.querySelector('[data-ws-status]'), l = document.querySelector('[data-ws-layout-label]');
    return { btn: !!b && !b.hidden && b.getClientRects().length > 0, name: b?.querySelector('[data-ws-status-name]').textContent || '', label: l?.textContent || '', popup: l?.getAttribute('aria-haspopup') || '' }; });
  const menu = () => p.evaluate(() => { const m = document.querySelector('.cc-ws-switch-menu'); return m ? { items: [...m.querySelectorAll('button')].map((b) => b.textContent.replace('✓', '')), ticked: [...m.querySelectorAll('[aria-checked="true"]')].map((b) => b.textContent.replace('✓', '')), focus: (document.activeElement?.textContent || '').replace('✓', '') } : null; });
  const pick = async (name) => { await p.locator('.cc-ws-switch-menu button').filter({ hasText: new RegExp('^✓?' + name + '$') }).click(); await wait(1500); };
  const setting = async (v) => { await p.evaluate(() => document.querySelector('[data-settings-open]').click()); await wait(1200);
    const had = await p.evaluate((v) => { const r = document.querySelector('input[name="ccWsSwitch"][value="' + v + '"]'); if (!r) return false; r.click(); return true; }, v);
    await wait(300); await p.evaluate(() => document.querySelectorAll('dialog[open]').forEach((d) => d.close())); await wait(500); return had; };

  await type('WORKSPACE'); await type('PRO-cad1 Ribbon'); await wait(1000);
  ok((await ribbonNow()).tab !== '3D', 'the drafting layout starts on its own tab');
  await type('WORKSPACE 3D'); await wait(1500);
  if (await layout() !== 'three-d') { await type('3D'); await wait(1500); }
  let rb = await ribbonNow(), pl = await places();
  ok(await layout() === 'three-d' && rb.tab === '3D' && /Extrude/i.test(rb.tools), 'WORKSPACE 3D: the 3D tools are in front', JSON.stringify([await layout(), rb.tab, rb.tools.slice(0, 120)]));
  ok(pl.props && pl.layers, 'Properties on the left, Layers on the right', JSON.stringify(pl));
  await p.screenshot({ path: SHOTS + '/3d.png' });
  s = await sw();
  ok(s.all.includes('3D') && s.key === 'three-d', 'Settings lists 3D and has it chosen', JSON.stringify(s));
  await type('WORKSPACE'); await type('PRO-cad1 Ribbon'); await wait(1500);
  rb = await ribbonNow();
  ok(await layout() === 'pro-cad1' && rb.tab !== '3D', 'back to the drafting layout, its own tab', JSON.stringify([await layout(), rb.tab]));

  // setting off: as before
  let f = await foot();
  ok(!f.btn && !f.popup, 'setting off by default: no footer button, the name is as it was', JSON.stringify(f));
  const bar = () => p.locator('.ws-statusbar').screenshot();
  await esc(); await p.mouse.move(5, 300);
  const off1 = await bar();
  await p.evaluate(() => { window.__b = document.querySelector('[data-ws-status]'); window.__h = document.createComment('x'); window.__b.replaceWith(window.__h); }); await wait(400);
  const without = await bar();
  await p.evaluate(() => window.__h.replaceWith(window.__b));
  ok(off1.equals(without), 'status bar pixels are the same as without the button');
  await p.click('[data-ws-layout-label]'); await wait(1200);
  ok(await p.evaluate(() => !!document.querySelector('[data-app-settings][open]')) && !(await menu()), 'setting off: the name still opens Settings');
  await p.evaluate(() => document.querySelectorAll('dialog[open]').forEach((d) => d.close()));

  // setting on
  ok(await setting('on'), 'the setting is in Settings');
  f = await foot();
  ok(f.label === 'PRO-cad1 Ribbon' && f.popup === 'menu' && !f.btn, 'on: the layout bar name is the switcher, no second button', JSON.stringify(f));
  await p.focus('[data-ws-layout-label]'); await p.keyboard.press('Enter'); await wait(600);
  let m = await menu();
  ok(m && m.items.includes('3D') && m.items.includes('Site work') && m.items.includes('Save this layout...') && m.items.indexOf('3D') < m.items.indexOf('Site work') && m.ticked.join() === 'PRO-cad1 Ribbon' && m.focus === 'PRO-cad1 Ribbon', 'Enter opens the list: built-in, saved, save; the one in use ticked and focused', JSON.stringify(m));
  await p.screenshot({ path: SHOTS + '/switcher.png' });
  await p.keyboard.press('ArrowDown'); ok((await menu()).focus !== 'PRO-cad1 Ribbon', 'arrows move in the list');
  await p.keyboard.press('Escape'); await wait(300);
  ok(!(await menu()) && await p.evaluate(() => document.activeElement?.matches('[data-ws-layout-label]')), 'Escape closes, focus back on the name');
  await p.click('[data-ws-layout-label]'); await wait(400); await pick('3D');
  f = await foot();
  ok(await layout() === 'three-d' && f.label === '3D' && (await ribbonNow()).tab === '3D', 'picking 3D changes the screen and the name', JSON.stringify([await layout(), f]));
  await p.click('[data-ws-layout-label]'); await wait(400); await pick('Site work');
  ok(await layout() === 'file:my-site-work', 'a saved layout can be picked', await layout());
  await p.reload({ waitUntil: 'load' }); await ready();
  f = await foot();
  ok(await layout() === 'file:my-site-work' && (f.label === 'Site work' ? f.popup === 'menu' : f.btn && f.name === 'Site work'), 'layout and setting kept after a reload', JSON.stringify([await layout(), f]));
  // the classic footer
  await p.evaluate(() => window.ccShellWorkspace.set('standard')); await wait(1500);
  f = await foot();
  ok(f.btn && /classic/i.test(f.name), 'standard layout: the footer button shows its name', JSON.stringify([await layout(), f]));
  await p.screenshot({ path: SHOTS + '/footer.png' });
  await p.focus('[data-ws-status]'); await p.keyboard.press('Enter'); await wait(500);
  const aria = await p.evaluate(() => [document.querySelector('[data-ws-status]').getAttribute('aria-label'), document.querySelector('[data-ws-status]').getAttribute('aria-expanded')]);
  ok(!!(await menu()) && /^Layout: /.test(aria[0]) && aria[1] === 'true', 'the footer button opens with Enter and is read out', JSON.stringify(aria));
  await pick('3D'); await p.evaluate(() => window.ccShellWorkspace.set('standard')); await wait(1200);
  await p.click('[data-ws-status]'); await wait(400);
  const cm = await menu();
  ok(cm && /classic/i.test(cm.ticked.join()), 'the classic screen is in the list and ticked', JSON.stringify(cm?.ticked));
  await pick('Save this layout...'); await wait(500);
  console.log('--- after Save from the standard layout: ' + (await hist()).slice(-200));
  await esc();
  await p.click('[data-ws-status]'); await wait(400); await pick('3D');
  ok(await layout() === 'three-d', 'and picked from it');
  await p.click('[data-ws-layout-label]'); await wait(400); await p.locator('.cc-ws-switch-menu button').first().click(); await wait(1500);
  ok((await foot()).btn && /classic/i.test((await foot()).name), 'back to the classic screen from the list', JSON.stringify(await foot()));
  await p.click('[data-ws-status]'); await wait(400); await pick('3D');
  ok(await layout() === 'three-d' && (await foot()).label === '3D', 'from the footer button to 3D', await layout());
  await p.click('[data-ws-layout-label]'); await wait(400); await pick('Save this layout...'); await wait(800);
  await type('My 3D'); await wait(1500);
  ok(await layout() === 'file:my-my-3d' && (await foot()).label === 'My 3D', 'Save this layout... saves the screen', JSON.stringify([await layout(), await foot()]));
  await setting('off');
  f = await foot();
  ok(!f.btn && !f.popup, 'off again: as before', JSON.stringify(f));
} catch (e) { ok(false, 'run', e.stack); }
console.log(problems.join('\n'));
ok(!problems.length, 'no console errors');
console.log(`${pass} passed, ${fail} failed`);
await browser.close();
process.exit(fail ? 1 : 0);
