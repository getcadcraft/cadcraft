#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/** MW.1344: layered picture files in the lab: drop a .psd (three pictures), Properties, PSDOUT, open the saved file again, IMAGEATTACH a .psb, the menu, the PDF.
 *  Needs testfiles/generated/psd/ (node bin/test-cadcraft-psd.mjs --write testfiles/generated/psd).
 *  tools/gpu-remote/run.sh --session mw1344 --lab --timeout 600 -- tools/cadcraft-test/browser-psd-1222.mjs */
import fs from 'node:fs';
import { launch, labCookie, machine, BASE } from '../gpu-remote/browser.mjs';
let pass = 0, fail = 0; const problems = [];
const ok = (c, m, x = '') => { if (c) { pass++; console.log('  ok   ' + m); } else { fail++; console.log('  FAIL ' + m + (x !== '' ? ' - ' + JSON.stringify(x) : '')); } };
const OUT = 'tmp/shots/mw1344';
fs.mkdirSync(OUT, { recursive: true });
const hand = [...fs.readFileSync('testfiles/generated/psd/hand-v1-8.psd')], hand16 = 'testfiles/generated/psd/hand-v2-16.psb';
const browser = await launch();
try {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, serviceWorkers: 'block', acceptDownloads: true, reducedMotion: 'reduce' });
  await ctx.addCookies(labCookie());
  await ctx.addInitScript(() => { performance.setResourceTimingBufferSize(20000); try { delete window.showOpenFilePicker; window.showOpenFilePicker = undefined; localStorage.setItem('cadcraft.tour', 'skipped'); localStorage.setItem('cc-newhere', 'skipped'); localStorage.setItem('cc-tours', 'off'); localStorage.setItem('cc-autofocus', 'off'); localStorage.setItem('cc-fit', 'never'); } catch {} });
  const page = await ctx.newPage();
  page.on('console', (m) => { if (m.type() === 'error' && !/status of 429/.test(m.text())) problems.push('console: ' + m.text()); });
  page.on('pageerror', (e) => problems.push('pageerror: ' + e.message));
  await page.goto(BASE + '/lab/cadcraft', { waitUntil: 'load', timeout: 90000 });
  await page.waitForFunction(() => !!window.cadcraft && !!window.cadcraft.commands);
  await page.waitForTimeout(1500);
  await page.evaluate(() => document.querySelectorAll('dialog[open]').forEach((d) => d.close()));
  console.log(await machine(page));
  const cc = (f, a) => page.evaluate(f, a);
  const wait = (ms = 500) => page.waitForTimeout(ms);
  const typeCmd = async (s) => { await page.click('[data-cmd-input]'); await page.keyboard.type(s); await page.keyboard.press('Enter'); await wait(500); };
  const history = () => cc(() => [...document.querySelectorAll('[data-history] > *')].map((e) => e.textContent).join(' | ').slice(-900));
  const pics = () => cc(() => {
    const d = window.cadcraft.doc;
    return [...d.entities.values()].filter((e) => e.type === 'insert' && d.blocks.get(e.block)?.entities.some((x) => x.pic)).map((e) => {
      const p = d.blocks.get(e.block).entities.find((x) => x.pic).pic;
      return { id: e.id, x: +e.x.toFixed(4), y: +e.y.toFixed(4), name: p.lname, blend: p.blend || 'normal', hidden: !!p.hidden, op: Math.round((1 - (p.fade || 0) / 100) * 255), w: p.w, h: p.h, groups: (e.xd?.CADCRAFT_GROUP || []).filter((r) => r[0] === 1000 && !String(r[1]).startsWith('=')).map((r) => r[1]) };
    });
  });
  const drop = (bytes, name) => cc(([b, n]) => {
    const stage = document.querySelector('[data-stage]') || document.querySelector('.cc-stage');
    const dt = new DataTransfer();
    dt.items.add(new File([new Uint8Array(b)], n));
    const r = stage.getBoundingClientRect();
    stage.dispatchEvent(new DragEvent('drop', { dataTransfer: dt, bubbles: true, cancelable: true, clientX: r.left + r.width / 2, clientY: r.top + r.height / 2 }));
  }, [bytes, name]);
  const answer = async (key) => { await page.waitForSelector('dialog[open] button[data-key="' + key + '"]', { timeout: 20000 }); await page.screenshot({ path: OUT + '/1-question.png' }); await page.click('dialog[open] button[data-key="' + key + '"]'); await wait(1500); };

  console.log('== drop a .psd');
  await drop(hand, 'three.psd');
  await answer('layers');
  let got = await pics();
  ok(got.length === 3 && got.map((p) => p.name).join('|') === 'Base|Half multiply|Hidden one é', 'three pictures, named from the layers', got);
  ok(got[1]?.op === 128 && got[1].blend === 'multiply' && got[2]?.hidden && got[2].groups.join() === 'Folder_A' && !got[0]?.hidden, 'opacity, blend mode, visibility, group', got);
  const near = (a, b) => Math.abs(a - b) < 1e-3;
  const mmpu = await cc(() => window.cadcraft.doc.meta.units);
  const k = got[0] ? (got[1].x - got[0].x) / 2 : 0;
  ok(k > 0 && near(got[1].y - got[0].y, 2 * k) && near(got[2].x - got[0].x, k) && near(got[2].y - got[0].y, 2 * k), 'each in its place on the page', { k, mmpu });
  ok(/three\.psd: 3 pictures from a page of 8 × 6 pixels/.test(await history()) && /1 hidden layers/.test(await history()), 'the history says what came in', await history());

  console.log('== Properties');
  await cc((id) => window.cadcraft.host.setSelection(new Set([id])), got[1].id);
  await wait(800);
  ok(await page.inputValue('#cc-p-pl-name') === 'Half multiply' && await page.inputValue('#cc-p-pl-blend') === 'multiply' && await page.isChecked('#cc-p-pl-vis') && Math.abs(+(await page.inputValue('#cc-p-pl-op')) - 50.2) < 0.11, 'name, opacity, blend mode, visible shown');
  await page.fill('#cc-p-pl-op', '40'); await page.press('#cc-p-pl-op', 'Tab'); await wait(600);
  await page.selectOption('#cc-p-pl-blend', 'screen'); await wait(600);
  await page.fill('#cc-p-pl-name', 'Glaze'); await page.press('#cc-p-pl-name', 'Tab'); await wait(600);
  got = await pics();
  ok(got[1].op === 102 && got[1].blend === 'screen' && got[1].name === 'Glaze', 'changed in Properties', got[1]);
  await page.screenshot({ path: OUT + '/2-properties.png' });
  await page.keyboard.press('Escape');

  console.log('== Save as .psd and open again');
  await cc(() => window.cadcraft.host.setSelection(new Set()));
  const [dl] = await Promise.all([page.waitForEvent('download', { timeout: 30000 }), typeCmd('PSDOUT')]);
  const saved = OUT + '/' + dl.suggestedFilename();
  await dl.saveAs(saved);
  await wait();
  ok(/\.psd$/.test(saved) && /3 layers on a page of 8 × 6 pixels/.test(await history()), 'PSDOUT downloads and says so', await history());
  const before = await pics();
  await cc(() => { const d = window.cadcraft.doc; d.change('clear', () => { for (const id of [...d.entities.keys()]) d.remove ? d.remove(id) : d.erase(id); }); }).catch(async () => { await typeCmd('ERASE'); await typeCmd('ALL'); await page.keyboard.press('Enter'); await wait(); });
  if ((await pics()).length) { await typeCmd('ERASE'); await typeCmd('ALL'); await page.keyboard.press('Enter'); await wait(); }
  ok((await pics()).length === 0, 'cleared before opening again');
  await drop([...fs.readFileSync(saved)], 'saved.psd');
  await answer('layers');
  got = await pics();
  const rel = (l) => l.map((p) => ({ name: p.name, blend: p.blend, hidden: p.hidden, op: p.op, w: p.w, h: p.h, dx: +(p.x - l[0].x).toFixed(3), dy: +(p.y - l[0].y).toFixed(3) }));
  ok(JSON.stringify(rel(got)) === JSON.stringify(rel(before)), 'the saved file opens with equal layers', [rel(got), rel(before)]);

  console.log('== IMAGEATTACH a 16 bit .psb, one picture per layer');
  const n0 = (await pics()).length;
  const [chooser] = await Promise.all([page.waitForEvent('filechooser', { timeout: 20000 }), typeCmd('IMAGEATTACH')]);
  await chooser.setFiles(hand16);
  await wait(1200);
  await typeCmd('L'); await typeCmd('100,100'); await typeCmd('200'); await typeCmd('0');
  await wait(1200);
  got = await pics();
  ok(got.length === n0 + 3, 'three more pictures', got.length);
  const added = got.slice(n0);
  ok(added[0] && near(added[0].x, 100) && near(added[0].y, 100) && near(added[1].x, 100 + 2 * 25) && near(added[1].y, 100 + 2 * 25), 'at the corner and width typed', added);

  console.log('== a picture to look at, and the PDF');
  const big = await cc(async () => {
    const src = performance.getEntriesByType('resource').map((r) => r.name).find((n) => /\/psd-cad\.js/.test(n));
    const W = await import(src.replace('psd-cad.js', 'cvt2d/psd-write.js'));
    const layer = (name, left, top, w, h, f, extra) => { const rgba = new Uint8Array(w * h * 4); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) rgba.set(f(x, y), (y * w + x) * 4); return { name, left, top, width: w, height: h, rgba, opacity: 255, blend: 'normal', visible: true, ...extra }; };
    return [...W.writePsd({ width: 400, height: 300, dpi: 72, layers: [
      layer('Sky', 0, 0, 400, 300, (x, y) => [80 + (y >> 2), 140 + (x >> 3), 220, 255]),
      layer('Yellow multiply', 40, 40, 220, 160, () => [250, 220, 40, 255], { blend: 'multiply' }),
      layer('Red half', 180, 120, 180, 150, (x, y) => [220, 40, 40, (x - 90) ** 2 + (y - 75) ** 2 < 5600 ? 255 : 0], { opacity: 128 }),
      layer('Hidden black', 0, 0, 400, 40, () => [0, 0, 0, 255], { visible: false }),
    ] }).bytes];
  });
  await typeCmd('NEW'); await wait(800);
  await page.keyboard.press('Enter'); await wait(800);
  await cc(() => document.querySelectorAll('dialog[open]').forEach((d) => d.close()));
  await drop(big, 'poster.psd');
  await answer('layers');
  await typeCmd('ZOOM'); await typeCmd('E'); await wait(1500);
  await page.screenshot({ path: OUT + '/3-poster.png' });
  const pdf = await cc(async () => {
    const src = performance.getEntriesByType('resource').map((r) => r.name).find((n) => /\/psd-cad\.js/.test(n));
    const Pl = await import(src.replace('psd-cad.js', 'plot.js'));
    const d = window.cadcraft.doc;
    const list = Pl.displayList(d, Pl.modelSheet(d, { area: { minX: -20, minY: -20, maxX: 200, maxY: 150 } }), { mono: false });
    const r = await Pl.toPdf(list, {});
    const s = new TextDecoder('latin1').decode(r.bytes);
    return { multiply: s.includes('/BM /Multiply'), pictures: r.report.pictures };
  }).catch((e) => ({ error: e.message.slice(0, 300) }));
  ok(pdf.multiply === true, 'the PDF names the Multiply blend mode', pdf);

  console.log('== menu, refusals');
  ok(await cc(() => !!document.querySelector('[data-cmd="PSDOUT"]')), 'PSDOUT has its menu button');
  const nb = (await pics()).length;
  await drop(hand.slice(0, 300), 'cut.psd'); await wait(1500);
  ok((await pics()).length === nb && /cut\.psd.*cut short or damaged/.test(await history()), 'a truncated file is refused in words', await history());
  console.log('== Open (the file picker), as one picture');
  const [oc] = await Promise.all([page.waitForEvent('filechooser', { timeout: 20000 }), typeCmd('OPEN')]);
  await oc.setFiles('testfiles/generated/psd/hand-v1-16.psd');
  await answer('one'); await wait(1500);
  const flat = await pics();
  ok(flat.length === 1 && flat[0].w === 8 && flat[0].h === 6 && near(flat[0].x, 0) && near(flat[0].y, 0), 'Open puts it in a drawing of its own, as one picture at 0,0', flat);
  ok(!problems.length, 'no console or page errors', problems.slice(0, 5));
} catch (e) {
  console.log('  FAIL (stopped) ' + e.message.slice(0, 400)); fail++;
  console.log(problems.slice(0, 8));
} finally { await browser.close(); }
console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
