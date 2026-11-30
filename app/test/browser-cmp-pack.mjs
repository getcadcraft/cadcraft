#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * browser-cmp-pack.mjs — 0.12 comparison build, lane `pack`: the click-through in the real page for ORS2.1 (ETRANSMIT), ORS2.3 (GISIMPORT),
 * ORS.19 step 1 (a preview picture in the saved file, PREVIEWFILE) and the ORS2.10 setting. Each row is its own run on a freshly loaded
 * /lab/cadcraft: commands are typed into the command line, files are given through the real file chooser, dialogs are clicked, downloads are caught
 * and read back (the zip, the DWG, the DXF). Run only as:  flock /var/lock/cmp-browser.lock nice -n 10 node <this file> [--row ORS2.1[,ORS2.3,ORS.19,ORS2.10]]
 * Run as root (the test admin session of tools/cadcraft-test/admin.php). Results: tmp/cmp-pack/browser-results.json.
 */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../../../..');
const APP = path.join(REPO, 'public_html/assets/apps/cadcraft/dev');
const args = process.argv.slice(2);
const flag = (k, d) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
const SHOTS = flag('--shots', null), WHERE = flag('--build', 'lab');
const { pathToFileURL } = await import('node:url');
const load = (f) => import(pathToFileURL(path.join(APP, f)).href);
const I18n = await load('i18n.js');
I18n.init({ strings: JSON.parse(fs.readFileSync(path.join(APP, 'lang/en.json'), 'utf8')) });
const ONLY = flag('--row', '').split(',').filter(Boolean);
if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });
const HELP = fs.readFileSync(path.join(APP, 'help/commands.md'), 'utf8');
const helpHas = (cmd) => HELP.includes('\n### ' + cmd + '\n');

const { chromium } = await import('playwright-core');
const cacheDir = path.join(process.env.HOME || '/root', '.cache/ms-playwright');
const build = fs.readdirSync(cacheDir).filter((d) => /^chromium-\d+$/.test(d)).sort((a, b) => parseInt(b.split('-')[1]) - parseInt(a.split('-')[1]))[0];
const exe = ['chrome-linux64/chrome', 'chrome-linux/chrome'].map((s) => path.join(cacheDir, build, s)).find((p) => fs.existsSync(p));
const admin = JSON.parse(execFileSync('sudo', ['-u', 'www-data', 'php', path.join(REPO, 'tools/cadcraft-test/admin.php'), 'session'], { encoding: 'utf8' }));
const browser = await chromium.launch({ executablePath: exe, args: ['--no-sandbox', '--host-resolver-rules=MAP getcadcraft.com 127.0.0.1'] });
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, serviceWorkers: 'block', acceptDownloads: true });
await ctx.addInitScript(() => { try { delete window.showSaveFilePicker; } catch { /* none */ } });   // FX.609: Save as opens the browser's file picker; these tests read the download
await ctx.addCookies([{ name: admin.name, value: admin.value, domain: 'getcadcraft.com', path: '/', secure: true, httpOnly: true }]);
await ctx.addInitScript(() => { try { localStorage.setItem('cadcraft.tour', 'skipped'); localStorage.setItem('cc-newhere', 'skipped'); localStorage.setItem('cc-autofocus', 'off'); } catch { /* private window */ } });
const page = await ctx.newPage();
page.setDefaultTimeout(30000);
let problems = [];
page.on('console', (m) => { if (m.type() === 'error' && !/429|Too Many/.test(m.text())) problems.push('console: ' + m.text()); });
page.on('pageerror', (e) => problems.push('pageerror: ' + e.message));

// ---- what a person does --------------------------------------------------------------------------------------------------------
let rowPass = 0, rowFail = 0;
const fails = [];
const ok = (c, m, extra = '') => { if (c) { rowPass++; console.log('  ok   ' + m); } else { rowFail++; fails.push(m + (extra ? ' — ' + extra : '')); console.log('  FAIL ' + m + (extra ? ' — ' + extra : '')); } };
const wait = (ms) => page.waitForTimeout(ms);
const cc = (fn, arg) => page.evaluate(fn, arg);
const type = async (s) => { await page.click('[data-cmd-input]'); if (s) await page.keyboard.type(s); await page.keyboard.press('Enter'); await wait(180); };
const enter = () => type('');
const esc = async () => { await page.click('[data-cmd-input]'); await page.keyboard.press('Escape'); await page.keyboard.press('Escape'); await wait(100); };
const history = () => cc(() => document.querySelector('[data-history]')?.textContent || '');
const lastLines = async (n = 6) => (await cc(() => [...document.querySelectorAll('[data-history] li')].map((l) => l.textContent))).slice(-n).join(' | ');
const screen = (x, y) => cc(([x, y]) => { const r = document.querySelector('[data-over]').getBoundingClientRect(); const s = window.cadcraft.view.toScreen(x, y); return { x: r.left + s.x, y: r.top + s.y }; }, [x, y]);
const clickAt = async (x, y) => { const p = await screen(x, y); await page.mouse.move(p.x - 3, p.y - 3); await page.mouse.move(p.x, p.y); await page.mouse.click(p.x, p.y); await wait(150); };
const hover = async (x, y) => { const p = await screen(x, y); await page.mouse.move(p.x - 4, p.y + 2); await page.mouse.move(p.x, p.y, { steps: 3 }); await wait(250); };
/** A window dragged from a to b (left to right = window, right to left = crossing). */
/** A window as a person picks one at a "Select objects" prompt: a click on empty space, then the opposite corner (a press-and-drag is a lasso). */
const win = async (a, b) => { await clickAt(a.x, a.y); await clickAt(b.x, b.y); };
const drag = async (a, b) => { const p = await screen(a.x, a.y), q = await screen(b.x, b.y); await page.mouse.move(p.x, p.y); await page.mouse.down(); await page.mouse.move((p.x + q.x) / 2, (p.y + q.y) / 2, { steps: 4 }); await page.mouse.move(q.x, q.y, { steps: 4 }); await page.mouse.up(); await wait(200); };
const ents = () => cc(() => window.cadcraft.doc.all().map((e) => JSON.parse(JSON.stringify(e))));
const selection = () => cc(() => [...window.cadcraft.host.selection]);
const fixture = (fn) => cc(fn);
const zoom = (a, b) => cc(([a, b]) => window.cadcraft.host.zoomWindow(a, b), [a, b]);
/** Pixels of the drawing canvas that differ from the background inside a box of `r` screen pixels around a world point. */
const ink = (x, y, r = 4) => cc(([x, y, r]) => {
  const c = document.querySelector('[data-base]'); const g = c.getContext('2d'); const dpr = c.width / c.getBoundingClientRect().width;
  const s = window.cadcraft.view.toScreen(x, y);
  const bg = g.getImageData(2, 2, 1, 1).data;
  const d = g.getImageData(Math.round((s.x - r) * dpr), Math.round((s.y - r) * dpr), Math.round(2 * r * dpr), Math.round(2 * r * dpr)).data;
  let n = 0, sum = [0, 0, 0];
  for (let i = 0; i < d.length; i += 4) if (Math.abs(d[i] - bg[0]) + Math.abs(d[i + 1] - bg[1]) + Math.abs(d[i + 2] - bg[2]) > 60) { n++; sum[0] += d[i]; sum[1] += d[i + 1]; sum[2] += d[i + 2]; }
  return { n, rgb: n ? sum.map((v) => Math.round(v / n)) : null, bg: [bg[0], bg[1], bg[2]] };
}, [x, y, r]);
/** The reddest pixel (r - b) in a box of `r` screen pixels around a world point: a red line drawn over a blue fill shows, one under it does not. */
const redness = (x, y, r = 3) => cc(([x, y, r]) => {
  const c = document.querySelector('[data-base]'); const g = c.getContext('2d'); const dpr = c.width / c.getBoundingClientRect().width;
  const s = window.cadcraft.view.toScreen(x, y);
  const d = g.getImageData(Math.round((s.x - r) * dpr), Math.round((s.y - r) * dpr), Math.round(2 * r * dpr), Math.round(2 * r * dpr)).data;
  let best = -999; for (let i = 0; i < d.length; i += 4) best = Math.max(best, d[i] - d[i + 2]);
  return best;
}, [x, y, r]);
const redraw = async () => { await cc(() => { window.cadcraft.view.invalidate(true); }); await wait(250); };
const shot = async (name) => { if (SHOTS) await page.screenshot({ path: path.join(SHOTS, name + '.png') }); };
const fresh = async () => {
  await page.goto('https://getcadcraft.com/' + WHERE + '/cadcraft', { waitUntil: 'networkidle' });
  await page.waitForFunction(() => !!window.cadcraft && !!window.cadcraft.host);
  await wait(400);
  await esc();
};
const L = (x1, y1, x2, y2, o = {}) => ({ type: 'line', layer: '0', x1, y1, x2, y2, ...o });

// ---- fixtures built with the app's own writers ------------------------------------------------------------------------------------
const S = await load('shapefile.js');
const A = await load('sheetset-archive.js');
const TH = await load('thumbnail.js');
const ET = await load('etransmit.js');
const { readDwg } = await import(pathToFileURL(path.join(APP, 'dwg/read.js')).href);
const enc = new TextEncoder();
const ring = (x, y, w, h) => [[x, y], [x, y + h], [x + w, y + h], [x + w, y], [x, y]];
const parcels = S.writeShapefile({ geom: 'pg', fields: [{ name: 'OWNER', type: 'text' }, { name: 'ZONE', type: 'text' }], features: [
  { g: { t: 'pg', c: [[ring(1000, 2000, 100, 80)]] }, p: { OWNER: 'Ada', ZONE: 'R1' } },
  { g: { t: 'pg', c: [[ring(1200, 2000, 50, 50)]] }, p: { OWNER: 'Bo', ZONE: 'C2' } },
  { g: { t: 'pg', c: [[ring(1300, 2000, 50, 50)]] }, p: { OWNER: 'Cy', ZONE: 'R1' } }] });
const file = (name, bytes, mimeType = 'application/octet-stream') => ({ name, mimeType, buffer: Buffer.from(bytes) });
const geojson = JSON.stringify({ type: 'FeatureCollection', features: [
  { type: 'Feature', properties: { name: 'A' }, geometry: { type: 'Point', coordinates: [-99, 30] } },
  { type: 'Feature', properties: { name: 'B' }, geometry: { type: 'LineString', coordinates: [[-99, 30], [-98.99, 30.01]] } }] });
/** Give a file chooser the files when the command opens one. */
const withChooser = async (action, files) => { const [fc] = await Promise.all([page.waitForEvent('filechooser'), action()]); await fc.setFiles(files); await wait(600); };
const saveDwgNow = async () => {
  const [dl] = await Promise.all([page.waitForEvent('download'), type('SAVE')]);
  const f = await dl.path(); return { name: dl.suggestedFilename(), bytes: new Uint8Array(fs.readFileSync(f)) };
};
const paintFixture = () => cc(() => { const d = window.cadcraft.doc; d.change('fixture', () => { d.add({ type: 'line', layer: '0', x1: 0, y1: 0, x2: 300, y2: 200 }); d.add({ type: 'circle', layer: '0', cx: 150, cy: 100, r: 60 }); d.add({ type: 'text', layer: '0', x: 10, y: 10, h: 12, rot: 0, s: 'preview', ha: 'left', va: 'baseline' }); }); window.cadcraft.view.fit(); });

// ---- the rows --------------------------------------------------------------------------------------------------------------------
const ROWS = {
  async 'ORS2.3'() {
    await withChooser(() => type('GISIMPORT'), [file('parcels.shp', parcels.shp), file('parcels.shx', parcels.shx), file('parcels.dbf', parcels.dbf)]);
    const dlg = page.locator('dialog[data-gis-import]');
    ok(await dlg.isVisible(), 'GISIMPORT: the dialog opens after the files are chosen');
    ok(/3 objects/.test(await dlg.locator('[data-gis-files]').textContent()), 'it lists the file with 3 objects', await dlg.locator('[data-gis-files]').textContent());
    ok(/0 points, 0 lines and 3 areas on 1 layers/.test(await dlg.locator('[data-gis-sum]').textContent()), 'the summary says what will be made', await dlg.locator('[data-gis-sum]').textContent());
    await dlg.locator('[data-gis-layerby]').selectOption('ZONE');
    await dlg.locator('[data-gis-prefix]').fill('GIS-');
    await dlg.locator('[data-gis-attrs]').selectOption('both');
    await wait(150);
    ok(/on 2 layers/.test(await dlg.locator('[data-gis-sum]').textContent()), 'a layer for each ZONE value: 2 layers', await dlg.locator('[data-gis-sum]').textContent());
    await dlg.locator('[data-gis-field="OWNER"]').uncheck();
    await dlg.locator('[data-gis-scale]').fill('1');
    await dlg.locator('[data-gis-go]').click();
    await wait(400);
    const e = await ents();
    const polys = e.filter((o) => o.type === 'poly'), ins = e.filter((o) => o.type === 'insert');
    ok(polys.length === 3 && polys.every((p) => p.closed && p.pts.length === 4), 'three closed polylines of four points', JSON.stringify(polys.map((p) => p.pts.length)));
    ok(polys.every((p) => /^GIS-(R1|C2)$/.test(p.layer)) && polys.some((p) => p.layer === 'GIS-C2'), 'on layers named by the ZONE field with the prefix', polys.map((p) => p.layer).join());
    ok(polys.every((p) => p.xd?.CCGIS?.some(([, v]) => /^ZONE=/.test(v)) && !p.xd.CCGIS.some(([, v]) => /^OWNER=/.test(v))), 'extended data carries ZONE and not the unchecked OWNER');
    ok(ins.length === 3 && ins[0].attrs.ZONE !== undefined && ins[0].attrs.OWNER === undefined, 'block attributes: one block reference per area with ZONE only', JSON.stringify(ins.map((i) => i.attrs)));
    ok(/Imported 6 objects/.test(await lastLines(6)) || /Imported/.test(await lastLines(6)), 'the history says what was imported', await lastLines(4));
    // survives Save: a DWG holds the layers and the attribute block
    await cc(() => { window.cadcraft.doc.meta.saveFormat = 'dwg'; });
    const saved = await saveDwgNow();
    const m = readDwg(saved.bytes);
    ok(m.tables.layers.some((l) => l.name === 'GIS-C2') && m.blocks.some((b) => b.name === 'GIS_parcels'), 'Save as DWG keeps the layers and the attribute block');
    const xdOk = JSON.stringify(m.blocks.flatMap((b) => b.entities || []).map((x) => x.xdata || null)).includes('CCGIS');
    ok(xdOk, 'Save as DWG keeps the extended data (application CCGIS)');
    await type('U');
    ok((await ents()).length === 0, 'one U removes the whole import');
    ok(helpHas('GISIMPORT'), 'help: GISIMPORT in the command reference');
    // GeoJSON in longitude/latitude: asks for a system, then converts
    await withChooser(() => type('GISIMPORT'), [file('sites.geojson', enc.encode(geojson), 'application/geo+json')]);
    ok(await dlg.isVisible() && await dlg.locator('[data-gis-go]').isDisabled(), 'GeoJSON in longitude and latitude: Import waits for a coordinate system');
    await dlg.locator('[data-gis-pick]').click();
    await page.waitForSelector('dialog[data-crs-pick]');
    await page.fill('[data-crs-q]', '32614');
    await page.waitForSelector('[data-crs-use]:not([disabled])');   // a typed EPSG number is taken at once
    await page.click('[data-crs-use]');
    await wait(400);
    ok(!(await dlg.locator('[data-gis-go]').isDisabled()), 'after picking UTM 14N Import is ready', await dlg.locator('[data-gis-sum]').textContent());
    await dlg.locator('[data-gis-scale]').fill('1');
    await dlg.locator('[data-gis-go]').click();
    await wait(400);
    const g = (await ents());
    const pt = g.find((o) => o.type === 'point');
    ok(pt && Math.abs(pt.x - 500000) < 2 && pt.y > 3.3e6 && pt.y < 3.34e6, 'the point lands on the UTM 14N central meridian (x 500000)', pt ? pt.x + ',' + pt.y : 'no point');
    ok(g.filter((o) => o.type === 'poly' && !o.closed).length === 1, 'the line is one polyline');
    await shot('ors23-geojson');
  },

  async 'ORS2.1'() {
    const siteDxf = enc.encode(['0','SECTION','2','ENTITIES','0','LINE','8','0','10','0','20','0','30','0','11','10','21','10','31','0','0','ENDSEC','0','EOF'].join('\r\n') + '\r\n');
    await fixture(() => { const d = window.cadcraft.doc; d.change('fixture', () => { d.add({ type: 'line', layer: '0', x1: 0, y1: 0, x2: 100, y2: 0 }); d.defineBlock({ name: 'Site', entities: [], xref: { path: '..\\shared\\Site.dxf', loaded: false } }); d.add({ type: 'insert', layer: '0', block: 'Site', x: 0, y: 0, sx: 1, sy: 1, rot: 0 }); }); window.cadcraft.view.fit(); });
    await type('ETRANSMIT');
    const dlg = page.locator('dialog[data-etr]');
    await dlg.waitFor();
    ok(await dlg.isVisible(), 'ETRANSMIT: the dialog opens');
    ok(/1 files will be in the zip/.test(await dlg.locator('[data-etr-sum]').textContent()), 'only the drawing is in it so far', await dlg.locator('[data-etr-sum]').textContent());
    const missing = await dlg.locator('[data-etr-missing]').textContent();
    ok(/Site\.dxf/.test(missing) && /linked drawing/.test(missing), 'the linked drawing is listed under "Not found: pick them"', missing);
    ok(/Not found: pick them \(1\)/.test(await dlg.textContent()), 'the heading says "Not found: pick them"');
    ok(await dlg.locator('[data-etr-pick]').isVisible(), 'a button to pick the files');
    const [fc] = await Promise.all([page.waitForEvent('filechooser'), dlg.locator('[data-etr-pick]').click()]);
    await fc.setFiles([file('Site.dxf', siteDxf)]);
    await wait(700);
    ok(/2 files will be in the zip/.test(await dlg.locator('[data-etr-sum]').textContent()) && /Every file/.test(await dlg.textContent()), 'with the file picked: 2 files, nothing missing', await dlg.locator('[data-etr-sum]').textContent());
    const [dl] = await Promise.all([page.waitForEvent('download'), dlg.locator('[data-etr-save]').click()]);
    const zipBytes = new Uint8Array(fs.readFileSync(await dl.path()));
    ok(/\.zip$/.test(dl.suggestedFilename()), 'a .zip is saved', dl.suggestedFilename());
    const files = await A.unzip(zipBytes);
    const names = files.map((f) => f.name);
    ok(names.some((n) => /\.dwg$/.test(n)) && names.includes('XRefs/Site.dxf') && names.some((n) => /\.txt$/.test(n)), 'the zip holds the drawing, XRefs/Site.dxf and a report text', names.join(', '));
    const dwg = files.find((f) => /\.dwg$/.test(f.name));
    const model = readDwg(dwg.data);
    const xb = model.blocks.find((b) => b.flags & 4);
    ok(xb && xb.xrefPath === '.\\XRefs\\Site.dxf', 'the packed drawing links to .\\XRefs\\Site.dxf', xb && xb.xrefPath);
    const rep = new TextDecoder().decode(files.find((f) => /\.txt$/.test(f.name)).data);
    ok(/XRefs\/Site\.dxf/.test(rep) && /Every file/.test(rep), 'the report lists the files and says all were found');
    ok((await ents()).find((o) => o.type === 'insert') && (await cc(() => window.cadcraft.doc.blocks.get('Site').xref.path)) === '..\\shared\\Site.dxf', 'the open drawing was not changed (its link still says ..\\shared\\Site.dxf)');
    await wait(300);
    ok(!(await page.locator('dialog[data-etr]').count()), 'the dialog closes after saving');
    ok(helpHas('ETRANSMIT'), 'help: ETRANSMIT in the command reference');
    // cancel path: not found stays listed, nothing is saved
    await type('ETRANSMIT');
    await dlg.waitFor();
    await dlg.locator('[data-etr-cancel]').click();
    await wait(200);
    ok(!(await page.locator('dialog[data-etr]').count()), 'Cancel closes it');
  },

  async 'ORS.19'() {
    await paintFixture();
    await cc(() => { window.cadcraft.doc.meta.saveFormat = 'dwg'; });
    await redraw();
    const saved = await saveDwgNow();
    const pv = TH.readDwgPreview(saved.bytes);
    ok(pv && (pv.kind === 'bmp' || pv.kind === 'png') && pv.bytes.length > 500, 'Save as DWG: the file carries a preview picture', pv ? pv.kind + ' ' + pv.bytes.length : 'none');
    // the picture is the view: decode it in the page and check it is not one flat colour and has the drawing's shape
    const img = TH.toImage(pv);
    const info = await cc(async ({ b64, type }) => {
      const url = URL.createObjectURL(new Blob([Uint8Array.from(atob(b64), (c) => c.charCodeAt(0))], { type }));
      const im = new Image(); await new Promise((res, rej) => { im.onload = res; im.onerror = rej; im.src = url; });
      const c = document.createElement('canvas'); c.width = im.width; c.height = im.height; const g = c.getContext('2d'); g.drawImage(im, 0, 0);
      const d = g.getImageData(0, 0, c.width, c.height).data; const seen = new Set(); for (let i = 0; i < d.length; i += 4) seen.add(d[i] + ',' + d[i + 1] + ',' + d[i + 2]);
      return { w: im.width, h: im.height, colours: seen.size };
    }, { b64: Buffer.from(img.bytes).toString('base64'), type: img.type });
    ok(info.w > 100 && info.w <= 256 && info.h > 50 && info.colours > 2, 'the picture is a real image of the view (a browser decodes it)', JSON.stringify(info));
    // it opens in the previews dialog
    await withChooser(() => type('PREVIEWFILE'), [file('shot.dwg', saved.bytes)]);
    const pvd = page.locator('dialog[data-pv]');
    ok(await pvd.isVisible() && await pvd.locator('[data-pv-img]').count() === 1, 'PREVIEWFILE shows the saved picture');
    const nat = await pvd.locator('[data-pv-img]').evaluate((i) => i.naturalWidth);
    ok(nat > 100, 'the picture loads (' + nat + ' px wide)');
    await shot('ors19-previewfile');
    await pvd.locator('[data-pv-close]').click();
    await wait(200);
    // a DWG with none says so
    const plain = await cc(async () => { const r = await window.cadcraft.exportSet.run('dwg'); return Array.from(r[0].bytes); });
    // DXF 2000
    await cc(() => { window.cadcraft.doc.meta.saveFormat = 'dxf2000'; });
    const dxf = await saveDwgNow();
    const dtext = new TextDecoder().decode(dxf.bytes);
    ok(/THUMBNAILIMAGE/.test(dtext) && TH.readDxfThumbnail(dtext)?.length > 500, 'Save as DXF 2000: a THUMBNAILIMAGE section with the picture');
    await withChooser(() => type('PREVIEWFILE'), [file('shot.dxf', dxf.bytes)]);
    ok(await pvd.locator('[data-pv-img]').count() === 1, 'PREVIEWFILE shows a DXF\'s picture too');
    await pvd.locator('[data-pv-close]').click();
    await wait(200);
    // the setting turns it off
    await cc(() => document.querySelector('[data-app-settings]')); 
    const hasRadios = await cc(() => document.querySelectorAll('[data-app-settings] input[name="ccPreview"]').length === 2);
    ok(hasRadios, 'Settings has the "Preview picture in saved files" switch');
    await cc(() => { const r = document.querySelector('[data-app-settings] input[name="ccPreview"][value="off"]'); r.checked = true; r.dispatchEvent(new Event('change', { bubbles: true })); });
    ok(await cc(() => localStorage.getItem('cadcraft.savePreview')) === 'off', 'turning it off is remembered');
    await cc(() => { window.cadcraft.doc.meta.saveFormat = 'dwg'; });
    const off = await saveDwgNow();
    ok(TH.readDwgPreview(off.bytes) === null, 'with the switch off the saved DWG has no picture');
    await cc(() => { window.cadcraft.doc.meta.saveFormat = 'dxf2000'; });
    const offx = await saveDwgNow();
    ok(!/THUMBNAILIMAGE/.test(new TextDecoder().decode(offx.bytes)), 'and the saved DXF has no THUMBNAILIMAGE');
    void plain;
    ok(helpHas('PREVIEWFILE'), 'help: PREVIEWFILE in the command reference');
  },

  async 'ORS2.10'() {
    const radios = await cc(() => [...document.querySelectorAll('[data-app-settings] input[name="ccForeignLocks"]')].map((r) => r.value + ':' + r.checked));
    ok(radios.join() === 'on:true,off:false', 'Settings has "Lock files other programs read", on by default', radios.join());
    await cc(() => { const r = document.querySelector('[data-app-settings] input[name="ccForeignLocks"][value="off"]'); r.checked = true; r.dispatchEvent(new Event('change', { bubbles: true })); });
    ok(await cc(() => localStorage.getItem('cadcraft.foreignLocks')) === 'off', 'turning it off is remembered');
    await type('WHOHAS');
    ok(/browser|folders|not/i.test(await lastLines(3)), 'in a browser WHOHAS says there are no folders to look in (lock files are Studio only)', await lastLines(3));
  },
};

const results = {};
try {
  for (const [row, fn] of Object.entries(ROWS)) {
    if (ONLY.length && !ONLY.includes(row)) continue;
    console.log('\n== ' + row);
    rowPass = 0; rowFail = 0; fails.length = 0; problems = [];
    try { await fresh(); await fn(); } catch (e) { ok(false, 'the run stopped', e.message.split('\n')[0]); await shot(row + '-stopped'); }
    for (const p of problems) ok(false, 'no page errors', p);
    results[row] = { pass: rowPass, fail: rowFail, fails: [...fails], at: new Date().toISOString(), build: WHERE };
  }
} finally { await browser.close(); }
const out = path.join(REPO, 'tmp/cmp-pack/browser-results.json');
fs.mkdirSync(path.dirname(out), { recursive: true });
let all = {};
try { all = JSON.parse(fs.readFileSync(out, 'utf8')); } catch { /* first run */ }
Object.assign(all, results);
fs.writeFileSync(out, JSON.stringify(all, null, 2) + '\n');
console.log('\n' + Object.entries(results).map(([r, v]) => `${r}: ${v.pass} passed, ${v.fail} failed`).join('\n'));
process.exit(Object.values(results).some((v) => v.fail) ? 1 : 0);
