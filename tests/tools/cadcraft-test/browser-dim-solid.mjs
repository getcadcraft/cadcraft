#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * browser-dim-solid.mjs — MW.1528: dimensions tied to 3D solids follow them, on /lab/cadcraft with typing and real clicks
 * (the acceptance steps of docs/market-builds/MW.1528.md).
 *
 *   node tools/cadcraft-test/browser-dim-solid.mjs
 */
import fs from 'node:fs';
import { launch, labCookie, machine, BASE } from '../gpu-remote/browser.mjs';

const SHOTS = 'tmp/shots/cadcraft-mw1528';
fs.mkdirSync(SHOTS, { recursive: true });
let pass = 0, fail = 0;
const ok = (c, m, extra = '') => { if (c) { pass++; console.log('  ok   ' + m); } else { fail++; console.log('  FAIL ' + m + (extra ? ' — ' + extra : '')); } };
const near = (a, b, t = 1e-3) => Math.abs(a - b) <= t;

const browser = await launch({ webgl: true });
const problems = [];
let page = null, ctx = null;
const typeCmd = async (...lines) => { for (const s of lines) { await page.click('[data-cmd-input]'); if (s) await page.keyboard.type(s); await page.keyboard.press('Enter'); await page.waitForTimeout(160); } };
const ev = (fn, arg) => page.evaluate(fn, arg);
const at3 = (x, y, z = 0) => ev(([x, y, z]) => { const w = window.cadcraft.host.ws3d, k = w.k, r = document.querySelector('.cc-3d-over').getBoundingClientRect(); const p = w.cam.project([x * k, y * k, z * k]); return { x: r.left + p[0], y: r.top + p[1] }; }, [x, y, z]);
const click3 = async (x, y, z) => { const p = await at3(x, y, z); await page.mouse.move(p.x, p.y, { steps: 3 }); await page.waitForTimeout(80); await page.mouse.click(p.x, p.y); await page.waitForTimeout(220); };
const screen = (x, y) => ev(([x, y]) => { const r = document.querySelector('[data-over]').getBoundingClientRect(); const s = window.cadcraft.view.toScreen(x, y); return { x: r.left + s.x, y: r.top + s.y }; }, [x, y]);
const clickAt = async (x, y) => { const p = await screen(x, y); await page.mouse.move(p.x, p.y, { steps: 4 }); await page.waitForTimeout(120); await page.mouse.click(p.x, p.y); await page.waitForTimeout(220); };
const zoom2 = async (x0, y0, x1, y1) => { await ev(([a, b, c, d]) => window.cadcraft.host.zoomWindow({ x: a, y: b }, { x: c, y: d }), [x0, y0, x1, y1]); await page.waitForTimeout(300); };
const dims = () => ev(async () => {
  const D = await import('/assets/apps/cadcraft/dev/dims.js');
  return [...window.cadcraft.doc.model.values()].filter((e) => e.type === 'dim').map((e) => ({ id: e.id, kind: e.kind, value: D.dimMeasure(e), p1: e.p1, p2: e.p2, c: e.c, loc: e.loc, n: Object.keys(e.assoc || {}).length, g: Object.values(e.assoc || {}).map((l) => l.g) }));
});
const solidIds = () => ev(() => [...window.cadcraft.doc.model3d.root.insts.keys()]);
const select = (ids) => ev((ids) => window.cadcraft.host.setSelection(new Set(ids)), ids);
const lines = () => ev(() => document.querySelector('[data-cadcraft]').innerText);
const shot = (name) => page.screenshot({ path: SHOTS + '/' + name + '.png' });
const fresh = async () => {
  await page?.close();
  if (!ctx) {
    ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, serviceWorkers: 'block' });
    await ctx.addCookies(labCookie());
    await ctx.addInitScript(() => { try { localStorage.setItem('cadcraft.tour', 'skipped'); localStorage.setItem('cc-newhere', 'skipped'); localStorage.setItem('cc-tours', 'off'); localStorage.setItem('cc-fit', 'never'); localStorage.removeItem('cadcraft.settings'); } catch {} });
  }
  page = await ctx.newPage();
  page.on('console', (m) => { if (m.type() === 'error' && !/^Failed to load resource/.test(m.text())) problems.push('console: ' + m.text()); });
  page.on('pageerror', (e) => problems.push('pageerror: ' + e.message));
  await page.goto(BASE + '/lab/cadcraft', { waitUntil: 'load', timeout: 90000 });
  await page.waitForFunction(() => !!window.cadcraft && !!window.cadcraft.commands, null, { timeout: 60000 });
  await page.waitForTimeout(900);
  await ev(() => document.querySelectorAll('dialog[open]').forEach((d) => d.close()));
};
const view3d = async () => {
  await page.click('[data-tabs] [role="tab"]:has-text("3D")');
  await page.waitForFunction(() => window.cadcraft.host.ws3d?.active === true, null, { timeout: 15000 });
  await page.waitForTimeout(300);
  await typeCmd('VIEW', 'I'); await typeCmd('ZOOM', 'E');
};
const viewModel = async () => { await page.click('[data-tabs] [role="tab"]:has-text("Model")'); await page.waitForTimeout(300); };
/** A 3D-tab edit of every solid, typed: select ALL, then the command's answers. */
const edit3d = async (cmd, ...answers) => { await view3d(); await ev(() => window.cadcraft.host.ws3d.clearSel()); await typeCmd(cmd, 'ALL', '', ...answers); await page.waitForTimeout(250); };

const part = async (name, fn) => { console.log('\n== ' + name); try { await fn(); } catch (e) { fail++; console.log('  FAIL ' + e.stack.split('\n').slice(0, 3).join(' | ')); await shot('99-' + fail).catch(() => {}); } };
try {
  await part('(a) (b) (h): box, corner picks in the drafting view, PRESSPULL, MOVE, ROTATE, SCALE, undo', async () => {
    await fresh();
    console.log(await machine(page));
    await typeCmd('BOX', '0,0', '#100,60', '40');
    await zoom2(-60, -60, 220, 130);
    await typeCmd('DIMLINEAR'); await clickAt(0.6, 0.6); await clickAt(99.4, 0.5); await typeCmd('50,-20');
    let d = await dims();
    ok(d.length === 1 && d[0].n === 2 && near(d[0].value, 100) && d[0].p1.x === 0 && d[0].p2.x === 100, 'DIMLINEAR by two clicks snapped to the corners of the box: 100, tied twice', JSON.stringify(d));
    await shot('01-box-dim');
    await view3d();
    const front = await ev(() => { const w = window.cadcraft.host.ws3d; const a = w.cam.ray(1, 1); return a.d[0] < 0 ? 100 : 0; });
    await typeCmd('PRESSPULL'); await click3(front, 30, 20); await typeCmd('25'); await page.waitForTimeout(300);
    d = await dims();
    ok(near(d[0].value, 125) && d[0].n === 2, 'PRESSPULL the end face by 25: the dimension reads 125', JSON.stringify(d));
    await shot('02-pressed');
    await ev(() => window.cadcraft.doc.undo()); d = await dims();
    const back = near(d[0].value, 100);
    await ev(() => window.cadcraft.doc.redo()); d = await dims();
    ok(back && near(d[0].value, 125), 'undo gives 100 with the box as it was, redo 125 again', JSON.stringify(d));
    const before = d[0];
    await edit3d('MOVE', '0,0,0', '<200,50,0>');
    d = await dims();
    ok(near(d[0].p1.x, before.p1.x + 200) && near(d[0].p1.y, before.p1.y + 50) && near(d[0].loc.x, before.loc.x + 200) && near(d[0].loc.y, before.loc.y + 50) && near(d[0].value, 125), 'MOVE 200,50 on the 3D tab: the whole dimension goes with the box', JSON.stringify([before, d[0]]));
    await viewModel();
    const x0 = d[0].p1.x, y0 = d[0].p1.y;
    await zoom2(x0 - 60, y0 - 60, x0 + 200, y0 + 130);
    await typeCmd('DIMALIGNED'); await clickAt(x0, y0 + 60); await clickAt(d[0].p2.x, y0 + 60); await typeCmd(`${x0 + 60},${y0 + 90}`);
    d = await dims();
    ok(d.length === 2 && d[1].n === 2 && near(d[1].value, 125), 'DIMALIGNED on the far edge: 125, tied', JSON.stringify(d[1]));
    await edit3d('ROTATE', '30');
    d = await dims();
    const off = Math.atan2(d[1].p2.y - d[1].p1.y, d[1].p2.x - d[1].p1.x) * 180 / Math.PI;
    ok(near(d[1].value, 125) && near(Math.abs(off), 30) && d[1].n === 2 && d[0].n === 2, 'ROTATE 30: the aligned dimension turns with the box and reads the same', JSON.stringify([off, d[1]]));
    await shot('03-rotated');
    await edit3d('SCALE', `${x0},${y0}`, '2');
    d = await dims();
    ok(near(d[1].value, 250) && d[1].n === 2, 'SCALE 2: the dimension reads double', JSON.stringify(d[1]));
    await ev(() => window.cadcraft.doc.undo()); d = await dims();
    ok(near(d[1].value, 125), 'undo of the scale', String(d[1].value));
  });

  await part('(c): cylinder, DIMDIAMETER on the rim, change its radius', async () => {
    await fresh();
    await typeCmd('CYLINDER', '0,0', '20', '30');
    await zoom2(-60, -50, 80, 60);
    await typeCmd('DIMDIAMETER'); await clickAt(14.14, 14.14); await typeCmd('40,30');
    let d = await dims();
    ok(d.length === 1 && d[0].n === 1 && /^so/.test(d[0].g[0]) && near(d[0].value, 40), 'DIMDIAMETER on a click at the round edge: 40, tied', JSON.stringify(d) + (await lines()).slice(-200));
    await shot('04-cylinder');
    await edit3d('SCALE', '0,0', '1.5');
    d = await dims();
    ok(near(d[0].value, 60) && d[0].n === 1, 'SCALE the cylinder by 1.5: the diameter follows to 60', JSON.stringify(d));
    await view3d();
    await typeCmd('DIMRADIUS'); await click3(-30, 0, 45); await typeCmd('-60,20');
    d = await dims();
    ok(d.length === 2 && d[1].n === 1 && near(d[1].value, 30), 'DIMRADIUS picked on the rim on the 3D tab: 30, tied', JSON.stringify(d));
  });

  await part('(d): SUBTRACT a box from a far corner', async () => {
    await fresh();
    await typeCmd('BOX', '0,0', '#100,60', '40');
    await zoom2(-60, -60, 220, 130);
    await typeCmd('DIMLINEAR', '0,0', '#100,0', '#50,-20');
    await typeCmd('DIMLINEAR', '0,60', '#100,60', '#50,80');
    const [box] = await solidIds();
    await typeCmd('BOX', '90,50', '#110,70', '50');
    const tool = (await solidIds()).find((i) => i !== box);
    await view3d();
    await typeCmd('SUBTRACT');
    await ev((id) => { const w = window.cadcraft.host.ws3d; w.th.sel = [{ t: 'i', id }]; }, box); await typeCmd('');
    await ev((id) => { const w = window.cadcraft.host.ws3d; w.th.sel = [{ t: 'i', id }]; }, tool); await typeCmd('');
    await page.waitForTimeout(2500);
    let d = await dims();
    const said = await lines();
    ok((await solidIds()).length === 1 && d[0].n === 2 && d[1].n === 1 && near(d[1].p2.x, 100) && near(d[1].p2.y, 60), 'SUBTRACT: the untouched corners stay tied, the removed one is freed and stays put', JSON.stringify(d));
    ok(/1 dimension points lost their tie/.test(said), 'the command line says so', said.slice(-400));
    await shot('05-subtracted');
    await edit3d('MOVE', '0,0,0', '<7,0,0>');
    d = await dims();
    ok(near(d[0].p1.x, 7) && near(d[0].p2.x, 107) && near(d[1].p1.x, 7) && near(d[1].p2.x, 100), 'the kept ties follow a move', JSON.stringify(d));
    await ev(() => { window.cadcraft.doc.undo(); window.cadcraft.doc.undo(); }); d = await dims();
    ok(d[1].n === 2 && d[0].n === 2, 'undo of the move and the cut brings the tie back', JSON.stringify(d));
  });

  await part('(e) (f): DIMREASSOCIATE, DIMDISASSOCIATE, DWG and DXF', async () => {
    await fresh();
    await typeCmd('DIMLINEAR', '500,0', '#600,0', '#550,20');
    await typeCmd('BOX', '0,0', '#100,60', '40');
    let d = await dims();
    await select([d[0].id]);
    await typeCmd('DIMREASSOCIATE', '#0,0', '#100,0');
    d = await dims();
    ok(d[0].n === 2 && near(d[0].value, 100) && near(d[0].p1.x, 0), 'DIMREASSOCIATE ties an old dimension to two corners of the box', JSON.stringify(d));
    await edit3d('MOVE', '0,0,0', '<0,9,0>');
    d = await dims();
    ok(near(d[0].p1.y, 9) && near(d[0].p2.y, 9), 'and it follows a move', JSON.stringify(d));
    for (const fmt of ['DWG', 'DXF']) {
      const r = await ev(async (fmt) => {
        const dev = '/assets/apps/cadcraft/dev/';
        const { Doc } = await import(dev + 'doc.js');
        let data;
        if (fmt === 'DWG') { const S = await import(dev + 'dwg-save.js'), I = await import(dev + 'dwg-import.js'), R = await import(dev + 'dwg/read.js'); data = I.importDwg(R.readDwg(S.saveDwg(window.cadcraft.doc, { version: '2018' }).bytes), { versionTag: 'x' }); }
        else { const S = await import(dev + 'dxf2000.js'), R = await import(dev + 'dxf.js'); data = R.readDxf(S.writeDxf2000(window.cadcraft.doc).text); }
        const doc = new Doc(); doc.load(data);
        const V = await import(dev + 'm3d/vec.js');
        const m3 = doc.model3d;
        m3.change('Move', (m) => { for (const i of m.root.insts.values()) i.m = V.mmul(V.translation([0.03, 0, 0]), i.m); });
        const dim = [...doc.model.values()].find((e) => e.type === 'dim');
        return { n: Object.keys(dim.assoc || {}).length, x: dim.p1.x, y: dim.p1.y };
      }, fmt);
      ok(r.n === 2 && near(r.x, 30) && near(r.y, 9), 'saved as ' + fmt + ' and opened again: the ties are kept and follow', JSON.stringify(r));
    }
    await viewModel();
    await select([d[0].id]);
    await typeCmd('DIMDISASSOCIATE');
    await edit3d('MOVE', '0,0,0', '<0,9,0>');
    d = await dims();
    ok(d[0].n === 0 && near(d[0].p1.y, 9), 'DIMDISASSOCIATE: it no longer follows', JSON.stringify(d));
  });

  await part('(g): a solid of another program inside a block, MOVE and ROTATE of the reference', async () => {
    await fresh();
    const made = await ev(() => {
      const doc = window.cadcraft.doc;
      const mesh = { vertices: [0, 0, 0, 30, 0, 0, 0, 20, 0, 30, 20, 0], m: 2, n: 2, flags: 0 };
      doc.change('t', () => doc.defineBlock({ name: 'OTHER', base: { x: 0, y: 0 }, entities: [], solids: [{ type: 'POLYLINE_MESH', layer: '0', color: null, mesh }] }));
      return doc.change('t', () => doc.add({ type: 'insert', block: 'OTHER', x: 0, y: 0, sx: 1, sy: 1, rot: 0 })).id;
    });
    await typeCmd('DIMALIGNED', '500,0', '#501,0', '#15,-15');
    let d = await dims();
    await select([d[0].id]);
    await typeCmd('DIMREASSOCIATE', '#0,0', '#30,0');
    d = await dims();
    ok(d[0].n === 2 && d[0].g.every((g) => g === 'sk') && near(d[0].value, 30), 'DIMREASSOCIATE on two corners of the block\'s solid', JSON.stringify(d));
    await select([made]); await typeCmd('MOVE', '0,0', '50,10');
    d = await dims();
    ok(near(d[0].p1.x, 50) && near(d[0].p1.y, 10) && near(d[0].p2.x, 80), 'MOVE of the block: the dimension follows', JSON.stringify(d));
    await select([made]); await typeCmd('ROTATE', '50,10', '90');
    d = await dims();
    ok(near(d[0].p2.x, 50) && near(d[0].p2.y, 40) && near(d[0].value, 30) && d[0].n === 2, 'ROTATE: it turns with the block and reads the same', JSON.stringify(d));
    await shot('06-block');
  });
  ok(!problems.length, 'no page errors', problems.slice(0, 5).join(' | '));
} finally { await browser.close(); }
console.log('\n' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
