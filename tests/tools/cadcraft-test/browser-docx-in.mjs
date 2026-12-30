#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/** MW.1667 in the lab: a text document (.docx) dropped, IMPORTed, DOCXINed and opened; double-click editing; one Undo; a zip that is not a
 *  document; save as DWG and reopen. On the lab server: timeout 300 node tools/cadcraft-test/browser-docx-in.mjs */
import fs from 'node:fs';
import { start, ok, finish } from './msg1206-harness.mjs';
import { sampleDocx, zipOf } from './docx-fix.mjs';

const H = await start('mw1667', 'docx-in');
const b64 = (u) => Buffer.from(u).toString('base64');
const DOCX = sampleDocx();
try {
  const T = await H.open({});
  const cc = T.cc;
  await cc(() => { delete window.showOpenFilePicker; delete window.showSaveFilePicker; window.showOpenFilePicker = undefined; window.showSaveFilePicker = undefined; });
  const wait = (ms) => T.page.waitForTimeout(ms);
  const drop = async (name, data, x, y) => {
    const p = await T.screen(x, y);
    await cc(([n, d, px, py]) => {
      const u = Uint8Array.from(atob(d), (c) => c.charCodeAt(0));
      const dt = new DataTransfer(); dt.items.add(new File([u], n));
      const el = document.querySelector('[data-over]');
      el.dispatchEvent(new DragEvent('drop', { bubbles: true, cancelable: true, dataTransfer: dt, clientX: px, clientY: py }));
    }, [name, b64(data), p.x, p.y]);
    await wait(1200);
  };
  const ents = () => cc(() => window.cadcraft.doc.all().map((e) => ({ id: e.id, type: e.type, s: e.s, mt: e.mt, h: e.h, ww: e.ww, x: e.x, y: e.y, block: e.block })));
  const hist = async () => (await T.history()).slice(-600);
  const dlg = () => cc(() => document.querySelector('dialog[data-docxin]')?.textContent || '');
  const okDialog = async () => { await T.page.click('dialog[data-docxin] [data-docx="ok"]'); await wait(1500); };

  console.log('== drop on the drawing');
  await drop('notes.docx', DOCX, 0, 300);
  const d = await dlg();
  ok(/Bring in a text document/.test(d) && /Tables \(1\)/.test(d) && /Pictures \(1\)/.test(d) && /Headers and footers \(1\)/.test(d) && /Footnotes \(1\)/.test(d), 'the dialog shows what the document holds', d.slice(0, 300));
  await T.shot('dialog');
  await okDialog();
  let e = await ents();
  ok(e.map((x) => x.type).join() === 'text,insert,text,insert,text,text', 'text, table, text, picture, text, second page', e.map((x) => x.type).join());
  ok(Math.abs(e[0].x) < 5 && Math.abs(e[0].y - 300) < 5, 'placed at the drop point', JSON.stringify([e[0].x, e[0].y]));
  ok(e[0].ww > 50 && e[0].h > 0 && /\\H1\.6/.test(e[0].mt) && /\|b1\|i0;[^}]*Site notes/.test(e[0].mt), 'heading larger and bold, text wrapped to a column', e[0].mt?.slice(0, 120));
  ok(/1\. Set out the grid/.test(e[0].s) && /2\. Dig the footings/.test(e[0].s) && /3\. Pour the slab/.test(e[0].s), 'numbered list 1. 2. 3.', e[0].s);
  const info = await cc(() => { const c = window.cadcraft, l = c.doc.all(); const t = c.doc.blocks.get(l[1].block), p = c.doc.blocks.get(l[3].block); return { table: t?.entities.filter((x) => x.type === 'text').map((x) => x.s).slice(0, 3), pic: !!p?.entities[0]?.pic, pics: c.doc.pictures.size }; });
  ok(info.table?.[0] === 'Schedule of finishes' && info.pic && info.pics === 1, 'a table with its merged header, and the picture', JSON.stringify(info));
  ok(/Brought in notes\.docx: 4 text objects, 1 tables, 1 pictures/.test(await hist()) && /equations: 1/.test(await hist()) && /tracked deletions: 1/.test(await hist()), 'the report says what came in and what was left out', await hist());
  await cc(() => { window.cadcraft.host.zoomWindow({ x: -10, y: 150 }, { x: 160, y: 305 }); }); await wait(800);
  await T.shot('placed');

  console.log('== edit a paragraph');
  const pt = await T.screen(20, 300 - 1.2);
  await T.page.mouse.dblclick(pt.x, pt.y); await wait(1000);
  const box = await cc(() => { const b = document.querySelector('[contenteditable="true"]'); if (!b) return null; const bold = [...b.querySelectorAll('span')].filter((s) => s.style.fontWeight === '700').map((s) => s.textContent); return { bold }; });
  ok(box && box.bold.some((s) => s.includes('reinforced concrete')) && box.bold.some((s) => s.includes('Site notes')), 'the text editor opens with the bold words bold', JSON.stringify(box));
  await T.shot('editor');
  await T.key('Escape'); await wait(500);
  if (await cc(() => !!document.querySelector('[contenteditable="true"]'))) { await T.key('Escape'); await wait(300); }
  console.log('== one undo');
  await T.typeCmd('U'); await wait(600);
  ok((await ents()).length === 0, 'one Undo removes everything', String((await ents()).length));

  console.log('== a zip that is not a document');
  await drop('other.docx', zipOf({ 'a.txt': 'hello' }), 0, 0);
  ok(/other\.docx is not a text document/.test(await hist()) && (await ents()).length === 0 && !(await dlg()), 'refused in words', await hist());

  console.log('== IMPORT');
  const choose = async (cmd) => { const fc = T.page.waitForEvent('filechooser', { timeout: 15000 }); await T.typeCmd(cmd); (await fc).setFiles({ name: 'notes.docx', mimeType: 'application/octet-stream', buffer: Buffer.from(DOCX) }); await wait(1500); };
  await choose('IMPORT');
  ok(/Bring in a text document/.test(await dlg()), 'IMPORT shows the dialog with no add-on');
  await okDialog();
  await T.typeCmd('0,0'); await wait(1500);
  e = await ents();
  ok(e.length === 6 && Math.abs(e[0].x) < 1e-6, 'placed at the typed point', String(e.length));
  await T.typeCmd('U'); await wait(500);

  console.log('== DOCXIN');
  await choose('DOCXIN');
  await T.typeCmd('H'); await T.typeCmd('5'); await T.typeCmd('O'); await T.typeCmd('0,0'); await wait(2000);
  e = await ents();
  ok(e.filter((x) => x.type === 'text').length > 8 && e.filter((x) => x.type === 'text').every((x) => x.h >= 3), 'DOCXIN: typed height, one object per paragraph', String(e.length) + ' ' + (await hist()));

  console.log('== save as DWG and reopen');
  await T.typeCmd('U'); await choose('DOCXIN'); await T.typeCmd('0,0'); await wait(1500);
  const before = await ents();
  const dl = T.page.waitForEvent('download', { timeout: 30000 });
  await T.typeCmd('SAVE'); await wait(800);
  if (await cc(() => !!document.querySelector('dialog[open]'))) await T.page.click('dialog[open] .btn-plot');
  const file = await dl;
  const name = file.suggestedFilename(), bytes = fs.readFileSync(await file.path());
  await cc(() => { document.querySelectorAll('dialog[open]').forEach((x) => x.close()); });
  await drop(name.replace(/\.[^.]+$/, '') + '-again.dwg', bytes, 0, 0); await wait(4000);
  const after = await cc(() => { const c = window.cadcraft, l = c.doc.all(); return { name: c.doc.meta.name, types: l.map((x) => x.type).join(), bold: l.some((x) => x.type === 'text' && /\|b1/.test(x.mt || '') && /Site notes/.test(x.s)), tables: l.filter((x) => x.type === 'insert' && /^\*T/.test(x.block)).length, pics: l.filter((x) => x.type === 'insert' && c.doc.blocks.get(x.block)?.entities.some((q) => q.pic)).length }; });
  ok(/\.dwg$/i.test(name) && after.bold && after.tables === 1 && after.pics === 1 && after.types.split(',').length === before.length, 'DWG reopened: text, table and picture are there', name + ' ' + JSON.stringify(after));
  await T.shot('dwg');

  console.log('== a real document');
  const R = await H.open({});
  const real = fs.readFileSync(new URL('../energy-ca/research/downloads/cbecc/CEC_Compliance_Manager_software_docu.docx', import.meta.url));
  const fcr = R.page.waitForEvent('filechooser', { timeout: 15000 });
  await R.cc(() => { window.showOpenFilePicker = undefined; });
  await R.typeCmd('IMPORT'); (await fcr).setFiles({ name: 'manager.docx', mimeType: 'application/octet-stream', buffer: real }); await R.page.waitForTimeout(3000);
  await R.page.click('dialog[data-docxin] [data-docx="ok"]'); await R.page.waitForTimeout(1500); await R.typeCmd('0,0'); await R.page.waitForTimeout(4000);
  const rr = await R.cc(() => { const l = window.cadcraft.doc.all(); return { n: l.length, pics: window.cadcraft.doc.pictures.size }; });
  ok(rr.n > 4 && rr.pics >= 1, 'the real document comes in', JSON.stringify(rr));
  await R.cc(() => { window.cadcraft.host.zoomWindow({ x: -10, y: -260 }, { x: 200, y: 10 }); }); await R.page.waitForTimeout(2000);
  await R.shot('real');
  console.log('== Open');
  const T2 = await H.open({});
  await T2.cc(() => { window.showOpenFilePicker = undefined; });
  const fc = T2.page.waitForEvent('filechooser', { timeout: 15000 });
  await T2.typeCmd('OPEN');
  (await fc).setFiles({ name: 'report.docx', mimeType: 'application/octet-stream', buffer: Buffer.from(DOCX) });
  await T2.page.waitForTimeout(1500);
  await T2.page.click('dialog[data-docxin] [data-docx="ok"]'); await T2.page.waitForTimeout(2500);
  const o = await T2.cc(() => { const l = window.cadcraft.doc.all(); return { n: l.length, x: l[0]?.x, y: l[0]?.y, name: window.cadcraft.doc.meta.name }; });
  ok(o.n === 6 && Math.abs(o.x) < 1e-6 && Math.abs(o.y) < 1e-6, 'Open starts a drawing with the document at 0,0', JSON.stringify(o));
  await T2.shot('open');
} catch (err) { ok(false, 'script', err.stack); }
await H.done();
finish();
