#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * browser.mjs — the Electrical add-on in /lab/cadcraft (0.4 part 2, E.11; refreshed 0.12 EC.2.2: 16 actions, 12 help topics, the shared
 * test admin of tools/frame/admin.php). Run as root under the browser lock (flock /var/lock/cadcraft-browser.lock) with root's Playwright Chromium.
 *
 *   node public_html/assets/apps/cadcraft/dev/addons/electrical/test/browser.mjs [--shots dir]
 *
 * The add-on starts from the build's addons/index.json and is listed in Settings › Add-ons; its toolbar group, More menu,
 * right-panel section and Settings fieldset are there; a sheet, a coil, a contact, wires and numbers made by typing at the
 * command line (with the cross-references live); a symbol placed from the panel; the Properties panel's Electrical section;
 * its help in the help panel; switched off and on again in Settings; no console errors.
 */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../../../../../..');
const BASE = 'https://getcadcraft.com';
const args = process.argv.slice(2);
const si = args.indexOf('--shots');
const SHOTS = si >= 0 ? args[si + 1] : null;
if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });

let pass = 0, fail = 0;
const ok = (c, m, extra = '') => { if (c) { pass++; console.log('  ok   ' + m); } else { fail++; console.log('  FAIL ' + m + (extra ? ' — ' + extra : '')); } };

// The shared test admin of tools/frame/admin.php: a session minted in-process (the admin-login throttle is never touched), disabled again at the end.
const admin = (cmd) => JSON.parse(execFileSync('sudo', ['-u', 'www-data', 'php', path.join(REPO, 'tools/frame/admin.php'), cmd], { encoding: 'utf8' }));
const SESSION = admin('session');
const down = () => { try { admin('down'); } catch { /* reported by the run */ } };

const { chromium } = await import('playwright-core');
const cacheDir = path.join(process.env.HOME || '/root', '.cache/ms-playwright');
const build = fs.readdirSync(cacheDir).filter((d) => /^chromium-\d+$/.test(d)).sort((a, b) => parseInt(b.split('-')[1]) - parseInt(a.split('-')[1]))[0];
const exe = ['chrome-linux64/chrome', 'chrome-linux/chrome'].map((s) => path.join(cacheDir, build, s)).find((p) => fs.existsSync(p));
const browser = await chromium.launch({ executablePath: exe, args: ['--no-sandbox', '--host-resolver-rules=MAP getcadcraft.com 127.0.0.1'] });
const ctx = await browser.newContext({ viewport: { width: 1440, height: 1100 }, serviceWorkers: 'block', acceptDownloads: true });
const problems = [];
const page = await ctx.newPage();
page.on('console', (m) => { if (m.type() === 'error' && !(/ 429 /.test(m.text()) && /\/api\//.test(m.location().url || ''))) problems.push('console: ' + m.text() + ' ' + (m.location().url || '')); });
page.on('pageerror', (e) => problems.push('pageerror: ' + e.message));

const typeCmd = async (s, wait = 150) => { await page.evaluate(() => document.querySelectorAll('.nh-offer').forEach((n) => n.remove())); await page.click('[data-cmd-input]'); await page.keyboard.type(s); await page.keyboard.press('Enter'); await page.waitForTimeout(wait); };
const shot = async (name) => { if (SHOTS) await page.screenshot({ path: path.join(SHOTS, name + '.png') }); };
const idle = () => page.waitForFunction(() => !window.cadcraft.engine.busy, null, { timeout: 15000 });
const scanned = () => page.evaluate(async () => {
  const M = await import('/assets/apps/cadcraft/dev/addons/electrical/lib/model.js');
  const m = M.scan(window.cadcraft.doc);
  return { sheets: m.sheets.length, devices: m.devices.map((d) => ({ sym: d.sym, tag: d.tag, place: d.place, attrs: d.attrs, id: d.id })), wires: m.wires.length, wirenos: m.wirenos.map((w) => w.value) };
});
const grid = (v) => Math.round(v / 2.5) * 2.5;
const xp = (p) => grid(20 + 39 * (p - 0.5));

async function openLab() {
  await page.goto(BASE + '/lab/cadcraft', { waitUntil: 'networkidle' });
  await page.waitForFunction(() => !!window.cadcraft?.host && !!window.ccAddons);
  await page.waitForFunction(() => window.ccAddons.list().some((a) => a.id === 'electrical' && a.state !== 'loading'), null, { timeout: 15000 }).catch(() => {});
  await page.waitForTimeout(300);
  // the first-run tour offer sits over the command line: decline it
  await page.evaluate(() => { for (const b of document.querySelectorAll('.nh-offer button, .tour-toast button')) if (/^(No thanks|Close|Dismiss)$/i.test(b.textContent.trim()) || b.getAttribute('aria-label') === 'Close tour') b.click(); }).catch(() => {});
  await page.waitForTimeout(200);
}

try {
  const ck = SESSION.cookie.split('=');
  await ctx.addCookies([{ name: ck[0], value: ck.slice(1).join('='), domain: 'getcadcraft.com', path: '/', secure: true, httpOnly: true, sameSite: 'Lax' }]);
  await ctx.addInitScript(() => { try { localStorage.setItem('cc-autofocus', 'off'); } catch { /* no storage */ } });
  await openLab();
  await page.evaluate(() => { try { localStorage.removeItem('cc-addon:cadcraft:electrical:settings'); const k = 'cc-addons:cadcraft'; const s = JSON.parse(localStorage.getItem(k) || '{}'); if (s.off) delete s.off.electrical; localStorage.setItem(k, JSON.stringify(s)); } catch { /* fine */ } });
  await openLab();

  console.log('\n== the add-on starts');
  const me = await page.evaluate(() => window.ccAddons.list().find((a) => a.id === 'electrical'));
  ok(me?.state === 'active' && me.source === 'bundled', 'Electrical is bundled and active', JSON.stringify(me && { state: me.state, source: me.source, reason: me.reason, detail: me.detail }));
  const ui = await page.evaluate(() => ({
    group: !!document.querySelector('[data-addon-group="electrical:electrical"]'),
    tools: [...document.querySelectorAll('[data-addon-group="electrical:electrical"] [data-addon-tool]')].map((b) => b.textContent.trim()),
    menu: [...document.querySelectorAll('[data-addon-group="electrical:electrical"] [data-addon-item]')].length,
    panel: !!document.querySelector('[data-addon-section="electrical:electrical"] [data-el-symbol]'),
    settings: !!document.querySelector('[data-addon-settings="electrical:electrical"] [data-el-setting="std"]'),
    rows: new Set([...document.querySelectorAll('[data-cadcraft] > [role="toolbar"] > [role="group"], [data-cadcraft] > [role="toolbar"] > [data-addon-group]')].map((g) => Math.round(g.getBoundingClientRect().top))).size,
  }));
  // the shell's toolbar is three rows at 1440 px today (it was two in 0.4): the add-on's claim is only that it adds no group of its own by default
  console.log('  note the toolbar is ' + ui.rows + ' rows at 1440 px with the add-on bundled');
  ok(!ui.group, 'no toolbar group by default', JSON.stringify(ui));
  ok(ui.panel && await page.evaluate(() => document.querySelectorAll('[data-addon-section="electrical:electrical"] [data-el-cmd]').length) === 19, 'the right panel has the Electrical section: every action and the symbols');
  ok(ui.settings, 'Settings › CadCraft has the Electrical fieldset');
  await page.evaluate(() => { const s = document.querySelector('[data-el-setting="toolbar"]'); s.value = 'true'; s.dispatchEvent(new Event('change')); });
  await page.waitForTimeout(200);
  const tb = await page.evaluate(() => ({ tools: [...document.querySelectorAll('[data-addon-group="electrical:electrical"] [data-addon-tool]')].map((b) => b.textContent.trim()), menu: document.querySelectorAll('[data-addon-group="electrical:electrical"] [data-addon-item]').length }));
  ok(tb.tools.length === 4 && tb.menu === 15, 'switched on in Settings: the group with four tools and a More menu', JSON.stringify(tb));
  await page.evaluate(() => { const s = document.querySelector('[data-el-setting="toolbar"]'); s.value = 'false'; s.dispatchEvent(new Event('change')); });
  await page.waitForTimeout(200);
  ok(await page.evaluate(() => !document.querySelector('[data-addon-group="electrical:electrical"]')), 'and off again');
  const help = await page.evaluate(async () => { await window.cadcraftHelp?.load?.(); return (window.cadcraftHelp?.topics?.() || []).filter((t) => t.scope === 'addon:electrical').map((t) => t.slug); });
  ok(help.length === 12 && help.includes('electrical-start') && help.includes('electrical-import-symbols'), 'its help is in the help panel', JSON.stringify(help));

  console.log('\n== a schematic from the command line');
  await typeCmd('ELSHEET'); await typeCmd('A3'); await typeCmd('Control');
  await idle();
  let m = await scanned();
  ok(m.sheets === 1 && await page.evaluate(() => !window.cadcraft.doc.inModel), 'ELSHEET adds a sheet and opens it');
  await typeCmd('ELSYMBOL'); await typeCmd('coil'); await typeCmd(`${xp(2)},150`); await idle();
  await typeCmd('ELSYMBOL'); await typeCmd('contact.no'); await typeCmd(`${xp(6)},200`); await typeCmd('-K102'); await idle();
  m = await scanned();
  const coil = m.devices.find((d) => d.sym === 'coil'), contact = m.devices.find((d) => d.sym === 'contact.no');
  ok(coil?.tag === '-K102' && contact?.tag === '-K102', 'coil tagged from its path; the contact takes its tag', JSON.stringify([coil?.tag, contact?.tag]));
  ok(coil?.attrs.XREF1 === 'NO 13-14 /1.6' && contact?.attrs.XREF === '/1.2', 'cross-references at once', JSON.stringify([coil?.attrs.XREF1, contact?.attrs.XREF]));
  // a point after the first is relative to the last one unless it starts with # (dynamic input, 0.11): the test's points are absolute
  await typeCmd('ELWIRE'); await typeCmd(`${xp(2)},250`); await typeCmd(`#${xp(2)},155`); await idle();
  await typeCmd('ELWIRE'); await typeCmd(`${xp(2)},145`); await typeCmd(`#${xp(2)},60`); await typeCmd(''); await idle();
  await typeCmd('ELNUMBER'); await typeCmd(''); await idle();
  m = await scanned();
  ok(m.wires === 2 && m.wirenos.length === 2 && m.wirenos.every((v) => /^1\.2\.\d$/.test(v)), 'two wires, two numbers on path 2', JSON.stringify(m.wirenos));
  // the panel places a symbol
  await page.click('[data-addon-section="electrical:electrical"] details:nth-of-type(7) > summary').catch(() => {});
  await page.evaluate(() => { for (const d of document.querySelectorAll('[data-addon-section="electrical:electrical"] details')) d.open = true; });
  await page.$eval('[data-el-symbol="lamp"]', (n) => n.click());   // the section may sit in a right-panel tab that is not showing
  await page.waitForTimeout(200);
  await typeCmd(`${xp(4)},150`); await idle();
  m = await scanned();
  ok(m.devices.some((d) => d.sym === 'lamp' && d.tag === '-P104'), 'a symbol from the panel', JSON.stringify(m.devices.map((d) => d.sym + d.tag)));
  await page.evaluate(() => window.cadcraft.host.zoomExtents());
  await page.waitForTimeout(300);
  await shot('01-schematic');

  console.log('\n== Properties');
  await page.evaluate((id) => window.cadcraft.host.setSelection(new Set([id])), coil.id);
  await page.waitForTimeout(500);
  const props = await page.evaluate(() => {
    const t = document.body.innerText;
    return { has: /Designation/.test(t) && /Contacts at/.test(t), text: (t.match(/Electrical[\s\S]{0,300}/) || [''])[0].slice(0, 300) };
  });
  ok(props.has, 'the Properties panel shows the Electrical section for the coil', props.text.replace(/\s+/g, ' '));
  await shot('02-properties');
  await page.evaluate(() => window.cadcraft.host.setSelection(new Set()));

  console.log('\n== ELCHECK and a list');
  await typeCmd('ELCHECK'); await page.waitForTimeout(300);
  const hist = await page.$$eval('.cc-history li', (ls) => ls.map((l) => l.textContent));
  ok(hist.some((l) => /errors, \d+ warnings|No problems found/.test(l)), 'ELCHECK reports', hist.slice(-4).join(' | '));
  await page.keyboard.press('Escape'); await idle();
  await typeCmd('ELREPORT'); await typeCmd('P'); await typeCmd('D'); await idle();
  ok(await page.evaluate(() => window.cadcraft.doc.layouts.some((l) => l.name === 'Parts list')), 'the parts list on a sheet');
  await page.waitForTimeout(300);
  await shot('03-parts-list');

  console.log('\n== MW.48 External, Second drawing, Poles');
  const checkHist = async () => { const n0 = await page.$$eval('.cc-history li', (ls) => ls.length); await typeCmd('ELCHECK'); await page.waitForTimeout(300); const h = (await page.$$eval('.cc-history li', (ls) => ls.map((l) => l.textContent))).slice(n0); await page.keyboard.press('Escape'); await idle(); return h; };
  const tickInProperties = async (id, label) => {
    await page.evaluate((i) => window.cadcraft.host.setSelection(new Set([i])), id);
    await page.waitForTimeout(500);
    const clicked = await page.evaluate((lab) => {
      for (const l of document.querySelectorAll('label[for]')) if (l.textContent.trim().startsWith(lab)) { const c = document.getElementById(l.htmlFor); if (c && c.type === 'checkbox') { c.click(); return true; } }
      return false;
    }, label);
    await page.waitForTimeout(400);
    return clicked;
  };
  await typeCmd('ELSYMBOL'); await typeCmd('contact.no'); await typeCmd(`${xp(8)},200`); await typeCmd('-K9'); await idle();
  m = await scanned();
  const k9 = m.devices.find((d) => d.tag === '-K9');
  let hh = await checkHist();
  ok(hh.some((l) => /-K9 have no coil|Contacts of =?[^ ]*-K9 have no coil/.test(l)), '1: ELCHECK reports the contact -K9 with no coil', hh.slice(-6).join(' | '));
  const ext = await tickInProperties(k9.id, 'External');
  ok(ext, '1: Properties has the External tick (and it was ticked)');
  await typeCmd('ELUPDATE'); await idle();
  hh = await checkHist();
  m = await scanned();
  ok(!hh.some((l) => /-K9 have no coil/.test(l)) && m.devices.find((d) => d.tag === '-K9').attrs.XREF === 'External', '1: the no-coil finding is gone and the cross-reference reads External', JSON.stringify(m.devices.find((d) => d.tag === '-K9').attrs.XREF));
  // 2/3: breaker -Q1 in full, then a second drawing, and a second drawing of -Q7 with no full one
  await typeCmd('ELSYMBOL'); await typeCmd('breaker.3p'); await typeCmd(`${xp(9)},200`); await idle();
  m = await scanned();
  const q1 = m.devices.find((d) => d.sym === 'breaker.3p');
  await page.evaluate(({ id }) => { const d = window.cadcraft.doc; const sp = d.layouts.find((l) => l.entities.has(id)).entities; d.change('t', () => d.update(id, { ...sp.get(id), attrs: { ...sp.get(id).attrs, TAG: '-Q1', MFR: 'Acme', PART: 'B-16' } }, sp)); }, q1);
  await typeCmd('ELSYMBOL'); await typeCmd('breaker.3p'); await typeCmd(`${xp(9)},100`); await idle();
  m = await scanned();
  const q2 = m.devices.find((d) => d.sym === 'breaker.3p' && d.id !== q1.id);
  await page.evaluate(({ id }) => { const d = window.cadcraft.doc; const sp = d.layouts.find((l) => l.entities.has(id)).entities; d.change('t', () => d.update(id, { ...sp.get(id), attrs: { ...sp.get(id).attrs, TAG: '-Q1', MFR: 'Acme', PART: 'B-16' } }, sp)); }, q2);
  ok(await tickInProperties(q2.id, 'Second drawing'), '2: Properties has the Second drawing tick (and it was ticked)');
  await typeCmd('ELUPDATE'); await idle();
  hh = await checkHist();
  const parts = await page.evaluate(async () => { const M = await import('/assets/apps/cadcraft/dev/addons/electrical/lib/model.js'); const R = await import('/assets/apps/cadcraft/dev/addons/electrical/lib/reports.js'); return R.partsList(M.scan(window.cadcraft.doc)).rows.filter((r) => r.part === 'B-16').map((r) => r.qty + ' ' + r.tags); });
  ok(parts.length === 1 && /^1 -Q1$/.test(parts[0]) && !hh.some((l) => /Q1.*(used twice|same designation)/i.test(l) && /-Q1/.test(l)), '2: the parts list has one -Q1 and no duplicate-tag finding', JSON.stringify(parts) + ' ' + hh.slice(-5).join(' | '));
  await typeCmd('ELSYMBOL'); await typeCmd('breaker.3p'); await typeCmd(`${xp(10)},60`); await idle();
  m = await scanned();
  const q7 = m.devices.find((d) => d.sym === 'breaker.3p' && d.id !== q1.id && d.id !== q2.id);
  await page.evaluate(({ id }) => { const d = window.cadcraft.doc; const sp = d.layouts.find((l) => l.entities.has(id)).entities; d.change('t', () => d.update(id, { ...sp.get(id), attrs: { ...sp.get(id).attrs, TAG: '-Q7', REP: '1' } }, sp)); }, q7);
  hh = await checkHist();
  ok(hh.some((l) => /Second drawing of .*-Q7 has no full drawing/.test(l)), '3: ELCHECK warns the second drawing -Q7 has no full drawing', hh.slice(-6).join(' | '));
  // 4: poles on a coil
  await typeCmd('ELSYMBOL'); await typeCmd('coil'); await typeCmd(`${xp(5)},100`); await idle();
  m = await scanned();
  const pc = m.devices.filter((d) => d.sym === 'coil').pop();
  await page.evaluate((id) => window.cadcraft.host.setSelection(new Set([id])), pc.id);
  await page.waitForTimeout(500);
  const polesId = await page.evaluate((lab) => { for (const l of document.querySelectorAll('label[for]')) if (l.textContent.trim().startsWith(lab)) return l.htmlFor; return null; }, 'Poles');
  let polesSet = false;
  if (polesId) { await page.click('#' + polesId); await page.fill('#' + polesId, '3'); await page.keyboard.press('Enter'); polesSet = true; }
  await page.waitForTimeout(400);
  await typeCmd('ELUPDATE'); await idle();
  m = await scanned();
  const pa = m.devices.find((d) => d.id === pc.id).attrs;
  ok(polesSet && pa.POLES === '3' && pa.PMARK === '///', '4: Poles 3 in Properties gives the number and three strokes', JSON.stringify([polesSet, pa.POLES, pa.PMARK]));
  await page.evaluate(({ id }) => { const d = window.cadcraft.doc; const sp = d.layouts.find((l) => l.entities.has(id)); d.setSpace(sp.name); const e = sp.entities.get(id); window.cadcraft.host.zoomWindow({ x: e.x - 25, y: e.y - 12 }, { x: e.x + 25, y: e.y + 18 }); }, pc);
  await page.waitForTimeout(500);
  await shot('05-poles');
  const pdfCmd = await page.evaluate(() => typeof window.cadcraft?.doc?.toDxf === 'function');
  await page.evaluate(() => window.cadcraft.host.setSelection(new Set()));

  console.log('\n== MW.58 a potential continues on another sheet');
  const state = () => page.evaluate(async () => {
    const A = '/assets/apps/cadcraft/dev/addons/electrical/lib/';
    const M = await import(A + 'model.js'), W = await import(A + 'wires.js'), C = await import(A + 'checks.js'), R = await import(A + 'reports.js');
    const m = M.scan(window.cadcraft.doc), nl = W.netlist(m);
    const f = C.runChecks(window.cadcraft.doc, m);
    return { nets: nl.nets.length, links: m.links.map((l) => ({ name: l.name, to: String(l.attrs.TO || ''), place: l.place, id: l.id, rot: l.e.rot })), wirenos: m.wirenos.map((w) => w.value + '@' + w.sheet.number),
      findings: f.map((x) => x.code), msgs: f.map((x) => x.message), plan: R.terminalPlan(m).rows.map((r) => [r.top, r.bottom, r.wire].join('|')) };
  });
  const goSheet = (title) => page.evaluate(async (ti) => { const M = await import('/assets/apps/cadcraft/dev/addons/electrical/lib/model.js'); const sh = M.scan(window.cadcraft.doc).sheets.find((x) => x.title === ti); window.cadcraft.doc.setSpace(sh.space.name); return sh.space.name; }, title);
  await typeCmd('ELSHEET'); await typeCmd('A3'); await typeCmd('Link one'); await idle();
  await typeCmd('ELSYMBOL'); await typeCmd('fuse'); await typeCmd('100,150'); await typeCmd('-F1'); await idle();
  await typeCmd('ELWIRE'); await typeCmd('100,145'); await typeCmd('#100,100'); await typeCmd('#380,100'); await typeCmd(''); await idle();
  await typeCmd('ELSHEET'); await typeCmd('A3'); await typeCmd('Link two'); await idle();
  await typeCmd('ELSYMBOL'); await typeCmd('coil'); await typeCmd('200,150'); await typeCmd('-K77'); await idle();
  await typeCmd('ELWIRE'); await typeCmd('30,100'); await typeCmd('#200,100'); await typeCmd('#200,145'); await idle();
  let st = await state();
  hh = await checkHist();
  ok(hh.filter((l) => /connected to nothing|not connected|open/i.test(l)).length >= 2, '1: ELCHECK reports the two open ends', hh.slice(-8).join(' | '));
  const nets0 = st.nets;
  await goSheet('Link one'); await typeCmd('ELLINK'); await typeCmd('380,100'); await typeCmd('L1'); await idle();
  await goSheet('Link two'); await typeCmd('ELLINK'); await typeCmd('30,100'); await typeCmd('L1'); await idle();
  await typeCmd('ELUPDATE'); await idle();
  st = await state();
  ok(st.links.length === 2 && st.nets === nets0 - 1, '2: two arrows named L1, one net fewer', JSON.stringify([nets0, st.nets, st.links.length]));
  ok(st.links.length === 2 && st.links[0].to === st.links[1].place && st.links[1].to === st.links[0].place && st.links[0].place !== st.links[1].place, '2: each arrow shows the other sheet and path', JSON.stringify(st.links.map((l) => [l.place, l.to])));
  ok(Math.abs(Math.cos(st.links.find((l) => /\.1$/.test(l.place)).rot) + 1) < 1e-6 && Math.abs(Math.cos(st.links.find((l) => /\.10$/.test(l.place)).rot) - 1) < 1e-6, '2: each arrow turns away from its wire (left at the left edge, right at the right edge)', JSON.stringify(st.links.map((l) => l.rot)));
  hh = await checkHist();
  ok(!hh.some((l) => /connected to nothing/i.test(l) && /Link/.test(l)) && !st.findings.some((c) => c.startsWith('link-')), '2: the open ends and link findings are gone', st.findings.join(','));
  await typeCmd('ELNUMBER'); await typeCmd(''); await idle();
  st = await state();
  const byNo = new Map(); for (const w of st.wirenos) { const [v, sh] = w.split('@'); if (!byNo.has(v)) byNo.set(v, new Set()); byNo.get(v).add(sh); }
  ok([...byNo.values()].some((sh) => sh.size === 2), '3: one wire number on both sheets', JSON.stringify(st.wirenos));
  await shot('06-link-sheet-two');
  // 4: rename one arrow to L2 through its attribute, then back
  const l2 = st.links.find((l) => /\.1$/.test(l.place));
  await page.evaluate(({ id }) => { const d = window.cadcraft.doc; const sp = d.layouts.find((l) => l.entities.has(id)).entities; d.change('t', () => d.update(id, { ...sp.get(id), attrs: { ...sp.get(id).attrs, NAME: 'L2' } }, sp)); }, l2);
  st = await state();
  ok(st.findings.filter((c) => c === 'link-alone').length === 2, '4: renamed to L2: link-alone twice', st.findings.join(','));
  hh = await checkHist();
  ok(hh.filter((l) => /Continuation arrow L[12] has no other arrow/.test(l)).length === 2, '4: ELCHECK lists both in the history', hh.slice(-6).join(' | '));
  await typeCmd('ELCHECK'); await page.waitForTimeout(300);
  const firstIdx = await page.$$eval('.cc-history li', (ls) => ls.map((l) => l.textContent).filter((t) => /Continuation arrow/.test(t))[0] || '');
  await page.keyboard.type('1'); await page.keyboard.press('Enter'); await page.waitForTimeout(500);
  const sel = await page.evaluate(() => (window.cadcraft.host.getSelection?.() || window.cadcraft.host.selection || new Set()).size ?? 0).catch(() => -1);
  console.log('  note ELCHECK zoom: first finding line "' + firstIdx.slice(0, 80) + '", selection size ' + sel);
  await page.keyboard.press('Escape'); await idle();
  await page.evaluate(({ id }) => { const d = window.cadcraft.doc; const sp = d.layouts.find((l) => l.entities.has(id)).entities; d.change('t', () => d.update(id, { ...sp.get(id), attrs: { ...sp.get(id).attrs, NAME: 'L1' } }, sp)); }, l2);
  await typeCmd('ELUPDATE'); await idle();
  st = await state();
  ok(!st.findings.some((c) => c.startsWith('link-')) && st.nets === nets0 - 1, '4: back to L1: joined again', st.findings.join(','));
  // undo and redo: the rename back to L1 (ELUPDATE had nothing left to change, so it left no step)
  await page.evaluate(() => window.cadcraft.doc.undo());
  st = await state();
  ok(st.findings.filter((c) => c === 'link-alone').length === 2 && st.nets === nets0, '7: undo: the potential is two again', JSON.stringify([st.nets, nets0, st.findings.join(',')]));
  await page.evaluate(() => window.cadcraft.doc.redo());
  st = await state();
  ok(!st.findings.some((c) => c.startsWith('link-')) && st.nets === nets0 - 1 && st.links.length === 2, '7: redo: joined again', JSON.stringify([st.nets, st.links.length]));
  await goSheet('Link two');
  await shot('07-link-joined');

  console.log('\n== MW.59 protective conductors');
  const pst = () => page.evaluate(async () => {
    const A = '/assets/apps/cadcraft/dev/addons/electrical/lib/';
    const M = await import(A + 'model.js'), P = await import(A + 'protective.js');
    const m = M.scan(window.cadcraft.doc);
    const nl = (await import(A + 'wires.js')).netlist(m);
    const ps = P.settingsOf(m, { get: (e) => { try { return e && e.xd ? window.ccAddons.api?.('electrical')?.data?.get(e) : null; } catch { return null; } } });
    const mine = m.wires.filter((w) => w.sheet.title === 'Protect');
    return { lts: mine.map((w) => String(w.e.lt || '')), n: mine.length };
  });
  await typeCmd('ELSHEET'); await typeCmd('A3'); await typeCmd('Protect'); await idle();
  await typeCmd('ELSYMBOL'); await typeCmd('earth'); await typeCmd('200,60'); await idle();
  await typeCmd('ELSYMBOL'); await typeCmd('motor.3ph'); await typeCmd('200,140'); await idle();
  const pins = await page.evaluate(async () => {
    const M = await import('/assets/apps/cadcraft/dev/addons/electrical/lib/model.js');
    const m = M.scan(window.cadcraft.doc);
    const e = m.devices.find((d) => d.role === 'earth'), mo = m.devices.find((d) => d.sym === 'motor.3ph');
    return { e: e.pins[0], m: mo.pins.map((p) => ({ x: p.x, y: p.y, label: p.label })) };
  });
  const pt = (p) => `#${p.x},${p.y}`;
  await typeCmd('ELWIRE'); await typeCmd(`${pins.m[0].x},${pins.m[0].y}`); await typeCmd(`#${pins.m[0].x},100`); await typeCmd(pt(pins.e)); await idle();   // ends by itself on the earth pin
  await typeCmd('ELWIRE'); await typeCmd(`${pins.m[1].x},${pins.m[1].y}`); await typeCmd(`#${pins.m[1].x},200`); await typeCmd(''); await idle();
  await typeCmd('ELWIRE'); await typeCmd(`${pins.m[2].x},${pins.m[2].y}`); await typeCmd(`#${pins.m[2].x},200`); await typeCmd(''); await idle();
  let ps = await pst();
  ok(ps.n === 3 && ps.lts.every((x) => x === ''), '1: before Update: three wires, all ByLayer', JSON.stringify(ps));
  await typeCmd('ELUPDATE'); await idle();
  ps = await pst();
  const last = await page.$$eval('.cc-history li', (ls) => ls.slice(-3).map((l) => l.textContent).join(' | '));
  ok(ps.lts.filter((x) => x === 'DASHDOT').length === 1 && ps.lts.filter((x) => x === '').length === 2, '1: earth wire (its pieces) dash-dot, the two others unchanged', JSON.stringify(ps) + ' ' + last);
  ok(/Protective line types: \d+ wires changed/.test(last), '1: the command line says how many changed', last);
  // 6: plot — the display list for the sheet draws the earth wire as dashes; save as DXF keeps the types
  const plot = await page.evaluate(async () => {
    const P = await import('/assets/apps/cadcraft/dev/plot.js');
    const d = window.cadcraft.doc;
    const sheet = P.layoutSheet(d, d.layout);
    const list = P.displayList(d, sheet, {});
    const svg = P.toSvg(list, {});
    const pdf = await P.toPdf(list, {});
    const bytes = pdf.bytes || pdf;
    const txt = new TextDecoder('latin1').decode(bytes instanceof Uint8Array ? bytes : new Uint8Array(await new Blob([bytes]).arrayBuffer()));
    return { svgLen: svg.length, pdfHead: txt.slice(0, 5), pdfLen: txt.length };
  });
  console.log('  note plot: ' + JSON.stringify(plot));
  ok(plot.pdfHead === '%PDF-' && plot.pdfLen > 1000, '6: the sheet makes a PDF', JSON.stringify(plot));
  await shot('07-protective');
  // 3: delete the earth symbol
  await page.evaluate(async () => {
    const M = await import('/assets/apps/cadcraft/dev/addons/electrical/lib/model.js');
    const d = window.cadcraft.doc, m = M.scan(d), e = m.devices.find((x) => x.role === 'earth');
    d.change('del', () => d.remove(e.id, e.space.map));
  });
  await typeCmd('ELUPDATE'); await idle();
  ps = await pst();
  ok(ps.lts.every((x) => x === ''), '3: earth symbol deleted, Update: the wire is continuous again', JSON.stringify(ps));
  // undo of ELUPDATE: the earth is gone, so there is nothing to undo; restore through undo of the delete + update
  await page.evaluate(() => window.cadcraft.doc.undo());   // the Update's step
  ps = await pst();
  ok(ps.lts.filter((x) => x === 'DASHDOT').length === 1, '7: undo of that Update restores the line types', JSON.stringify(ps));

  console.log('\n== MW.60 function text, bridges, terminal plan by strip');
  const A60 = '/assets/apps/cadcraft/dev/addons/electrical/lib/';
  const plan60 = () => page.evaluate(async (A) => { const M = await import(A + 'model.js'), R = await import(A + 'reports.js'), C = await import(A + 'checks.js'), W = await import(A + 'wires.js'); const m = M.scan(window.cadcraft.doc); const p = R.terminalPlan(m);
    return { rows: p.rows.map((r) => [r.strip.replace(/^.*(?=-X)/, ''), r.no, r.wire, r.function, r.bridge].join('|')), csv: R.toCsv(p).split('\r\n').slice(0, 12), codes: C.runChecks(window.cadcraft.doc, m).map((x) => x.code), msgs: C.runChecks(window.cadcraft.doc, m).map((x) => x.message), nets: W.netlist(m).nets.length }; }, A60);
  const fillProp = async (id, label, value) => {
    await page.evaluate((i) => window.cadcraft.host.setSelection(new Set([i])), id);
    await page.waitForTimeout(500);
    const fid = await page.evaluate((lab) => { for (const l of document.querySelectorAll('label[for]')) if (l.textContent.trim() === lab) return l.htmlFor; return null; }, label);
    if (!fid) return false;
    await page.click('#' + fid); await page.fill('#' + fid, value); await page.keyboard.press('Enter'); await page.waitForTimeout(400);
    return true;
  };
  await typeCmd('ELSHEET'); await typeCmd('A3'); await typeCmd('Strips'); await idle();
  await typeCmd('ELSYMBOL'); await typeCmd('contact.no'); await typeCmd(`${xp(1)},220`); await typeCmd('-K60'); await idle();
  for (let n = 1; n <= 7; n++) { await typeCmd('ELSYMBOL'); await typeCmd('terminal'); await typeCmd(`${xp(n)},140`); await idle(); }
  m = await scanned();
  const k60 = m.devices.find((d) => d.tag === '-K60');
  const terms60 = m.devices.filter((d) => d.sym === 'terminal');
  ok(terms60.length === 7, 'seven terminals placed from the command line', String(terms60.length));
  // 1: a three-line function text on the contactor, in Properties
  const f1 = await fillProp(k60.id, 'Function text', 'Motor contactor'), f2 = await fillProp(k60.id, 'Function text, line 2', 'line two'), f3 = await fillProp(k60.id, 'Function text, line 3', 'line three');
  await typeCmd('ELUPDATE'); await idle();
  m = await scanned();
  const ka = m.devices.find((d) => d.id === k60.id).attrs;
  ok(f1 && f2 && f3 && ka.DESC === 'Motor contactor' && ka.DESC2 === 'line two' && ka.DESC3 === 'line three', '1: Properties has three function text lines and they are kept', JSON.stringify([f1, f2, f3, ka.DESC, ka.DESC2, ka.DESC3]));
  const blk60 = await page.evaluate((id) => { const d = window.cadcraft.doc; const sp = d.layouts.find((l) => l.entities.has(id)).entities; const e = sp.get(id); return { defs: d.blocks.get(e.block).attdefs.map((a) => a.tag) }; }, k60.id);
  ok(['DESC2', 'DESC3', 'DESC4'].every((k) => blk60.defs.includes(k)), '1: the block gained the line attributes', blk60.defs.join());
  const plot60 = await page.evaluate(async () => {
    const P = await import('/assets/apps/cadcraft/dev/plot.js'); const d = window.cadcraft.doc;
    const list = P.displayList(d, P.layoutSheet(d, d.layout), {}); const j = JSON.stringify(list);
    return { two: j.includes('line two'), three: j.includes('line three'), motor: j.includes('Motor contactor') };
  });
  ok(plot60.two && plot60.three && plot60.motor, '1: the three lines are in the sheet\'s plot list', JSON.stringify(plot60));
  await page.evaluate(() => window.cadcraft.host.zoomExtents()); await page.waitForTimeout(300);
  await shot('06-function-text');
  // number the terminals: strip -X1 and 1..7 in placing order
  m = await scanned();
  const t60 = m.devices.filter((d) => d.sym === 'terminal').sort((a, b) => Number(a.attrs.P1) - Number(b.attrs.P1));
  ok(t60.length === 7 && t60.every((d, i) => d.attrs.P1 === String(i + 1) && /^-X/.test(d.tag)), 'the terminals are numbered 1 to 7 of one strip as they are placed', JSON.stringify(t60.map((d) => d.tag + ':' + d.attrs.P1)));
  // 2: ELFUNCTEXT over paths 3 to 5; terminal 4 keeps its own text
  await typeCmd('ELFUNCTEXT'); await typeCmd('Emergency stop|door switch'); await typeCmd(`${20 + 39 * 2 + 2},250`); await typeCmd(`#${20 + 39 * 5 - 2},250`); await idle();
  const own = await fillProp(t60[3].id, 'Function text', 'Own text');
  let p60 = await plan60();
  const row = (n) => p60.rows.find((r) => r.split('|')[1] === String(n)) || '';
  ok(row(3).split('|')[3] === 'Emergency stop / door switch' && row(5).split('|')[3] === 'Emergency stop / door switch' && row(6).split('|')[3] === '' && row(1).split('|')[3] === '', '2: terminals in paths 3 to 5 show the text, others do not', JSON.stringify(p60.rows));
  ok(own && row(4).split('|')[3] === 'Own text', '2: terminal 4 with its own text keeps it', row(4));
  // 3: tick Bridged on 5 and 6
  const net0 = p60.nets;
  const b5 = await tickInProperties(t60[4].id, 'Bridged to the next'), b6 = await tickInProperties(t60[5].id, 'Bridged to the next');
  await typeCmd('ELUPDATE'); await idle();
  p60 = await plan60();
  ok(b5 && b6 && [5, 6, 7].map((n) => row(n).split('|')[4]).join() === 'start,through,end', '3: Bridge column says start, through, end on 5, 6, 7', JSON.stringify(p60.rows));
  ok(!p60.codes.includes('bridge-end'), '3: no bridge-end finding', p60.codes.join());
  const tm = (await scanned()).devices.filter((d) => d.sym === 'terminal');
  ok(tm.filter((d) => d.attrs.BMARK === ']').length === 2, '3: the bridge mark is on the two ticked terminals', JSON.stringify(tm.map((d) => d.attrs.BMARK)));
  // 4: tick the last terminal
  await tickInProperties(t60[6].id, 'Bridged to the next'); await page.waitForTimeout(300);
  p60 = await plan60();
  ok(p60.codes.filter((c) => c === 'bridge-end').length === 1 && p60.msgs.some((x) => /last of its strip/.test(x)), '4: bridge-end on the last terminal', p60.msgs.filter((x) => /bridg/i.test(x)).join(' | '));
  await tickInProperties(t60[6].id, 'Bridged to the next'); await page.waitForTimeout(300);
  // 7: undo and redo of the tick; DWG round trip in the page
  const brOf = () => page.evaluate(async (A) => { const M = await import(A + 'model.js'); return M.scan(window.cadcraft.doc).devices.filter((d) => d.sym === 'terminal').map((d) => (d.attrs.BRIDGE || '') + (d.attrs.BMARK || '')).join(','); }, A60);
  await tickInProperties(t60[1].id, 'Bridged to the next'); await page.waitForTimeout(300);
  const on = await brOf();
  await page.evaluate(() => window.cadcraft.doc.undo()); await page.waitForTimeout(200);
  const undone = await brOf();
  await page.evaluate(() => window.cadcraft.doc.redo()); await page.waitForTimeout(200);
  const redone = await brOf();
  ok(on !== undone && redone === on, '7: undo takes the tick back, redo restores it', JSON.stringify([on, undone, redone]));
  // 5: the plan as sheets: one per strip, plus a second strip so there are two
  await typeCmd('ELSYMBOL'); await typeCmd('terminal'); await typeCmd(`${xp(9)},140`); await idle();
  await page.evaluate(async () => { const M = await import('/assets/apps/cadcraft/dev/addons/electrical/lib/model.js'); const d = window.cadcraft.doc, m = M.scan(d); const x = m.devices.filter((e) => e.sym === 'terminal').find((e) => e.attrs.P1 === '8'); if (x) d.change('x2', () => d.update(x.id, { ...x.e, attrs: { ...x.e.attrs, TAG: '-X2', P1: '1' } }, x.space.map)); });
  const before = await page.evaluate(() => window.cadcraft.doc.layouts.length);
  await typeCmd('ELREPORT'); await typeCmd('T'); await typeCmd('D'); await idle();
  const lay = await page.evaluate(() => window.cadcraft.doc.layouts.map((l) => l.name));
  ok(lay.slice(before).length === 2 && lay.slice(before).some((x) => /^Terminal plan .*-X1$/.test(x)) && lay.slice(before).some((x) => /^Terminal plan .*-X2$/.test(x)), '5: -X1 and -X2 each start a sheet titled with the strip', lay.slice(before).join(' | '));
  await page.waitForTimeout(300);
  await shot('07-terminal-plan-strip');
  // 6: CSV words
  ok(/Function,Bridge$/.test(p60.csv[0]) && p60.csv.some((l) => /,start$/.test(l)) && p60.csv.some((l) => /,through$/.test(l)) && p60.csv.some((l) => /,end$/.test(l)), '6: the CSV has Function and Bridge, bridge as words', p60.csv.slice(0, 8).join(' // '));
  const rt = await page.evaluate(async (A) => {
    const { saveDwg } = await import('/assets/apps/cadcraft/dev/dwg-save.js'), { importDwg } = await import('/assets/apps/cadcraft/dev/dwg-import.js'), { readDwg } = await import('/assets/apps/cadcraft/dev/dwg/read.js'), { Doc } = await import('/assets/apps/cadcraft/dev/doc.js'), M = await import(A + 'model.js');
    const d = window.cadcraft.doc, bytes = saveDwg(d, { version: '2018' }).bytes, back = new Doc(); back.load(importDwg(readDwg(bytes), { versionTag: 'x' }));
    const f = (x) => { const m = M.scan(x); return m.devices.map((e) => [e.tag, e.attrs.P1 || '', e.attrs.DESC || '', e.attrs.DESC2 || '', e.attrs.DESC3 || '', e.attrs.BRIDGE || ''].join(';')).sort().join('|') + '#' + m.functexts.map((g) => g.lines.join('/') + '@' + g.span).join('|'); };
    return { a: f(d), b: f(back), len: bytes.length };
  }, A60);
  ok(rt.a === rt.b && /Emergency stop\/door switch@3,5/.test(rt.b) && /line three/.test(rt.b), '7: saved as DWG and reopened, the texts and bridges are kept', JSON.stringify(rt).slice(0, 400));

  console.log('\n== MW.40 cross-reference list, potential overview, one workbook');
  const R40 = async (fn) => page.evaluate(async ([name]) => { const A = '/assets/apps/cadcraft/dev/addons/electrical/lib/'; const M = await import(A + 'model.js'), R = await import(A + 'reports.js'); return R[name](M.scan(window.cadcraft.doc)).rows; }, [fn]);
  const names40 = () => page.evaluate(() => window.cadcraft.doc.layouts.map((l) => l.name));
  const get40 = async (cmds) => { const dl = page.waitForEvent('download', { timeout: 15000 }); for (const c of cmds) await typeCmd(c); const d = await dl; return { name: d.suggestedFilename(), path: await d.path() }; };
  // 1: the cross-reference list on sheets: a row for every contact, both places
  await typeCmd('ELUPDATE'); await idle();
  const x0 = await R40('xrefList');
  const contacts0 = await page.evaluate(async () => { const M = await import('/assets/apps/cadcraft/dev/addons/electrical/lib/model.js'); return M.scan(window.cadcraft.doc).devices.filter((d) => d.role === 'contact' && !d.rep).length; });
  ok(x0.filter((r) => r.pins).length >= contacts0 && contacts0 > 0 && x0.filter((r) => r.pins).every((r) => r.to) && x0.filter((r) => r.state === 'ok').length > 0 && x0.filter((r) => r.state === 'ok').every((r) => r.from && r.to), '1: a row for every contact, with its coil place and its own place', JSON.stringify([contacts0, x0.length, x0.slice(0, 2)]));
  const n0 = (await names40()).length;
  await typeCmd('ELREPORT'); await typeCmd('X'); await typeCmd('D'); await idle();
  const l1 = (await names40()).slice(n0);
  ok(l1.length >= 1 && l1.every((x) => /^Cross-reference list/.test(x)), '1: ELREPORT X on sheets makes a "Cross-reference list" sheet', l1.join(' | '));
  await page.waitForTimeout(300);
  await shot('08-cross-reference-list');
  // delete one coil, ELUPDATE: its rows say Missing
  const gone = await page.evaluate(async () => {
    const M = await import('/assets/apps/cadcraft/dev/addons/electrical/lib/model.js'), d = window.cadcraft.doc, m = M.scan(d);
    const coil = m.devices.find((e) => e.role === 'coil' && !e.rep && m.devices.some((c) => c.role === 'contact' && c.fullTag === e.fullTag));
    d.change('del', () => d.remove(coil.id, coil.space.map));
    return coil.tag;
  });
  await typeCmd('ELUPDATE'); await idle();
  const x1 = await R40('xrefList');
  ok(x1.filter((r) => r.tag === gone && r.state === 'Missing').length >= 1 && x1.filter((r) => r.tag === gone).every((r) => r.state === 'Missing'), '1: the coil ' + gone + ' deleted: its rows say Missing after ELUPDATE', JSON.stringify(x1.filter((r) => r.tag === gone)));
  await page.evaluate(() => window.cadcraft.doc.undo()); await page.waitForTimeout(200);
  await typeCmd('ELUPDATE'); await idle();
  // 2: the potential overview: L1 drawn on two sheets is one group saying "2 sheets"
  const p0 = await R40('potentialOverview');
  const heads = p0.filter((r) => r.head);
  ok(heads.some((h) => h.potential === 'L1' && h.note === '2 sheets') && heads.length >= 2 && heads.at(-1).potential === 'No name', '2: the potentials with L1 on two sheets as one group; unnamed last', JSON.stringify(heads));
  ok(p0.filter((r) => r.potential === 'L1' && !r.head).length >= 2 && p0.filter((r) => r.potential === 'L1' && !r.head).every((r) => r.tag && r.pin && r.place), '2: every connected pin of L1 with its device, pin and sheet.path', JSON.stringify(p0.filter((r) => r.potential === 'L1')));
  const n1 = (await names40()).length;
  await typeCmd('ELREPORT'); await typeCmd('N'); await typeCmd('D'); await idle();
  ok((await names40()).slice(n1).some((x) => /^Potential overview/.test(x)), '2: ELREPORT N on sheets makes a "Potential overview" sheet', (await names40()).slice(n1).join(' | '));
  await page.waitForTimeout(300);
  await shot('09-potential-overview');
  // 3: both as CSV
  const cx = await get40(['ELREPORT', 'X', 'V']);
  const cxText = fs.readFileSync(cx.path, 'utf8');
  ok(/Cross-reference list\.csv$/.test(cx.name) && cxText.split('\r\n')[0].replace('﻿', '') === 'Device,Part,Pins,From,To,State' && /(^|\r\n)'-/.test(cxText), '3: the CSV of the cross-reference list opens, a tag -K… has the leading apostrophe', cx.name + ' ' + cxText.slice(0, 160));
  const cn = await get40(['ELREPORT', 'N', 'V']);
  const cnText = fs.readFileSync(cn.path, 'utf8');
  ok(/Potential overview\.csv$/.test(cn.name) && /^﻿Potential,Device,Pin,Sheet\.path,Wire,Note\r\n/.test(cnText) && /\r\nL1,[^\r]*2 sheets\r\n/.test(cnText), '3: the potential overview CSV: L1 group says 2 sheets', cn.name + ' ' + cnText.slice(0, 200));
  // 4: the workbook: one file, six sheets, frozen row, filter, widths, -K as a string
  const wbk = await get40(['ELREPORT', 'P', 'E']);
  const zipText = (file) => execFileSync('unzip', ['-p', file.path, ...[]], { encoding: 'utf8', maxBuffer: 1 << 26 });
  const entry = (n) => execFileSync('unzip', ['-p', wbk.path, n], { encoding: 'utf8', maxBuffer: 1 << 26 });
  void zipText;
  const wbx = entry('xl/workbook.xml');
  const sheetNames = [...wbx.matchAll(/<sheet name="([^"]*)"/g)].map((x) => x[1]);
  ok(/\.xlsx$/.test(wbk.name) && sheetNames.join('|') === 'Sheet list|Terminal plan|Cable list|Parts list|Cross-reference list|Potential overview', '4: one .xlsx downloads with six sheets named for the lists', wbk.name + ' ' + sheetNames.join('|'));
  const s5 = entry('xl/worksheets/sheet5.xml');
  ok(/state="frozen"/.test(s5) && /<autoFilter ref="A1:F\d+"\/>/.test(s5) && /customWidth="1"/.test(s5) && /<t xml:space="preserve">-K\d+<\/t>/.test(s5), '4: frozen first row, a filter on the header, widths set, -K… stored as a string', s5.slice(0, 500));
  // 6: EXPORT offers the same lists and the workbook
  const exps = await page.evaluate(() => (window.cadcraft.host.exporters?.() || window.ccAddons?.exporters?.() || []).filter((e) => e.addon === 'electrical').map((e) => e.label));
  console.log('  note exporters: ' + JSON.stringify(exps));
  await typeCmd('EXPORT'); await page.waitForTimeout(500);
  const dlg = await page.evaluate(() => document.body.innerText);
  ok(/Electrical: Cross-reference list \(CSV\)/.test(dlg) && /Electrical: Potential overview \(CSV\)/.test(dlg) && /Electrical: all lists \(spreadsheet, one sheet per list\)/.test(dlg), '6: EXPORT offers both lists and the workbook', dlg.split('\n').filter((l) => /Electrical:/.test(l)).join(' | '));
  await shot('10-export');
  await page.keyboard.press('Escape'); await page.waitForTimeout(200);

  console.log('\n== switching it off and on');
  await page.evaluate(() => window.ccAddons.loader.setEnabled('electrical', false));
  await page.waitForTimeout(300);
  const off = await page.evaluate(() => ({ panel: !!document.querySelector('[data-addon-section="electrical:electrical"]'), settings: !!document.querySelector('[data-addon-settings="electrical:electrical"]') }));
  ok(!off.panel && !off.settings, 'off: its panel section and settings are gone', JSON.stringify(off));
  await typeCmd('ELWIRE'); await page.waitForTimeout(200);
  const h2 = await page.$$eval('.cc-history li', (ls) => ls.map((l) => l.textContent));
  ok(h2.some((l) => /Unknown command|No such command/i.test(l)), 'off: ELWIRE is not a command', h2.slice(-2).join(' | '));
  await page.evaluate(() => window.ccAddons.loader.setEnabled('electrical', true));
  await page.waitForTimeout(500);
  ok(await page.evaluate(() => !!document.querySelector('[data-addon-section="electrical:electrical"]') && window.ccAddons.list().find((a) => a.id === 'electrical').state === 'active'), 'on again');

  console.log('\n== model space theme');
  await page.evaluate(() => { document.documentElement.dataset.space = 'model'; });
  await page.waitForTimeout(300);
  await shot('04-model-space');

  ok(!problems.length, 'no console errors', problems.slice(0, 5).join(' | '));
} catch (err) {
  fail++;
  console.log('  FAIL stopped: ' + (err?.stack || err));
  await shot('99-error').catch(() => {});
  console.log('  command history: ' + (await page.$$eval('.cc-history li', (ls) => ls.slice(-8).map((l) => l.textContent)).catch(() => []).then((a) => a.join(' | '))));
  console.log('  prompt: ' + (await page.evaluate(() => document.querySelector('.cc-prompt, [data-cmd-prompt], label[for=cc-cmd]')?.textContent || '').catch(() => '')));
} finally {
  await browser.close();
  down();
}
console.log('\n' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
