#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * browser-filesdrawing.mjs — circuit files, lessons and faults on the MAIN drawing, in the real page (0.12 CL.12): /lab/cadcraft in headless Chromium with the add-on on.
 * A .circuit.json and an .asc sample onto the drawing through the functions, CRRUN equals the sheet's run; save from the drawing and read back; the
 * file registry's importers and exporters; one lesson built on the drawing and its first step checked from the drawing; a fault exercise changes the solved
 * result and not the drawing; the "drawing already holds a circuit" message; CRSAVE downloads a file.
 *   flock /var/lock/cadcraft-browser.lock node public_html/assets/apps/cadcraft/0.14.2/addons/circuit/test/browser-filesdrawing.mjs [--shots dir] [--base https://getcadcraft.com]
 */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const T0 = Date.now();
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../../../../../..');
const args = process.argv.slice(2), opt = (k, d) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
const BASE = opt('--base', 'https://getcadcraft.com');
const SHOTS = opt('--shots', path.join(ROOT, 'tmp/shots/circuit-files'));
fs.mkdirSync(SHOTS, { recursive: true });
let pass = 0, fail = 0;
const ok = (c, m, extra = '') => { if (c) { pass++; console.log('  ok   ' + m); } else { fail++; console.log('  FAIL ' + m + (extra ? ' — ' + extra : '')); } };
const admin = (cmd) => JSON.parse(execFileSync('sudo', ['-u', 'www-data', 'php', 'tools/addons-test/admin.php', cmd], { cwd: ROOT }).toString());

const { chromium } = await import('playwright-core');
const cacheDir = path.join(process.env.HOME || '/root', '.cache/ms-playwright');
const build = fs.readdirSync(cacheDir).filter((d) => /^chromium-\d+$/.test(d)).sort((a, b) => parseInt(b.split('-')[1]) - parseInt(a.split('-')[1]))[0];
const exe = ['chrome-linux64/chrome', 'chrome-linux/chrome'].map((s) => path.join(cacheDir, build, s)).find((p) => fs.existsSync(p));
const browser = await chromium.launch({ executablePath: exe, args: ['--no-sandbox', '--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--host-resolver-rules=MAP getcadcraft.com 127.0.0.1'] });
const ctx = await browser.newContext({ viewport: { width: 1440, height: 1000 }, serviceWorkers: 'block', acceptDownloads: true });
const SESSION = admin('session'), [cname, cvalue] = SESSION.cookie.split('=');
await ctx.addCookies([{ name: cname, value: cvalue, domain: 'getcadcraft.com', path: '/', secure: true, httpOnly: true, sameSite: 'Lax' }]);
await ctx.addInitScript(() => { try { localStorage.setItem('cc-autofocus', 'off'); } catch { /* no storage */ } });
const errors = [];
const page = await ctx.newPage();
page.on('console', (m) => { if (m.type() === 'error' && !(/ 429 /.test(m.text()) && /\/api\//.test(m.location().url || ''))) errors.push('console: ' + m.text() + ' ' + (m.location().url || '')); });
page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
await page.route(/\/dev\/addons\/index\.json(\?.*)?$/, async (route) => {
  const r = await route.fetch(); const j = await r.json();
  if (!j.addons.includes('circuit')) j.addons.push('circuit');
  await route.fulfill({ response: r, json: j });
});
const CORE = '/assets/apps/cadcraft/0.14.2/addons/circuit/core/';
const typeCmd = async (s, wait = 200) => { await page.evaluate(() => document.querySelectorAll('.nh-offer').forEach((n) => n.remove())); await page.click('[data-cmd-input]'); await page.keyboard.type(s); await page.keyboard.press('Enter'); await page.waitForTimeout(wait); };
const idle = () => page.waitForFunction(() => !window.cadcraft.engine.busy, null, { timeout: 15000 });
const history = () => page.$$eval('.cc-history li', (ls) => ls.map((l) => l.textContent));
const counts = () => page.evaluate(() => { const o = { insert: 0, wire: 0, other: 0 }; for (const e of window.cadcraft.doc.space.values()) { if (e.type === 'insert') o.insert++; else if (e.type === 'line' || e.type === 'poly') o.wire++; else o.other++; } return o; });
/** the circuit read from the drawing, solved: { nets: {name: v}, tags: {tag.pin: v}, parts, wires } */
const readBack = () => page.evaluate(async (core) => {
  const FD = await import(core + 'fromdrawing.js'), SIM = await import(core + 'sim.js'), N = await import(core + 'netlist.js');
  const d = window.cadcraft.doc, r = FD.readSheet({ map: d.space, blocks: d.blocks });
  const op = SIM.runOp(r.sheet), net = N.buildCircuit(r.sheet), pins = {};
  if (op.ok) for (const s of r.sheet.symbols) for (const p of s.pins) { const node = net.nodeOf.get(s.id + '.' + p.id); pins[(s.tag || s.type) + '.' + p.id] = node === '0' ? 0 : op.v[node]; }
  return { ok: op.ok, problems: op.ok ? [] : op.problems.map((q) => q.key), read: r.problems.map((q) => q.key), nets: Object.fromEntries((op.nets || []).map((n) => [n.name, n.v])), pins, parts: r.sheet.symbols.length, symbols: r.sheet.symbols.map((s) => s.tag + ':' + s.type + ':' + s.attrs.rot) };
}, CORE);


const EXAMPLES = path.join(ROOT, 'tools/circuitlab/interchange/examples');
const ASC = fs.readFileSync(path.join(EXAMPLES, 'divider.asc'), 'utf8');
const KICAD = fs.readFileSync(path.join(EXAMPLES, 'kicad-divider.kicad_sch'), 'utf8');
const FDM = CORE + 'filesdrawing.js';
const hash = () => page.evaluate(() => { const o = [...window.cadcraft.doc.space.values()].map((e) => JSON.stringify({ ...e, id: 0 })).join('|'); let h = 0; for (let i = 0; i < o.length; i++) h = (h * 31 + o.charCodeAt(i)) | 0; return { n: window.cadcraft.doc.space.size, h }; });
const clearDrawing = () => page.evaluate(() => { const d = window.cadcraft.doc; let g = 0; while (d.space.size && g++ < 20) d.undo(); return d.space.size; });
const printedNets = (lines) => { const o = {}; for (const l of lines) { const m = /^(\S+) = (\S+) V$/.exec(l.trim()); if (m) o[m[1]] = parseFloat(m[2]); } return o; };
const sheetRun = (text, name) => page.evaluate(async ([core, text, name]) => {
  const FD = await import(core + 'filesdrawing.js'), SIM = await import(core + 'sim.js');
  const r = FD.readCircuitFile(text, name), op = SIM.runOp(r.sheet);
  return { ok: op.ok, nets: Object.fromEntries(op.nets.map((n) => [n.name, n.v])), parts: r.sheet.symbols.length, rows: r.rows.length };
}, [CORE, text, name]);

try {
  await page.goto(BASE + '/lab/cadcraft', { waitUntil: 'domcontentloaded' });
  await page.evaluate(() => { for (const k of Object.keys(localStorage)) if (k.startsWith('cc-addon:cadcraft:circuit:')) localStorage.removeItem(k); });
  await page.goto(BASE + '/lab/cadcraft', { waitUntil: 'networkidle' });
  await page.waitForFunction(() => !!window.cadcraft?.host && !!window.ccAddons);
  await page.waitForFunction(() => window.ccAddons.list().some((a) => a.id === 'circuit' && a.state !== 'loading'), null, { timeout: 20000 }).catch(() => {});
  await page.evaluate(() => window.ccAddons.loader.setEnabled('circuit', true));
  await page.waitForTimeout(900);
  const me = await page.evaluate(() => window.ccAddons.list().find((a) => a.id === 'circuit'));
  ok(me?.state === 'active', 'the add-on is switched on', JSON.stringify(me && [me.state, me.reason, me.detail]));
  ok(await page.evaluate(() => ['CROPEN', 'CRSAVE', 'CRKEPT', 'CRTODRAWING', 'CRRUN'].every((n) => window.cadcraft.commands.has(n))), 'CROPEN, CRSAVE, CRKEPT (and the earlier commands) are commands');
  ok(await page.evaluate(() => typeof window.ccCircuitDrawing?.lessonToDrawing === 'function' && typeof window.ccCircuitDrawing.checkStepFromDrawing === 'function' && typeof window.ccCircuitDrawing.startFaultFromDrawing === 'function' && typeof window.ccCircuitDrawing.run === 'function'), 'ccCircuitDrawing has the lesson and fault functions and keeps the earlier ones');
  await page.evaluate(() => { for (const b of document.querySelectorAll('.nh-offer button, .tour-toast button')) if (/^(No thanks|Close|Dismiss)$/i.test(b.textContent.trim()) || b.getAttribute('aria-label') === 'Close tour') b.click(); });

  // ---- the file registry (the app's own IMPORT and EXPORT read it)
  const reg = await page.evaluate(() => ({ imp: window.ccAddons.importers().filter((e) => e.addon === 'circuit').map((e) => [e.id, e.label, e.extensions.join(' ')]), exp: window.ccAddons.exporters().filter((e) => e.addon === 'circuit').map((e) => [e.id, e.label, e.extension]), cmds: ['IMPORT', 'EXPORT'].map((n) => window.cadcraft.commands.has(n)) }));
  console.log('  importers: ' + JSON.stringify(reg.imp) + '\n  exporters: ' + JSON.stringify(reg.exp));
  ok(reg.imp.length === 3 && reg.imp.some((r) => r[2] === '.circuit.json') && reg.imp.some((r) => r[2] === '.asc') && reg.imp.some((r) => r[2] === '.kicad_sch'), 'three importers are in the registry: .circuit.json, .asc, .kicad_sch');
  ok(reg.exp.length === 4 && reg.exp.some((r) => r[2] === '.kicad_sch') && reg.exp.some((r) => r[2] === '.circuit.json') && reg.exp.some((r) => r[2] === '.asc') && reg.exp.some((r) => r[2] === '.cir'), 'four exporters are in the registry');
  ok(reg.cmds[0] && reg.cmds[1], 'the app has IMPORT and EXPORT commands (they list the registry)');

  // ---- a .circuit.json sample onto the drawing; CRRUN equals the sheet's run
  await page.evaluate(() => { const s = window.ccCircuit.example(); s.symbols.find((q) => q.type === 'VPULSE').attrs.v1 = '2'; window.ccCircuit.fresh(s); });
  await page.evaluate(() => { for (const d of document.querySelectorAll('dialog[open]')) d.close(); });
  const jsonText = await page.evaluate(async (core) => { const S = await import(core + 'sheet.js'); return JSON.stringify(S.toFile(window.ccCircuit.sheet())); }, CORE);
  const sheetOne = await sheetRun(jsonText, 'ex.circuit.json');
  ok(sheetOne.ok && Math.abs(sheetOne.nets.out - 2) < 1e-6, 'the sheet\'s own run of the .circuit.json: out = 2 V', JSON.stringify(sheetOne));
  const open1 = await page.evaluate(([text]) => window.ccCircuitDrawing.openInto(text, 'ex.circuit.json', { x: 0, y: 0 }), [jsonText]);
  ok(open1.ok && open1.info.parts === 6, '.circuit.json put on the drawing through openInto: 6 parts', JSON.stringify(open1.messages));
  await typeCmd('CRRUN'); await idle();
  const p1 = printedNets(await history());
  let worst = 0; for (const [k, v] of Object.entries(sheetOne.nets)) worst = Math.max(worst, Math.abs((p1[k] ?? NaN) - v));
  ok(Object.keys(p1).length === Object.keys(sheetOne.nets).length && worst < 1e-9, 'CRRUN equals the sheet\'s run of the same file (largest difference ' + worst.toExponential(2) + ' V)', JSON.stringify([p1, sheetOne.nets]));
  await page.evaluate(() => window.cadcraft.host.zoomExtents()); await page.waitForTimeout(300);
  await page.screenshot({ path: path.join(SHOTS, '01-circuit-json-on-drawing.png') });

  // ---- "the drawing already holds a circuit"
  const h0 = await hash();
  const again = await page.evaluate(([text]) => window.ccCircuitDrawing.openInto(text, 'ex.circuit.json', { x: 0, y: 0 }), [jsonText]);
  const nopoint = await page.evaluate(([text]) => window.ccCircuitDrawing.openInto(text, 'ex.circuit.json', null), [jsonText]);
  ok(!again.ok && again.reason === 'overlap' && !nopoint.ok && nopoint.reason === 'holds', 'a second file on the same spot is refused, and with no point too', JSON.stringify([again.reason, nopoint.reason]));
  ok(JSON.stringify(await hash()) === JSON.stringify(h0), 'and the drawing is unchanged (object count and content hash equal)');
  await typeCmd('CRKEPT'); await page.waitForTimeout(150);
  const h1 = await history();
  ok(h1.some((l) => /already holds a circuit \(6 parts\)/.test(l)), 'CRKEPT says the drawing already holds a circuit and asks where', h1.slice(-4).join(' | '));
  await typeCmd('0,0'); await idle();
  const h2 = await history();
  ok(h2.some((l) => /on the circuit already on the drawing\. Nothing was added/.test(l)) && JSON.stringify(await hash()) === JSON.stringify(h0), 'pointing on the circuit: refused in words, nothing added');
  await typeCmd('CRKEPT'); await typeCmd('1400,0'); await idle();
  const h3 = await history();
  ok(h3.some((l) => /A second circuit is now on the drawing/.test(l)) && (await hash()).n > h0.n, 'pointing to a clear place: a second circuit is added and the message says CRRUN reads both');
  await typeCmd('UNDO'); await idle();
  ok(JSON.stringify(await hash()) === JSON.stringify(h0), 'one UNDO takes the second circuit away');

  // ---- save from the drawing and read back (all four kinds)
  const saved = await page.evaluate(async (core) => {
    const FD = await import(core + 'filesdrawing.js'), SIM = await import(core + 'sim.js'), out = {};
    for (const kind of ['circuit', 'asc', 'kicad_sch', 'cir']) { const r = window.ccCircuitDrawing.saveFrom(kind, { name: 'ex', analysis: null }); out[kind] = { ok: r.ok, file: r.filename, len: r.text?.length };
      if (kind !== 'cir') { const back = FD.readCircuitFile(r.text, r.filename), op = SIM.runOp(back.sheet); out[kind].parts = back.sheet?.symbols.length; out[kind].out = op.ok ? op.nets.find((n) => n.name === 'out')?.v : null; out[kind].run = op.ok; } }
    return out;
  }, CORE);
  console.log('  saved from the drawing: ' + JSON.stringify(saved));
  ok(saved.circuit.ok && saved.circuit.file === 'ex.circuit.json' && saved.circuit.parts === 6 && Math.abs(saved.circuit.out - 2) < 1e-6, '.circuit.json saved from the drawing reads back: 6 parts, out = 2 V');
  ok(saved.asc.ok && saved.asc.parts >= 5 && saved.kicad_sch.ok && saved.kicad_sch.parts >= 5, '.asc and .kicad_sch saved from the drawing read back with their parts (the pulse source and the meter are kept as notes where the file kind has no part)', JSON.stringify([saved.asc, saved.kicad_sch]));
  ok(saved.cir.ok && saved.cir.file === 'ex.cir' && saved.cir.len > 40, 'the SPICE deck is written');
  // CRSAVE by the command line downloads a file
  const dl = page.waitForEvent('download', { timeout: 8000 });
  await typeCmd('CRSAVE'); await page.waitForTimeout(100); await typeCmd('J');
  const dfile = await dl.catch(() => null);
  ok(dfile && /\.circuit\.json$/.test(dfile.suggestedFilename()), 'CRSAVE then J downloads a .circuit.json file: ' + (dfile && dfile.suggestedFilename()));
  if (dfile) { const txt = fs.readFileSync(await dfile.path(), 'utf8'); ok(JSON.parse(txt).format === 'cc-circuit', 'the downloaded file is a circuit file'); }

  // ---- registry entries do the work in the page: the importer read() gives content CadCraft's addImported takes; the exporter write() gives text
  await clearDrawing();
  const viaReg = await page.evaluate(async ([asc]) => {
    const imp = window.ccAddons.importers().find((e) => e.addon === 'circuit' && e.extensions.includes('.asc'));
    const got = await imp.read({ name: 'divider.asc', arrayBuffer: async () => new TextEncoder().encode(asc).buffer });
    const { addImported } = await import('/assets/apps/cadcraft/0.14.2/addons/cadcraft-api.js');
    const n = addImported(window.cadcraft.doc, got);
    const exp = window.ccAddons.exporters().find((e) => e.addon === 'circuit' && e.extension === '.kicad_sch'), text = await exp.write(window.cadcraft.doc);
    const byName = window.ccAddons.importerFor('x.kicad_sch'), byName2 = window.ccAddons.importerFor('x.circuit.json');
    return { n, size: window.cadcraft.doc.space.size, kicad: text.slice(0, 20), by: byName && byName.id, by2: byName2 && byName2.id };
  }, [ASC]);
  ok(viaReg.n > 0 && viaReg.size === viaReg.n && /kicad_sch/.test(viaReg.kicad), 'the .asc importer of the registry puts ' + viaReg.n + ' objects on the drawing and the .kicad_sch exporter writes it: ' + viaReg.kicad, JSON.stringify(viaReg));
  ok(viaReg.by && viaReg.by2, 'importerFor finds the importers by the names x.kicad_sch and x.circuit.json', JSON.stringify(viaReg));

  // ---- an .asc sample through openInto, CRRUN equals the sheet's run
  await clearDrawing();
  const sheetAsc = await sheetRun(ASC, 'divider.asc');
  const openAsc = await page.evaluate(([text]) => window.ccCircuitDrawing.openInto(text, 'divider.asc', { x: 0, y: 0 }), [ASC]);
  ok(openAsc.ok && openAsc.kind === 'asc', '.asc put on the drawing through openInto: ' + (openAsc.messages[0] && openAsc.messages[0].vars && openAsc.messages[0].vars.parts) + ' parts', JSON.stringify(openAsc.messages));
  await typeCmd('CRRUN'); await idle();
  const p2 = printedNets((await history()).slice(-12));
  let worst2 = 0; for (const [k, v] of Object.entries(sheetAsc.nets)) worst2 = Math.max(worst2, Math.abs((p2[k] ?? NaN) - v));
  ok(Object.keys(sheetAsc.nets).length > 0 && worst2 < 1e-9, 'CRRUN equals the sheet\'s run of the .asc (largest difference ' + worst2.toExponential(2) + ' V; ' + JSON.stringify(sheetAsc.nets) + ')', JSON.stringify([p2, sheetAsc.nets]));
  const openedKicad = await page.evaluate(([text]) => window.ccCircuitDrawing.openInto(text, 'kicad-divider.kicad_sch', { x: 1600, y: 0 }), [KICAD]);
  ok(openedKicad.ok && openedKicad.kind === 'kicad_sch', 'a .kicad_sch put clear of the first on the same drawing');
  await clearDrawing();

  // ---- a lesson built on the drawing, its first step checked from the drawing
  const lesson = await page.evaluate(async () => {
    const A = window.ccCircuitDrawing, before = window.cadcraft.doc.space.size;
    const empty = await A.checkStepFromDrawing('ohm', 0);
    const placed = await A.lessonToDrawing('ohm', { x: 0, y: 0 }, { step: 0 });
    const chk = await A.checkStepFromDrawing('ohm', 0);
    return { before, emptyOk: empty.ok, placed: placed.ok, n: window.cadcraft.doc.space.size, ok: chk.ok, rows: chk.rows.map((r) => ({ ok: r.ok, got: r.got, want: r.want })), msg: placed.messages?.[0] };
  });
  ok(lesson.before === 0 && !lesson.emptyOk, 'an empty drawing does not pass lesson step 1');
  ok(lesson.placed && lesson.n > 0, 'lesson "ohm", step 1 built on the drawing (' + lesson.n + ' objects)', JSON.stringify(lesson.msg));
  ok(lesson.ok && lesson.rows.length > 0, 'step 1 checked from the drawing passes: ' + JSON.stringify(lesson.rows), JSON.stringify(lesson));
  await page.evaluate(() => window.cadcraft.host.zoomExtents()); await page.waitForTimeout(300);
  await page.screenshot({ path: path.join(SHOTS, '02-lesson-on-drawing.png') });
  await clearDrawing();

  // ---- a fault exercise changes the solved result, not the drawing
  const hb = null;
  const fault = await page.evaluate(async () => {
    const A = window.ccCircuitDrawing, d = window.cadcraft.doc;
    const hashNow = () => { const o = [...d.space.values()].map((e) => JSON.stringify({ ...e, id: 0 })).join('|'); let h = 0; for (let i = 0; i < o.length; i++) h = (h * 31 + o.charCodeAt(i)) | 0; return [d.space.size, h]; };
    const s = await A.startFaultFromDrawing('f-divider', { x: 0, y: 0 }, { rng: () => 0 });
    const h0 = hashNow(), healthy = A.faultReadings({ healthy: true }), faulty = A.faultReadings(), h1 = hashNow();
    const run = A.run(d);
    const answer = A.faultAnswer({ part: s.fault.part, kind: s.fault.kind });
    A.endFault();
    const run2 = A.run(d), h2 = hashNow();
    const out = (r) => r.op.nets.find((n) => n.name === 'out').v;
    return { ok: s.ok, fault: s.fault, h0, h1, h2, healthy: healthy.map((r) => r.value), faulty: faulty.map((r) => r.value), outFaulted: out(run), outHealthy: out(run2), answer: answer.ok };
  });
  console.log('  fault: ' + JSON.stringify({ f: fault.fault, healthy: fault.healthy, faulty: fault.faulty, outFaulted: fault.outFaulted, outHealthy: fault.outHealthy }));
  ok(fault.ok && JSON.stringify(fault.h0) === JSON.stringify(fault.h1) && JSON.stringify(fault.h1) === JSON.stringify(fault.h2), 'the fault exercise leaves the drawing as it was (object count ' + fault.h0[0] + ' and content hash equal before, during and after)');
  ok(fault.healthy.some((v, i) => Math.abs(v - fault.faulty[i]) > 1e-6) && Math.abs(fault.outFaulted - fault.outHealthy) > 0.01, 'the solved result changes with the fault: out ' + fault.outHealthy + ' V healthy, ' + fault.outFaulted + ' V with it');
  ok(fault.answer, 'the right answer is judged right');
  await clearDrawing();

  ok(errors.length === 0, 'no console errors', errors.slice(0, 3).join(' | '));
} catch (e) {
  fail++; console.log('  FAIL crashed — ' + (e.stack || e).toString().slice(0, 800));
  await page.screenshot({ path: path.join(SHOTS, 'crash.png') }).catch(() => {});
  console.log('  history: ' + (await history().catch(() => [])).slice(-8).join(' | '));
} finally {
  await browser.close();
  try { admin('down'); } catch { /* the account stays disabled-able */ }
}
console.log(`\n${pass} passed, ${fail} failed, ${((Date.now() - T0) / 1000).toFixed(1)} s`);
process.exit(fail ? 1 : 0);
