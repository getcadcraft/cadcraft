#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/** MW.1338 in the lab app: review notes on a point and a line, the card, follow and erase, done and hidden, save and reopen as DWG and
 *  DXF, the R12 message, plot to PDF with and without the marks, undo of a delete.
 *  tools/gpu-remote/run.sh --session mw1338 --lab -- tools/cadcraft-test/browser-reviewnotes-1338.mjs */
import fs from 'node:fs'; import path from 'node:path'; import zlib from 'node:zlib';
import { start, ok, finish } from './msg1206-harness.mjs';
const H = await start('mw1338', 'reviewnotes');
try {
  const ctx = await H.browser.newContext({ viewport: { width: 1440, height: 900 }, serviceWorkers: 'block', acceptDownloads: true });
  const { remote, labCookie } = await import('../gpu-remote/browser.mjs');
  let admin;
  if (remote) admin = labCookie()[0];
  else { const { execFileSync } = await import('node:child_process'); admin = JSON.parse(execFileSync('sudo', ['-u', 'www-data', 'php', 'tools/cadcraft-test/admin.php', 'session', 'mw1338'], { encoding: 'utf8' })); }
  await ctx.addCookies([{ name: admin.name, value: admin.value, domain: 'getcadcraft.com', path: '/', secure: true, httpOnly: true }]);
  await ctx.addInitScript(() => { delete window.showSaveFilePicker; delete window.showOpenFilePicker; try { localStorage.setItem('cadcraft.tour', 'skipped'); localStorage.setItem('cc-newhere', 'skipped'); localStorage.setItem('cc-tours', 'off'); localStorage.setItem('cc-autofocus', 'off'); localStorage.setItem('cc-fit', 'never'); localStorage.removeItem('cadcraft.cmdline'); } catch {} });
  const A = await H.open({ ctx });
  const { page, cc, typeCmd, clickAt, key, history, shot } = A;
  const wait = (ms) => page.waitForTimeout(ms);
  const notes = () => cc(() => JSON.parse(JSON.stringify(window.cadcraft.doc.meta.reviewNotes || [])));
  const marks = () => cc(() => [...document.querySelectorAll('[data-rnote-mark]')].map((m) => m.textContent + ':' + m.dataset.state).join());
  const card = () => cc(() => document.querySelector('[data-rnote-card]')?.innerText || '');

  // a line to pin to
  await typeCmd('LINE'); await typeCmd('0,0'); await typeCmd('200,0'); await key('Enter'); await wait(300);
  // 1
  await typeCmd('REVNOTE'); await typeCmd('100,150'); await typeCmd('Check this door width'); await wait(400);
  if (/Your name/.test(await A.prompt())) { console.log('asked for a name'); await typeCmd('Tester'); }
  await typeCmd('RN'); await typeCmd('O'); await clickAt(60, 0); await typeCmd('Move to grid B'); await wait(800);
  let n = await notes();
  ok(n.length === 2 && n[0].text === 'Check this door width' && n[1].text === 'Move to grid B' && !!n[1].on, '1: two notes, the second on the line', JSON.stringify(n));
  ok((await marks()) === '1:open,2:open', '1: two numbered marks', await marks());
  ok(!!n[0].by, '1: a name on the note', n[0].by);
  await shot('1-marks');
  // 2
  await page.click('[data-rnote-mark] >> nth=0'); await wait(300);
  for (const r of ['First reply <b>not bold</b>', 'Second reply']) { await page.fill('[data-rnote-reply]', r); await page.click('[data-rnote-send]'); await wait(500); }
  let c = await card(); console.log(c);
  ok(/Check this door width/.test(c) && /First reply <b>not bold<\/b>/.test(c) && /Second reply/.test(c) && c.split(n[0].by).length >= 4 && /\d{4}/.test(c), '2: note, both replies, names and times');
  await shot('2-card');
  await page.click('[data-rnote-close]');
  // 3
  await typeCmd('MOVE'); await clickAt(150, 0); await key('Enter'); await typeCmd('0,0'); await typeCmd('0,60'); await wait(600);
  n = await notes();
  ok(Math.abs(n[1].at[0] - 60) < 1 && Math.abs(n[1].at[1] - 60) < 1e-6 && n[0].at[1] === 150, '3: mark 2 follows the moved line', JSON.stringify(n.map((x) => x.at)));
  await typeCmd('ERASE'); await clickAt(150, 60); await key('Enter'); await wait(600);
  await page.click('[data-rnote-mark] >> nth=1'); await wait(300);
  c = await card();
  ok((await notes()).length === 2 && /object was erased/i.test(c), '3: the note stays and says its object was erased', c);
  await shot('3-erased');
  await page.click('[data-rnote-close]');
  // 4
  await page.click('[data-rnote-mark] >> nth=0'); await page.click('[data-rnote-state]'); await wait(300); await page.click('[data-rnote-close]');
  await typeCmd('REVNOTES'); await page.waitForSelector('[data-rnote-panel]');
  await page.check('[data-rnote-hide]'); await page.check('[data-rnote-filter="open"]'); await wait(600);
  const rows = () => cc(() => [...document.querySelectorAll('[data-rnote-row]')].map((r) => r.innerText.split('\n')[0]).join('|'));
  ok((await marks()) === '2:open', '4: the done mark is hidden', await marks());
  ok((await rows()) === '2. Move to grid B', '4: the Open filter lists one note', await rows());
  await shot('4-panel');
  await page.uncheck('[data-rnote-filter="open"]');
  await page.fill('[data-rnote-search]', 'second rep'); await wait(300);
  ok(/^1\. Check/.test(await rows()) && !/grid/.test(await rows()), 'search looks in replies', await rows());
  await page.click('[data-rnote-row]'); await wait(500);
  ok(/Check this door width/.test(await card()), 'a row opens the card');
  await page.click('[data-rnote-close]'); await page.fill('[data-rnote-search]', '');
  const [csv] = await Promise.all([page.waitForEvent('download', { timeout: 30000 }), page.click('[data-rnote-csv]')]);
  const text = fs.readFileSync(await csv.path(), 'utf8'); console.log(text);
  ok(/review notes\.csv$/.test(csv.suggestedFilename()) && /Number,State,Name,Time,Text,Replies,x,y,Layout/.test(text) && /Move to grid B/.test(text), 'Save the list writes a CSV', csv.suggestedFilename());
  await page.click('[data-rnote-panel-close]');
  // 6: plot
  const curves = (buf) => { const s = buf.toString('latin1'); let out = '', i = 0; while ((i = s.indexOf('stream', i)) >= 0) { const a = i + (s[i + 6] === '\r' ? 8 : 7), b = s.indexOf('endstream', a); if (b < 0) break; const raw = buf.subarray(a, b); try { out += zlib.inflateSync(raw).toString('latin1'); } catch { out += raw.toString('latin1'); } i = b + 9; } return (out.match(/ c[\r\n]/g) || []).length; };
  await page.uncheck('[data-rnote-hide]', { timeout: 500 }).catch(() => {});
  await cc(() => { window.cadcraft.host.reviewNotes.openPanel(); }); await page.uncheck('[data-rnote-hide]'); await page.click('[data-rnote-panel-close]');
  await typeCmd('LINE'); await typeCmd('0,20'); await typeCmd('200,20'); await key('Enter');
  const plot = async (withNotes) => {
    await typeCmd('PLOT'); await page.waitForSelector('dialog[open] [data-plot-notes]', { state: 'attached' }); await wait(800);
    const before = await page.isChecked('[data-plot-notes]');
    if (before !== withNotes) await page.setChecked('[data-plot-notes]', withNotes);
    await wait(1500); await shot('6-dialog-' + (withNotes ? 'on' : 'off'));
    const [dl] = await Promise.all([page.waitForEvent('download', { timeout: 60000 }), page.click('[data-plot-save]')]);
    const buf = fs.readFileSync(await dl.path()); await dl.saveAs(path.join(H.SHOTS, 'plot-' + (withNotes ? 'on' : 'off') + '.pdf')); await shot('6-plot-' + (withNotes ? 'on' : 'off'));
    await cc(() => document.querySelectorAll('dialog[open]').forEach((d) => d.close())); await wait(400);
    return { before, n: curves(buf), size: buf.length };
  };
  const off = await plot(false), on = await plot(true);
  console.log(JSON.stringify({ off, on }));
  ok(off.before === false, '6: the plot option is off to begin with');
  ok(off.n === 0 && on.n >= 8, '6: no marks in the PDF without the option, two marks with it', JSON.stringify({ off, on }));
  // 7: delete and undo
  await page.click('[data-rnote-mark] >> nth=0'); await wait(300); await page.click('[data-rnote-delete]'); await wait(500);
  if (await page.$('dialog.cc-ask[open]')) await page.click('dialog.cc-ask [data-key="ok"]');
  await wait(500);
  ok((await notes()).length === 1, '7: deleted');
  await typeCmd('U'); await wait(600);
  n = await notes();
  ok(n.length === 2 && n[0].replies.length === 2, '7: undo brings it back with its replies', JSON.stringify(n));
  // 5: save and reopen
  const want = JSON.stringify(await notes());
  const save = async (format) => {
    await typeCmd('SAVEAS'); await page.waitForSelector('dialog.cc-saveas');
    await page.check(`dialog.cc-saveas input[value="${format}"]`);
    const [dl] = await Promise.all([page.waitForEvent('download', { timeout: 60000 }), page.click('dialog.cc-saveas [data-key="ok"]')]);
    const file = path.join(H.SHOTS, 'saved-' + format + (format === 'dwg' ? '.dwg' : '.dxf')); await dl.saveAs(file); await wait(500);
    return file;
  };
  const files = { dwg: await save('dwg'), dxf2000: await save('dxf2000') };
  ok(!/review notes are not kept/.test(await history()), '5: no warning for DWG and DXF 2000');
  await save('dxf'); await wait(500);
  ok(/2 review notes are not kept: DXF R12/.test(await history()), '5: saving as R12 says the notes are not kept', (await history()).slice(-400));
  for (const [format, file] of Object.entries(files)) {
    const B = await H.open({ ctx });   // a fresh page: the drawing is closed
    await B.cc(() => window.cadcraft.doc.meta.reviewNotes);
    const [chooser] = await Promise.all([B.page.waitForEvent('filechooser', { timeout: 30000 }), B.typeCmd('OPEN')]);
    await chooser.setFiles(file);
    await B.page.waitForFunction(() => (window.cadcraft.doc.meta.reviewNotes || []).length === 2, null, { timeout: 30000 }).catch(() => {});
    await B.page.waitForTimeout(1000);
    const got = await B.cc(() => JSON.stringify(window.cadcraft.doc.meta.reviewNotes || []));
    ok(got === want, `5: ${format} opens with both notes, replies, names, times, states and places`, got.slice(0, 300));
    ok((await B.cc(() => document.querySelectorAll('[data-rnote-mark]').length)) === 2, `5: ${format}: two marks`);
    await B.shot('5-' + format);
    await B.page.close();
  }
} catch (e) { ok(false, 'the run', String(e && e.stack || e)); }
await H.done();
finish();
