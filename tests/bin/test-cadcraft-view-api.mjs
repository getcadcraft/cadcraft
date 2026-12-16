#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-cadcraft-view-api.mjs — the add-on API of lane VX.4 (add-on API 1.8; docs/ADDONS-SPEC.md §5.4), in Node with stubs:
 *   api.view / api.overlay · c.drag, c.raw({ press }) and api.pointer.tool (pointer-grab.js on the real Engine) · api.draworder ·
 *   gradients with color stops (hatch-gradient.js: parse, serialize, back-compat, painter, SVG, DWG record) · api.fills · opacity.
 *
 *   node bin/test-cadcraft-view-api.mjs [--build dev] [--verbose]
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
const APP = path.join(ROOT, 'public_html/assets/apps/cadcraft', opt('--build', 'dev'));
const FIX = path.join(ROOT, 'tools/addons-test/cadcraft-view');
const VERBOSE = args.includes('--verbose');
const load = (f) => import(pathToFileURL(path.join(APP, f)).href);

const I18n = await load('i18n.js');
I18n.init({ strings: JSON.parse(fs.readFileSync(path.join(APP, 'lang/en.json'), 'utf8')) });
const { Doc } = await load('doc.js');
const Cmd = await load('commands.js');
const HG = await load('hatch-gradient.js');
const AV = await load('addons/api-view.js');
const AP = await load('addons/api-pointer.js');
const AD = await load('addons/api-draworder.js');
const AF = await load('addons/api-fills.js');
const CA = await load('addons/cadcraft-api.js');
const A = await load('addons.js');
const { installPointerGrab } = await load('pointer-grab.js');
const Plot = await load('plot.js');

let pass = 0, fail = 0;
const ok = (c, name, extra = '') => { if (c) { pass++; if (VERBOSE) console.log('  ok  ' + name); } else { fail++; console.log('  FAIL ' + name + (extra ? ' — ' + extra : '')); } };
const near = (a, b, tol = 1e-6) => Math.abs(a - b) <= tol * Math.max(1, Math.abs(b));
const section = (s) => console.log('\n' + s);
const tick = () => new Promise((r) => setTimeout(r, 0));
const settle = async () => { for (let i = 0; i < 8; i++) await tick(); };
if (!VERBOSE) console.warn = () => {};
const warned = [];
const realWarn = console.warn;
console.warn = (...a) => { warned.push(a.map(String).join(' ')); if (VERBOSE) realWarn(...a); };

// ---------------------------------------------------------------------------------------------- a view that does what View does
class FakeView {
  constructor(doc) {
    Object.assign(this, { doc, cx: 0, cy: 0, zoom: 2, tw: 0, w: 800, h: 600, W: 800, H: 600, x0: 0, y0: 0, dpr: 1, over: new EventTarget(), state: { cursor: null, snap: null, crosshair: true }, extraOverlay: null, panes: null });
    this.after = new Set(); this.inval = 0; this.over.getBoundingClientRect = () => ({ left: 100, top: 50 });
  }
  toScreen(x, y) {
    if (!this.tw) return { x: (x - this.cx) * this.zoom + this.w / 2, y: this.h / 2 - (y - this.cy) * this.zoom };
    const c = Math.cos(this.tw), s = Math.sin(this.tw), dx = x - this.cx, dy = y - this.cy;
    return { x: this.w / 2 + this.zoom * (c * dx + s * dy), y: this.h / 2 - this.zoom * (-s * dx + c * dy) };
  }
  toWorld(sx, sy) {
    const u = (sx - this.w / 2) / this.zoom, v = (this.h / 2 - sy) / this.zoom;
    if (!this.tw) return { x: u + this.cx, y: v + this.cy };
    const c = Math.cos(this.tw), s = Math.sin(this.tw);
    return { x: this.cx + c * u - s * v, y: this.cy + s * u + c * v };
  }
  invalidate() { this.inval++; }
  onAfterFrame(fn) { this.after.add(fn); return () => this.after.delete(fn); }
  frame() { for (const f of [...this.after]) f(this); }
  insideEntered() { return true; }
}

// ---------------------------------------------------------------------------------------------- api.view
section('api.view');
const doc = new Doc();
const view = new FakeView(doc);
const offs = [];
const ctx = { doc, view };
const apis = AV.makeViewApis({ ctx, track: (f) => offs.push(f), addonId: 'test' });
const V = apis.view;
{
  const w = V.toWorld({ x: 400, y: 300 });
  ok(near(w.x, 0) && near(w.y, 0), 'toWorld of the middle of the drawing area is the view center');
  const s = V.toScreen({ x: 10, y: 5 });
  ok(near(s.x, 420) && near(s.y, 290), 'toScreen: CSS pixels from the top-left, y down');
  const back = V.toWorld(V.toScreen({ x: 12.5, y: -7.25 }));
  ok(near(back.x, 12.5) && near(back.y, -7.25), 'toWorld(toScreen(p)) = p');
  ok(V.scale() === 2, 'scale() = pixels per drawing unit');
  const b = V.box();
  ok(near(b.min.x, -200) && near(b.max.x, 200) && near(b.min.y, -150) && near(b.max.y, 150), 'box() is the visible world box');
  ok(V.size().w === 800 && V.size().h === 600, 'size()');
  ok(V.space() === 'model', 'space() is "model"');
  ok(JSON.stringify(V.units()) === '{"unit":"","mmPerUnit":1}', 'units() of a drawing that says nothing: one unit = 1 mm');
  doc.meta.units = 'inches';
  ok(V.units().unit === 'in' && V.units().mmPerUnit === 25.4, 'units() of the model: doc.meta.units');
  doc.meta.units = '';
  let threw = null; try { V.toScreen({ x: NaN, y: 1 }); } catch (e) { threw = e; }
  ok(threw && /finite/.test(threw.message), 'a bad point is refused');
  view.tw = Math.PI / 2;
  const t = V.toWorld(V.toScreen({ x: 3, y: 4 }));
  const bt = V.box();
  ok(near(t.x, 3) && near(t.y, 4) && near(bt.max.x, 150) && near(bt.max.y, 200), 'a turned view: round trip and the box of the turned corners');
  view.tw = 0;
}
{
  doc.addLayout?.({ name: 'Sheet1', paper: { w: 297, h: 210, unit: 'mm' } });
  doc.change?.('x', () => doc.setLayouts([...doc.layouts, { name: 'A3', paper: { w: 420, h: 297, unit: 'in', x0: 0, y0: 0 }, entities: new Map() }]));
  doc.setSpace('A3');
  ok(V.space() === 'A3', 'space() on a sheet is its name');
  ok(V.units().unit === 'in' && V.units().mmPerUnit === 25.4, 'units() on a sheet: the paper unit');
  doc.setSpace(null);
  ok(V.space() === 'model', 'back to the model');
}
{
  let n = 0, last = null;
  const off = V.onChange((s) => { n++; last = s; });
  view.frame();
  ok(n === 0, 'onChange: no change, no call');
  view.zoom = 4; view.frame(); view.frame();
  ok(n === 1 && last.scale === 4 && last.size.w === 800 && last.space === 'model', 'onChange: one call per changed frame, with a snapshot');
  view.cx = 5; view.frame(); view.w = 700; view.frame();
  ok(n === 3, 'pan and resize each count');
  off(); view.cx = 9; view.frame();
  ok(n === 3 && view.after.size === 0, 'off() removes it');
  let m = 0; V.onChange(() => { m++; throw new Error('boom'); }); view.zoom = 3; view.frame();
  ok(m === 1 && warned.some((w) => /view.onChange failed/.test(w)), 'a throwing listener is logged, not thrown');
}
{
  let seen = [];
  const off = V.onCursor((p) => seen.push(p));
  const ev = Object.assign(new Event('pointermove'), { clientX: 100 + 400, clientY: 50 + 300 });
  view.zoom = 2; view.w = 800; view.cx = 0; view.over.dispatchEvent(ev);
  await tick(); await tick();
  const c = V.cursor();
  ok(c && near(c.x, 0) && near(c.y, 0), 'cursor() = the pointer in drawing units (the canvas offset removed)');
  view.cx = 10;
  ok(near(V.cursor().x, 10), 'a pan under a resting pointer moves its drawing position');
  view.over.dispatchEvent(new Event('pointerleave'));
  await tick(); await tick();
  ok(V.cursor() === null && seen.length >= 2 && seen[seen.length - 1] === null, 'pointerleave: null, and onCursor heard it');
  off();
  const n0 = seen.length; view.over.dispatchEvent(ev); await tick(); await tick();
  ok(seen.length === n0, 'onCursor off()');
  view.cx = 0;
}

// ---------------------------------------------------------------------------------------------- api.overlay
section('api.overlay');
{
  const calls = [];
  const c2d = new Proxy({}, { get: (t, k) => (k === 'save' || k === 'restore' || k === 'rect' || k === 'clip' || k === 'beginPath' ? () => calls.push(k) : () => {}), set: () => true });
  const O = apis.overlay;
  const prevCalled = [];
  view.extraOverlay = (cx) => prevCalled.push('prev');
  const first = O.add({ id: 'a', draw(c, v) { calls.push('draw-a'); ok(typeof v.toScreen === 'function' && typeof v.toWorld === 'function' && v.scale() === view.zoom && v.pane.w === view.w, 'draw gets toScreen / toWorld / scale and the pane box'); } });
  O.add({ id: 'bad', draw() { throw new Error('bad draw'); } });
  const i0 = view.inval;
  view.extraOverlay(c2d, view);
  ok(prevCalled.length === 1, 'the app\'s own chain runs first');
  ok(calls.filter((c) => c === 'save').length === 2 && calls.filter((c) => c === 'restore').length === 2, 'save / restore around each add-on draw, also when it throws');
  ok(calls.includes('draw-a') && warned.some((w) => /overlay "bad" failed/.test(w)), 'a throwing draw is logged and skipped, the others run');
  const n = warned.length; view.extraOverlay(c2d, view); view.extraOverlay(c2d, view);
  ok(warned.length === n, 'logged once per second at most');
  ok(O.redraw() === undefined && view.inval > i0, 'redraw() asks the view for a repaint');
  first();
  calls.length = 0; view.extraOverlay(c2d, view);
  ok(!calls.includes('draw-a'), 'remove()');
  O.add({ id: 'again', draw() { calls.push('again'); } });
  offs.forEach((f) => f()); offs.length = 0;
  calls.length = 0; view.extraOverlay?.(c2d, view);
  ok(!calls.includes('again') && !calls.includes('save'), 'switch-off removes every overlay');
}

// ---------------------------------------------------------------------------------------------- the engine: c.drag, c.raw({press}), pointer tool
section('Press, drag and release (pointer-grab.js on the real Engine)');
const doc2 = new Doc();
const view2 = new FakeView(doc2);
const log = [];
const host2 = { cursor: { x: 0, y: 0 }, selection: new Set(), print: (s) => log.push(String(s)), prompt: () => {}, setSelection: (s) => { host2.selection = new Set(s); }, preview: (l) => { host2.previewed = l; }, onCommand() {} };
const eng = new Cmd.Engine(doc2, host2);
const CS = { down: null, panning: null };
const touchPts = new Map();
const snap10 = (p) => ({ x: Math.round(p.x / 10) * 10, y: Math.round(p.y / 10) * 10 });
const grab = installPointerGrab({ over: view2.over, view: view2, engine: eng, CS, host: host2, pos: (e) => ({ x: e.clientX - 100, y: e.clientY - 50 }), paneFromEvent: () => false, pointFor: snap10, touchPts, keyTarget: new EventTarget() });
// what cadcraft.js does with the same events (after the capture listeners)
view2.over.addEventListener('pointerdown', (e) => { if (e.pointerType === 'touch') touchPts.set(e.pointerId, {}); CS.down = { button: e.button }; });
view2.over.addEventListener('pointerup', (e) => { touchPts.delete(e.pointerId); const had = CS.down; CS.down = null; if (had) { const p = { x: e.clientX - 100, y: e.clientY - 50 }; const raw = view2.toWorld(p.x, p.y); engine_click(raw); } });
let appClicks = 0;
function engine_click(raw) { appClicks++; if (eng.expects === 'grab' || eng.expects === 'drag') return; if (eng.expects === 'raw' || eng.rawMode) { eng.rawEvent({ type: 'pick', point: raw }); return; } eng.click(snap10(raw), raw); }
const P = (type, x, y, extra = {}) => Object.assign(new Event(type), { button: 0, buttons: type === 'pointerup' ? 0 : 1, pointerId: 1, pointerType: 'mouse', pressure: 0.5, clientX: 100 + x, clientY: 50 + y, shiftKey: false, ctrlKey: false, altKey: false, metaKey: false, ...extra });
const screenOfWorld = (wx, wy) => view2.toScreen(wx, wy);
const send = (type, wx, wy, extra) => { const s = screenOfWorld(wx, wy); view2.over.dispatchEvent(P(type, s.x, s.y, extra)); };
const move = (wx, wy, extra) => { send('pointermove', wx, wy, extra); const raw = { x: wx, y: wy }; view2.state.cursor = raw; host2.cursor = snap10(raw); eng.rawMove(snap10(raw)); };
Cmd.commandRegistry.add('ZZDRAG', [], async (c) => {
  c.preview((cur, drag) => (drag ? [{ type: 'line', x1: drag.down.x, y1: drag.down.y, x2: cur.x, y2: cur.y }] : []));
  const r = await c.drag('Drag a line', { options: [Cmd.commandRegistry.option('X', 'Xit')], none: true });
  globalThis.__drag = r;
});
{
  eng.run('ZZDRAG'); await settle();
  ok(eng.expects === 'drag', 'c.drag waits');
  move(13, 27);
  send('pointerdown', 13, 27);
  ok(eng.dragState && eng.dragState.down.x === 10 && eng.dragState.down.y === 30, 'the press is kept (snapped, like a point)');
  move(55, 61); move(80, 90);
  ok(eng.preview({ x: 80, y: 90 })[0]?.x1 === 10, 'c.preview(fn(cursor, drag)) sees the press while the button is held');
  send('pointerup', 83, 92);
  await settle();
  const r = globalThis.__drag;
  ok(r && r.dragged === true && r.down.x === 10 && r.down.y === 30 && r.up.x === 80 && r.up.y === 90, 'c.drag → { down, up, dragged } (both snapped)', JSON.stringify(r));
  ok(appClicks === 1 && !eng.running, 'the app\'s own click was dropped, the command ended');
  eng.run('ZZDRAG'); await settle();
  send('pointerdown', 41, 42); send('pointerup', 41, 42);
  await settle();
  const c1 = globalThis.__drag;
  ok(c1 && c1.dragged === false && c1.up.x === c1.down.x && c1.up.y === c1.down.y && c1.down.x === 40, 'a plain click: dragged false, up = down');
  eng.run('ZZDRAG'); await settle();
  eng.text('X'); await settle();
  ok(globalThis.__drag.option === 'X', 'an option typed at the c.drag prompt');
  eng.run('ZZDRAG'); await settle();
  eng.text('5,6'); await settle();
  ok(globalThis.__drag.down.x === 5 && globalThis.__drag.up.y === 6 && globalThis.__drag.dragged === false, 'a typed point answers like a click');
  eng.run('ZZDRAG'); await settle();
  send('pointerdown', 0, 0, { button: 1, buttons: 4 }); send('pointerup', 0, 0, { button: 1, buttons: 0 });
  ok(eng.expects === 'drag', 'the middle button is not taken (the drawing pans)');
  eng.escape(); await settle();
  ok(!eng.running, 'Escape cancels it');
}
{
  // a second finger ends the drag without an answer
  eng.run('ZZDRAG'); await settle();
  send('pointerdown', 10, 10, { pointerType: 'touch', pointerId: 7 });
  send('pointermove', 50, 50, { pointerType: 'touch', pointerId: 7 });
  CS.down = null;   // the drawing's pinch let go of the press
  send('pointerup', 50, 50, { pointerType: 'touch', pointerId: 7 });
  await settle();
  ok(eng.expects === 'drag', 'a press the drawing cancelled (a second finger) gives no answer');
  eng.escape(); await settle();
}
{
  Cmd.commandRegistry.add('ZZRAW', [], async (c) => {
    const got = [];
    for (;;) { const ev = await c.raw({ track: true, press: true }); got.push(ev.type); if (ev.type === 'up') break; }
    globalThis.__raw = got;
  });
  eng.run('ZZRAW'); await settle();
  send('pointerdown', 20, 20); move(30, 30); send('pointerup', 30, 30);
  await settle();
  ok(globalThis.__raw && globalThis.__raw[0] === 'down' && globalThis.__raw.includes('up') && globalThis.__raw.indexOf('up') === globalThis.__raw.length - 1, 'c.raw({ press }) reports down … up', JSON.stringify(globalThis.__raw));
  Cmd.commandRegistry.add('ZZRAW2', [], async (c) => {
    const got = [];
    for (;;) { const ev = await c.raw({ track: true }); got.push(ev.type); if (ev.type === 'pick') break; }
    globalThis.__raw2 = got;
  });
  eng.run('ZZRAW2'); await settle();
  send('pointerdown', 20, 20); move(30, 30); send('pointerup', 30, 30);
  await settle();
  ok(globalThis.__raw2 && !globalThis.__raw2.includes('down') && !globalThis.__raw2.includes('up') && globalThis.__raw2.at(-1) === 'pick', 'without press: exactly what callers got before (move, pick)', JSON.stringify(globalThis.__raw2));
}
{
  const events = [];
  let cancelled = 0;
  const handle = AP.makePointerApi({ ctx: { grab }, track: (f) => offs.push(f), addonId: 'test' }).tool({
    id: 'rect', snap: true,
    onDown: (ev) => events.push(['down', ev]), onMove: (ev) => events.push(['move', ev]), onUp: (ev) => events.push(['up', ev]),
    onKey: (ev) => { events.push(['key', ev]); return ev.key === 'q'; }, onCancel: () => { cancelled++; },
  });
  ok(!handle.active(), 'a tool is not active before start()');
  const undo0 = doc2.undoStack.length, logMark = log.length;
  handle.start(); await settle();
  ok(handle.active() && eng.running && eng.expects === 'grab', 'start(): it is the running command');
  move(12, 18);
  ok(events.at(-1)[0] === 'move' && events.at(-1)[1].down === false && events.at(-1)[1].x === 10 && events.at(-1)[1].y === 20, 'a hover move: down false, x / y snapped');
  send('pointerdown', 12, 18, { shiftKey: true });
  const d = events.find((e) => e[0] === 'down')[1];
  ok(d.down === true && d.dragged === false && d.x === 10 && d.y === 20 && d.raw.x === 12 && d.raw.y === 18 && d.shift === true && d.pointerType === 'mouse' && d.detail === 1, 'onDown: x / y snapped, raw, sx / sy, shift, pointerType, detail 1', JSON.stringify(d));
  ok(near(d.sx, view2.toScreen(12, 18).x) && near(d.sy, view2.toScreen(12, 18).y), 'sx / sy are the screen position');
  move(40, 44); move(90, 77);
  const m = events.filter((e) => e[0] === 'move').at(-1)[1];
  ok(m.down === true && m.dragged === true && m.x === 90 && m.y === 80, 'onMove while dragging: down and dragged true');
  send('pointerup', 91, 78);
  const u = events.find((e) => e[0] === 'up')[1];
  ok(u.down === false && u.dragged === true && u.x === 90 && u.y === 80 && u.cancelled === false, 'onUp: the release point, snapped');
  ok(appClicks > 0 && doc2.undoStack.length === undo0 && handle.active(), 'a press-release is not a click for the app, no undo step of the tool itself, and it stays active');
  send('pointerdown', 50, 50); send('pointerup', 50, 50); send('pointerdown', 50, 50);
  ok(events.filter((e) => e[0] === 'down').at(-1)[1].detail === 2, 'a second press at the same place counts as detail 2');
  send('pointerup', 50, 50);
  // the middle button pans: the tool hears nothing
  const n = events.length;
  send('pointerdown', 0, 0, { button: 1, buttons: 4 }); send('pointerup', 0, 0, { button: 1, buttons: 0 });
  ok(events.length === n, 'the middle button is the drawing\'s own pan: the tool hears nothing');
  CS.panning = { x: 0, y: 0 };
  send('pointermove', 10, 10, { buttons: 4 });
  CS.panning = null;
  // keys
  const kt = new EventTarget();
  grab.off();
  const g2 = installPointerGrab({ over: view2.over, view: view2, engine: eng, CS, host: host2, pos: (e) => ({ x: e.clientX - 100, y: e.clientY - 50 }), paneFromEvent: () => false, pointFor: snap10, touchPts, keyTarget: kt });
  const k = Object.assign(new Event('keydown', { cancelable: true }), { key: 'q', code: 'KeyQ', shiftKey: false, ctrlKey: false, altKey: false, metaKey: false, repeat: false });
  kt.dispatchEvent(k);
  ok(events.some((e) => e[0] === 'key' && e[1].key === 'q') && k.defaultPrevented, 'onKey sees a key and may take it (return true)');
  const k2 = Object.assign(new Event('keydown', { cancelable: true }), { key: 'w', code: 'KeyW' });
  kt.dispatchEvent(k2);
  ok(!k2.defaultPrevented, 'a key the tool does not take stays the app\'s');
  eng.escape(); await settle();
  ok(!handle.active() && cancelled === 1 && !eng.running, 'Escape stops it and calls onCancel');
  ok(!log.slice(logMark).includes('*Cancel*'), 'a tool prints no *Cancel*');
  // starting any command ends it
  handle.start(); await settle();
  Cmd.commandRegistry.add('ZZOTHER', [], async (c) => { c.print('other ran'); });
  await eng.run('ZZOTHER');
  ok(!handle.active() && cancelled === 2 && log.includes('other ran'), 'starting another command stops the tool (onCancel)');
  handle.start(); await settle();
  handle.stop(); await settle();
  ok(!handle.active() && cancelled === 2, 'stop() ends it without onCancel');
  handle.start(); await settle();
  offs.forEach((f) => f()); offs.length = 0; await settle();
  ok(!handle.active(), 'switching the add-on off stops its tools');
  // a throwing callback
  const bad = AP.makePointerApi({ ctx: { grab: g2 }, track: () => {}, addonId: 't' }).tool({ id: 'bad', onDown() { throw new Error('x'); }, onMove() {}, onUp() {} });
  bad.start(); await settle();
  send('pointerdown', 5, 5); send('pointerup', 5, 5);
  ok(bad.active() && warned.some((w) => /pointer tool event failed/.test(w)), 'a throwing tool callback is logged and skipped');
  eng.escape(); await settle();
  let threw = null; try { AP.makePointerApi({ ctx: { grab }, track() {} }).tool({}); } catch (e) { threw = e; }
  ok(threw, 'a tool needs an id');
}

// ---------------------------------------------------------------------------------------------- api.draworder
section('api.draworder');
{
  const d = new Doc();
  const sq = (x, y, s = 10) => ({ type: 'poly', closed: true, layer: '0', pts: [{ x, y, b: 0 }, { x: x + s, y, b: 0 }, { x: x + s, y: y + s, b: 0 }, { x, y: y + s, b: 0 }] });
  let A_, B_, C_, D_;
  d.change('mk', () => { A_ = d.add(sq(0, 0)); B_ = d.add(sq(5, 5)); C_ = d.add(sq(10, 10)); D_ = d.add(sq(100, 100)); });
  const id = (r) => (r && typeof r === 'object' ? r.id : r);
  [A_, B_, C_, D_] = [A_, B_, C_, D_].map(id);
  const DO = AD.makeDraworderApi({ ctx: { doc: d } });
  const ord = () => DO.list();
  ok(ord().join() === [A_, B_, C_, D_].join(), 'list(): back to front');
  const u0 = d.undoStack.length;
  ok(DO.front([A_]) === true && ord().join() === [B_, C_, D_, A_].join() && d.undoStack.length === u0 + 1, 'front(): one undo step');
  d.undo(); ok(ord().join() === [A_, B_, C_, D_].join(), 'undo');
  DO.back([C_]); ok(ord()[0] === C_, 'back()');
  d.undo();
  // forward: A overlaps B (and C touches B); D overlaps nothing
  DO.forward([A_]);
  ok(ord().join() === [B_, A_, C_, D_].join(), 'forward(): one step past the next OVERLAPPING object', ord().join());
  d.undo();
  DO.forward([D_]); ok(ord().join() === [A_, B_, C_, D_].join() || ord().at(-1) === D_, 'forward() of the front-most object: nothing to pass');
  ok(DO.forward([D_]) === false, 'forward() with nothing to pass → false');
  DO.backward([C_]); ok(ord().join() === [A_, C_, B_, D_].join(), 'backward(): one step past the next overlapping object', ord().join());
  d.undo();
  DO.forward([A_, B_]); ok(ord().join() === [C_, A_, B_, D_].join() || ord().indexOf(A_) < ord().indexOf(B_), 'forward() of two keeps their order', ord().join());
  d.undo();
  DO.above([A_], C_); ok(ord().join() === [B_, C_, A_, D_].join(), 'above(ids, ref)', ord().join());
  d.undo(); DO.below([D_], B_); ok(ord().join() === [A_, D_, B_, C_].join(), 'below(ids, ref)', ord().join());
  d.undo();
  let step = 0;
  d.change('one', () => { DO.front([A_]); DO.back([D_]); step++; });
  ok(ord()[0] === D_ && ord().at(-1) === A_, 'inside an open change it joins it');
  const n = d.undoStack.length; d.undo(); ok(d.undoStack.length === n - 1 && ord().join() === [A_, B_, C_, D_].join(), '…as one undo step');
  // groups
  const G = await load('groups.js');
  d.change('g', () => G.makeGroup(d, 'G1', [A_, C_]));
  DO.forward([A_], { groups: true });
  const o = ord();
  ok(Math.abs(o.indexOf(A_) - o.indexOf(C_)) === 1, 'groups: true keeps the members together', o.join());
  d.undo();
  let threw = null; try { DO.front([]); } catch (e) { threw = e; }
  ok(threw && /list of object ids/.test(threw.message), 'an empty list is refused');
  // a sheet
  d.change('l', () => d.setLayouts([{ name: 'S1', paper: { w: 10, h: 10, unit: 'mm', x0: 0, y0: 0 }, entities: new Map() }]));
  ok(DO.list('S1').length === 0 && DO.list('model').length === 4, 'list(space)');
}

// ---------------------------------------------------------------------------------------------- gradients
section('Gradients: stops');
const OLD = { n: 'LINEAR', a: 0.5, c: 1, o: 0, t: 1, c1: '#112233', c2: '#445566' };
const oldClean = (o) => ({ n: o.n, a: o.a, c: o.c, o: o.o, t: o.t, c1: o.c1, c2: o.c2 });   // what a build before VX.4 keeps of a gradient (cleanGradient's known fields)
{
  const e0 = HG.withGradient({ type: 'hatch', loops: [[0, 0, 10, 0, 10, 5, 0, 5]] }, OLD);
  const g0 = HG.gradOf(e0);
  ok(JSON.stringify(g0) === JSON.stringify({ ...OLD }) && !('s' in g0), 'a two-color gradient reads and writes exactly as before');
  const f0 = HG.gradientFill(e0.loops, g0);
  ok(f0.stops.length === 2 && f0.kind === 'linear' && f0.stops.every((s) => s.length === 2), 'and paints as before (two stops, no opacity)');
  const stops = [{ at: 0, color: '#ff0000' }, { at: 0.3, color: '#ffee00', opacity: 0.5 }, { at: 0.7, color: '#00aa44' }, { at: 1, color: '#0000ff' }];
  const g = HG.specToGradient({ type: 'linear', stops, angle: 0.25 });
  ok(g.s.length === 4 && g.s[1][2] === 0.5 && g.c1 === '#ff0000' && g.c2 === '#0000ff' && g.n === 'LINEAR' && g.o === 0, 'specToGradient: stops kept, c1 / c2 = first and last stop');
  const e = HG.withGradient({ type: 'hatch', loops: [[0, 0, 10, 0, 10, 5, 0, 5]] }, g);
  const x = e.xd.CADCRAFT_GRAD;
  ok(x.every((r) => r[0] === 1000 && r[1].length <= 200) && e.solid && e.color === '#ff0000', 'serialized as xdata strings of at most 200, solid, in the first color');
  const back = HG.gradOf(e);
  ok(JSON.stringify(back.s) === JSON.stringify(g.s) && back.f === 'linear' && back.a === 0.25, 'parse(serialize(g)) = g');
  const asOld = oldClean(JSON.parse(x.map((r) => r[1]).join('')));
  ok(asOld.n === 'LINEAR' && asOld.c1 === '#ff0000' && asOld.c2 === '#0000ff', 'a build without stops reads it as a two-color gradient (first and last stop)');
  const rec = HG.toRecord(back);
  ok(rec.colors[0].rgb === 0xff0000 && rec.colors[1].rgb === 0x0000ff && rec.name === 'LINEAR', 'the DWG gradient record: first and last stop');
  const spec = HG.gradientToSpec(back, e.loops);
  ok(spec.type === 'linear' && spec.stops.length === 4 && spec.stops[1].opacity === 0.5 && spec.stops[0].opacity === 1, 'gradientToSpec: the stops with opacity');
  ok(HG.specToGradient(spec, e.loops).s.length === 4, 'spec → gradient → spec → gradient');
  // ordering and limits
  ok(HG.specToGradient({ stops: [{ at: 1, color: '#000' }, { at: 0, color: '#fff' }] }).s[0][0] === 0, 'stops are put in order; #rgb is accepted');
  const bad = (spec) => { try { HG.specToGradient(spec); return null; } catch (er) { return er.message; } };
  ok(/stops is 2 to 16/.test(bad({ stops: [{ at: 0, color: '#000000' }] })), 'one stop is refused');
  ok(/stops is 2 to 16/.test(bad({ stops: Array.from({ length: 17 }, (_, i) => ({ at: i / 16, color: '#000000' })) })), '17 stops are refused');
  ok(HG.specToGradient({ stops: Array.from({ length: 16 }, (_, i) => ({ at: i / 15, color: '#000000' })) }).s.length === 16, '16 stops are fine');
  ok(/stops is 2 to 16/.test(bad({ stops: [{ at: 0, color: 'red' }, { at: 1, color: '#000000' }] })), 'a color that is not #rrggbb is refused');
  ok(/type is/.test(bad({ type: 'conic', stops })), 'an unknown type is refused');
  // the picture
  const f = HG.gradientFill(e.loops, back);
  ok(f.kind === 'linear' && f.stops.length === 4 && f.stops[1][2] === 0.5 && f.stops[0].length === 2, 'gradientFill carries the stops and their opacity');
  const bands = HG.gradientBands(f, 8);
  ok(bands.length >= 6 && /^#[0-9a-f]{6}$/.test(bands[0].color), 'gradientBands (plots, PDF) still work with stops');
  // radial, focus, free axis
  const r = HG.specToGradient({ type: 'radial', stops, center: { x: 0.25, y: 0.5 }, focus: { x: 0.2, y: 0.5 }, radius: 0.6 });
  const re = HG.withGradient({ type: 'hatch', loops: [[0, 0, 10, 0, 10, 10, 0, 10]] }, r);
  const rf = HG.gradientFill(re.loops, HG.gradOf(re));
  ok(rf.kind === 'radial' && near(rf.cx, 2.5) && near(rf.cy, 5) && near(rf.fx, 2) && near(rf.r1, 0.6 * Math.hypot(10, 10) / 2) && rf.r0 === 0, 'radial: center and focus as fractions of the box, radius of the half-diagonal');
  ok(HG.gradOf(re).c1 === '#0000ff' && HG.gradOf(re).c2 === '#ff0000' && HG.gradOf(re).n === 'SPHERICAL', 'radial two-color compat: c1 = rim, c2 = center (SPHERICAL)');
  const free = HG.specToGradient({ type: 'linear', stops, start: { x: 2, y: 1 }, end: { x: 8, y: 4 } }, [[0, 0, 10, 0, 10, 5, 0, 5]]);
  const fe = HG.withGradient({ type: 'hatch', loops: [[0, 0, 10, 0, 10, 5, 0, 5]] }, free);
  const ff = HG.gradientFill(fe.loops, HG.gradOf(fe));
  ok(near(ff.x0, 2) && near(ff.y0, 1) && near(ff.x1, 8) && near(ff.y1, 4), 'a freely placed axis in drawing units');
  const moved = HG.gradientFill(fe.loops.map((l) => l.map((v, i) => v + (i % 2 === 0 ? 100 : 0))), HG.gradOf(fe));
  ok(near(moved.x0, 102) && near(moved.x1, 108), 'the axis travels with the object when it is moved');
  const spec2 = HG.gradientToSpec(HG.gradOf(fe), fe.loops);
  ok(near(spec2.start.x, 2) && near(spec2.end.y, 4), 'gradientToSpec gives the axis back in drawing units');
  // a block insert's matrix
  const mf = HG.gradientFill(fe.loops, HG.gradOf(fe), [2, 0, 0, 2, 10, 0]);
  ok(near(mf.x0, 14) && near(mf.x1, 26), 'inside a block reference the gradient follows its matrix');
  // patchGradient (Properties and the questions)
  const p1 = HG.patchGradient(back, { c1: '#abcdef' });
  ok(p1.s[0][1] === '#abcdef' && p1.s.length === 4, 'Properties: color 1 edits the first stop and keeps the rest');
  const p2 = HG.patchGradient(back, { c2: '#123456' });
  ok(p2.s[3][1] === '#123456', '…color 2 the last');
  const p3 = HG.patchGradient(back, { a: 1 });
  ok(p3.a === 1 && p3.s.length === 4, '…the angle passes through');
  const p4 = HG.cleanGradient(HG.patchGradient(back, { o: 1, t: 0.5 }));
  ok(!p4.s && p4.o === 1, '…One color takes the stops away');
  const p5 = HG.cleanGradient(HG.patchGradient(back, { n: 'CYLINDER' }));
  ok(!p5.s && p5.n === 'CYLINDER' && p5.c1 === '#ff0000', '…another named shape too (its two colors stay)');
  ok(HG.gradOf(HG.turnGradient(e, 0.5)).s.length === 4, 'turning the hatch keeps the stops');
}
{
  // the canvas painter: a recording context
  const rec = [];
  const fakeCtx = { createLinearGradient: (...a) => { rec.push(['lin', a]); return { addColorStop: (t, c) => rec.push(['stop', t, c]) }; }, createRadialGradient: (...a) => { rec.push(['rad', a]); return { addColorStop: (t, c) => rec.push(['stop', t, c]) }; }, fill: (p, rule) => rec.push(['fill', rule]), set fillStyle(v) { rec.push(['style']); }, set globalAlpha(v) { rec.push(['alpha', v]); } };
  const loops = [[0, 0, 10, 0, 10, 5, 0, 5]];
  const g = HG.specToGradient({ stops: [{ at: 0, color: '#ff0000' }, { at: 0.5, color: '#00ff00', opacity: 0.25 }, { at: 1, color: '#0000ff' }] });
  HG.paintGradient(fakeCtx, {}, HG.gradientFill(loops, g), 0.8);
  const st = rec.filter((r) => r[0] === 'stop');
  ok(st.length === 3 && st[0][2] === '#ff0000' && st[1][2] === 'rgba(0, 255, 0, 0.25)' && st[1][1] === 0.5, 'paintGradient: addColorStop for every stop, opacity as rgba');
  rec.length = 0;
  const rg = HG.specToGradient({ type: 'radial', stops: [{ at: 0, color: '#ffffff' }, { at: 1, color: '#000000' }], focus: { x: 0.3, y: 0.5 } });
  HG.paintGradient(fakeCtx, {}, HG.gradientFill(loops, rg), 1);
  const rr = rec.find((r) => r[0] === 'rad')[1];
  ok(rr.length === 6 && near(rr[0], 3) && near(rr[2], 0) && near(rr[3], 5), 'paintGradient: a radial gradient from the focus out to the circle');
}
{
  // SVG export keeps every stop
  const d = new Doc();
  const e = HG.withGradient({ type: 'hatch', layer: '0', loops: [[0, 0, 40, 0, 40, 20, 0, 20]], solid: true, color: '#ff0000' }, HG.specToGradient({ stops: [{ at: 0, color: '#ff0000' }, { at: 0.3, color: '#ffee00', opacity: 0.5 }, { at: 0.7, color: '#00aa44' }, { at: 1, color: '#0000ff' }] }));
  d.change('h', () => d.add(e));
  const Svg = await load('svgout.js');
  const out = await Svg.buildSvg(d, {});
  const text = out.text;
  ok((text.match(/<stop /g) || []).length === 4 && /stop-opacity="0.5"/.test(text) && /<linearGradient/.test(text), 'SVG export: all four stops, with their opacity', text.slice(0, 200));
  const rg = HG.withGradient({ type: 'hatch', layer: '0', loops: [[0, 0, 40, 0, 40, 20, 0, 20]], solid: true, color: '#ff0000' }, HG.specToGradient({ type: 'radial', stops: [{ at: 0, color: '#ffffff' }, { at: 1, color: '#000000' }], focus: { x: 0.2, y: 0.5 } }));
  const d2 = new Doc(); d2.change('h', () => d2.add(rg));
  const t2 = (await Svg.buildSvg(d2, {})).text;
  ok(/<radialGradient[^>]* fx="/.test(t2), 'SVG export: a radial gradient keeps its focus');
  await load('plan2d-cmd.js');
  const { readDxf } = await load('dxf.js'), { writeDxf2000 } = await load('dxf2000.js'), { saveDwg } = await load('dwg-save.js'), { importDwg } = await load('dwg-import.js'), { readDwg } = await load('dwg/read.js');
  const dd = new Doc();
  dd.change('h', () => { dd.add(HG.withGradient({ type: 'hatch', layer: '0', loops: [[0, 0, 40, 0, 40, 20, 0, 20]], solid: true }, HG.specToGradient({ stops: [{ at: 0, color: '#ff0000' }, { at: 0.3, color: '#ffee00', opacity: 0.5 }, { at: 0.7, color: '#00aa44' }, { at: 1, color: '#0000ff' }], angle: 0.5 }))); });
  const ways = [['DXF 2000', () => readDxf(writeDxf2000(dd).text)], ...['2000', '2004', '2010', '2018'].map((v) => ['DWG ' + v, () => importDwg(readDwg(saveDwg(dd, { version: v }).bytes), { versionTag: 'x' })])];
  for (const [name, read] of ways) {
    const b2 = new Doc(); b2.load(read());
    const g = b2.all().map(HG.gradOf).find(Boolean);
    ok(g && g.s?.length === 4 && g.s[1][2] === 0.5 && g.s[3][1] === '#0000ff' && g.a === 0.5, name + ': all four stops come back');
  }
  for (const v of ['2004', '2018']) {
    const m = readDwg(saveDwg(dd, { version: v }).bytes), all = (m.blocks || []).flatMap((bk) => bk.entities || []);
    const rec = all.find((e) => e.type === 'HATCH' && e.gradient);
    ok(rec && rec.gradient.colors.length === 2 && rec.gradient.colors[0].rgb === 0xff0000 && rec.gradient.colors[1].rgb === 0x0000ff, 'DWG ' + v + ': the format\'s own gradient record is a valid two-color one (first and last stop)');
    for (const r of all) if (r.xdata) for (const k of Object.keys(r.xdata)) if (/CADCRAFT_GRAD/i.test(k)) delete r.xdata[k];   // another program drops our extended data
    const b3 = new Doc(); b3.load(importDwg(m, { versionTag: 'x' }));
    const g3 = b3.all().map(HG.gradOf).find(Boolean);
    ok(g3 && !g3.s && g3.c1 === '#ff0000' && g3.c2 === '#0000ff', 'DWG ' + v + ': read from the record alone it is the two-color gradient');
  }
}
{
  // the drawing's own file (JSON) keeps the xdata, so every stop
  const d = new Doc();
  const g = HG.specToGradient({ stops: [{ at: 0, color: '#ff0000' }, { at: 0.5, color: '#00ff00' }, { at: 1, color: '#0000ff' }] });
  let id;
  d.change('h', () => { id = d.add(HG.withGradient({ type: 'hatch', layer: '0', loops: [[0, 0, 10, 0, 10, 10, 0, 10]], solid: true }, g)); });
  const json = JSON.parse(JSON.stringify(d.toJSON ? d.toJSON() : { entities: [...d.entities.values()] }));
  const ents = json.entities || json.model?.entities || [];
  const h = (Array.isArray(ents) ? ents : Object.values(ents)).find((x) => x.type === 'hatch');
  ok(h && HG.gradOf(h)?.s?.length === 3, 'saved and reloaded as JSON: the stops are still there');
}

// ---------------------------------------------------------------------------------------------- api.fills
section('api.fills');
{
  const d = new Doc();
  let hid;
  d.change('h', () => { hid = d.add({ type: 'hatch', layer: '0', loops: [[0, 0, 10, 0, 10, 10, 0, 10]], solid: true, color: '#777777' }); });
  hid = hid?.id ?? hid;
  const F = AF.makeFillsApi({ ctx: { doc: d } });
  ok(F.gradient.get(hid) === null, 'gradient.get of a plain solid fill: null');
  const u0 = d.undoStack.length;
  const e = F.gradient.set(hid, { type: 'linear', angle: 1, stops: [{ at: 0, color: '#ff0000' }, { at: 0.5, color: '#ffffff', opacity: 0.4 }, { at: 1, color: '#0000ff' }] });
  ok(e.id === hid && HG.gradOf(d.get(hid))?.s?.length === 3 && d.undoStack.length === u0 + 1, 'gradient.set on an id: the drawing changes (one undo step), the changed object comes back');
  const sp = F.gradient.get(hid);
  ok(sp.type === 'linear' && sp.stops.length === 3 && sp.stops[1].opacity === 0.4 && sp.angle === 1, 'gradient.get reads it back as a spec');
  const plain = { type: 'hatch', loops: [[0, 0, 4, 0, 4, 4, 0, 4]], solid: true, color: '#000000' };
  const made = F.gradient.set(plain, { stops: [{ at: 0, color: '#ff0000' }, { at: 1, color: '#00ff00' }] });
  ok(HG.gradOf(made)?.s?.length === 2 && !plain.xd, 'on an object still being built: a copy comes back, nothing is written');
  F.gradient.set(hid, null);
  ok(F.gradient.get(hid) === null && !d.get(hid).xd, 'set(entity, null) takes it off');
  let threw = null; try { F.gradient.set({ type: 'line' }, { stops: [] }); } catch (er) { threw = er; }
  ok(threw && /filled object/.test(threw.message), 'only filled objects');
  d.undo();
  // opacity
  F.opacity.set(hid, 0.375);
  ok(near(d.get(hid).tr, 62.5) && near(F.opacity.get(hid), 0.375), 'opacity.set: finer than whole percents (tr 62.5)');
  F.opacity.set(hid, 0.05);
  ok(near(d.get(hid).tr, 95), 'opacity 0.05 → tr 95 (the drawing keeps it; DWG and DXF write at most 90 % transparent)');
  ok(F.opacity.get({ type: 'line' }) === null, 'opacity.get of an object by layer: null');
  threw = null; try { F.opacity.set(hid, 2); } catch (er) { threw = er; }
  ok(threw, 'opacity is 0 to 1');
  // what the renderer does with it
  const { walk } = await load('walk.js');
  const alphas = [];
  walk(d, [d.get(hid)], { fill: (c, ls, solid, o) => alphas.push(o?.alpha), stroke() {}, text() {}, point() {} });
  ok(alphas.length && near(alphas[0], 0.05), 'walk.js hands the renderer alpha 0.05');
  const dw = await load('dwg-props.js');
  ok(dw.trWord(95) === dw.trWord(90), 'DWG / DXF write at most 90 % (documented)');
}

// ---------------------------------------------------------------------------------------------- the loader
section('Through the add-on loader (startAddons)');
{
  const d = new Doc();
  const v = new FakeView(d);
  const h = { cursor: { x: 0, y: 0 }, selection: new Set(), print() {}, prompt() {}, setSelection() {}, preview() {}, onSelectionChange: () => () => {}, onCommand() {} };
  const en = new Cmd.Engine(d, h);
  const gr = installPointerGrab({ over: v.over, view: v, engine: en, CS: { down: null }, host: h, pos: (e) => ({ x: e.clientX, y: e.clientY }), paneFromEvent: () => false, pointFor: (p) => p, touchPts: new Map(), keyTarget: new EventTarget() });
  const mem = new Map();
  const storage = { getItem: (k) => (mem.has(k) ? mem.get(k) : null), setItem: (k, x) => mem.set(k, String(x)), removeItem: (k) => mem.delete(k) };
  const started = await CA.startAddons({
    doc: d, engine: en, host: h, view: v, grab: gr, print: h.print, redraw: () => {},
    base: pathToFileURL(FIX + '/').href, storage, packages: A.packageStore(null), noGlobal: true,
    fetchJson: async (u) => { try { return JSON.parse(fs.readFileSync(fileURLToPath(u), 'utf8')); } catch { return null; } },
    importer: (u) => import(u),
  });
  const me = started.list().find((a) => a.id === 'test.viewtest');
  ok(me?.state === 'active', 'the test add-on is active on API 1.8', JSON.stringify(me));
  const X = globalThis.__vx;
  const api = X?.api;
  ok(api && ['toScreen', 'toWorld', 'scale', 'box', 'size', 'space', 'units', 'onChange', 'cursor', 'onCursor'].every((k) => typeof api.view[k] === 'function'), 'api.view has its ten calls');
  ok(typeof api.overlay.add === 'function' && typeof api.overlay.redraw === 'function' && typeof api.pointer.tool === 'function', 'api.overlay and api.pointer.tool');
  ok(['front', 'back', 'forward', 'backward', 'above', 'below', 'list'].every((k) => typeof api.draworder[k] === 'function') && typeof api.fills.gradient.set === 'function' && typeof api.fills.gradient.get === 'function', 'api.draworder and api.fills.gradient');
  ok(typeof api.tools?.add === 'function' || typeof api.tools === 'object', 'api.tools (the assistant tools) is still there, untouched');
  ok(CA.CADCRAFT_API_VERSION === '1.8', 'API version 1.8');
  ok(typeof v.extraOverlay === 'function', 'the overlay is in the extraOverlay chain');
  v.zoom = 5; v.frame();
  ok(X.changes === 1, 'onChange reached the add-on');
  await en.run('VXRECT'); await settle();
  ok(X.tool.active() && en.expects === 'grab', 'a command of the add-on starts its tool');
  en.escape(); await settle();
  ok(X.cancels === 1, 'Escape: onCancel');
  await started.loader.setEnabled('test.viewtest', false);
  v.zoom = 6; v.frame();
  ok(X.changes === 1 && v.after.size === 0, 'switched off: view listeners gone');
  { let drew = 0; const prox = new Proxy({}, { get: (t, k) => (k === 'save' ? () => { drew++; } : () => {}), set: () => true }); if (typeof v.extraOverlay === 'function') v.extraOverlay(prox, v); ok(drew === 0, 'switched off: overlay gone'); }
  ok(!Cmd.lookup('VXRECT'), 'switched off: its command is gone');
  await started.loader.setEnabled('test.viewtest', true);
  ok(Cmd.lookup('VXRECT'), 'switched on again');
}

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
