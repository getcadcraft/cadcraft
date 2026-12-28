#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/** s-3363 linked drawings load again on reopen (nested too); s-3371 continuous dimensions as an option. Lab CadCraft.
 *  File handles are stood in for by real ones from the browser's private storage.
 *  flock /var/lock/cadcraft-browser.lock node tools/cadcraft-test/browser-msg1227-xref-dim.mjs */
import { start, ok, finish } from './msg1206-harness.mjs';
const H = await start('msg1227a', 'msg1227-a');
try {
  const file = (name, buffer) => ({ name, mimeType: 'application/octet-stream', buffer });
  const stub = () => {
    window.showOpenFilePicker = async () => {
      const root = await navigator.storage.getDirectory();
      return Promise.all((window.__pick || []).map((n) => root.getFileHandle(n)));
    };
    const q = FileSystemHandle.prototype.queryPermission;
    FileSystemHandle.prototype.queryPermission = async function (o) { return localStorage.getItem('t-perm') === 'prompt' && !window.__allowed ? 'prompt' : (q ? q.call(this, o) : 'granted'); };
    FileSystemHandle.prototype.requestPermission = async function () { window.__asked = (window.__asked || 0) + 1; window.__allowed = true; return 'granted'; };
  };
  let ctx = null;
  const openPage = async () => {
    const T = await H.open(ctx ? { ctx } : {});
    if (!ctx) ctx = T.ctx;
    await T.page.evaluate(stub);
    return T;
  };
  let T = await openPage();
  const shown = () => T.cc(() => { const d = window.cadcraft.doc; const out = {}; const walk = (ents) => { for (const e of ents) { if (e.type === 'line') out[e.layer] = (out[e.layer] || 0) + 1; else if (e.type === 'insert') walk(d.blocks.get(e.block)?.entities || []); } }; walk(d.model.values()); return out; });
  const make = async (tag, n, y, links = []) => Buffer.from(await T.cc(async ([tag, n, y, links]) => {
    const A = '/assets/apps/cadcraft/dev/'; const { Doc } = await import(A + 'doc.js'); const { saveDwg } = await import(A + 'dwg-save.js');
    const d = new Doc(); d.meta.units = 'millimeters';
    d.change('x', () => {
      d.setLayerState({ ...d.layerState(), list: [...d.layerState().list, { name: tag, color: 3, on: true, frozen: false, locked: false, plot: true, linetype: 'Continuous', lineweight: -3 }] });
      for (let i = 0; i < n; i++) d.add({ type: 'line', layer: tag, x1: 0, y1: y + i * 8, x2: 300, y2: y + i * 8 });
      for (const [name, path] of links) { d.defineBlock({ name, base: { x: 0, y: 0 }, entities: [], xref: { path } }); d.add({ type: 'insert', layer: '0', color: null, block: name, x: 0, y: 0, sx: 1, sy: 1, rot: 0 }); }
    });
    return [...saveDwg(d, { version: '2018' }).bytes];
  }, [tag, n, y, links]));
  const openFile = async (name, buffer) => {
    await T.page.locator('input[type=file]').first().setInputFiles(file(name, buffer));
    await T.page.waitForFunction((n) => window.cadcraft.doc.meta.source === n, name);
    await T.page.waitForTimeout(1500);
  };
  const card = () => T.page.locator('[data-xref-again-card]');
  const loadedBoth = (s) => s['Unit|Walls'] === 3 && s['Unit|Door|Leaf'] === 2;

  const Door = await make('Leaf', 2, 60);
  const Unit = await make('Walls', 3, 0, [['Door', 'Door.dwg']]);
  await T.cc(async (files) => { const root = await navigator.storage.getDirectory(); for (const [n, b] of files) { const w = await (await root.getFileHandle(n, { create: true })).createWritable(); await w.write(new Uint8Array(b)); await w.close(); } }, [['Unit.dwg', [...Unit]], ['Door.dwg', [...Door]]]);

  console.log('== attach Unit (with Door inside) in a new drawing, save as D2');
  await T.cc(() => { window.__pick = ['Unit.dwg']; });
  await T.typeCmd('XATTACH'); await T.page.waitForTimeout(900); await T.key('Enter'); await T.page.waitForSelector('[data-xref-ask][open]');
  await T.cc(() => { window.__pick = ['Door.dwg']; });
  await T.page.click('[data-xref-choose]'); await T.page.waitForTimeout(900);
  await T.typeCmd('0,0'); await T.page.waitForTimeout(500);
  ok(loadedBoth(await shown()), 'attached with the nested link', JSON.stringify(await shown()));
  const D2 = Buffer.from(await T.cc(async () => [...(await import('/assets/apps/cadcraft/dev/dwg-save.js')).saveDwg(window.cadcraft.doc, { version: '2018' }).bytes]));

  console.log('== open D2 again in a new page: browser still allows');
  await T.page.close(); T = await openPage();
  await openFile('D2.dwg', D2);
  ok(loadedBoth(await shown()) && await card().count() === 0, 'loads by itself, nested too, no card', JSON.stringify(await shown()) + await T.history());
  ok(!(await T.cc(() => window.cadcraft.doc.dirty)), 'opening is not an edit');
  await T.shot('xref-1-auto');

  console.log('== permission must be asked again (browser was closed)');
  await T.cc(() => localStorage.setItem('t-perm', 'prompt'));
  await T.page.close(); T = await openPage();
  await openFile('D2.dwg', D2);
  ok(await card().count() === 1 && /Unit\.dwg/.test(await card().textContent()), 'card names the file');
  await T.shot('xref-2-card-allow');
  await T.page.click('[data-xref-again="load"]'); await T.page.waitForTimeout(1500);
  ok(loadedBoth(await shown()) && await card().count() === 0, 'one click loads both', JSON.stringify(await shown()) + (await card().count() ? await card().textContent() : ''));
  await T.cc(() => localStorage.removeItem('t-perm'));

  console.log('== a computer that has not seen the files');
  await T.cc(() => new Promise((done) => { const q = indexedDB.deleteDatabase('cc-xref-files'); q.onsuccess = q.onblocked = () => done(); }));
  await T.page.close(); T = await openPage();
  await openFile('D2.dwg', D2);
  ok(await card().count() === 1 && await T.page.locator('[data-xref-again="choose"]').count() === 1, 'card offers Choose files');
  await T.shot('xref-3-card-choose');
  await T.cc(() => { window.__pick = ['Unit.dwg', 'Door.dwg']; });
  await T.page.click('[data-xref-again="choose"]'); await T.page.waitForTimeout(1500);
  ok(loadedBoth(await shown()) && await card().count() === 0, 'both chosen at once, both show', JSON.stringify(await shown()));
  await T.page.close(); T = await openPage();
  await openFile('D2.dwg', D2);
  ok(loadedBoth(await shown()), 'next open loads by itself');

  console.log('== a browser without file handles');
  await T.page.close(); T = await openPage();
  await T.cc(() => new Promise((done) => { const q = indexedDB.deleteDatabase('cc-xref-files'); q.onsuccess = q.onblocked = () => done(); }));
  await T.cc(() => { window.showOpenFilePicker = undefined; });
  await openFile('D2.dwg', D2);
  const [fc] = await Promise.all([T.page.waitForEvent('filechooser'), T.page.click('[data-xref-again="choose"]')]);
  await fc.setFiles([file('Unit.dwg', Unit)]); await T.page.waitForTimeout(1500);
  ok((await shown())['Unit|Walls'] === 3 && await card().count() === 1 && /Door\.dwg/.test(await card().textContent()), 'Unit loads; the card then asks for Door', (await card().count() ? await card().textContent() : 'no card'));
  const [fc2] = await Promise.all([T.page.waitForEvent('filechooser'), T.page.click('[data-xref-again="choose"]')]);
  await fc2.setFiles([file('Door.dwg', Door)]); await T.page.waitForTimeout(1500);
  ok(loadedBoth(await shown()) && await card().count() === 0, 'Door loads too', JSON.stringify(await shown()));

  console.log('== s-3371 dimensions');
  await T.page.close(); T = await openPage();
  await T.cc(() => localStorage.removeItem('cc-dim-continuous'));
  const dims = () => T.cc(() => [...window.cadcraft.doc.model.values()].filter((e) => e.type === 'dim').length);
  const run = async (...words) => { for (const w of words) { if (w === '') { await T.page.click('[data-cmd-input]'); await T.key('Enter'); } else await T.typeCmd(w); } await T.page.waitForTimeout(250); };
  await run('DLI', '0,0', '100,0', '50,40');
  ok(await dims() === 1, 'default: one dimension, command ends', String(await dims()));
  await run('DLI');
  const p = await T.prompt() + (await T.history()).slice(-300);
  ok(/Continuous: off/.test(p), 'the option shows in the prompt', p);
  await T.shot('dim-1-prompt');
  await T.page.getByText('Continuous: off').last().click().catch(async () => T.typeCmd('C'));
  await T.page.waitForTimeout(250);
  ok(await T.cc(() => localStorage.getItem('cc-dim-continuous')) === '1', 'clicking the option switches it on');
  await run('0,0', '100,0', '50,60', '180,0', '260,0', '330,0', '');
  ok(await dims() === 5, 'first + three continued, Enter ends', String(await dims()));
  await T.shot('dim-2-chain');
  await run('DAL', '0,100', '100,100', '50,130', '180,100', 'U', '200,100', '');
  ok(await dims() === 7, 'aligned continues; U takes one back', String(await dims()));
  await T.page.close(); T = await openPage();
  await run('DLI', '0,0', '100,0', '50,40', '150,0');
  await T.key('Escape');
  ok(await dims() === 2, 'remembered after a reload; Esc keeps what was placed', String(await dims()));
  await run('DLI', 'C', '0,0', '100,0', '50,40');
  ok(await dims() === 3, 'switched off again: one at a time', String(await dims()));
  await run('L', '0,0', '10,10', '');
  ok(await T.cc(() => [...window.cadcraft.doc.model.values()].some((e) => e.type === 'line')), 'command line free afterwards');
} catch (e) { ok(false, 'script ran to the end', String(e.stack || e).slice(0, 600)); }
await H.done();
finish();
