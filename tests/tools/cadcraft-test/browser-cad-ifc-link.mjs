#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * MW.1364 in the lab app: an IFC model linked as a plan through XATTACH, its dialog, the Linked drawings panel, save and reopen,
 * the changed-on-disk note, bind, a second level, nested. The model is written by ifc-link-fixture.mjs.
 *   tools/gpu-remote/run.sh --session mw1364 --lab --timeout 600 -- tools/cadcraft-test/browser-cad-ifc-link.mjs
 */
import { start, ok, finish } from './msg1206-harness.mjs';
import { ifcFixture } from './ifc-link-fixture.mjs';
const H = await start('mw1364', 'cad-ifc-link');
const t0 = Date.now();
try {
  const T = await H.open({});
  const { page } = T;
  const house = Buffer.from(ifcFixture()), thick = ifcFixture({ thick: 300 });
  const file = (name, buffer) => ({ name, mimeType: 'application/octet-stream', buffer });
  const noPicker = () => page.evaluate(() => { window.showOpenFilePicker = undefined; });
  await noPicker();
  const wait = (ms) => page.waitForTimeout(ms);
  const choose = async (trigger, files) => { const [fc] = await Promise.all([page.waitForEvent('filechooser', { timeout: 20000 }), trigger()]); await fc.setFiles(files); };
  const ask = () => page.waitForSelector('[data-ifc-ask]', { timeout: 30000 });
  const settle = async () => { await page.waitForFunction(() => !document.querySelector('[data-ifc-progress]'), null, { timeout: 40000 }); await wait(500); };
  const links = () => T.cc(() => { const d = window.cadcraft.doc; return [...d.blocks.values()].filter((b) => b.xref).map((b) => ({ name: b.name, n: b.entities.length, ifc: b.xref.ifc || null, loaded: b.xref.loaded !== false && b.entities.length > 0 })); });
  /** Gaps in wall n (y = n * 2000) of link `name`, and the wall's thickness. */
  const wall = (name, n) => T.cc(([name, n]) => {
    const d = window.cadcraft.doc, es = d.blocks.get(name)?.entities || [];
    const w = es.filter((e) => /IFC-Wall$/.test(e.layer) && e.type === 'poly' && e.pts.every((p) => Math.abs(p.y - n * 2000) <= 200));
    const s = w.map((e) => [Math.min(...e.pts.map((p) => p.x)), Math.max(...e.pts.map((p) => p.x))]).sort((a, b) => a[0] - b[0]);
    const ys = w.flatMap((e) => e.pts.map((p) => p.y));
    return { gaps: s.slice(1).map((v, i) => Math.round(s[i][1]) + '-' + Math.round(v[0])).join(), thick: ys.length ? Math.max(...ys) - Math.min(...ys) : 0 };
  }, [name, n]);
  const fit = async () => { await T.cc(() => window.cadcraft.host.zoomWindow({ x: -2000, y: -2000 }, { x: 16000, y: 22000 })); await wait(500); };
  const saved = async (fmt) => Buffer.from(await T.cc(async (fmt) => {
    const A = '/assets/apps/cadcraft/dev/';
    if (fmt === 'dwg') return [...(await import(A + 'dwg-save.js')).saveDwg(window.cadcraft.doc, { version: '2018' }).bytes];
    return [...new TextEncoder().encode((await import(A + 'dxf2000.js')).writeDxf2000(window.cadcraft.doc).text)];
  }, fmt));
  const openFile = async (name, buffer) => {
    await page.locator('input[type=file]').first().setInputFiles(file(name, buffer));
    await page.waitForFunction((n) => window.cadcraft.doc.meta.source === n, name, { timeout: 30000 });
    await wait(900);
    await page.evaluate(() => document.querySelectorAll('dialog[open]').forEach((d) => d.close()));
  };
  const attach = async (level, extra = null) => {
    await choose(() => T.typeCmd('XATTACH'), file('house.ifc', house));
    await ask();
    if (level) await page.selectOption('[data-ifc-level]', level);
    if (extra) await extra();
    await page.click('[data-ifc-go]');
    await settle();
    await page.click('[data-cmd-input]'); await T.key('Enter');   // Attach
    await T.typeCmd('0,0');
    await wait(500);
  };
  await T.cc(() => { window.cadcraft.doc.meta.units = 'millimeters'; });

  console.log('== 1. XATTACH an IFC file');
  await choose(() => T.typeCmd('XATTACH'), file('house.ifc', house));
  await ask();
  const opts = await page.$$eval('[data-ifc-level] option', (o) => o.map((x) => x.textContent));
  ok(opts.length === 2 && /Level 1.*25/.test(opts[0]) && /Level 2.*3000/.test(opts[1]), 'the dialog lists both levels', JSON.stringify(opts));
  ok(await page.inputValue('[data-ifc-cut]') === '1200' && await page.isChecked('[data-ifc-below]'), 'cut height 1200 and below on');
  await T.shot('1-dialog');
  await page.click('[data-ifc-no]'); await wait(500);
  ok((await links()).length === 0, 'Cancel links nothing');
  await T.key('Escape');
  await attach(null);
  let l = await links();
  ok(l.length === 1 && l[0].name === 'house-Level 1' && l[0].loaded && l[0].ifc?.cut === 1200, 'linked as house-Level 1', JSON.stringify(l));
  ok((await wall('house-Level 1', 0)).gaps === '1000-1900' && (await wall('house-Level 1', 4)).gaps === '2000-3200' && (await wall('house-Level 1', 9)).gaps === '', 'open at doors and at the windows the cut crosses');
  ok(Math.abs((await wall('house-Level 1', 10)).thick - 200) < 0.1, 'wall faces 200 apart');
  ok(await T.cc(() => ['Wall', 'Door', 'Window', 'Column', 'Slab-below', 'Stair-below'].every((k) => window.cadcraft.doc.layers.has('house-Level 1|IFC-' + k))), 'layers by element kind');
  ok(await T.cc(() => { const d = window.cadcraft.doc; return [...d.model.values()].filter((e) => e.type === 'insert' && e.block === 'house-Level 1' && e.sx === 1 && e.x === 0).length === 1; }), 'one reference at 0,0, scale 1');
  const hist = await T.history();
  ok(/house\.ifc: Level 1, 24 elements drawn/.test(hist) && !/could not be cut/.test(hist), 'the history says what was read', hist.slice(-300));
  await fit(); await T.shot('2-plan-1200');

  console.log('== 1b. XCLIP the link');
  await T.typeCmd('XCLIP'); await T.typeCmd('ALL'); await T.key('Enter'); await T.key('Enter'); await T.key('Enter');
  await T.typeCmd('-2000,-2000'); await T.typeCmd('6000,7000'); await wait(400);
  ok(await T.cc(() => [...window.cadcraft.doc.model.values()].some((e) => e.type === 'insert' && e.clip?.pts?.length === 4)), 'XCLIP clips the IFC link');
  await fit(); await T.shot('2b-clipped');
  await T.cc(() => window.cadcraft.doc.undo());

  console.log('== 2. Plan settings: cut at 2500');
  await T.typeCmd('XREFPANEL'); await page.waitForSelector('[data-xref-panel]');
  ok(await page.isVisible('[data-xref-panel] [data-xref-do="plan"]'), 'the panel has Plan settings for an IFC link');
  await T.shot('3-panel');
  await choose(() => page.click('[data-xref-panel] [data-xref-do="plan"]'), file('house.ifc', house));
  await ask();
  ok(await page.inputValue('[data-ifc-cut]') === '1200' && await page.inputValue('[data-ifc-level]') === 'Level 1', 'it starts from the link\'s choices');
  await page.fill('[data-ifc-cut]', '2500'); await page.click('[data-ifc-go]'); await settle();
  await page.click('[data-xref-panel] [data-xref-do="close"]'); await wait(300);
  ok((await wall('house-Level 1', 0)).gaps === '' && (await wall('house-Level 1', 9)).gaps === '2000-3200', 'door gaps close, the high window opens');
  ok((await links())[0].ifc.cut === 2500, 'the link remembers 2500');
  await fit(); await T.shot('4-plan-2500');

  console.log('== 3. save as DWG and DXF, reopen, reload with no questions');
  const files = { dwg: await saved('dwg'), dxf: await saved('dxf') };
  for (const fmt of ['dwg', 'dxf']) {
    await openFile('saved.' + fmt, files[fmt]);
    l = await links();
    ok(l.length === 1 && !l[0].loaded && l[0].ifc?.cut === 2500 && l[0].ifc?.level === 'Level 1', fmt + ': a link that is not loaded, with its choices', JSON.stringify(l));
    await T.typeCmd('XREF'); await wait(200);
    await choose(() => T.typeCmd('R'), file('house.ifc', house));
    await wait(800); await settle();
    l = await links();
    ok(l[0].loaded && (await wall('house-Level 1', 9)).gaps === '2000-3200' && !(await page.$('[data-ifc-ask]')), fmt + ': Reload brings the same plan and asks nothing', JSON.stringify(l));
    await T.key('Escape');
  }

  console.log('== 4. the file changes on disk');
  await T.cc(() => { window.__ifc = null; });
  await page.evaluate((text) => {
    window.__ifc = new File([text], 'house.ifc', { lastModified: 1000 });
    window.showOpenFilePicker = async () => [{ name: 'house.ifc', getFile: async () => window.__ifc }];
  }, house.toString());
  await T.typeCmd('XREFPANEL'); await page.waitForSelector('[data-xref-panel]');
  await page.click('[data-xref-panel] [data-xref-do="reload"]'); await wait(800); await settle();
  await page.click('[data-xref-panel] [data-xref-do="close"]'); await wait(300);
  await page.evaluate((text) => { window.__ifc = new File([text], 'house.ifc', { lastModified: 5000 }); return window.cadcraft.host.xrefUi.check(); }, thick);
  await page.waitForSelector('[data-xref-note]', { timeout: 15000 }).catch(() => {});
  ok(!!(await page.$('[data-xref-note="house-Level 1"]')), 'the note says the file changed');
  await T.shot('5-changed-note');
  await page.click('[data-xref-note-do="reload"]'); await wait(800); await settle();
  ok(Math.abs((await wall('house-Level 1', 0)).thick - 300) < 0.1, 'Reload shows the thicker wall', JSON.stringify(await wall('house-Level 1', 0)));
  await noPicker();

  console.log('== 5. a second level, layer freeze, bind');
  await attach('Level 2');
  l = await links();
  ok(l.some((x) => x.name === 'house-Level 2' && x.n === 2) && l.length === 2, 'the second level is a second link', JSON.stringify(l));
  await T.cc(() => { const d = window.cadcraft.doc; d.change('LAYER', () => d.setLayer('house-Level 1|IFC-Wall', { frozen: true })); window.cadcraft.view.invalidate(true); });
  await fit(); await T.shot('6-walls-frozen');
  await T.cc(() => window.cadcraft.doc.undo());
  await T.typeCmd('XREFPANEL'); await page.waitForSelector('[data-xref-panel]');
  await page.click('[data-xref-panel] [data-xref-row="house-Level 1"]');
  await page.click('[data-xref-panel] [data-xref-do="bind"]'); await wait(400);
  await page.click('[data-xref-panel] [data-xref-do="close"]'); await wait(300);
  ok(await T.cc(() => { const d = window.cadcraft.doc; return !d.blocks.get('house-Level 1').xref && d.layers.has('house-Level 1$0$IFC-Wall'); }), 'bind: an ordinary block with $0$ layers');

  console.log('== 6. nested: a drawing that links a drawing holding the link');
  await openFile('B.dwg', files.dwg);
  await T.typeCmd('XREF'); await wait(200);
  await choose(() => T.typeCmd('R'), file('house.ifc', house)); await wait(800); await settle(); await T.key('Escape');
  const B = await saved('dwg');
  const blank = Buffer.from(await T.cc(async () => { const A = '/assets/apps/cadcraft/dev/'; const { Doc } = await import(A + 'doc.js'); const d = new Doc(); d.meta.units = 'millimeters'; return [...(await import(A + 'dwg-save.js')).saveDwg(d, { version: '2018' }).bytes]; }));
  await openFile('C.dwg', blank);
  await choose(() => T.typeCmd('XATTACH'), file('B.dwg', B));
  await wait(600);
  await page.click('[data-cmd-input]'); await T.key('Enter');
  await page.waitForSelector('[data-xref-ask]', { timeout: 20000 });
  await choose(() => page.click('[data-xref-choose]'), file('house.ifc', house));
  await wait(800); await settle();
  await T.typeCmd('0,0'); await wait(600);
  l = await links();
  ok(l.some((x) => x.name === 'B|house-Level 1' && x.n > 20 && x.ifc?.cut === 2500), 'the model shows nested, with its cut height', JSON.stringify(l));
  await fit(); await T.shot('7-nested');

  console.log('== 7. a model far from 0,0, placed at the picked point');
  await openFile('far.dwg', blank);
  await choose(() => T.typeCmd('XATTACH'), file('far.ifc', Buffer.from(ifcFixture({ origin: [5000000, 7000000] }))));
  await ask();
  ok(await page.isVisible('[data-ifc-corner]'), 'the dialog offers the picked point');
  await page.check('[data-ifc-corner]'); await page.click('[data-ifc-go]'); await settle();
  await page.click('[data-cmd-input]'); await T.key('Enter'); await T.typeCmd('100,100'); await wait(500);
  const far = await T.cc(() => { const d = window.cadcraft.doc, b = d.blocks.get('far-Level 1'); return { base: b?.base, x: b?.entities.find((e) => e.type === 'poly')?.pts[0].x, ifc: b?.xref.ifc }; });
  ok(far.base?.x > 4999000 && far.x > 4999000 && far.ifc?.base?.x === far.base.x, 'its corner is the base, and the link keeps it', JSON.stringify(far));

  console.log('== 8. Cancel while reading');
  await T.cc(() => { window.__W = window.Worker; window.Worker = class { postMessage() {} terminate() {} }; });
  await choose(() => T.typeCmd('XATTACH'), file('slow.ifc', house));
  await page.waitForSelector('[data-ifc-stop]', { timeout: 10000 });
  await page.click('[data-ifc-stop]'); await wait(500);
  await T.cc(() => { window.Worker = window.__W; });
  ok(!(await page.$('[data-ifc-progress]')) && !(await links()).some((x) => /slow/.test(x.name)), 'Cancel stops the reading and links nothing');
} catch (e) {
  ok(false, 'the run stopped', String(e?.stack || e).slice(0, 700));
}
console.log('took ' + Math.round((Date.now() - t0) / 1000) + ' s');
await H.done();
finish();
