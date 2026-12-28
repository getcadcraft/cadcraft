#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * browser-save-changed.mjs — MW.1347: Save asks first when the file was changed on disk since it was opened (save over it, save as
 * a new file, or cancel), in the real lab pages /lab/cadcraft (a DXF), /lab/partcraft and /lab/modelcraft. The files are real ones
 * in the browser's private file system, handed to the app by its own Open through the file pickers.
 *
 * As shipped a browser Save is a download (the apps do not write files in place in a browser; Studio does). So the test first
 * checks that, then turns the host's in-place writing on (host.configure({ browserFileSystem: true })) to reach the question.
 *
 *   tools/gpu-remote/run.sh --session mw1347 --lab --timeout 600 -- tools/cadcraft-test/browser-save-changed.mjs [--shots tmp/shots]
 */
import fs from 'node:fs';
import path from 'node:path';
import { launch, labCookie, BASE } from '../gpu-remote/browser.mjs';

// gpu-with: tools/gpu-remote
const args = process.argv.slice(2);
const si = args.indexOf('--shots');
const SHOTS = si >= 0 ? args[si + 1] : null;
if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });
let pass = 0, fail = 0;
const ok = (c, m, extra = '') => { if (c) { pass++; console.log('  ok   ' + m); } else { fail++; console.log('  FAIL ' + m + (extra ? ' — ' + extra : '')); } };

const DXF = '0\nSECTION\n2\nENTITIES\n0\nLINE\n8\n0\n10\n0\n20\n0\n11\n10\n21\n10\n0\nENDSEC\n0\nEOF\n';
const APPS = [
  { app: 'cadcraft', file: 'bracket.dxf', copy: 'bracket (2).dxf' },
  { app: 'partcraft', file: 'bracket.partcraft.json', copy: 'bracket (2).partcraft.json' },
  { app: 'modelcraft', file: 'bracket.modelcraft', copy: 'bracket (2).modelcraft' },
];

/** Helpers in the page: files of the private file system, and both pickers answering with them. */
const helpers = () => {
  performance.setResourceTimingBufferSize(20000);   // the apps load far more than the 250 entries kept by default
  const dir = async () => (await navigator.storage.getDirectory()).getDirectoryHandle('mw1347', { create: true });
  window.__fs = {
    write: async (name, text) => { const w = await (await (await dir()).getFileHandle(name, { create: true })).createWritable(); await w.write(text); await w.close(); },
    read: async (name) => { try { const f = await (await (await dir()).getFileHandle(name)).getFile(); return { text: await f.text(), at: f.lastModified, size: f.size }; } catch { return null; } },
    remove: async (name) => (await dir()).removeEntry(name),
    clear: async () => { await (await navigator.storage.getDirectory()).removeEntry('mw1347', { recursive: true }).catch(() => {}); },
  };
  window.__pick = null;
  window.__suggested = [];
  window.showOpenFilePicker = async () => [await (await dir()).getFileHandle(window.__pick)];
  window.showSaveFilePicker = async (o) => { window.__suggested.push(o.suggestedName); return (await dir()).getFileHandle(o.suggestedName, { create: true }); };
};

const browser = await launch({ webgl: true });
const only = args.includes('--only') ? args[args.indexOf('--only') + 1].split(',') : null;
for (const { app, file, copy } of APPS.filter((a) => !only || only.includes(a.app))) {
  console.log('\n/lab/' + app);
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, serviceWorkers: 'block', acceptDownloads: true });
  await ctx.addCookies(labCookie());
  await ctx.addInitScript(helpers);
  const page = await ctx.newPage();
  const problems = [];
  let downloads = 0, limited = 0;
  page.on('pageerror', (e) => problems.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error' && !m.text().includes('status of 429')) problems.push(m.text()); else if (m.type() === 'error') limited++; });
  page.on('download', () => downloads++);
  const wait = (ms) => page.waitForTimeout(ms);
  const shot = async (n) => { if (SHOTS) await page.screenshot({ path: path.join(SHOTS, app + '-' + n + '.png') }); };
  const question = () => page.evaluate(() => { const d = [...document.querySelectorAll('dialog[open]')].find((x) => x.querySelector('button[data-key="over"]')); return d ? d.textContent : ''; });
  const load = async () => {
    for (let i = 0; ; i++) {   // a busy server answers some files with 429: load again
      await page.goto(BASE + '/lab/' + app, { waitUntil: 'load' });
      try {
        await page.waitForFunction((app) => (app !== 'cadcraft' || !!window.cadcraft) && !document.body.innerText.includes('Starting up') && performance.getEntriesByType('resource').some((e) => e.name.includes('/' + app + '/dev/host.js')), app, { timeout: 45000 });
        break;
      } catch (err) { if (i >= 2) throw err; await wait(30000); }
    }
    await wait(4000);
    for (let i = 0; i < 3 && (await page.$('dialog[open]')); i++) { await page.keyboard.press('Escape'); await wait(300); }
    await page.evaluate(async (app) => {
      const url = performance.getEntriesByType('resource').map((e) => e.name).find((n) => new RegExp('/' + app + '/dev/host\\.js').test(n));
      window.__host = (await import(url)).getHost({ app });
    }, app);
  };
  const inPlace = (on) => page.evaluate((on) => { window.__host.configure({ browserFileSystem: on }); }, on);
  const open = async () => { await page.evaluate((f) => { window.__pick = f; }, file); await page.keyboard.press('Control+o'); await wait(2500); };
  const save = async () => { await page.keyboard.press('Control+s'); await wait(2000); };
  const read = (n) => page.evaluate((n) => window.__fs.read(n), n);
  const other = async (n, text) => { await wait(50); await page.evaluate(([n, t]) => window.__fs.write(n, t), [n, text]); };
  const press = async (key) => { await page.click('dialog[open] button[data-key="' + key + '"]'); await wait(2000); };
  try {
    await load();
    await page.evaluate(() => window.__fs.clear());
    if (app === 'cadcraft') await page.evaluate(([f, t]) => window.__fs.write(f, t), [file, DXF]);
    else {   // the app writes its own file first, by Save in a new document
      await inPlace(true);
      await save();
      const made = await page.evaluate(async () => { const n = window.__suggested.at(-1); return n ? (await window.__fs.read(n))?.text || '' : ''; });
      ok(made.length > 20, 'a new document saves a file of the app', String(made.length));
      await page.evaluate(([f, t]) => window.__fs.write(f, t), [file, made]);
      await load();
    }

    // as shipped: a browser Save is a copy; nothing is asked and the file is not touched
    await open();
    const shipped = await read(file);
    await other(file, shipped.text + '\n');
    const before = downloads;
    await save();
    ok(downloads === before + 1 && !(await question()) && (await read(file)).text === shipped.text + '\n', 'as shipped (no in-place writing): Save downloads a copy, no question, the file untouched', 'downloads ' + (downloads - before));

    await load();
    await page.evaluate(([f, t]) => window.__fs.write(f, t), [file, shipped.text]);
    await inPlace(true);
    await open();
    if (app === 'cadcraft') { await page.click('[data-cmd-input]'); await page.keyboard.type('LINE'); for (const s of ['0,0', '50,20', '']) { await page.keyboard.press('Enter'); await page.keyboard.type(s); } await page.keyboard.press('Enter'); await wait(500); }
    const at0 = await read(file);
    await save();
    const at1 = await read(file);
    ok(at1.at !== at0.at && !(await question()), 'an untouched file: Save writes it, no question', JSON.stringify([at0.at, at1.at]));
    await save();
    ok(!(await question()), 'a second Save asks nothing (our own write is remembered)');

    if (app === 'cadcraft') { await page.click('[data-cmd-input]'); await page.keyboard.type('LINE'); for (const s of ['0,30', '50,30', '']) { await page.keyboard.press('Enter'); await page.keyboard.type(s); } await page.keyboard.press('Enter'); await wait(500); }
    await other(file, 'written by another program');
    await save();
    const q = await question();
    await shot('question');
    ok(q.includes(file) && /was changed on disk at .*\d/.test(q) && q.includes('Save over it') && q.includes('Save as a new file') && q.includes('Cancel'), 'a file changed on disk: the question with its name, the time and three buttons', q);
    ok((await read(file)).text === 'written by another program', 'nothing is written while it asks');
    await press('cancel');
    ok(!(await question()) && (await read(file)).text === 'written by another program', 'Cancel: nothing written');
    if (app === 'cadcraft') ok(await page.evaluate(() => window.cadcraft.doc.dirty), 'Cancel: the drawing stays unsaved');

    await save();
    ok(!!(await question()), 'the next Save asks again');
    await press('asnew');
    const made = await read(copy);
    const suggested = await page.evaluate(() => window.__suggested.at(-1));
    ok(suggested === copy && made && made.size > 20 && (await read(file)).text === 'written by another program', 'Save as a new file: suggests "' + copy + '", writes it, leaves the disk version', suggested);
    await save();
    ok(!(await question()) && (await read(copy)).at !== made.at && (await read(file)).text === 'written by another program', 'the open document now belongs to the new file (next Save writes it, no question)');

    await other(copy, 'changed again elsewhere');
    await save();
    ok(!!(await question()), 'the new file changed on disk: asks');
    await press('over');
    const over = await read(copy);
    ok(over.text !== 'changed again elsewhere' && over.size > 20, 'Save over it: written', String(over.size));
    await save();
    ok(!(await question()), 'a Save right after asks nothing');
    await page.evaluate((n) => window.__fs.remove(n), copy);
    await save();
    ok(!(await question()), 'a file deleted meanwhile: no new question');
    ok(problems.length === 0, 'no page errors', problems.slice(0, 4).join(' | '));
  } catch (err) {
    ok(false, 'the run stopped', String(err.message || err).slice(0, 400) + ' ' + problems.slice(0, 3).join(' | '));
    await shot('stopped');
  }
  if (limited) console.log('  note: ' + limited + ' file requests were answered 429 (server rate limit)');
  await ctx.close();
  await new Promise((r) => setTimeout(r, 20000));
}
await browser.close();
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
