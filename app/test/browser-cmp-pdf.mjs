#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * browser-cmp-pdf.mjs — 0.12 comparison build, lane pdf (ORS3.3, ORS2.12): the click-through in the real page. A drawing is built in the lab,
 * PLOT and PUBLISH are run as a person runs them, the downloaded PDF bytes are parsed here (text operators, the font descriptor and its
 * embedded subset, the layer groups, the bookmarks, the shared block forms) and read by poppler (pdftotext, pdffonts, pdftoppm) as an
 * outside check. Run it ONLY as (one Chromium on the server at a time):
 *   flock /var/lock/cmp-browser.lock nice -n 10 node public_html/assets/apps/cadcraft/0.14.2/test/browser-cmp-pdf.mjs [--row ORS3.3|ORS2.12] [--shots dir]
 * Needs the root session of tools/cadcraft-test/admin.php (as browser-ors.mjs). Results: tmp/cmp-pdf/browser-results.json.
 */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../../../..');
const args = process.argv.slice(2);
const flag = (k, d) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
const SHOTS = flag('--shots', null), WHERE = flag('--build', 'lab');
const ONLY = flag('--row', '').split(',').filter(Boolean);
if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'cmp-pdf-b-'));

const { chromium } = await import('playwright-core');
const cacheDir = path.join(process.env.HOME || '/root', '.cache/ms-playwright');
const build = fs.readdirSync(cacheDir).filter((d) => /^chromium-\d+$/.test(d)).sort((a, b) => parseInt(b.split('-')[1]) - parseInt(a.split('-')[1]))[0];
const exe = ['chrome-linux64/chrome', 'chrome-linux/chrome'].map((s) => path.join(cacheDir, build, s)).find((p) => fs.existsSync(p));
const admin = JSON.parse(execFileSync('sudo', ['-u', 'www-data', 'php', path.join(REPO, 'tools/cadcraft-test/admin.php'), 'session'], { encoding: 'utf8' }));
const browser = await chromium.launch({ executablePath: exe, args: ['--no-sandbox', '--host-resolver-rules=MAP getcadcraft.com 127.0.0.1'] });
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, serviceWorkers: 'block', acceptDownloads: true });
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
const history = () => cc(() => document.querySelector('[data-history]')?.textContent || '');
const lastLines = async (n = 8) => (await cc(() => [...document.querySelectorAll('[data-history] li')].map((l) => l.textContent))).slice(-n).join(' | ');
const fresh = async () => {
  await page.goto('https://getcadcraft.com/' + WHERE + '/cadcraft', { waitUntil: 'networkidle' });
  await page.waitForFunction(() => !!window.cadcraft && !!window.cadcraft.host);
  await wait(400);
  await page.click('[data-cmd-input]'); await page.keyboard.press('Escape'); await page.keyboard.press('Escape'); await wait(100);
};
const grab = async (action) => { const [dl] = await Promise.all([page.waitForEvent('download', { timeout: 60000 }), action()]); return fs.readFileSync(await dl.path()); };
const openPlot = async () => {
  await cc(() => { window.cadcraft.engine.text('PLOT'); });
  await page.waitForSelector('dialog[data-plot][open]');
  await page.waitForFunction(() => !document.querySelector('[data-plot-save]').disabled);
  await wait(1200);
};
const savePlotPdf = async () => { await openPlot(); const b = await grab(() => page.click('[data-plot-save]')); await cc(() => { const dlg = document.querySelector('dialog[data-plot]'); if (dlg && dlg.open) document.querySelector('[data-plot-close]').click(); }); await wait(200); return b; };

// ---- the outside check and a small PDF reader (the same as bin/test-cmp-pdf.mjs) ------------------------------------------------
const have = (cmd) => { try { execFileSync('which', [cmd], { stdio: 'ignore' }); return true; } catch { return false; } };
const POPPLER = have('pdftotext') && have('pdftoppm') && have('pdffonts');
const run = (cmd, a) => execFileSync(cmd, a, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
const put = (bytes, name) => { const f = path.join(TMP, name + '.pdf'); fs.writeFileSync(f, bytes); return f; };
const pdftext = (b) => run('pdftotext', ['-layout', put(b, 't'), '-']);
const pdffonts = (b) => run('pdffonts', [put(b, 'f')]);
function raster(bytes, dpi, name) {
  const out = path.join(TMP, name);
  execFileSync('pdftoppm', ['-r', String(dpi), '-gray', '-singlefile', put(bytes, name), out], { stdio: 'ignore' });
  const b = fs.readFileSync(out + '.pgm');
  const h = /^P5\s+(\d+)\s+(\d+)\s+255\s/.exec(b.subarray(0, 40).toString('latin1'));
  return { w: +h[1], h: +h[2], px: b.subarray(h[0].length) };
}
const ink = (r) => { let n = 0; for (const v of r.px) if (v < 128) n++; return n; };
const differ = (a, b) => { let n = 0; for (let i = 0; i < a.px.length; i++) if (Math.abs(a.px[i] - b.px[i]) > 60) n++; return n; };
function readPdf(bytes) {
  const s = Buffer.from(bytes).toString('latin1'), objs = new Map(), re = /(\d+) 0 obj\n/g;
  let m;
  while ((m = re.exec(s))) {
    const n = +m[1], start = m.index + m[0].length, end = s.indexOf('\nendobj', start);
    if (end < 0) continue;
    const body = s.slice(start, end), si = body.indexOf('stream\n');
    let dict = body, stream = null;
    if (si >= 0 && /^<<[\s\S]*>>\nstream\n/.test(body)) {
      dict = body.slice(0, si - 1);
      let raw = Buffer.from(bytes).subarray(start + si + 7, start + si + 7 + +(/\/Length (\d+)/.exec(dict) || [])[1]);
      if (/\/FlateDecode/.test(dict)) raw = zlib.inflateSync(raw);
      stream = raw;
    }
    objs.set(n, { n, dict, stream });
  }
  return { text: s, objs, head: s.slice(0, 8), all: [...objs.values()] };
}
const countRe = (str, re) => (str.match(re) || []).length;
const pageContent = (pdf) => pdf.all.filter((o) => o.stream && !/\/Subtype \/(Image|Form)/.test(o.dict) && !/\/Length1|CIDInit/.test(o.dict) && /BT|\bS\n|\bDo Q/.test(o.stream.toString('latin1'))).map((o) => o.stream.toString('latin1')).join('\n');

const ROWS = {
  async 'ORS3.3'() {
    // a drawing: three layers, two text styles (one font the app carries, one it cannot get), a Standard text
    await cc(() => {
      const d = window.cadcraft.doc;
      d.change('fixture', () => {
        d.setStyle('textStyles', 'Plan', { font: 'Liberation Sans', h: 0, wf: 1, obl: 0 });
        d.setStyle('textStyles', 'Note', { font: 'Verdana.ttf', h: 0, wf: 1, obl: 0 });
        for (const [name, y] of [['Walls', 0], ['Doors', 400], ['Notes', 800]]) {
          d.addLayer({ name });
          d.add({ type: 'line', layer: name, x1: 0, y1: y, x2: 3000, y2: y });
          d.add({ type: 'text', layer: name, x: 100, y: y + 100, h: 120, rot: 0, s: 'Layer ' + name, ha: 'left', va: 'baseline', style: name === 'Walls' ? 'Plan' : name === 'Doors' ? 'Note' : undefined });
        }
        d.add({ type: 'text', layer: 'Notes', x: 100, y: 1100, h: 120, rot: 0, s: 'Zażółć gęślą jaźń', ha: 'left', va: 'baseline', style: 'Plan' });
      });
    });
    const bytes = await savePlotPdf();
    fs.writeFileSync(path.join(REPO, 'tmp/cmp-pdf/browser-plot.pdf'), bytes);
    const pdf = readPdf(bytes);
    const content = pageContent(pdf);
    ok(bytes.subarray(0, 5).toString() === '%PDF-' && /BT /.test(content) && /Tj ET/.test(content), 'PLOT downloads a PDF whose text is written as text operators (' + bytes.length + ' bytes)');
    ok(pdf.all.some((o) => /\/Type \/FontDescriptor/.test(o.dict) && /\/FontName \/[A-Z]{6}\+LiberationSans/.test(o.dict) && /\/FontFile2 \d+ 0 R/.test(o.dict)), 'the font descriptor of the style\'s font (Liberation Sans) points at an embedded FontFile2');
    const ff = pdf.all.find((o) => /\/Length1/.test(o.dict));
    ok(ff && ff.stream.length < 20000 && ff.stream.subarray(0, 4).equals(Buffer.from([0, 1, 0, 0])), 'the embedded file is a TrueType subset (' + (ff && ff.stream.length) + ' bytes of 410 KB)');
    ok(pdf.all.some((o) => /\/Subtype \/Type0/.test(o.dict) && /\/ToUnicode/.test(o.dict)), 'it has a ToUnicode map');
    const ocgs = pdf.all.filter((o) => /\/Type \/OCG/.test(o.dict));
    ok(ocgs.length >= 3 && ['Walls', 'Doors', 'Notes'].every((n) => ocgs.some((o) => o.dict.includes('(' + n + ')'))), 'one PDF layer per drawing layer: ' + ocgs.map((o) => /\/Name \(([^)]*)\)/.exec(o.dict)?.[1]).join(', '));
    ok(/\/OCProperties/.test(pdf.text) && countRe(content, /BDC/g) === countRe(content, /\nEMC/g), 'the layers are in the catalog and the marked content is balanced');
    const hist = await history();
    ok(/PDF has \d+ layers/.test(hist), 'the plot report says how many layers', await lastLines(6));
    ok(/Verdana\.ttf/.test(hist) && /not found on this computer/.test(hist) && /text style Note/.test(hist), 'the plot report names the font it could not get, with its text style', await lastLines(6));
    ok(/Text in Liberation Sans is written as real text/.test(hist), 'and the font it embedded');
    if (POPPLER) {
      const t = pdftext(bytes);
      ok(/Layer Walls/.test(t) && /Layer Doors/.test(t) && /Layer Notes/.test(t) && /Zażółć gęślą jaźń/.test(t), 'pdftotext reads every text back, with the Polish letters, from the downloaded file', JSON.stringify(t.slice(0, 200)));
      const f = pdffonts(bytes);
      ok(/LiberationSans\s+CID TrueType\s+Identity-H\s+yes yes yes/.test(f), 'pdffonts: Liberation Sans embedded, subset, with Unicode', f);
      const pg = pdf.all.find((o) => /\/Type \/Page /.test(o.dict));
      const refs = new Map(); for (const m of pg.dict.matchAll(/\/(OC\d+) (\d+) 0 R/g)) refs.set(/\/Name \(([^)]*)\)/.exec(pdf.objs.get(+m[2]).dict)[1], m[2]);
      const off = (n) => Buffer.from(pdf.text.replace(/\/D << \/Order/, '/D << /OFF [' + refs.get(n) + ' 0 R] /Order'), 'latin1');
      const on = raster(bytes, 60, 'on'), noDoors = raster(off('Doors'), 60, 'nd'), noWalls = raster(off('Walls'), 60, 'nw');
      ok(ink(noDoors) < ink(on) && ink(noWalls) < ink(on) && ink(noDoors) > 0, 'a reader turning a layer off hides it: ink ' + ink(on) + ' on, ' + ink(noDoors) + ' without Doors, ' + ink(noWalls) + ' without Walls');
    }
    // PUBLISH: three sheets, one file, a bookmark per sheet
    await cc(() => {
      const d = window.cadcraft.doc;
      const paper = { w: 420, h: 297, unit: 'mm', x0: 0, y0: 0, key: 'iso-a3' };
      const ent = (i, name) => new Map([[9000 + i * 2, { id: 9000 + i * 2, type: 'line', layer: '0', x1: 20, y1: 20, x2: 400, y2: 20 + 40 * i }], [9001 + i * 2, { id: 9001 + i * 2, type: 'text', layer: 'Notes', x: 30, y: 190, h: 8, rot: 0, s: 'Sheet ' + name, ha: 'left', va: 'baseline' }]]);
      d.change('layouts', () => d.setLayouts([{ name: 'A-101', paper, entities: ent(1, 'A-101') }, { name: 'A-102 Plan', paper, entities: ent(2, 'A-102') }, { name: 'A-103', paper: { ...paper, w: 297, h: 210, key: 'iso-a4' }, entities: ent(3, 'A-103') }]));
    });
    const pub = await grab(async () => { await type('PUBLISH'); await type('A'); });
    fs.writeFileSync(path.join(REPO, 'tmp/cmp-pdf/browser-publish.pdf'), pub);
    const pp = readPdf(pub);
    ok(countRe(pp.text, /\/Type \/Page /g) === 3, 'PUBLISH: one downloaded file holds all three sheets');
    const items = pp.all.filter((o) => /\/Parent 5 0 R/.test(o.dict) && /\/Dest/.test(o.dict));
    ok(items.length === 3 && /\/PageMode \/UseOutlines/.test(pp.text), 'with a bookmark per sheet, opened on the bookmark panel');
    ok(['A-101', 'A-102 Plan', 'A-103'].every((n) => items.some((o) => o.dict.includes('(' + n + ')'))), 'the bookmarks carry the sheet names');
    ok(/Saved .*\.pdf: 3 pages/.test(await history()), 'the command line says what it saved', await lastLines(4));
    if (POPPLER) {
      const info = run('pdfinfo', [put(pub, 'pub')]);
      ok(/Pages:\s+3/.test(info), 'pdfinfo: 3 pages');
      const t = pdftext(pub);
      ok(/Sheet A-101/.test(t) && /Sheet A-102/.test(t) && /Sheet A-103/.test(t), 'pdftotext reads the text of every sheet');
    }
  },

  async 'ORS2.12'() {
    // 600 desks (one block, four turns), a flat copy for comparison, and the same page plotted both ways
    await cc(() => {
      const d = window.cadcraft.doc;
      d.change('fixture', () => {
        const body = [];
        for (let i = 0; i < 12; i++) body.push({ type: 'line', layer: '0', x1: i * 10, y1: 0, x2: i * 10, y2: 200 });
        body.push({ type: 'circle', layer: '0', cx: 60, cy: 100, r: 50 }, { type: 'arc', layer: '0', cx: 0, cy: 0, r: 80, a0: 0, a1: 1.6 }, { type: 'text', layer: '0', x: 10, y: 10, h: 20, rot: 0, s: 'WS', ha: 'left', va: 'baseline' });
        d.defineBlock({ name: 'DESK', base: { x: 0, y: 0 }, entities: body });
        for (let i = 0; i < 600; i++) d.add({ type: 'insert', layer: 'Furn', block: 'DESK', x: (i % 30) * 300, y: Math.floor(i / 30) * 300, sx: 1, sy: 1, rot: (i % 4) * Math.PI / 2 });
        d.addLayer({ name: 'Furn' });
      });
    });
    const t0 = Date.now();
    const shared = await savePlotPdf();
    const sharedMs = Date.now() - t0;
    fs.writeFileSync(path.join(REPO, 'tmp/cmp-pdf/browser-blocks-shared.pdf'), shared);
    const flat = await cc(async () => {
      const base = [...document.scripts].map((s) => s.src).find((s) => /cadcraft\.js/.test(s));
      const Pl = await import(new URL('./plot.js', base).href);
      const d = window.cadcraft.doc;
      const sheet = Pl.modelSheet(d, { area: Pl.extentsOf(d), paper: 'iso-a4', n: null });
      const t = performance.now();
      const r = await Pl.toPdf(Pl.displayList(d, sheet, { shareBlocks: false }), { pen: 0.25 });
      let s = ''; for (let i = 0; i < r.bytes.length; i += 8192) s += String.fromCharCode(...r.bytes.subarray(i, i + 8192));
      return { b64: btoa(s), ms: performance.now() - t };
    });
    const flatBytes = Buffer.from(flat.b64, 'base64');
    fs.writeFileSync(path.join(REPO, 'tmp/cmp-pdf/browser-blocks-flat.pdf'), flatBytes);
    const pdf = readPdf(shared);
    const forms = pdf.all.filter((o) => /\/Subtype \/Form/.test(o.dict));
    const pc = pageContent(pdf);
    ok(forms.length === 1 && countRe(pc, /\/Fm0 Do/g) === 600, 'PLOT writes the desk once as a form and places it 600 times', forms.length + ' forms, ' + countRe(pc, /\/Fm0 Do/g) + ' placements');
    ok(/Repeated blocks: 600 insertions/.test(await history()), 'the plot report says so', await lastLines(4));
    ok(shared.length < flatBytes.length * 0.4, 'file size ' + flatBytes.length.toLocaleString() + ' bytes drawn out, ' + shared.length.toLocaleString() + ' bytes shared');
    console.log('  info  plot time in the page: shared run (dialog preview + save) ' + sharedMs + ' ms, drawn-out toPdf only ' + Math.round(flat.ms) + ' ms');
    if (POPPLER) {
      const a = raster(flatBytes, 40, 'bf'), b = raster(shared, 40, 'bs');
      ok(a.w === b.w && a.h === b.h && differ(a, b) <= ink(a) * 0.005, 'the page renders the same (poppler, 40 dpi: ' + differ(a, b) + ' of ' + ink(a) + ' inked pixels differ)');
      const t = pdftext(shared);
      ok(countRe(t, /WS/g) >= 500, 'the desk\'s text is still real text, ' + countRe(t, /WS/g) + ' found by pdftotext');
    }
  },
};

const results = {};
try {
  for (const [row, fn] of Object.entries(ROWS)) {
    if (ONLY.length && !ONLY.includes(row)) continue;
    console.log('\n== ' + row);
    rowPass = 0; rowFail = 0; fails.length = 0; problems = [];
    const t0 = Date.now();
    try { await fresh(); await fn(); } catch (e) { ok(false, 'the run stopped', e.message.split('\n')[0]); if (process.env.CMP_STACK) console.log(e.stack); }
    for (const p of problems) ok(false, 'no page errors', p);
    results[row] = { pass: rowPass, fail: rowFail, fails: [...fails], at: new Date().toISOString(), build: WHERE, seconds: Math.round((Date.now() - t0) / 1000) };
  }
} finally { await browser.close(); }
fs.mkdirSync(path.join(REPO, 'tmp/cmp-pdf'), { recursive: true });
fs.writeFileSync(path.join(REPO, 'tmp/cmp-pdf/browser-results.json'), JSON.stringify(results, null, 2) + '\n');
fs.rmSync(TMP, { recursive: true, force: true });
console.log('\n' + Object.entries(results).map(([r, v]) => `${r}: ${v.pass} passed, ${v.fail} failed`).join('\n'));
process.exit(Object.values(results).some((v) => v.fail) ? 1 : 0);
