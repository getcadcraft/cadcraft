#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * MW.1401, Content from a drawing: pictures, in /lab/cadcraft. Run by browser-drawing-content.mjs at its end, or alone:
 *   tools/gpu-remote/run.sh --session mw1401 --lab --timeout 600 -- tools/cadcraft-test/browser-drawing-content-pics.mjs
 */
import path from 'node:path'; import fs from 'node:fs'; import os from 'node:os'; import { pathToFileURL } from 'node:url';
import { start, ok, finish, REPO } from './msg1206-harness.mjs';
// gpu-with: tools/cadcraft-test/fixtures/content
const FIX = path.join(REPO, 'tools/cadcraft-test/fixtures/content/pics');

export async function picturesSection(H) {
  const T = await H.open({});
  const { page, cc } = T;
  const noPickers = () => cc(() => { delete window.showOpenFilePicker; delete window.showSaveFilePicker; });
  await noPickers();
  const dlg = page.locator('dialog[data-content]');
  const row = (name) => dlg.locator(`[data-content-kind="pictures"] li[data-content-row="${name}"]`);
  const inserts = () => cc(() => { const d = window.cadcraft.doc; return d.all().filter((e) => e.type === 'insert').map((e) => ({ block: e.block, x: e.x, y: e.y, sx: e.sx, file: d.blocks.get(e.block)?.entities.find((q) => q.pic)?.pic.file, ux: d.blocks.get(e.block)?.entities.find((q) => q.pic)?.pic.ux })); });
  const store = () => cc(() => [...(window.cadcraft.doc.pictures || [])].map(([k, r]) => [k, r.w, r.h]));
  const choose = async (file) => { const ch = page.waitForEvent('filechooser'); await dlg.locator('[data-content-choose]').click(); await (await ch).setFiles(file); };
  const openSource = async () => { await T.typeCmd('CONTENT'); if (!(await dlg.locator('[data-content-file]').count())) await dlg.locator('[data-content-recent]').selectOption({ label: 'pics.dxf' }); await row('logo.png').waitFor({ timeout: 30000 }); };

  console.log('== pictures: list, missing, Add the picture files');
  await T.typeCmd('CONTENT');
  await choose(path.join(FIX, 'pics.dxf'));
  await row('logo.png').waitFor({ timeout: 30000 });
  const text = await dlg.locator('[data-content-kind="pictures"]').textContent();
  ok(await dlg.locator('[data-content-kind="pictures"] li[data-content-row]').count() === 3 && /40 × 20 pixels · placed 1 time · file missing/.test(text), 'three pictures with size, times placed, missing', text.slice(0, 300));
  await T.shot('pics-1-missing');
  await row('logo.png').locator('input').check();
  await dlg.locator('[data-content-bring]').click();
  ok(/Not brought in, the picture file is missing: logo\.png/.test(await dlg.locator('[data-content-status]').textContent()), 'without its file it is refused by name', await dlg.locator('[data-content-status]').textContent());
  await dlg.locator('[data-content-addpics]').click();
  const give = page.waitForEvent('filechooser');
  await page.getByRole('button', { name: 'Choose files' }).click();
  await (await give).setFiles(['logo.png', 'stamp.png', 'photo.png'].map((n) => path.join(FIX, n)));
  await page.waitForFunction(() => { const d = document.querySelector('dialog[data-content] [data-content-kind="pictures"]'); return d && !/file missing/.test(d.textContent); });
  ok(await dlg.locator('[data-content-addpics]').count() === 0, 'after the files nothing is missing');
  await T.shot('pics-2-added');

  console.log('== bring one in at a clicked point, one Undo');
  await row('logo.png').locator('input').check();
  ok(await dlg.locator('[data-content-picplace]').isChecked(), 'Place is ticked');
  await dlg.locator('[data-content-bring]').click();
  await page.waitForFunction(() => window.cadcraft.engine?.running === 'CONTENT' && window.cadcraft.engine.expects === 'point');
  await T.clickAt(100, 100);
  await page.waitForFunction(() => !window.cadcraft.engine.busy);
  let ins = await inserts();
  ok(ins.length === 1 && /logo\.png$/.test(ins[0].file) && Math.abs(ins[0].ux * ins[0].sx * 40 - 400) < 1e-6, 'placed once, 400 wide as in the other drawing', JSON.stringify(ins));
  ok(Math.abs(ins[0].x - 100) < 5 && Math.abs(ins[0].y - 100) < 5, 'at the clicked point', JSON.stringify(ins));
  await page.waitForTimeout(500);
  await T.shot('pics-3-placed');
  await T.typeCmd('U');
  ok((await inserts()).length === 0, 'one Undo removes it');

  console.log('== the block brings its picture');
  await openSource();
  await dlg.locator('[data-content-kind="blocks"] li[data-content-row="TITLE"] [data-content-place]').click();
  await page.waitForFunction(() => window.cadcraft.engine?.running === 'INSERT' && window.cadcraft.engine.expects === 'point');
  await T.typeCmd('200,200');
  for (let i = 0; i < 4 && await cc(() => window.cadcraft.engine.busy); i++) await T.key('Enter');
  const inner = await cc(() => { const d = window.cadcraft.doc; const e = d.blocks.get('TITLE')?.entities.find((q) => q.type === 'insert'); const f = d.blocks.get(e?.block)?.entities.find((q) => q.pic)?.pic.file; return { block: e?.block, file: f, has: !!(f && d.pictures?.has(f.toLowerCase())) }; });
  ok(inner.file === 'photo.png' && inner.has, 'the picture inside TITLE has its bytes', JSON.stringify(inner));
  await cc(() => window.cadcraft.host.zoomWindow({ x: 180, y: 180 }, { x: 240, y: 230 }));
  await page.waitForTimeout(700);
  await T.shot('pics-4-block');
  await cc(() => window.cadcraft.host.zoomWindow({ x: -80, y: -80 }, { x: 420, y: 380 }));

  console.log('== another picture of the same name');
  const ch = page.waitForEvent('filechooser');
  await T.typeCmd('IMAGEATTACH');
  await T.typeCmd('F').catch(() => {});
  await (await ch).setFiles(path.join(FIX, 'different', 'logo.png'));
  await page.waitForFunction(() => window.cadcraft.engine.expects === 'point');
  await T.typeCmd('0,250'); await T.typeCmd('60'); await T.typeCmd('0');
  await openSource();
  await row('logo.png').locator('input').check();
  await dlg.locator('[data-content-bring]').click();
  await page.waitForFunction(() => window.cadcraft.engine?.running === 'CONTENT' && window.cadcraft.engine.expects === 'point');
  await T.typeCmd('0,0');
  ins = await inserts();
  const files = ins.map((i) => i.file).sort();
  const st = await store();
  ok(files.includes('logo-2.png') && files.some((f) => f === 'logo.png') && st.some((s) => s[0] === 'logo.png' && s[1] === 12) && st.some((s) => s[0] === 'logo-2.png' && s[1] === 40), 'the other comes in as logo-2.png, the first is unchanged', JSON.stringify([files, st]));
  ok(/came in as logo-2\.png/.test(await T.history()) && /saving also writes the pictures/.test(await T.history()), 'the report says the new name and that Save writes the files');
  await page.waitForTimeout(500);
  await T.shot('pics-5-renamed');

  console.log('== not placed: kept, offered by IMAGEATTACH');
  await openSource();
  await row('stamp.png').locator('input').check();
  await dlg.locator('[data-content-picplace]').uncheck();
  const n0 = (await inserts()).length;
  await dlg.locator('[data-content-bring]').click();
  ok((await inserts()).length === n0 && (await store()).some((s) => s[0] === 'stamp.png'), 'kept with the drawing, not placed', await dlg.locator('[data-content-status]').textContent());
  await dlg.locator('[data-content-close]').click();
  await T.typeCmd('IMAGEATTACH');
  const q = await T.prompt() + ' ' + await T.history();
  const labels = await cc(() => window.cadcraft.engine.waiting?.opts?.options?.map((o) => o.label || o.name || String(o)) || []);
  ok(/Place a picture from/.test(q), 'IMAGEATTACH asks where from', JSON.stringify(labels));
  const key = await cc(() => { const o = window.cadcraft.engine.waiting?.opts?.options || []; return (o.find((x) => String(x.label ?? x.name ?? '').includes('stamp.png'))?.key) || ''; });
  await T.typeCmd(key);
  await page.waitForFunction(() => window.cadcraft.engine.expects === 'point');
  await T.typeCmd('300,0'); await T.typeCmd('30'); await T.typeCmd('0');
  ok((await inserts()).some((i) => i.file === 'stamp.png'), 'the kept picture is placed without choosing a file', JSON.stringify([key, labels]));

  console.log('== save, open again');
  const got = [];
  page.on('download', async (d) => { const to = path.join(os.tmpdir(), 'mw1401-' + process.pid + '-' + d.suggestedFilename()); await d.saveAs(to); got.push({ name: d.suggestedFilename(), path: to }); });
  await noPickers();
  const before = await inserts();
  await cc(() => document.activeElement?.blur());
  await page.keyboard.press('Control+s');
  await page.waitForTimeout(1500);
  const save = page.locator('dialog[open] button.btn-plot').first();
  if (!got.length && await save.count()) { await T.shot('pics-6a-save-dialog'); await save.click(); }
  await page.waitForTimeout(3000);
  const drawing = got.find((g) => /\.(dwg|dxf)$/i.test(g.name));
  ok(!!drawing && got.some((g) => g.name === 'logo-2.png') && got.some((g) => g.name === 'stamp.png'), 'Save writes the drawing and the pictures beside it', JSON.stringify(got.map((g) => g.name)));
  await T.shot('pics-6-saved');
  if (drawing) {
    const T2 = await H.open({});
    await T2.cc(() => { delete window.showOpenFilePicker; });
    const oc = T2.page.waitForEvent('filechooser');
    await T2.typeCmd('OPEN');
    const file = { name: drawing.name, mimeType: 'application/octet-stream', buffer: fs.readFileSync(drawing.path) };
    await (await oc).setFiles(file);
    const btn = T2.page.getByRole('button', { name: 'Choose files' });
    await btn.waitFor({ timeout: 30000 });
    const gc = T2.page.waitForEvent('filechooser');
    await btn.click();
    await (await gc).setFiles(got.filter((g) => /\.png$/i.test(g.name)).map((g) => ({ name: g.name, mimeType: 'image/png', buffer: fs.readFileSync(g.path) }))
      .concat([{ name: 'logo.png', mimeType: 'image/png', buffer: fs.readFileSync(path.join(FIX, 'different', 'logo.png')) }].filter((x) => !got.some((g) => g.name === x.name)))
      .concat([{ name: 'photo.png', mimeType: 'image/png', buffer: fs.readFileSync(path.join(FIX, 'photo.png')) }].filter((x) => !got.some((g) => g.name === x.name))));
    await T2.page.waitForTimeout(1500);
    const after = await T2.cc(() => { const d = window.cadcraft.doc; return d.all().filter((e) => e.type === 'insert').map((e) => d.blocks.get(e.block)?.entities.find((q) => q.pic)?.pic.file || e.block); });
    const have = await T2.cc(() => [...(window.cadcraft.doc.pictures || new Map()).keys()].sort());
    ok(after.length === before.length && ['logo-2.png', 'logo.png', 'stamp.png'].every((n) => after.some((a) => String(a).toLowerCase().endsWith(n)) && have.includes(n)), 'opened again: the pictures are there', JSON.stringify([after, have]));
    await T2.shot('pics-7-reopened');
    await T2.ctx.close();
  }
  for (const g of got) fs.rmSync(g.path, { force: true });
  await T.ctx.close();
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const H = await start('mw1401pics', 'drawing-content-pics');
  try { await picturesSection(H); } catch (e) { console.log('  FAIL threw: ' + (e.stack || e)); process.exitCode = 1; }
  await H.done();
  finish();
}
