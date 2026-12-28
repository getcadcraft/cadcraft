#!/usr/bin/env node
// SPDX-License-Identifier: Apache-2.0
// lane: browser
// time-limit: 300
/**
 * browser-MW.1465-webdav.mjs: a drive of your own (WebDAV) in CadCraft's lab build (row MW.1465). The drive is
 * webdav-test-server.mjs, started by this test on the machine the browser runs on.
 *   timeout 900 tools/gpu-remote/run.sh --session mw1465 --lab --timeout 600 -- tools/cadcraft-test/browser-MW.1465-webdav.mjs
 * Prints "N passed, M failed".
 */
import path from 'node:path';
import fs from 'node:fs';
import { launch, labCookie, BASE } from '../gpu-remote/browser.mjs';
import { startDav } from './webdav-test-server.mjs';
let pass = 0, fail = 0;
const ok = (c, m, extra = '') => { if (c) { pass++; console.log('  ok   ' + m); } else { fail++; console.log('  FAIL ' + m + (extra ? ' — ' + extra : '')); } };
const DXF = ['0', 'SECTION', '2', 'ENTITIES', '0', 'LINE', '8', '0', '10', '0', '20', '0', '11', '100', '21', '0', '0', 'ENDSEC', '0', 'EOF', ''].join('\r\n');
const PW = 'pa ss:wörd';
const dav = await startDav({ password: PW });
dav.dirs.add('/Projects');
dav.put('/Projects/plan.dxf', DXF);
dav.put('/Projects/notes.zzz', 'not a drawing');
const linesIn = (p) => (dav.files.get(p)?.bytes.toString('latin1').match(/\r?\nLINE\r?\n/g) || []).length;

// the test drive is on this computer and the page is on the web: Chrome asks the person before it lets a page reach the local
// network (the help says so); a headless browser cannot answer, so the check is switched off here
const browser = await launch({ args: ['--disable-features=LocalNetworkAccessChecks,BlockInsecurePrivateNetworkRequests,PrivateNetworkAccessSendPreflights,PrivateNetworkAccessRespectPreflightResults'] });
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, serviceWorkers: 'block' });
for (const p of ['local-network-access', 'loopback-network']) await ctx.grantPermissions([p], { origin: BASE }).catch(() => {});
await ctx.addCookies(labCookie());
// no File System Access windows: the computer's own picker is then an <input type=file>, which the test can see
await ctx.addInitScript(() => { try { localStorage.setItem('cadcraft.tour', 'skipped'); localStorage.setItem('cc-newhere', 'skipped'); delete window.showOpenFilePicker; delete window.showSaveFilePicker; } catch { /* */ } });
const page = await ctx.newPage();
const problems = [];
page.on('console', (m) => { if (m.type() === 'error') problems.push('console: ' + m.text()); });
page.on('requestfailed', (r) => { if (/localhost/.test(r.url())) console.log('  note request failed: ' + r.method() + ' ' + r.failure()?.errorText); });
page.on('pageerror', (e) => problems.push('pageerror: ' + e.message));
const shotDir = path.join(process.cwd(), 'tmp', 'mw1465');
fs.mkdirSync(shotDir, { recursive: true });
const shot = (n) => page.screenshot({ path: path.join(shotDir, n + '.png') });
const wait = (ms) => page.waitForTimeout(ms);
const history = () => page.evaluate(() => document.querySelector('[data-history]')?.textContent || '');
const typeCmd = async (s) => { await page.click('[data-cmd-input]'); await page.keyboard.type(s); await page.keyboard.press('Enter'); await wait(300); };
const dlg = (n) => page.locator(`dialog[data-outside="${n}"]`);
const ask = () => page.locator('dialog.cc-ask:not(.cc-outside)');
const load = async () => {
  await page.goto(BASE + '/lab/cadcraft', { waitUntil: 'domcontentloaded', timeout: 120000 });
  await page.waitForFunction(() => !!window.cadcraft?.view && !!window.cadcraft?.doc, null, { timeout: 90000 });
  await wait(1500);
};
const drawLine = async (y) => { for (const s of ['LINE', `0,${y}`, `50,${y + 5}`, '']) await typeCmd(s); };
const waitHistory = (re) => page.waitForFunction((src) => new RegExp(src).test(document.querySelector('[data-history]')?.textContent || ''), re.source, { timeout: 20000 }).then(() => true, () => false);
/** OPEN → true when the computer's own picker came up (not our dialog). */
const openGivesPicker = async () => {
  const chooser = page.waitForEvent('filechooser', { timeout: 6000 }).then(() => true, () => false);
  await typeCmd('OPEN');
  return chooser;
};
const settings = async (value) => {
  await page.keyboard.press('Control+Comma');
  await page.waitForSelector('[data-app-settings][open]', { timeout: 10000 });
  // the app's own tab, then the section of the list on the left that holds the switch (clicked as a person would)
  await page.evaluate(() => {
    const d = document.querySelector('[data-app-settings]'), set = d.querySelector('[data-outside-set]');
    d.querySelector('[data-settings-tab]:not([data-settings-tab="general"]):not([data-settings-tab="studio"])')?.click();
    for (const b of d.querySelectorAll('.shell-sec-nav button')) { if (set.offsetParent) break; b.click(); }
    set.scrollIntoView({ block: 'center' });
  });
  if (value) await page.locator(`[data-outside-set] input[value="${value}"]`).check();
};
const closeSettings = async () => { await page.evaluate(() => document.querySelector('[data-app-settings]').close()); await wait(200); };
const openFromDrive = async (file = '/Projects/plan.dxf') => {
  await typeCmd('OPEN');
  await dlg('places').locator('button[data-place]:not([data-place="local"])').click();
};

try {
  await load();
  // 1. off: no place, no request
  ok(await openGivesPicker(), 'switch off: OPEN is the computer\'s picker, as before');
  ok((await page.locator('dialog[data-outside]').count()) === 0 && dav.log.length === 0, 'switch off: no outside place and no request to the drive', String(dav.log.length));
  await load();   // the test cannot close the computer's picker: start afresh

  // 2. switch on, add the drive
  await settings('on');
  await shot('01-settings-on');
  await page.locator('[data-outside-add]').click();
  await dlg('form').locator('#cc-outside-name').fill('Office drive');
  await dlg('form').locator('#cc-outside-url').fill('http://files.example/dav/');
  await dlg('form').locator('button[data-key="ok"]').click();
  ok(/https/.test(await dlg('form').locator('.cc-outside-error').textContent()), 'an http address that is not this computer is refused in words');
  await dlg('form').locator('#cc-outside-url').fill(dav.url);
  await dlg('form').locator('#cc-outside-user').fill('ann');
  await dlg('form').locator('#cc-outside-password').fill('wrong');
  await shot('02-form');
  await dlg('form').locator('button[data-key="ok"]').click();
  ok((await page.locator('[data-outside-list] [data-source]').count()) === 1, 'the drive is listed in Settings');
  await closeSettings();

  // 3. wrong password, then right
  await openFromDrive();
  await dlg('password').waitFor({ timeout: 20000 });
  ok(/Wrong name or password/.test(await dlg('password').textContent()), 'wrong password is said in words and asked again');
  await dlg('password').locator('#cc-outside-pw').fill(PW);
  await dlg('password').locator('button[data-key="ok"]').click();
  await dlg('browse').locator('button[data-path="/Projects"]').click();
  await dlg('browse').locator('button[data-path="/Projects/plan.dxf"]').waitFor({ timeout: 20000 });
  await shot('03-browse');
  ok(await dlg('browse').locator('button[data-path="/Projects/notes.zzz"]').isDisabled(), 'a kind CadCraft does not open is not enabled');
  const row = await dlg('browse').locator('tr', { hasText: 'plan.dxf' }).textContent();
  ok(/plan\.dxf.*\d+ B.*202[56]/.test(row), 'the file shows name, size and date', row);
  await dlg('browse').locator('button[data-path="/Projects/plan.dxf"]').click();
  ok(await waitHistory(/Opened from Office drive: \/Projects\/plan\.dxf/), 'the DXF opens from the drive', (await history()).slice(-300));
  ok((await page.locator('body').textContent()).includes('Office drive: /Projects/plan.dxf'), 'the drawing info names the drive and path');

  // 4. draw, Save
  await drawLine(10);
  await typeCmd('SAVE');
  ok(await waitHistory(/Saved to Office drive/), 'Save reports the drive', (await history()).slice(-300));
  ok(linesIn('/Projects/plan.dxf') === 2, 'the server holds the new bytes (2 lines)', String(linesIn('/Projects/plan.dxf')));
  ok(dav.log.filter((x) => x.method === 'PUT').at(-1)?.headers['if-match']?.startsWith('"'), 'the write was conditional (If-Match)');
  await shot('04-saved');

  // 5. conflicts
  dav.put('/Projects/plan.dxf', DXF);
  await drawLine(20);
  await typeCmd('SAVE');
  await ask().waitFor({ timeout: 20000 });
  await shot('05-conflict');
  ok(/changed on the drive/.test(await ask().textContent()), 'a file changed on the drive gives the conflict question');
  await ask().locator('button[data-key="cancel"]').click();
  await wait(500);
  ok(linesIn('/Projects/plan.dxf') === 1, 'Cancel writes nothing');
  await typeCmd('SAVE');
  await ask().locator('button[data-key="copy"]').click();
  ok(await waitHistory(/plan \(2\)\.dxf/), 'Keep mine as a copy reports the new name');
  ok(linesIn('/Projects/plan (2).dxf') === 3 && linesIn('/Projects/plan.dxf') === 1, 'the copy holds mine (3 lines), theirs is untouched', linesIn('/Projects/plan (2).dxf') + '/' + linesIn('/Projects/plan.dxf'));
  dav.put('/Projects/plan (2).dxf', DXF);
  await drawLine(30);
  await typeCmd('SAVE');
  await ask().locator('button[data-key="over"]').click();
  await wait(1500);
  ok(linesIn('/Projects/plan (2).dxf') === 4, 'Overwrite replaces the file on the drive', String(linesIn('/Projects/plan (2).dxf')));

  // 6. Save as to the drive, into a new folder
  await typeCmd('SAVEAS');
  await page.locator('#cc-saveas-dest').waitFor();
  await shot('06-saveas');
  await page.locator('#cc-saveas-dest').selectOption({ label: 'Office drive' });
  await page.locator('dialog.cc-saveas button[data-key="ok"]').click();
  await dlg('browse').locator('#cc-outside-file').waitFor({ timeout: 20000 });
  await dlg('browse').getByRole('button', { name: /New folder/ }).click();
  await ask().locator('#cc-outside-folder').fill('Issued');
  await ask().locator('button[data-key="ok"]').click();
  await page.waitForFunction(() => document.querySelector('.cc-outside-at')?.textContent === '/Projects/Issued', null, { timeout: 20000 });
  await dlg('browse').locator('#cc-outside-file').fill('final');
  await shot('07-save-browse');
  await dlg('browse').locator('button[data-key="ok"]').click();
  await wait(2000);
  const made = [...dav.files.keys()].find((k) => k.startsWith('/Projects/Issued/final'));
  ok(dav.dirs.has('/Projects/Issued') && !!made && linesIn(made) === 4, 'Save as writes into a new folder on the drive', String(made));

  // 7. cross-origin refusal
  dav.opts.cors = false;
  await openFromDrive();
  await page.waitForFunction(() => /does not let web pages/.test(document.querySelector('dialog[data-outside="browse"] .cc-outside-error')?.textContent || ''), null, { timeout: 20000 }).then(() => ok(true, 'a server without the headers is said in words'), async () => ok(false, 'a server without the headers is said in words', await dlg('browse').textContent()));
  ok((await dlg('browse').textContent()).includes('https://getcadcraft.com'), 'the message names the origin to allow');
  await shot('08-cors');
  dav.opts.cors = true;
  await dlg('browse').getByRole('button', { name: 'Cancel' }).click();

  // 8. reload: listed, password asked again unless remembered
  const stored = () => page.evaluate(() => localStorage.getItem('cadcraft.outsideSources'));
  ok(!(await stored()).includes('pa ss'), 'the password is not stored without Remember');
  await load();
  await openFromDrive();
  await dlg('password').waitFor({ timeout: 20000 }).then(() => ok(true, 'after a reload the drive is listed and the password is asked again'), () => ok(false, 'password asked after reload'));
  await dlg('password').locator('#cc-outside-pw').fill(PW);
  await dlg('password').locator('#cc-outside-pw-remember').check();
  await dlg('password').locator('button[data-key="ok"]').click();
  await dlg('browse').locator('button[data-path="/Projects"]').waitFor({ timeout: 20000 });
  await dlg('browse').getByRole('button', { name: 'Cancel' }).click();
  await load();
  await typeCmd('OPEN');
  ok((await dlg('places').locator('button[data-recent]').count()) >= 1, 'recent files on drives are listed with source and path');
  await shot('09-places');
  await dlg('places').locator('button[data-recent="/Projects/plan.dxf"]').click();
  ok(await waitHistory(/Opened from Office drive: \/Projects\/plan\.dxf/), 'a recent file reopens with the remembered password and no question');

  // the help topic is served in the lab
  const help = await page.request.get(BASE + '/tutorials/cadcraft/open-from-a-drive').then(async (r) => ({ s: r.status(), t: await r.text() }));
  ok(help.s === 200 && help.t.includes('Access-Control-Allow-Headers'), 'the help topic is served and names the headers', String(help.s));

  // 9. switch off again: nothing is asked of the drive
  await settings('off');
  ok((await page.locator('[data-outside-list]').isHidden()), 'switch off: the drives are not listed in Settings');
  await closeSettings();
  const n = dav.log.length, before = linesIn('/Projects/plan.dxf');
  await drawLine(40);
  const dl = page.waitForEvent('download', { timeout: 10000 }).then(() => true, () => false);
  await typeCmd('SAVE');
  ok(await dl, 'switch off: Save downloads instead');
  ok(dav.log.length === n && linesIn('/Projects/plan.dxf') === before, 'switch off: no request to the drive');
  ok(await openGivesPicker(), 'switch off: OPEN is the computer\'s picker again');
} catch (e) {
  fail++; console.log('  FAIL stopped: ' + (e.stack || e.message).slice(0, 900));
  await shot('zz-stopped').catch(() => {});
}
const mine = problems.filter((p) => !/401|Unauthorized|CORS|ERR_FAILED|Failed to load resource|Access to fetch/.test(p));
ok(mine.length === 0, 'no page errors', mine.slice(0, 5).join(' | '));
await browser.close();
await dav.close();
console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
