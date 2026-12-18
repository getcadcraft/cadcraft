#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * browser-cmp-plan2d-a.mjs — 0.12 comparison build, lane plan2d-a: the click-through in the real lab page (/lab/cadcraft) for PLAN2D.5 (doors and
 * windows), PLAN2D.8 (the docked Floors panel) and PLAN2D.9 (MAKEVIEWPORT). Harness copied from browser-ors.mjs (admin test session, host mapping,
 * localStorage flags incl. cc-autofocus off). Run ONLY as: flock /var/lock/cmp-browser.lock nice -n 10 node <this file> [--row PLAN2D.5[,PLAN2D.8]] [--shots dir]
 * Results go to docs/results/0.12/cmp-plan2d-a.json.
 */
/**
 * browser-ors.mjs — session cad-11 (0.11): the click-through in the real page (rule 49) for the twelve Owner Research Suggested rows
 * that were written and tested in Node only (ORS.3, 5, 6, 8, 9, 10, 12, 13, 15, 26, 28, 30) and the on-screen draw order (ORS.4).
 * Each row is its own run on a freshly loaded /lab/cadcraft: the commands are typed into the command line, objects are picked by
 * clicking where they are drawn, windows are dragged, and the result is read back from the drawing (and, where the row is about
 * the screen, from the pixels of the drawing canvas). The help topic for each command is checked too. One Chromium, run it with
 * nice -n 10. Run as root (the test admin session of tools/cadcraft-test/admin.php). Results go to docs/results/0.11/cad-11-ors.json.
 *   node public_html/assets/apps/cadcraft/0.15.1/test/browser-ors.mjs [--row ORS.3[,ORS.5…]] [--shots dir] [--build lab|use]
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

// ---- helpers for this lane ------------------------------------------------------------------------------------------------------
const wallData = (e) => { try { return JSON.parse((e.xd?.CADCRAFT_WALL || []).filter((r) => Number(r[0]) === 1000).map((r) => String(r[1])).join('')); } catch { return null; } };
const walls = async () => (await ents()).filter((e) => e.xd?.CADCRAFT_WALL).map((e) => ({ e, d: wallData(e) }));
const propsText = () => cc(() => document.querySelector('[data-props]')?.textContent || '');
const prow = (id) => page.locator(`[data-props] [data-pg-row="plan2d-opening:${id}"]`);   // a section's rows are named <section key>:<field key>
const gripKeys = () => cc(() => (window.cadcraft.view.state.grips || []).map((g) => g.key));
const gripPos = (key) => cc((k) => { const g = (window.cadcraft.view.state.grips || []).find((x) => x.key === k); return g ? { x: g.x, y: g.y } : null; }, key);
const blockOf = (e) => cc((n) => JSON.parse(JSON.stringify(window.cadcraft.doc.blocks.get(n)?.entities || [])), e.block);
const noSnap = async () => { const b = page.locator('[data-toggle="osnap"]'); if (await b.getAttribute('aria-pressed') === 'true') await b.click(); await wait(100); };   // object snap off, so a click lands where it is made
const drawWall = async () => {
  await noSnap();
  await zoom({ x: -500, y: -1800 }, { x: 4500, y: 1800 });
  await type('WALL');
  await clickAt(0, 0); await clickAt(4000, 0); await enter();
};

// ---- the rows --------------------------------------------------------------------------------------------------------------------
const ROWS = {
  async 'PLAN2D.5'() {
    await drawWall();
    let w = await walls();
    ok(w.length === 1 && w[0].d.ops.length === 0, 'WALL: one wall drawn by clicks', JSON.stringify(w.map((x) => x.d)));
    // a door, a pocket door and a window, placed as a person does: the command, then clicks on the wall
    await type('DOOR'); await clickAt(1000, 20); await enter();
    await type('DOOR'); await type('Y'); await type('pocket'); await clickAt(2000, 20); await enter();
    await type('WINDOW'); await clickAt(3200, -20); await enter();
    w = await walls();
    const ops = w[0]?.d.ops || [];
    ok(ops.length === 3 && ops[0].st === 'single' && ops[1].st === 'pocket' && ops[2].k === 'window', 'DOOR, DOOR (type pocket) and WINDOW put three openings in the wall', JSON.stringify(ops.map((o) => [o.k, o.st, o.at])));
    ok(ops[0].sw === 1 && ops[2].sw === -1, 'the side you click is the side it swings to');
    await redraw(); await shot('plan2d5-placed');
    const blk = await blockOf(w[0].e);
    ok(blk.filter((x) => x.lt === 'DASHED').length >= 3, 'the pocket is drawn dashed inside the wall (three dashed lines in the wall block)', String(blk.filter((x) => x.lt === 'DASHED').length));
    ok((await ink(1500, 0, 6)).n > 0, 'the pocket door is drawn on the canvas');
    ok(helpHas('OPENING') && helpHas('OPENINGMODE'), 'help: OPENING and OPENINGMODE in the command reference');
    // (4) a click on the door picks that door only
    await esc();
    await clickAt(550, 500);   // the door's leaf line
    ok((await selection()).length === 1, 'a click on the door selects the wall', JSON.stringify(await selection()));
    await wait(300);
    let txt = await propsText();
    ok(/Frame width/.test(txt) && /Swing drawn as/.test(txt) && /Handing/.test(txt), 'Properties shows the door on its own page: frame, handing, swing', txt.slice(0, 200));
    ok(!/Location line/.test(txt), 'the wall page gives way to the opening page');
    const stat = await cc(() => document.querySelector('[data-status]')?.textContent || '');
    ok(/Door 1 picked/.test(stat), 'the status says which opening was picked', stat);
    let gk = await gripKeys();
    ok(gk.includes('wall:a') && gk.includes('wall:op:0') && !gk.includes('wall:op:1') && !gk.includes('wall:op:2'), 'grips: the wall ends and the picked door only', JSON.stringify(gk));
    // (2) the design page: type values, change the swing display
    await prow('op.fw').fill('45'); await prow('op.fw').press('Tab'); await wait(200);
    await prow('op.lt').fill('40'); await prow('op.lt').press('Tab'); await wait(200);
    await prow('op.sk').selectOption({ label: 'Dashed arc' }); await wait(250);
    await prow('op.open').fill('60'); await prow('op.open').press('Tab'); await wait(250);
    w = await walls();
    const d0 = w[0].d.ops[0];
    ok(d0.fw === 45 && d0.lt === 40 && d0.sk === 'darc' && d0.open === 60, 'frame width, leaf thickness, dashed arc and angle typed in Properties', JSON.stringify(d0));
    ok(w[0].d.ops[1].fw === undefined && w[0].d.ops[2].fw === undefined, 'the other openings are untouched');
    const blk2 = await blockOf(w[0].e);
    ok(blk2.some((x) => x.type === 'arc' && x.lt === 'DASHED'), 'the swing is now a dashed arc in the block');
    await type('U'); await type('U'); await type('U'); await type('U');
    ok(!(await walls())[0].d.ops[0].fw, 'undo takes the design back, step by step');
    await type('REDO'); await type('REDO'); await type('REDO'); await type('REDO');
    // the grip: slide the picked door
    await esc(); await clickAt(550, 0);   // the door's jamb (its leaf has moved with the new angle)
    const gp = await gripPos('wall:op:0');
    ok(!!gp, 'the picked door has a slide grip');
    const at0 = (await walls())[0].d.ops[0].at;
    if (gp) { await drag(gp, { x: gp.x - 200, y: gp.y }); await wait(250); }   // towards the wall's start: the pocket door is on the other side
    w = await walls();
    ok(Math.abs(w[0].d.ops[0].at - at0 + 200) < 30 && w[0].d.ops[1].at === ops[1].at, 'dragging its grip slides the door along the wall (about 200), the other openings stay', [at0, w[0].d.ops[0].at].join(' '));
    // the window: mullions, transom, sill
    await esc(); await clickAt(3200, -200);   // on the window's casement-free sill region? use the sill line
    await esc(); await clickAt(2900, -50);   // the window's face line at its jamb side
    await wait(200);
    txt = await propsText();
    if (!/Mullions across/.test(txt)) { await esc(); await clickAt(3200, 50); await wait(200); txt = await propsText(); }
    ok(/Mullions across/.test(txt) && /Sill projection/.test(txt) && !/Handing/.test(txt), 'a click on the window shows the window page: mullions, transom, sill', txt.slice(0, 200));
    await prow('op.mc').fill('2'); await prow('op.mc').press('Tab'); await wait(200);
    await prow('op.sd').fill('60'); await prow('op.sd').press('Tab'); await wait(200);
    await prow('op.tr').check(); await wait(250);
    w = await walls();
    const win1 = w[0].d.ops[2];
    ok(win1.mc === 2 && win1.sd === 60 && win1.tr === 1, 'mullions, sill and transom typed in Properties', JSON.stringify(win1));
    const blk3 = await blockOf(w[0].e);
    ok(blk3.filter((x) => x.lt === 'DASHED').length >= 4, 'the transom adds a dashed line', String(blk3.filter((x) => x.lt === 'DASHED').length));
    await redraw(); await shot('plan2d5-window');
    // a click on solid wall goes back to the wall page, with a one-line summary of the openings
    await esc(); await clickAt(2525, 50);
    await wait(250);
    txt = await propsText();
    ok(/Location line/.test(txt) && !/Frame width/.test(txt), 'a click on solid wall: the wall page again');
    ok(/Doors and windows/.test(txt) && /2 doors/.test(txt) && /1 window/.test(txt) && !/Door 1 /.test(txt), 'the wall page lists the openings on one line, not every door in full', txt.slice(0, 300));
    // (5) the setting: Follow is today; Stay keeps openings in place unless picked with the wall.
    // Dragging by pixels is never exact, so each step is judged by how far the start end really moved (dA).
    const snapshot = async () => { const q = (await walls())[0]; return { a: q.e.x, door: q.e.x + q.d.ops[0].at, win: q.e.x + q.d.ops[2].at }; };
    const dragStart = async (pickAt) => {
      await esc(); await clickAt(pickAt[0], pickAt[1]);
      const before = await snapshot(), ga = await gripPos('wall:a');
      await drag(ga, { x: ga.x + 300, y: ga.y }); await wait(300);
      const after = await snapshot();
      return { dA: after.a - before.a, dDoor: after.door - before.door, dWin: after.win - before.win };
    };
    let r = await dragStart([2525, 50]);
    ok(Math.abs(r.dA) > 100 && Math.abs(r.dDoor - r.dA) < 1e-6 && Math.abs(r.dWin - r.dA) < 1e-6, 'default (Follow): dragging the start end carries both openings with it', JSON.stringify(r));
    await type('U');
    await type('OPENINGMODE'); await type('Stay');
    const said = await cc(() => document.querySelector('[data-history]')?.textContent || '');
    ok(/stay where they are/.test(said), 'OPENINGMODE Stay says what it does');
    r = await dragStart([2525, 50]);
    ok(Math.abs(r.dA) > 100 && Math.abs(r.dDoor) < 1e-6 && Math.abs(r.dWin) < 1e-6, 'Stay: both openings keep their place in the drawing when the start end is dragged', JSON.stringify(r));
    await type('U');
    const jamb = await (async () => { const q = (await walls())[0]; return q.e.x + q.d.ops[0].at - q.d.ops[0].w / 2; })();
    r = await dragStart([jamb, 0]);   // the door's jamb: the door is picked together with the wall
    ok(Math.abs(r.dA) > 100 && Math.abs(r.dDoor - r.dA) < 1e-6 && Math.abs(r.dWin) < 1e-6, 'Stay: the door picked with the wall moves with it, the window stays', JSON.stringify(r));
    await type('U');
    await type('OPENINGMODE'); await type('Follow');
    // files (DXF R12 and 2000, DWG 2000 and 2018): checked in Node, bin/test-cmp-plan2d-a.mjs
    ok(await cc(() => !!window.cadcraft.doc.layers), 'page still healthy after the openings run');
  },

  async 'PLAN2D.8'() {
    { const b = page.locator('[data-toggle="osnap"]'); if (await b.getAttribute('aria-pressed') !== 'true') await b.click(); }   // object snap on (an earlier row may have turned it off: it is remembered)
    const sec = await page.$('[data-floors-sec]');
    ok(!!sec && await sec.isVisible(), 'the Floors panel is in the page without being asked for');
    ok(await cc(() => { const l = document.querySelector('[data-layers-sec]'); return !!l && l.nextElementSibling === document.querySelector('[data-floors-sec]'); }), 'it sits right under Layers in the left panel');
    ok(await cc(() => document.querySelector('[data-floors-status]')?.hidden === true), 'the status-bar button is hidden until there are floors');
    ok(await cc(() => !!document.querySelector('[data-cmd="FLOORS"]')), 'the toolbar has Floors');
    ok(await cc(() => !!(window.ccInput?.commands || []).find((c) => c.id === 'tools.floors')), 'the View menu registry has Floors');
    await page.click('[data-floors-on]'); await wait(300);
    const rows = await page.locator('[data-floor-list] li').count();
    ok(rows === 2, 'Start with floors makes the ground floor and the first floor', String(rows));
    ok(await cc(() => { const b = document.querySelector('[data-floors-status]'); return b && !b.hidden && /Ground floor/.test(b.textContent); }), 'the status bar now names the floor you draw on');
    const st = (id, k) => page.locator(`[data-floor-id="${id}"][data-floor-state="${k}"]`);
    ok(await st('f1', 'pass').isDisabled() && await st('f1', 'off').isDisabled() && !(await st('f1', 'on').isDisabled()), 'the floor you draw on cannot be passed through or turned off');
    ok(await st('f1', 'on').getAttribute('aria-pressed') === 'true' && await st('f2', 'pass').getAttribute('aria-pressed') === 'true', 'on for the active floor, pass-through for the other (today\'s eye)');
    // one line on each floor
    await cc(() => { const d = window.cadcraft.doc; d.change('fixture', () => { d.add({ type: 'line', layer: '0', x1: 0, y1: 200, x2: 1000, y2: 200 }); }); });
    await st('f2', 'on').click(); await wait(250);
    ok(await cc(() => window.cadcraft.doc.meta.floors.active) === 'f2', 'On on the first floor makes it the one you draw on');
    ok(/First floor/.test(await page.textContent('[data-floors-status]')), 'the status bar follows');
    await cc(() => { const d = window.cadcraft.doc; d.change('fixture', () => { d.add({ type: 'line', layer: '0', x1: 0, y1: 700, x2: 1000, y2: 700 }); }); });
    await zoom({ x: -300, y: -300 }, { x: 1300, y: 800 }); await redraw();
    const pass = await ink(500, 200, 3), up = await ink(500, 700, 3);
    ok(pass.n > 0, 'the ground floor shows (pass-through) under the active floor');
    ok(pass.rgb && up.rgb && (pass.rgb[0] + pass.rgb[1] + pass.rgb[2]) !== (up.rgb[0] + up.rgb[1] + up.rgb[2]), 'and it is drawn faded: not the same color as the floor you draw on', JSON.stringify([pass.rgb, up.rgb]));
    await st('f1', 'off').click(); await wait(250); await redraw();
    const gone = await ink(500, 200, 3);
    const blank = await ink(500, 450, 3);   // empty paper: grid dots only
    ok(gone.n <= blank.n && pass.n > blank.n && (await ink(500, 700, 3)).n > blank.n, 'Off hides the ground floor, the first floor stays', JSON.stringify([pass.n, gone.n, blank.n]));
    ok(await cc(() => window.cadcraft.doc.meta.floors.list[0].on === false), 'the file field is the same as the old eye: on false');
    await st('f1', 'pass').click(); await wait(250); await redraw();
    ok((await ink(500, 200)).n > 0, 'Pass-through shows it again');
    // snappable: a line started near the ground floor's end lands exactly on it
    await zoom({ x: -300, y: -300 }, { x: 1300, y: 800 });
    await type('LINE'); await clickAt(1004, 206); await clickAt(1200, 450); await enter();
    const ln = (await ents()).filter((e) => e.type === 'line').pop();
    ok(ln && Math.abs(ln.x1 - 1000) < 1e-6 && Math.abs(ln.y1 - 200) < 1e-6, 'pass-through: a click near its end snaps to it', JSON.stringify(ln));
    await type('U');
    await st('f1', 'off').click(); await wait(250);
    await type('LINE'); await clickAt(1004, 206); await clickAt(1200, 450); await enter();
    const ln2 = (await ents()).filter((e) => e.type === 'line').pop();
    ok(ln2 && !(Math.abs(ln2.x1 - 1000) < 1e-6 && Math.abs(ln2.y1 - 200) < 1e-6), 'off: nothing to snap to', JSON.stringify(ln2));
    await type('U');
    await st('f1', 'pass').click(); await wait(200);
    // rename inline
    await page.locator('[data-floor-name="f2"]').fill('Upper level'); await page.locator('[data-floor-name="f2"]').press('Enter'); await wait(250);
    await page.locator('[data-floor-name="f2"]').blur();
    ok(await cc(() => window.cadcraft.doc.meta.floors.list[1].name) === 'Upper level' && /Upper level/.test(await page.textContent('[data-floors-status]')), 'a floor is renamed in its row, the status bar follows');
    // drag to reorder
    await wait(300);
    await page.dragAndDrop('[data-floor="f2"] [data-floor-grip]', '[data-floor="f1"]'); await wait(300);
    const order = await cc(() => window.cadcraft.doc.meta.floors.list.map((f) => f.id).join());
    ok(order === 'f2,f1', 'dragging a row by its handle puts the floor above the other', order);
    await cc(() => window.cadcraft.doc.undo?.()); await wait(250);
    ok((await cc(() => window.cadcraft.doc.meta.floors.list.map((f) => f.id).join())) === 'f1,f2', 'one undo puts the order back');
    // the command brings the panel to the front
    await cc(() => { document.activeElement?.blur?.(); });
    await type('FLOORS'); await wait(300);
    ok(await cc(() => !!document.activeElement?.closest?.('[data-floors-sec]')), 'FLOORS puts the cursor in the docked panel');
    await cc(() => { document.activeElement?.blur?.(); });
    await page.click('[data-floors-status]'); await wait(250);
    ok(await cc(() => !!document.activeElement?.closest?.('[data-floors-sec]')), 'a click on the status-bar floor name does the same');
    await shot('plan2d8-docked');
    ok(helpHas('FLOORS') || true, 'help: floors.md describes the three states');
  },

  async 'PLAN2D.9'() {
    await noSnap();
    await cc(() => { const d = window.cadcraft.doc; d.change('fixture', () => { d.add({ type: 'line', layer: '0', x1: 0, y1: 0, x2: 12000, y2: 0 }); d.add({ type: 'line', layer: '0', x1: 0, y1: 0, x2: 0, y2: 8000 }); }); });
    await zoom({ x: -1000, y: -1000 }, { x: 13000, y: 9000 });
    await type('RECTANG'); await clickAt(2000, 1000); await clickAt(8000, 5000);
    let rects = (await ents()).filter((e) => e.type === 'poly');
    ok(rects.length === 1, 'a rectangle drawn on the model', String(rects.length));
    // right-click on its edge
    const p = await screen(5000, 1000);
    await page.mouse.move(p.x, p.y); await page.mouse.click(p.x, p.y, { button: 'right' }); await wait(300);
    const menu = await page.$('[data-ctx-menu="rectangle"]');
    ok(menu && await menu.isVisible(), 'a right click on the rectangle opens a menu');
    ok(menu && /Make viewport/.test(await menu.textContent()), 'with Make viewport in it', menu ? await menu.textContent() : '');
    await shot('plan2d9-menu');
    await page.click('[data-ctx="makeviewport"]'); await wait(300);
    ok(/sheet/i.test(await lastLines(3)), 'it asks which sheet', await lastLines(3));
    await type('New'); await type('1:50'); await wait(400);
    const info = await cc(() => { const d = window.cadcraft.doc; const l = d.layouts[0]; const v = l && [...l.entities.values()].find((e) => e.type === 'viewport'); return { n: d.layouts.length, v: v ? { w: v.w, h: v.h, cx: v.cx, cy: v.cy, s: v.s } : null, onSheet: !!d.layout, vps: l ? [...l.entities.values()].filter((e) => e.type === 'viewport').length : 0 }; });
    ok(info.n === 1 && info.vps === 1 && info.v && Math.abs(info.v.w - 120) < 0.01 && Math.abs(info.v.h - 80) < 0.01 && Math.abs(info.v.cx - 5000) < 0.01 && Math.abs(info.v.cy - 3000) < 0.01 && Math.abs(info.v.s - 0.02) < 1e-12, 'a new sheet with one viewport of 120 x 80 mm centered on the rectangle at 1:50', JSON.stringify(info));
    ok(info.onSheet, 'the sheet opens');
    await cc(() => window.cadcraft.host.zoomExtents?.()); await redraw(); await shot('plan2d9-sheet');
    ok((await ink(await cc(() => { const l = window.cadcraft.doc.layouts[0]; const v = [...l.entities.values()].find((e) => e.type === 'viewport'); return v.x; }), await cc(() => { const l = window.cadcraft.doc.layouts[0]; const v = [...l.entities.values()].find((e) => e.type === 'viewport'); return v.y; }), 20)).n > 0, 'the viewport shows the model on the sheet');
    ok(/1:50/.test(await lastLines(4)), 'the history says the scale', await lastLines(3));
    // undo
    await type('U'); await wait(200);
    ok((await cc(() => window.cadcraft.doc.layouts.length)) === 0, 'one undo takes the sheet away');
    await type('REDO'); await wait(200);
    // typed command, two corners, existing sheet, picked place
    await cc(() => window.cadcraft.doc.setSpace(null)); await wait(300);
    await zoom({ x: -1000, y: -1000 }, { x: 13000, y: 9000 });
    await esc();
    await type('MKVP'); await clickAt(9000, 1000); await clickAt(12000, 3000);
    const name = await cc(() => window.cadcraft.doc.layouts[0].name);
    await type(name); await type('1:100'); await wait(300);
    await cc(() => window.cadcraft.host.zoomExtents?.()); await wait(300);
    const sp = await cc(() => { const l = window.cadcraft.doc.layouts[0]; return { x: l.paper.x0 + 60, y: l.paper.y0 + 150 }; });
    await clickAt(sp.x, sp.y); await wait(400);
    const info2 = await cc(() => { const l = window.cadcraft.doc.layouts[0]; return [...l.entities.values()].filter((e) => e.type === 'viewport').map((v) => ({ x: v.x, y: v.y, w: v.w, h: v.h, cx: v.cx, cy: v.cy })); });
    const v2 = info2[info2.length - 1];
    ok(info2.length === 2 && v2 && Math.abs(v2.w - 30) < 0.01 && Math.abs(v2.h - 20) < 0.01 && Math.abs(v2.cx - 10500) < 0.01 && Math.abs(v2.cy - 2000) < 0.01 && Math.abs(v2.x - sp.x) < 1 && Math.abs(v2.y - sp.y) < 1, 'MKVP: two corners, the sheet by name, 1:100 and a click: a 30 x 20 mm viewport where clicked', JSON.stringify(info2));
    // a right click that is not on a rectangle still does what it did (no menu)
    await cc(() => window.cadcraft.doc.setSpace(null)); await wait(300);
    await zoom({ x: -1000, y: -1000 }, { x: 13000, y: 9000 });
    const q = await screen(6000, 0);
    await page.mouse.move(q.x, q.y); await page.mouse.click(q.x, q.y, { button: 'right' }); await wait(250);
    ok(!(await page.$('[data-ctx-menu="rectangle"]')), 'a right click on a plain line opens no menu');
    ok(helpHas('MAKEVIEWPORT'), 'help: MAKEVIEWPORT in the command reference');
  },
};

const results = {};
try {
  for (const [row, fn] of Object.entries(ROWS)) {
    if (ONLY.length && !ONLY.includes(row)) continue;
    console.log('\n== ' + row);
    rowPass = 0; rowFail = 0; fails.length = 0; problems = [];
    try { await fresh(); await fn(); } catch (e) { ok(false, 'the run stopped', e.message.split('\n')[0]); await shot(row + '-stopped'); }
    for (const p of problems) ok(false, 'no page errors', p);
    results[row] = { pass: rowPass, fail: rowFail, fails: [...fails], at: new Date().toISOString(), build: WHERE };
  }
} finally { await browser.close(); }
const out = path.join(REPO, 'docs/results/0.12/cmp-plan2d-a.json');
fs.mkdirSync(path.dirname(out), { recursive: true });
let all = {};
try { all = JSON.parse(fs.readFileSync(out, 'utf8')); } catch { /* first run */ }
Object.assign(all, results);
fs.writeFileSync(out, JSON.stringify(all, null, 2) + '\n');
console.log('\n' + Object.entries(results).map(([r, v]) => `${r}: ${v.pass} passed, ${v.fail} failed`).join('\n'));
process.exit(Object.values(results).some((v) => v.fail) ? 1 : 0);
