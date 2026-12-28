#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * browser-jp2.mjs (MW.1520): JPEG 2000 pictures on /lab/cadcraft: attach, embed, place at the location the file carries,
 * save and reopen, plot. Files from make-jp2.py (jp2-fixtures/), location boxes added by jp2-helpers.mjs.
 *   tools/gpu-remote/run.sh --session mw1520 --lab --timeout 600 --no-detach -- tools/cadcraft-test/browser-jp2.mjs --shots tmp
 */
// gpu-with: public_html/assets/apps/cadcraft/dev public_html/assets/vendor/proj4/current tools/raster/tiff-write.mjs
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { registerHooks } from 'node:module';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { launch, labCookie, machine, BASE } from '../gpu-remote/browser.mjs';
import { writeTiff } from '../raster/tiff-write.mjs';
import { addBox, addGeoBox, geoAt, worldText } from './jp2-helpers.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url)), REPO = path.resolve(HERE, '../..');
const APP = path.join(REPO, 'public_html/assets/apps/cadcraft/dev');
const imports = JSON.parse(fs.readFileSync(path.join(APP, 'manifest.json'), 'utf8')).imports || {};
registerHooks({ resolve(spec, ctx, next) { return spec === 'proj4' && imports[spec] ? { url: pathToFileURL(path.join(REPO, 'public_html', imports[spec])).href, shortCircuit: true } : next(spec, ctx); } });
const load = (f) => import(pathToFileURL(path.join(APP, f)).href);
const I18n = await load('i18n.js');
I18n.init({ strings: JSON.parse(fs.readFileSync(path.join(APP, 'lang/en.json'), 'utf8')) });
const { decodePng } = await load('pictures.js');
const C = await load('crs.js');
C.setCatalog(JSON.parse(fs.readFileSync(path.join(APP, 'crs-db.json'), 'utf8')));

const a = process.argv.slice(2), si = a.indexOf('--shots'), SHOTS = si >= 0 ? a[si + 1] : null;
if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'jp2-'));
const fx = (n) => fs.readFileSync(path.join(HERE, 'jp2-fixtures', n));
const E = 2600000, N = 1200000;
const color = new Uint8Array(fx('color.jp2'));
const geo = Buffer.from(addGeoBox(color, geoAt(E, N, 0.5)));
const broken = (() => { const b = Uint8Array.from(color); b.fill(0xff, b.length - 2000, b.length - 100); for (let i = 0; i < b.length - 1; i++) if (b[i] === 0xff && b[i + 1] === 0x52) { b.fill(0, i + 2, i + 8); break; } return Buffer.from(b); })();
const quad = (x, y) => [[220, 30, 30], [30, 180, 60], [40, 70, 210], [240, 200, 20]][(y >= 200 ? 2 : 0) + (x >= 300 ? 1 : 0)];
const tif = (() => { const fill = (x, y, w, h) => { const o = new Uint8Array(w * h * 3); for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) o.set(quad(x + i, y + j), (j * w + i) * 3); return o; }; return Buffer.from(writeTiff([{ w: 600, h: 400, rps: 64, fill }])); })();
const F = (name, buffer) => ({ name, mimeType: 'application/octet-stream', buffer });

let pass = 0, fail = 0;
// the progress also goes to a file of this test's own on the workstation (the run log there can be replaced by the next job)
if (process.env.CC_GPU_REMOTE) { const say = console.log, f = 'C:/Users/Public/cc-runs/mw1520-progress.log'; fs.writeFileSync(f, ''); console.log = (...x) => { say(...x); try { fs.appendFileSync(f, new Date().toISOString().slice(11, 19) + ' ' + x.join(' ') + '\n'); } catch { /* the run log has it */ } }; }
const ok = (c, m, extra = '') => { if (c) { pass++; console.log('  ok   ' + m); } else { fail++; console.log('  FAIL ' + m + (extra !== '' ? ' - ' + (typeof extra === 'string' ? extra : JSON.stringify(extra)) : '')); } };
const problems = [];
const browser = await launch({ webgl: true });
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, serviceWorkers: 'block', acceptDownloads: true });
await ctx.addCookies(labCookie());
await ctx.addInitScript(() => {
  try { localStorage.setItem('cadcraft.tour.auto', 'off'); localStorage.setItem('cadcraft.tour', 'skipped'); } catch { /* none */ }   // the first-visit tour would cover the drawing
  window.showOpenFilePicker = undefined; window.showSaveFilePicker = undefined;   // the plain file inputs and downloads, which the test can drive
  new MutationObserver(() => { const b = document.querySelector('[data-autosave-dialog][open] [data-autosave-discard]'); if (b) b.click(); })
    .observe(document, { childList: true, subtree: true, attributes: true, attributeFilter: ['open'] });
});
let page = null;
const open = async () => {
  if (page) await page.close();
  page = await ctx.newPage();
  page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) problems.push('console: ' + m.text()); });
  page.on('pageerror', (e) => problems.push('pageerror: ' + e.message));
  page.setDefaultTimeout(30000);
  await page.goto(BASE + '/lab/cadcraft', { waitUntil: 'load' });
  await page.waitForFunction(() => !!window.cadcraft?.commands, null, { timeout: 90000 });
  await page.waitForTimeout(1500);
};
const log = () => page.evaluate(() => document.querySelector('[data-history]')?.textContent || '');
// a question shows in the prompt line while it waits, what was said in the history: both are read
const waitLog = (re, ms = 30000) => page.waitForFunction(([s]) => new RegExp(s).test((document.querySelector('[data-prompt]')?.textContent || '') + '\n' + (document.querySelector('[data-history]')?.textContent || '')), [re.source], { timeout: ms }).catch(async () => { console.log('     (waited for ' + re.source + '; prompt: ' + await page.evaluate(() => document.querySelector('[data-prompt]')?.textContent) + '; log ends: ' + (await log()).slice(-300) + ')'); });
const type = async (s) => { await page.click('[data-cmd-input]'); await page.keyboard.type(s); await page.keyboard.press('Enter'); await page.waitForTimeout(350); };
const busy = () => page.evaluate(() => window.cadcraft.engine.busy);
const idle = () => page.waitForFunction(() => !window.cadcraft.engine.busy, null, { timeout: 30000 }).catch(() => {});
/** IMAGEATTACH with `files`; `embed` answers the link / embed prompt; `located`: the file's place is offered and taken. */
async function attach(files, { embed = false, located = false, at = '0,0', width = '600', failed = false } = {}) {
  const chooser = page.waitForEvent('filechooser');
  await type('IMAGEATTACH');
  (await (await chooser).setFiles(files));
  if (!failed && /\.(jp2|j2k)$/i.test(files[0].name)) { await waitLog(/embed it in the drawing\?/, 90000); await type(embed ? 'E' : 'L'); }
  if (located) { await waitLog(/Place it there\?/); await type('A'); }
  else { await waitLog(/lower-left corner of/); await type(at); await type(width); await type('0'); }
  await idle();
}
const pictures = () => page.evaluate(() => [...window.cadcraft.doc.model.values()].filter((e) => e.type === 'insert').map((e) => {
  const f = window.cadcraft.doc.blocks.get(e.block)?.entities.find((x) => x.pic);
  return { x: e.x, y: e.y, rot: e.rot, block: e.block, pic: f?.pic || null, ole: !!f?.ole };
}));
/** The screen colors at four world points. */
async function colors(points) {
  await type('ZOOM'); await type('E'); await type('ZOOM'); await type('0.8X'); await page.keyboard.press('Escape'); await page.waitForTimeout(900);
  const at = await page.evaluate((pts) => { const v = window.cadcraft.view, r = document.querySelector('[data-over]').getBoundingClientRect(); return pts.map(([x, y]) => { const s = v.toScreen(x, y); return [Math.round(r.left + (v.x0 || 0) + s.x), Math.round(r.top + (v.y0 || 0) + s.y)]; }); }, points);
  const img = await decodePng(new Uint8Array(await page.screenshot()));
  return at.map(([x, y]) => [...img.rgb.subarray((y * img.w + x) * 3, (y * img.w + x) * 3 + 3)]);
}
const WANT = [quad(0, 0), quad(400, 0), quad(0, 300), quad(400, 300)];   // top left, top right, bottom left, bottom right
const corners = (x, y, w, h) => [[x + w * 0.22, y + h * 0.78], [x + w * 0.78, y + h * 0.78], [x + w * 0.22, y + h * 0.22], [x + w * 0.78, y + h * 0.22]];
const like = (got, want, tol = 14) => got.every((c, i) => c.every((v, k) => Math.abs(v - want[i][k]) <= tol));
const setDrawing = (units, code) => page.evaluate(([u, c]) => window.cadcraft.doc.change('t', () => window.cadcraft.doc.setMeta({ units: u, ...(c ? { geo: { crs: { code: c, unit: 'm', place: { x: 0, y: 0, e: 0, n: 0, rot: 0 } } } } : {}) })), [units, code]);
const size = (p) => [p.pic.ux * p.pic.w, p.pic.vy * p.pic.h];
const shot = async (n) => { if (SHOTS) await page.screenshot({ path: path.join(SHOTS, n + '.png') }); };
const download = async (cmd) => {
  const wait = page.waitForEvent('download');
  await cmd();
  const d = await wait, f = path.join(TMP, d.suggestedFilename());
  await d.saveAs(f);
  return f;
};
const openFile = async (f) => { const chooser = page.waitForEvent('filechooser'); await type('OPEN'); await (await chooser).setFiles(f); await page.waitForTimeout(2500); };

try {
  await open();
  console.log('== machine: ' + await machine(page));
  console.log('== (a) a color .jp2, (b) .j2k and 16-bit gray');
  await attach([F('color.jp2', color.length ? Buffer.from(color) : null)]);
  let got = await colors(corners(0, 0, 600, 400));
  ok(like(got, WANT), 'color.jp2 shows its four colors', got);
  await shot('a-color');
  await attach([F('color2.j2k', fx('color.j2k'))], { at: '700,0' });
  got = await colors(corners(700, 0, 600, 400));
  ok(like(got, WANT), 'the bare codestream shows the same', got);
  await attach([F('gray16.jp2', fx('gray16.jp2'))], { at: '1400,0', width: '300' });
  got = await colors([[1550, 100]]);
  ok(like(got, [[156, 156, 156]], 6), '16-bit gray shown as 8-bit', got);
  const dlg = await page.evaluate(() => [...document.querySelectorAll('dialog[open]')].map((d) => d.innerText.slice(0, 80)));
  ok(!dlg.length, 'no dialog left open', dlg);

  console.log('== (j) PNG, JPEG, TIFF as before');
  await open();
  await attach([F('color.png', fx('color.png'))]);
  await attach([F('color.jpg', fx('color.jpg'))], { at: '700,0' });
  await attach([F('color.tif', tif)], { at: '1400,0' });
  got = [...await colors(corners(0, 0, 600, 400)), ...await colors(corners(700, 0, 600, 400)), ...await colors(corners(1400, 0, 600, 400))];
  ok(like(got, [...WANT, ...WANT, ...WANT]), 'PNG, JPEG and TIFF show', got);

  console.log('== (c) the location box, meters and millimeters');
  await open();
  await setDrawing('meters', 2056);
  await attach([F('geo.jp2', geo)], { located: true });
  let p = (await pictures())[0];
  ok(p && Math.abs(p.x - E) < 0.001 && Math.abs(p.y - (N - 200)) < 0.001 && Math.abs(size(p)[0] - 300) < 0.001 && Math.abs(size(p)[1] - 200) < 0.001 && Math.abs(p.rot) < 1e-9, 'meters: corners within 1 mm', p);
  got = await colors(corners(E, N - 200, 300, 200));
  ok(like(got, WANT), 'shown at its location (large coordinates)', got);
  await shot('c-location');
  await open();
  await setDrawing('millimeters', 2056);
  await attach([F('geo.jp2', geo)], { located: true });
  p = (await pictures())[0];
  ok(p && Math.abs(p.x - E * 1000) < 1 && Math.abs(size(p)[0] - 300000) < 0.001, 'millimeters: 1000 times larger', p);

  console.log('== (d) a world file only');
  await open();
  await setDrawing('meters', 2056);
  await attach([F('color.jp2', Buffer.from(color)), F('color.j2w', Buffer.from(worldText(E, N, 0.5)))], { located: true });
  p = (await pictures())[0];
  ok(p && Math.abs(p.x - E) < 0.001 && Math.abs(p.y - (N - 200)) < 0.001 && Math.abs(size(p)[0] - 300) < 0.001, 'the same place from the .j2w', p);

  console.log('== (e) another coordinate system');
  await open();
  await setDrawing('meters', 32632);
  await attach([F('geo.jp2', geo)], { located: true });
  p = (await pictures())[0];
  const to = C.transformer(C.byCode(2056).proj4, C.byCode(32632).proj4);
  const [e0, n0] = to(E, N - 200), [e1, n1] = to(E + 300, N - 200);
  ok(p && Math.abs(p.x - e0) < 0.001 && Math.abs(p.y - n0) < 0.001 && Math.abs(p.rot - Math.atan2(n1 - n0, e1 - e0)) < 1e-9 && Math.abs(size(p)[0] - Math.hypot(e1 - e0, n1 - n0)) < 0.001, 'converted corners match crs.js', { p, e0, n0 });
  ok(/converted from/.test(await log()), 'the conversion is said');

  console.log('== (f) embed, DWG, reopen with no file');
  await open();
  await attach([F('color.jp2', Buffer.from(color))], { embed: true });
  p = (await pictures())[0];
  ok(p?.ole && /Embedded color\.jp2/.test(await log()), 'embedded in the drawing', p);
  got = await colors(corners(0, 0, 600, 400));
  ok(like(got, WANT), 'the embedded picture shows', got);
  const dwg = await download(async () => { await type('-SAVEAS'); await type('DWG'); for (let i = 0; i < 4 && await busy(); i++) await type(''); });
  await open();
  await openFile(dwg);
  got = await colors(corners(0, 0, 600, 400));
  ok(like(got, WANT), 'DWG reopened: the picture shows with no file', got);
  ok(!(await page.evaluate(() => document.querySelector('dialog[open]'))), 'nothing is asked for');
  await shot('f-dwg');

  console.log('== (f) attached, DXF, reopen with and without the file');
  await open();
  await attach([F('color.jp2', Buffer.from(color))]);
  const dxf = await download(async () => { await type('-SAVEAS'); await type('X'); for (let i = 0; i < 5 && await busy(); i++) await type(''); });
  ok(/color\.jp2/.test(fs.readFileSync(dxf, 'latin1')), 'the DXF names color.jp2');
  await open();
  await openFile(dxf);
  await page.waitForSelector('dialog.cc-ask[open]');
  let text = await page.evaluate(() => document.querySelector('dialog.cc-ask[open]').innerText);
  ok(/color\.jp2/.test(text), 'without the file: the offer to find it', text.replace(/\s+/g, ' '));
  const chooser = page.waitForEvent('filechooser');
  await page.click('dialog.cc-ask[open] button[data-key="files"]');
  await (await chooser).setFiles([F('color.jp2', Buffer.from(color))]);
  await waitLog(/1 picture file added/);
  await page.waitForTimeout(1000);
  got = await colors(corners(0, 0, 600, 400));
  ok(like(got, WANT), 'DXF reopened with the file: shown', got);
  await open();
  await openFile(dxf);
  await page.waitForSelector('dialog.cc-ask[open]');
  await page.click('dialog.cc-ask[open] button[data-key="later"]');
  await page.waitForTimeout(500);
  got = await colors(corners(0, 0, 600, 400));
  ok((await pictures()).length === 1 && !like(got, WANT), 'without the file: a frame', got);
  await shot('f-frame');

  console.log('== (g) plot to PDF');
  await open();
  await attach([F('color.jp2', Buffer.from(color))]);
  await type('ZOOM'); await type('E'); await type('PLOT');
  await page.waitForSelector('[data-plot-info]', { state: 'visible' });
  await page.waitForTimeout(1500);
  await page.waitForFunction(() => !document.querySelector('[data-plot-save]').disabled);
  const pdf = fs.readFileSync(await download(async () => { await page.click('[data-plot-save]'); }), 'latin1');
  ok(/\/Subtype\s*\/Image/.test(pdf) && /\/Width 600\b/.test(pdf) && /\/Height 400\b/.test(pdf), 'the picture is in the PDF, 600 x 400');

  console.log('== (h) 12,000 x 9,000');
  await open();
  await attach([F('big.jp2', fx('big.jp2'))], { width: '600' });
  ok(/12000 × 9000 pixels; it is shown at 6000 × 4500/.test(await log()), 'reduced, with the note', (await log()).slice(-300));
  got = await colors(corners(0, 0, 600, 450));
  ok(like(got, WANT), 'the big picture shows', got);
  p = (await pictures())[0];
  ok(p.pic.w === 12000 && p.pic.h === 9000, 'the drawing keeps the true size', p.pic);
  await page.evaluate(() => { const id = window.cadcraft.doc.all().find((e) => e.type === 'insert').id; window.cadcraft.host.setSelection(new Set([id])); });
  await page.waitForTimeout(800);
  ok(await page.evaluate(() => /12000 × 9000 pixels, shown at 6000 × 4500/.test(document.body.innerText)), 'Properties names both sizes');
  await shot('h-big');

  console.log('== (i) a broken file');
  await open();
  await attach([F('broken.jp2', broken)], { failed: true });
  ok(/broken\.jp2 cannot be shown: /.test(await log()), 'the reason in words', (await log()).slice(-300));
  ok((await pictures()).length === 1, 'a frame is placed');
  await shot('i-broken');

  console.log('== drop');
  await open();
  await setDrawing('meters', 2056);
  await page.evaluate(([j, w]) => {
    const dt = new DataTransfer();
    dt.items.add(new File([Uint8Array.from(j)], 'drop.jp2'));
    dt.items.add(new File([w], 'drop.j2w'));
    const s = document.querySelector('[data-stage]'), r = s.getBoundingClientRect();
    s.dispatchEvent(new DragEvent('drop', { bubbles: true, cancelable: true, dataTransfer: dt, clientX: r.left + 200, clientY: r.top + 200 }));
  }, [[...color], worldText(E, N, 0.5)]);
  await waitLog(/embed it in the drawing\?/); await type('L');
  await waitLog(/Place it there\?/); await type('A'); await idle();
  p = (await pictures())[0];
  ok(p && Math.abs(p.x - E) < 0.001 && p.pic.file === 'drop.jp2', 'a dropped .jp2 is attached, its world file with it', p);
} catch (err) { fail++; console.log('  FAIL threw: ' + (err.stack || err)); await shot('threw'); }
ok(!problems.length, 'the page raised no errors', problems.join(' | ').slice(0, 800));
await browser.close();
console.log('\n' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
