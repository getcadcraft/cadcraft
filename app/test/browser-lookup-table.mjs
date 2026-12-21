#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * browser-lookup-table.mjs — MW.451 (0.16): a block's size (lookup) table made in the Parameters manager's grid, then chosen from the list grip. Based on browser-paramblock.mjs: parametric blocks (0.12 PB.1) in the real page: /lab/cadcraft, one Chromium. What a person does: opens the Library,
 * the Parametric tab, places blocks, selects them, drags their grips, uses the click grips and Properties, opens the Parameters manager, and
 * makes a block of their own with BPARAMS + PBLOCK. Run as root (the test admin session of tools/cadcraft-test/admin.php), with nice -n 10.
 *   node public_html/assets/apps/cadcraft/0.16/test/browser-lookup-table.mjs [--shots dir]   (then: sudo -u www-data php tools/cadcraft-test/admin.php down mw451)
 */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../../../..');
const args = process.argv.slice(2);
const SHOTS = args.includes('--shots') ? args[args.indexOf('--shots') + 1] : null;
if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });
const { chromium } = await import('playwright-core');
const cacheDir = path.join(process.env.HOME || '/root', '.cache/ms-playwright');
const build = fs.readdirSync(cacheDir).filter((d) => /^chromium-\d+$/.test(d)).sort((a, b) => parseInt(b.split('-')[1]) - parseInt(a.split('-')[1]))[0];
const exe = ['chrome-linux64/chrome', 'chrome-linux/chrome'].map((s) => path.join(cacheDir, build, s)).find((p) => fs.existsSync(p));
const admin = JSON.parse(execFileSync('sudo', ['-u', 'www-data', 'php', path.join(REPO, 'tools/cadcraft-test/admin.php'), 'session', 'mw451'], { encoding: 'utf8' }));
const browser = await chromium.launch({ executablePath: exe, args: ['--no-sandbox', '--host-resolver-rules=MAP getcadcraft.com 127.0.0.1'] });
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, serviceWorkers: 'block', acceptDownloads: true });
await ctx.addCookies([{ name: admin.name, value: admin.value, domain: 'getcadcraft.com', path: '/', secure: true, httpOnly: true }]);
await ctx.addInitScript(() => { try { localStorage.setItem('cadcraft.tour', 'skipped'); localStorage.setItem('cc-newhere', 'skipped'); localStorage.setItem('cc-autofocus', 'off'); } catch { /* private window */ } });
const page = await ctx.newPage();
page.setDefaultTimeout(30000);
const problems = [];
page.on('console', (m) => { if (m.type() === 'error' && !/429|Too Many|404/.test(m.text())) problems.push('console: ' + m.text()); });   // 404: the Library collection is not published yet (the tab then reads the copy in the build)
page.on('pageerror', (e) => problems.push('pageerror: ' + e.message));

let pass = 0, fail = 0;
const ok = (c, m, extra = '') => { if (c) { pass++; console.log('  ok   ' + m); } else { fail++; console.log('  FAIL ' + m + (extra ? ' — ' + extra : '')); } };
const wait = (ms) => page.waitForTimeout(ms);
const cc = (fn, arg) => page.evaluate(fn, arg);
const type = async (s) => { await page.click('[data-cmd-input]'); if (s) await page.keyboard.type(s); await page.keyboard.press('Enter'); await wait(220); };
const esc = async () => { await page.click('[data-cmd-input]'); await page.keyboard.press('Escape'); await page.keyboard.press('Escape'); await wait(120); };
const lastLines = async (n = 6) => (await cc(() => [...document.querySelectorAll('[data-history] li')].map((l) => l.textContent))).slice(-n).join(' | ');
const screen = (x, y) => cc(([x, y]) => { const r = document.querySelector('[data-over]').getBoundingClientRect(); const s = window.cadcraft.view.toScreen(x, y); return { x: r.left + s.x, y: r.top + s.y }; }, [x, y]);
const clickAt = async (x, y) => { const p = await screen(x, y); await page.mouse.move(p.x - 3, p.y - 3); await page.mouse.move(p.x, p.y); await page.mouse.click(p.x, p.y); await wait(220); };
const moveTo = async (x, y) => { const p = await screen(x, y); await page.mouse.move(p.x, p.y, { steps: 4 }); await wait(200); };
const shot = async (name) => { if (SHOTS) await page.screenshot({ path: path.join(SHOTS, name + '.png') }); };
const refs = () => cc(() => window.cadcraft.doc.all().filter((e) => e.type === 'insert').map((e) => ({ id: e.id, block: e.block, x: e.x, y: e.y, vals: e.bp?.vals || {}, vis: e.bp?.vis || {} })));
const grips = () => cc(() => window.cadcraft.view.state.grips.map((g) => ({ key: g.key, x: g.x, y: g.y, shape: g.shape, drag: !!g.drag, name: g.name, kind: g.kind })));
/** Zoom so the world window a–b fills the canvas (the test must click inside the canvas). */
const zoomTo = async (x0, y0, x1, y1) => { await type('ZOOM'); await type('W'); await type(x0 + ',' + y0); await type('@' + (x1 - x0) + ',' + (y1 - y0)); await wait(300); };   // the second corner is typed relative to the first
/** The Parametric tab has its blocks (from the Library, five at a time, or the copy in the build): its line says how many. */
const tabReady = () => page.waitForFunction(() => /parametric blocks/.test(document.querySelector('dialog[open]')?.textContent || '') && document.querySelector('dialog[open] .cc-lib-card'), null, { timeout: 60000 });
/** Library › Parametric › Place <name>, at the world point given. → the new reference */
async function place(name, x, y) {
  const before = (await refs()).map((r) => r.id);
  await type('INSERT'); await type('L');
  await page.waitForSelector('dialog[open] [data-src="parametric"]');
  await page.click('dialog[open] [data-src="parametric"]');
  await tabReady();
  await page.fill('dialog[open] input[type="search"]', name.slice(0, 30));
  await page.keyboard.press('Enter'); await wait(400);
  await page.waitForSelector('dialog[open] .cc-lib-card');
  await page.locator('dialog[open] .cc-lib-card', { hasText: name }).locator('button.btn-plot').click();
  await wait(500);
  for (let i = 0; i < 8; i++) {
    const exp = await cc(() => window.cadcraft.engine?.expects);
    if (!exp) break;
    if (exp === 'point' && i === 0) await type(x + ',' + y); else await type('');
  }
  return (await refs()).find((r) => !before.includes(r.id));
}
const select = async (x, y) => { await esc(); await clickAt(x, y); await wait(250); };
const dragGrip = async (g, x, y) => { await clickAt(g.x, g.y); await moveTo(x, y); const p = await screen(x, y); await page.mouse.click(p.x, p.y); await wait(350); };


await page.goto('https://getcadcraft.com/lab/cadcraft?workspace=pro-cad1', { waitUntil: 'domcontentloaded' });
await page.waitForFunction(() => window.cadcraft?.doc && window.cadcraft?.view, null, { timeout: 60000 });
await wait(1500);

// ---- a door: width W, height H; the leaf is one rectangle that stretches
await cc(() => {
  const d = window.cadcraft.doc;
  d.change('mw451', () => {
    d.defineBlock({ name: 'DOOR', base: { x: 0, y: 0 }, entities: [{ type: 'poly', layer: '0', color: null, bpk: 0, closed: true, pts: [{ x: 0, y: 0, b: 0 }, { x: 900, y: 0, b: 0 }, { x: 900, y: 2100, b: 0 }, { x: 0, y: 2100, b: 0 }] }],
      bp: { params: [{ name: 'W', expr: '900', kind: 'length' }, { name: 'H', expr: '2100', kind: 'length' }], vis: [],
        acts: [{ t: 'stretch', keys: [0], x0: 899, y0: -100000, x1: 100000, y1: 100000, dx: 'W - 900', dy: '0' }, { t: 'stretch', keys: [0], x0: -100000, y0: 2099, x1: 100000, y1: 100000, dx: '0', dy: 'H - 2100' }] } });
    d.add({ type: 'insert', block: 'DOOR', x: 0, y: 0, sx: 1, sy: 1, rot: 0, layer: '0', color: null });
  });
});
await zoomTo(-1500, -800, 4500, 3000);
await select(0, 1000);

console.log('PBTABLE: the grid');
await type('PBTABLE');
await page.waitForSelector('dialog[data-bpm]', { timeout: 8000 }).catch(async () => { console.log('no manager: ' + await lastLines(5)); await shot('lk-0-nodialog'); process.exit(1); });
await page.fill('dialog[data-bpm] [data-tbl-new-name]', 'Door sizes');
await page.selectOption('dialog[data-bpm] [data-tbl-new-col]', 'W');
await page.click('dialog[data-bpm] [data-tbl-make]'); await wait(250);
ok(await cc(() => !!document.querySelector('dialog[data-bpm] [data-tbl-table="Door sizes"]')), 'Make table: the grid of "Door sizes" is there');
await page.selectOption('dialog[data-bpm] [data-tbl-add-col="Door sizes"]', 'H'); await wait(250);
ok(await cc(() => document.querySelectorAll('dialog[data-bpm] [data-tbl-col^="Door sizes/"]').length) === 2, 'Add column: W and H');
const fillEnter = async (sel, v) => { await page.fill(sel, v); await page.press(sel, 'Enter'); await wait(250); };
await fillEnter('dialog[data-bpm] [data-tbl-row-name="Door sizes/Row 1"]', '900 x 2100');
await fillEnter('dialog[data-bpm] [data-tbl-new-row="Door sizes"]', '800 x 2000');
await fillEnter('dialog[data-bpm] [data-tbl-cell="Door sizes/800 x 2000/W"]', '800');
await fillEnter('dialog[data-bpm] [data-tbl-cell="Door sizes/800 x 2000/H"]', '2000');
await fillEnter('dialog[data-bpm] [data-tbl-new-row="Door sizes"]', '1200 x 2400');
await fillEnter('dialog[data-bpm] [data-tbl-cell="Door sizes/1200 x 2400/W"]', '1200');
await fillEnter('dialog[data-bpm] [data-tbl-cell="Door sizes/1200 x 2400/H"]', '2400');
await fillEnter('dialog[data-bpm] [data-tbl-new-row="Door sizes"]', 'Scrap');
ok(!/null/.test(await cc(() => document.querySelector('dialog[data-bpm]').innerText)), 'the manager shows no stray "null" text');
await shot('lk-1-grid');
await page.click('dialog[data-bpm] [data-tbl-remove-row="Door sizes/Scrap"]'); await wait(250);
ok(await cc(() => document.querySelectorAll('dialog[data-bpm] [data-tbl-row^="Door sizes/"]').length) === 3, 'Add row x4, remove one: three rows');
await fillEnter('dialog[data-bpm] [data-tbl-cell="Door sizes/1200 x 2400/W"]', '1 +* 2');
ok(await cc(() => document.querySelector('dialog[data-bpm] [data-bpm-note]')?.classList.contains('is-bad')), 'a cell that does not read is refused in words: ' + await cc(() => document.querySelector('dialog[data-bpm] [data-bpm-note]')?.textContent));
ok(await cc(() => document.querySelector('dialog[data-bpm] [data-tbl-cell="Door sizes/1200 x 2400/W"]')?.value) === '1200', 'and the cell keeps its value');
const saved = await cc(() => JSON.stringify(window.cadcraft.doc.blocks.get('DOOR').bp.tables));
ok(saved === JSON.stringify([{ name: 'Door sizes', cols: ['W', 'H'], rows: [{ name: '900 x 2100', vals: ['900', '2100'] }, { name: '800 x 2000', vals: ['800', '2000'] }, { name: '1200 x 2400', vals: ['1200', '2400'] }] }]), 'the block holds the table', saved);
await shot('lk-2-grid-refused');
await page.click('dialog[data-bpm] [data-bpm-close]'); await wait(300);

console.log('A list grip, then choose a row');
await select(0, 1000);
await type('PBLOCK');
await type('G'); await type('S'); await type('Door sizes'); await type('T'); await type('W / 2'); await type('H + 150');
ok(await cc(() => window.cadcraft.doc.blocks.get('DOOR').bp.grips?.some((g) => g.t === 'list' && g.table === 'Door sizes')), 'PBLOCK > Grip > liSt: a list grip for the table', await lastLines(3));
await type('D');
await esc(); await select(0, 1000);
let g = await grips();
const lg = g.find((x) => x.key?.startsWith('bp:') && x.shape === 'vis') || g.find((x) => x.key?.startsWith('bp:'));
ok(!!lg, 'the placed door shows its list grip', JSON.stringify(g.map((x) => [x.key, x.shape])));
if (lg) await clickAt(lg.x, lg.y);
await page.waitForSelector('[data-pb-menu]', { timeout: 8000 }).catch(() => {});
await shot('lk-3-list');
ok((await cc(() => [...document.querySelectorAll('[data-pb-menu] button')].map((b) => b.textContent.trim()).join('|'))).includes('1200 x 2400'), 'the grip lists the rows by name', await cc(() => document.querySelector('[data-pb-menu]')?.textContent));
await page.locator('[data-pb-menu] button', { hasText: '1200 x 2400' }).click(); await wait(400);
let r = (await refs()).find((x) => x.block === 'DOOR');
ok(r.vals.W === '1200' && r.vals.H === '2400', 'choosing a row: W 1200 and H 2400', JSON.stringify(r));
await zoomTo(-1500, -800, 4500, 3200);
await select(0, 1200);
await shot('lk-4-chosen');
const pf = page.locator('input[placeholder="Filter"]').first();
if (await pf.count()) { await pf.fill('Door'); await wait(500); }
await shot('lk-5-properties');
ok(/1200 x 2400/.test(await cc(() => document.body.innerText)), 'Properties shows the row that matches: 1200 x 2400');
ok(!/\bnull\b/.test(await cc(() => document.body.innerText)), 'no stray "null" text on the page');
await select(0, 1200);
await type('UNDO'); await wait(300);
r = (await refs()).find((x) => x.block === 'DOOR');
ok(!r.vals.W && !r.vals.H, 'undo takes the choice back', JSON.stringify(r));
ok(problems.length === 0, 'no page errors', problems.slice(0, 4).join(' | '));
console.log(`\nbrowser-lookup-table: ${pass} passed, ${fail} failed`);
await browser.close();
process.exit(fail ? 1 : 0);
