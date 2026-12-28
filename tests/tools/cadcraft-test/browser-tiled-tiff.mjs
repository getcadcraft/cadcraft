// SPDX-License-Identifier: Apache-2.0
// gpu-with: tools/raster/tiff-write.mjs
/**
 * browser-tiled-tiff.mjs (MW.1432): large TIFF pictures on /lab/cadcraft, read by their tiles: the view and the plot. The
 * files (20,000 x 20,000 pixels) are made here by tools/raster/tiff-write.mjs, so nothing outside is needed.
 *   tools/gpu-remote/run.sh --session tiled --lab --timeout 600 -- tools/cadcraft-test/browser-tiled-tiff.mjs
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { launch, labCookie, machine, BASE } from '../gpu-remote/browser.mjs';
import { writeTiff } from '../raster/tiff-write.mjs';

let pass = 0, fail = 0;
const ok = (c, m, extra) => { if (c) { pass++; console.log('  ok   ' + m + (extra !== undefined ? '  ' + JSON.stringify(extra) : '')); } else { fail++; console.log('  FAIL ' + m + (extra !== undefined ? ' | ' + JSON.stringify(extra) : '')); } };
const W = 20000;
/** The pattern: a color per 512 block (repeating every 8) and a 64 pixel checker in blue. */
const P = (x, y) => [((x >> 9) % 8) * 32 + 8, ((y >> 9) % 8) * 32 + 8, ((x >> 6) ^ (y >> 6)) & 1 ? 200 : 40];
const at = (scale) => (x, y, w, h) => { const o = new Uint8Array(w * h * 3); for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const c = P((x + i) * scale, (y + j) * scale), k = (j * w + i) * 3; o[k] = c[0]; o[k + 1] = c[1]; o[k + 2] = c[2]; } return o; };
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'tiled-'));
const file = (name, bytes) => { const f = path.join(TMP, name); fs.writeFileSync(f, bytes); console.log('     made ' + name + ', ' + (bytes.length / 1048576).toFixed(1) + ' MB'); return f; };
const level = (k) => { const w = Math.ceil(W / 2 ** k), n = Math.ceil(w / 512); return { w, h: w, tile: 512, compression: 5, predictor: 2, reduced: k > 0, fill: at(2 ** k), key: (c, r) => [(c << k) % 8, (r << k) % 8, c === n - 1, r === n - 1].join() }; };
const A = file('tiled.tif', writeTiff([0, 1, 2, 3, 4, 5].map(level)));
const B = file('strips.tif', writeTiff([{ w: W, h: W, rps: 64, compression: 5, predictor: 2, fill: at(1), key: (c, r) => [(r >> 3) % 8, r % 2, r === 312].join() }]));
const C = file('plain.tif', writeTiff([{ w: 8000, h: 6000, rps: 64, fill: at(1) }]));
const D = file('small.tif', writeTiff([{ w: 700, h: 500, tile: 128, compression: 32773, fill: at(1) }]));

const browser = await launch({});
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, serviceWorkers: 'block' });
const problems = [];
try {
  await ctx.addCookies(labCookie());
  await ctx.addInitScript(() => { performance.setResourceTimingBufferSize(10000); try { for (const [k, v] of [['cc-autofocus', 'off'], ['cc-tours', 'off'], ['cc-newhere', 'done']]) localStorage.setItem(k, v); } catch {} });
  const page = await ctx.newPage();
  page.setDefaultTimeout(60000);
  page.on('console', (m) => { if (m.type() === 'error' && !/status of 429/.test(m.text())) problems.push('console: ' + m.text()); });
  page.on('pageerror', (e) => problems.push('pageerror: ' + e.message));
  await page.goto(BASE + '/lab/cadcraft', { waitUntil: 'networkidle' });
  await page.waitForFunction(() => !!window.cadcraft?.commands);
  await page.waitForTimeout(1200);
  await page.evaluate(() => document.querySelectorAll('dialog[open]').forEach((d) => d.close()));
  console.log('     ' + await machine(page));

  const cmd = async (s) => { await page.click('[data-cmd-input]'); await page.keyboard.type(s); await page.keyboard.press('Enter'); await page.waitForTimeout(150); };
  const cmds = async (...a) => { for (const s of a) await cmd(s); };
  const idle = async () => { await page.waitForTimeout(250); await page.waitForFunction(() => window.ccTiled.idle(), null, { timeout: 90000 }); await page.waitForTimeout(350); };
  const pic = (name) => page.evaluate((n) => { const p = [...window.ccTiled.pictures].find((x) => x.rec.name === n); return p ? { level: p.stats.level, top: p.top, file: p.stats.file, asked: p.stats.asked.length, sig: p.piece?.sig, over: !!p.over, failed: p.failed || '', blob: !!p.rec.blob, bytes: p.rec.bytes.length, plot: p.stats.plot } : null; }, name);
  // the chooser must be listened for before the command runs; → ms from the file picked to the picture read and ready
  const attachNow = async (f, width, tiled = true) => {
    await page.keyboard.press('Escape');
    await page.click('[data-cmd-input]'); await page.keyboard.type('IMAGEATTACH');
    const chooser = page.waitForEvent('filechooser', { timeout: 15000 }).catch(() => null);
    await page.keyboard.press('Enter');
    let fc = await chooser;
    if (!fc) {
      console.log('     no chooser; history: ' + await page.evaluate(() => (document.querySelector('[data-history]')?.textContent || '').slice(-400) + ' | input=' + document.querySelector('[data-cmd-input]').value + ' | dialogs=' + [...document.querySelectorAll('dialog[open]')].map((d) => d.innerText.slice(0, 200)).join(';')));
      const again = page.waitForEvent('filechooser', { timeout: 30000 });
      await page.keyboard.press('Escape'); await page.click('[data-cmd-input]'); await page.keyboard.type('IAT'); await page.keyboard.press('Enter');
      fc = await again;
    }
    const t0 = Date.now();
    await fc.setFiles(f);
    if (tiled) await page.waitForFunction((n) => [...window.ccTiled.pictures].some((p) => p.rec.name === n && p.over), path.basename(f), { timeout: 90000, polling: 50 });
    else await page.waitForTimeout(600);
    const ms = Date.now() - t0;
    await page.waitForTimeout(200);
    await cmds('0,0', String(width), '0');
    return ms;
  };
  const erase = async () => { await page.keyboard.press('Escape'); await page.evaluate(() => { const d = window.cadcraft.doc; window.cadcraft.host.setSelection(new Set()); d.change('wipe', () => { for (const e of [...d.model.values()]) d.remove(e.id); }); }); await page.waitForTimeout(200); };
  /** Screen colors at drawing points. */
  const look = async (pts) => {
    const at2 = await page.evaluate((q) => { const r = document.querySelector('[data-over]').getBoundingClientRect(), v = window.cadcraft.view; return q.map(([x, y]) => { const s = v.toScreen(x, y); return [r.left + s.x, r.top + s.y]; }); }, pts);
    await page.mouse.move(5, 5); await page.waitForTimeout(300);
    const shot = (await page.screenshot()).toString('base64');
    return page.evaluate(async ([s, q]) => { const img = new Image(); img.src = 'data:image/png;base64,' + s; await img.decode(); const c = document.createElement('canvas'); c.width = img.width; c.height = img.height; const x = c.getContext('2d'); x.drawImage(img, 0, 0); return q.map(([a, b]) => Array.from(x.getImageData(Math.round(a), Math.round(b), 1, 1).data.slice(0, 3))); }, [shot, at2]);
  };
  const near = (a, b, t = 8) => a.every((v, i) => Math.abs(v - b[i]) <= t);
  const corner = [[96, W - 96], [300, W - 160], [480, W - 352]];
  const cornerOk = async () => { const got = await look(corner); return [corner.every(([x, y], i) => near(got[i], P(x, W - y))), got, corner.map(([x, y]) => P(x, W - y))]; };
  const mem = () => page.evaluate(async () => ({ heap: Math.round((performance.memory?.usedJSHeapSize || 0) / 1048576), cache: Math.round(window.ccTiled.held() / 1048576), isolated: crossOriginIsolated, all: crossOriginIsolated && performance.measureUserAgentSpecificMemory ? Math.round((await performance.measureUserAgentSpecificMemory()).bytes / 1048576) : null }));

  console.log('\n== A: 20000 x 20000, tiled with reduced copies');
  await page.evaluate(() => { const d = window.cadcraft.doc; d.change('u', () => d.setMeta({ units: 'millimeters' })); });
  const before = await mem();
  const ms = await attachNow(A, W);
  let s = await pic('tiled.tif');
  ok(s && s.over && !s.failed, 'attached as a tiled picture, coarsest level made', s && { failed: s.failed, top: s.top });
  ok(ms < 3000, 'a file picked is read and ready in under 3 s', ms);
  await cmds('ZOOM', 'E'); await idle();
  s = await pic('tiled.tif');
  ok(s.level >= 4, 'zoomed out: a coarse level is used', s.level);
  await page.evaluate(() => { window.__sigs = []; const p = [...window.ccTiled.pictures].find((x) => x.rec.name === 'tiled.tif'); let v = p.piece; Object.defineProperty(p, 'piece', { get: () => v, set: (n) => { v = n; window.__sigs.push(n.sig); }, configurable: true }); });
  const read0 = (await pic('tiled.tif')).file.tiles;
  await cmds('ZOOM', 'W', '0,' + (W - 400), '@600,400'); await idle();
  s = await pic('tiled.tif');
  const sigs = await page.evaluate(() => window.__sigs.slice());
  ok(s.level === 0, 'zoomed into the corner: the full level', s.level);
  ok(s.file.tiles - read0 > 0 && s.file.tiles - read0 <= 12, 'only the tiles there were read', s.file.tiles - read0);
  ok(+sigs[0].split(',')[5] === 0 && +sigs.at(-1).split(',')[5] > 0, 'coarse first, then sharp', [sigs[0], sigs.at(-1)]);
  const exact = await page.evaluate(() => {
    const p = [...window.ccTiled.pictures].find((x) => x.rec.name === 'tiled.tif'), [k, tx0, ty0] = p.piece.sig.split(',').map(Number), cv = p.piece.cv, g = cv.getContext('2d');
    const d = g.getImageData(0, 0, cv.width, cv.height).data; let wrong = 0, n = 0;
    for (let j = 0; j < Math.min(400, cv.height); j += 7) for (let i = 0; i < Math.min(600, cv.width); i += 7) {
      const x = tx0 * 512 + i, y = ty0 * 512 + j, o = (j * cv.width + i) * 4; n++;
      const want = [((x >> 9) % 8) * 32 + 8, ((y >> 9) % 8) * 32 + 8, ((x >> 6) ^ (y >> 6)) & 1 ? 200 : 40];
      if (want.some((v, c) => d[o + c] !== v)) wrong++;
    }
    return { k, wrong, n };
  });
  ok(exact.wrong === 0 && exact.n > 100, 'the pixels drawn there equal the file', exact);
  let [good, got, want] = await cornerOk();
  ok(good, 'the screen shows them at their place', { got, want });
  await page.evaluate(() => { window.__sigs = []; });
  await cmds('ZOOM', 'W', '9000,9000', '@600,400'); await idle();
  const pan = await page.evaluate(() => window.__sigs.slice());
  ok(pan.length >= 2 && +pan[0].split(',')[5] === 0 && +pan.at(-1).split(',')[5] > 0, 'a move elsewhere shows coarse then sharp', [pan[0], pan.at(-1)]);

  console.log('\n== memory limit');
  await cmds('IMAGECACHE', '64');
  ok(await page.evaluate(() => window.ccTiled.limitMB()) === 64, 'IMAGECACHE sets the limit');
  let peak = 0;
  for (let i = 0; i < 8; i++) { const x = 1000 + i * 2200; await cmds('ZOOM', 'W', x + ',' + x, '@1600,1000'); await idle(); peak = Math.max(peak, (await mem()).cache); }
  const after = await mem();
  ok(peak <= 34, 'tiles kept stay under the limit less the reader’s own 32 MB (MB)', peak);
  console.log('     memory before attach ' + JSON.stringify(before) + ' after the sweep ' + JSON.stringify(after));
  ok(after.heap - before.heap < 64 + 150, 'the page heap grew by less than the limit plus 150 MB', after.heap - before.heap);
  await cmds('IMAGECACHE', '256');

  console.log('\n== clip and fade');
  await cmds('ZOOM', 'W', '0,' + (W - 400), '@600,400'); await idle();
  const select = () => page.evaluate(() => { const d = window.cadcraft.doc; const e = [...d.model.values()].find((x) => x.type === 'insert'); window.cadcraft.host.setSelection(new Set([e.id])); });
  await select();
  await cmds('IMAGECLIP', 'R', '0,' + (W - 200), '@400,200'); await idle();
  const out = await look([[96, W - 96], [480, W - 320]]);
  ok(near(out[0], P(96, 96)) && !near(out[1], P(480, 320), 20), 'clip: inside shows, outside does not', out);
  await page.keyboard.press('Escape'); await select();
  await cmds('IMAGEADJUST', 'F', '60', ''); await idle();
  const faded = (await look([[96, W - 96]]))[0];
  ok(!near(faded, P(96, 96), 20), 'fade changes what is drawn', [faded, P(96, 96)]);
  await page.keyboard.press('Escape'); await cmds('U', 'U'); await idle();

  console.log('\n== rotation and snap to the frame');
  await select();
  await cmds('ROTATE', '0,' + W, '-30');
  const turn = (x, y) => { const t = -Math.PI / 6, dx = x, dy = -y; return [dx * Math.cos(t) - dy * Math.sin(t), W + dx * Math.sin(t) + dy * Math.cos(t)]; };   // file pixel → drawing point
  await cmds('ZOOM', 'W', '0,' + (W - 700), '@900,700'); await idle();
  const rot = await look([turn(96, 96), turn(480, 352)]);
  ok(near(rot[0], P(96, 96)) && near(rot[1], P(480, 352)), 'turned 30 degrees: the pixels are at their turned places', rot);
  await cmds('U'); await idle();
  await page.keyboard.press('Escape');
  await cmds('ZOOM', 'W', '-100,' + (W - 100), '@200,200'); await idle();
  await cmd('LINE');
  const c0 = await page.evaluate((w) => { const r = document.querySelector('[data-over]').getBoundingClientRect(), s = window.cadcraft.view.toScreen(0, w); return [r.left + s.x + 4, r.top + s.y + 3]; }, W);
  await page.mouse.move(c0[0] - 2, c0[1] - 2); await page.mouse.move(c0[0], c0[1]); await page.waitForTimeout(400); await page.mouse.click(c0[0], c0[1]);
  await cmds('@50,0', ''); await page.keyboard.press('Escape');
  const line = await page.evaluate(() => { const l = [...window.cadcraft.doc.model.values()].filter((e) => e.type === 'line').pop(); return l && [l.x1, l.y1]; });
  ok(line && Math.hypot(line[0], line[1] - W) < 1e-6, 'a point snaps to the frame’s corner', line);
  await cmds('U'); await idle();

  console.log('\n== plot');
  const plot = (area, paper) => page.evaluate(async ([area, paper]) => {
    const url = performance.getEntriesByType('resource').map((e) => e.name).find((n) => /\/dev\/plot\.js(\?|$)/.test(n) || /\/plot\.js(\?|$)/.test(n));
    const P2 = await import(url), d = window.cadcraft.doc;
    const sheet = P2.modelSheet(d, { area, paper }), list = P2.displayList(d, sheet);
    const p = [...window.ccTiled.pictures].find((x) => x.rec.name === 'tiled.tif'), t0 = p.stats.file.tiles, start = performance.now();
    const made = await P2.toPdf(list, { maxDpi: 300 });
    const text = new TextDecoder('latin1').decode(made.bytes), imgs = [];
    const re = /\/Subtype \/Image \/Width (\d+) \/Height (\d+) \/ColorSpace \/DeviceRGB \/BitsPerComponent 8 \/Filter \/FlateDecode(?: \/SMask \d+ 0 R)? \/Length (\d+) >>\nstream\n/g;
    for (let m; (m = re.exec(text));) {
      const from = m.index + m[0].length, data = made.bytes.slice(from, from + +m[3]);
      const rgb = new Uint8Array(await new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate'))).arrayBuffer());
      imgs.push({ w: +m[1], h: +m[2], rgb });
    }
    const q = p.stats.plot, out = { bytes: made.bytes.length, ms: Math.round(performance.now() - start), pictures: made.report.pictures, tiles: p.stats.file.tiles - t0, level: q.level, outW: q.outW, outH: q.outH, window: q.window, imgs: imgs.map((i) => [i.w, i.h]) };
    // against the file's own pixels, averaged the same way; the rows at each join are all checked
    const pat = (x, y) => [((x >> 9) % 8) * 32 + 8, ((y >> 9) % 8) * 32 + 8, ((x >> 6) ^ (y >> 6)) & 1 ? 200 : 40];
    const sx = q.window.w / q.outW, sy = q.window.h / q.outH, rows = new Set();
    for (let y = 0; y < q.outH; y += 41) rows.add(y);
    for (let y = 512; y < q.outH; y += 512) for (let k = -2; k < 3; k++) rows.add(y + k);
    let sum = 0, n = 0, joinSum = 0, joinN = 0;
    for (const y of rows) {
      const band = Math.floor(y / 512), im = imgs[band];
      if (!im || y >= q.outH) continue;
      for (let x = 0; x < q.outW; x += 13) {
        const x0 = Math.floor(q.window.x + x * sx + 1e-6), x1 = Math.max(x0 + 1, Math.floor(q.window.x + (x + 1) * sx + 1e-6));
        const y0 = Math.floor(q.window.y + y * sy + 1e-6), y1 = Math.max(y0 + 1, Math.floor(q.window.y + (y + 1) * sy + 1e-6));
        const c = [0, 0, 0]; let k = 0;
        for (let j = y0; j < y1; j++) for (let i = x0; i < x1; i++) { const v = pat(i, j); c[0] += v[0]; c[1] += v[1]; c[2] += v[2]; k++; }
        const o = ((y - band * 512) * im.w + x) * 3;
        for (let ch = 0; ch < 3; ch++) { const diff = Math.abs(im.rgb[o + ch] - c[ch] / k); sum += diff; n++; if (y % 512 <= 2 || y % 512 >= 510) { joinSum += diff; joinN++; } }
      }
    }
    out.mean = n ? sum / n : -1; out.join = joinN ? joinSum / joinN : null;
    return out;
  }, [area, paper]);
  await cmds('ZOOM', 'E'); await idle();
  const tenth = await plot({ minX: 2000, minY: 9000, maxX: 9600, maxY: 14265 }, 'iso-a3');
  const w0 = tenth.window, f = 2 ** tenth.level;
  const expect = (Math.ceil((w0.x + w0.w) / f / 512) - Math.floor(w0.x / f / 512)) * (Math.ceil((w0.y + w0.h) / f / 512) - Math.floor(w0.y / f / 512));
  console.log('     ' + JSON.stringify(tenth));
  ok(tenth.tiles > 0 && tenth.tiles <= expect && expect < 600, 'a tenth of the picture on A3 at 300 dpi reads only the window’s tiles', { read: tenth.tiles, window: expect, whole: 1600 });
  ok(tenth.imgs.length === Math.ceil(tenth.outH / 512) && tenth.imgs.length > 1 && tenth.pictures === 1, 'the PDF holds it in bands', tenth.imgs);
  ok(tenth.mean >= 0 && tenth.mean < 2, 'the PDF picture differs from the file’s window by a mean under 2 of 255', tenth.mean);
  ok(tenth.join !== null && tenth.join < 2, 'no line at the band joins', tenth.join);
  const whole = await plot({ minX: 0, minY: 0, maxX: W, maxY: W }, 'iso-a4');
  ok(whole.level >= 3, 'the whole picture on A4 uses a coarse level', { level: whole.level, outW: whole.outW, ms: whole.ms });
  const other = await page.evaluate(async () => {
    const url = performance.getEntriesByType('resource').map((e) => e.name).find((n) => /\/plot\.js(\?|$)/.test(n));
    const P2 = await import(url), d = window.cadcraft.doc;
    const list = P2.displayList(d, P2.modelSheet(d, { area: { minX: 0, minY: 0, maxX: 20000, maxY: 20000 }, paper: 'iso-a4' }));
    const png = await P2.toPngBlob(list, { dpi: 100 }), bm = await createImageBitmap(png.blob);
    const c = new OffscreenCanvas(bm.width, bm.height), g = c.getContext('2d'); g.drawImage(bm, 0, 0);
    const mid = Array.from(g.getImageData(bm.width >> 1, bm.height >> 1, 1, 1).data.slice(0, 3));
    const svg = P2.toSvg(await P2.readyPlotPictures(list, 100));
    return { mid, svg: svg.text.length, shown: svg.report.shown };
  });
  ok(other.mid.some((v) => v < 240), 'the PNG plot holds the picture', other.mid);
  ok(other.shown === 1 && other.svg > 2000, 'the SVG plot holds the picture', other);

  console.log('\n== B: the same in strips, no reduced copies');
  await erase();
  const msB = await attachNow(B, W);
  await cmds('ZOOM', 'E'); await idle();
  s = await pic('strips.tif');
  ok(s && s.over && !s.failed && s.level >= 4, 'attached; zoomed out uses the coarse level', s && { level: s.level, ms: msB, failed: s.failed });
  await cmds('ZOOM', 'W', '0,' + (W - 400), '@600,400'); await idle();
  [good, got] = await cornerOk();
  ok(good && (await pic('strips.tif')).level === 0, 'its corner is sharp and right', got);

  console.log('\n== C: a file over 64 MB is read from disk, piece by piece');
  await erase();
  const msC = await attachNow(C, 8000);
  const read1 = (await pic('plain.tif')).file.bytes;
  await cmds('ZOOM', 'W', '0,5600', '@600,400'); await idle();
  s = await pic('plain.tif');
  ok(s && s.blob && s.bytes === 0 && !s.failed, 'kept as the file, not read into memory', s && { ms: msC, failed: s.failed, blob: s.blob });
  const cc = await look([[96, 6000 - 96], [480, 6000 - 352]]);
  ok(near(cc[0], P(96, 96)) && near(cc[1], P(480, 352)) && s.file.bytes - read1 < 14e6, 'its corner is right, and only the strips there were read again (8 of 94)', { cc, readForCorner: s.file.bytes - read1 });

  console.log('\n== a small tiled TIFF draws as other pictures do');
  await erase();
  await attachNow(D, 700, false);
  await cmds('ZOOM', 'E'); await page.waitForTimeout(900);
  const sm = await look([[96, 500 - 96]]);
  ok(near(sm[0], P(96, 96)) && !(await pic('small.tif')), 'drawn whole, not by tiles', sm);
  ok(!problems.length, 'no page errors', problems.slice(0, 5));
} catch (e) {
  fail++; console.log('  FAIL ' + e.stack);
} finally {
  await browser.close();
  fs.rmSync(TMP, { recursive: true, force: true });
}
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
