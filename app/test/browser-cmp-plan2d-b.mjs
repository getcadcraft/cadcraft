#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * browser-cmp-plan2d-b.mjs — 0.12 comparison build, lane plan2d-b: PLAN2D.6 hatch and fill, PLAN2D.7 drafting aids, in the real page
 * (copied harness of browser-ors.mjs). Each row is a run on a freshly loaded /lab/cadcraft. Results: docs/results/0.12/cmp-plan2d-b.json.
 *   flock /var/lock/cmp-browser.lock nice -n 10 node public_html/assets/apps/cadcraft/0.14.2/test/browser-cmp-plan2d-b.mjs [--row 6.1,7.4] [--shots dir]
 * Commands are typed into the command line, objects are picked by clicking where they are drawn, and the result is read back from the
 * drawing (and from the pixels of the drawing canvas where a row is about the screen). One Chromium, nice -n 10, run as root (the test
 * admin session of tools/cadcraft-test/admin.php).
 */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../../../..');
const APP = path.join(REPO, 'public_html/assets/apps/cadcraft/dev');
const args = process.argv.slice(2);
const flag = (k, d) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
const SHOTS = flag('--shots', null), WHERE = flag('--build', 'lab');
const ONLY = flag('--row', '').split(',').filter(Boolean);
if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });
const HELP = fs.readFileSync(path.join(APP, 'help/commands.md'), 'utf8');
const helpHas = (cmd) => HELP.includes('\n### ' + cmd + '\n');

const { chromium } = await import('playwright-core');
const cacheDir = path.join(process.env.HOME || '/root', '.cache/ms-playwright');
const build = fs.readdirSync(cacheDir).filter((d) => /^chromium-\d+$/.test(d)).sort((a, b) => parseInt(b.split('-')[1]) - parseInt(a.split('-')[1]))[0];
const exe = ['chrome-linux64/chrome', 'chrome-linux/chrome'].map((s) => path.join(cacheDir, build, s)).find((p) => fs.existsSync(p));
const admin = JSON.parse(execFileSync('sudo', ['-u', 'www-data', 'php', path.join(REPO, 'tools/cadcraft-test/admin.php'), 'session'], { encoding: 'utf8' }));
const browser = await chromium.launch({ executablePath: exe, args: ['--no-sandbox', '--host-resolver-rules=MAP getcadcraft.com 127.0.0.1'] });
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, serviceWorkers: 'block', acceptDownloads: true });
await ctx.addInitScript(() => { try { delete window.showSaveFilePicker; } catch { /* none */ } });   // FX.609: Save as opens the browser's file picker; these tests read the download
await ctx.addCookies([{ name: admin.name, value: admin.value, domain: 'getcadcraft.com', path: '/', secure: true, httpOnly: true }]);
await ctx.addInitScript(() => { try { localStorage.setItem('cadcraft.tour', 'skipped'); localStorage.setItem('cc-newhere', 'skipped'); localStorage.setItem('cc-autofocus', 'off'); } catch { /* private window */ } });
const page = await ctx.newPage();
page.setDefaultTimeout(30000);
let problems = [];
page.on('console', (m) => { if (m.type() === 'error' && !/429|Too Many/.test(m.text())) problems.push('console: ' + m.text()); });
page.on('pageerror', (e) => problems.push('pageerror: ' + e.message));

// ---- what a person does --------------------------------------------------------------------------------------------------------
let rowPass = 0, rowFail = 0;
const fails = [];
const ok = (c, m, extra = '') => { if (c) { rowPass++; console.log('  ok   ' + m); } else { rowFail++; fails.push(m + (extra ? ' — ' + extra : '')); console.log('  FAIL ' + m + (extra ? ' — ' + extra : '')); } };
const wait = (ms) => page.waitForTimeout(ms);
const cc = (fn, arg) => page.evaluate(fn, arg);
const type = async (s) => { await page.click('[data-cmd-input]'); if (s) await page.keyboard.type(s); await page.keyboard.press('Enter'); await wait(180); };
const enter = () => type('');
const esc = async () => { await page.click('[data-cmd-input]'); await page.keyboard.press('Escape'); await page.keyboard.press('Escape'); await wait(100); };
const history = () => cc(() => document.querySelector('[data-history]')?.textContent || '');
const lastLines = async (n = 6) => (await cc(() => [...document.querySelectorAll('[data-history] li')].map((l) => l.textContent))).slice(-n).join(' | ');
const screen = (x, y) => cc(([x, y]) => { const r = document.querySelector('[data-over]').getBoundingClientRect(); const s = window.cadcraft.view.toScreen(x, y); return { x: r.left + s.x, y: r.top + s.y }; }, [x, y]);
const clickAt = async (x, y) => { const p = await screen(x, y); await page.mouse.move(p.x - 3, p.y - 3); await page.mouse.move(p.x, p.y); await page.mouse.click(p.x, p.y); await wait(150); };
const hover = async (x, y) => { const p = await screen(x, y); await page.mouse.move(p.x - 4, p.y + 2); await page.mouse.move(p.x, p.y, { steps: 3 }); await wait(250); };
/** A window dragged from a to b (left to right = window, right to left = crossing). */
/** A window as a person picks one at a "Select objects" prompt: a click on empty space, then the opposite corner (a press-and-drag is a lasso). */
const win = async (a, b) => { await clickAt(a.x, a.y); await clickAt(b.x, b.y); };
const drag = async (a, b) => { const p = await screen(a.x, a.y), q = await screen(b.x, b.y); await page.mouse.move(p.x, p.y); await page.mouse.down(); await page.mouse.move((p.x + q.x) / 2, (p.y + q.y) / 2, { steps: 4 }); await page.mouse.move(q.x, q.y, { steps: 4 }); await page.mouse.up(); await wait(200); };
const ents = () => cc(() => window.cadcraft.doc.all().map((e) => JSON.parse(JSON.stringify(e))));
const selection = () => cc(() => [...window.cadcraft.host.selection]);
const fixture = (fn) => cc(fn);
const zoom = (a, b) => cc(([a, b]) => window.cadcraft.host.zoomWindow(a, b), [a, b]);
/** Pixels of the drawing canvas that differ from the background inside a box of `r` screen pixels around a world point. */
const ink = (x, y, r = 4) => cc(([x, y, r]) => {
  const c = document.querySelector('[data-base]'); const g = c.getContext('2d'); const dpr = c.width / c.getBoundingClientRect().width;
  const s = window.cadcraft.view.toScreen(x, y);
  const bg = g.getImageData(2, 2, 1, 1).data;
  const d = g.getImageData(Math.round((s.x - r) * dpr), Math.round((s.y - r) * dpr), Math.round(2 * r * dpr), Math.round(2 * r * dpr)).data;
  let n = 0, sum = [0, 0, 0];
  for (let i = 0; i < d.length; i += 4) if (Math.abs(d[i] - bg[0]) + Math.abs(d[i + 1] - bg[1]) + Math.abs(d[i + 2] - bg[2]) > 60) { n++; sum[0] += d[i]; sum[1] += d[i + 1]; sum[2] += d[i + 2]; }
  return { n, rgb: n ? sum.map((v) => Math.round(v / n)) : null, bg: [bg[0], bg[1], bg[2]] };
}, [x, y, r]);
/** The reddest pixel (r - b) in a box of `r` screen pixels around a world point: a red line drawn over a blue fill shows, one under it does not. */
const redness = (x, y, r = 3) => cc(([x, y, r]) => {
  const c = document.querySelector('[data-base]'); const g = c.getContext('2d'); const dpr = c.width / c.getBoundingClientRect().width;
  const s = window.cadcraft.view.toScreen(x, y);
  const d = g.getImageData(Math.round((s.x - r) * dpr), Math.round((s.y - r) * dpr), Math.round(2 * r * dpr), Math.round(2 * r * dpr)).data;
  let best = -999; for (let i = 0; i < d.length; i += 4) best = Math.max(best, d[i] - d[i + 2]);
  return best;
}, [x, y, r]);
const redraw = async () => { await cc(() => { window.cadcraft.view.invalidate(true); }); await wait(250); };
const shot = async (name) => { if (SHOTS) await page.screenshot({ path: path.join(SHOTS, name + '.png') }); };
const fresh = async () => {
  await page.goto('https://getcadcraft.com/' + WHERE + '/cadcraft', { waitUntil: 'networkidle' });
  await page.waitForFunction(() => !!window.cadcraft && !!window.cadcraft.host);
  await wait(400);
  await esc();
};
const L = (x1, y1, x2, y2, o = {}) => ({ type: 'line', layer: '0', x1, y1, x2, y2, ...o });


const RECT = (x, y, w, h) => ({ type: 'poly', layer: '0', closed: true, pts: [{ x, y, b: 0 }, { x: x + w, y, b: 0 }, { x: x + w, y: y + h, b: 0 }, { x, y: y + h, b: 0 }] });
const add = (list) => cc((l) => { const d = window.cadcraft.doc; const ids = []; d.change('fixture', () => { for (const e of l) ids.push(d.add(e).id); }); return ids; }, list);
const hatches = async () => (await ents()).filter((e) => e.type === 'hatch');
const setSel = (ids) => cc((ids) => window.cadcraft.host.setSelection(new Set(ids)), ids);
const osnapOff = () => cc(() => { window.cadcraft.host.setOsnap?.(false); });
const gripOf = (id, key) => cc(([id, key]) => { const g = window.cadcraft.view.state.grips.find((q) => q.key === key && (q.id === id || q.entityId === id || true)); return g ? { x: g.x, y: g.y } : null; }, [id, key]);
const { hatchLines } = await import(path.join(APP, 'hatch.js'));
const { realOf } = await import(path.join(APP, 'hatch-real.js'));
const { linkOf } = await import(path.join(APP, 'hatch-assoc.js'));
const near = (a, b, e = 1e-6) => Math.abs(a - b) <= e;

const ROWS = {
  async '6.1'() {   // PLAN2D.6 part 1: the hatch library and pattern editor
    const [rid] = await add([RECT(0, 0, 400, 300)]);
    await zoom({ x: -50, y: -50 }, { x: 450, y: 350 });
    await add([{ type: 'hatch', layer: '0', solid: true, loops: [[0, 0, 400, 0, 400, 300, 0, 300]] }, { type: 'hatch', layer: '0', solid: false, pattern: 'DRAWONLY', pscale: 1, pangle: 0, patdef: [{ angle: 15, x: 0, y: 0, dx: 0, dy: 9, dashes: [4, -2] }], loops: [[500, 0, 600, 0, 600, 100, 500, 100]] }]);
    const hid = (await hatches())[0].id;
    await setSel([hid]);
    await type('HATCHLIB');
    await page.waitForSelector('[data-hatch-lib]');
    const tiles = await cc(() => [...document.querySelectorAll('[data-hl-name]')].map((t) => { const c = t.querySelector('canvas'); const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 3; i < d.length; i += 4) if (d[i] > 0) n++; return { name: t.dataset.hlName, kind: t.dataset.hlKind, ink: n }; }));
    ok(tiles.length >= 20, 'the library lists a tile for every pattern', String(tiles.length));
    ok(['SOLID', 'ANSI31', 'BRICK', 'BRICKSTRETCHER', 'BRICKFLEMISH', 'BRICKSTACK', 'BRICKENGLISH', 'TIMBER'].every((n) => tiles.some((q) => q.name === n)), 'built-in and real-size patterns are there', tiles.map((q) => q.name).join(' '));
    ok(tiles.every((q) => q.ink > 20), 'every tile has a preview drawn', JSON.stringify(tiles.filter((q) => q.ink <= 20)));
    await shot('plan2d6-library');
    await page.click('[data-hl-name="TIMBER"]');
    ok(await page.$eval('[data-hl-seq]', (i) => i.value) === '20, 50, 20, 100', 'timber shows its gap and board sizes as a list');
    ok(!!(await page.$('[data-hl-default]')), 'and says they are starting sizes to change');
    await page.fill('[data-hl-seq]', '10, 30, 10, 60'); await page.dispatchEvent('[data-hl-seq]', 'change'); await wait(150);
    ok(await page.$eval('[data-hl-seq]', (i) => i.value) === '10, 30, 10, 60' && !(await page.$('[data-hl-default]')), 'editing the sizes keeps them and drops the default note');
    await page.click('[data-hl-name="BRICKSTRETCHER"]');
    ok(await page.$eval('[data-hl-length]', (i) => i.value) === '225' && await page.$eval('[data-hl-height]', (i) => i.value) === '75' && await page.$eval('[data-hl-joint]', (i) => i.value) === '10', 'brick shows 225 x 75 with a 10 joint as fields');
    await page.click('[data-hl-name="ANSI31"]');
    await page.click('[data-hl-act="edit"]');
    await page.waitForSelector('[data-hl-row="0"][data-hl-f="dy"]');
    const bigInk = () => cc(() => { const c = document.querySelector('[data-hl-big]'); const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 3; i < d.length; i += 4) if (d[i] > 0) n++; return n + ':' + c.toDataURL().length + ':' + c.toDataURL().slice(-60); });
    const ink1 = await bigInk();
    await page.fill('[data-hl-row="0"][data-hl-f="angle"]', '90');
    await wait(150);
    const ink2 = await bigInk();
    ok(ink1 && ink2 && ink2 !== ink1, 'changing a row changes the live preview', ink1 + ' -> ' + ink2);
    await page.fill('[data-hl-row="0"][data-hl-f="angle"]', '45');
    await page.fill('[data-hl-row="0"][data-hl-f="dy"]', '0');
    ok(await page.$eval('[data-hl-row="0"][data-hl-f="dy"]', (i) => i.classList.contains('is-invalid')), 'a spacing of 0 is marked invalid');
    await page.fill('[data-hl-row="0"][data-hl-f="dy"]', '8');
    await page.click('[data-hl-act="addline"]');
    await page.fill('[data-hl-row="1"][data-hl-f="angle"]', '135'); await page.fill('[data-hl-row="1"][data-hl-f="dy"]', '8'); await page.fill('[data-hl-row="1"][data-hl-f="dashes"]', '6, -2');
    await page.fill('[data-hl-name="edit"]', 'zz test');
    await page.click('[data-hl-act="save-mine"]');
    const mine = await cc(() => localStorage.getItem('cadcraft.hatchlib'));
    ok(mine && mine.includes('ZZ_TEST') && JSON.parse(mine).ZZ_TEST.lines.length === 2, 'Save to my patterns keeps it in this browser', mine && mine.slice(0, 120));
    const [dl] = await Promise.all([page.waitForEvent('download'), page.click('[data-hl-act="export-ed"]')]);
    const txt = fs.readFileSync(await dl.path(), 'utf8');
    ok(/^\*ZZ_TEST/.test(txt) && txt.split('\n').filter(Boolean).length === 3 && /6, -2/.test(txt), 'Export writes a .pat file', txt);
    await page.click('[data-hl-act="save-drawing"]');
    await wait(200);
    const h = (await hatches())[0];
    ok(h.pattern === 'ZZ_TEST' && h.patdef?.length === 2 && h.solid === false && h.pscale === 1, 'Add to this drawing: the selected hatch takes the pattern and carries its lines', JSON.stringify({ p: h.pattern, d: h.patdef?.length, s: h.solid }));
    ok((await cc(() => window.cadcraft.engine.hatch.pattern)) === 'ZZ_TEST', 'and HATCH will make it from now on');
    await page.click('[data-hl-act="back"]');
    await page.selectOption('[data-hl-filter]', 'drawing');
    ok(!!(await page.$('[data-hl-name="DRAWONLY"][data-hl-kind="drawing"]')) && !(await page.$('[data-hl-name="ANSI31"]')), 'a pattern only the drawing carries is listed under "In this drawing"');
    await page.selectOption('[data-hl-filter]', 'all');
    await page.click('[data-hl-name="BRICKFLEMISH"]');
    await page.click('[data-hl-act="use"]');
    ok((await cc(() => window.cadcraft.engine.hatch.pattern)) === 'BRICKFLEMISH' && (await cc(() => window.cadcraft.engine.hatch.real?.bond)) === 'flemish', 'Use for new hatches sets HATCH to Flemish brick');
    await page.click('[data-hl-act="apply"]');
    const h2 = (await hatches())[0];
    ok(h2.pattern === 'BRICKFLEMISH' && realOf(h2)?.bond === 'flemish' && h2.patdef.length > 0, 'Apply to selected changes the selected hatch to it, with its sizes', JSON.stringify(h2.pattern));
    await page.click('[data-hl-close]');
    await wait(100);
    ok(!(await page.$('[data-hatch-lib]')), 'the dialog closes');
    ok(helpHas('HATCHLIB'), 'help: HATCHLIB');
  },
  async '6.2'() {   // PLAN2D.6 part 2: grips on a hatch
    const [rid] = await add([RECT(0, 0, 400, 300)]);
    await zoom({ x: -100, y: -100 }, { x: 600, y: 450 });
    await osnapOff();
    await type('HATCH'); await clickAt(200, 150); await enter();
    let h = (await hatches())[0];
    ok(h && h.assoc === true && linkOf(h), 'a hatch made inside the rectangle is linked to it');
    await setSel([h.id]); await wait(200);
    const keys = await cc(() => window.cadcraft.view.state.grips.map((g) => g.key));
    ok(['l0_0', 'l0_1', 'l0_2', 'l0_3', 'o'].every((k) => keys.includes(k)), 'the hatch shows a grip at each corner and one for its origin', keys.join(','));
    const g = await gripOf(h.id, 'l0_2');
    ok(g && near(g.x, 400) && near(g.y, 300), 'the corner grip is on the corner', JSON.stringify(g));
    await drag({ x: 400, y: 300 }, { x: 520, y: 380 });
    const poly = (await ents()).find((e) => e.type === 'poly'); h = (await hatches())[0];
    ok(poly && near(poly.pts[2].x, 520, 0.05) && near(poly.pts[2].y, 380, 0.05), 'dragging a corner of a linked hatch reshapes its boundary rectangle', JSON.stringify(poly?.pts));
    ok(h.assoc === true && linkOf(h) && near(h.loops[0][4], 520, 0.05) && near(h.loops[0][5], 380, 0.05), 'and the hatch follows and stays linked', JSON.stringify(h.loops));
    await type('U'); await wait(150);
    const poly2 = (await ents()).find((e) => e.type === 'poly');
    ok(near(poly2.pts[2].x, 400), 'one undo takes it all back');
    // origin grip (a hatch whose origin is not on a corner)
    await add([{ type: 'hatch', layer: '0', solid: false, pattern: 'ANSI31', pscale: 1, pangle: 0, ox: 150, oy: 120, loops: [[100, 100, 300, 100, 300, 250, 100, 250]] }]);
    const oh = (await hatches()).find((q) => q.ox === 150);
    await setSel([oh.id]); await wait(150);
    const og = await gripOf(oh.id, 'o');
    ok(og && near(og.x, 150) && near(og.y, 120), 'the origin grip is at the pattern origin', JSON.stringify(og));
    await drag({ x: 150, y: 120 }, { x: 187, y: 142 });
    const oh2 = (await hatches()).find((q) => q.id === oh.id);
    ok(near(oh2.ox, 187, 0.5) && near(oh2.oy, 142, 0.5) && oh2.loops[0][0] === 100, 'dragging it slides the pattern and leaves the outline', JSON.stringify({ ox: oh2.ox, oy: oh2.oy }));
    // an unlinked hatch
    await add([{ type: 'hatch', layer: '0', solid: true, loops: [[700, 0, 900, 0, 900, 100, 700, 100]] }]);
    await zoom({ x: -100, y: -100 }, { x: 1000, y: 450 });
    const free = (await hatches()).find((q) => !q.assoc && q.loops[0][0] === 700);
    await setSel([free.id]); await wait(150);
    await drag({ x: 900, y: 100 }, { x: 960, y: 160 });
    const f2 = (await hatches()).find((q) => q.id === free.id);
    ok(near(f2.loops[0][4], 960, 0.05) && near(f2.loops[0][5], 160, 0.05), 'an unlinked hatch reshapes by its own corner grips', JSON.stringify(f2.loops));
  },
  async '6.3'() {   // PLAN2D.6 part 3: a shape that owns its fill
    const [rid] = await add([RECT(0, 0, 400, 300)]);
    await zoom({ x: -100, y: -100 }, { x: 700, y: 450 });
    await osnapOff();
    await setSel([rid]);
    await type('SHAPEFILL'); await type('S');
    let hs = await hatches();
    ok(hs.length === 1 && hs[0].solid && linkOf(hs[0])?.f === 1, 'SHAPEFILL: the shape gets a solid fill it owns', JSON.stringify(hs.map((q) => ({ s: q.solid, f: linkOf(q)?.f }))));
    await esc();
    await clickAt(200, 0);
    ok((await selection()).length === 2, 'clicking the shape selects the shape and its fill', String((await selection()).length));
    await type('MOVE'); await clickAt(0, 0); await clickAt(100, 50);
    const poly = (await ents()).find((e) => e.type === 'poly'); hs = await hatches();
    ok(near(poly.pts[0].x, 100, 0.05) && near(poly.pts[0].y, 50, 0.05) && near(hs[0].loops[0][0], 100, 0.05) && near(hs[0].loops[0][1], 50, 0.05), 'MOVE takes both', JSON.stringify([poly.pts[0], hs[0].loops[0].slice(0, 2)]));
    await esc();
    // the Properties panel
    await clickAt(300, 50); await wait(400);
    const hasKind = await cc(() => { const s = [...document.querySelectorAll('select')].find((x) => [...x.options].some((o) => /Brick at real size/.test(o.text))); if (s) s.setAttribute('data-test-fill', '1'); return !!s; });
    ok(hasKind, 'Properties shows a Fill section with brick and timber at real size');
    if (hasKind) {
      await cc(() => { const el = document.querySelector('[data-test-fill]'); el.value = 'brick'; el.dispatchEvent(new Event('change', { bubbles: true })); }); await wait(400);
      hs = await hatches();
      ok(hs.length === 1 && realOf(hs[0])?.kind === 'brick' && hs[0].patdef?.length > 0 && linkOf(hs[0])?.f === 1, 'choosing Brick in Properties changes the same hatch to real-size brick', JSON.stringify(hs.map((q) => q.pattern)));
      await shot('plan2d6-fill-brick');
    }
    // stretch by a grip: both change
    await esc(); await clickAt(300, 50);
    const gv = await gripOf(rid, 'v2');
    await drag({ x: 500, y: 350 }, { x: 600, y: 420 });
    const p2 = (await ents()).find((e) => e.type === 'poly'); hs = await hatches();
    ok(near(p2.pts[2].x, 600, 0.05) && near(p2.pts[2].y, 420, 0.05) && near(hs[0].loops[0][4], 600, 0.05) && near(hs[0].loops[0][5], 420, 0.05) && linkOf(hs[0]), 'stretching the shape by a grip reshapes its fill', JSON.stringify([p2.pts[2], hs[0].loops[0]]));
    await esc();
    await clickAt(300, 50);
    await type('ERASE');
    ok((await ents()).length === 0, 'ERASE takes the shape and its fill together', String((await ents()).length));
    await type('U'); await wait(150);
    ok((await ents()).length === 2, 'one undo brings both back');
    ok(helpHas('SHAPEFILL'), 'help: SHAPEFILL');
  },
  async '6.4'() {   // PLAN2D.6 part 4: brick and timber at real size
    await add([RECT(0, 0, 900, 300)]);
    await zoom({ x: -100, y: -100 }, { x: 1000, y: 400 });
    await osnapOff();
    await type('HATCH'); await type('RS'); await type('B');
    const lines = await lastLines(8);
    ok(/225/.test(lines) && /starting values/.test(lines), 'the brick prompt shows 225 x 75 with a 10 joint, as starting values', lines);
    await enter(); await enter(); await enter(); await enter();   // bond, length, height, joint: the defaults
    await clickAt(450, 150); await enter();
    let h = (await hatches())[0];
    const r = h && realOf(h);
    ok(h && r?.length === 225 && r.height === 75 && r.joint === 10 && r.bond === 'stretcher' && h.pscale === 1, 'a brick hatch at real size: 225 x 75, joint 10, not a scale', JSON.stringify(r));
    const segs = hatchLines(h);
    const hl = segs.filter((s) => Math.abs(s.y1 - s.y2) < 1e-9).map((s) => +(s.x2 - s.x1).toFixed(3));
    ok(segs.length > 40 && hl.every((v) => v <= 215 + 1e-6) && hl.some((v) => near(v, 215, 1e-6)), 'the bricks are 215 long (225 less the 10 joint) on the drawing', String(segs.length));
    await redraw();
    ok((await ink(100, 100, 30)).n > 20, 'and it draws on screen');
    await shot('plan2d6-brick');
    // change the sizes in Properties
    await setSel([h.id]); await wait(400);
    const lenField = await cc(() => { const l = [...document.querySelectorAll('label')].find((x) => /Brick length with joint/.test(x.textContent)); const i = l && (document.getElementById(l.htmlFor) || l.querySelector('input')); if (i) i.setAttribute('data-test-len', '1'); return !!i; });
    ok(lenField, 'Properties › Real size has the brick length');
    if (lenField) {
      await page.fill('[data-test-len]', '440'); await page.dispatchEvent('[data-test-len]', 'change'); await wait(300);
      h = (await hatches())[0];
      ok(realOf(h)?.length === 440 && hatchLines(h).filter((s) => Math.abs(s.y1 - s.y2) < 1e-9).every((s) => s.x2 - s.x1 <= 430 + 1e-6), 'changing the length changes the bricks (440 long, 430 bodies)', JSON.stringify(realOf(h)));
    }
    // timber
    await add([RECT(0, -500, 500, 380)]);
    await zoom({ x: -100, y: -600 }, { x: 1000, y: 400 });
    await type('HATCH'); await type('RS'); await type('T');
    ok(/20, 50, 20, 100/.test(await lastLines(6)), 'the timber prompt shows 20, 50, 20, 100');
    await enter();
    await clickAt(250, -300); await enter();
    const t = (await hatches()).find((q) => realOf(q)?.kind === 'timber');
    ok(t && realOf(t).seq.join() === '20,50,20,100' && JSON.stringify([...new Set(hatchLines(t).map((s) => ((Math.round(s.y1 * 1000) / 1000 % 190) + 190) % 190))].sort((a, b) => a - b)) === '[0,20,70,90]', 'a timber hatch from gap and board sizes (board edges at 20, 70, 90 and 190, repeating every 190)', t ? JSON.stringify([...new Set(hatchLines(t).map((s) => ((Math.round(s.y1 * 1000) / 1000 % 190) + 190) % 190))].sort((a, b) => a - b)) + ' of ' + hatchLines(t).length : 'no timber hatch: ' + JSON.stringify((await hatches()).map((q) => q.pattern)) + await lastLines(4));
  },
  async '6.5'() {   // PLAN2D.6 part 5: RECTANG and PLINE with the fill option
    await zoom({ x: -100, y: -100 }, { x: 800, y: 500 });
    await osnapOff();
    await type('RECTANG'); await type('F');
    await type('S');
    await clickAt(0, 0); await clickAt(300, 200);
    let e = await ents();
    ok(e.filter((q) => q.type === 'poly').length === 1 && e.filter((q) => q.type === 'hatch').length === 1 && linkOf(e.find((q) => q.type === 'hatch'))?.f === 1, 'RECTANG with Fill Solid draws a rectangle with its own fill', JSON.stringify(e.map((q) => q.type)));
    await type('U'); await wait(150);
    ok((await ents()).length === 0, 'one undo removes both');
    await type('PLINE'); await type('F'); await type('H'); await enter(); await type('1');
    await clickAt(400, 0); await clickAt(700, 0); await clickAt(700, 200); await type('C');
    e = await ents();
    const hh = e.find((q) => q.type === 'hatch');
    ok(e.find((q) => q.type === 'poly')?.closed === true && hh && hh.pattern === 'ANSI31' && linkOf(hh)?.f === 1, 'PLINE closed with Fill Hatch gets a hatched fill', JSON.stringify(e.map((q) => q.type)));
    await esc();
    await type('RECTANG'); await clickAt(0, 300); await clickAt(100, 400);
    ok((await ents()).filter((q) => q.type === 'hatch').length === 2, 'the fill stays set for the next shapes (a second rectangle is filled too)');
  },
  async '7.1'() {   // PLAN2D.7 part 1: the wall being drawn shows its length
    await zoom({ x: -200, y: -200 }, { x: 2200, y: 800 });
    await osnapOff();
    await type('WALL'); await clickAt(0, 0);
    await hover(1500, 0);
    const label = await cc(() => window.cadcraft.view.state.preview.find((p) => p.type === 'text')?.s);
    ok(label && /1500/.test(label) && !/1500\.1/.test(label), 'the wall being drawn shows its length on the preview', String(label));
    await hover(1000, 700);
    const l2 = await cc(() => window.cadcraft.view.state.preview.find((p) => p.type === 'text')?.s);
    ok(l2 && /1221|1220/.test(l2), 'and it follows the pointer (1000 across and 700 up is 1221)', String(l2));
    await shot('plan2d7-wall-length');
    await esc();
  },
  async '7.2'() {   // PLAN2D.7 part 2: moving a wall
    await zoom({ x: -300, y: -300 }, { x: 2500, y: 1500 });
    await osnapOff();
    await type('WALL'); await type('0,0'); await type('2000,0'); await enter();
    await type('WALL'); await type('0,1000'); await type('2000,0'); await enter();   // typed points after the first are from the last point
    await esc();
    const walls = (await ents()).filter((q) => q.type === 'insert');
    ok(walls.length === 2, 'two parallel walls', String(walls.length));
    await clickAt(1000, 50);
    ok((await selection()).length === 1, 'the first wall is picked');
    await type('MOVE'); await clickAt(1000, 50);
    await hover(1000, 400);
    await wait(300);
    const prev = await cc(() => window.cadcraft.view.state.preview.map((p) => ({ type: p.type, s: p.s, k: p.k })));
    const lab = prev.find((p) => p.type === 'text');
    ok(lab && Math.abs(parseFloat(lab.s) - 550) < 1 && /next wall/.test(lab.s), 'while moving it shows the clear distance to the next wall (550: the wall is 350 up, the next one 1000, both 100 thick)', JSON.stringify(prev) + ' err=' + await cc(() => window.cadcraft.engine.aidsError));
    await shot('plan2d7-wall-move');
    await type('300');   // a typed distance moves that far along the direction of travel
    const w1 = (await ents()).filter((q) => q.type === 'insert').sort((a, b) => a.y - b.y)[0];
    ok(w1 && near(w1.y, 300, 0.01) && near(w1.x, 0, 0.01), 'a typed distance moves the wall that far in the direction of travel (300 up)', JSON.stringify({ x: w1?.x, y: w1?.y }));
  },
  async '7.3'() {   // PLAN2D.7 part 3: the 3-point rectangle
    await zoom({ x: -100, y: -100 }, { x: 800, y: 600 });
    await osnapOff();
    await type('RECTANG'); await type('3P');
    await clickAt(0, 0); await clickAt(300, 300);
    await hover(0, 300);
    ok(await cc(() => window.cadcraft.view.state.preview.some((p) => p.type === 'poly')), 'the rectangle follows the pointer before the width is set');
    await clickAt(0, 300);
    const p = (await ents()).find((q) => q.type === 'poly');
    const v = (a, b) => ({ x: p.pts[b].x - p.pts[a].x, y: p.pts[b].y - p.pts[a].y });
    ok(p && p.pts.length === 4 && p.closed && near(Math.hypot(v(0, 1).x, v(0, 1).y), 424.264, 0.01) && near(v(0, 1).x * v(0, 3).x + v(0, 1).y * v(0, 3).y, 0, 1e-6) && near(Math.hypot(v(0, 3).x, v(0, 3).y), 212.132, 0.01), '3-point RECTANG: 424 long at 45 degrees, 212 wide, square corners', JSON.stringify(p?.pts));
    await type('WALLRECT'); await type('3P');
    await clickAt(400, 0); await clickAt(700, 0); await clickAt(700, 150);
    const walls = (await ents()).filter((q) => q.type === 'insert');
    ok(walls.length === 4, 'WALLRECT 3Point draws four walls (the first side, then the width)', String(walls.length));
  },
  async '7.4'() {   // PLAN2D.7 part 4: the marker at 0,0
    await zoom({ x: -300, y: -200 }, { x: 300, y: 200 });
    await cc(() => { window.cadcraft.view.grid = false; window.cadcraft.view.invalidate(true); });
    await redraw();
    const before = await ink(0, 0, 12);
    ok(before.n === 0, 'off by default: nothing is drawn at 0,0', JSON.stringify(before));
    ok(!!(await page.$('#cc-originmark')), 'Settings has an Origin marker switch');
    await type('ORIGINMARK'); await type('ON');
    await redraw();
    const after = await ink(0, 0, 12);
    ok(after.n > 8, 'ORIGINMARK ON draws a marker on the origin', JSON.stringify(after));
    await shot('plan2d7-origin');
    ok(await cc(() => document.querySelector('#cc-originmark').checked), 'and the Settings switch shows it');
    await type('ORIGINMARK'); await type('OFF');
    await redraw();
    ok((await ink(0, 0, 12)).n === 0, 'OFF takes it away');
    ok(helpHas('ORIGINMARK'), 'help: ORIGINMARK');
  },
  async '7.5'() {   // PLAN2D.7 part 5: the model background colour
    const bgPx = () => cc(() => { const c = document.querySelector('[data-base]'); const d = c.getContext('2d').getImageData(3, 3, 1, 1).data; return [d[0], d[1], d[2]]; });
    const contrast = () => cc(() => {
      const lum = (c) => { const m = String(c).match(/#([0-9a-f]{6})/i); const v = m ? [0, 2, 4].map((i) => parseInt(m[1].slice(i, i + 2), 16) / 255) : [.5, .5, .5]; const f = v.map((x) => (x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4)); return 0.2126 * f[0] + 0.7152 * f[1] + 0.0722 * f[2]; };
      const k = window.cadcraft.view.colors, r = (a, b) => (Math.max(lum(a), lum(b)) + 0.05) / (Math.min(lum(a), lum(b)) + 0.05);
      return { bg: k.bg, ink: r(k.ink, k.bg), action: r(k.action, k.bg), snap: r(k.snap, k.bg), cross: r(k.cross, k.bg) };
    });
    // the Settings choice: Model background and origin
    await page.click('[data-settings-open]'); await wait(500);
    await page.click('[data-settings-tab="app"]'); await wait(200);
    await cc(() => { const d = document.querySelector('[data-app-settings]'); d.ccShowSetting?.(d.querySelector('[data-cc-draw-aids]')); });
    await wait(300);
    const vis = await cc(() => { const e = document.querySelector('#cc-modelbg'); const r = e && e.getBoundingClientRect(); return !!r && r.width > 20 && r.height > 10; });
    ok(vis, 'Settings shows the Model background box');
    await shot('plan2d7-settings');
    if (vis) {
      await page.selectOption('#cc-modelbg', 'grey'); await wait(250);
      const g = await bgPx();
      ok(Math.abs(g[0] - 128) <= 2 && g[0] === g[1], 'choosing Gray in Settings grays the drawing area', JSON.stringify(g));
      await page.selectOption('#cc-modelbg', 'theme'); await wait(150);
    }
    await page.keyboard.press('Escape'); await wait(200);
    await type('MODELBG'); await type('W');
    await redraw();
    let px = await bgPx(), c = await contrast();
    ok(px.every((v) => v >= 250), 'MODELBG White: the drawing area is white', JSON.stringify(px));
    ok(c.ink >= 7 && c.action >= 3 && c.snap >= 3 && c.cross >= 3, 'crosshair ink and selection, snap and crossing colors stay visible on white', JSON.stringify(c));
    await shot('plan2d7-white');
    await type('MODELBG'); await type('B');
    await redraw();
    px = await bgPx(); c = await contrast();
    ok(px.every((v) => v <= 5) && c.ink >= 7 && c.action >= 3 && c.snap >= 3 && c.cross >= 3, 'Black works too, with visible ink and selection colors', JSON.stringify({ px, c }));
    await type('MODELBG'); await type('C'); await type('#e8d8a0');
    await redraw();
    px = await bgPx(); c = await contrast();
    ok(px[0] === 0xe8 && px[1] === 0xd8 && px[2] === 0xa0 && c.ink >= 7 && c.action >= 3, 'a custom color #e8d8a0', JSON.stringify({ px, c }));
    ok(await page.$eval('#cc-modelbg', (s) => s.value) === 'custom' && await page.$eval('#cc-modelbg-color', (i) => i.value) === '#e8d8a0', 'Settings shows the same choice');
    await fresh();
    px = await bgPx();
    ok(px[0] === 0xe8 && px[1] === 0xd8, 'it is kept in this browser (still custom after a reload)', JSON.stringify(px));
    // select something: the selection color reads on it
    await add([{ type: 'circle', layer: '0', cx: 0, cy: 0, r: 100 }]);
    await zoom({ x: -200, y: -200 }, { x: 200, y: 200 });
    await clickAt(100, 0);
    await redraw(); await shot('plan2d7-custom-selected');
    ok((await selection()).length === 1, 'objects can be picked on it');
    await type('MODELBG'); await type('T');
    await redraw();
    ok(await cc(() => window.cadcraft.view.colors.bg) !== '#e8d8a0', 'Follow the theme takes it back');
  },
};

const results = {};
try {
  for (const [row, fn] of Object.entries(ROWS)) {
    if (ONLY.length && !ONLY.includes(row)) continue;
    console.log('\n== PLAN2D.' + row);
    rowPass = 0; rowFail = 0; fails.length = 0; problems = [];
    try { await fresh(); await fn(); } catch (e) { ok(false, 'the run stopped', e.message.split('\n')[0]); await shot('plan2d-' + row + '-stopped'); }
    for (const p of problems) ok(false, 'no page errors', p);
    results['PLAN2D.' + row] = { pass: rowPass, fail: rowFail, fails: [...fails], at: new Date().toISOString(), build: WHERE };
  }
} finally { await browser.close(); }
const out = path.join(REPO, 'docs/results/0.12/cmp-plan2d-b.json');
fs.mkdirSync(path.dirname(out), { recursive: true });
let all = {};
try { all = JSON.parse(fs.readFileSync(out, 'utf8')); } catch { /* first run */ }
Object.assign(all, results);
fs.writeFileSync(out, JSON.stringify(all, null, 2) + '\n');
console.log('\n' + Object.entries(results).map(([r, v]) => `${r}: ${v.pass} passed, ${v.fail} failed`).join('\n'));
process.exit(Object.values(results).some((v) => v.fail) ? 1 : 0);
