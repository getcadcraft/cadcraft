#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * browser-tools2.mjs — the 0.12 EC.7.2 tools of the Circuit Simulator add-on in the real page: /lab/cadcraft in headless Chromium with a signed-in test
 * session. Six folding sections: parts library files, loss map, traction inverter, charger, loop gain, spread. Each job is done with the buttons and the numbers on the
 * page are compared with the same engine worked in Node here (lib/em) or with a closed form (the divider's exact corner, the line current of the charger, 12 V from a buck).
 *   flock /var/lock/cadcraft-browser.lock node public_html/assets/apps/cadcraft/0.15.1/addons/circuit/test/browser-tools2.mjs [--shots dir]
 */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../../../../../..');
const BASE = 'https://getcadcraft.com';
const SHOTS = process.argv.includes('--shots') ? process.argv[process.argv.indexOf('--shots') + 1] : null;
const E = await import(path.join(REPO, 'lib/em/index.js'));
const { wbg: W, drive: D, power: P } = E;
let pass = 0, fail = 0; const T0 = Date.now();
const ok = (c, msg, extra) => { if (c) { pass++; console.log('  ok   ' + msg); } else { fail++; console.log('  FAIL ' + msg + (extra !== undefined ? ' — ' + JSON.stringify(extra).slice(0, 600) : '')); } };
const near = (got, want, rel, msg, abs = 0) => ok(Number.isFinite(got) && Math.abs(got - want) <= rel * Math.abs(want) + abs, msg + ` (page ${got} vs ${want})`);
const { chromium } = await import('playwright-core');
const cacheDir = path.join(process.env.HOME || '/root', '.cache/ms-playwright');
const build = fs.readdirSync(cacheDir).filter((d) => /^chromium-\d+$/.test(d)).sort((a, b) => parseInt(b.split('-')[1]) - parseInt(a.split('-')[1]))[0];
const exe = ['chrome-linux64/chrome', 'chrome-linux/chrome'].map((s) => path.join(cacheDir, build, s)).find((p) => fs.existsSync(p));
const admin = (cmd) => JSON.parse(execFileSync('sudo', ['-u', 'www-data', 'php', path.join(REPO, 'tools/frame/admin.php'), cmd], { encoding: 'utf8' }));
const SESSION = admin('session');
const browser = await chromium.launch({ executablePath: exe, args: ['--no-sandbox', '--host-resolver-rules=MAP getcadcraft.com 127.0.0.1', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const problems = [], ignored = [];
const SUF = { f: 1e-15, p: 1e-12, n: 1e-9, u: 1e-6, m: 1e-3, '': 1, k: 1e3, M: 1e6, G: 1e9 };
/** "123.4W", "-1.2mA", "95.1 %", "37.2 °C", "2.5V" → number (engineering suffix, unit letters dropped) */
const val = (s) => { const m = /^\s*([+-−]?[\d.]+(?:e[+-]?\d+)?)\s*([fpnumkMG]?)/.exec(String(s).replace('−', '-')); return m ? Number(m[1]) * SUF[m[2]] : NaN; };
const tab = (s) => P.parseTable(s).table;
try {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 1000 }, acceptDownloads: true });
  const ck = SESSION.cookie.split('=');
  await ctx.addCookies([{ name: ck[0], value: ck.slice(1).join('='), domain: 'getcadcraft.com', path: '/', secure: true, httpOnly: true, sameSite: 'Lax' }]);
  await ctx.addInitScript(() => { try { localStorage.setItem('cc-autofocus', 'off'); } catch { /* */ } });
  const page = await ctx.newPage();
  page.on('console', (m) => { if (m.type() === 'error') { const s = 'console: ' + m.text() + ' ' + (m.location().url || ''); (/status of 429/.test(s) && /api\/library\/connect-auto/.test(s) ? ignored : problems).push(s); } });
  page.on('pageerror', (e) => problems.push('pageerror: ' + e.message));
  await page.goto(BASE + '/lab/cadcraft', { waitUntil: 'networkidle' });
  await page.evaluate(() => { try { localStorage.removeItem('cc-addons:cadcraft'); Object.keys(localStorage).filter((k) => k.startsWith('cc-addon:cadcraft:circuit')).forEach((k) => localStorage.removeItem(k)); } catch { /* */ } });
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForFunction(() => !!window.ccAddons && window.ccAddons.list().some((x) => x.id === 'circuit'), null, { timeout: 60000 });
  await page.evaluate(() => window.ccAddons.loader.setEnabled('circuit', true));
  await page.waitForFunction(() => window.ccAddons.list().find((x) => x.id === 'circuit')?.state === 'active' && !!window.ccCircuit && !!window.ccCircuit.tools2, null, { timeout: 30000 }).catch(() => {});
  ok(await page.evaluate(() => !!(window.ccCircuit && window.ccCircuit.tools2)), 'Circuit Simulator is active with the round 2 tools');
  await page.evaluate(() => document.querySelector('[data-cr-wide]').click());
  await page.waitForSelector('dialog.cr-dialog [data-cr-tools2]', { timeout: 10000 });
  const folds = await page.evaluate(() => [...document.querySelectorAll('[data-cr-tools2] > details')].map((d) => ({ id: d.getAttribute('data-cr-tool'), open: d.open, title: d.querySelector('summary span').textContent, caretLast: d.querySelector('summary').lastElementChild.className })));
  ok(folds.length === 6 && folds.every((f) => !f.open && /bi-chevron-right/.test(f.caretLast)) && folds[0].title === 'Parts library files' && folds[5].title === 'Spread: Monte Carlo and worst case', 'six folding tools, closed, caret at the right', folds.map((f) => f.title));
  const click = (sel) => page.evaluate((s) => { const e = document.querySelector(s); if (!e) throw new Error('no ' + s); e.click(); }, sel);
  const set = (attr, key, value) => page.evaluate(([a, k, v]) => { const e = document.querySelector('[data-cr-' + a + '="' + k + '"]'); if (!e) throw new Error('no field ' + a + '.' + k); e.value = v; e.dispatchEvent(new Event('change', { bubbles: true })); }, [attr, key, value]);
  const openFold = (id) => page.evaluate((i) => { const d = document.querySelector('[data-cr-tool="' + i + '"]'); if (!d.open) d.querySelector('summary').click(); }, id);
  const row = (kind, id) => page.evaluate(([k, i]) => document.querySelector('[data-cr-' + k + '-row="' + i + '"] td.n')?.textContent ?? null, [kind, id]);
  const cellOf = (attr, key, col) => page.evaluate(([a, k, c]) => document.querySelector('[data-cr-' + a + '="' + k + '"]')?.querySelectorAll('td')[c]?.textContent ?? null, [attr, key, col]);
  const outText = (id) => page.evaluate((i) => document.querySelector('[data-cr-out="' + i + '"]').textContent, id);
  const leftover = () => page.evaluate(() => [...document.querySelectorAll('[data-cr-tools2] *')].filter((e) => e.children.length === 0 && /^(circuit|res|param)\.[a-z0-9.]+$/i.test((e.textContent || '').trim())).map((e) => e.textContent.trim()));
  const shot = async (id, name) => { if (!SHOTS) return; fs.mkdirSync(SHOTS, { recursive: true }); await page.evaluate((i) => document.querySelector('[data-cr-tool="' + i + '"]').scrollIntoView(), id); await page.waitForTimeout(300); await page.screenshot({ path: path.join(SHOTS, name) }); };

  // ---- parts library
  console.log('\nParts library files');
  await openFold('lib');
  await click('[data-cr-lib-act="apply"]');
  ok(/No library is open/.test(await page.evaluate(() => document.querySelector('[data-cr-lib-info]').textContent)), 'with no library open it says so in words');
  await click('[data-cr-lib-act="example"]');
  const libRows = await page.evaluate(() => [...document.querySelectorAll('[data-cr-lib-model], [data-cr-lib-subckt]')].map((r) => r.querySelectorAll('td')[0].textContent + '|' + r.querySelectorAll('td')[1].textContent + '|' + r.querySelectorAll('td')[3].textContent));
  ok(libRows.length === 4 && libRows.some((r) => /^DEXAMPLE\|D\|.*xti/.test(r)) && libRows.some((r) => /^MEXAMPLE\|NMOS L3\|.*gamma/.test(r)) && libRows.some((r) => /^ampexample\|Subcircuit/.test(r)), 'the example library lists two diode/MOSFET models, a bipolar model and a subcircuit, with the left-out parameters', libRows);
  await page.evaluate(() => { const t = document.querySelector('[data-cr-spice="text"]'); t.value = 'Inverting amplifier\nV1 in 0 DC 0.1\nRin in n 1k\nRf n out 10k\nX1 0 n out AMPEXAMPLE\nRl out 0 10k\n.op\n.end\n'; t.dispatchEvent(new Event('change')); });
  await click('[data-cr-lib-act="applyrun"]');
  const lib1 = await page.evaluate(() => ({ text: document.querySelector('[data-cr-out="lib"]').textContent, deck: document.querySelector('[data-cr-spice="text"]').value, out: document.querySelector('[data-cr-spice-node="out"] td.n')?.textContent }));
  ok(/Added subcircuits: ampexample/.test(lib1.text) && /\.subckt ampexample inp inn out/.test(lib1.deck), 'Add the parts adds the subcircuit the netlist uses', lib1.text.slice(0, 200));
  near(val(lib1.out), -0.99888, 2e-3, 'the amplifier built from the library part gives about -1 V (closed form -Rf/Rin x 0.1 V, finite gain)');
  await page.evaluate(() => { const t = document.querySelector('[data-cr-spice="text"]'); t.value = 'Diode\nV1 a 0 DC 5\nR1 a k 1k\nD1 k 0 DEXAMPLE\nD2 k 0 NOSUCH\n.op\n.end\n'; t.dispatchEvent(new Event('change')); });
  await click('[data-cr-lib-act="apply"]');
  const lib2 = await outText('lib'); ok(/Not found in any open library: nosuch/.test(lib2) && /xti/.test(lib2), 'a missing part is named; ignored model parameters are reported', lib2.slice(0, 300));
  await shot('lib', 'circuit2-lib.png');

  // ---- loss map
  console.log('\nLoss map');
  await openFold('wbg');
  await click('[data-cr-wbg-act="sic"]');
  const dev = { sync: true, von: tab(W.EXAMPLE_SIC.von), eon: tab(W.EXAMPLE_SIC.eon), eoff: tab(W.EXAMPLE_SIC.eoff), vsd: tab(W.EXAMPLE_SIC.vsd), err: null, vref: 800, kv: 1, qg: W.EXAMPLE_SIC.qg, vg: W.EXAMPLE_SIC.vg, rthT: 0.2, tdead: 200e-9 };
  const op = { vdc: 800, m: 0.9, cosphi: 0.95, tamb: 60 };
  const want = W.lossMap(dev, op, { currents: [50, 100, 150, 200], freqs: [10e3, 20e3, 40e3, 80e3], tjmax: 175 });
  await click('[data-cr-wbg-act="run"]');
  const w1 = val(await cellOf('wbg-row', 'loss:100', 1)), w2 = val(await cellOf('wbg-row', 'loss:200', 4)), e1 = val(await cellOf('wbg-row', 'eff:100', 1)), t1 = val(await cellOf('wbg-row', 'tj:150', 2));
  near(w1, want.loss[1][0], 2e-3, 'loss at 100 A and 10 kHz is the engine\'s value'); near(w2, want.loss[3][3], 2e-3, 'loss at 200 A and 80 kHz'); near(e1, 100 * want.eff[1][0], 2e-3, 'efficiency at 100 A and 10 kHz'); near(t1, want.tj[2][1], 2e-3, 'hottest junction at 150 A and 20 kHz');
  const rows = await page.evaluate(() => document.querySelectorAll('[data-cr-table="wbg-loss"] tr').length); ok(rows === 5, 'five rows in the loss table (header + four currents)', rows);
  ok(w2 > w1 * 3, 'loss grows with current and frequency');
  await click('[data-cr-wbg-act="igbt"]'); await click('[data-cr-wbg-act="run"]');
  const ig = val(await cellOf('wbg-row', 'loss:100', 1)); ok(ig > w1 * 1.5, 'the silicon IGBT example loses more than the carbide example at 100 A (' + ig.toFixed(0) + ' W against ' + w1.toFixed(0) + ' W)', ig);
  ok(/Method: sine-triangle/.test(await outText('wbg')) && /not an approval/.test(await outText('wbg')), 'the result states its method and that it is an aid');
  await click('[data-cr-wbg-act="sic"]'); await click('[data-cr-wbg-act="run"]');
  const dl = page.waitForEvent('download', { timeout: 10000 }); await click('[data-cr-wbg-act="csv"]'); const d = await dl; const csv = fs.readFileSync(await d.path(), 'utf8');
  ok(/^current_A,fsw_Hz,loss_W/.test(csv) && csv.trim().split('\n').length === 17, 'Save as CSV writes the 16-point grid', csv.split('\n').slice(0, 2));
  await shot('wbg', 'circuit2-wbg.png');

  // ---- traction inverter
  console.log('\nTraction inverter');
  await openFold('drive');
  await click('[data-cr-drive-act="example"]'); await click('[data-cr-drive-act="run"]');
  const Mx = { poles: 4, rs: 4e-3, ld: 0.2e-3, lq: 0.6e-3, psi: 0.07 }, wp = D.tractionPoint(Mx, dev, { torque: 120, rpm: 3000, vdc: 400, fsw: 10e3, vmaxFrac: 0.95, tamb: 60 });
  near(val(await row('drive', 'ipk')), wp.ipk, 2e-3, 'peak phase current is the engine\'s'); near(val(await row('drive', 'id')), wp.id, 5e-3, 'd-axis current (negative: reluctance torque)', 0.05); near(val(await row('drive', 'pmech')), 120 * 3000 * 2 * Math.PI / 60, 2e-3, 'mechanical power = T x omega');
  near(val(await row('drive', 'eff')), 100 * wp.eff, 2e-3, 'drive efficiency'); near(val(await row('drive', 'cap')), wp.capRms, 5e-3, 'DC-link capacitor current');
  await set('drive', 'rpm', '60000'); await click('[data-cr-drive-act="run"]'); ok(/cannot be reached/.test(await outText('drive')), 'a speed where the voltage runs out says the torque cannot be reached');
  await set('drive', 'rpm', '3000'); await click('[data-cr-drive-act="map"]');
  const mapRows = await page.evaluate(() => [...document.querySelectorAll('[data-cr-table="drive-map"] tr')].map((r) => [...r.children].map((c) => c.textContent)));
  ok(mapRows.length === 5 && mapRows[1].length === 6 && mapRows.some((r) => r.includes('not reachable')), 'the efficiency map has four torque rows by five speeds, with unreachable points named', mapRows.slice(0, 2));
  const m = D.efficiencyMap(Mx, dev, { torques: [40, 80, 120, 160], rpms: [1000, 3000, 6000, 9000, 12000], vdc: 400, fsw: 10e3, vmaxFrac: 0.95, tamb: 60 });
  near(val(mapRows[2][2]), 100 * m.eff[1][1], 3e-3, 'one map cell (80 N·m, 3000 rpm) is the engine\'s value');
  await shot('drive', 'circuit2-drive.png');

  // ---- charger
  console.log('\nCharger');
  await openFold('chg'); await click('[data-cr-chg-act="run"]');
  near(val(await row('chg', 'ipk')), Math.SQRT2 * 3300 / 230, 2e-3, 'mains current peak = sqrt(2) P / Vrms'); near(val(await row('chg', 'dcripple')), 3300 / (2 * Math.PI * 50 * 1e-3 * 400), 2e-3, 'DC link ripple = P / (2 pi f C V)');
  const phi = D.dabPhase(400, 380, 100e3, 25e-6, 3300) * 180 / Math.PI; near(val(await row('chg', 'phi')), phi, 2e-3, 'isolated stage phase shift from V1 V2 phi (pi - phi) / (2 pi^2 f L) = P');
  ok(/Yes|No/.test(await row('chg', 'zvs1')) && /\d/.test(await row('chg', 'eff')), 'soft-switching flags and an efficiency are shown');
  ok(await page.evaluate(() => !!document.querySelector('[data-cr-out="chg"] svg.cr-chart')), 'the inductor current waveform is drawn');
  await set('chg', 'pout', '30k'); await click('[data-cr-chg-act="run"]'); ok(/above what the stage can give|beyond a quarter/.test(await outText('chg')), 'a power the stage cannot carry is said so');
  await set('chg', 'pout', '3300');

  // ---- loop gain
  console.log('\nLoop gain');
  await openFold('loop'); await click('[data-cr-loop-act="run"]');
  near(val(await row('loop', 'vo')), 12, 1e-3, 'buck output = D Vg = 12 V'); const fc = val(await row('loop', 'fc')); near(fc, 2000, 0.03, 'the automatic type II loop crosses at the 2 kHz asked for');
  ok(await page.evaluate(() => document.querySelectorAll('[data-cr-out="loop"] svg.cr-chart').length === 2), 'magnitude and phase plots are drawn');
  await set('loop', 'comp', 'auto3'); await click('[data-cr-loop-act="run"]'); ok(val(await row('loop', 'pm')) > 45, 'an automatic type III loop on the same buck has a phase margin above 45 degrees (' + await row('loop', 'pm') + ')'); near(val(await row('loop', 'fc')), 2000, 0.03, 'and crosses at 2 kHz'); await set('loop', 'comp', 'auto');
  await set('loop', 'kind', 'boost'); await set('loop', 'vg', '12'); await set('loop', 'duty', '0.4'); await set('loop', 'comp', 'none'); await click('[data-cr-loop-act="run"]');
  near(val(await row('loop', 'vo')), 20, 1e-3, 'boost output = Vg / D\' = 20 V'); near(val(/\(([^ ]+) Hz\)/.exec(await row('loop', 'rhpz'))[1]), 5 * 0.36 / 100e-6 / (2 * Math.PI), 5e-3, 'the right-half-plane zero is at D\'^2 R / (2 pi L)');
  ok(/right-half-plane zero limits/.test(await outText('loop')), 'a boost warns about its right-half-plane zero');
  await set('loop', 'kind', 'buck'); await set('loop', 'vg', '24'); await set('loop', 'duty', '0.5'); await set('loop', 'comp', 'auto'); await click('[data-cr-loop-act="run"]');
  await shot('loop', 'circuit2-loop.png');

  // ---- spread
  console.log('\nSpread');
  await openFold('spread');
  await page.evaluate(() => { const t = document.querySelector('[data-cr-spice="text"]'); t.value = 'Divider\nV1 in 0 DC 5\nR1 in o 1k\nR2 o 0 1k\n.op\n.end\n'; t.dispatchEvent(new Event('change')); });
  await set('spread', 'rules', 'R 5%'); await set('spread', 'node', 'o'); await set('spread', 'mode', 'wc'); await click('[data-cr-spread-act="run"]');
  const exactHi = 5 * 1050 / (950 + 1050), exactLo = 5 * 950 / (1050 + 950);
  near(val(await row('wc', 'hi')), exactHi, 1e-4, 'worst-case high = the exact corner (R1 low, R2 high)'); near(val(await row('wc', 'lo')), exactLo, 1e-4, 'worst-case low'); near(val(await row('wc', 'count')), 4, 1e-9, 'four corners run');
  await set('spread', 'mode', 'mc'); await set('spread', 'n', '300'); await set('spread', 'seed', '5'); await set('spread', 'lo', '2.45'); await set('spread', 'hi', '2.55'); await click('[data-cr-spread-act="run"]');
  const mean = val(await row('mc', 'mean')), sd = val(await row('mc', 'std')), yld = val(await row('mc', 'yield'));
  near(mean, 2.5, 5e-3, 'Monte Carlo mean of the divider is 2.5 V'); near(sd, Math.sqrt((25 / 16) * 2 * 0.05 ** 2 / 3), 0.1, 'spread matches the linearized theory (10 % for 300 runs)'); ok(yld > 40 && yld < 98, 'the yield inside 2.45 to 2.55 V is a share between (' + yld + ' %)');
  ok(await page.evaluate(() => !!document.querySelector('[data-cr-hist]') && document.querySelectorAll('[data-cr-hist] rect[data-count]').length === 20), 'a 20-bar histogram is drawn');
  const first = await row('mc', 'mean'); await click('[data-cr-spread-act="run"]'); ok((await row('mc', 'mean')) === first, 'the same seed repeats the run exactly');
  await shot('spread', 'circuit2-spread.png');
  ok((await leftover()).length === 0, 'no text key is shown in place of words', await leftover());
  await page.evaluate(() => document.querySelector('[data-cr-wide]').click());
  await page.evaluate(() => window.ccAddons.loader.setEnabled('circuit', false)); await page.waitForTimeout(500);
  ok(await page.evaluate(() => !window.ccCircuit && !document.querySelector('[data-cr-tools2]')), 'switching the add-on off takes the tools away');
  if (ignored.length) console.log('  note: ' + ignored.length + ' HTTP 429 from /api/library/connect-auto (the site\'s rate limit on the shared test account), not counted');
  ok(problems.length === 0, 'no console error on the page', problems.slice(0, 4));
} catch (err) {
  fail++; console.log('  FAIL the run stopped: ' + (err && err.stack || err)); if (problems.length) console.log(problems.slice(0, 5));
} finally {
  await browser.close();
  try { admin('down'); } catch { /* ignore */ }
}
console.log(`\n${pass} passed, ${fail} failed (${((Date.now() - T0) / 1000).toFixed(1)} s)`);
process.exit(fail ? 1 : 0);
