#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * browser-mw1361-imprint.mjs — IMPRINT, XEDGES and SOLIDEDIT on /lab/cadcraft with real clicks and typing (MW.1361).
 *
 *   node tools/cadcraft-test/browser-mw1361-imprint.mjs [--shots <dir>]
 *
 *   tools/gpu-remote/run.sh --session mw1361 --lab --timeout 600 -- tools/cadcraft-test/browser-mw1361-imprint.mjs
 */
import fs from 'node:fs';
import { launch, labCookie, machine, BASE } from '../gpu-remote/browser.mjs';

const SHOTS = 'tmp/shots/cadcraft-mw1361';
fs.mkdirSync(SHOTS, { recursive: true });

let pass = 0, fail = 0;
const ok = (c, m, extra = '') => { if (c) { pass++; console.log('  ok   ' + m); } else { fail++; console.log('  FAIL ' + m + (extra ? ' — ' + extra : '')); } };

const browser = await launch({ webgl: true });
const problems = [];
let page = null, ctx = null;

const typeCmd = async (...lines) => { for (const s of lines) { await page.click('[data-cmd-input]'); if (s) await page.keyboard.type(s); await page.keyboard.press('Enter'); await page.waitForTimeout(150); } };
const ev = (fn, arg) => page.evaluate(fn, arg);
const at3 = (x, y, z = 0) => ev(([x, y, z]) => { const w = window.cadcraft.host.ws3d, k = w.k, r = document.querySelector('.cc-3d-over').getBoundingClientRect(); const p = w.cam.project([x * k, y * k, z * k]); return { x: r.left + p[0], y: r.top + p[1] }; }, [x, y, z]);
const click3 = async (x, y, z, mod) => { const p = await at3(x, y, z); if (mod) await page.keyboard.down(mod); await page.mouse.move(p.x, p.y); await page.mouse.click(p.x, p.y); if (mod) await page.keyboard.up(mod); await page.waitForTimeout(200); };
/** [{faces, closed, volume (drawing units³), top}] */
const solids = () => ev(async () => { const M = await import(new URL('model3d.js', window.__base).href); const m = window.cadcraft.doc.model3d, k = m.k; return M.solidsOf(m).map((s) => ({ faces: s.faces, closed: s.closed, volume: s.volume / k ** 3, top: s.bbox.max[2] / k })); });
const objects = () => ev(() => [...window.cadcraft.doc.model.values()].map((e) => ({ type: e.type, z: e.z || 0, r: e.r })));
const history = () => ev(() => document.querySelector('[data-cadcraft]').innerText);
const lastLines = () => ev(() => (document.querySelector('.cc-history')?.innerText || '').split('\n').slice(-22).join(' / '));
const shot = (name) => page.screenshot({ path: SHOTS + '/' + name + '.png' });
const fresh = async () => {
  await page?.close();
  if (!ctx) {
  ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, serviceWorkers: 'block' });
  await ctx.addCookies(labCookie());
  await ctx.addInitScript(() => { try { localStorage.setItem('cadcraft.tour', 'skipped'); localStorage.setItem('cc-newhere', 'skipped'); localStorage.setItem('cc-tours', 'off'); localStorage.setItem('cc-fit', 'never'); localStorage.removeItem('cadcraft.settings'); } catch {} });
  }
  page = await ctx.newPage();
  page.on('console', (m) => { if (m.type() === 'error') problems.push('console: ' + m.text()); });
  page.on('pageerror', (e) => problems.push('pageerror: ' + e.message));
  await page.goto(BASE + '/lab/cadcraft', { waitUntil: 'load', timeout: 90000 });
  await page.waitForFunction(() => !!window.cadcraft && !!window.cadcraft.commands, null, { timeout: 60000 });
  await page.waitForTimeout(800);
  await ev(() => document.querySelectorAll('dialog[open]').forEach((d) => d.close()));
  await ev(() => { window.__base = location.origin + '/assets/apps/cadcraft/dev/'; });
};
const view3d = async () => {
  await page.click('[data-tabs] [role="tab"]:has-text("3D")');
  await page.waitForFunction(() => window.cadcraft.host.ws3d?.active === true, null, { timeout: 15000 });
  await page.waitForTimeout(300);
  await typeCmd('VIEW', 'I'); await typeCmd('ZOOM', 'E');
};

const part = async (name, fn) => { console.log('\n== ' + name); try { await fn(); } catch (e) { fail++; console.log('  FAIL ' + e.stack.split('\n').slice(0, 3).join(' | ')); await shot('99-' + fail).catch(() => {}); } };
let o, s;
try {
  await part('a circle on the top of a box: IMPRINT, PRESSPULL, XEDGES, DWG', async () => {
  await fresh();
  console.log(await machine(page));
  await view3d();
  await typeCmd('BOX', '0,0', '@10,10', '5');
  await typeCmd('VIEW', 'I'); await typeCmd('ZOOM', 'E');
  // a circle drawn on the top face, as a person does it: UCS on the face, then CIRCLE
  await typeCmd('UCS', 'F'); await click3(5, 5, 5); await typeCmd('');
  await typeCmd('C');
  await click3(5, 5, 5); await typeCmd('2');
  o = await objects();
  ok(o.length === 1 && o[0].type === 'circle' && Math.abs(o[0].z - 5) < 0.2, 'a circle drawn on the top face', JSON.stringify(o));
  await typeCmd('UCS', 'W');
  await typeCmd('IMPRINT'); await click3(1.2, 1.2, 5);
  await shot('01-imprint-select');
  // click the circle on its rim
  const c = await ev(() => { const e = [...window.cadcraft.doc.model.values()][0]; return { x: e.cx, y: e.cy, r: e.r }; });
  await click3(c.x + c.r, c.y, 5);
  await typeCmd('Y');
  await typeCmd('');
  s = await solids();
  ok(s.length === 1 && s[0].faces === 7 && s[0].closed && (await objects()).length === 0, 'IMPRINT by clicks: one face more, the circle erased', JSON.stringify(s));
  await shot('02-imprinted');
  await typeCmd('PRESSPULL'); await click3(c.x, c.y, 5); await typeCmd('-2');
  s = await solids();
  const want = 500 - Math.PI * c.r * c.r * 2;
  ok(Math.abs(s[0].volume - want) / want < 0.005 && Math.abs(s[0].top - 5) < 1e-6 && s[0].closed, 'PRESSPULL -2 moves only the circle: a blind hole, volume ' + want.toFixed(2), JSON.stringify(s));
  await shot('03-blind-hole');

  console.log('-- XEDGES');
  await typeCmd('XEDGES'); await click3(1.2, 1.2, 5); await typeCmd('');
  o = await objects();
  ok(o.filter((e) => e.type === 'line').length === 12 && o.filter((e) => e.type === 'circle').length === 2 && o.length === 14, '12 lines and 2 circles', JSON.stringify(o.map((e) => e.type)));
  ok((await history()).includes('12 lines'), 'the history counts them');
  await shot('04-xedges');
  await typeCmd('U');
  ok((await objects()).length === 0, 'one Undo takes them away');

  console.log('-- saved as DWG and opened again');
  const back = await ev(async () => {
    const at = (f) => new URL(f, window.__base).href;
    const [{ saveDwg }, { readDwg }, { importDwg }, { Doc }, M] = await Promise.all(['dwg-save.js', 'dwg/read.js', 'dwg-import.js', 'doc.js', 'model3d.js'].map((f) => import(at(f))));
    const d = new Doc(); d.load(importDwg(readDwg(saveDwg(window.cadcraft.doc).bytes), { versionTag: 'AC1032' }));
    return M.solidsOf(d.model3d).map((s) => ({ faces: s.faces, closed: s.closed, volume: s.volume / d.model3d.k ** 3 }));
  });
  ok(back.length === 1 && back[0].closed && back[0].faces === (await solids())[0].faces && Math.abs(back[0].volume - want) / want < 0.005, 'the imprinted, drilled box is still a solid after DWG', JSON.stringify(back));

  });
  await part('a line across the top; SOLIDEDIT', async () => {
  await fresh();
  await view3d();
  await typeCmd('BOX', '0,0', '@10,10', '5');
  // a line on the top face, mid edge to mid edge, drawn as a person does it
  await typeCmd('UCS', 'F'); await click3(5, 5, 5); await typeCmd('');
  await typeCmd('LINE', '5,0', '5,10', '');
  await typeCmd('UCS', 'W');
  console.log('  line: ' + JSON.stringify(await ev(() => [...window.cadcraft.doc.model.values()])));
  await typeCmd('VIEW', 'I'); await typeCmd('ZOOM', 'E');
  await typeCmd('SOLIDEDIT', 'B', 'I'); await click3(1.2, 1.2, 5); await typeCmd('L', 'N', '');
  await typeCmd('X', 'X');
  console.log('  history: ' + (await lastLines()));
  s = await solids();
  ok(s[0]?.faces === 7 && s[0].closed, 'SOLIDEDIT Body Imprint: a line across the top gives two top faces', JSON.stringify(s) + ' ' + JSON.stringify(await objects()));
  await typeCmd('SOLIDEDIT', 'F', 'C'); await click3(2, 5, 5); await typeCmd('', '1'); await typeCmd('X', 'X');
  ok(await ev(() => { const m = window.cadcraft.doc.model3d, d = m.def(m.root.insts.values().next().value.def); return [...d.faces.values()].filter((f) => f.color === '#ff0000').length; }) === 1, 'Face Color colors one half');
  await shot('05-split-colored');
  });

  await part('a cylinder', async () => {
  await fresh();
  await view3d();
  await typeCmd('CYLINDER', '0,0', '5', '8');
  await typeCmd('VIEW', 'I'); await typeCmd('ZOOM', 'E');
  await typeCmd('XEDGES'); await click3(0, 0, 8); await typeCmd('');
  o = await objects();
  ok(o.length === 2 && o.every((e) => e.type === 'circle'), 'XEDGES of a cylinder: 2 circles', JSON.stringify(o));
  await shot('06-cylinder');
  });
  // 429 = the server's rate limit on the many files three fresh pages ask for; reported apart
  const limited = problems.filter((p) => /status of 429/.test(p)), real = problems.filter((p) => !limited.includes(p));
  console.log('  ' + limited.length + ' requests answered 429 (rate limit)');
  ok(!real.length, 'no console errors', real.slice(0, 5).join(' | '));
} catch (e) {
  fail++; console.log('  FAIL ' + e.stack);
  await shot('99-error').catch(() => {});
} finally {
  await browser.close();
}
console.log('\n' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
