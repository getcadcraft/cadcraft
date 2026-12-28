#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * browser-words-file.mjs — your own words for the interface (MW.1225) in the lab, headless Chromium: a words file in the support
 * folder (a folder of the browser's own file system handed to showDirectoryPicker, as browser-supportfolder.mjs does).
 *   1. Options, Support folder: words.json with one key → the row, the File ribbon label (and a toolbar button's) change at once.
 *   2. Reload with the folder not yet allowed again: the kept copy is on the labels.
 *   3. Refused lines are listed with the reason; markup is never made into HTML; words.de.json only in German, over words.json.
 *   4. Save words file. 5. The file taken out of the folder, and Forget: the built-in words are back and the copy is gone.
 *
 *   flock -w 1500 /var/lock/cmp-browser.lock tools/gpu-remote/run.sh --session <name> --lab --timeout 600 -- tools/cadcraft-test/browser-words-file.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const args = process.argv.slice(2);
const si = args.indexOf('--shots');
const SHOTS = si >= 0 ? args[si + 1] : path.join(REPO, 'tmp/shots/cadcraft-words-file');
fs.mkdirSync(SHOTS, { recursive: true });
let pass = 0, fail = 0;
const ok = (c, m, extra = '') => { if (c) { pass++; console.log('  ok   ' + m); } else { fail++; console.log('  FAIL ' + m + (extra ? ' — ' + extra : '')); } };

const { launch, labCookie, BASE } = await import('../gpu-remote/browser.mjs');
const browser = await launch();
const ctx = await browser.newContext({ viewport: { width: 1440, height: 1200 }, serviceWorkers: 'block', acceptDownloads: true });
await ctx.addCookies(labCookie());
await ctx.addInitScript(() => {
  window.showDirectoryPicker = async () => (await navigator.storage.getDirectory()).getDirectoryHandle('Words', { create: true });
  if (window.FileSystemDirectoryHandle && sessionStorage.getItem('mwPrompt')) FileSystemDirectoryHandle.prototype.queryPermission = async () => 'prompt';
});
const page = await ctx.newPage();
const problems = [];
page.on('console', (m) => { if (m.type() === 'error' && !/status of 429/.test(m.text())) problems.push('console: ' + m.text()); });
page.on('pageerror', (e) => problems.push('pageerror: ' + e.message));

const open = async () => {
  await page.waitForFunction(() => !!window.cadcraft?.host?.supportFolder, null, { timeout: 60000 });
  await page.waitForTimeout(1200);
};
const reload = async () => { await page.reload({ waitUntil: 'load' }); await open(); };
const put = (name, data) => page.evaluate(async ([name, text]) => {
  const d = await (await navigator.storage.getDirectory()).getDirectoryHandle('Words', { create: true });
  if (text === null) { await d.removeEntry(name).catch(() => {}); return; }
  const w = await (await d.getFileHandle(name, { create: true })).createWritable();
  await w.write(text); await w.close();
}, [name, data === null || typeof data === 'string' ? data : JSON.stringify(data)]);
const label = (g = 'File') => page.textContent(`.cc-tool-group[data-tb-key="${g}"] .cc-tool-label`);
const groupAria = () => page.getAttribute('.cc-tool-group[data-tb-key="File"]', 'aria-label');
const lineBtn = () => page.textContent('.cc-tool[data-cmd="LINE"] span');
const kept = () => page.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith('cadcraft.words.')));
const settings = (on) => page.evaluate((on) => { const d = document.querySelector('[data-app-settings]'); on ? d.showModal() : d.close(); }, on);
const click = (sel) => page.evaluate((s) => document.querySelector(s).click(), sel);
const wordsBox = () => page.textContent('[data-support-words]');
const rescan = async () => { await page.evaluate(async () => { await window.cadcraft.host.supportFolder.load(); window.cadcraft.host.supportFolderChanged(); }); await page.waitForTimeout(300); };

try {
  await page.goto(BASE + '/lab/cadcraft?space=model', { waitUntil: 'load' });
  await open();
  await page.evaluate(async () => { try { await (await navigator.storage.getDirectory()).removeEntry('Words', { recursive: true }); } catch { /* first run */ } });

  console.log('== 1. choose a folder with words.json');
  ok(await label() === 'File' && await lineBtn() === 'Line', 'built-in words at the start', await label() + ' / ' + await lineBtn());
  await put('words.json', { 'toolbar.group.file': 'Datei X' });
  await put('package.json', { name: 'not a words file' });
  await settings(true);
  await click('[data-support-choose]');
  await page.waitForFunction(() => /Words: words\.json, 1 text/.test(document.querySelector('[data-support-words]')?.textContent || ''), null, { timeout: 15000 }).catch(() => {});
  ok(/Words: words\.json, 1 text(?!s)/.test(await wordsBox()), 'Options lists "Words: words.json, 1 text"', await wordsBox());
  ok(await label() === 'Datei X' && await groupAria() === 'Datei X', 'the File ribbon label changes at once', await label());
  ok(await page.evaluate(() => window.ccShellT('toolbar.group.file')) === 'Datei X', 'the shell’s words (ccShellT) follow');
  ok(await page.evaluate(() => !!document.querySelector('[data-support-words]:not([hidden]) [data-support-words-reload]')), 'a Reload button is offered for the rest');
  await page.evaluate(() => { const f = document.querySelector('[data-cc-support-set]'); const tab = document.querySelector('[data-app-settings] [data-sec-group-tab="files"], [data-app-settings] [data-sec-tab="files"]'); tab?.click(); f.scrollIntoView({ block: 'start' }); });
  await page.screenshot({ path: path.join(SHOTS, '1-options.png') });
  await settings(false);
  await page.screenshot({ path: path.join(SHOTS, '1-ribbon.png') });

  console.log('== 2. reload without allowing the folder again');
  await page.evaluate(() => sessionStorage.setItem('mwPrompt', '1'));
  await reload();
  ok(await label() === 'Datei X', 'the kept copy is on the label at start', await label());
  await settings(true);
  ok(await page.evaluate(() => !document.querySelector('[data-support-grant]').hidden), 'the folder still waits for permission');
  ok(/copy kept in this browser \(1 text\)/.test(await wordsBox()), 'Options says the kept copy is in use', await wordsBox());
  await settings(false);
  await page.evaluate(() => sessionStorage.removeItem('mwPrompt'));

  console.log('== 3. refused lines, a button label, the language file');
  await put('words.json', { 'toolbar.group.file': 'Datei X', 'ui.line': 'Linie X', 'no.such.key': 'a', 'app.save_failed': 'no fill here', 'ui.circle': 7, 'ui.arc': '<img src=x onerror=window.__pwned=1>', 'ui.polyline': 'y'.repeat(2001), 'toolbar.group.view': 'View Y' });
  await put('words.de.json', { 'toolbar.group.file': 'Datei DE', 'toolbar.group.edit': 'Bearbeiten DE' });
  await reload();
  await settings(true);
  const box = await wordsBox();
  ok(/Words: words\.json, 3 texts/.test(box) && /words\.de\.json, not used \(language “de”\)/.test(box), 'English: three texts taken, the German file not used', box);
  const refused = await page.$$eval('[data-support-words-refused] li', (l) => l.map((x) => x.textContent));
  const has = (re) => refused.some((x) => re.test(x));
  ok(refused.length === 5 && has(/^no\.such\.key: not a text of this app/) && has(/^app\.save_failed: .*placeholders/) && has(/^ui\.circle: the value is not text/) && has(/^ui\.arc: holds < or &/) && has(/^ui\.polyline: longer than 2,000/), 'the five refused lines with their reasons', JSON.stringify(refused));
  await page.locator('[data-app-settings]').getByText('Support folder', { exact: true }).first().click({ timeout: 5000 }).catch((e) => console.log('  note no nav entry: ' + e.message.split('\n')[0]));
  await page.evaluate(() => document.querySelector('[data-cc-support-set]').scrollIntoView({ block: 'start' }));
  await page.screenshot({ path: path.join(SHOTS, '3-refused.png') });
  await settings(false);
  ok(await label() === 'Datei X' && await label('View') === 'View Y' && await label('Edit') === 'Edit' && await lineBtn() === 'Linie X', 'good lines are on the labels and the Line button', [await label(), await label('View'), await lineBtn()].join(' / '));
  ok(await page.evaluate(() => !window.__pwned && !document.querySelector('img[src="x"]')), 'no markup from the file became an element');
  await page.evaluate(() => { document.cookie = 'cc_lang=de; path=/; SameSite=Lax'; });
  await reload();
  await page.waitForFunction(() => document.querySelector('.cc-tool-group[data-tb-key="File"] .cc-tool-label')?.textContent === 'Datei DE', null, { timeout: 10000 }).catch(() => {});
  ok(await label() === 'Datei DE' && await label('Edit') === 'Bearbeiten DE' && await label('View') === 'View Y' && await lineBtn() === 'Linie X', 'German: words.de.json wins, words.json holds for the rest', [await label(), await label('Edit'), await label('View'), await lineBtn()].join(' / '));
  ok((await kept()).join() === 'cadcraft.words.de', 'one kept copy, for the language in use', (await kept()).join());
  await page.screenshot({ path: path.join(SHOTS, '3-german.png') });
  // MW.859: the command's translated name is its toolbar label, so a changed label is typed too (after the reload above)
  await page.keyboard.press('Escape');
  await page.keyboard.type('LinieX'); await page.keyboard.press('Enter'); await page.waitForTimeout(500);
  const cmd = await page.evaluate(() => window.cadcraft.engine.active?.name || window.cadcraft.engine.cmd?.name || '');
  const hist = (await page.textContent('[data-history]')).slice(-300);
  console.log('  note typed LinieX → ' + JSON.stringify(cmd) + ' … ' + JSON.stringify(hist));
  await page.screenshot({ path: path.join(SHOTS, '3-typed.png') });
  await page.keyboard.press('Escape');
  await page.evaluate(() => { document.cookie = 'cc_lang=en; path=/; SameSite=Lax'; });
  await reload();
  ok(await label() === 'Datei X' && await label('Edit') === 'Edit', 'back in English: the German texts are gone', await label() + ' / ' + await label('Edit'));

  console.log('== 4. Save words file');
  await settings(true);
  const [dl] = await Promise.all([page.waitForEvent('download', { timeout: 15000 }), click('[data-support-words-save]')]);
  const saved = fs.readFileSync(await dl.path(), 'utf8'), data = JSON.parse(saved), keys = Object.keys(data);
  ok(dl.suggestedFilename() === 'words.en.json', 'saved as words.en.json', dl.suggestedFilename());
  ok(keys.length > 5000 && data['toolbar.group.file'] === 'Datei X' && data['toolbar.group.edit'] === 'Edit' && !keys.some((k) => k.startsWith('@')), 'every key with its current text', String(keys.length));
  ok(keys.join() === [...keys].sort().join() && saved.split('\n').length === keys.length + 3, 'sorted, one a line');

  console.log('== 5. the file goes away; Forget');
  await put('words.json', null); await put('words.de.json', null);
  await rescan();
  ok(await label() === 'File' && await lineBtn() === 'Line' && !(await kept()).length, 'files removed: built-in words back, no kept copy', await label() + ' / ' + (await kept()).join());
  await put('words.json', { 'toolbar.group.file': 'Datei X' });
  await rescan();
  ok(await label() === 'Datei X' && (await kept()).length === 1, 'the file back again');
  await click('[data-support-forget]');
  await page.waitForTimeout(500);
  ok(await label() === 'File' && !(await kept()).length, 'Forget: built-in words back, no kept copy', await label());
  await settings(false);
  await reload();
  ok(await label() === 'File', 'and after a reload', await label());
  ok(!problems.length, 'no page errors', problems.slice(0, 6).join(' | '));
} catch (err) { ok(false, 'run', String(err.stack || err)); }
await browser.close();
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
