#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * browser-wrap-outline.mjs — MW.1287, WRAPOUTLINE in the real page: the shapes are typed, the outlines are read back from the drawing.
 *   tools/gpu-remote/run.sh --session mw1287 --lab --timeout 600 -- public_html/assets/apps/cadcraft/0.17/test/browser-wrap-outline.mjs
 */
import fs from 'node:fs';
import { launch, labCookie, machine, BASE } from '../../../../../../tools/gpu-remote/browser.mjs';

const browser = await launch();
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, serviceWorkers: 'block' });
await ctx.addCookies(labCookie());
await ctx.addInitScript(() => { try { localStorage.setItem('cadcraft.tour', 'skipped'); localStorage.setItem('cc-newhere', 'skipped'); localStorage.setItem('cc-autofocus', 'off'); } catch { /* private window */ } });
const page = await ctx.newPage();
page.setDefaultTimeout(30000);
const problems = [];
page.on('console', (m) => { if (m.type() === 'error' && !/429|Too Many/.test(m.text())) problems.push('console: ' + m.text()); });
page.on('response', (r) => { if (r.status() >= 400) console.log('  http ' + r.status() + ' ' + r.url()); });
page.on('pageerror', (e) => problems.push('pageerror: ' + e.message));

let pass = 0, fail = 0;
const ok = (c, m, x = '') => { if (c) { pass++; console.log('  ok   ' + m); } else { fail++; console.log('  FAIL ' + m + ' — ' + x); } };
const cc = (fn, arg) => page.evaluate(fn, arg);
const wait = (ms) => page.waitForTimeout(ms);
const type = async (...lines) => { for (const s of lines) { await page.click('[data-cmd-input]'); if (s) await page.keyboard.type(s); await page.keyboard.press('Enter'); await wait(200); } };
const lines = (n = 6) => cc((n) => [...document.querySelectorAll('[data-history] li')].map((l) => l.textContent).slice(-n), n);
const last = async () => (await lines(4)).join(' | ');
const ents = () => cc(() => window.cadcraft.doc.all().map((e) => JSON.parse(JSON.stringify(e))));
const prompt = () => cc(() => document.querySelector('[data-cmd-input]').closest('form, div').parentElement.textContent);
const area = (p) => {
  let A = 0;
  for (let i = 0; i < p.pts.length; i++) {
    const a = p.pts[i], b = p.pts[(i + 1) % p.pts.length];
    A += (a.x * b.y - b.x * a.y) / 2;
    if (a.b) { const th = 4 * Math.atan(a.b), r = Math.hypot(b.x - a.x, b.y - a.y) / (2 * Math.sin(th / 2)); A += r * r * (th - Math.sin(th)) / 2; }
  }
  return Math.abs(A);
};
const near = (a, b, t) => Math.abs(a - b) <= t;
const run = async (...answers) => { await type('WRAPOUTLINE'); await type('ALL', ''); await type(...answers); await wait(300); };
const undo = () => type('U');
const shot = async (n) => { fs.mkdirSync('tmp', { recursive: true }); await page.screenshot({ path: 'tmp/' + n + '.png' }); };

try {
  await page.goto(BASE + '/lab/cadcraft', { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.cadcraft?.doc && window.cadcraft?.view, null, { timeout: 90000 });
  await wait(1500);
  await page.keyboard.press('Escape');
  console.log(await machine(page));
  await type('ZOOM', 'W', '#-40,-40', '#200,100');
  await type('RECTANG', '#0,0', '#40,30');
  await type('RECTANG', '#30,20', '#70,50');
  await type('CIRCLE', '#0,15', '10');
  await type('LINE', '#100,0', '#130,0', '#100,40', 'C');
  await type('LINE', '#150,0', '#150,50', '');
  const before = await ents();
  ok(before.length === 7, 'the drawing: two rectangles, a circle, three lines, a loose line', before.length + ' ' + await last());

  await type('WRAPOUTLINE'); await type('ALL', '');
  const p = await last();
  ok(/Outline \[Tight\/Gaps\/Distance\/Hull\] <Tight>:/.test(p + ' ' + await prompt()), 'the prompt: Outline [Tight/Gaps/Distance/Hull] <Tight>', p);
  await type(''); await wait(300);
  let now = await ents();
  let made = now.slice(7);
  ok(made.length === 2 && made.every((e) => e.type === 'poly' && e.closed), 'Tight: two closed polylines', JSON.stringify(made).slice(0, 200));
  ok((await last()).includes('2 outlines. 1 object encloses nothing (try Distance or Hull).'), 'Tight: the count line', await last());
  const big = [...made].sort((a, b) => area(b) - area(a))[0];
  ok(big && near(area(big), 2300 + Math.PI * 50, 0.01) && big.pts.filter((v) => v.b).length === 1, 'Tight: the circle part is one arc', big && area(big) + ' ' + JSON.stringify(big.pts));
  ok(made.every((e) => e.layer === '0'), 'on the current layer');
  ok(JSON.stringify(now.slice(0, 7)) === JSON.stringify(before), 'the originals are untouched');
  await shot('mw1287-tight');
  await undo();
  ok(JSON.stringify(await ents()) === JSON.stringify(before), 'one undo removes both outlines', await last());

  await run('D', '5');
  made = (await ents()).slice(7);
  ok(made.length === 3 && made.some((e) => near(area(e), 500 + Math.PI * 25, 0.01)) && made.every((e) => e.pts.some((v) => v.b)), 'Distance 5: two groups and a slot round the loose line, round corners', made.map(area).join() + ' ' + await last());
  await shot('mw1287-distance');
  await undo();
  ok((await ents()).length === 7, 'undo after Distance');

  await run('H');
  made = (await ents()).slice(7);
  ok(made.length === 1 && made[0].pts.every((v) => !v.b), 'Hull: one polyline with straight sides', await last());
  await shot('mw1287-hull');
  await undo();

  await type('ERASE', 'ALL', '');
  await type('ZOOM', 'W', '#-20,-20', '#60,60');
  for (const [a, b] of [['0,10', '40,10'], ['0,30', '40,30'], ['10,0', '10,40'], ['30,0', '30,40']]) await type('LINE', '#' + a, '#' + b, '');
  await run('G');
  made = (await ents()).slice(4);
  ok(made.length === 1 && made[0].pts.length === 4 && near(area(made[0]), 400, 1e-6), 'Gaps: the middle square of four crossing lines', JSON.stringify(made).slice(0, 200) + await last());
  await shot('mw1287-gaps');
  // selection first
  await undo();
  await cc(() => window.cadcraft.doc.all().length);
  await type('SELECT', 'ALL', '');
  await type('WRAPOUTLINE'); await type('T'); await wait(300);
  ok((await ents()).length === 5, 'selected first, then the command', await last());

  // block editor: works on what is there
  await cc(() => {
    const d = window.cadcraft.doc;
    const r = (x) => ({ id: 900 + x, type: 'poly', closed: true, color: null, layer: '0', pts: [{ x, y: 0 }, { x: x + 10, y: 0 }, { x: x + 10, y: 10 }, { x, y: 10 }] });
    d.change('t', () => d.blocks.set('OUTBLK', { name: 'OUTBLK', base: { x: 0, y: 0 }, entities: [r(0), r(5)] }));
  });
  await type('BEDIT', 'OUTBLK'); await wait(500);
  const inBlock = (await ents()).length;
  await run('T');
  now = await ents();
  ok(await cc(() => !!window.cadcraft.doc.blockEdit) && inBlock === 2 && now.length === 3 && near(area(now[2]), 150, 1e-6), 'in the block editor: one outline round the block objects', inBlock + ' ' + now.length + ' ' + await last());
  await type('BCLOSE', 'D'); await wait(300);

  // paper space
  await cc(() => { const d = window.cadcraft.doc; d.change('layouts', () => d.setLayouts([{ name: 'S1', paper: { w: 420, h: 297, unit: 'mm', x0: 0, y0: 0, key: 'iso-a3' }, entities: new Map() }])); d.setSpace(d.layouts[0]); });
  await wait(500);
  await type('CIRCLE', '#100,100', '20');
  const onSheet = (await ents()).length;
  await run('D', '5');
  now = await ents();
  ok(now.length === onSheet + 1 && near(area(now[now.length - 1]), Math.PI * 625, 0.01), 'in paper space: the outline is made on the sheet', onSheet + ' ' + now.length + ' ' + await last());

  const help = await cc(() => (window.cadcraft.doc ? document.querySelector('[data-history]').textContent : ''));
  ok(!/wrap\./.test(help), 'every message has its words', help.slice(-200));

  // the button, beside Boundary in the Draw group's More list
  await type('MODEL'); await wait(300);
  await page.mouse.click(1080, 178); await wait(800);   // the Draw group's More (1440 x 900)
  const nx = await cc(() => { const b = document.querySelector('[role="menuitem"][data-cmd="BOUNDARY"]'); const n = b?.nextElementSibling; return { shown: !!n && n.offsetParent !== null, cmd: n?.dataset.cmd, text: n?.textContent.trim() }; });
  ok(nx.shown && nx.cmd === 'WRAPOUTLINE' && nx.text.startsWith('Outline objects'), 'the Outline objects button is beside Boundary', JSON.stringify(nx));
  await shot('mw1287-button');
  await page.click('[role="menuitem"][data-cmd="WRAPOUTLINE"]'); await wait(500);
  ok(await cc(() => document.body.innerText.includes('Select the objects to outline')), 'the button starts the command', await last());
  await page.keyboard.press('Escape');
} catch (e) { fail++; console.log('  FAIL ' + e.message); await shot('mw1287-error').catch(() => {}); }
ok(!problems.length, 'no page errors', problems.slice(0, 5).join(' || '));
console.log(`\n${pass} passed, ${fail} failed`);
await browser.close();
process.exit(fail ? 1 : 0);
