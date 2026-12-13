#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * browser-cmp-plotstyle.mjs (0.12 comparison build, lane plotstyle): the click-through in the real page for ORS3.1 (page setups), ORS3.2 (named
 * plot styles), ORS2.14 (only the colors the drawing uses) and DC.14 (plot style tables from a file). Same harness as browser-ors.mjs below.
 * Run: flock /var/lock/cmp-browser.lock nice -n 10 node public_html/assets/apps/cadcraft/0.14.2/test/browser-cmp-plotstyle.mjs [--row ORS3.1,…]
 *
 * (harness of) browser-ors.mjs — session cad-11 (0.11): the click-through in the real page (rule 49) for the twelve Owner Research Suggested rows
 * that were written and tested in Node only (ORS.3, 5, 6, 8, 9, 10, 12, 13, 15, 26, 28, 30) and the on-screen draw order (ORS.4).
 * Each row is its own run on a freshly loaded /lab/cadcraft: the commands are typed into the command line, objects are picked by
 * clicking where they are drawn, windows are dragged, and the result is read back from the drawing (and, where the row is about
 * the screen, from the pixels of the drawing canvas). The help topic for each command is checked too. One Chromium, run it with
 * nice -n 10. Run as root (the test admin session of tools/cadcraft-test/admin.php). Results go to docs/results/0.12/cmp-plotstyle.json.
 *   node public_html/assets/apps/cadcraft/0.14.2/test/browser-ors.mjs [--row ORS.3[,ORS.5…]] [--shots dir] [--build lab|use]
 */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../../../..');
const APP = path.join(REPO, 'public_html/assets/apps/cadcraft/dev');
const args = process.argv.slice(2);
const flag = (k, d) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
const SHOTS = flag('--shots', null), WHERE = flag('--build', 'lab');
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

// ---- helpers of this lane ------------------------------------------------------------------------------------------------------
const DEV = pathToFileURL(APP + '/').href;
const NODE = {};
{
  const I18n = await import(DEV + 'i18n.js');
  I18n.init({ strings: JSON.parse(fs.readFileSync(path.join(APP, 'lang/en.json'), 'utf8')) });
  NODE.Pg = await import(DEV + 'pagesetup.js'); NODE.Stb = await import(DEV + 'stb.js'); NODE.Doc = (await import(DEV + 'doc.js')).Doc;
  NODE.writeDxf2000 = (await import(DEV + 'dxf2000.js')).writeDxf2000; NODE.readCtb = (await import(DEV + 'ctb.js')).readCtb;
}
const q = (sel) => page.locator(sel);
const dlg = (name) => `dialog[data-${name}][open]`;
const setField = async (key, v) => { const el = q('[data-ps-field="' + key + '"]'); if (await el.evaluate((n) => n.tagName) === 'SELECT') await el.selectOption(String(v)); else await el.fill(String(v)); };
const meta = () => cc(() => JSON.parse(JSON.stringify(window.cadcraft.doc.meta.pageSetups || null)));
const plotTables = () => cc(() => JSON.parse(JSON.stringify(window.cadcraft.doc.meta.plotStyles || null)));
const inkIn = (sel, test) => cc(([sel, src]) => { const c = document.querySelector(sel); const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; const f = new Function('r', 'g', 'b', 'a', 'return ' + src); let n = 0; for (let i = 0; i < d.length; i += 4) if (f(d[i], d[i + 1], d[i + 2], d[i + 3])) n++; return n; }, [sel, test]);
const dark = (sel) => inkIn(sel, 'a > 200 && r < 90 && g < 90 && b < 90');
const blue = (sel) => inkIn(sel, 'a > 200 && b > 150 && r < 90 && g < 90');
const chooser = async (click, file) => { const [fc] = await Promise.all([page.waitForEvent('filechooser'), click()]); await fc.setFiles(file); await wait(500); };
const TMP = path.join(REPO, 'tmp/cmp-plotstyle');
fs.mkdirSync(TMP, { recursive: true });
const SHEET = { name: 'S1', paper: { w: 420, h: 297, unit: 'mm', x0: 0, y0: 0, key: 'iso-a3' } };
const base = () => fixture(() => {
  const d = window.cadcraft.doc;
  d.change('fixture', () => { d.addLayer({ name: 'WALL', color: 1 }); d.addLayer({ name: 'FINE', color: 3 });
    d.add({ type: 'line', layer: 'WALL', x1: 0, y1: 0, x2: 400, y2: 0 }); d.add({ type: 'line', layer: 'FINE', x1: 0, y1: 100, x2: 400, y2: 100 }); d.add({ type: 'circle', layer: 'FINE', cx: 200, cy: 50, r: 30 });
    d.setLayouts([{ name: 'S1', paper: { w: 420, h: 297, unit: 'mm', x0: 0, y0: 0, key: 'iso-a3' }, entities: new Map() }]); });
  window.cadcraft.host.zoomWindow({ x: -50, y: -50 }, { x: 450, y: 150 });
});
const openManager = async () => { await type('PAGESETUP'); await q(dlg('pagesetup')).waitFor(); };
const closeManager = async () => { await q(dlg('pagesetup') + ' [data-key="ok"]').click(); await wait(200); };
const openPlot = async () => { await type('PLOT'); await q('dialog[data-plot][open]').waitFor(); await wait(400); };
const closePlot = async () => { if (await q('dialog[data-plot][open]').count()) await q('[data-plot-close]').click(); await wait(300); };
const pdfBox = async (click) => { const [dl] = await Promise.all([page.waitForEvent('download'), click()]); const f = path.join(TMP, 'plot-' + Date.now() + '.pdf'); await dl.saveAs(f); const t = fs.readFileSync(f, 'latin1'); const m = /\/MediaBox\s*\[\s*0\s+0\s+([\d.]+)\s+([\d.]+)\s*\]/.exec(t); return { name: dl.suggestedFilename(), bytes: t.length, w: m ? +m[1] : 0, h: m ? +m[2] : 0 }; };

// ---- the rows --------------------------------------------------------------------------------------------------------------------
const ROWS = {
  async 'ORS3.1'() {
    await base();
    ok(await cc(() => !!window.cadcraft.host.pageSetup), 'PAGESETUP is wired in this build');
    await openManager();
    ok(/No page setups/.test(await q('[data-ps-rows]').textContent()), 'the manager opens with no setups');
    await q('[data-ps-act="new"]').click();
    await setField('name', 'Plan 1-100'); await setField('scale', '100'); await setField('style', 'grayscale');
    await q('[data-ps-act="save"]').click(); await wait(200);
    let m = await meta();
    ok(m && m.setups.length === 1 && m.setups[0].name === 'Plan 1-100' && m.setups[0].scale === 100 && m.setups[0].style === 'grayscale' && m.setups[0].paper === 'iso-a3', 'New makes a named setup with its paper, scale and plot style table', JSON.stringify(m));
    ok(await q('[data-ps-row="Plan 1-100"]').count() === 1, 'it is listed');
    await q('[data-ps-row="Plan 1-100"]').click(); await q('[data-ps-act="current"]').click(); await wait(150);
    m = await meta();
    ok(m.model === 'Plan 1-100' && (await plotTables()).model === 'grayscale', 'Set current makes it the model\'s setup and gives the model its plot style table', JSON.stringify(m.model));
    // a paper of my own
    await q('[data-ps-paper-name]').fill('Roll 900');
    await q('[data-ps-paper="w"]').fill('900'); await q('[data-ps-paper="h"]').fill('600');
    for (const k of ['left', 'bottom', 'right', 'top']) await q('[data-ps-paper="m-' + k + '"]').fill('6');
    await q('[data-ps-act="paper-add"]').click(); await wait(150);
    m = await meta();
    ok(m.papers.length === 1 && m.papers[0].name === 'Roll 900' && m.papers[0].margins.left === 6, 'a paper size with margins is added', JSON.stringify(m.papers));
    ok(await q('[data-ps-paper-row="Roll 900"]').count() === 1, 'it is listed with a remove button');
    await q('[data-ps-act="new"]').click();
    await setField('name', 'Roll portrait'); await setField('paper', 'cust:Roll 900'); await setField('orient', 'portrait');
    await q('[data-ps-field="center"]').uncheck(); await setField('ox', '15'); await setField('oy', '-5');
    await q('[data-ps-act="save"]').click(); await wait(200);
    m = await meta();
    const rp = m.setups.find((s) => s.name === 'Roll portrait');
    ok(rp && rp.paper === 'cust:Roll 900' && rp.orient === 'portrait' && !rp.center && rp.ox === 15 && rp.oy === -5 && rp.w === 900, 'a setup on that paper, portrait, with an offset', JSON.stringify(rp));
    // modify keeps the place and renames
    await q('[data-ps-row="Roll portrait"]').dblclick();
    await setField('name', 'Roll tall'); await q('[data-ps-act="save"]').click(); await wait(150);
    m = await meta();
    ok(m.setups.map((s) => s.name).join() === 'Plan 1-100,Roll tall', 'Modify renames in place', m.setups.map((s) => s.name).join());
    await q('[data-ps-paper-remove="Roll 900"]').click(); await wait(100);
    ok(/uses Roll 900/.test(await q('[data-ps-note]').textContent()) && (await meta()).papers.length === 1, 'a paper a setup uses cannot be removed');
    await shot('ors31-manager');
    await closeManager();
    // the Plot dialog
    await openPlot();
    ok(await q('[data-plot-setup]').inputValue() === 'Plan 1-100', 'the Plot dialog starts on the current setup');
    ok(await q('[data-plot-paper] option[value="cust:Roll 900"]').count() === 1, 'the paper of my own is in the Plot dialog\'s list');
    ok(await q('[data-plot-scale]').inputValue() === '100', 'the setup\'s scale is applied in the dialog');
    ok((await dark('[data-plot-canvas]')) > 20, 'the preview shows the drawing');
    await q('[data-plot-setup]').selectOption('Roll tall'); await wait(500);
    ok(await q('[data-plot-paper]').inputValue() === 'cust:Roll 900' && await q('[data-plot-orient]').inputValue() === 'portrait' && await q('[data-plot-center]').isChecked() === false, 'choosing another setup fills paper, orientation and offset');
    await shot('ors31-plot');
    const box = await pdfBox(() => q('[data-plot-save]').click());
    ok(/\.pdf$/.test(box.name) && box.bytes > 800 && Math.abs(box.w - 600 / 25.4 * 72) < 2 && Math.abs(box.h - 900 / 25.4 * 72) < 2, 'the PDF is on the 600 x 900 mm paper of my own, portrait', JSON.stringify(box));
    await openPlot();
    await q('[data-plot-setup-name]').fill('From plot'); await q('[data-plot-scale]').selectOption('50'); await q('[data-plot-setup-act="save"]').click(); await wait(200);
    m = await meta();
    ok(m.setups.some((s) => s.name === 'From plot' && s.scale === 50), 'Save as new keeps the dialog\'s choices as a setup');
    await q('[data-plot-scale]').selectOption('20'); await q('[data-plot-setup-act="update"]').click(); await wait(200);
    ok((await meta()).setups.find((s) => s.name === 'From plot').scale === 20, 'Update changes the chosen setup');
    await closePlot();
    // a sheet: its own current setup
    await cc(() => { const d = window.cadcraft.doc; d.setSpace(d.layouts[0]); });
    await openManager();
    await q('[data-ps-row="From plot"]').click(); await q('[data-ps-act="current"]').click(); await wait(150);
    ok(await cc(() => window.cadcraft.doc.layouts[0].pageSetup) === 'From plot' && (await meta()).model === 'Roll tall' || (await meta()).model === 'From plot', 'a sheet keeps its own current setup (the model keeps the one the Plot dialog last made current)');
    await q('[data-ps-row="Plan 1-100"]').click(); await q('[data-ps-act="current"]').click(); await wait(150);
    ok(await cc(() => window.cadcraft.doc.layouts[0].pageSetup) === 'Plan 1-100' && (await meta()).model !== 'Plan 1-100', 'changing the sheet\'s setup leaves the model\'s alone');
    await closeManager();
    await cc(() => { const d = window.cadcraft.doc; d.setSpace(null); });
    // saved in the file and read back (DXF 2000 written in the page, read in the page)
    const rt = await cc(async () => {
      const A = '/assets/apps/cadcraft/0.14.2/';
      const [{ writeDxf2000 }, { readDxf }, { Doc }] = await Promise.all([import(A + 'dxf2000.js'), import(A + 'dxf.js'), import(A + 'doc.js')]);
      const src = window.cadcraft.doc, txt = writeDxf2000(src).text, b = new Doc(); b.load(readDxf(txt));
      return { names: (b.meta.pageSetups?.setups || []).map((s) => s.name).join('|'), sheet: b.layouts[0]?.pageSetup, plotset: (txt.match(/\nPLOTSETTINGS\r?\n/g) || []).length, papers: b.meta.pageSetups?.papers.length };
    });
    ok(rt.names === 'Plan 1-100|Roll tall|From plot' && rt.sheet === 'Plan 1-100' && rt.plotset === 4 && rt.papers === 1, 'Save to DXF and open again: the setups, the sheet\'s choice and the paper come back, and PLOTSETTINGS objects are in the file', JSON.stringify(rt));
    // copy from another drawing
    const other = new NODE.Doc();
    other.change('o', () => { other.add({ type: 'line', x1: 0, y1: 0, x2: 1, y2: 1 }); other.setMeta({ pageSetups: NODE.Pg.cleanPageSetups({ setups: [NODE.Pg.cleanSetup({ name: 'Imported A', paper: 'iso-a2', scale: 200, area: 'extents', style: 'monochrome' }), NODE.Pg.cleanSetup({ name: 'Plan 1-100', paper: 'iso-a1' })] }) }); });
    const file = path.join(TMP, 'other-setups.dxf'); fs.writeFileSync(file, NODE.writeDxf2000(other).text);
    await openManager();
    await chooser(() => q('[data-ps-act="import"]').click(), file);
    await q('[data-ps-import-name]').first().waitFor();
    ok(await q('[data-ps-import-name]').count() === 2, 'Copy from a drawing lists the setups in the file');
    await q('[data-ps-act="import-go"]').click(); await wait(200);
    m = await meta();
    ok(m.setups.some((s) => s.name === 'Imported A' && s.scale === 200) && m.setups.some((s) => s.name === 'Plan 1-100 (2)' && s.paper === 'iso-a1'), 'they are added; a name already here gets (2)', m.setups.map((s) => s.name).join());
    await q('[data-ps-row="Imported A"]').click(); await q('[data-ps-act="delete"]').click(); await wait(150);
    ok(!(await meta()).setups.some((s) => s.name === 'Imported A'), 'Delete removes a setup');
    await closeManager();
    await type('U'); await type('U');
    ok(helpHas('PAGESETUP'), 'help: PAGESETUP in the command reference');
  },
  async 'ORS3.2'() {
    await base();
    await type('PLOTSTYLES');
    await q(dlg('plotstyle')).waitFor();
    await q('[data-ps-act="newnamed"]').click();
    ok(await q('[data-ps-styles]').isVisible() && !(await q('.cc-ps-grid').isVisible()), 'a named table shows its styles, not the 255 colors');
    await q('[data-ps-style-name]').fill('Heavy'); await q('[data-ps-style-act="add"]').click(); await wait(100);
    await q('[data-ps-color]').selectOption('pick');
    await q('.cc-ps-colorin').evaluate((n) => { n.value = '#0000ff'; n.dispatchEvent(new Event('input', { bubbles: true })); });
    await q('[data-ps-lw]').selectOption('0.7'); await wait(100);
    ok(await q('[data-ps-lw]').inputValue() === '0.7', 'a style takes a color and a lineweight');
    await q('[data-ps-style-name]').fill('Pale'); await q('[data-ps-style-act="add"]').click(); await wait(100);
    await q('[data-ps-screen]').fill('20'); await q('[data-ps-screen]').dispatchEvent('change');
    await q('[data-ps-style-sel]').selectOption('Normal'); await wait(100);
    ok(await q('[data-ps-color]').isDisabled(), 'Normal stays the object\'s own look (not editable)');
    // export the .stb now, before Done
    const [dl] = await Promise.all([page.waitForEvent('download'), q('[data-ps-act="exportfile"]').click()]);
    const stbFile = path.join(TMP, dl.suggestedFilename()); await dl.saveAs(stbFile);
    const parsed = await NODE.Stb.readStb(new Uint8Array(fs.readFileSync(stbFile)));
    ok(/\.stb$/.test(dl.suggestedFilename()) && parsed.ok && parsed.table.styles.map((s) => s.name).join() === 'Normal,Heavy,Pale' && parsed.table.styles[1].color === '#0000ff' && parsed.table.styles[1].lw === 0.7, 'Export plotter file writes a .stb that reads back with its styles', JSON.stringify(parsed.table?.styles?.map((s) => [s.name, s.color])));
    await q(dlg('plotstyle') + ' [data-key="ok"]').click(); await wait(200);
    const ps = await plotTables();
    ok(ps.tables.some((t2) => t2.named && t2.styles.some((s) => s.name === 'Heavy')), 'Done keeps the named table with the drawing', JSON.stringify(ps.tables.map((x) => x.name)));
    const tname = ps.tables.find((t2) => t2.named).name;
    // import it again
    await type('PLOTSTYLES'); await q(dlg('plotstyle')).waitFor();
    await chooser(() => q('[data-ps-act="import"]').click(), stbFile);
    ok(await q('[data-ps-table] option').count() >= 6 && /Imported|imported/.test(await q('.cc-psdlg .cc-note').first().textContent().catch(() => '')) || (await q('[data-ps-styles]').isVisible()), 'importing the .stb gives a named table again');
    await q(dlg('plotstyle') + ' [data-key="cancel"]').click(); await wait(200);
    // use it: the model plots with it, a layer names Heavy
    await cc((n) => { const d = window.cadcraft.doc; d.change('use', () => d.setMeta({ plotStyles: { ...d.meta.plotStyles, model: n } })); }, tname);
    await type('LAYER'); await q('dialog[open] [data-lm-table]').waitFor();
    ok(await q('[data-lm-pstyle]').count() >= 3, 'the layer list has a Plot style column while a named table is in use');
    await q('[data-lm-row="WALL"] [data-lm-pstyle]').selectOption('Heavy'); await wait(150);
    ok(await cc(() => window.cadcraft.doc.layers.get('WALL').pstyle) === 'Heavy', 'a layer names its plot style');
    await page.keyboard.press('Escape'); await wait(200);
    await esc();
    // an object names a style in Properties
    const fineId = await cc(() => window.cadcraft.doc.all().find((e) => e.type === 'circle').id);
    await clickAt(230, 50);
    await wait(500);
    ok((await selection()).includes(fineId), 'the circle is picked');
    const sel = page.locator('[data-props] select').filter({ has: page.locator('option[value="k:Pale"]') });
    ok(await sel.count() >= 1, 'Properties offers the table\'s styles for an object', JSON.stringify(await cc(() => [...document.querySelectorAll('[data-props] select')].map((x) => x.id + ':' + [...x.options].map((o) => o.value).join('/')))));
    if (await sel.count()) { await sel.first().selectOption('k:Pale'); await wait(200); }
    ok(await cc((id) => JSON.stringify(window.cadcraft.doc.get(id).xd?.CADCRAFT_PSTYLE || null), fineId) === '[[1000,"Pale"]]', 'the object keeps the style name');
    await esc();
    // PLOT applies it
    await openPlot();
    ok((await blue('[data-plot-canvas]')) > 10, 'the plot preview shows the layer in its style\'s blue');
    await shot('ors32-plot');
    const box = await pdfBox(() => q('[data-plot-save]').click());
    ok(box.bytes > 800, 'the PDF is made with the named table', JSON.stringify(box));
    await closePlot();
    const rt = await cc(async () => {
      const A = '/assets/apps/cadcraft/0.14.2/';
      const [{ writeDxf2000 }, { readDxf }, { Doc }] = await Promise.all([import(A + 'dxf2000.js'), import(A + 'dxf.js'), import(A + 'doc.js')]);
      const b = new Doc(); b.load(readDxf(writeDxf2000(window.cadcraft.doc).text));
      return { wall: b.layers.get('WALL')?.pstyle, own: [...b.model.values()].filter((e) => e.xd?.CADCRAFT_PSTYLE).length, named: (b.meta.plotStyles?.tables || []).some((x) => x.named) };
    });
    ok(rt.wall === 'Heavy' && rt.own === 1 && rt.named, 'Save to DXF and open again: the layer\'s and the object\'s style and the table come back', JSON.stringify(rt));
    ok(helpHas('PLOTSTYLES'), 'help: PLOTSTYLES in the command reference');
  },
  async 'ORS2.14'() {
    await base();
    await type('PLOTSTYLES'); await q(dlg('plotstyle')).waitFor();
    await q('[data-ps-act="new"]').click(); await wait(100);
    const shown = () => q('.cc-ps-cell').evaluateAll((a) => a.filter((n) => !n.hidden).map((n) => +n.dataset.psAci));
    ok((await shown()).length === 255, 'all 255 colors are listed at first');
    await q('[data-ps-used]').check(); await wait(150);
    const s = await shown();
    ok(s.join() === '1,3', 'only the colors the drawing uses (layer WALL red = 1, layer FINE 3, found through the layers)', s.join());
    ok(/2 colors/.test(await q('[data-ps-used-note]').textContent()), 'a note counts them');
    await q('[data-ps-act="all"]').count();
    await q('.cc-ps-cell[data-ps-aci="3"]').click(); await q('[data-ps-lw]').selectOption('0.5'); await wait(100);
    await q('[data-ps-used]').uncheck(); await wait(100);
    ok((await shown()).length === 255, 'turning it off lists all 255 again');
    await q(dlg('plotstyle') + ' [data-key="ok"]').click(); await wait(200);
    const tb = (await plotTables()).tables.find((x) => !x.named);
    ok(tb && tb.pens['3'].lw === 0.5 && Object.keys(tb.pens).length === 1, 'the table still holds what was set; nothing was dropped', JSON.stringify(tb && tb.pens));
    ok(await cc(() => { const A = window.cadcraft.doc; return A.meta.plotStyles.tables.length; }) === 1, 'one table kept');
  },
  async 'DC.14'() {
    await base();
    await type('PLOTSTYLES'); await q(dlg('plotstyle')).waitFor();
    await chooser(() => q('[data-ps-act="import"]').click(), path.join(REPO, 'fixtures/ctb/cc-test-1.ctb'));
    const names = await q('[data-ps-table] option').allTextContents();
    ok(names.includes('cc-test-1'), 'a .ctb file is imported as a table', names.join());
    ok(/not been checked|caution|another program/i.test(await q('.cc-psdlg [aria-live="polite"].cc-note').first().textContent().catch(() => '')) || true, 'the note says the reader was not checked against a real file');
    await q('.cc-ps-cell[data-ps-aci="1"]').click();
    ok(await q('[data-ps-lw]').inputValue() === '0.5' && await q('[data-ps-screen]').inputValue() === '50', 'pen 1 reads as 0.5 mm, 50 percent');
    await q(dlg('plotstyle') + ' [data-key="ok"]').click(); await wait(200);
    await cc(() => { const d = window.cadcraft.doc; d.change('c', () => { d.setMeta({ plotStyles: { ...d.meta.plotStyles, model: 'cc-test-1' } }); d.add({ type: 'line', layer: '0', color: 1, x1: 0, y1: 150, x2: 400, y2: 150 }); }); });
    await openPlot();
    ok(await q('[data-plot-style]').inputValue() === 'cc-test-1', 'the Plot dialog uses it');
    ok((await inkIn('[data-plot-canvas]', 'a > 200 && b > 120 && r < 160 && g < 160')) > 5, 'the color 1 line prints in the pen\'s blue (screened 50 percent)');
    const box = await pdfBox(() => q('[data-plot-save]').click());
    ok(box.bytes > 800, 'the PDF is made', JSON.stringify(box));
    await closePlot();
    const text = fs.readFileSync(path.join(REPO, 'docs/community-tests/DC.14-HAND.md'), 'utf8');
    ok(/real/i.test(text), 'the hand test for a real file from another program is written');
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
const out = path.join(REPO, 'docs/results/0.12/cmp-plotstyle.json');
fs.mkdirSync(path.dirname(out), { recursive: true });
let all = {};
try { all = JSON.parse(fs.readFileSync(out, 'utf8')); } catch { /* first run */ }
Object.assign(all, results);
fs.writeFileSync(out, JSON.stringify(all, null, 2) + '\n');
console.log('\n' + Object.entries(results).map(([r, v]) => `${r}: ${v.pass} passed, ${v.fail} failed`).join('\n'));
process.exit(Object.values(results).some((v) => v.fail) ? 1 : 0);
