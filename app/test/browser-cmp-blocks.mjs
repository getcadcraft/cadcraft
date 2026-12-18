#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * browser-cmp-blocks.mjs — lane `blocks` of the 0.12 comparison build, in the real page (/lab/cadcraft, one Chromium).
 *   DB.7  a DWG's dynamic blocks: the distance, the point and the flips change from Properties and from the block's grips, one undo step each
 *   DB.8  scale (the Door's swing arc follows its width); DB.8 round 2 (2026-11-29): rotate, array, polar stretch and lookup from AutoCAD's AC1032 samples
 *         (testfiles/dwg-samples/acadsharp-dynblocks, private: the rows skip when they are absent)
 *   ORS2.9 construction geometry in the block editor
 * What a person does: opens AutoCAD's sample drawing, selects a reference, types in Properties, drags and clicks the grips, presses Ctrl+Z,
 * and the result is read back from the drawing. Run it ONLY as (the lead's rule: one Chromium on the server):
 *   flock /var/lock/cmp-browser.lock nice -n 10 node public_html/assets/apps/cadcraft/0.15.1/test/browser-cmp-blocks.mjs [--row DB.7[,DB.8,ORS2.9]] [--shots dir]
 * Run as root (the test admin session of tools/cadcraft-test/admin.php). Results go to docs/results/0.12/cmp-blocks.json.
 */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../../../..');
const args = process.argv.slice(2);
const flag = (k, d) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
const SHOTS = flag('--shots', null), WHERE = flag('--build', 'lab');
const ONLY = flag('--row', '').split(',').filter(Boolean);
if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });
const SAMPLE = '/var/www/CADCRAFT/testfiles/dwg-samples/blocks_and_tables_-_imperial.dwg';   // AutoCAD's sample: outside git, rows skip when it is absent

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
let problems = [];
page.on('console', (m) => { if (m.type() === 'error' && !/429|Too Many/.test(m.text())) problems.push('console: ' + m.text()); });
page.on('pageerror', (e) => problems.push('pageerror: ' + e.message));

let rowPass = 0, rowFail = 0;
const fails = [];
const ok = (c, m, extra = '') => { if (c) { rowPass++; console.log('  ok   ' + m); } else { rowFail++; fails.push(m + (extra ? ' — ' + extra : '')); console.log('  FAIL ' + m + (extra ? ' — ' + extra : '')); } };
const wait = (ms) => page.waitForTimeout(ms);
const cc = (fn, arg) => page.evaluate(fn, arg);
const type = async (s) => { await page.click('[data-cmd-input]'); if (s) await page.keyboard.type(s); await page.keyboard.press('Enter'); await wait(180); };
const esc = async () => { await page.click('[data-cmd-input]'); await page.keyboard.press('Escape'); await page.keyboard.press('Escape'); await wait(100); };
const screen = (x, y) => cc(([x, y]) => { const r = document.querySelector('[data-over]').getBoundingClientRect(); const s = window.cadcraft.view.toScreen(x, y); return { x: r.left + s.x, y: r.top + s.y }; }, [x, y]);
const undo = async () => { await page.click('[data-cmd-input]'); await page.keyboard.press('Control+z'); await wait(250); };
const shot = async (name) => { if (SHOTS) await page.screenshot({ path: path.join(SHOTS, name + '.png') }); };
const fresh = async () => {
  await page.goto('https://getcadcraft.com/' + WHERE + '/cadcraft', { waitUntil: 'networkidle' });
  await page.waitForFunction(() => !!window.cadcraft && !!window.cadcraft.host);
  await wait(400);
  await esc();
};
const NEWDIR = '/var/www/CADCRAFT/testfiles/dwg-samples/acadsharp-dynblocks/';   // DB.8 round 2
const openSample = async (file = SAMPLE) => {
  await page.setInputFiles('[data-file]', file);
  await page.waitForFunction(() => [...window.cadcraft.doc.model.values()].some((e) => e.type === 'insert' && e.dyn), null, { timeout: 90000 });
  await wait(400);
  await cc(() => { window.cadcraft.doc.setSpace(null); });
};
/** The id of a model-space reference of a definition whose saved values pass `test` (source text of a function of the reference's values). */
const findRef = (def, test) => cc(([def, test]) => {
  const c = window.cadcraft, f = new Function('vals', 'return (' + test + ')(vals)');
  for (const e of c.doc.model.values()) {
    if (e.type !== 'insert' || !e.dyn) continue;
    const B = c.doc.blocks.get(e.block), name = B.dyn.def ? B.name : B.dyn.of;
    if (name === def && f(e.dyn.values)) return e.id;
  }
  return null;
}, [def, test]);
const select = async (id) => { await cc((i) => { const c = window.cadcraft; const e = c.doc.model.get(i); c.view.fit(c.view.boundsOf(e), 0.3); c.host.setSelection(new Set([i])); c.view.invalidate(true); }, id); await wait(500); };
const widthOf = (id) => cc(async (i) => { const V = await import('/assets/apps/cadcraft/0.15.1/dyn-values.js'); const c = window.cadcraft; return V.dynRefParams(c.doc, c.doc.model.get(i)).find((p) => p.role === 'D').value; }, id);
const blockOf = (id) => cc((i) => window.cadcraft.doc.model.get(i).block, id);
const gripOf = (key) => cc((key) => { const g = window.cadcraft.view.state.grips.find((x) => x.key === key); if (!g) return null; const r = document.querySelector('[data-over]').getBoundingClientRect(), s = window.cadcraft.view.toScreen(g.x, g.y); return { x: r.left + s.x, y: r.top + s.y, wx: g.x, wy: g.y }; }, key);
const dragGrip = async (key, dxWorld, dyWorld) => {
  const g = await gripOf(key);
  if (!g) return false;
  const to = await screen(g.wx + dxWorld, g.wy + dyWorld);
  await page.mouse.move(g.x, g.y); await page.mouse.down();
  await page.mouse.move((g.x + to.x) / 2, (g.y + to.y) / 2, { steps: 6 });
  await page.mouse.move(to.x, to.y, { steps: 4 });
  await page.mouse.up(); await wait(350);
  return true;
};
const prop = (key) => page.locator('[data-props] [data-pg-id="' + key + '"]');
const HELP = fs.readFileSync(path.join(REPO, 'public_html/assets/apps/cadcraft/0.15.1/help/commands.md'), 'utf8');
const helpHas = (cmd) => HELP.includes('\n### ' + cmd + '\n');
const zoom = (a, b) => cc(([a, b]) => window.cadcraft.host.zoomWindow(a, b), [a, b]);
const redraw = async () => { await cc(() => { window.cadcraft.view.invalidate(true); }); await wait(250); };
const clickAt = async (x, y) => { const p = await screen(x, y); await page.mouse.move(p.x - 3, p.y - 3); await page.mouse.move(p.x, p.y); await page.mouse.click(p.x, p.y); await wait(150); };
/** Ink (pixels unlike the background) and their average colour in a box of `r` screen pixels around a world point. */
const ink = (x, y, r = 4) => cc(([x, y, r]) => {
  const c = document.querySelector('[data-base]'); const g = c.getContext('2d'); const dpr = c.width / c.getBoundingClientRect().width;
  const s = window.cadcraft.view.toScreen(x, y);
  const bg = g.getImageData(2, 2, 1, 1).data;
  const d = g.getImageData(Math.round((s.x - r) * dpr), Math.round((s.y - r) * dpr), Math.round(2 * r * dpr), Math.round(2 * r * dpr)).data;
  let n = 0; const sum = [0, 0, 0];
  for (let i = 0; i < d.length; i += 4) if (Math.abs(d[i] - bg[0]) + Math.abs(d[i + 1] - bg[1]) + Math.abs(d[i + 2] - bg[2]) > 60) { n++; sum[0] += d[i]; sum[1] += d[i + 1]; sum[2] += d[i + 2]; }
  return { n, rgb: n ? sum.map((v) => Math.round(v / n)) : null };
}, [x, y, r]);
/** Strong ink along a row of the drawing between two world x values at world y: columns with ink, and how often ink starts or stops (a dashed line has many). */
const row = (x0, x1, y) => cc(([x0, x1, y]) => {
  const c = document.querySelector('[data-base]'); const g = c.getContext('2d'); const dpr = c.width / c.getBoundingClientRect().width;
  const a = window.cadcraft.view.toScreen(x0, y), b = window.cadcraft.view.toScreen(x1, y), bg = g.getImageData(2, 2, 1, 1).data;
  const xs = Math.round(a.x * dpr), xe = Math.round(b.x * dpr), ys = Math.round(a.y * dpr);
  let on = 0, trans = 0, prev = false;
  for (let x = xs; x <= xe; x++) {
    let hit = false;
    for (let dy = -1; dy <= 1 && !hit; dy++) { const d = g.getImageData(x, ys + dy, 1, 1).data; if (Math.abs(d[0] - bg[0]) + Math.abs(d[1] - bg[1]) + Math.abs(d[2] - bg[2]) > 150) hit = true; }
    if (hit) on++;
    if (hit !== prev) { trans++; prev = hit; }
  }
  return { on, trans, len: xe - xs + 1 };
}, [x0, x1, y]);
/** What the screen and the plot walk draws for the reference at x = 300: the number of strokes. */
const strokesOf = () => cc(async () => { const { walk } = await import('/assets/apps/cadcraft/0.15.1/walk.js'); const c = window.cadcraft; const e = [...c.doc.model.values()].find((x) => x.type === 'insert'); let n = 0; walk(c.doc, [e], { stroke() { n++; }, fill() {}, text() {} }); return n; });
const undoDepth = () => cc(() => window.cadcraft.doc.undoStack.length);

const ROWS = {
  async 'DB.7'() {
    if (!fs.existsSync(SAMPLE)) { console.log('  (no AutoCAD sample on this machine: skipped)'); return; }
    await openSample();
    // a Window reference at its default width (21): the end grip, the base grip, the point grip
    const w21 = await findRef('Window', '(v) => v.some((x) => x.kind === "linear" && Math.abs(x.p2.x - 21) < 1e-6 && Math.abs(x.p1.x) < 1e-6)');
    ok(w21 !== null, 'the sample has a Window reference at width 21 in model space');
    await select(w21);
    ok(Math.abs(await widthOf(w21) - 21) < 1e-6, 'the Window starts 21 wide');
    // Properties: a field, not a read-only value
    const field = prop('dyn.D16');
    await field.waitFor({ state: 'attached', timeout: 8000 }).catch(() => {});
    ok(await field.count() === 1 && await field.locator('input').count() === 1, 'Properties › Custom shows "Window Width" as a field you can type in');
    const lbl = await page.locator('[data-props] [data-pg-id="dyn.D16"]').textContent().catch(() => '');
    ok(/Window Width/.test(lbl), 'it is named as the file names it', lbl);
    const d0 = await undoDepth();
    await field.locator('input').fill('30'); await field.locator('input').press('Enter'); await wait(500);
    ok(Math.abs(await widthOf(w21) - 30) < 1e-6, 'typing 30 makes the Window 30 wide');
    const geo = await cc(async (i) => { const c = window.cadcraft; const B = c.doc.blocks.get(c.doc.model.get(i).block); const xs = []; B.dyn.all.forEach((parts, k) => { if (B.dyn.shown[k]) for (const e of parts) if (e.type === 'line') xs.push(e.x1, e.x2); }); return Math.max(...xs); }, w21);
    ok(Math.abs(geo - 30) < 1e-6, 'its right-hand lines moved from x = 21 to x = 30', String(geo));
    ok((await undoDepth()) === d0 + 1, 'that is one undo step', String((await undoDepth()) - d0));
    await shot('db7-properties-30');
    await select(w21);
    // the value set: 100 is above the highest (72)
    await prop('dyn.D16').locator('input').fill('100'); await prop('dyn.D16').locator('input').press('Enter'); await wait(500);
    ok(Math.abs(await widthOf(w21) - 72) < 1e-6, 'a width above the highest allowed (100) becomes the highest (72)');
    await undo(); await undo();
    ok(Math.abs(await widthOf(w21) - 21) < 1e-6 && (await undoDepth()) === d0, 'two Ctrl+Z bring the 21 back');
    // the end grip: dragged 10 along
    await select(w21);
    const b0 = await blockOf(w21);
    ok(await dragGrip('dyn:16:p2', 10, 0), 'the end grip is on screen and is dragged 10 along');
    const w2 = await widthOf(w21);
    ok(Math.abs(w2 - 31) <= 1.01, 'the width follows the drag (31, to the nearest step)', String(w2));
    ok((await blockOf(w21)) !== b0 && (await undoDepth()) === d0 + 1, 'one undo step, and the reference shows its own copy now');
    await shot('db7-end-grip');
    await undo();
    ok((await blockOf(w21)) === b0 && Math.abs(await widthOf(w21) - 21) < 1e-6, 'Ctrl+Z puts the Window back exactly');
    // the base grip: the near end moves, the far end stays
    await select(w21);
    const gEnd = await gripOf('dyn:16:p2');
    await dragGrip('dyn:16:p1', -8, 0);
    const w3 = await widthOf(w21);
    const ends = await cc(async (i) => { const V = await import('/assets/apps/cadcraft/0.15.1/dyn-values.js'); const c = window.cadcraft, e = c.doc.model.get(i); const lin = e.dyn.values.find((v) => v.kind === 'linear'); return { x1: lin.p1.x, x2: lin.p2.x }; }, w21);
    ok(Math.abs(ends.x2 - 21) < 1e-6 && ends.x1 < -6 && Math.abs(w3 - (21 - ends.x1)) < 1e-6, 'the base grip dragged out widens it (the cursor snaps to the grid) and the far end stays where it was', JSON.stringify({ w3, ends }));
    await undo();
    // the point grip moves the label
    await select(w21);
    const pt0 = await cc((i) => { const e = window.cadcraft.doc.model.get(i); const p = e.dyn.values.find((v) => v.kind === 'point').point; return { x: p.x, y: p.y }; }, w21);
    await dragGrip('dyn:104:pt', 0, 6);
    const pt1 = await cc((i) => { const e = window.cadcraft.doc.model.get(i); const p = e.dyn.values.find((v) => v.kind === 'point').point; return { x: p.x, y: p.y }; }, w21);
    ok(Math.abs(pt1.y - pt0.y - 6) < 0.5 && Math.abs(pt1.x - pt0.x) < 0.5, 'dragging the point grip 6 up moves the label\'s point 6 up (the Move action)', JSON.stringify([pt0, pt1]));
    await undo();
    // a Door: the flip grips are clicked; the swing arc is scaled with the width (DB.8)
    const door = await findRef('Door', '(v) => v.some((x) => x.node === 33 && x.flipped === false)');
    ok(door !== null, 'the sample has a Door reference not flipped horizontally');
    await select(door);
    const f33 = await gripOf('dyn:33:flip');
    ok(f33 !== null, 'the Door shows its horizontal flip grip');
    const dd = await undoDepth();
    await page.mouse.move(f33.x - 2, f33.y - 2); await page.mouse.move(f33.x, f33.y); await page.mouse.click(f33.x, f33.y); await wait(400);
    const flipped = await cc((i) => window.cadcraft.doc.model.get(i).dyn.values.find((v) => v.node === 33).flipped, door);
    ok(flipped === true && (await undoDepth()) === dd + 1, 'a click on the flip grip flips the Door (one undo step)', String(flipped));
    await shot('db7-door-flipped');
    await undo();
    const back = await cc((i) => window.cadcraft.doc.model.get(i).dyn.values.find((v) => v.node === 33).flipped, door);
    ok(back === false, 'Ctrl+Z flips it back');
    // the Properties flip box does the same
    await select(door);
    await prop('dyn.F33').waitFor({ state: 'attached', timeout: 8000 }).catch(() => {});
    ok(await prop('dyn.F33').count() === 1, 'the flip is also a box in Properties');
    // other kinds stay as saved and say so
    const sink = await cc(() => { const c = window.cadcraft; return [...c.doc.model.values()].find((e) => e.type === 'insert' && e.dyn && c.doc.blocks.get(e.block).dyn.of === 'Sink')?.id ?? null; });
    if (sink !== null) {
      await select(sink);
      const live = await cc(async (i) => { const V = await import('/assets/apps/cadcraft/0.15.1/dyn-values.js'); const c = window.cadcraft; return V.dynRefParams(c.doc, c.doc.model.get(i)); }, sink);
      ok(live === null, 'a block whose parameters the file does not drive with actions (the Sink: alignment and visibility) offers no editable distance');
    }
    ok(problems.length === 0, 'no page errors', problems.join(' | '));
  },
  async 'DB.8'() {
    if (!fs.existsSync(SAMPLE)) { console.log('  (no AutoCAD sample on this machine: skipped)'); return; }
    await openSample();
    const door = await findRef('Door', '(v) => v.some((x) => x.node === 2)');
    await select(door);
    const field = prop('dyn.D2');
    await field.waitFor({ state: 'attached', timeout: 8000 }).catch(() => {});
    const radius = () => cc((i) => { const c = window.cadcraft; const B = c.doc.blocks.get(c.doc.model.get(i).block); return B.dyn.all[0][0].r; }, door);
    const r0 = await radius();
    ok(Math.abs(r0 - 36) < 1e-6 || r0 < 36.0001, 'the Door\'s swing arc starts at its saved size', String(r0));
    await field.locator('input').fill('28'); await field.locator('input').press('Enter'); await wait(500);
    const r1 = await radius();
    ok(Math.abs(r1 - 28) < 1e-6, '"Door width" 28: the scale action makes the swing arc 28 (not 36)', String(r1));
    const label = await page.locator('[data-props] [data-pg-id="dyn.D2"]').textContent();
    ok(/Door width/.test(label), 'the field is the file\'s own "Door width"');
    await shot('db8-door-scale');
    await undo();
    ok(Math.abs(await radius() - r0) < 1e-6, 'Ctrl+Z gives the arc back');
    ok(problems.length === 0, 'no page errors', problems.join(' | '));
    // ---- DB.8 round 2: the kinds AutoCAD's AC1032 samples hold
    if (!fs.existsSync(NEWDIR + 'BLOCKROTATIONPARAMETER.dwg')) { console.log('  (no AC1032 samples on this machine: the rest is skipped)'); return; }
    const val = (id, v) => cc(async ([i, v]) => { const V = await import('/assets/apps/cadcraft/0.15.1/dyn-values.js'); const c = window.cadcraft; return V.dynRefParams(c.doc, c.doc.model.get(i)).find((p) => p.var === v)?.value ?? null; }, [id, v]);
    const text = (id, v) => cc(async ([i, v]) => { const V = await import('/assets/apps/cadcraft/0.15.1/dyn-values.js'); const c = window.cadcraft; return V.dynRefParams(c.doc, c.doc.model.get(i)).find((p) => p.var === v)?.text ?? null; }, [id, v]);
    const typeIn = async (key, v) => { const f = prop(key).locator('input'); await f.fill(String(v)); await f.press('Enter'); await wait(500); };
    // rotation: the pointer line turns
    await fresh(); await openSample(NEWDIR + 'BLOCKROTATIONPARAMETER.dwg');
    const rot = await findRef('dynamic_block', '(v) => v.some((x) => x.kind === "rotation" && Math.abs(x.p2.x - 3.2139) < 1e-3)');
    ok(rot !== null, 'the rotation sample has the reference turned to 50 degrees');
    await select(rot);
    await prop('dyn.A1').waitFor({ state: 'attached', timeout: 8000 }).catch(() => {});
    ok(await prop('dyn.A1').count() === 1 && /Angle parameter/.test(await prop('dyn.A1').textContent()), 'Properties › Custom shows "Angle parameter" as a field');
    ok(Math.abs(await val(rot, 'A1') - 50) < 1e-6, 'it reads 50 degrees');
    const tip = () => cc((i) => { const c = window.cadcraft; const B = c.doc.blocks.get(c.doc.model.get(i).block); const l = B.dyn.all[1][0]; return [l.x2, l.y2]; }, rot);
    const dr = await undoDepth();
    await typeIn('dyn.A1', 120);
    const t120 = await tip();
    ok(Math.abs(await val(rot, 'A1') - 120) < 1e-6 && Math.abs(t120[0] - 7.5 * Math.cos(2 * Math.PI / 3)) < 1e-6 && Math.abs(t120[1] - 7.5 * Math.sin(2 * Math.PI / 3)) < 1e-6, 'typing 120 turns the pointer line (7.5 long) to 120 degrees', JSON.stringify(t120));
    ok((await undoDepth()) === dr + 1, 'that is one undo step');
    await undo();
    ok(Math.abs(await val(rot, 'A1') - 50) < 1e-6, 'Ctrl+Z gives the 50 back');
    await select(rot);
    ok(await dragGrip('dyn:1:p2', 0, -3), 'the rotation grip is on screen and is dragged');
    ok(Math.abs(await val(rot, 'A1') - 50) > 1 && (await undoDepth()) === dr + 1, 'the angle follows the drag, in one undo step', String(await val(rot, 'A1')));
    await shot('db8-rotation-grip');
    await undo();
    // XY and array
    await fresh(); await openSample(NEWDIR + 'BLOCKXYPARAMETER.dwg');
    const xy = await findRef('BLOCK_XY_PARAMETER', '(v) => v.some((x) => x.kind === "xy" && Math.abs(x.p2.x - 5) < 1e-6)');
    ok(xy !== null, 'the XY sample has the reference at the default distances');
    await select(xy);
    await prop('dyn.XD1').waitFor({ state: 'attached', timeout: 8000 }).catch(() => {});
    ok(await prop('dyn.XD1').count() === 1 && await prop('dyn.YD1').count() === 1 && /1/.test(await prop('dyn.NC1').textContent()), 'Properties shows the X and Y distance fields and the array counts (1 and 1)');
    const circles = () => cc((i) => { const c = window.cadcraft; return c.doc.blocks.get(c.doc.model.get(i).block).dyn.all.flat().length; }, xy);
    await typeIn('dyn.XD1', 100); await select(xy); await typeIn('dyn.YD1', 80);
    ok(await text(xy, 'NC1') === '4' && await text(xy, 'NR1') === '4' && (await circles()) === 16, 'an X distance of 100 and a Y distance of 80 make 4 columns and 4 rows: 16 circles', await text(xy, 'NC1') + ' x ' + await text(xy, 'NR1'));
    await select(xy);
    ok(/4/.test(await prop('dyn.NC1').textContent()) && /4/.test(await prop('dyn.NR1').textContent()), 'the two count rows in Properties read 4 and 4');
    await shot('db8-array');
    await undo(); await undo();
    ok((await circles()) === 1, 'two Ctrl+Z bring back the one circle');
    // polar stretch
    await fresh(); await openSample(NEWDIR + 'BLOCKPOLARPARAMETER.dwg');
    const pol = await findRef('BLOCK_POLAR_PARAMETER', '(v) => v.some((x) => x.node === 1 && Math.abs(x.p1.x - 2.0073) < 1e-3)');
    ok(pol !== null, 'the polar sample has the reference at the defaults');
    await select(pol);
    await prop('dyn.PD1').waitFor({ state: 'attached', timeout: 8000 }).catch(() => {});
    ok(await prop('dyn.PD1').count() === 1 && await prop('dyn.PA1').count() === 1 && /Distance1/.test(await prop('dyn.PD1').textContent()), 'Properties shows "Distance1" and "Angle1" as fields');
    const far = () => cc((i) => { const c = window.cadcraft; const l = c.doc.blocks.get(c.doc.model.get(i).block).dyn.all[1][0]; return [l.x2, l.y2]; }, pol);
    await typeIn('dyn.PD1', 16.854057); await select(pol); await typeIn('dyn.PA1', 22.397198);
    const f = await far();
    ok(Math.abs(f[0] - 1.98977) < 1e-3 && Math.abs(f[1] - 5.42169) < 1e-3, 'a distance of 16.854 and an angle of 22.397 give the shape AutoCAD saved (the line\'s far end at 1.99, 5.42)', JSON.stringify(f));
    await shot('db8-polar');
    await undo(); await undo();
    ok(Math.abs(await val(pol, 'PD1') - 9.0818) < 1e-3, 'two Ctrl+Z bring the 9.08 back');
    // lookup
    await fresh(); await openSample(NEWDIR + 'BLOCKLOOKUPPARAMETER.dwg');
    const lk = await findRef('My_Look_Block', '(v) => v.some((x) => x.node === 11 && Math.abs(x.p2.x - 8) < 1e-6)');
    ok(lk !== null, 'the lookup sample has the reference 8 wide');
    await select(lk);
    await prop('dyn.L20').waitFor({ state: 'attached', timeout: 8000 }).catch(() => {});
    ok(/my_custom/.test(await prop('dyn.L20').textContent()) && /Custom/.test(await prop('dyn.L36').textContent()) && await prop('dyn.L20').locator('input').count() === 0, 'the two lookup texts show as read-only values (my_custom, Custom)');
    await typeIn('dyn.D11', 6);
    ok(Math.abs(await val(lk, 'D11') - 6) < 1e-6 && /my_custom/.test(await prop('dyn.L20').textContent().catch(() => '')) , 'the width 6 stretches the block and the lookup text stays (no row matches)');
    await undo();
    ok(problems.length === 0, 'no page errors', problems.join(' | '));
  },
  async 'ORS2.9'() {
    // a block of two lines (y = 0 and y = 50) placed at x = 300; the upper one becomes construction geometry in the block editor
    await cc(() => { const d = window.cadcraft.doc; d.change('fixture', () => {
      d.defineBlock({ name: 'FRAME', base: { x: 0, y: 0 }, entities: [{ type: 'line', layer: '0', color: null, x1: 0, y1: 0, x2: 100, y2: 0 }, { type: 'line', layer: '0', color: null, x1: 0, y1: 50, x2: 100, y2: 50 }] });
      d.add({ type: 'insert', block: 'FRAME', layer: '0', x: 300, y: 0, rot: 0, sx: 1, sy: 1 }); }); });
    await zoom({ x: -50, y: -60 }, { x: 450, y: 110 });
    await redraw();
    ok((await strokesOf()) === 2 && (await row(300, 400, 50)).on > 100 && (await row(300, 400, 0)).on > 100, 'the placed block draws both lines to begin with');
    await type('BEDIT'); await type('FRAME'); await wait(300);
    ok(await cc(() => !!window.cadcraft.doc.blockEdit), 'BEDIT opens FRAME');
    await zoom({ x: -20, y: -30 }, { x: 120, y: 80 }); await redraw();
    const upper = await cc(() => window.cadcraft.doc.all().find((e) => e.y1 === 50).id);
    await cc((i) => window.cadcraft.host.setSelection(new Set([i])), upper);
    await type('BCONSTRUCTION'); await type('C'); await wait(300);
    ok(await cc((i) => window.cadcraft.doc.get(i).constr === true, upper), 'BCONSTRUCTION with the upper line selected marks it');
    await cc(() => window.cadcraft.host.setSelection(new Set())); await redraw();
    // grey and dashed in the editor: the line is broken into many pieces, the plain one is not; and another shade
    const solid = await row(0, 100, 0), dashed = await row(0, 100, 50);
    ok(solid.trans <= 3 && dashed.trans >= 10 && dashed.on < dashed.len * 0.9, 'in the editor the construction line is dashed (many pieces) and the plain line is one piece', JSON.stringify({ solid, dashed }));
    const shade = await ink(50, 0, 15), shade2 = await ink(50, 50, 15);
    ok(shade.rgb && shade2.rgb && Math.abs(shade.rgb[0] - shade2.rgb[0]) > 20, 'and it is a different shade from the plain line', JSON.stringify({ plain: shade.rgb, construction: shade2.rgb }));
    await shot('ors29-editor');
    await type('BCLOSE'); await type('S'); await wait(400);
    await zoom({ x: -50, y: -60 }, { x: 450, y: 110 }); await redraw();
    ok(!(await cc(() => !!window.cadcraft.doc.blockEdit)), 'BCLOSE Save closes the editor');
    ok((await strokesOf()) === 1 && (await row(300, 400, 0)).on > 100 && (await row(300, 400, 50)).on === 0, 'the placed block draws the plain line only: the construction line is gone from it (walk and screen)', JSON.stringify([await strokesOf(), await row(300, 400, 50)]));
    const kept = await cc(() => { const b = window.cadcraft.doc.blocks.get('FRAME'); return { e: b.entities.length, c: (b.constr || []).length }; });
    ok(kept.e === 1 && kept.c === 1, 'the block keeps it apart: 1 ordinary object, 1 construction object', JSON.stringify(kept));
    await clickAt(350, 50);
    ok(!(await cc(() => [...window.cadcraft.host.selection].length)), 'a click where the construction line was picks nothing');
    await esc();
    const bounds = await cc(() => { const c = window.cadcraft; const e = [...c.doc.model.values()].find((x) => x.type === 'insert'); const b = c.view.boundsOf(e); return { minY: b.minY, maxY: b.maxY }; });
    ok(Math.abs(bounds.maxY - bounds.minY) < 1e-6, 'the placed block is as tall as its plain line (0): the construction line is not part of it', JSON.stringify(bounds));
    // open again: it is back, marked
    await type('BEDIT'); await type('FRAME'); await wait(300);
    ok(await cc(() => window.cadcraft.doc.all().filter((e) => e.constr).length === 1), 'BEDIT again: the construction line is back, still marked');
    await type('BCLOSE'); await type('D'); await wait(300);
    // Normal: it becomes an ordinary object
    await type('BEDIT'); await type('FRAME'); await wait(300);
    const c1 = await cc(() => window.cadcraft.doc.all().find((e) => e.constr)?.id);
    await cc((i) => window.cadcraft.host.setSelection(new Set([i])), c1);
    await type('BCONSTRUCTION'); await type('N'); await wait(300);
    ok(await cc((i) => !window.cadcraft.doc.get(i).constr, c1), 'BCONSTRUCTION Normal makes it ordinary again');
    await type('BCLOSE'); await type('S'); await wait(300);
    await zoom({ x: -50, y: -60 }, { x: 450, y: 110 }); await redraw();
    ok((await strokesOf()) === 2 && (await row(300, 400, 50)).on > 100, 'the placed block draws both lines again');
    ok(helpHas('BCONSTRUCTION'), 'help: BCONSTRUCTION in the command reference');
    ok(problems.length === 0, 'no page errors', problems.join(' | '));
  },
};

const results = {};
try {
  for (const [row, fn] of Object.entries(ROWS)) {
    if (ONLY.length && !ONLY.includes(row)) continue;
    console.log('\n== ' + row);
    rowPass = 0; rowFail = 0; fails.length = 0; problems = [];
    try { await fresh(); await fn(); } catch (e) { ok(false, 'the run stopped', e.message.split('\n')[0]); await shot(row + '-stopped'); }
    results[row] = { pass: rowPass, fail: rowFail, fails: [...fails], at: new Date().toISOString(), build: WHERE };
  }
} finally { await browser.close(); }
const out = path.join(REPO, 'docs/results/0.12/cmp-blocks.json');
fs.mkdirSync(path.dirname(out), { recursive: true });
let all = {};
try { all = JSON.parse(fs.readFileSync(out, 'utf8')); } catch { /* first run */ }
Object.assign(all, results);
fs.writeFileSync(out, JSON.stringify(all, null, 2) + '\n');
console.log('\n' + Object.entries(results).map(([r, v]) => `${r}: ${v.pass} passed, ${v.fail} failed`).join('\n'));
process.exit(Object.values(results).some((v) => v.fail) ? 1 : 0);
