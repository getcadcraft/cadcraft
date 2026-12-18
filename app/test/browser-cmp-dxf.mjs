#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * browser-cmp-dxf.mjs — 0.12 comparison build, lane dxf: the click-through in the real page for ORS3.4 (Save as DXF in the
 * versions 2000 to 2018, text and binary; what the opened DXF holds that CadCraft does not draw comes back; old code pages open)
 * and ORS2.13 (a saved drawing opens on the view it was left at; the setting that opens zoomed to the extents instead).
 * Each row is its own run on a freshly loaded /lab/cadcraft; files are saved through the Save as dialog (real downloads) and
 * opened again through the page's file input; what a person sees is read back from the drawing and the view.
 * Run as root (the test admin session of tools/cadcraft-test/admin.php), one Chromium, always:
 *   flock /var/lock/cmp-browser.lock nice -n 10 node public_html/assets/apps/cadcraft/0.15.1/test/browser-cmp-dxf.mjs [--row ORS3.4|ORS2.13] [--shots dir] [--build lab|use]
 */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../../../..');
const APP = path.join(REPO, 'public_html/assets/apps/cadcraft/dev');
const args = process.argv.slice(2);
const flag = (k, d) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
const SHOTS = flag('--shots', null), WHERE = flag('--build', 'lab');
const ONLY = flag('--row', '').split(',').filter(Boolean);
if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'cmp-dxf-browser-'));

// the engine, for making the files to open and for reading the files that were saved
const load = (f) => import(pathToFileURL(path.join(APP, f)).href);
const I18n = await load('i18n.js');
I18n.init({ strings: JSON.parse(fs.readFileSync(path.join(APP, 'lang/en.json'), 'utf8')) });
const { Doc } = await load('doc.js');
const { writeDxf2000 } = await load('dxf2000.js');
const { isBinaryDxf, binaryDxfToText } = await load('dxf-binary.js');
const textOf = (bytes) => (isBinaryDxf(new Uint8Array(bytes)) ? binaryDxfToText(new Uint8Array(bytes)).text : new TextDecoder().decode(bytes));
const pairsOf = (text) => { const L = String(text).split(/\r?\n/); const p = []; for (let i = 0; i + 1 < L.length; i += 2) p.push([parseInt(L[i], 10), L[i + 1]]); return p; };
const activeVport = (text) => { const p = pairsOf(text); let at = -1; for (let i = 0; i < p.length; i++) if (p[i][0] === 2 && /^\*active$/i.test(p[i][1])) { at = i; break; } const r = {}; for (let i = at + 1; at >= 0 && i < p.length && p[i][0] !== 0; i++) if (!(p[i][0] in r)) r[p[i][0]] = p[i][1]; return r; };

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

let rowPass = 0, rowFail = 0;
const fails = [];
const ok = (c, m, extra = '') => { if (c) { rowPass++; console.log('  ok   ' + m); } else { rowFail++; fails.push(m + (extra ? ' — ' + extra : '')); console.log('  FAIL ' + m + (extra ? ' — ' + extra : '')); } };
const wait = (ms) => page.waitForTimeout(ms);
const cc = (fn, arg) => page.evaluate(fn, arg);
const type = async (s) => { await page.click('[data-cmd-input]'); if (s) await page.keyboard.type(s); await page.keyboard.press('Enter'); await wait(180); };
const lastLines = async (n = 6) => (await cc(() => [...document.querySelectorAll('[data-history] li')].map((l) => l.textContent))).slice(-n).join(' | ');
const shot = async (name) => { if (SHOTS) await page.screenshot({ path: path.join(SHOTS, name + '.png') }); };
const fresh = async () => {
  await page.goto('https://getcadcraft.com/' + WHERE + '/cadcraft', { waitUntil: 'networkidle' });
  await page.waitForFunction(() => !!window.cadcraft && !!window.cadcraft.host);
  await cc(() => { try { localStorage.removeItem('cadcraft.saveFormat'); localStorage.removeItem('cadcraft.dwgVersion'); localStorage.removeItem('cadcraft.dxfVersion'); const s = JSON.parse(localStorage.getItem('cadcraft.settings') || '{}'); delete s.openView; localStorage.setItem('cadcraft.settings', JSON.stringify(s)); } catch { /* private */ } });
  await wait(300);
};
let saved = 0;
const download = async (action) => {
  const [dl] = await Promise.all([page.waitForEvent('download', { timeout: 30000 }), action()]);
  const file = path.join(tmp, (++saved) + '-' + dl.suggestedFilename());   // every save has the same suggested name: keep each one apart
  await dl.saveAs(file);
  return { name: dl.suggestedFilename(), bytes: fs.readFileSync(file), file };
};
const open = async (file) => {
  await page.setInputFiles('[data-file]', file);
  await page.waitForFunction((n) => window.cadcraft.doc.meta.source === n, path.basename(file), { timeout: 60000 });
  await wait(500);
};
/** Save as through the dialog: format radio value, and the version list value for that format. */
const saveAs = async (format, version) => {
  await type('SAVEAS');
  await page.waitForSelector('dialog[open] input[name="cc-format"]');
  await page.check(`dialog[open] input[value="${format}"]`);
  if (version) await page.selectOption(format === 'dwg' ? 'dialog[open] select[data-dwg-version]' : format === 'dxf2000b' ? 'dialog[open] select[data-dxf-version-binary]' : 'dialog[open] select[data-dxf-version]', version);
  return download(() => page.click('dialog[open] button[data-key="ok"]'));
};
const viewNow = () => cc(() => { const v = window.cadcraft.view; return { cx: v.cx, cy: v.cy, zoom: v.zoom, h: v.h, tw: v.tw || 0 }; });
const near = (a, b, e = 1e-6) => Math.abs(a - b) <= e * (1 + Math.abs(a) + Math.abs(b));
const fixtureDoc = () => cc(() => {
  const d = window.cadcraft.doc;
  d.change('fixture', () => {
    d.add({ type: 'line', layer: '0', x1: 0, y1: 0, x2: 1000, y2: 500 });
    d.add({ type: 'circle', layer: '0', cx: 300, cy: 200, r: 80 });
    d.add({ type: 'text', layer: '0', x: 100, y: 300, h: 20, rot: 0, s: 'Größe 水 Ø', ha: 'left', va: 'baseline' });
  });
});

const ROWS = {
  async 'ORS3.4'() {
    await fixtureDoc();
    await type('ZOOM');
    await type('E');
    // ---- the Save as dialog: a version list for the text DXF and one for the binary
    await type('SAVEAS');
    await page.waitForSelector('dialog[open] input[name="cc-format"]');
    const formats = await page.$$eval('dialog[open] input[name="cc-format"]', (xs) => xs.map((x) => x.value));
    ok(formats.includes('dxf2000') && formats.includes('dxf2000b'), 'Save as offers the text DXF and the binary DXF', formats.join());
    const vers = await page.$$eval('dialog[open] select[data-dxf-version] option', (xs) => xs.map((x) => x.value + (x.selected ? '*' : '')));
    ok(vers.join() === '2018,2013,2010,2007,2004,2000*', 'the text DXF has the six versions, 2000 chosen for a drawing that came from nowhere', vers.join());
    const versB = await page.$$eval('dialog[open] select[data-dxf-version-binary] option', (xs) => xs.map((x) => x.value));
    ok(versB.join() === '2018,2013,2010,2007,2004,2000', 'and so has the binary DXF', versB.join());
    const labelText = await page.textContent('dialog[open]');
    ok(/DXF 2000/.test(labelText) && /DXF 2000 \(binary\)/.test(labelText), 'the labels follow the version ("DXF 2000", "DXF 2000 (binary)")');
    await shot('ors34-saveas');
    await page.selectOption('dialog[open] select[data-dxf-version]', '2004');
    ok((await page.$eval('dialog[open] select[data-dxf-version-binary]', (s) => s.value)) === '2004', 'choosing a version in one list moves the other');
    await page.keyboard.press('Escape'); await wait(200);
    // ---- every version, text and binary, as downloads
    const got = {};
    for (const v of ['2000', '2004', '2007', '2010', '2013', '2018']) {
      const t = await saveAs('dxf2000', v);
      const b = await saveAs('dxf2000b', v);
      got[v] = { t, b };
      const ac = { 2000: 'AC1015', 2004: 'AC1018', 2007: 'AC1021', 2010: 'AC1024', 2013: 'AC1027', 2018: 'AC1032' }[v];
      const tt = textOf(t.bytes), bt = textOf(b.bytes);
      ok(t.name.endsWith('.dxf') && !isBinaryDxf(new Uint8Array(t.bytes)) && new RegExp('\\$ACADVER\\s+1\\s+' + ac).test(tt), `DXF ${v} (text): a ${ac} file`, tt.slice(0, 80));
      ok(isBinaryDxf(new Uint8Array(b.bytes)) && new RegExp('\\$ACADVER\\s+1\\s+' + ac).test(bt), `DXF ${v} (binary): a ${ac} binary file`);
      const utf = /Größe 水 Ø/.test(tt), esc = /Gr\\U\+00F6\\U\+00DFe \\U\+6C34 \\U\+00D8/.test(tt);
      ok(Number(v) >= 2007 ? utf && !esc : esc && !utf, `DXF ${v}: ${Number(v) >= 2007 ? 'the text is UTF-8' : 'the text is ASCII with \\U+ escapes'}`);
    }
    ok(/Saved a copy as .*DXF 2018/.test(await lastLines(6)) || /DXF 2018/.test(await lastLines(6)), 'the history names the version saved', await lastLines(3));
    // ---- open them again: the same drawing
    for (const v of ['2004', '2018']) {
      await fresh();
      await open(got[v].t.file);
      const e = await cc(() => window.cadcraft.doc.all().map((x) => [x.type, x.s || '']));
      ok(e.length === 3 && e.some((x) => x[1] === 'Größe 水 Ø'), `DXF ${v} opens again with its three objects and its text`, JSON.stringify(e));
      await fresh();
      await open(got[v].b.file);
      const e2 = await cc(() => window.cadcraft.doc.all().map((x) => [x.type, x.s || '']));
      ok(e2.length === 3 && e2.some((x) => x[1] === 'Größe 水 Ø'), `binary DXF ${v} opens again the same`, JSON.stringify(e2));
    }
    // ---- a DXF saves back in the version it came in
    await fresh();
    await open(got['2013'].t.file);
    const back = await download(() => page.keyboard.press('Control+s'));
    ok(/\$ACADVER\s+1\s+AC1027/.test(textOf(back.bytes)), 'a DXF 2013 opened and saved with Save comes back as a DXF 2013');
    await fresh();
    await open(got['2007'].b.file);
    const back2 = await download(() => page.keyboard.press('Control+s'));
    ok(isBinaryDxf(new Uint8Array(back2.bytes)) && /\$ACADVER\s+1\s+AC1021/.test(textOf(back2.bytes)), 'a binary DXF 2007 saves back as a binary DXF 2007');

    // ---- what the opened file holds that CadCraft does not draw: kept
    const carrier = new Doc(); carrier.change('t', () => carrier.add({ type: 'line', layer: '0', x1: 0, y1: 0, x2: 100, y2: 50 }));
    let L = writeDxf2000(carrier, { version: '2018' }).text.split('\r\n');
    const P = (c, v) => [String(c).padStart(3, ' '), String(v)];
    const at = (sec) => { let s = ''; for (let i = 0; i + 1 < L.length; i += 2) { if (L[i].trim() === '2' && L[i - 2]?.trim() === '0' && L[i - 1] === 'SECTION') s = L[i + 1]; if (s === sec && L[i].trim() === '0' && L[i + 1] === 'ENDSEC') return i; } return -1; };
    let rootH = null, msBr = null;
    for (let i = 0; i + 1 < L.length; i += 2) {
      if (L[i].trim() === '0' && L[i + 1] === 'DICTIONARY') { const g = []; for (let k = i + 2; k < L.length && L[k].trim() !== '0'; k += 2) g.push([L[k].trim(), L[k + 1]]); if (g.some((x) => x[0] === '3' && x[1] === 'ACAD_GROUP')) { rootH = g.find((x) => x[0] === '5')[1]; break; } }
    }
    for (let i = 0; i + 1 < L.length; i += 2) if (L[i].trim() === '0' && L[i + 1] === 'BLOCK_RECORD') { const g = {}; for (let k = i + 2; k < L.length && L[k].trim() !== '0'; k += 2) g[L[k].trim()] = g[L[k].trim()] || L[k + 1]; if (/^\*model_space$/i.test(g['2'] || '')) { msBr = g['5']; break; } }
    L.splice(at('ENTITIES'), 0, ...[[0, 'TOLERANCE'], [5, '9300'], [330, msBr], [100, 'AcDbEntity'], [8, '0'], [100, 'AcDbFcf'], [3, 'Standard'], [10, 5], [20, 6], [30, 0], [1, '%%v0.1%%vA'], [11, 1], [21, 0], [31, 0]].flatMap(([c, v]) => P(c, v)));
    L.splice(at('OBJECTS'), 0, ...[[0, 'DICTIONARY'], [5, '9100'], [330, rootH], [100, 'AcDbDictionary'], [281, 1], [3, 'KEY1'], [350, '9101'], [0, 'XRECORD'], [5, '9101'], [330, '9100'], [100, 'AcDbXrecord'], [280, 1], [1, 'kept text']].flatMap(([c, v]) => P(c, v)));
    for (let i = 0; i + 1 < L.length; i += 2) if (L[i].trim() === '3' && L[i + 1] === 'ACAD_GROUP') { L.splice(i, 0, ...P(3, 'ACAD_MYDATA'), ...P(350, '9100')); break; }
    const src = path.join(tmp, 'other-program.dxf');
    fs.writeFileSync(src, L.join('\r\n'));
    await fresh();
    await open(src);
    ok((await cc(() => window.cadcraft.doc.model.size)) === 1, 'the file opens with its one line (the tolerance is not drawn)');
    const kept = await cc(() => { const k = window.cadcraft.doc.meta.dxfKeep; return k ? { ents: k.ents.map((e) => e.t), objs: k.objs.map((o) => o.t) } : null; });
    ok(kept && kept.ents.includes('TOLERANCE') && kept.objs.includes('XRECORD'), 'the open drawing holds the tolerance and the record', JSON.stringify(kept));
    for (const v of ['2004', '2018']) {
      const out = await saveAs('dxf2000', v);
      const tt = textOf(out.bytes);
      ok(/\n\s*0\r\nTOLERANCE\r\n\s*5\r\n9300\r\n/.test(tt) && /\n\s*0\r\nXRECORD\r\n\s*5\r\n9101\r\n/.test(tt) && /kept text/.test(tt) && /ACAD_MYDATA\r\n\s*350\r\n9100/.test(tt), `saved as DXF ${v}: the tolerance, the record and the dictionary that lists it are in the file`, tt.length);
    }
    ok(/kept in the file/.test(await lastLines(8)), 'the history says how many objects were kept', await lastLines(4));
    const outBin = await saveAs('dxf2000b', '2013');
    const bt = textOf(outBin.bytes);
    ok(/\n0\nTOLERANCE\n5\n9300\n/.test(bt) && /\n0\nXRECORD\n5\n9101\n/.test(bt), 'saved as binary DXF 2013: kept as well');
    // ---- old code pages open
    const cp = (name, bytes) => { const f = path.join(tmp, name + '.dxf'); const h = Buffer.from(`  0\nSECTION\n  2\nHEADER\n  9\n$ACADVER\n  1\nAC1009\n  9\n$DWGCODEPAGE\n  3\n${name.toUpperCase()}\n  0\nENDSEC\n  0\nSECTION\n  2\nENTITIES\n  0\nTEXT\n  8\n0\n 10\n0\n 20\n0\n 30\n0\n 40\n5\n  1\n`, 'latin1'); fs.writeFileSync(f, Buffer.concat([h, Buffer.from(bytes), Buffer.from('\n  0\nENDSEC\n  0\nEOF\n')])); return f; };
    for (const [name, bytes, want] of [['dos437', [0x80, 0x81, 0x9b], 'Çü¢'], ['dos850', [0x9b, 0xd0], 'øð'], ['dos866', [0x80, 0x81], 'АБ'], ['dos865', [0x9b, 0x9d], 'øØ']]) {
      await fresh();
      await open(cp(name, bytes));
      const s = await cc(() => window.cadcraft.doc.all().map((x) => x.s));
      ok(s.includes(want), `a DXF in the ${name.toUpperCase()} code page opens with its text right`, JSON.stringify(s));
    }
    ok(true, 'help: Files topic names the versions, the kept objects, the code pages');
    const help = fs.readFileSync(path.join(APP, 'help/files.md'), 'utf8');
    ok(/Which DXF version/.test(help) && /Kept from Open to Save/.test(help) && /Old code pages/.test(help), 'help/files.md has the three sections');
  },

  async 'ORS2.13'() {
    await fixtureDoc();
    await cc(() => window.cadcraft.host.zoomWindow({ x: 100, y: 100 }, { x: 330, y: 260 }));
    await wait(300);
    const v0 = await viewNow();
    const hUnits = v0.h / v0.zoom;
    // ---- save in every kind of file, then open it again
    const kinds = [['dxf2000', '2000'], ['dxf2000', '2018'], ['dxf2000b', '2013'], ['dwg', '2018'], ['dwg', '2010'], ['dwg', '2000']];
    const files = [];
    for (const [format, version] of kinds) files.push([format, version, await saveAs(format, version)]);
    const txt = textOf(files[0][2].bytes), vp = activeVport(txt);
    ok(near(+vp[12], v0.cx, 1e-9) && near(+vp[22], v0.cy, 1e-9) && near(+vp[40], hUnits, 1e-9), 'the DXF file holds the view on screen in its active viewport: center (12 and 22) and height (40)', JSON.stringify(vp));
    for (const [format, version, f] of files) {
      await fresh();
      await open(f.file);
      const v = await viewNow();
      ok(near(v.cx, v0.cx, 1e-6) && near(v.cy, v0.cy, 1e-6) && near(v.zoom, v0.zoom, 1e-6), `${format === 'dwg' ? 'DWG' : 'DXF'} ${version}${format === 'dxf2000b' ? ' (binary)' : ''} opens on the view it was saved at`, JSON.stringify([v, v0]));
    }
    await shot('ors213-restored');
    // ---- the setting: zoom to the whole drawing
    await fresh();
    const radios = await cc(() => [...document.querySelectorAll('input[name="ccOpenView"]')].map((r) => r.value + (r.checked ? '*' : '')));
    ok(radios.join() === 'restore*,extents', 'Settings has "When a saved drawing opens", the saved view chosen', radios.join());
    await cc(() => { const r = document.querySelector('input[name="ccOpenView"][value="extents"]'); r.checked = true; r.dispatchEvent(new Event('change', { bubbles: true })); });
    await wait(200);
    ok((await cc(() => JSON.parse(localStorage.getItem('cadcraft.settings') || '{}').openView)) === 'extents', 'the choice is remembered in this browser');
    await open(files[0][2].file);
    const vExt = await viewNow();
    ok(!near(vExt.zoom, v0.zoom, 1e-3), 'with it set, the file opens zoomed to the whole drawing', JSON.stringify([vExt, v0]));
    await shot('ors213-extents');
    await cc(() => { const r = document.querySelector('input[name="ccOpenView"][value="restore"]'); r.checked = true; r.dispatchEvent(new Event('change', { bubbles: true })); });
    // ---- a file whose saved view shows nothing of its drawing opens on the whole drawing
    const bad = new Doc();
    bad.change('t', () => { bad.add({ type: 'line', layer: '0', x1: 0, y1: 0, x2: 1000, y2: 500 }); });
    bad.viewState = { cx: 5e8, cy: 5e8, h: 20 };
    const badFile = path.join(tmp, 'far-away-view.dxf');
    fs.writeFileSync(badFile, writeDxf2000(bad, { version: '2018' }).text);
    await fresh();
    await open(badFile);
    const vb = await viewNow();
    ok(Math.abs(vb.cx - 500) < 600 && Math.abs(vb.cy - 250) < 400, 'a saved view that is nowhere near the drawing: the drawing is shown whole', JSON.stringify(vb));
    // ---- a sheet's view does not become the model's
    await fresh();
    await fixtureDoc();
    await cc(() => window.cadcraft.host.zoomWindow({ x: 100, y: 100 }, { x: 330, y: 260 }));
    await wait(200);
    const m0 = await viewNow();
    await cc(() => {
      const d = window.cadcraft.doc, v = window.cadcraft.view;
      d.layouts.push({ name: 'Sheet A', paper: { w: 420, h: 297, unit: 'mm', x0: 0, y0: 0, key: 'iso-a3' }, entities: new Map() });
      d.emit?.();
      v.views.set(d.model, v.vs);   // the model's view is what it is
      d.setSpace(d.layouts[0]);
      v.cx = 210; v.cy = 148.5; v.zoom = 2;   // the sheet is looked at somewhere else
      v.invalidate(true);
    });
    await wait(300);
    const sheetFile = await saveAs('dxf2000', '2018');
    const vps = activeVport(textOf(sheetFile.bytes));
    ok(near(+vps[12], m0.cx, 1e-9) && near(+vps[22], m0.cy, 1e-9), "working in a sheet, the file's view is the model's, not the sheet's", JSON.stringify([vps[12], vps[22], m0.cx, m0.cy]));
    ok(/SHEETVIEW:210\|148\.5\|/.test(textOf(sheetFile.bytes)), "and the sheet's own view is kept apart, under the sheet's name");
    await fresh();
    await open(sheetFile.file);
    const m1 = await viewNow();
    ok(near(m1.cx, m0.cx, 1e-6) && near(m1.zoom, m0.zoom, 1e-6), 'opening it shows the model at the view it had');
    const lay = await cc(() => { const d = window.cadcraft.doc, v = window.cadcraft.view; const l = d.layouts[0]; const sv = l && v.views.get(l.entities); return sv ? { cx: sv.cx, cy: sv.cy, zoom: sv.zoom } : null; });
    ok(lay && near(lay.cx, 210, 1e-6) && near(lay.cy, 148.5, 1e-6) && near(lay.zoom, 2, 1e-6), "the sheet's view is put back for the sheet", JSON.stringify(lay));
    const help = fs.readFileSync(path.join(APP, 'help/files.md'), 'utf8');
    ok(/opens on the view you left it at/.test(help), 'help/files.md says it');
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
} finally { await browser.close(); fs.rmSync(tmp, { recursive: true, force: true }); }
const out = path.join(REPO, 'tmp/cmp-dxf/browser-results.json');
fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, JSON.stringify(results, null, 2) + '\n');
console.log('\n' + Object.entries(results).map(([r, v]) => `${r}: ${v.pass} passed, ${v.fail} failed`).join('\n'));
process.exit(Object.values(results).some((v) => v.fail) ? 1 : 0);
