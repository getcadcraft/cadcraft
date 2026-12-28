#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * MW.1670, materials with textures, in /lab/cadcraft: MATERIALS, a box solid, a layer's material, the 3D tab, Save as DXF and
 * DWG and open again, Content from a drawing, Undo, Remove.
 *   node tools/cadcraft-test/browser-materials.mjs
 */
import path from 'node:path'; import fs from 'node:fs'; import os from 'node:os';
import { start, ok, finish } from './msg1206-harness.mjs';

const OUT = fs.mkdtempSync(path.join(os.tmpdir(), 'mw1670-'));
const H = await start('mw1670', 'materials');

/** A brick picture drawn in the page → PNG bytes. */
const brickPng = async (T) => Buffer.from(await T.cc(() => {
  const c = document.createElement('canvas'); c.width = 200; c.height = 100;
  const g = c.getContext('2d');
  g.fillStyle = '#d8d0c4'; g.fillRect(0, 0, 200, 100);
  g.fillStyle = '#b4452c';
  for (let row = 0; row < 4; row++) for (let i = -1; i < 3; i++) g.fillRect(i * 100 + (row % 2) * 50 + 3, row * 25 + 3, 94, 19);
  return c.toDataURL('image/png').split(',')[1];
}), 'base64');

const meshes = (T) => T.cc(() => {
  const ws = window.cadcraft.host.ws3d, v = ws?.view3d;
  if (!v) return [];
  const out = [];
  v.scene.traverse((o) => {
    const m = o.material;
    if (!o.isMesh || !m?.userData?.material) return;
    out.push({ name: m.userData.material, map: !!m.map, turn: m.map ? m.map.rotation : 0, repeat: m.map ? [m.map.repeat.x, m.map.repeat.y] : null, opacity: m.opacity, uv: !!o.geometry.attributes.uv });
  });
  return out;
});
const open3d = async (T) => {
  await T.typeCmd('3DORBIT');
  await T.page.waitForFunction(() => window.cadcraft.host.ws3d?.active, null, { timeout: 120000 });
  for (let i = 0; i < 20 && await T.cc(() => window.cadcraft.engine.busy); i++) { await T.cc(() => window.cadcraft.engine.escape()); await T.page.waitForTimeout(300); }
};
const table = (T) => T.cc(() => [...window.cadcraft.doc.materials.values()].map((r) => ({ name: r.name, color: r.color, tr: r.tr, map: r.map })));
const links = (T) => T.cc(() => {
  const d = window.cadcraft.doc;
  const solids = [];
  for (const def of d.model3d.defs.values()) for (const i of def.insts.values()) solids.push(i.userText?.find((x) => x.key === 'cadcraft.material')?.value || null);
  return { solids, layers: [...d.layers.values()].filter((l) => l.mat).map((l) => l.name + '=' + l.mat), objects: d.all().filter((e) => e.mat).map((e) => e.type + '=' + e.mat) };
});

try {
  const T = await H.open({});
  const { page, cc } = T;
  await cc(() => { delete window.showOpenFilePicker; delete window.showSaveFilePicker; });
  const got = [];
  page.on('download', async (d) => { const to = path.join(OUT, got.length + '-' + d.suggestedFilename()); await d.saveAs(to); got.push({ name: d.suggestedFilename(), path: to }); });
  const png = await brickPng(T);
  const dlg = page.locator('dialog[data-materials]');

  console.log('== MATERIALS: new, name, picture, size');
  await T.typeCmd('MATERIALS');
  await dlg.waitFor();
  await dlg.locator('[data-mat-act="new"]').click();
  const set = async (key, value) => { const f = dlg.locator(`[data-mat-field="${key}"]`); await f.fill(value); await f.press('Tab'); };
  await set('name', 'Brick');
  await dlg.locator('[data-mat-file]').setInputFiles({ name: 'brick.png', mimeType: 'image/png', buffer: png });
  await dlg.locator('[data-mat-field="w"]').waitFor();
  await set('w', '1000'); await set('h', '500');
  let tb = await table(T);
  ok(tb.length === 1 && tb[0].name === 'Brick' && tb[0].map?.pic === 'brick.png' && tb[0].map.w === 1000 && tb[0].map.h === 500, 'Brick with a picture, 1000 by 500', JSON.stringify(tb));
  await dlg.locator('[data-mat-act="new"]').click();
  await set('name', 'Glass');
  await dlg.locator('[data-mat-field="color"]').evaluate((i) => { i.value = '#3399cc'; i.dispatchEvent(new Event('change')); });
  await dlg.locator('[data-mat-field="see"]').evaluate((i) => { i.value = '50'; i.dispatchEvent(new Event('change')); });
  tb = await table(T);
  ok(tb.length === 2 && tb[1].color === '#3399cc' && Math.abs(tb[1].tr - 0.5) < 1e-9, 'a second material with color and see-through', JSON.stringify(tb[1]));
  await dlg.locator('[data-mat-row="Brick"]').click();
  await T.shot('1-materials-dialog');
  await dlg.locator('[data-mat-act="close"]').click();

  console.log('== a box solid, material in Properties, the 3D tab');
  await T.typeCmd('BOX'); await T.typeCmd('0,0'); await T.typeCmd('2000,1500'); await T.typeCmd('1500');
  await open3d(T);
  await page.waitForFunction(() => window.cadcraft.host.ws3d?.active && !window.cadcraft.engine.busy);
  await page.waitForTimeout(500);
  ok((await meshes(T)).length === 0, 'no material yet');
  await cc(() => { const ws = window.cadcraft.host.ws3d; const [id] = [...ws.model.root.insts.keys()]; ws.th.setSel([{ t: 'i', id }]); });
  const pick = page.locator('[data-mat-solid]');
  await pick.waitFor({ timeout: 10000 });
  await pick.selectOption('Brick');
  await page.waitForTimeout(800);
  await cc(() => { window.cadcraft.host.ws3d.th.setSel([]); window.cadcraft.host.ws3d.view('iso'); window.cadcraft.host.ws3d.fit(); });
  await page.waitForTimeout(1200);
  let m = await meshes(T);
  ok(m.some((x) => x.name === 'Brick' && x.map && x.uv && Math.abs(x.repeat[0] - 1) < 1e-6 && Math.abs(x.repeat[1] - 2) < 1e-6 && x.turn === 0), 'the box shows the brick picture, one copy per 1 m by 0.5 m', JSON.stringify(m));
  await T.shot('2-box-brick');
  await T.typeCmd('MATERIALS');
  await dlg.locator('[data-mat-row="Brick"]').click();
  ok(/1 3D solid/.test(await dlg.locator('[data-mat-used]').textContent()), 'used by one solid', await dlg.locator('[data-mat-used]').textContent());
  await set('turn', '45');
  await dlg.locator('[data-mat-act="close"]').click();
  await page.waitForTimeout(1000);
  m = await meshes(T);
  ok(m.some((x) => x.name === 'Brick' && Math.abs(x.turn - Math.PI / 4) < 1e-6), 'turned 45 degrees', JSON.stringify(m));
  await T.shot('3-box-turned');

  console.log('== a second material on a layer; an extruded object');
  await cc(() => { const d = window.cadcraft.doc; d.change('t', () => { d.setLayerState({ current: d.current.layer, list: [...d.layerState().list, { name: 'WALLS', color: 1, on: true, frozen: false, locked: false, plot: true, linetype: 'Continuous', lineweight: -3 }] }); d.add({ type: 'line', layer: 'WALLS', x1: 2600, y1: 0, x2: 2600, y2: 1500, th: 1200 }); d.add({ type: 'circle', layer: 'WALLS', cx: 3600, cy: 700, r: 500, th: 900 }); }); d.emitLayers(); });
  await cc(() => { window.cadcraft.host.ws3d.hide?.(); });
  await page.waitForTimeout(500);
  await page.locator('li[data-layer-row="WALLS"]').click({ button: 'right' });
  await page.locator('[data-layer-material]').selectOption('Glass');
  await page.waitForTimeout(300);
  ok((await links(T)).layers.includes('WALLS=Glass'), 'the layer has Glass', JSON.stringify(await links(T)));
  await open3d(T);
  await page.waitForFunction(() => window.cadcraft.host.ws3d?.active);
  await page.waitForTimeout(500);
  await cc(() => { window.cadcraft.host.ws3d.view('iso'); window.cadcraft.host.ws3d.fit(); });
  await page.waitForTimeout(1200);
  m = await meshes(T);
  ok(m.filter((x) => x.name === 'Glass').length === 2 && m.some((x) => x.name === 'Glass' && x.opacity < 1), 'the layer\'s extruded objects show it, see-through', JSON.stringify(m));
  await T.shot('4-layer-glass');
  // a solid made while the layer is current takes the layer's material
  const solidsBefore = (await meshes(T)).filter((x) => x.name === 'Glass').length;
  await cc(() => window.cadcraft.doc.setLayer('WALLS', {}, { current: true }));
  await T.typeCmd('BOX'); await T.typeCmd('5000,0'); await T.typeCmd('6000,1000'); await T.typeCmd('800');
  await page.waitForTimeout(1500);
  ok((await meshes(T)).filter((x) => x.name === 'Glass').length > solidsBefore, "a box on the layer shows the layer's material", JSON.stringify(await meshes(T)));
  await T.typeCmd('U');
  await cc(() => window.cadcraft.doc.setLayer('0', {}, { current: true }));
  await cc(() => window.cadcraft.host.ws3d.setStyle('wire'));
  await page.waitForTimeout(700);
  ok((await meshes(T)).filter((x) => x.name === 'Glass').length === 0, 'wireframe shows no material', JSON.stringify(await meshes(T)));
  await cc(() => window.cadcraft.host.ws3d.setStyle('shaded'));
  await page.waitForTimeout(700);
  await cc(() => { window.cadcraft.host.ws3d.hide?.(); });
  await page.waitForTimeout(400);

  console.log('== an object\'s material in Properties; Undo');
  const lineId = await cc(() => { const d = window.cadcraft.doc; let id; d.change('t', () => { id = d.add({ type: 'line', layer: '0', x1: 0, y1: -300, x2: 2000, y2: -300 }).id; }); window.cadcraft.host.setSelection(new Set([id])); return id; });
  await page.waitForTimeout(500);
  // the Material row of the Properties panel is a pick list of the drawing's materials
  const row = await cc(() => {
    const s = [...document.querySelectorAll('select')].find((x) => [...x.options].some((o) => o.value === 'k:Glass' || o.value === 'Glass'));
    if (!s) return { none: [...document.querySelectorAll('[data-pg-row]')].map((r) => r.getAttribute('data-pg-row')), html: document.querySelector('[data-pg-row*="mat"]')?.outerHTML.slice(0, 500) };
    const options = [...s.options].map((o) => o.value);
    s.value = options.find((v) => v === 'k:Glass' || v === 'Glass');
    s.dispatchEvent(new Event('change', { bubbles: true }));
    return { options };
  });
  await page.waitForTimeout(500);
  ok((await links(T)).objects.includes('line=Glass'), 'Properties: the line gets Glass from the Material row', JSON.stringify([row, await links(T)]));
  await T.typeCmd('U');
  ok((await links(T)).objects.length === 0, 'Undo takes the object\'s material away', JSON.stringify(await links(T)));
  await T.typeCmd('REDO');
  ok((await links(T)).objects.includes('line=Glass'), 'Redo brings it back');

  console.log('== Remove a used material asks');
  await T.typeCmd('MATERIALS');
  await dlg.locator('[data-mat-row="Glass"]').click();
  await dlg.locator('[data-mat-act="remove"]').click();
  ok(/is used by 2/.test(await dlg.locator('[data-mat-ask]').textContent()), 'it asks first', await dlg.locator('[data-mat-ask]').textContent());
  await dlg.locator('[data-mat-act="remove-yes"]').click();
  ok((await table(T)).length === 1 && (await links(T)).layers.length === 0 && (await links(T)).objects.length === 0, 'removed with its links', JSON.stringify(await links(T)));
  await dlg.locator('[data-mat-act="close"]').click();
  await T.typeCmd('U');
  ok((await table(T)).length === 2 && (await links(T)).layers.length === 1, 'one Undo brings it back', JSON.stringify([await table(T), await links(T)]));

  console.log('== save as DXF and DWG, open again');
  const save = async (cmd, ext) => {
    const n = got.length;
    await T.typeCmd(cmd);
    await page.waitForTimeout(1200);
    if (cmd === 'SAVEAS') {
      const fmt = ext === 'dxf' ? 'dxf2000' : 'dwg';
      await page.locator(`dialog[open] input[value="${fmt}"]`).check();
      await page.locator(`dialog[open] select[data-${ext}-version]`).selectOption('2018').catch(() => {});
      await T.shot('5-saveas-' + ext);
    }
    const b = page.locator('dialog[open] button.btn-plot').first();
    if (await b.count()) { await T.shot('5-save-' + ext); await b.click(); }
    for (let i = 0; i < 40 && !got.slice(n).some((g) => g.name.toLowerCase().endsWith('.' + ext)); i++) await page.waitForTimeout(250);
    return got.slice(n).find((g) => g.name.toLowerCase().endsWith('.' + ext));
  };
  const dxf = await save('SAVEAS', 'dxf');
  ok(!!dxf, 'saved a DXF', JSON.stringify(got.map((g) => g.name)));
  const dwg = await save('SAVEAS', 'dwg');
  ok(!!dwg, 'saved a DWG', JSON.stringify(got.map((g) => g.name)));
  if (dxf) {
    const text = fs.readFileSync(dxf.path, 'latin1');
    const count = (re) => (text.match(re) || []).length;
    const ver = /AC10\d\d/.exec(text)?.[0];
    ok(count(/\n\s*0\r?\nMATERIAL\r?\n/g) === 5 && count(/\n\s*347\r?\n/g) >= 1, 'the DXF has MATERIAL objects and 347 links', JSON.stringify([ver, count(/\n\s*0\r?\nMATERIAL\r?\n/g), count(/\n\s*347\r?\n/g)]));
  }
  const reopen = async (f, ext) => {
    const R = await H.open({});
    await R.cc(() => { delete window.showOpenFilePicker; delete window.showSaveFilePicker; });
    const oc = R.page.waitForEvent('filechooser');
    await R.typeCmd('OPEN');
    await (await oc).setFiles({ name: 'mats.' + ext, mimeType: 'application/octet-stream', buffer: fs.readFileSync(f.path) });
    const btn = R.page.getByRole('button', { name: 'Choose files' });
    const asked = await btn.waitFor({ timeout: 15000 }).then(() => true, () => false);
    ok(asked, ext + ': opening asks for the texture picture');
    if (asked) { const gc = R.page.waitForEvent('filechooser'); await btn.click(); await (await gc).setFiles({ name: 'brick.png', mimeType: 'image/png', buffer: png }); }
    await R.page.waitForTimeout(1500);
    const t2 = await table(R), l2 = await links(R);
    ok(t2.length === 2 && t2.find((r) => r.name === 'Brick')?.map?.w === 1000 && t2.find((r) => r.name === 'Brick').map.turn === 45 && Math.abs(t2.find((r) => r.name === 'Glass').tr - 0.5) < 1e-9, ext + ': materials and texture are back', JSON.stringify(t2));
    ok(l2.solids.includes('Brick') && l2.layers.includes('WALLS=Glass') && l2.objects.includes('line=Glass'), ext + ': the links are back', JSON.stringify(l2));
    await open3d(R);
    await R.page.waitForFunction(() => window.cadcraft.host.ws3d?.active);
    await R.page.waitForTimeout(1500);
    const m2 = await meshes(R);
    if (!m2.some((x) => x.map)) console.log('DBG', await R.cc(() => JSON.stringify([[...(window.cadcraft.doc.pictures || new Map())].map(([k, r]) => [k, r.mime, r.bytes?.length]), [...window.cadcraft.doc.materials.values()].map((r) => r.map?.pic), window.cadcraft.host.ws3d.view3d.style.mode])), JSON.stringify(await meshes(R)));
    ok(m2.some((x) => x.name === 'Brick' && x.map) && m2.some((x) => x.name === 'Glass'), ext + ': the 3D tab draws them', JSON.stringify(m2));
    await R.shot('6-reopened-' + ext);
    await R.ctx.close();
  };
  await T.ctx.close(); // a 3D tab left open draws in software and slows every later page load
  if (dxf) await reopen(dxf, 'dxf');
  if (dwg) await reopen(dwg, 'dwg');

  console.log('== solids from other programs take their layer\'s material');
  {
    const S = await H.open({});
    const SATS = JSON.parse(fs.readFileSync(new URL('./boundarycut-surfaces.json', import.meta.url), 'utf8'));
    await S.cc(async (SATS) => {
      const A = '/assets/apps/cadcraft/dev/';
      const { readDxf } = await import(A + 'dxf.js'), M = await import(A + 'materials.js');
      const g = (c, v) => `${c}\n${v}\n`;
      const code = (line) => [...line].map((c) => { const n = c.charCodeAt(0); if (n < 0x21 || n > 0x7e) return c; const o = String.fromCharCode(0x9f - n); return o === '^' ? '^ ' : o; }).join('');
      let t = g(0, 'SECTION') + g(2, 'ENTITIES');
      for (const [type, data] of Object.entries(SATS)) {
        t += g(0, type) + g(8, 'IMPORTED') + g(100, 'AcDbModelerGeometry') + g(70, 1);
        for (const line of data.split('\n')) { if (!line) continue; const c = code(line).match(/(\^ |[^^]){1,120}/g); t += c.map((x, i) => g(i ? 3 : 1, x)).join(''); }
      }
      t += g(0, 'ENDSEC') + g(0, 'EOF');
      const d = window.cadcraft.doc;
      d.load({ ...readDxf(t), layers: [{ name: '0' }, { name: 'IMPORTED' }] });
      d.change('x', () => { M.addMaterial(d, { name: 'Stone', color: '#887766', map: { pic: 'brick.png', w: 500, h: 500 } }); const st = d.layerState(); st.list.find((l) => l.name === 'IMPORTED').mat = 'Stone'; d.setLayerState(st); });
    }, SATS);
    await open3d(S);
    await S.page.waitForFunction(() => window.cadcraft.host.ws3d.view3d.solidGroup.children.length > 0, null, { timeout: 60000 }).catch(() => {});
    await S.page.waitForTimeout(1500);
    const info = await S.cc(() => ({ kept: window.cadcraft.doc.solids.length, stone: window.cadcraft.host.ws3d.view3d.solidGroup.children.filter((o) => o.userData.material === 'Stone' && o.geometry.attributes.uv).length }));
    ok(info.kept > 0 && info.stone > 0, 'solids and surfaces from another program show the layer material, with texture coordinates', JSON.stringify(info));
    await S.cc(() => { window.cadcraft.host.ws3d.view('iso'); window.cadcraft.host.ws3d.fit(); });
    await S.page.waitForTimeout(800);
    await S.shot('9-imported');
    await S.ctx.close();
  }

  console.log('== Content from a drawing');
  if (dxf) {
    const C = await H.open({});
    await C.cc(() => { delete window.showOpenFilePicker; });
    const cd = C.page.locator('dialog[data-content]');
    await C.typeCmd('CONTENT');
    const ch = C.page.waitForEvent('filechooser');
    await cd.locator('[data-content-choose]').click();
    await (await ch).setFiles({ name: 'mats.dxf', mimeType: 'application/octet-stream', buffer: fs.readFileSync(dxf.path) });
    const kind = cd.locator('[data-content-kind="materials"]');
    const row = kind.locator('li[data-content-row="Brick"]');
    await row.waitFor({ timeout: 30000 });
    await cd.locator('[data-content-addpics]').first().click();
    const gc = C.page.waitForEvent('filechooser');
    await C.page.getByRole('button', { name: 'Choose files' }).click();
    await (await gc).setFiles({ name: 'brick.png', mimeType: 'image/png', buffer: png });
    await C.page.waitForFunction(() => /200 × 100 pixels/.test(document.querySelector('[data-content-kind="materials"]')?.textContent || ''), null, { timeout: 15000 }).catch(() => {});
    ok(/200 × 100 pixels · used by 1/.test(await row.textContent()), 'Brick listed with its picture size and use', await row.textContent());
    await row.locator('input').check();
    await C.shot('7-content');
    await cd.locator('[data-content-bring]').click();
    let t3 = await table(C);
    ok(t3.length === 1 && t3[0].map?.pic === 'brick.png' && await C.cc(() => window.cadcraft.doc.pictures?.has('brick.png')), 'brought in with its texture', JSON.stringify(t3));
    await row.locator('input').check();
    await cd.locator('[data-content-bring]').click();
    ok((await table(C)).length === 1, 'bringing it in again keeps the one here', await cd.locator('[data-content-status]').textContent());
    await cd.locator('[data-content-close]').click();
    await C.typeCmd('MAT');
    await C.page.locator('dialog[data-materials] [data-mat-row="Brick"]').waitFor();
    ok(true, 'MAT opens the list with Brick in it');
    await C.shot('8-content-list');
    await C.page.locator('[data-mat-act="close"]').click();
    await C.typeCmd('U');
    ok((await table(C)).length === 0, 'one Undo takes it away');
    await C.ctx.close();
  }
} catch (e) { ok(false, 'threw: ' + (e.stack || e).toString().slice(0, 900)); }
await H.done();
fs.rmSync(OUT, { recursive: true, force: true });
finish();
