#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * MW.1335 in the lab app: a linked drawing is edited in place and written back.
 * A real file picker cannot be driven, so window.showOpenFilePicker hands the page a handle of a file in the origin private file
 * system; queryPermission / requestPermission are wrapped to count the question (the browser's own prompt is not shown for such a file).
 *   tools/gpu-remote/run.sh --session mw1335 --lab --timeout 600 -- tools/cadcraft-test/browser-xref-inplace.mjs
 */
import fs from 'node:fs';
import { start, ok, near, finish } from './msg1206-harness.mjs';
const H = await start('mw1335', 'xref-inplace');
const t0 = Date.now();
const A = '/assets/apps/cadcraft/dev/';

/** plan.dwg made by the app's own writer, put in the origin private file system; the picker answers with its handle. */
const setup = (T, mode) => T.cc(async ([A, mode]) => {
  const { Doc } = await import(A + 'doc.js'); const { saveDwg } = await import(A + 'dwg-save.js');
  const d = new Doc();
  d.change('x', () => {
    d.setLayerState({ ...d.layerState(), list: [...d.layerState().list, { name: 'Walls', color: 1, on: true, frozen: false, locked: false, plot: true, linetype: 'Continuous', lineweight: -3 }] });
    for (const [x1, y1, x2, y2] of [[0, 0, 200, 0], [200, 0, 200, 120], [200, 120, 0, 120], [0, 120, 0, 0]]) d.add({ type: 'line', layer: 'Walls', x1, y1, x2, y2 });
    d.add({ type: 'circle', layer: 'Walls', cx: 50, cy: 50, r: 15 });
  });
  const bytes = saveDwg(d, { version: '2013' }).bytes;
  const dir = await navigator.storage.getDirectory();
  const h = await dir.getFileHandle('plan.dwg', { create: true });
  const w = await h.createWritable(); await w.write(bytes); await w.close();
  window.__asked = 0;
  FileSystemFileHandle.prototype.queryPermission = async () => 'prompt';
  FileSystemFileHandle.prototype.requestPermission = async () => { window.__asked++; return mode === 'deny' ? 'denied' : 'granted'; };
  if (mode === 'nohandle') window.showOpenFilePicker = undefined;
  else window.showOpenFilePicker = async () => [await (await navigator.storage.getDirectory()).getFileHandle('plan.dwg')];
  window.cadcraft.doc.load({ entities: [], layers: [{ name: '0' }] });
  window.cadcraft.host.zoomWindow({ x: -200, y: -60 }, { x: 560, y: 300 });
  return bytes.length;
}, [A, mode]);
const fileInfo = (T) => T.cc(async () => { const f = await (await (await navigator.storage.getDirectory()).getFileHandle('plan.dwg')).getFile(); return { size: f.size, mtime: f.lastModified, bytes: [...new Uint8Array(await f.arrayBuffer())] }; });
const readBytes = (T, bytes) => T.cc(async ([A, bytes]) => {
  const { readDwg } = await import(A + 'dwg/read.js'); const { importDwg } = await import(A + 'dwg-import.js');
  const u = new Uint8Array(bytes); const d = importDwg(readDwg(u), { versionTag: new TextDecoder().decode(u.subarray(0, 6)) });
  return { version: d.meta.version, entities: d.entities, layers: d.layers.map((l) => l.name) };
}, [A, bytes]);
const refs = (T) => T.cc(() => [...window.cadcraft.doc.model.values()].filter((e) => e.type === 'insert').map((e) => ({ id: e.id, block: e.block, x: e.x, rot: e.rot, clip: e.clip ? JSON.stringify(e.clip) : '' })));
const block = (T) => T.cc(() => window.cadcraft.doc.blocks.get('plan').entities);
const session = (T) => T.cc(() => { const d = window.cadcraft.doc, re = d.refEdit; return re ? { n: re.ids.size, objs: [...re.ids].map((i) => d.model.get(i)).filter(Boolean), current: d.layerState().current } : null; });
const until = (T, fn, ms = 20000) => T.page.waitForFunction(fn, undefined, { timeout: ms }).catch(() => console.log('  (waited in vain: ' + String(fn).slice(0, 90) + ')'));
const open = () => !!window.cadcraft.doc.refEdit, shut = () => !window.cadcraft.doc.refEdit;
const tail = async (T, n = 500) => (await T.history()).slice(-n);
async function attach(T, nohandle) {
  if (nohandle) {
    const [chooser] = await Promise.all([T.page.waitForEvent('filechooser', { timeout: 15000 }), T.typeCmd('XATTACH')]);
    const bytes = (await fileInfo(T)).bytes;
    await chooser.setFiles({ name: 'plan.dwg', mimeType: 'application/octet-stream', buffer: Buffer.from(bytes) });
  } else await T.typeCmd('XATTACH');
  await until(T, () => /Attach\/Overlay/.test(document.querySelector('[data-prompt], .cc-prompt')?.textContent || ''));
  await T.page.click('[data-cmd-input]'); await T.key('Enter'); await T.page.waitForTimeout(400);   // attach (not overlay)
  await T.typeCmd('0,0'); await T.page.waitForTimeout(600);
  await T.key('Escape'); await T.page.waitForTimeout(200);
  // a second reference of the link, turned a quarter; the first one gets a clip
  await T.cc(() => {
    const d = window.cadcraft.doc, first = [...d.model.values()].find((e) => e.type === 'insert' && e.block === 'plan');
    d.change('x', () => {
      d.update(first.id, { ...first, clip: { pts: [{ x: -10, y: -10 }, { x: 150, y: -10 }, { x: 150, y: 130 }, { x: -10, y: 130 }] } });
      d.add({ type: 'insert', layer: '0', color: null, block: 'plan', x: 450, y: 0, sx: 1, sy: 1, rot: Math.PI / 2 });
    });
  });
  await T.page.waitForTimeout(300);
}
const pickRef = (T, rot) => T.cc((rot) => { const d = window.cadcraft.doc; const e = [...d.model.values()].find((x) => x.type === 'insert' && (rot ? x.rot > 1 : x.rot < 1)); window.cadcraft.host.setSelection(new Set([e.id])); return e.id; }, rot);
const eraseCircle = async (T) => {
  await T.cc(() => { const d = window.cadcraft.doc; const c = [...d.refEdit.ids].map((i) => d.model.get(i)).find((e) => e?.type === 'circle'); window.cadcraft.host.setSelection(new Set([c.id])); });
  await T.typeCmd('ERASE'); await T.page.waitForTimeout(400);
};

try {
  const T = await H.open({});
  await setup(T, 'grant');
  await attach(T);
  let r = await refs(T);
  ok(r.length === 2 && r.every((x) => x.block === 'plan'), 'XATTACH through the picker, two references of plan', JSON.stringify(r) + (await tail(T)));
  const clipBefore = r.find((x) => x.rot < 1).clip;
  await pickRef(T, true);
  await T.typeCmd('REFEDIT'); await until(T, open); await T.page.waitForTimeout(500);
  let s = await session(T);
  ok(s && s.n === 5, 'REFEDIT on the turned reference: five objects in place', JSON.stringify(s?.n) + await tail(T));
  ok(await T.cc(() => !!document.querySelector('[data-refedit]:not([hidden])')), 'the banner is up');
  await T.shot('1-session');
  // move a wall end with its grip: the end at link (200,0) is at host (450,200) through the quarter turn; drop it at (450,240) = link (240,0)
  await T.clickAt(450, 100);   // the bottom wall, (0,0)-(200,0), shown from (450,0) up to (450,200)
  await T.clickAt(450, 200); await T.clickAt(450, 240);
  await T.key('Escape');
  // a new line: link (20,80)-(180,80) is host (370,20)-(370,180)
  await T.cc(() => window.cadcraft.doc.setLayer('plan|Walls', {}, { current: true }));   // the link's layer, picked as the current one
  await T.typeCmd('LINE'); await T.typeCmd('370,20'); await T.typeCmd('#370,180'); await T.key('Enter'); await T.page.waitForTimeout(400);
  let b = await block(T);
  const movedIn = b.some((e) => e.type === 'line' && near(e.x2, 240, 1e-3) && near(e.y2, 0, 1e-3));
  ok(movedIn, 'the wall end moved by its grip is in the link while editing', JSON.stringify(b.filter((e) => e.type === 'line').map((e) => [e.x1, e.y1, e.x2, e.y2])));
  ok(b.some((e) => e.type === 'line' && near(e.x1, 20, 1e-3) && near(e.y1, 80, 1e-3) && near(e.x2, 180, 1e-3) && e.layer === 'plan|0') === false && b.some((e) => e.type === 'line' && near(e.x1, 20, 1e-3) && near(e.y1, 80, 1e-3)), 'the new line is in the link in its own coordinates', JSON.stringify(b));
  const added = b.find((e) => e.type === 'line' && near(e.x1, 20, 1e-3) && near(e.y1, 80, 1e-3));
  ok(added?.layer === 'plan|Walls' && near(added.x2, 180, 1e-3), 'on the link\'s own layer', JSON.stringify(added));
  await T.shot('2-edited-both-copies');
  await T.typeCmd('UNDO'); await T.page.waitForTimeout(300);
  ok((await block(T)).length === 5, 'Undo in the session takes the line out of the link too');
  await T.typeCmd('REDO'); await T.page.waitForTimeout(300);
  ok((await block(T)).length === 6, 'Redo brings it back');
  const info0 = await fileInfo(T);
  await T.typeCmd('REFCLOSE'); await T.key('Enter'); await until(T, shut); await T.page.waitForTimeout(800);
  ok(await T.cc(() => window.__asked) === 1, 'write permission asked once', String(await T.cc(() => window.__asked)));
  ok(!(await session(T)), 'the session is over', await tail(T));
  const info1 = await fileInfo(T);
  ok(info1.mtime !== info0.mtime || info1.size !== info0.size, 'plan.dwg was written');
  const back = await readBytes(T, info1.bytes);
  ok(back.version === 'AC1027', 'still a 2013 DWG', back.version);
  ok(back.entities.some((e) => e.type === 'line' && near(e.x2, 240, 1e-3) && near(e.y2, 0, 1e-3)), 'the file holds the moved wall end, not turned', JSON.stringify(back.entities));
  const nl = back.entities.find((e) => e.type === 'line' && near(e.x1, 20, 1e-3) && near(e.y1, 80, 1e-3) && near(e.x2, 180, 1e-3));
  ok(nl && nl.layer === 'Walls', 'the file holds the new line on its own layer', JSON.stringify([nl, back.layers]));
  await T.cc(() => window.dispatchEvent(new Event('focus'))); await T.page.waitForTimeout(1500);
  ok(await T.cc(() => !document.querySelector('[data-xref-note]')) && !/has changed since/.test(await T.history()), 'no "file has changed" note for our own save');
  r = await refs(T);
  ok(r.find((x) => x.rot < 1).clip === clipBefore, 'the clip on the other reference is unchanged');
  ok(/does not go past it/.test(await tail(T)), 'the command line says Undo does not go past the save', await tail(T));
  const n1 = (await block(T)).length;
  await T.typeCmd('UNDO'); await T.page.waitForTimeout(300);
  ok((await block(T)).length === n1 && /Undo stops here/.test(await tail(T)), 'UNDO stops at the save', await tail(T, 200));
  await T.shot('3-after-save');

  // Discard
  const state = () => T.cc(() => JSON.stringify([[...window.cadcraft.doc.model.values()], [...window.cadcraft.doc.blocks], window.cadcraft.doc.layerState()]));
  const before = await state(), infoA = await fileInfo(T);
  await pickRef(T, false);
  await T.typeCmd('REFEDIT'); await until(T, open); await T.page.waitForTimeout(500);
  ok((await session(T))?.n === 6, 'a second session on the other reference', await tail(T));
  await eraseCircle(T);
  ok((await block(T)).length === 5, 'erased in the session');
  await T.page.locator('[data-refedit] [data-refedit-save="0"]').click(); await T.page.waitForTimeout(900);
  ok(!(await session(T)) && (await state()) === before, 'Discard (the banner): nothing changed in the drawing');
  const infoB = await fileInfo(T);
  ok(infoB.mtime === infoA.mtime && infoB.size === infoA.size, 'and nothing in the file');

  // changed on disk: refused with a Reload note
  await T.cc(async () => { const h = await (await navigator.storage.getDirectory()).getFileHandle('plan.dwg'); const f = await h.getFile(); const b = await f.arrayBuffer(); await new Promise((r) => setTimeout(r, 30)); const w = await h.createWritable(); await w.write(b); await w.close(); });
  await pickRef(T, true);
  await T.typeCmd('REFEDIT'); await T.page.waitForTimeout(900);
  ok(!(await session(T)) && /has changed since it was loaded: Reload/.test(await tail(T)) && await T.cc(() => !!document.querySelector('[data-xref-note-do="reload"]')), 'a file changed on disk is refused and Reload is offered', await tail(T));
  await T.page.locator('[data-xref-note-do="reload"]').click(); await T.page.waitForTimeout(1200);

  // the panel's button
  try {
    await T.page.click('[data-cmd-input]'); await T.key('Escape');
    await T.cc(() => window.cadcraft.host.setSelection(new Set()));
    await T.typeCmd('XREFPANEL'); await T.page.waitForTimeout(700);
    const btn = '[data-xref-panel] [data-xref-do="inplace"]';
    await T.shot('4-panel');
    await T.page.locator(btn).first().click(); await until(T, open); await T.page.waitForTimeout(500);
    ok(!!(await session(T)), 'Edit in place in the Linked drawings panel starts the session', await tail(T));
    await T.shot('5-from-panel');
    await T.page.locator('[data-refedit] [data-refedit-save="0"]').click({ timeout: 8000 }); await until(T, shut);
    // the right-click entry
    await pickRef(T, true);
    // a right click is Enter unless the setting says shortcut menu
    await T.cc(() => { const r = document.querySelector('input[name="ccRightClick"][value="menu"]'); r.checked = true; r.dispatchEvent(new Event('change', { bubbles: true })); });
    await pickRef(T, true);
    await T.page.mouse.click(700, 620, { button: 'right' }); await T.page.waitForTimeout(700);
    await T.shot('5b-right-click');
    ok(await T.cc(() => [...document.querySelectorAll('[role=menu] [role=menuitem], [role=menu] button')].some((x) => x.textContent.trim() === 'Edit in place' && x.offsetParent !== null)), 'right-click with a link reference selected offers Edit in place');
    await T.key('Escape');
  } catch (e) { ok(false, 'the panel and menu part', String(e.message).split('\n')[0]); }

  // "opening plan.dwg by itself"
  const final = (await fileInfo(T)).bytes;
  await T.cc(() => window.cadcraft.doc.load({ entities: [], layers: [{ name: '0' }] }));
  await T.page.locator('input[type=file]').first().setInputFiles({ name: 'plan.dwg', mimeType: 'application/octet-stream', buffer: Buffer.from(final) });
  await T.page.waitForTimeout(2000);
  const opened = await T.cc(() => [...window.cadcraft.doc.model.values()].map((e) => [e.type, e.layer, e.x1, e.y1, e.x2, e.y2]));
  ok(opened.length === 6 && opened.some((e) => e[0] === 'line' && near(e[4], 240, 1e-3)), 'plan.dwg opened by itself shows the edit', JSON.stringify(opened));
  await T.cc(() => window.cadcraft.host.zoomWindow({ x: -40, y: -40 }, { x: 280, y: 160 })); await T.page.waitForTimeout(500);
  await T.shot('6-plan-by-itself');
  await T.ctx.close();

  // no handle, and permission refused: a download
  for (const mode of ['nohandle', 'deny']) {
    const D = await H.open({});
    await setup(D, mode);
    await attach(D, mode === 'nohandle');
    await pickRef(D, true);
    await D.typeCmd('REFEDIT'); await until(D, open); await D.page.waitForTimeout(500);
    ok(!!(await session(D)), mode + ': the session starts', await tail(D));
    await eraseCircle(D);
    const i0 = await fileInfo(D);
    const [dl] = await Promise.all([D.page.waitForEvent('download', { timeout: 20000 }), (async () => { await D.typeCmd('REFCLOSE'); await D.key('Enter'); })()]);
    await D.page.waitForTimeout(600);
    const got = await readBytes(D, [...fs.readFileSync(await dl.path())]);
    ok(dl.suggestedFilename() === 'plan.dwg' && got.entities.length === 4 && !got.entities.some((e) => e.type === 'circle'), mode + ': Save gives plan.dwg as a download with the change', JSON.stringify([dl.suggestedFilename(), got.entities.length]));
    ok(/put it in place of the old file, then Reload/.test(await tail(D)), mode + ': and says what to do with it', await tail(D));
    const i1 = await fileInfo(D);
    ok(i1.mtime === i0.mtime && i1.size === i0.size, mode + ': the file is not written');
    ok(await D.cc(() => window.__asked) === (mode === 'deny' ? 1 : 0), mode + ': permission questions');
    await D.shot('7-' + mode);
    await D.ctx.close();
  }
} catch (e) { console.log('  FAIL threw: ' + (e.stack || e)); process.exitCode = 1; }
await H.done();
console.log('wall clock ' + ((Date.now() - t0) / 1000).toFixed(1) + ' s');
finish();
