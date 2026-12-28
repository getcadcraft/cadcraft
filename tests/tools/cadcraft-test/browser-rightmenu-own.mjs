// SPDX-License-Identifier: Apache-2.0
/**
 * browser-rightmenu-own.mjs: entries of your own in CadCraft's right-click menu, on the lab page with real clicks and typing.
 * Node checks: bin/test-cadcraft-rightmenu-own.mjs.
 *
 *   tools/gpu-remote/run.sh --session mw1320 --lab -- tools/cadcraft-test/browser-rightmenu-own.mjs
 */
import fs from 'node:fs';
import { launch, labCookie, BASE } from '../gpu-remote/browser.mjs';

let pass = 0, fail = 0;
const ok = (c, m, extra = '') => { if (c) { pass++; console.log('  ok   ' + m); } else { fail++; console.log('  FAIL ' + m + (extra !== '' ? ' — ' + extra : '')); } };
fs.mkdirSync('tmp/mw1320', { recursive: true });

const browser = await launch();
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, serviceWorkers: 'block' });
await ctx.addCookies(labCookie());
await ctx.addInitScript(() => { try { localStorage.setItem('cadcraft.tour', 'skipped'); localStorage.setItem('cc-newhere', 'skipped'); } catch {} });
const page = await ctx.newPage();
page.setDefaultTimeout(15000);
const problems = [];
page.on('console', (m) => { if (m.type() === 'error') problems.push('console: ' + m.text()); });
const limited = [];   // the server's rate limit (429) on a shared test address: listed apart, not a page error
page.on('response', (r) => { if (r.status() === 429) limited.push(new URL(r.url()).pathname); });
page.on('pageerror', (e) => problems.push('pageerror: ' + e.message));
const wait = (n = 250) => page.waitForTimeout(n);
const cc = (fn, arg) => page.evaluate(fn, arg);
const typeCmd = async (s) => { await page.click('[data-cmd-input]'); if (s) await page.keyboard.type(s); await page.keyboard.press('Enter'); await wait(); };
const history = () => cc(() => document.querySelector('[data-history]').textContent);
const screen = (x, y) => cc(([x, y]) => { const r = document.querySelector('[data-over]').getBoundingClientRect(); const s = window.cadcraft.view.toScreen(x, y); return { x: r.left + s.x, y: r.top + s.y }; }, [x, y]);
const clickAt = async (x, y, button = 'left') => { const p = await screen(x, y); await page.mouse.move(p.x, p.y); await wait(100); await page.mouse.click(p.x, p.y, { button }); await wait(350); };
const menu = () => cc(() => [...document.querySelectorAll('.cc-rightmenu > *')].map((n) => (n.tagName === 'HR' ? '---' : (n.className === 'cc-rightmenu-head' ? '#' : '') + n.textContent.trim())));
const closeMenu = async () => { await page.keyboard.press('Escape'); await wait(); };
const openMenu = async () => { await clickAt(0, 30, 'right'); return menu(); };
const pick = async (name) => { await page.locator('.cc-rightmenu button', { hasText: name }).click(); await wait(500); };
const deselect = async () => { await cc(() => window.cadcraft.host.setSelection(new Set())); await wait(); };
const openSettings = async () => {
  await cc(() => document.querySelector('[data-app-settings]').showModal()); await wait(400);
  await page.locator('[data-app-settings]').getByText('Right-click on the drawing', { exact: true }).first().click(); await wait(300);
  await cc(() => document.querySelector('[data-app-settings] [data-own-entries]').scrollIntoView({ block: 'center' })); await wait(200);
};
const closeSettings = async () => { await cc(() => document.querySelector('[data-app-settings]').close()); await wait(); };
const inDlg = (s) => page.locator('[data-app-settings] ' + s);
const rows = () => cc(() => [...document.querySelectorAll('[data-own-list] li .cc-own-what')].map((n) => n.textContent.trim().replace(/\s+/g, ' ')));
const note = () => inDlg('[data-own-note]').textContent();
const addEntry = async ({ name, text, icon, group, shows }) => {
  await inDlg('[data-own-add]').click();
  await inDlg('[data-own-name]').fill(name);
  await inDlg('[data-own-text]').fill(text);
  if (icon) await inDlg('[data-own-icon]').selectOption(icon);
  if (group) await inDlg('[data-own-group]').fill(group);
  if (shows) await inDlg('[data-own-shows]').selectOption(shows);
  await inDlg('[data-own-save]').click(); await wait();
};
const load = async () => { await page.waitForFunction(() => !!window.cadcraft?.doc && !!document.querySelector('[data-own-entries]'), null, { timeout: 90000 }); await wait(800); };
const setup = () => cc(() => {
  const d = window.cadcraft.doc;
  d.change('setup', () => {
    for (const e of [...d.all()]) d.remove(e.id);
    d.add({ type: 'line', x1: -30, y1: 0, x2: 10, y2: 0, layer: '0' });
  });
  if (!d.layers.has('WALLS')) d.change('layer', () => d.layers.set('WALLS', { ...d.layers.get('0'), name: 'WALLS' }));
  d.undoStack.length = 0; d.redoStack.length = 0;
  window.cadcraft.host.zoomWindow({ x: -200, y: -150 }, { x: 200, y: 150 });
});
const lineLayer = () => cc(() => window.cadcraft.doc.all().find((e) => e.type === 'line').layer);

try {
  await page.goto(BASE + '/lab/cadcraft', { waitUntil: 'networkidle' });
  await load(); await setup(); await wait(500);

  console.log('== 1, 2 the settings: Your own entries, Add, suggestions');
  await openSettings();
  await inDlg('input[name="ccRightClick"][value="menu"]').check();
  ok(await inDlg('[data-own-entries]').isVisible() && await inDlg('[data-own-add]').isVisible(), 'Your own entries and Add under the three choices');
  await inDlg('[data-own-add]').click();
  await inDlg('[data-own-text]').click(); await page.keyboard.type('zoo');
  const hints = await inDlg('[data-own-hints] button').allTextContents();
  ok(hints.includes('ZOOM'), 'typing zoo suggests ZOOM', hints.join());
  await inDlg('[data-own-hints] button', ).filter({ hasText: /^ZOOM$/ }).click();
  ok(await inDlg('[data-own-text]').inputValue() === 'ZOOM ', 'a suggestion fills the first word');
  await page.keyboard.type('E');
  ok(await inDlg('[data-own-hints] button').count() === 0, 'no suggestions after the first word');
  await inDlg('[data-own-name]').fill('Zoom all');
  await inDlg('[data-own-icon]').selectOption('bi-arrows-fullscreen');
  await inDlg('[data-own-group]').fill('Mine');
  await page.keyboard.press('Enter'); await wait();
  ok(await cc(() => document.querySelector('[data-app-settings]').open) && (await rows()).length === 1, 'Enter in the form saves and leaves the settings open', (await rows()).join(' | '));
  await page.screenshot({ path: 'tmp/mw1320/settings.png' });
  await closeSettings();

  console.log('== 3 nothing selected: Mine, Zoom all');
  let m = await openMenu();
  const at = m.indexOf('#Mine');
  ok(at > 0 && m[at - 1] === '---' && m[at + 1] === 'Zoom all', 'heading Mine after a separator, then the entry', m.join(', '));
  ok(await cc(() => [...document.querySelectorAll('.cc-rightmenu button')].find((b) => b.textContent.trim() === 'Zoom all')?.querySelector('i').classList.contains('bi-arrows-fullscreen')), 'its icon');
  await page.screenshot({ path: 'tmp/mw1320/menu-none.png' });
  const s0 = await screen(10, 0), mark = (await history()).length;
  await pick('Zoom all');
  const s1 = await screen(10, 0), typed = (await history()).slice(mark);
  ok(Math.hypot(s1.x - s0.x, s1.y - s0.y) > 30, 'the drawing zooms', JSON.stringify([s0, s1]));
  ok(/ZOOM/.test(typed) && /\bE\b/.test(typed), 'the history shows the typed line', typed);

  console.log('== 4 With objects selected: To walls');
  await openSettings(); await addEntry({ name: 'To walls', text: 'CHPROP LA WALLS', shows: 'selected' }); await closeSettings();
  await cc(() => window.cadcraft.host.zoomWindow({ x: -60, y: -45 }, { x: 60, y: 45 })); await wait(400);
  m = await openMenu(); ok(!m.includes('To walls') && m.includes('Zoom all'), 'not with nothing selected', m.join(', ')); await closeMenu();
  await clickAt(-10, 0);
  ok(await cc(() => window.cadcraft.host.selection.size) === 1, 'the line is selected');
  m = await openMenu();
  ok(m.includes('To walls') && m.indexOf('To walls') < m.indexOf('#Mine'), 'with a selection, and ungrouped before the group', m.join(', '));
  await page.screenshot({ path: 'tmp/mw1320/menu-selected.png' });
  const u0 = await cc(() => window.cadcraft.doc.undoStack.length);
  await pick('To walls');
  ok(await lineLayer() === 'WALLS' && !(await cc(() => !!window.cadcraft.engine.waiting || window.cadcraft.engine.busy)), 'the line is on WALLS and the command has ended', await lineLayer());
  ok(await cc(() => window.cadcraft.doc.undoStack.length) === u0 + 1, 'one undo step');
  await typeCmd('U'); ok(await lineLayer() === '0', 'Undo puts it back');
  await deselect();

  console.log('== 5 order, Up, Down, Edit, Remove, reload');
  await openSettings();
  await addEntry({ name: 'Zoom back', text: 'ZOOM P' });
  await addEntry({ name: 'Draw again', text: 'REGEN', group: 'Other' });
  await addEntry({ name: 'Second mine', text: 'ZOOM E', group: 'Mine' });
  await closeSettings();
  m = await openMenu();
  const block = () => m.slice(m.indexOf('Zoom back')).join(',');
  ok(block() === 'Zoom back,#Mine,Zoom all,Second mine,#Other,Draw again', 'ungrouped first, then each group in list order', m.join(', '));
  await closeMenu();
  await openSettings();
  await inDlg('button[aria-label="Up: Second mine"]').click(); await wait();
  await inDlg('button[aria-label="Up: Second mine"]').click(); await wait();
  await inDlg('button[aria-label="Up: Second mine"]').click(); await wait();
  await inDlg('button[aria-label="Up: Second mine"]').click(); await wait();
  await inDlg('button[aria-label="Down: Zoom back"]').click(); await wait();
  await inDlg('button[aria-label="Edit: Zoom back"]').click();
  await inDlg('[data-own-name]').fill('Previous view'); await inDlg('[data-own-save]').click(); await wait();
  await inDlg('button[aria-label="Remove: Draw again"]').click(); await wait();
  const before = await rows();
  ok(before.length === 4 && before[0].startsWith('Second mine') && before.some((r) => r.startsWith('Previous view')) && !before.some((r) => r.startsWith('Draw again')), 'Up, Down, Edit, Remove', before.join(' | '));
  await closeSettings();
  await page.reload({ waitUntil: 'networkidle' }); await load(); await setup(); await wait(500);
  await openSettings();
  ok(JSON.stringify(await rows()) === JSON.stringify(before), 'after a reload the list is as left', (await rows()).join(' | '));

  console.log('== 6 unknown command, and while a command asks');
  await addEntry({ name: 'Broken', text: 'NOSUCHCMD 1' });
  ok((await rows()).some((r) => r.startsWith('Broken') && r.includes('(not a command here)')), 'marked in the list', (await rows()).join(' | '));
  await page.screenshot({ path: 'tmp/mw1320/settings-list.png' });
  await closeSettings();
  m = await openMenu();
  ok(!m.includes('Broken') && m.includes('Previous view') && m.includes('Second mine'), 'left out of the menu', m.join(', '));
  await closeMenu();
  await typeCmd('LINE');
  m = await openMenu();
  ok(m.length > 0 && !m.some((x) => ['Previous view', 'Zoom all', 'Second mine', '#Mine'].includes(x)), 'while LINE asks: none of your entries', m.join(', '));
  await closeMenu(); await page.keyboard.press('Escape'); await wait();

  console.log('== 7 limits in words');
  await openSettings();
  await inDlg('[data-own-add]').click();
  await inDlg('[data-own-name]').fill('n'.repeat(41)); await inDlg('[data-own-text]').fill('ZOOM E'); await inDlg('[data-own-save]').click();
  ok((await note()).includes('40 characters'), 'a long name', await note());
  await inDlg('[data-own-name]').fill('ok'); await inDlg('[data-own-text]').fill('ZOOM ' + 'E'.repeat(200)); await inDlg('[data-own-save]').click();
  ok((await note()).includes('200 characters'), 'a long line', await note());
  await inDlg('[data-own-cancel]').click();
  await closeSettings();
  await cc(() => { const s = JSON.parse(localStorage.getItem('cadcraft.settings')); s.rightOwn = Array.from({ length: 45 }, (_, i) => ({ name: 'e' + i, text: 'ZOOM E', icon: '<img>' })); localStorage.setItem('cadcraft.settings', JSON.stringify(s)); });
  await page.reload({ waitUntil: 'networkidle' }); await load();
  await openSettings();
  ok((await rows()).length === 40, 'a hand-edited store is capped at 40', (await rows()).length);
  await inDlg('[data-own-add]').click();
  ok((await note()).includes('40 entries') && await inDlg('[data-own-form]').count() === 0, 'the 41st is refused in words', await note());
  await closeSettings();
  console.log('  rate-limited requests: ' + limited.length + ' ' + [...new Set(limited)].slice(0, 12).join(' '));
  const real = problems.filter((p) => !(limited.length && /status of 429/.test(p)));
  ok(!real.length, 'no page errors', real.slice(0, 5).join(' | '));
} catch (e) {
  fail++; console.log('  FAIL (stopped) ' + e.message.split('\n').slice(0, 4).join(' '));
  await page.screenshot({ path: 'tmp/mw1320/stopped.png' }).catch(() => {});
}
await browser.close();
console.log(pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
