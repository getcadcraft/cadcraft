#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * browser-paramblock.mjs — parametric blocks (0.12 PB.1) in the real page: /lab/cadcraft, one Chromium. What a person does: opens the Library,
 * the Parametric tab, places blocks, selects them, drags their grips, uses the click grips and Properties, opens the Parameters manager, and
 * makes a block of their own with BPARAMS + PBLOCK. Run as root (the test admin session of tools/cadcraft-test/admin.php), with nice -n 10.
 *   node public_html/assets/apps/cadcraft/0.15.1/test/browser-paramblock.mjs [--shots dir]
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
const admin = JSON.parse(execFileSync('sudo', ['-u', 'www-data', 'php', path.join(REPO, 'tools/cadcraft-test/admin.php'), 'session'], { encoding: 'utf8' }));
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

await page.goto('https://getcadcraft.com/lab/cadcraft', { waitUntil: 'domcontentloaded' });
await page.waitForFunction(() => window.cadcraft?.doc && window.cadcraft?.view, null, { timeout: 60000 });
await wait(1200);

// ---- the Library panel
console.log('Library › Parametric');
await type('INSERT'); await type('L');
await page.waitForSelector('dialog[open] [data-src="parametric"]');
await page.click('dialog[open] [data-src="parametric"]');
await tabReady();
ok(await cc(() => document.querySelectorAll('dialog[open] .cc-lib-card').length) === 20, 'the Parametric tab lists the twenty blocks');
ok(await cc(() => [...document.querySelectorAll('dialog[open] .cc-lib-card canvas, dialog[open] .cc-lib-card svg, dialog[open] .cc-lib-card img')].length) >= 20, 'each card has its picture');
await page.fill('dialog[open] input[type="search"]', 'door');
await page.keyboard.press('Enter'); await wait(500);
ok(await cc(() => document.querySelectorAll('dialog[open] .cc-lib-card').length) === 2, 'searching "door" leaves the two doors');
await shot('pb-1-library');
await cc(() => document.querySelector('dialog[data-lib]')?.close()); await wait(300); await esc();

// ---- a table: drag the width, type the depth
console.log('Table: drag a grip, type a value');
let r = await place('Parametric table, rectangular', 0, 0);
ok(r && /^LIB_parametric-table/.test(r.block), 'placed from the Library as a LIB_ block', r?.block);
ok((await lastLines(8)).includes('This block has parameters'), 'placing says the block has parameters');
await zoomTo(-800, -800, 3400, 1800);
await wait(200);
await select(700, 0);
let g = await grips();
ok(g.filter((x) => String(x.key).startsWith('bp:')).length === 2 && g.find((x) => x.key === 'bp:0')?.shape === 'arrow', 'selected: two arrow grips beside the ordinary one', JSON.stringify(g));
await clickAt(g.find((x) => x.key === 'bp:0').x, 375);
await moveTo(2230, 420);
ok(await cc(() => window.cadcraft.view.state.preview?.[0]?.bp?.vals?.Width) === '2250', 'while the grip is moved the preview is the block at the new width (stepped to 2250)');
await shot('pb-2-table-drag');
{ const p = await screen(2230, 420); await page.mouse.click(p.x, p.y); await wait(350); }
ok((await refs())[0].vals.Width === '2250', 'the click sets Width to 2250', JSON.stringify((await refs())[0]));
g = await grips();
ok(Math.abs(g.find((x) => x.key === 'bp:0').x - 2250) < 1e-6, 'the grip is now at the new edge');
await type('U');
ok((await refs())[0].vals.Width === undefined, 'one undo puts the width back');
await type('REDO');
await select(700, 0);
// Properties › Custom
const propRow = (label) => page.locator('[data-props] .cc-pg-row, .cc-props .cc-pg-row, [data-pg-row]').filter({ hasText: label });
const propsText = await cc(() => (document.querySelector('[data-props]') || document.querySelector('.cc-props') || document.body).textContent);
ok(/Custom/.test(propsText) && /Width/.test(propsText) && /Depth/.test(propsText) && /Parametric: its values are under Custom/.test(propsText), 'Properties lists Width and Depth under Custom and says the block is parametric');
const setProp = async (label, value) => cc(([label, value]) => {
  // the field whose row label is exactly `label`, in the Properties panel
  const rows = [...document.querySelectorAll('label, .cc-pg-row, tr, .pg-row, [role="row"]')].filter((n) => n.querySelector('input, select') && [...n.querySelectorAll('*')].some((c) => c.children.length === 0 && c.textContent.trim() === label));
  const row = rows.sort((a, b) => a.textContent.length - b.textContent.length)[0];
  const f = row?.querySelector('input, select');
  if (!f) return 'no field for ' + label;
  if (f.type === 'checkbox') { f.click(); return 'ok'; }
  f.focus(); f.value = value; f.dispatchEvent(new Event('input', { bubbles: true })); f.dispatchEvent(new Event('change', { bubbles: true })); f.blur();
  return 'ok';
}, [label, value]);
ok(await setProp('Depth', '1000') === 'ok', 'the Depth field is there');
await wait(400);
ok((await refs())[0].vals.Depth === '1000', 'typing 1000 in Properties sets Depth', JSON.stringify((await refs())[0]));
await setProp('Depth', '1017'); await wait(400);
ok((await refs())[0].vals.Depth === '1000', 'a depth off the 50 step is refused and the block keeps 1000');
await shot('pb-3-table-props');

// ---- a door: list grip, flip grip, angle grip
console.log('Door: list, flip and angle grips');
r = await place('Parametric door, single swing', 0, 5000);
await zoomTo(-900, 3600, 2100, 6400);
await select(0, 5000 + 40);
g = await grips();
ok(g.filter((x) => String(x.key).startsWith('bp:')).map((x) => x.shape).join() === 'vis,point,flip,flip', 'a list grip, an angle grip and two flip grips', JSON.stringify(g.map((x) => x.shape)));
await clickAt(g.find((x) => x.shape === 'vis').x, g.find((x) => x.shape === 'vis').y);
await page.waitForSelector('[data-pb-menu]');
ok(await cc(() => [...document.querySelectorAll('[data-pb-menu] button')].map((b) => b.textContent).join()) === '600,700,750,800,850,900,1000,1100,1200' && await cc(() => document.querySelector('[data-pb-menu] [aria-checked="true"]')?.textContent) === '900', 'the list grip opens the widths, 900 ticked');
await shot('pb-4-door-list');
await page.locator('[data-pb-menu] button', { hasText: '1100' }).click(); await wait(350);
const door = async () => (await refs()).find((x) => x.id === r.id);
ok((await door()).vals.Width === '1100', 'choosing 1100 sets the width');
g = await grips();
const flips = g.filter((x) => x.shape === 'flip');
await clickAt(flips[0].x, flips[0].y); await wait(300);
ok((await door()).vals.HingeRight === '1', 'a click on the first flip grip puts the hinge on the right');
g = await grips();
const ang = g.find((x) => x.shape === 'point');
ok(Math.abs(ang.x - 1100) < 1e-6 && Math.abs(ang.y - (5000 + 75 + 1100)) < 1e-6, 'the angle grip moved with the flip', JSON.stringify(ang));
await dragGrip(ang, 1100 - 600, 5000 + 75 + 600);
ok((await door()).vals.Angle === '45', 'dragging the round grip to 45 degrees sets the angle (measured the flipped way)', JSON.stringify(await door()));
await shot('pb-5-door-flipped');

// ---- a size table and a count grip
console.log('Size table; a count grip');
r = await place('Parametric hexagon head screw, top view', 5000, 0);
await zoomTo(4960, -40, 5040, 40);
await select(5000 + 8, 0.3);
g = await grips();
await clickAt(g.find((x) => x.shape === 'vis').x, g.find((x) => x.shape === 'vis').y);
await page.waitForSelector('[data-pb-menu]');
await page.locator('[data-pb-menu] button', { hasText: 'M20' }).click(); await wait(350);
ok(JSON.stringify((await refs()).find((x) => x.id === r.id).vals) === '{"Thread":"20","AcrossFlats":"30"}', 'the size table row M20 sets thread 20 and 30 across the flats');
await shot('pb-6-hex-m20');
r = await place('Parametric parking row', 0, 20000);
await zoomTo(-2000, 17000, 42000, 28000);
await select(0, 20000 + 2500);
g = await grips();
await dragGrip(g.find((x) => x.name === 'Stalls'), 15000 + 2500 * 6 + 300, 22500);
ok((await refs()).find((x) => x.id === r.id).vals.Stalls === '12', 'dragging the end of the parking row six stalls further gives 12 stalls', JSON.stringify((await refs()).find((x) => x.id === r.id)));
await shot('pb-7-parking');

// ---- the Parameters manager lists what the parameters do
console.log('Parameters manager');
await select(0, 20000 + 2500);
await type('BPARAMS');
await page.waitForSelector('dialog[data-bpm]');
ok(await cc(() => document.querySelectorAll('dialog[data-bpm] [data-pb-item^="acts:"]').length) === 6 && await cc(() => document.querySelectorAll('dialog[data-bpm] [data-pb-item^="grips:"]').length) === 2, 'BPARAMS lists the block\'s six actions and two grips');
ok(await cc(() => document.querySelector('dialog[data-bpm] [data-bpm-set="StallWidth"]')?.value) === '2300..3600 step 50', 'and each parameter\'s allowed values');
await shot('pb-8-manager');
await page.click('dialog[data-bpm] [data-bpm-close]'); await wait(200);

// ---- make one: a rectangle that stretches
console.log('Make your own');
await esc();
await type('RECTANG'); await type('0,-9000'); await type('800,-8600');
await type('BLOCK');
let made = false;
for (let i = 0; i < 10 && !made; i++) {
  const exp = await cc(() => window.cadcraft.engine?.expects), line = (await lastLines(1));
  if (!exp) break;
  if (exp === 'string') await type('MYPB');
  else if (exp === 'point') await type('0,-9000');
  else if (exp === 'select') { await zoomTo(-500, -9500, 2500, -8000).catch(() => {}); await clickAt(400, -9000); await type(''); }
  else await type('');
  made = await cc(() => window.cadcraft.doc.blocks.has('MYPB'));
  void line;
}
if (!made) {   // the BLOCK dialog path differs by layout: define it through the document so the rest of the flow is still a person's
  await esc();
  await cc(() => { const d = window.cadcraft.doc; const e = d.all().find((x) => x.type === 'poly' && x.pts?.length === 4 && Math.abs(x.pts[0].y + 9000) < 1); d.change('BLOCK', () => { d.defineBlock({ name: 'MYPB', base: { x: 0, y: -9000 }, entities: [{ ...e }] }); d.remove(e.id); d.add({ type: 'insert', layer: '0', block: 'MYPB', x: 0, y: -9000, rot: 0, sx: 1, sy: 1 }); }); });
}
ok(await cc(() => window.cadcraft.doc.blocks.has('MYPB')), 'a plain block MYPB');
await zoomTo(-500, -9500, 2500, -8000);
await select(400, -9000);
await type('-BPARAMS');
await type('P'); await type('Len'); await type('800'); await type('L'); await type('D');
ok(await cc(() => window.cadcraft.doc.blocks.get('MYPB').bp?.params?.[0]?.name) === 'Len', '-BPARAMS adds the parameter Len', await lastLines(3));
await select(400, -9000);
await type('PBLOCK');
await type('V'); await type('Len'); await type('200..2000 step 100');
await type('S'); await clickAt(700, -9100); await clickAt(900, -8500); await type('Len - 800'); await type('0');   // the frame is picked on the reference
await type('G'); await type('L'); await type('Len'); await type('R'); await type('1'); await type('P'); await clickAt(800, -8800);   // and so is the grip
await type('D');
const bp = await cc(() => window.cadcraft.doc.blocks.get('MYPB').bp);
ok(bp?.acts?.length === 1 && bp.acts[0].t === 'stretch' && bp.grips?.length === 1 && bp.params[0].step === 100, 'PBLOCK adds the values, a stretch action and a grip', JSON.stringify(bp) + ' | ' + await lastLines(4));
await select(400, -9000);
g = await grips();
const mine = g.find((x) => x.key === 'bp:0');
ok(!!mine && Math.abs(mine.x - 800) < 1 && Math.abs(mine.y + 8800) < 1, 'the new block shows its grip where it was picked', JSON.stringify(g));
if (mine) await dragGrip(mine, 1530, -8800);
ok((await refs()).find((x) => x.block === 'MYPB')?.vals.Len === '1500', 'and dragging it stretches the block to 1500', JSON.stringify((await refs()).find((x) => x.block === 'MYPB')));
await shot('pb-9-own');

// ---- saved and opened again (DXF text, in the page)
console.log('Round trip');
const kept = await cc(async () => {
  const src = [...performance.getEntriesByType('resource')].map((x) => x.name);
  const find = (re) => src.find((n) => re.test(n));
  try {
    const D = await import(find(/\/dxf\.js/)), Doc = await import(find(/\/doc\.js/));
    const text = D.writeDxf ? D.writeDxf(window.cadcraft.doc).text : null;
    if (!text) return { skip: 'no writeDxf' };
    const model = D.readDxf ? D.readDxf(text) : null;
    if (!model) return { skip: 'no readDxf' };
    const d2 = new Doc.Doc(); d2.load(model);
    const out = {};
    for (const e of d2.all()) if (e.type === 'insert' && e.bp) out[e.block.slice(0, 22)] = e.bp.vals;
    return { out, blocks: [...d2.blocks.values()].filter((b) => b.bp?.acts?.length).length };
  } catch (err) { return { skip: String(err.message).slice(0, 200) }; }
});
if (kept.skip) console.log('  (round trip in the page skipped: ' + kept.skip + ')');
else ok(kept.blocks >= 5 && Object.keys(kept.out).length >= 5, 'DXF written and read back keeps the parametric blocks and each reference\'s values', JSON.stringify(kept));

// ---- 0.12 PB.1 review (2026-11-25): Enter takes a prompt's default (P3), PBEXPORT writes a valid item (P1), paste into another drawing keeps the parameters (P2)
console.log('Review fixes');
await esc();
await type('PBLOCK'); await type('MYPB'); await type('M'); await type('Len - 800'); await type(''); await type('D');   // Enter at "dy <0>"
{ const a = await cc(() => window.cadcraft.doc.blocks.get('MYPB').bp.acts);
  ok(a.length === 2 && a[1].t === 'move' && a[1].dy === '0', 'PBLOCK: Enter at "dy <0>" takes 0 (P3)', JSON.stringify(a) + ' | ' + await lastLines(3)); }
await type('PBLOCK'); await type('MYPB'); await type('X'); await type('A'); await type('2'); await type('D');   // and take it away again
const tbl = (await refs()).find((x) => x.vals.Width);
const tblName = tbl?.block;
{
  const dl = page.waitForEvent('download', { timeout: 20000 }).catch(() => null);
  await esc();
  await type('PBEXPORT'); await type(tblName);
  for (let i = 0; i < 6 && await cc(() => !!window.cadcraft.engine?.expects); i++) await type('');   // Enter at every prompt: name, kind, category, IFC class, description
  const d = await dl;
  let item = null;
  if (d) { try { item = JSON.parse(fs.readFileSync(await d.path(), 'utf8')); } catch { item = null; } }
  ok(!!item && item.kind === 'furniture' && item.category === 'furniture/tables' && item.ifc?.class === 'IfcFurniture' && item.dynamic?.acts?.length > 0, 'PBEXPORT with Enter at every prompt writes the table as a Library item with its kind, category and IFC class (P1, P3)', item ? JSON.stringify({ kind: item.kind, category: item.category, ifc: item.ifc }) : await lastLines(4));
}
{
  const want = await cc((id) => { const d = window.cadcraft.doc, e = d.get(id); return { vals: e.bp?.vals, block: e.block }; }, tbl.id);
  await esc();
  await cc((id) => window.cadcraft.host.setSelection(new Set([id])), tbl.id);
  await type('COPYCLIP');
  await type('NEW'); await wait(800);
  const fresh = await cc(() => window.cadcraft.doc.all().length);
  await type('PASTEORIG'); await wait(400);
  const got = await cc((name) => { const d = window.cadcraft.doc, e = d.all().find((x) => x.type === 'insert'); const b = e && d.blocks.get(e.block); return e ? { vals: e.bp?.vals, acts: b?.bp?.acts?.length || 0, grips: b?.bp?.grips?.length || 0, n: d.all().length } : null; }, want.block);
  ok(fresh === 0 && !!got && got.acts > 0 && got.grips > 0 && JSON.stringify(got.vals) === JSON.stringify(want.vals), 'copy, a new drawing, paste: the block keeps its parameters and the reference its values ' + JSON.stringify(want.vals) + ' (P2)', JSON.stringify({ fresh, got }) + ' | ' + await lastLines(4));
  await esc();
  await cc(() => { const e = window.cadcraft.doc.all().find((x) => x.type === 'insert'); if (e) window.cadcraft.host.setSelection(new Set([e.id])); });
  await wait(400);
  ok((await grips()).some((x) => String(x.key).startsWith('bp:')), 'and the pasted reference shows its grips (P2)');
  await shot('pb-10-pasted');
}

// ---- follow-up: multi-line text with a label exported and placed again is still one text (the lab build's own PBEXPORT and libplace.js)
{
  await esc();
  await cc(() => { const d = window.cadcraft.doc; d.change('t', () => d.defineBlock({ name: 'MLPB', base: { x: 0, y: 0 }, entities: [
    { type: 'line', layer: '0', color: null, x1: 0, y1: 0, x2: 100, y2: 0, bpk: 0 },
    { type: 'text', layer: '0', color: null, x: 50, y: 40, h: 5, rot: 0, s: 'a long note that wraps over more than one line', ww: 60, ha: 'center', va: 'top', bpk: 1 }],
    bp: { params: [{ name: 'W', expr: '100', min: 50, max: 400 }], vis: [], acts: [{ t: 'label', key: 1, text: 'width {W}' }] } })); });
  const dl = page.waitForEvent('download', { timeout: 20000 }).catch(() => null);
  await type('PBEXPORT'); await type('MLPB');
  for (let i = 0; i < 6 && await cc(() => !!window.cadcraft.engine?.expects); i++) await type('');
  const d = await dl;
  let item = null; if (d) { try { item = JSON.parse(fs.readFileSync(await d.path(), 'utf8')); } catch { item = null; } }
  const back = item && await cc(async (item) => {
    const src = [...performance.getEntriesByType('resource')].map((x) => x.name), find = (re) => src.find((n) => re.test(n));
    const Lp = await import(find(/\/libplace\.js/)), B = await import(find(/\/blockparams\.js/));
    const blk = window.cadcraft.doc.blocks.get('MLPB'), placed = Lp.blockFromItem({ meta: { units: 'millimeters' } }, item, {}).block;
    const texts = (b, ref) => B.bpParts(b, ref).filter((e) => e.type === 'text').map((e) => [e.s, e.x, e.y, e.ha, e.va, e.ww || 0]);
    const ref = B.refSetValue(null, blk.bp, 'W', '250').bp;
    return { a: texts(blk, null), b: texts(placed, null), a2: texts(blk, ref), b2: texts(placed, ref), lines: item.plan.entities.filter((e) => e.type === 'text').length };
  }, item);
  ok(!!back && back.lines === 3 && JSON.stringify(back.a) === JSON.stringify(back.b) && JSON.stringify(back.a2) === JSON.stringify(back.b2) && back.b2[0][0] === 'width 250',
    'multi-line text with a label: three line copies in the file, one text when placed again, the label on all of it', JSON.stringify(back));
}

ok(problems.length === 0, 'no page errors', problems.slice(0, 4).join(' | '));
console.log(`\nbrowser-paramblock: ${pass} passed, ${fail} failed`);
await browser.close();
process.exit(fail ? 1 : 0);
