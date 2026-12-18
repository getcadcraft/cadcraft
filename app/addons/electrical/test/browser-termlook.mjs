#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * browser-termlook.mjs — MW.914 terminals as numbered boxes with a Type, in /lab/cadcraft.
 *   flock -w 1500 /var/lock/cmp-browser.lock tools/gpu-remote/run.sh --session mw914 --lab -- public_html/assets/apps/cadcraft/0.15.1/addons/electrical/test/browser-termlook.mjs
 */
// gpu-with: tools/gpu-remote
import fs from 'node:fs';
import { launch, labCookie, BASE } from '../../../../../../../../tools/gpu-remote/browser.mjs';

const SHOTS = 'tmp/mw914';
fs.mkdirSync(SHOTS, { recursive: true });
let pass = 0, fail = 0;
const ok = (c, m, extra = '') => { if (c) { pass++; console.log('  ok   ' + m); } else { fail++; console.log('  FAIL ' + m + (extra ? ' — ' + extra : '')); } };

const browser = await launch();
const ctx = await browser.newContext({ viewport: { width: 1440, height: 1000 }, serviceWorkers: 'block' });
const page = await ctx.newPage();
const problems = [];
page.on('console', (m) => { if (m.type() === 'error' && !/ 429 /.test(m.text())) problems.push('console: ' + m.text() + ' ' + (m.location().url || '')); });
page.on('pageerror', (e) => problems.push('pageerror: ' + e.message));

const A = '/assets/apps/cadcraft/0.15.1/addons/electrical/lib/';
const typeCmd = async (s, wait = 150) => { await page.evaluate(() => document.querySelectorAll('.nh-offer').forEach((n) => n.remove())); await page.click('[data-cmd-input]'); await page.keyboard.type(s); await page.keyboard.press('Enter'); await page.waitForTimeout(wait); };
const idle = () => page.waitForFunction(() => !window.cadcraft.engine.busy, null, { timeout: 15000 });
const shot = (n) => page.screenshot({ path: SHOTS + '/' + n + '.png' });
const terms = () => page.evaluate(async (A) => {
  const M = await import(A + 'model.js'), W = await import(A + 'wires.js');
  const m = M.scan(window.cadcraft.doc), nl = W.netlist(m, { joinTerminals: false });
  return m.devices.filter((d) => d.role === 'terminal').map((d) => ({ id: d.id, tag: d.tag, no: d.attrs.P1, type: d.attrs.TYPE || '', block: d.e.block, x: d.e.x, y: d.e.y,
    wired: d.pins.map((p) => nl.netOfPin.get(d.uid + '|' + p.tag)?.wires.length || 0).join() })).sort((a, b) => a.x - b.x);
}, A);
const select = (ids) => page.evaluate((ids) => window.cadcraft.host.setSelection(new Set(ids)), ids);
const setting = (v) => page.evaluate((v) => { const s = document.querySelector('[data-el-setting="termLook"]'); s.value = v; s.dispatchEvent(new Event('change')); }, v);
const zoom = async (cmd) => { await typeCmd('ZOOM'); await typeCmd('W'); await typeCmd(cmd[0]); await typeCmd('#' + cmd[1]); await idle(); };
async function prop(label, value) {
  const c = page.getByLabel(label, { exact: true }).first();
  await c.waitFor({ state: 'visible', timeout: 8000 });
  await c.selectOption({ label: value });
  await page.waitForTimeout(400);
}

try {
  await ctx.addCookies(labCookie());
  await ctx.addInitScript(() => { try { localStorage.setItem('cc-autofocus', 'off'); } catch { /* no storage */ } });
  const open = async () => {
    await page.goto(BASE + '/lab/cadcraft', { waitUntil: 'networkidle' });
    await page.waitForFunction(() => !!window.cadcraft?.host && !!window.ccAddons);
    await page.waitForFunction(() => window.ccAddons.list().some((a) => a.id === 'electrical' && a.state === 'active'), null, { timeout: 20000 });
    await page.waitForTimeout(400);
    await page.evaluate(() => { for (const b of document.querySelectorAll('.nh-offer button, .tour-toast button')) if (/^(No thanks|Close|Dismiss)$/i.test(b.textContent.trim()) || b.getAttribute('aria-label') === 'Close tour') b.click(); }).catch(() => {});
  };
  await open();
  await page.evaluate(() => { try { localStorage.removeItem('cc-addon:cadcraft:electrical:settings'); const k = 'cc-addons:cadcraft', s = JSON.parse(localStorage.getItem(k) || '{}'); if (s.off) delete s.off.electrical; localStorage.setItem(k, JSON.stringify(s)); } catch { /* fine */ } });
  await open();
  const ver = await page.evaluate(() => window.ccAddons.list().find((a) => a.id === 'electrical')?.manifest?.version);
  console.log('  add-on version ' + ver);

  console.log('\n== 1: look Box, five terminals on -X1');
  const words = await page.evaluate(() => { const s = document.querySelector('[data-el-setting="termLook"]'); return s && { label: s.closest('label')?.textContent, value: s.value, options: [...s.options].map((o) => o.textContent) }; });
  ok(words && /Look of new terminals/.test(words.label) && words.value === 'circle' && words.options.join() === 'Circle,Box', 'Settings has "Look of new terminals": Circle (default), Box', JSON.stringify(words));
  await setting('box');
  await typeCmd('ELSHEET'); await typeCmd('A3'); await typeCmd('Control'); await typeCmd(''); await typeCmd(''); await idle();
  for (let i = 0; i < 5; i++) { await typeCmd('ELSYMBOL'); await typeCmd('terminal'); await typeCmd(`${100 + 5 * i},150`); await typeCmd(''); await idle(); }
  let t = await terms();
  ok(t.length === 5 && t.map((x) => x.no).join() === '1,2,3,4,5' && t.every((x) => x.tag === '-X1' && x.block === 'EL_IEC_TERMINAL_BOX'), 'five box terminals 1 to 5 on -X1', JSON.stringify(t));
  await zoom(['80,130', '140,170']);
  await shot('01-five-boxes');

  console.log('\n== 2: Type of two terminals: Ground');
  await select([t[1].id, t[2].id]); await page.waitForTimeout(500);
  await prop('Terminal type', 'Ground');
  t = await terms();
  ok(t.map((x) => x.type).join() === ',Ground,Ground,,', 'Properties set Type Ground on two', JSON.stringify(t.map((x) => x.type)));
  await select([t[1].id]); await page.waitForTimeout(500);
  const picked = (label) => page.getByLabel(label, { exact: true }).first().evaluate((s) => s.options[s.selectedIndex]?.textContent);
  const shown = await picked('Terminal type'), look = await picked('Terminal look');
  ok(shown === 'Ground' && look === 'Box', 'Properties shows the Type and the look', shown + ' ' + look);
  await shot('02-properties');
  const own = page.getByLabel('Type (own words)', { exact: true }).first();
  await select([t[3].id]); await page.waitForTimeout(500);
  await own.fill('Shield'); await own.press('Enter'); await own.evaluate((n) => n.blur()).catch(() => {}); await page.waitForTimeout(400);
  t = await terms();
  ok(t[3].type === 'Shield', 'own words are taken', JSON.stringify(t.map((x) => x.type)));
  await select([]);
  const plan = await page.evaluate(async (A) => { const M = await import(A + 'model.js'), R = await import(A + 'reports.js'); const p = R.terminalPlan(M.scan(window.cadcraft.doc)); return { csv: R.toCsv(p).split('\r\n'), types: p.rows.map((r) => r.type) }; }, A);
  ok(/,Type$/.test(plan.csv[0]) && plan.types.join() === ',Ground,Ground,Shield,', 'the terminal plan lists Type', plan.csv.join(' // '));
  await typeCmd('ELREPORT'); await typeCmd('T'); await typeCmd('D'); await idle(); await page.waitForTimeout(600);
  const sheetText = await page.evaluate(() => window.cadcraft.doc.layouts.map((l) => l.name + ': ' + [...l.entities.values()].filter((e) => e.type === 'text' || e.type === 'mtext').map((e) => e.s ?? e.text).join('|')));
  ok(sheetText.some((s) => /^Terminal plan/.test(s) && /\|Type\|/.test(s) && /Ground/.test(s)), 'the plan sheet has the Type column', sheetText.filter((s) => /Terminal plan/.test(s)).join(' ').slice(0, 400));
  await typeCmd('ZOOM'); await typeCmd('E'); await idle();
  await shot('03-plan-sheet');

  console.log('\n== 3: a circle terminal with wires, switched to Box');
  await open();
  await setting('circle');
  await typeCmd('ELSHEET'); await typeCmd('A3'); await typeCmd('Control'); await typeCmd(''); await typeCmd(''); await idle();
  await typeCmd('ELSYMBOL'); await typeCmd('terminal'); await typeCmd('100,150'); await typeCmd(''); await idle();
  await typeCmd('ELWIRE'); await typeCmd('100,152.5'); await typeCmd('#100,175'); await typeCmd(''); await idle();
  await typeCmd('ELWIRE'); await typeCmd('100,147.5'); await typeCmd('#100,125'); await typeCmd(''); await idle();
  t = await terms();
  console.log('  note wires ' + JSON.stringify(await page.evaluate(async (A) => { const M = await import(A + 'model.js'); return M.scan(window.cadcraft.doc).wires.map((w) => w.pts.map((p) => [p.x, p.y])); }, A)));
  const before = t[0];
  ok(before && before.block === 'EL_IEC_TERMINAL' && before.wired === '1,1', 'a circle terminal with a wire on each side', JSON.stringify(t));
  await zoom(['80,130', '130,170']);
  await shot('04-circle');
  await select([before.id]); await page.waitForTimeout(500);
  await prop('Terminal look', 'Box');
  await prop('Terminal type', 'Fuse');
  await select([]);
  t = await terms();
  ok(t[0].block === 'EL_IEC_TERMINAL_BOX' && t[0].no === before.no && t[0].tag === before.tag && t[0].wired === '1,1' && t[0].x === before.x && t[0].y === before.y, 'now a box: number kept, wires connected', JSON.stringify(t[0]));
  await page.waitForTimeout(300);
  await shot('05-switched');
  // a three-level block in the box look
  await setting('box');
  await typeCmd('ELSYMBOL'); await typeCmd('terminal'); await typeCmd('110,160'); await typeCmd('3'); await typeCmd('110,150'); await typeCmd('110,140'); await idle();
  t = await terms();
  ok(t.filter((x) => x.block === 'EL_IEC_TERMINAL_BOX3').length === 3, 'a block of three levels: three stacked-edge boxes', JSON.stringify(t.map((x) => [x.no, x.block])));
  await zoom(['90,130', '130,175']);
  await shot('06-levels');

  console.log('\n== save as DWG, reopen');
  const rt = await page.evaluate(async (A) => {
    const [{ saveDwg }, { readDwg }, { importDwg }, { Doc }, M] = await Promise.all(['/assets/apps/cadcraft/0.15.1/dwg-save.js', '/assets/apps/cadcraft/0.15.1/dwg/read.js', '/assets/apps/cadcraft/0.15.1/dwg-import.js', '/assets/apps/cadcraft/0.15.1/doc.js', A + 'model.js'].map((f) => import(f)));
    const f = (x) => M.scan(x).devices.filter((d) => d.role === 'terminal').map((d) => [d.tag, d.attrs.P1, d.attrs.TYPE || '', d.e.block, d.meta?.look || ''].join(';')).sort().join('|');
    const d = window.cadcraft.doc, a = f(d), data = importDwg(readDwg(saveDwg(d, { version: '2018' }).bytes), { versionTag: 'x' });
    const back = new Doc(); back.load(data);
    return { a, b: f(back) };
  }, A);
  ok(rt.a === rt.b && /;Fuse;EL_IEC_TERMINAL_BOX;box/.test(rt.b) && /BOX3;box/.test(rt.b), 'DWG keeps looks and types', JSON.stringify(rt));
  ok(!problems.length, 'no console errors', problems.slice(0, 5).join(' | '));
} catch (err) {
  fail++;
  console.log('  FAIL stopped: ' + (err?.stack || err));
  await shot('99-error').catch(() => {});
  console.log('  command history: ' + (await page.$$eval('.cc-history li', (ls) => ls.slice(-8).map((l) => l.textContent)).catch(() => []).then((a) => a.join(' | '))));
} finally {
  await browser.close();
}
console.log('\n' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
