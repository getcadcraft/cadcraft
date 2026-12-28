#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/** MW.1342: TOLERANCE in the lab: the dialog, place, double-click edit, properties, a leader with a frame, DXF 2018 and DWG saved
 *  and opened again, a hand-written DXF of three frames.
 *  flock -w 1500 /var/lock/cmp-browser.lock tools/gpu-remote/run.sh --session mw1342 --lab --timeout 600 -- tools/cadcraft-test/browser-tolerance-1222.mjs */
import fs from 'node:fs';
import { launch, labCookie, machine, BASE } from '../gpu-remote/browser.mjs';
let pass = 0, fail = 0; const problems = [];
const ok = (c, m, x = '') => { if (c) { pass++; console.log('  ok   ' + m); } else { fail++; console.log('  FAIL ' + m + (x !== '' ? ' - ' + JSON.stringify(x) : '')); } };
const OUT = 'tmp/shots/mw1342';
fs.mkdirSync(OUT, { recursive: true });
const t0 = Date.now();
const browser = await launch();
try {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, serviceWorkers: 'block', acceptDownloads: true, reducedMotion: 'reduce' });
  await ctx.addCookies(labCookie());
  await ctx.addInitScript(() => { window.showOpenFilePicker = undefined; window.showSaveFilePicker = undefined; try { localStorage.setItem('cadcraft.tour', 'skipped'); localStorage.setItem('cc-newhere', 'skipped'); localStorage.setItem('cc-tours', 'off'); localStorage.setItem('cc-autofocus', 'off'); localStorage.setItem('cc-fit', 'never'); } catch {} });
  const page = await ctx.newPage();
  page.on('console', (m) => { if (m.type() === 'error') problems.push('console: ' + m.text()); });
  page.on('pageerror', (e) => problems.push('pageerror: ' + e.message));
  await page.goto(BASE + '/lab/cadcraft', { waitUntil: 'load', timeout: 90000 });
  await page.waitForFunction(() => !!window.cadcraft && !!window.cadcraft.commands);
  await page.waitForTimeout(1200);
  await page.evaluate(() => document.querySelectorAll('dialog[open]').forEach((d) => d.close()));
  console.log(await machine(page));
  const cc = (f, a) => page.evaluate(f, a);
  const wait = (ms = 350) => page.waitForTimeout(ms);
  const shot = (n) => page.screenshot({ path: OUT + '/' + n + '.png' });
  const typeCmd = async (s) => { await page.click('[data-cmd-input]'); await page.keyboard.type(s); await page.keyboard.press('Enter'); await wait(500); };
  const ents = () => cc(() => window.cadcraft.doc.all().map((e) => ({ id: e.id, type: e.type, s: e.s, x: e.x, y: e.y, tol: e.tol, st: e.st })));
  const dlg = 'dialog[data-tolerance-dialog][open]';
  const S = (c) => '{\\Fgdt;' + c + '}';
  const WANT = S('j') + '%%v' + S('n') + '0.05' + S('m') + '%%vA%%vB' + S('m') + '%%vC^J' + S('b') + '%%v0.02%%vA^J12' + S('p') + '^J-D-';

  console.log('== the dialog');
  await cc(() => { const v = window.cadcraft.view; window.cadcraft.doc.change('probe', () => window.cadcraft.doc.add({ type: 'line', layer: '0', x1: 0, y1: 0, x2: 100, y2: 0 })); v.fit?.(); });
  ok(await cc(() => !!document.querySelector('[data-cmd="TOLERANCE"]')), 'the ribbon has a Tolerance button');
  await typeCmd('TOL');
  await page.waitForSelector(dlg, { timeout: 15000 });
  ok(await page.isDisabled(dlg + ' [data-tol-ok]'), 'OK is off while the frame is empty');
  const pick = async (row, c) => { await page.click(dlg + ` [data-tol="symbol${row}"]`); await page.click(dlg + ` [data-tol-sym="${c}"]`); };
  await page.click(dlg + ' [data-tol="symbol1"]'); await shot('1-picker'); await page.click(dlg + ' [data-tol-sym="j"]');
  await page.check(dlg + ' [data-tol="tol1dia1"]');
  await page.fill(dlg + ' [data-tol="tol1v1"]', '0.05');
  await page.selectOption(dlg + ' [data-tol="tol1c1"]', 'm');
  await page.fill(dlg + ' [data-tol="datum1r1"]', 'A');
  await page.fill(dlg + ' [data-tol="datum2r1"]', 'B');
  await page.selectOption(dlg + ' [data-tol="datum2c1"]', 'm');
  await page.fill(dlg + ' [data-tol="datum3r1"]', 'C');
  await pick(2, 'b');
  await page.fill(dlg + ' [data-tol="tol1v2"]', '0.02');
  await page.fill(dlg + ' [data-tol="datum1r2"]', 'A');
  await page.fill(dlg + ' [data-tol="height"]', '12');
  await page.check(dlg + ' [data-tol="projected"]');
  await page.fill(dlg + ' [data-tol="datumid"]', '-D-');
  await wait();
  ok(await page.getAttribute(dlg + ' [data-tol-preview]', 'data-tol-string') === WANT, 'the preview holds the string', await page.getAttribute(dlg + ' [data-tol-preview]', 'data-tol-string'));
  await shot('2-dialog');
  await page.click(dlg + ' [data-tol-ok]');
  await wait(600);
  const box = await cc(() => { const r = document.querySelector('canvas').getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height }; });
  await page.mouse.move(box.x + box.w * 0.35, box.y + box.h * 0.35); await wait();
  await shot('3-placing');
  await page.mouse.click(box.x + box.w * 0.35, box.y + box.h * 0.35); await wait(600);
  let list = await ents();
  let f = list.find((e) => e.type === 'tolerance');
  ok(!!f && f.s === WANT, 'the frame is placed with that content', list);
  await cc(() => { window.cadcraft.view.fit?.(); }); await wait(600);
  await shot('4-placed');

  console.log('== double-click edits');
  const at = await cc((id) => { const v = window.cadcraft.view, e = window.cadcraft.doc.get(id), r = document.querySelector('canvas').getBoundingClientRect(); const p = v.toScreen(e.x, e.y + (e.st.txt * e.st.scale)); return { x: r.left + p.x, y: r.top + p.y }; }, f.id);
  await page.mouse.dblclick(at.x + 3, at.y);
  await page.waitForSelector(dlg, { timeout: 8000 }).catch(() => {});
  const open = !!(await page.$(dlg));
  ok(open, 'double-click opens the dialog');
  if (!open) { await cc((id) => window.cadcraft.host.setSelection(new Set([id])), f.id); await typeCmd('DDEDIT'); await page.waitForSelector(dlg); }
  ok(await page.inputValue(dlg + ' [data-tol="tol1v1"]') === '0.05' && await page.inputValue(dlg + ' [data-tol="datum2c1"]') === 'm' && await page.inputValue(dlg + ' [data-tol="datumid"]') === '-D-' && await page.isChecked(dlg + ' [data-tol="projected"]'), 'filled from the frame');
  await page.fill(dlg + ' [data-tol="tol1v1"]', '0.1');
  await page.click(dlg + ' [data-tol-ok]'); await wait(600);
  const EDITED = WANT.replace('0.05', '0.1');
  list = await ents();
  ok(list.find((e) => e.id === f.id)?.s === EDITED, 'the edit changes the frame', list.find((e) => e.id === f.id)?.s);
  await cc((id) => window.cadcraft.host.setSelection(new Set([id])), f.id); await wait(800);
  await shot('5-selected-properties');
  const props = await cc(() => document.body.innerText);
  ok(/Frame content/.test(props) && /Tolerance frame/.test(props), 'Properties names the object and shows its content');
  await page.keyboard.press('Escape');

  console.log('== a leader with a frame');
  await typeCmd('LEADER'); await typeCmd('0,0'); await typeCmd('20,-20'); await typeCmd('T'); await page.keyboard.press('Enter'); await wait(500);
  await page.waitForSelector(dlg, { timeout: 8000 });
  await pick(1, 'c'); await page.fill(dlg + ' [data-tol="tol1v1"]', '0.3'); await page.click(dlg + ' [data-tol-ok]'); await wait(600);
  list = await ents();
  const lead = list.find((e) => e.type === 'mleader');
  ok(lead?.tol?.s === S('c') + '%%v0.3', 'LEADER, T: a leader that ends in a frame', list);
  await typeCmd('MLEADER'); await typeCmd('T'); await typeCmd('60,0'); await typeCmd('75,-25');
  await page.waitForSelector(dlg, { timeout: 8000 });
  await pick(1, 'u'); await page.fill(dlg + ' [data-tol="tol1v1"]', '0.2'); await page.click(dlg + ' [data-tol-ok]'); await wait(600);
  list = await ents();
  ok(list.filter((e) => e.type === 'mleader' && e.tol).length === 2, 'MLEADER, T: the same', list.map((e) => e.type));
  await cc(() => window.cadcraft.view.fit?.()); await wait(600);
  await shot('6-leaders');

  console.log('== output');
  const svg = await cc(() => window.cadcraft.planSvg?.()?.svg || '');
  ok(/>0\.1</.test(svg) && />-D-</.test(svg) && (svg.match(/L[\d.]+ [\d.]+/g) || []).length > 40, 'the frames are in the SVG output (boxes, symbols and words)', svg.length);
  console.log('== save and open again');
  const before = await ents();
  const sig = (l) => l.filter((e) => e.type === 'tolerance').map((e) => [e.s, +e.x.toFixed(6), +e.y.toFixed(6), +(e.st.txt).toFixed(6), +(e.st.scale).toFixed(6), +(e.st.gap).toFixed(6)].join('|')).sort();
  const save = async (value, name) => {
    await typeCmd('SAVEAS');
    await page.waitForSelector('dialog.cc-saveas[open]');
    await page.click(`dialog.cc-saveas input[value="${value}"]`);
    if (value === 'dxf2000') await page.selectOption('dialog.cc-saveas input[value="dxf2000"] ~ span select', '2018');
    const [dl] = await Promise.all([page.waitForEvent('download', { timeout: 30000 }), page.click('dialog.cc-saveas [data-key="ok"]')]);
    const file = OUT + '/' + name; await dl.saveAs(file); await wait(600);
    return fs.readFileSync(file);
  };
  const openBytes = async (name, buffer) => {
    const chooser = page.waitForEvent('filechooser', { timeout: 15000 });
    await typeCmd('OPEN');
    const fc = await chooser;
    await fc.setFiles({ name, mimeType: 'application/octet-stream', buffer });
    await wait(2500);
  };
  const dxf = await save('dxf2000', 'tol.dxf');
  const dwg = await save('dwg', 'tol.dwg');
  ok((dxf.toString('latin1').match(/AcDbFcf/g) || []).length === 3 && /AC1032/.test(dxf.toString('latin1')), 'DXF 2018 has three TOLERANCE objects');
  await openBytes('back-dxf.dxf', dxf);
  let got = await ents();
  ok(got.some((e) => e.type === 'tolerance' && e.s === EDITED), 'the DXF opens', got.map((e) => e.type));
  ok(sig(before).every((x) => sig(got).includes(x)), 'DXF: the frame is equal (content, place, style)', [sig(before), sig(got)]);
  await cc(() => window.cadcraft.view.fit?.()); await wait(600); await shot('7-dxf-reopened');
  await openBytes('back-dwg.dwg', dwg);
  got = await ents();
  ok(sig(before).every((x) => sig(got).includes(x)), 'DWG: the frame is equal', [sig(before), sig(got)]);
  ok(got.filter((e) => e.type === 'mleader' && e.tol).length === 2, 'DWG: both leaders still carry their frames', got.map((e) => e.type));
  await cc(() => window.cadcraft.view.fit?.()); await wait(600); await shot('8-dwg-reopened');

  console.log('== a DXF written by hand, at 1:50');
  const ent = (s, y, h) => [0, 'TOLERANCE', 5, h, 100, 'AcDbEntity', 8, '0', 100, 'AcDbFcf', 3, 'Standard', 10, 0, 20, y, 30, 0, 1, s, 210, 0, 220, 0, 230, 1, 11, 1, 21, 0, 31, 0];
  const hand = [0, 'SECTION', 2, 'HEADER', 9, '$DIMSCALE', 40, 50, 0, 'ENDSEC', 0, 'SECTION', 2, 'ENTITIES', ...ent(S('j') + '%%v' + S('n') + '0.05' + S('m') + '%%vA%%vB%%vC', 0, 'A1'), ...ent(S('c') + '%%v0.1', -400, 'A2'), ...ent(S('t') + '%%v0.02%%vA-B', -800, 'A3'), 0, 'ENDSEC', 0, 'EOF'].join('\n') + '\n';
  await openBytes('hand.dxf', Buffer.from(hand));
  got = await ents();
  ok(got.filter((e) => e.type === 'tolerance').length === 3 && got[0].st.scale === 50, 'three frames at DIMSCALE 50 are read', got);
  await cc(() => window.cadcraft.view.fit?.()); await wait(800); await shot('9-hand-dxf');
  ok(await cc(() => !!window.cadcraft.doc.all().length), 'drawn');

  const real = problems.filter((x) => !/status of 429/.test(x));
  ok(!real.length, 'no page errors (' + (problems.length - real.length) + ' rate-limit responses set aside)', real.slice(0, 5));
} finally {
  await browser.close();
  console.log('\n' + pass + ' passed, ' + fail + ' failed, ' + Math.round((Date.now() - t0) / 1000) + ' s');
}
process.exit(fail ? 1 : 0);
