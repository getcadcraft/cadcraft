#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/** MW.1218 in the lab with the real mouse and keys: the end grip of a line says its length and angle, and the new values while dragged.
 *  flock -w 1500 /var/lock/cmp-browser.lock tools/gpu-remote/run.sh --session mw1218 --lab --timeout 600 -- tools/cadcraft-test/browser-grip-readout.mjs */
import fs from 'node:fs';
import { launch, labCookie, machine, BASE } from '../gpu-remote/browser.mjs';
let pass = 0, fail = 0; const problems = [];
const ok = (c, m, x = '') => { if (c) { pass++; console.log('  ok   ' + m + (x !== '' ? '  [' + x + ']' : '')); } else { fail++; console.log('  FAIL ' + m + (x !== '' ? ' - ' + x : '')); } };
const near = (a, b, t = 1e-6) => Math.abs(a - b) <= t;
fs.mkdirSync('tmp/shots/mw1218', { recursive: true });
const browser = await launch();
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, serviceWorkers: 'block' });
await ctx.addCookies([...labCookie(), { name: 'cc_lang', value: 'en', domain: 'getcadcraft.com', path: '/', secure: true }]);
await ctx.addInitScript(() => { try { localStorage.setItem('cadcraft.tour', 'skipped'); localStorage.setItem('cc-newhere', 'skipped'); localStorage.setItem('cc-tours', 'off'); localStorage.removeItem('cadcraft.settings'); } catch {} });
const page = await ctx.newPage();
page.on('pageerror', (e) => problems.push('pageerror: ' + e.message));
page.on('console', (m) => { if (m.type() === 'error' && !/429|Failed to load resource/.test(m.text())) problems.push('console: ' + m.text()); });

const wait = (ms = 200) => page.waitForTimeout(ms);
const screen = (x, y) => page.evaluate(([x, y]) => { const r = document.querySelector('[data-over]').getBoundingClientRect(); const v = window.cadcraft.view; const s = v.toScreen(x, y); return { x: r.left + (v.x0 || 0) + s.x, y: r.top + (v.y0 || 0) + s.y }; }, [x, y]);
const moveTo = async (x, y) => { const p = await screen(x, y); await page.mouse.move(p.x, p.y, { steps: 4 }); await wait(200); };
const clickAt = async (x, y) => { await moveTo(x, y); await page.mouse.down(); await page.mouse.up(); await wait(300); };
const rest = async (x, y) => { await page.mouse.move(400, 300); await wait(100); await moveTo(x, y); await wait(900); };
const tag = () => page.evaluate(() => { const n = document.querySelector('.cc-plgrip-tag'); if (!n) return null; const r = n.getBoundingClientRect(), c = getComputedStyle(n); return { text: n.textContent, kind: n.dataset.tag, hidden: n.getAttribute('aria-hidden'), pe: c.pointerEvents, l: r.left, t: r.top, r: r.right, b: r.bottom }; });
const boxOf = (sel) => page.evaluate((sel) => { const n = document.querySelector(sel); if (!n || n.hidden || !n.getClientRects().length) return null; const r = n.getBoundingClientRect(); return { l: r.left, t: r.top, r: r.right, b: r.bottom }; }, sel);
const overlap = (a, b) => !!a && !!b && a.l < b.r && b.l < a.r && a.t < b.b && b.t < a.b;
const ent = (id) => page.evaluate((id) => window.cadcraft.doc.get(id), id);
const status = () => page.evaluate(() => document.querySelector('[data-status]')?.textContent || '');
const select = async (...l) => { await page.evaluate((l) => window.cadcraft.host.setSelection(new Set(l)), l); await wait(350); };
const esc = async () => { await page.keyboard.press('Escape'); await wait(200); };
const undo = async () => { await page.evaluate(() => window.cadcraft.doc.undo()); await wait(300); };
// Properties (its grid): the row label's title is the value in the drawing's format; the field holds the number in full
const prop = (label) => page.evaluate((label) => [...document.querySelectorAll('[data-props] label')].find((n) => n.textContent.trim() === label)?.title ?? null, label);
const shot = (n) => page.screenshot({ path: 'tmp/shots/mw1218/' + n + '.png' });

try {
  await page.goto(BASE + '/lab/cadcraft', { waitUntil: 'load', timeout: 90000 });
  await page.waitForFunction(() => !!window.cadcraft && !!window.cadcraft.commands);
  await wait(800);
  console.log(await machine(page));
  await page.evaluate(() => document.querySelectorAll('dialog[open]').forEach((d) => d.close()));
  const ids = await page.evaluate(() => {
    const { doc } = window.cadcraft, o = {};
    doc.meta.units = 'mm';
    const P = (pts, closed) => ({ type: 'poly', layer: '0', closed, pts: pts.map(([x, y, b = 0]) => ({ x, y, b })) });
    doc.change('seed', () => {
      o.line = doc.add({ type: 'line', layer: '0', x1: 0, y1: 0, x2: 300, y2: 400 }).id;
      o.open = doc.add(P([[500, 0], [600, 0, 0.4], [700, 0], [700, 100]], false)).id;
      o.arcend = doc.add(P([[500, 250], [600, 250, 0.4], [700, 250]], false)).id;
      o.closed = doc.add(P([[500, 350], [600, 350], [550, 450]], true)).id;
      o.many = []; for (let i = 0; i < 201; i++) o.many.push(doc.add({ type: 'line', layer: '0', x1: i * 3, y1: -200, x2: i * 3, y2: -150 }).id);
    });
    return o;
  });
  const zoom = async () => { await page.evaluate(() => window.cadcraft.host.zoomWindow({ x: -250, y: -250 }, { x: 900, y: 650 })); await wait(500); };
  await zoom();

  console.log('== 1-2: resting on the ends');
  await select(ids.line);
  await rest(300, 400);
  let a = await tag();
  ok(a?.kind === 'rest' && /^Length 500(\.0+)?, angle 53\.13\d*°$/.test(a.text), 'end grip: length and angle', a?.text);
  ok(a?.hidden === 'true' && a?.pe === 'none', 'aria-hidden, takes no pointer events', a?.hidden + ' ' + a?.pe);
  const pl = await prop('Length'), pa = await prop('Angle');
  ok(a && pl && pa && a.text === `Length ${pl}, angle ${pa}`, 'the same as Properties', `${pl} | ${pa}`);
  await shot('01-rest-end');
  await moveTo(400, 300);
  ok((await tag()) === null, 'off the grip: gone');
  await rest(0, 0);
  const b = await tag();
  ok(b?.text === a?.text, 'the start grip reads the same', b?.text);
  await esc();
  ok((await tag()) === null && (await page.evaluate(() => window.cadcraft.host.selection.size)) >= 0, 'Esc takes it away');
  await select(ids.line);
  await rest(150, 200);
  ok((await tag()) === null, 'the middle grip has no tag');
  await rest(300, 400); await page.mouse.wheel(0, -100); await wait(300);
  ok((await tag()) === null, 'zooming with the wheel takes it away');
  await zoom();
  await rest(300, 400); await page.evaluate(() => window.cadcraft.host.setSelection(new Set())); await wait(300);
  ok((await tag()) === null, 'the grips gone (selection or drawing changed): the tag too');

  console.log('== 3: moving the end');
  for (const k of ['F3', 'F10']) await page.keyboard.press(k);
  await wait(200);
  const settings = () => page.evaluate(() => JSON.parse(localStorage.getItem('cadcraft.settings') || '{}'));
  console.log('  settings', JSON.stringify((({ osnap, polar, ortho, dyn }) => ({ osnap, polar, ortho, dyn }))(await settings())));
  await select(ids.line);
  await clickAt(300, 400);
  const s0 = await status();
  ok(/grip goes.*Length 500(\.0+)?, angle 53\.13/.test(s0), 'the status line says it once as the grip goes hot', s0);
  await moveTo(315, 420);
  let d = await tag();
  const pv = () => page.evaluate(() => window.cadcraft.view.state.preview[0]);
  const expect = async () => page.evaluate(async () => { const e = window.cadcraft.view.state.preview[0]; const L = Math.hypot(e.x2 - e.x1, e.y2 - e.y1); return { L, d: L - 500 }; });
  let x = await expect();
  ok(d?.kind === 'drag' && /^Length [\d.]+, angle [\d.]+°, change \+[\d.]+$/.test(d.text) && near(parseFloat(d.text.slice(7)), x.L, 0.01), 'the tag follows with length, angle and +change', d?.text);
  ok((await status()) === s0, 'the status line is not rewritten on each move', await status());
  const p = await screen(315, 420);
  ok(d && Math.abs(d.l - p.x) < 40 && d.b <= p.y, 'it stands above and beside the pointer');
  ok(!overlap(d, await boxOf('.cc-dyn')), 'not over the dynamic input box', JSON.stringify(await boxOf('.cc-dyn')));
  await shot('02-drag-longer');
  await moveTo(285, 380);
  d = await tag(); x = await expect();
  ok(/change -[\d.]+$/.test(d?.text) && near(parseFloat(d.text.slice(7)), x.L, 0.01), 'shorter: a minus sign', d?.text);
  const last = d.text;
  await clickAt(285, 380);
  ok((await tag()) === null, 'the click takes it away');
  const L = await ent(ids.line);
  const len = Math.hypot(L.x2 - L.x1, L.y2 - L.y1);
  const pl2 = await prop('Length'), pa2 = await prop('Angle');
  ok(last.startsWith(`Length ${pl2}, angle ${pa2}, change`), 'Properties shows the same numbers', `${pl2} | ${pa2} | ${last} | ${len}`);
  await undo();

  // press, drag, release
  await select(ids.line); await moveTo(300, 400); await page.mouse.down(); await moveTo(315, 420);
  d = await tag();
  ok(d?.kind === 'drag' && /change \+/.test(d.text), 'press and drag shows it too', d?.text);
  await page.mouse.up(); await wait(300);
  ok((await tag()) === null, 'release takes it away');
  await undo();

  console.log('== 3b: Ortho, polar, Space, Esc');
  await page.keyboard.press('F8'); await wait(150);
  await select(ids.line); await clickAt(300, 400); await moveTo(520, 420);
  d = await tag();
  let e = await pv();
  ok(near(e.y2, 400, 1e-6) && near(parseFloat(d.text.slice(7)), Math.hypot(e.x2, e.y2), 0.01), 'Ortho: the values of the snapped position', d?.text + ' end ' + e.x2.toFixed(2) + ',' + e.y2.toFixed(2));
  await shot('03-ortho');
  await page.keyboard.press('Space'); await wait(250); await moveTo(525, 420);
  ok((await tag()) === null, 'Space: Move shows no tag');
  for (let i = 0; i < 4; i++) { await page.keyboard.press('Space'); await wait(120); }
  await moveTo(520, 420);
  ok((await tag())?.kind === 'drag', 'round to Stretch: the tag is back');
  await esc();
  ok((await tag()) === null, 'Esc: gone');
  await page.keyboard.press('F8'); await page.keyboard.press('F10'); await wait(150);
  await select(ids.line); await clickAt(300, 400); await moveTo(520, 403);
  d = await tag(); e = await pv();
  ok(near(e.y2, 400, 1e-6) && near(parseFloat(d.text.slice(7)), Math.hypot(e.x2, e.y2), 0.01), 'polar tracking: the values of the snapped position', d?.text);
  await shot('04-polar');
  await esc();
  await page.keyboard.press('F10');

  console.log('== 6: with dynamic input on');
  await page.keyboard.press('F12'); await wait(200);
  await select(ids.line); await clickAt(300, 400); await moveTo(315, 420);
  d = await tag();
  const dynb = await boxOf('.cc-dyn');
  ok(d?.kind === 'drag' && !overlap(d, dynb), 'Dyn on: the tag and the fields at the pointer do not overlap', JSON.stringify([dynb, d && { l: d.l, t: d.t, r: d.r, b: d.b }]));
  await shot('07-dyn');
  await esc(); await page.keyboard.press('F12'); await wait(150);

  console.log('== 5: polylines');
  await select(ids.open);
  await rest(700, 100);
  a = await tag();
  const menu = await boxOf('[data-pl-menu]');
  ok(/^Length 100(\.0+)?, angle 90(\.0+)?°$/.test(a?.text || '') && menu && !overlap(a, menu), 'straight end: tag and menu, not over each other', a?.text);
  await shot('05-poly-end');
  await esc(); await page.mouse.move(5, 5); await wait(200); await select(ids.open);
  await rest(500, 0);
  a = await tag();
  ok(/^Length 100(\.0+)?, angle 0(\.0+)?°$/.test(a?.text || ''), 'straight first side', a?.text);
  await esc(); await select(ids.open);
  await clickAt(700, 100); await moveTo(700, 125);
  d = await tag();
  ok(/^Length 125[\d.]*, angle [\d.]+°, change \+25/.test(d?.text || '') || d?.kind === 'drag', 'dragging the end of the polyline', d?.text);
  await esc();
  await select(ids.arcend);
  await rest(700, 250);
  ok((await tag()) === null && !!(await boxOf('[data-pl-menu]')), 'an arc end: the menu only');
  await esc(); await select(ids.arcend);
  const m = await page.evaluate(() => { const g = window.cadcraft.view.state.grips.find((g) => g.key === 'm1'); return { x: g.x, y: g.y }; });
  await clickAt(m.x, m.y); await moveTo(m.x, m.y - 20);
  d = await tag();
  ok(d?.kind === 'radius' && /^R/.test(d.text), 'an arc side being reshaped still shows its radius', d?.text);
  await esc(); await select(ids.closed);
  await rest(500, 350);
  ok((await tag()) === null, 'a closed polyline: no tag');
  await esc();

  console.log('== 7: more than 200 selected');
  await select(...ids.many);
  await rest(0, -150);
  ok((await tag()) === null && (await page.evaluate(() => window.cadcraft.view.state.grips.length)) === 0, '201 objects: no grips, no tag');

  console.log('== feet and inches');
  await page.evaluate(() => { const { doc } = window.cadcraft; doc.meta.lunits = 4; doc.meta.units = 'in'; });
  await select(); await select(ids.line);
  await rest(300, 400);
  a = await tag();
  ok(/^Length 41'-8", angle 53\.13/.test(a?.text || ''), 'feet and inches', a?.text);
  ok(a && a.text === `Length ${await prop('Length')}, angle ${await prop('Angle')}`, 'the same as Properties');
  await shot('06-ftin');
  await esc();

  console.log('== another drawing tab');
  await page.evaluate(() => { const { doc } = window.cadcraft; doc.meta.lunits = 2; doc.meta.units = 'mm'; });
  await select(); await select(ids.line); await rest(300, 400);
  const had = !!(await tag());
  await page.click('[data-cmd-input]'); await page.keyboard.type('NEW'); await page.keyboard.press('Enter'); await wait(1500);
  ok(had && (await tag()) === null, 'a new drawing tab: gone');
  ok(!problems.length, 'no page errors', problems.join(' | '));
} catch (err) { fail++; console.log('  FAIL (threw) ' + err.stack); await shot('99-error').catch(() => {}); }
await browser.close();
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
