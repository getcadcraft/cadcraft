#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/** MW.1343: the PUBLISH sheet list in the lab: three drawings listed, saved as .dsd, the dialog closed, the .dsd loaded and published
 *  (one PDF: 5 pages, bookmarks, links, one shading, smaller than the three together), -PUBLISH with a missing drawing, +PUBLISH,
 *  the quick path, both themes.
 *  gpu-with: tools/cadcraft-test/fixtures/publish-list
 *  tools/gpu-remote/run.sh --session mw1343 --lab --timeout 600 --with tools/cadcraft-test/fixtures/publish-list -- tools/cadcraft-test/browser-publish-list.mjs */
import fs from 'node:fs';
import { launch, labCookie, machine, BASE } from '../gpu-remote/browser.mjs';
let pass = 0, fail = 0; const problems = [];
const ok = (c, m, x = '') => { if (c) { pass++; console.log('  ok   ' + m); } else { fail++; console.log('  FAIL ' + m + (x !== '' ? ' - ' + JSON.stringify(x) : '')); } };
const OUT = 'tmp/shots/mw1343';
fs.mkdirSync(OUT, { recursive: true });
const FX = 'tools/cadcraft-test/fixtures/publish-list/';
const drawings = ['architecture.dxf', 'structure.dxf', 'services.dxf'].map((n) => FX + n);
const logo = FX + 'logo.png';

function parse(bytes) {
  const s = Buffer.from(bytes).toString('latin1');
  const at = +/startxref\s+(\d+)/.exec(s)[1], rows = s.slice(at).split('\n');
  const n = +rows[1].split(' ')[1], objs = new Map();
  for (let i = 1; i < n; i++) { const off = +rows[2 + i].slice(0, 10); objs.set(i, s.slice(off, s.indexOf('endobj', off)).split('stream\n')[0]); }
  const all = [...objs.values()];
  const pages = /\/Kids \[([^\]]*)\]/.exec(objs.get(2))[1].match(/\d+(?= 0 R)/g).map(Number);
  const ref = (o, k) => { const m = new RegExp('/' + k + ' (\\d+) 0 R').exec(objs.get(o)); return m ? +m[1] : null; };
  const title = (o) => /\/Title \(((?:\\.|[^\\)])*)\)/.exec(objs.get(o))?.[1] || '?';
  const tree = (o) => { const out = []; for (let k = ref(o, 'First'); k; k = ref(k, 'Next')) out.push({ title: title(k), children: tree(k) }); return out; };
  return { pages, outline: ref(1, 'Outlines') ? tree(ref(1, 'Outlines')) : [], count: (re) => all.filter((o) => re.test(o)).length, first: (re) => all.find((o) => re.test(o)) };
}
const nodes = (l) => l.reduce((n, x) => n + 1 + nodes(x.children), 0);

const t0 = Date.now();
const browser = await launch();
try {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, serviceWorkers: 'block', acceptDownloads: true, reducedMotion: 'reduce' });
  await ctx.addCookies(labCookie());
  await ctx.addInitScript(() => { try { localStorage.setItem('cadcraft.tour', 'skipped'); localStorage.setItem('cc-newhere', 'skipped'); localStorage.setItem('cc-tours', 'off'); } catch { /* private */ } });
  const page = await ctx.newPage();
  page.on('console', (m) => { if (m.type() === 'error' && !/status of 429/.test(m.text())) problems.push('console: ' + m.text()); });   // 429: the site's rate limit while other checks run
  page.on('pageerror', (e) => problems.push('pageerror: ' + e.message));
  await page.goto(BASE + '/lab/cadcraft', { waitUntil: 'load', timeout: 90000 });
  await page.waitForFunction(() => !!window.cadcraft && !!window.cadcraft.commands);
  await page.waitForTimeout(1500);
  await page.evaluate(() => document.querySelectorAll('dialog[open]').forEach((d) => d.close()));
  console.log(await machine(page));
  const wait = (ms = 300) => page.waitForTimeout(ms);
  const typeCmd = async (s) => { await page.click('[data-cmd-input]'); await page.keyboard.type(s); await page.keyboard.press('Enter'); };
  const history = () => page.evaluate(() => (document.querySelector('[data-history]')?.textContent || '').slice(-3000));
  const DLG = 'dialog.cc-publist[open]';
  const rows = () => page.$$eval(DLG + ' tbody tr', (trs) => trs.map((tr) => ({ name: tr.querySelector('input').value, dwg: tr.children[1].textContent, layout: tr.children[2].textContent, status: tr.children[4].dataset.status, text: tr.children[4].textContent })));
  const settled = async (n) => { await page.waitForFunction((n) => { const s = [...document.querySelectorAll('dialog.cc-publist[open] tbody tr td.cc-pub-status')]; return s.length === n && s.every((td) => td.dataset.status); }, n, { timeout: 30000 }); return rows(); };
  const chooser = async (act, files) => { const [fc] = await Promise.all([page.waitForEvent('filechooser', { timeout: 30000 }), act()]); await fc.setFiles(files); };
  const download = async (act, name) => { const [dl] = await Promise.all([page.waitForEvent('download', { timeout: 90000 }), act()]); const file = OUT + '/' + (name || dl.suggestedFilename()); await dl.saveAs(file); await wait(400); return { file, name: dl.suggestedFilename(), bytes: fs.readFileSync(file) }; };
  const button = (text) => page.click(DLG + ' button:has-text("' + text + '")');
  const clearRows = async () => { while (await page.$(DLG + ' tbody tr')) await page.click(DLG + ' tbody tr button'); };
  const addSheets = async (files) => { await chooser(() => button('Add drawings'), files); await page.waitForSelector(DLG + ' [data-pub-add]', { timeout: 30000 }); await page.click(DLG + ' [data-pub-add]'); };

  console.log('== 1. the quick path: PUBLISH, Enter takes the open drawing\'s sheets');
  const layouts = await page.evaluate(() => {   // a new drawing has no sheets: two are made, with a line each
    const d = window.cadcraft.doc;
    d.change('probe', () => d.setLayouts(['First', 'Second'].map((name) => ({ name, paper: { w: 420, h: 297, unit: 'mm', x0: 0, y0: 0 }, entities: new Map([[name, { id: name, type: 'line', layer: '0', color: null, x1: 10, y1: 10, x2: 200, y2: 100 }]]) }))));
    return d.layouts.map((l) => l.name);
  });
  await typeCmd('PUBLISH');
  await page.waitForSelector(DLG);
  let r = await settled(layouts.length);
  ok(r.length === layouts.length && r.every((x) => x.status === 'found'), 'the dialog lists the open drawing\'s sheets, found', r);
  await page.screenshot({ path: OUT + '/dialog-open-drawing.png' });
  const quick = await download(() => page.keyboard.press('Enter'), 'quick.pdf');
  ok(parse(quick.bytes).pages.length === layouts.length, 'Enter publishes every sheet', [parse(quick.bytes).pages.length, layouts.length]);

  console.log('== 2. three drawings listed and saved as .dsd');
  await typeCmd('PUBLISH');
  await page.waitForSelector(DLG);
  await clearRows();
  await chooser(() => button('Add drawings'), [...drawings, logo]);
  await page.waitForSelector(DLG + ' [data-pub-add]', { timeout: 30000 });
  await page.screenshot({ path: OUT + '/dialog-pick.png' });
  await page.click(DLG + ' [data-pub-add]');
  r = await settled(5);
  ok(r.map((x) => x.layout).join('|') === 'A-101 Plan|A-102 Elevations|S-101 Frame|S-102 Details|M-101 Services' && r.every((x) => x.status === 'found'), 'five sheets of three drawings, all found', r.map((x) => [x.layout, x.status]));
  // rename, and reorder by the keyboard and back
  await page.fill(DLG + ' tbody tr:nth-child(5) input', 'Services');
  await page.press(DLG + ' tbody tr:nth-child(5) input', 'Tab');
  await page.focus(DLG + ' tbody tr:nth-child(2) input'); await page.keyboard.press('Alt+ArrowUp');
  r = await settled(5);
  ok(r[0].name === 'A-102 Elevations' && r[4].name === 'Services', 'renamed, and moved with Alt+Up', r.map((x) => x.name));
  await page.dragAndDrop(DLG + ' tbody tr:nth-child(2) td:nth-child(2)', DLG + ' tbody tr:nth-child(1) td:nth-child(2)');
  r = await settled(5);
  ok(r[0].name === 'A-101 Plan' && r[1].name === 'A-102 Elevations', 'dragged back into order', r.map((x) => x.name));
  await page.screenshot({ path: OUT + '/dialog-five.png' });
  const saved = await download(() => button('Save list'), 'list.dsd');
  const dsd = saved.bytes.toString('utf8');
  ok(/\[DWF6Version\]/.test(dsd) && (dsd.match(/\[DWF6Sheet:/g) || []).length === 5 && /\[DWF6Sheet:Services\]\r\nDWG=services\.dxf\r\nLayout=M-101 Services/.test(dsd) && /\[Target\]\r\nType=6/.test(dsd) && /IncludeHyperlinks=TRUE/.test(dsd), 'the saved .dsd', dsd.slice(0, 600));
  await button('Cancel');
  await wait();
  ok(!(await page.$(DLG)), 'Cancel closes the dialog');

  console.log('== 3. the .dsd loaded again and published');
  await typeCmd('PUBLISH');
  await page.waitForSelector(DLG);
  await chooser(() => button('Load list'), [saved.file]);
  r = await settled(5);
  ok(r.every((x) => x.status === 'nofile') && /Not found: architecture\.dxf/.test(await page.textContent(DLG + ' .cc-pub-need')), 'a browser cannot open the paths: the drawings needed are named', await page.textContent(DLG + ' .cc-pub-need'));
  await page.screenshot({ path: OUT + '/dialog-missing.png' });
  await chooser(() => button('Add drawings'), [...drawings, logo]);
  await page.waitForFunction(() => [...document.querySelectorAll('dialog.cc-publist[open] td.cc-pub-status')].every((td) => td.dataset.status === 'found'), null, { timeout: 30000 });
  ok(!(await page.$(DLG + ' [data-pub-add]')), 'drawings the list asked for are not offered as new sheets');
  const set = await download(() => page.click(DLG + ' button[type="submit"]'), 'set.pdf');
  const p = parse(set.bytes);
  ok(p.pages.length === 5, 'one PDF of 5 pages', p.pages.length);
  ok(p.outline.length === 3 && nodes(p.outline) === 8, '3 + 5 bookmarks', p.outline.map((g) => [g.title, g.children.map((c) => c.title)]));
  ok(p.count(/\/Subtype \/Link/) === 2 && !!p.first(/\/URI \(https:\/\/example\.com\/spec\)/), 'the link annotations, one with its address', p.count(/\/Subtype \/Link/));
  ok(p.count(/\/ShadingType/) === 1, 'one shading object', p.count(/\/ShadingType/));
  ok(p.count(/\/Subtype \/Image/) === 1, 'the logo stored once', p.count(/\/Subtype \/Image/));
  ok(/Stored once: 1 picture/.test(await history()), 'the history says what was shared', (await history()).slice(-600));

  console.log('== 4. three single-drawing PDFs');
  let sum = 0;
  for (const d of drawings) {
    await typeCmd('PUBLISH');
    await page.waitForSelector(DLG);
    await clearRows();
    await addSheets([d, logo]);
    await wait(500);
    const one = await download(() => page.click(DLG + ' button[type="submit"]'), 'single.pdf');
    sum += one.bytes.length;
  }
  console.log('  sizes: one PDF ' + set.bytes.length + ' bytes; the three single-drawing PDFs ' + sum);
  ok(set.bytes.length < sum, 'smaller than the three together', [set.bytes.length, sum]);

  console.log('== 5. -PUBLISH with a list that names a missing drawing');
  const gone = OUT + '/gone.dsd';
  fs.writeFileSync(gone, dsd.replace('[Target]', '[DWF6Sheet:Gone]\r\nDWG=C:\\x\\gone.dwg\r\nLayout=L1\r\nSetup=\r\n[Target]'));
  await chooser(() => typeCmd('-PUBLISH'), [gone, ...drawings, logo]);
  await page.waitForSelector('dialog[open] button:has-text("Publish the rest")', { timeout: 30000 });
  ok(/gone\.dwg/.test(await page.textContent('dialog[open]')), 'the prompt names the missing drawing');
  const rest = await download(() => page.click('dialog[open] button:has-text("Publish the rest")'), 'rest.pdf');
  ok(parse(rest.bytes).pages.length === 5 && /gone\.dwg/.test(await history()), 'the rest published, the missing one named in the history', (await history()).slice(-500));
  ok(!(await page.$('dialog.cc-publist[open]')), '-PUBLISH opens no list');

  console.log('== 6. +PUBLISH, and a DWF list; PDF per sheet');
  const dwf = OUT + '/dwf.dsd';
  fs.writeFileSync(dwf, dsd.replace('Type=6', 'Type=1'));
  await chooser(() => typeCmd('+PUBLISH'), [dwf, ...drawings, logo]);
  await page.waitForSelector(DLG);
  r = await settled(5);
  ok(r.every((x) => x.status === 'found') && /PDF is made instead/.test(await page.textContent(DLG)), 'the list is open with the file read; DWF is said', r.map((x) => x.status));
  const kept = await download(() => button('Save list'), 'kept.dsd');
  ok(/Type=1\r\n/.test(kept.bytes.toString('utf8')), 'the DWF target is kept on save');
  await page.selectOption(DLG + ' select[data-pub="mode"]', 'each');
  const each = await download(() => page.click(DLG + ' button[type="submit"]'), 'each.zip');
  ok(/\.zip$/.test(each.name) && each.bytes.includes(Buffer.from('A-101 Plan.pdf')) && each.bytes.includes(Buffer.from('Services.pdf')), 'a PDF per sheet, in a zip', each.name);

  console.log('== 7. the Plot dialog button still plots at once; dark theme');
  await page.evaluate(() => document.documentElement.setAttribute('data-bs-theme', 'dark'));
  await typeCmd('PUBLISH');
  await page.waitForSelector(DLG);
  await wait(500);
  await page.screenshot({ path: OUT + '/dialog-dark.png' });
  await page.keyboard.press('Escape');
  await wait();
  ok(!(await page.$(DLG)), 'Escape closes without publishing');
  if (layouts.length > 1) {
    await typeCmd('PLOT');
    await page.waitForSelector('[data-plot-publish]:visible');
    const btn = await download(() => page.click('[data-plot-publish]'), 'button.pdf');
    ok(parse(btn.bytes).pages.length === layouts.length && !(await page.$(DLG)), 'All sheets in one PDF: at once, no list');
  }
  ok(!problems.length, 'no console errors', problems);
} catch (e) {
  fail++; console.log('  FAIL (stopped) ' + (e.stack || e.message));
  try { const pg = browser.contexts()[0].pages()[0]; console.log((await pg.textContent('[data-history]')).slice(-1500)); await pg.screenshot({ path: OUT + '/stopped.png' }); } catch { /* gone */ }
  console.log(problems.join('\n'));
} finally { await browser.close(); }
console.log('\n' + pass + ' passed, ' + fail + ' failed, ' + Math.round((Date.now() - t0) / 1000) + ' s');
process.exit(fail ? 1 : 0);
