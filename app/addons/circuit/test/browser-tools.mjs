#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * browser-tools.mjs — the 0.12 (EC.7) tools of the Circuit Simulator add-on in the real page: /lab/cadcraft in headless Chromium with a signed-in test
 * session. Switches the add-on on, opens the three folding tools and does each job with the buttons: runs the example netlist and the schematic's own
 * netlist; works out a buck, a boost and a bridge rectifier and reads the numbers, the losses and the junction temperature; reads the example IBIS file,
 * checks the line, then matches it with the suggested resistor. No console error.
 *   flock /var/lock/cadcraft-browser.lock node public_html/assets/apps/cadcraft/0.14.2/addons/circuit/test/browser-tools.mjs [--shots dir]
 */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../../../../../..');
const BASE = 'https://getcadcraft.com';
const SHOTS = process.argv.includes('--shots') ? process.argv[process.argv.indexOf('--shots') + 1] : null;
let pass = 0, fail = 0; const T0 = Date.now();
const ok = (c, msg, extra) => { if (c) { pass++; console.log('  ok   ' + msg); } else { fail++; console.log('  FAIL ' + msg + (extra !== undefined ? ' — ' + JSON.stringify(extra).slice(0, 600) : '')); } };
const { chromium } = await import('playwright-core');
const cacheDir = path.join(process.env.HOME || '/root', '.cache/ms-playwright');
const build = fs.readdirSync(cacheDir).filter((d) => /^chromium-\d+$/.test(d)).sort((a, b) => parseInt(b.split('-')[1]) - parseInt(a.split('-')[1]))[0];
const exe = ['chrome-linux64/chrome', 'chrome-linux/chrome'].map((s) => path.join(cacheDir, build, s)).find((p) => fs.existsSync(p));
const admin = (cmd) => JSON.parse(execFileSync('sudo', ['-u', 'www-data', 'php', path.join(REPO, 'tools/frame/admin.php'), cmd], { encoding: 'utf8' }));
const SESSION = admin('session');
const browser = await chromium.launch({ executablePath: exe, args: ['--no-sandbox', '--host-resolver-rules=MAP getcadcraft.com 127.0.0.1', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const problems = [];
try {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 1000 }, acceptDownloads: true });
  const ck = SESSION.cookie.split('=');
  await ctx.addCookies([{ name: ck[0], value: ck.slice(1).join('='), domain: 'getcadcraft.com', path: '/', secure: true, httpOnly: true, sameSite: 'Lax' }]);
  await ctx.addInitScript(() => { try { localStorage.setItem('cc-autofocus', 'off'); } catch { /* */ } });
  const page = await ctx.newPage();
  page.on('console', (m) => { if (m.type() === 'error') problems.push('console: ' + m.text() + ' ' + (m.location().url || '')); });
  page.on('pageerror', (e) => problems.push('pageerror: ' + e.message));
  await page.goto(BASE + '/lab/cadcraft', { waitUntil: 'networkidle' });
  await page.evaluate(() => { try { localStorage.removeItem('cc-addons:cadcraft'); Object.keys(localStorage).filter((k) => k.startsWith('cc-addon:cadcraft:circuit')).forEach((k) => localStorage.removeItem(k)); } catch { /* */ } });
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForFunction(() => !!window.ccAddons && window.ccAddons.list().some((x) => x.id === 'circuit'), null, { timeout: 60000 });
  const before = await page.evaluate(() => window.ccAddons.list().find((x) => x.id === 'circuit').state);
  await page.evaluate(() => window.ccAddons.loader.setEnabled('circuit', true));
  await page.waitForFunction(() => window.ccAddons.list().find((x) => x.id === 'circuit')?.state === 'active' && !!window.ccCircuit, null, { timeout: 30000 }).catch(() => {});
  const st = await page.evaluate(() => { const a = window.ccAddons.list().find((x) => x.id === 'circuit'); return { state: a.state, reason: a.reason, version: window.ccCircuit && window.ccCircuit.version, tools: !!(window.ccCircuit && window.ccCircuit.tools) }; });
  ok(before === 'off' && st.state === 'active' && st.tools && st.version === '0.12.0', 'Circuit Simulator is off until switched on, then active at 0.12.0 with its tools', { before, st });
  // the larger window, so the screenshot shows the tools
  await page.evaluate(() => document.querySelector('[data-cr-wide]').click());
  await page.waitForSelector('dialog.cr-dialog [data-cr-tools]', { timeout: 10000 });
  const folds = await page.evaluate(() => [...document.querySelectorAll('[data-cr-tools] details')].map((d) => ({ id: d.getAttribute('data-cr-tool'), open: d.open, title: d.querySelector('summary span').textContent, caretLast: d.querySelector('summary').lastElementChild.className })));
  ok(folds.length === 3 && folds.every((f) => !f.open && /bi-chevron-right/.test(f.caretLast)) && folds[0].title === 'Netlist (SPICE)' && folds[1].title === 'Power converter' && /IBIS/.test(folds[2].title), 'three folding tools, closed, with the caret at the right', folds);
  const click = (sel) => page.evaluate((s) => { const e = document.querySelector(s); if (!e) throw new Error('no ' + s); e.click(); }, sel);
  const set = (attr, key, value) => page.evaluate(([a, k, v]) => { const e = document.querySelector('[data-cr-' + a + '="' + k + '"]'); e.value = v; e.dispatchEvent(new Event('change', { bubbles: true })); }, [attr, key, value]);
  const openFold = (id) => page.evaluate((i) => { const d = document.querySelector('[data-cr-tool="' + i + '"]'); if (!d.open) d.querySelector('summary').click(); }, id);
  const row = (kind, id) => page.evaluate(([k, i]) => document.querySelector('[data-cr-' + k + '-row="' + i + '"] td.n')?.textContent ?? null, [kind, id]);
  const leftover = () => page.evaluate(() => [...document.querySelectorAll('[data-cr-tools] *')].filter((e) => e.children.length === 0 && /^(circuit|res|param)\.[a-z0-9.]+$/i.test((e.textContent || '').trim())).map((e) => e.textContent.trim()));

  // ---- netlist
  console.log('\nNetlist (SPICE)');
  await openFold('spice');
  await click('[data-cr-spice-act="run"]');
  ok(/no netlist to run/.test(await page.evaluate(() => document.querySelector('[data-cr-out="spice"]').textContent)), 'Run with nothing typed says so in words');
  await click('[data-cr-spice-act="example"]'); await click('[data-cr-spice-act="run"]');
  const sp = await page.evaluate(() => { const o = document.querySelector('[data-cr-out="spice"]'), l = window.ccCircuit.tools.spice.last(); return { text: o.textContent, charts: o.querySelectorAll('svg.cr-chart').length, series: [...o.querySelectorAll('svg path[data-series]')].map((p) => p.getAttribute('data-series')), peak: l ? Math.max(...l.out[0].result.v.out) : null, parts: l ? l.deck.circuit.elements.length : 0, warn: o.querySelectorAll('.cr-warn').length }; });
  ok(sp.charts === 1 && sp.series.includes('out') && sp.series.includes('in') && sp.parts === 4 && sp.warn === 0 && /Ran 1 analyses on 4 parts/.test(sp.text), 'the example netlist (a rectifier with .param and .model) runs its transient and draws the nodes', { ...sp, text: sp.text.slice(0, 200) });
  ok(sp.peak > 9.0 && sp.peak < 9.5, 'its smoothed output peaks one diode drop under the 10 V sine (' + (sp.peak || 0).toFixed(3) + ' V)');
  await page.evaluate(() => window.ccCircuit.fresh(window.ccCircuit.example()));
  await click('[data-cr-spice-act="fromsheet"]');
  const deck = await page.evaluate(() => document.querySelector('[data-cr-spice="text"]').value);
  ok(/^RC low-pass/.test(deck) && /^R1 \S+ out 1000$/m.test(deck) && /PULSE\(0 5 0 /.test(deck) && /^\.op$/m.test(deck) && /\.end\s*$/.test(deck), 'From the schematic writes the drawn circuit as a netlist', deck.slice(0, 300));
  await click('[data-cr-spice-act="run"]');
  const opv = await page.evaluate(() => document.querySelector('[data-cr-spice-node="out"] td.n')?.textContent);
  ok(opv === '0V', 'and running it gives the operating point (out at 0 V before the pulse)', opv);
  await page.evaluate(() => { const t = document.querySelector('[data-cr-spice="text"]'); t.value = 'bad deck\nR1 a 0 1k\nV1 a 0 5\nK1 L1 L2 0.5\n.op\n.end\n'; t.dispatchEvent(new Event('change')); });
  await click('[data-cr-spice-act="run"]');
  const bad = await page.evaluate(() => ({ warn: [...document.querySelectorAll('[data-cr-out="spice"] .cr-warn')].map((e) => e.textContent), a: document.querySelector('[data-cr-spice-node="a"] td.n')?.textContent, i: document.querySelector('[data-cr-spice-branch="V1"] td.n')?.textContent }));
  ok(bad.warn.length === 1 && /Line 4/.test(bad.warn[0]) && /K1/.test(bad.warn[0]) && bad.a === '5V' && bad.i === '-5mA', 'a card that is not read is named with its line; the rest still runs (5 V, 5 mA)', bad);
  const dl = page.waitForEvent('download', { timeout: 15000 }); await click('[data-cr-spice-act="save"]');
  ok(/K1 L1 L2/.test(fs.readFileSync(await (await dl).path(), 'utf8')), 'Save the netlist downloads the text');

  // ---- power converter
  console.log('\nPower converter');
  await openFold('power');
  let t0 = Date.now(); await click('[data-cr-power-act="run"]');
  const buck = { vout: await row('power', 'vout'), ripple: await row('power', 'vripple'), il: await row('power', 'il'), mode: await row('power', 'mode'), ideal: await row('power', 'ideal') };
  const b2 = await page.evaluate(() => { const l = window.ccCircuit.tools.power.last(), o = document.querySelector('[data-cr-out="power"]'); return { vout: l.vout, loss: l.loss, conv: l.run.converged, charts: o.querySelectorAll('svg.cr-chart').length, lossRows: [...o.querySelectorAll('[data-cr-loss]')].map((r) => r.textContent), text: o.textContent }; });
  console.log('       (buck: ' + ((Date.now() - t0) / 1000).toFixed(2) + ' s)');
  ok(Math.abs(b2.vout - 24) < 0.05 && b2.conv && buck.ideal === '24V' && buck.mode === 'Continuous' && b2.charts === 2, 'buck 48 V at duty 0.5: ' + buck.vout + ' against the textbook 24 V, continuous, two charts', { buck, vout: b2.vout });
  const s1 = b2.loss.S1, d1 = b2.loss.D1;
  ok(s1 && d1 && s1.conduction > 0 && s1.switching > 0 && d1.conduction > 0 && s1.tj > 40 && s1.tj < 200 && b2.lossRows.length === 2 && /Efficiency counting only these losses/.test(b2.text), 'losses from the typed tables and the junction temperature are shown for the switch and the diode', { s1, d1 });
  // by hand: the switch carries about 4.8 A for half the period; its table at Tj gives v(i); conduction ≈ D · v(I) · I
  { const I = 24 / 5, vAt = (T) => { const a25 = 0.6 * I / 20, a125 = 0.9 * I / 20; return a25 + (a125 - a25) * (Math.min(Math.max(T, 25), 125) - 25) / 100; }, want = 0.5 * vAt(s1.tj) * I; ok(Math.abs(s1.conduction - want) / want < 0.02, 'the switch conduction loss matches duty × table voltage × current worked here by hand (' + s1.conduction.toFixed(3) + ' W against ' + want.toFixed(3) + ' W)'); }
  await set('power', 'kind', 'boost'); await set('power', 'vin', '12'); await set('power', 'duty', '0.4'); await set('power', 'r', '20'); await set('power', 'c', '2m'); await set('power', 'ron', '1u'); await set('power', 'roff', '1g');
  await click('[data-cr-power-act="run"]');
  const boost = await page.evaluate(() => window.ccCircuit.tools.power.last().vout);
  ok(Math.abs(boost - 20) < 0.01 && (await row('power', 'ideal')) === '20V', 'boost 12 V at duty 0.4 with near-ideal parts: ' + boost.toFixed(4) + ' V against 12 / (1 − 0.4) = 20 V');
  await set('power', 'kind', 'buck'); await set('power', 'l', '5u'); await set('power', 'duty', '0.3'); await set('power', 'c', '1');
  await click('[data-cr-power-act="run"]');
  const dcm = await page.evaluate(() => { const l = window.ccCircuit.tools.power.last(); return { vout: l.vout, dcm: l.dcm }; }), K = 2 * 5e-6 / (20 * 1e-5), M = 2 / (1 + Math.sqrt(1 + 4 * K / 0.09));
  ok(dcm.dcm && Math.abs(dcm.vout - 12 * M) / (12 * M) < 1e-4 && /Discontinuous/.test(await row('power', 'mode')), 'a buck with a small inductor is discontinuous: ' + dcm.vout.toFixed(4) + ' V against the closed form ' + (12 * M).toFixed(4) + ' V');
  await set('power', 'kind', 'bridge'); await set('power', 'vin', '100'); await set('power', 'r', '10'); await set('power', 'c', '1p'); await set('power', 'l', '');
  const hidden = await page.evaluate(() => ['f', 'duty', 'scond', 'fline'].map((k) => document.querySelector('[data-cr-power="' + k + '"]').closest('label').hidden));
  ok(hidden.join() === 'true,true,true,false', 'for a rectifier the switching fields go and the line frequency shows', hidden);
  await click('[data-cr-power-act="run"]');
  const br = await page.evaluate(() => { const l = window.ccCircuit.tools.power.last(); return l ? l.vout : null; });
  ok(br !== null && Math.abs(br - 200 / Math.PI) < 0.01, 'bridge rectifier of a 100 V peak sine into a resistor: mean ' + (br || 0).toFixed(3) + ' V against 2·100/pi = 63.662 V');
  await set('power', 'duty', '1.5'); await set('power', 'kind', 'buck'); await set('power', 'l', '100u'); await click('[data-cr-power-act="run"]');
  ok(/Duty ratio/.test(await page.evaluate(() => document.querySelector('[data-cr-out="power"] .cr-warn')?.textContent || '')), 'a duty ratio above 1 is refused by name');
  await set('power', 'duty', '0.5'); await set('power', 'vin', '48'); await set('power', 'r', '5'); await set('power', 'c', '100u'); await set('power', 'ron', '1m'); await set('power', 'roff', '1meg'); await click('[data-cr-power-act="run"]');

  // ---- IBIS
  console.log('\nBuffer file check (IBIS)');
  await openFold('ibis');
  await click('[data-cr-ibis-act="run"]');
  ok(/Open an IBIS file first/.test(await page.evaluate(() => document.querySelector('[data-cr-out="ibis"]').textContent)), 'Check the line with no file says what to do');
  await click('[data-cr-ibis-act="example"]');
  const info = await page.evaluate(() => ({ info: document.querySelector('[data-cr-ibis-info]').textContent, models: [...document.querySelectorAll('[data-cr-ibis="model"] option')].map((o) => o.value) }));
  ok(/version 3\.2, 1 components, 2 models of which 1 can drive/.test(info.info) && info.models.includes('DRV25'), 'the example file is read: version, component, models', info);
  await set('ibis', 'cload', '0'); await click('[data-cr-ibis-act="run"]');
  const ib = { r: await row('ibis', 'rdriver'), launch: await row('ibis', 'launch'), over: await row('ibis', 'overshoot'), rs: await row('ibis', 'rseries'), ramp: await row('ibis', 'ramp') };
  const ibw = await page.evaluate(() => ({ warn: [...document.querySelectorAll('[data-cr-out="ibis"] .cr-warn')].map((e) => e.textContent.slice(0, 40)), series: [...document.querySelectorAll('[data-cr-out="ibis"] svg path[data-series]')].length, over: window.ccCircuit.tools.ibis.last().overshoot }));
  ok(ib.r === '25Ω' && ib.launch === '2.2V' && ib.rs === '25Ω' && ib.ramp === '500ps' && ibw.series === 2, 'driver 25 ohm, first step 3.3·50/75 = 2.2 V, edge 0.3 ns / 0.6 = 500 ps, suggests a 25 ohm series resistor', ib);
  ok(ibw.over > 0.9 && ibw.over <= 1.1 + 1e-6 && ibw.warn.length >= 2, 'on an open 50 ohm line it overshoots (' + ibw.over.toFixed(3) + ' V; 1.1 V is the limit for an instant edge) and is flagged', ibw);
  await set('ibis', 'rs', '25'); await click('[data-cr-ibis-act="run"]');
  const fixed = await page.evaluate(() => ({ over: window.ccCircuit.tools.ibis.last().overshoot, warn: [...document.querySelectorAll('[data-cr-out="ibis"] .cr-warn')].map((e) => e.textContent.slice(0, 30)), text: document.querySelector('[data-cr-out="ibis"]').textContent }));
  ok(fixed.over < 0.01 && !fixed.warn.some((w) => /overshoots/.test(w)), 'with the 25 ohm resistor the overshoot is gone (' + fixed.over.toExponential(1) + ' V)', fixed.warn);
  ok(/not an approval/.test(fixed.text), 'every result says it is an aid, not an approval');
  ok((await leftover()).length === 0, 'no text key is shown in place of words', await leftover());
  if (SHOTS) { fs.mkdirSync(SHOTS, { recursive: true }); await page.evaluate(() => document.querySelector('[data-cr-tool="power"]').scrollIntoView()); await page.waitForTimeout(300); await page.screenshot({ path: path.join(SHOTS, 'circuit-tools-power.png') }); await page.evaluate(() => document.querySelector('[data-cr-tool="ibis"]').scrollIntoView()); await page.waitForTimeout(300); await page.screenshot({ path: path.join(SHOTS, 'circuit-tools-ibis.png') }); await page.evaluate(() => document.querySelector('[data-cr-tool="spice"]').scrollIntoView()); await page.waitForTimeout(300); await page.screenshot({ path: path.join(SHOTS, 'circuit-tools-netlist.png') }); }
  // the schematic's own analyses still run, with a new model value typed on a part
  await page.evaluate(() => document.querySelector('[data-cr-wide]').click());
  const tr = await page.evaluate(() => { const r = window.ccCircuit.run('tran'); return { ok: r.ok, n: r.ok ? r.t.length : 0 }; });
  ok(tr.ok && tr.n > 100, 'the schematic\'s transient still runs after all that');
  await page.evaluate(() => window.ccAddons.loader.setEnabled('circuit', false));
  await page.waitForTimeout(500);
  ok(await page.evaluate(() => !window.ccCircuit && !document.querySelector('[data-cr-tools]')), 'switching the add-on off takes the tools away');
  ok(problems.length === 0, 'no console error on the page', problems.slice(0, 4));
} catch (err) {
  fail++; console.log('  FAIL the run stopped: ' + (err && err.stack || err)); if (problems.length) console.log(problems.slice(0, 5));
} finally {
  await browser.close();
  try { admin('down'); } catch { /* ignore */ }
}
console.log(`\n${pass} passed, ${fail} failed (${((Date.now() - T0) / 1000).toFixed(1)} s)`);
process.exit(fail ? 1 : 0);
