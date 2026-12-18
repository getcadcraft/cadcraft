#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-route.mjs — the add-on draws the wires (MW.134). Node, DOM-free: the grid search by itself, then on CadCraft's own Doc with its undo.
 *   node public_html/assets/apps/cadcraft/0.15.1/addons/circuit/test/test-route.mjs [--verbose]
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const T0 = Date.now();
const HERE = path.dirname(fileURLToPath(import.meta.url)), ADDON = path.resolve(HERE, '..'), APP = path.resolve(ADDON, '../..');
const VERBOSE = process.argv.includes('--verbose');
const mine = (f) => import(pathToFileURL(path.join(ADDON, f)).href);
const app = (f) => import(pathToFileURL(path.join(APP, f)).href);
const I18n = await app('i18n.js');
I18n.init({ strings: JSON.parse(fs.readFileSync(path.join(APP, 'lang/en.json'), 'utf8')) });
const R = await mine('core/route.js'), TD = await mine('core/todrawing.js'), FD = await mine('core/fromdrawing.js'), K = await mine('core/drawkeep.js'), B = await mine('core/drawblocks.js'), SIM = await mine('core/sim.js');
const { Doc } = await app('doc.js');
K.installOn(Doc);
const memory = new WeakMap();
Doc.editHooks.add((doc, ops) => R.noteMoves(doc, ops, memory));

let pass = 0, fail = 0;
const ok = (cond, name, extra) => { if (cond) { pass++; if (VERBOSE) console.log('  ok  ' + name); } else { fail++; console.log('  FAIL ' + name + (extra !== undefined ? ' — ' + JSON.stringify(extra).slice(0, 500) : '')); } };
const section = (s) => console.log('\n' + s);
const P = (x, y) => ({ x, y });
const square = (pts) => pts.every((p, i) => !i || p.x === pts[i - 1].x || p.y === pts[i - 1].y);
const corners = (pts) => pts.length - 2;
const hits = (pts, b) => pts.some((p, i) => i && Math.min(p.x, pts[i - 1].x) < b.x1 && Math.max(p.x, pts[i - 1].x) > b.x0 && Math.min(p.y, pts[i - 1].y) < b.y1 && Math.max(p.y, pts[i - 1].y) > b.y0);

section('The search');
{
  const from = { points: [P(0, 0)] }, to = { points: [P(200, 0)] };
  let r = R.routeConnection({}, from, to);
  ok(r.pts && r.pts.length === 2, 'open field: one straight run', r);
  r = R.routeConnection({}, from, { points: [P(200, 100)] });
  ok(r.pts && square(r.pts) && corners(r.pts) === 1, 'open field, off line: one corner', r);
  const box = { x0: 80, y0: -40, x1: 120, y1: 40 };
  r = R.routeConnection({ boxes: [box] }, from, to);
  ok(r.pts && square(r.pts) && !hits(r.pts, box) && corners(r.pts) >= 2, 'an obstacle: goes round it with square corners', r);
  ok(r.pts && r.pts.every((p) => p.x <= box.x0 - 20 || p.x >= box.x1 + 20 || p.y <= box.y0 - 20 || p.y >= box.y1 + 20), 'and keeps a grid step clear', r.pts);
  const across = { pts: [P(100, -300), P(100, 300)] };
  r = R.routeConnection({ wires: [across] }, from, to);
  ok(r.pts && r.pts.length === 2, 'a wire of another net across the way: crossed straight', r);
  const along = { pts: [P(40, 0), P(160, 0)] };
  r = R.routeConnection({ wires: [along] }, from, to);
  ok(r.pts && square(r.pts) && r.pts.length > 2 && !r.pts.some((p, i) => i && p.y === 0 && r.pts[i - 1].y === 0 && Math.max(p.x, r.pts[i - 1].x) > 40 && Math.min(p.x, r.pts[i - 1].x) < 160), 'never along another net\'s wire', r.pts);
  r = R.routeConnection({ pins: [P(100, 0)] }, from, to);
  ok(r.pts && r.pts.length > 2, 'never through another net\'s pin', r.pts);
  const wall = { boxes: [{ x0: -60, y0: 40, x1: 60, y1: 60 }, { x0: -60, y0: -60, x1: 60, y1: -40 }, { x0: 40, y0: -60, x1: 60, y1: 60 }, { x0: -60, y0: -60, x1: -40, y1: 60 }] };
  r = R.routeConnection(wall, from, to);
  ok(!r.pts && r.why === 'noway', 'a walled-in pin: no way', r);
  r = R.routeConnection({ boxes: [box] }, from, to, { cap: 3 });
  ok(!r.pts && r.why === 'cap', 'the cap on opened cells', r);
  const a = R.routeConnection({ boxes: [box], wires: [across] }, from, { points: [P(220, 60)] }), b = R.routeConnection({ boxes: [box], wires: [across] }, from, { points: [P(220, 60)] });
  ok(JSON.stringify(a) === JSON.stringify(b) && a.pts, 'the same input gives the same route', a);
}

// ------------------------------------------------------------------------------------------------ on a drawing
const put = (doc, type, x, y, { turns = 0, tag = '', values } = {}) => {
  const ins = TD.partInsert(type, { x, y, turns, tag, values });
  let e;
  doc.change('put', () => {
    for (const [name, color] of Object.entries(B.LAYER_COLORS)) if (!doc.layers.has(name)) doc.addLayer({ name, color });
    if (!doc.blocks.has(ins.block.name)) doc.defineBlock(ins.block);
    e = doc.add(ins.entity, doc.space);
  });
  return e.id;
};
const wire = (doc, ...pts) => { let e; doc.change('w', () => { e = doc.add({ type: 'poly', layer: 'CR-WIRE', color: null, closed: false, pts: pts.map(([x, y]) => ({ x, y, b: 0 })) }, doc.space); }); return e.id; };
const src = (doc) => ({ map: doc.space, blocks: doc.blocks });
const wires = (doc) => FD.scanDrawing(src(doc)).wires;
const junctions = (doc) => FD.scanDrawing(src(doc)).parts.filter((p) => p.type === 'JUNCTION').length;
const netText = (doc) => { const by = new Map(); for (const [ref, k] of R.netsOf(R.workCopy(src(doc)))) { if (!by.has(k)) by.set(k, []); by.get(k).push(ref); } return [...by.values()].map((l) => l.sort().join('+')).filter((l) => l.includes('+')).sort().join(' '); };
const move = (doc, id, dx, dy) => doc.change('MOVE', () => { const e = doc.space.get(id); doc.update(id, { ...e, x: e.x + dx, y: e.y + dy }, doc.space); });

section('On the drawing: round a part, crossing, junction');
{
  const doc = new Doc();
  const r1 = put(doc, 'R', 0, 0, { tag: 'R1' }), u = put(doc, 'OPAMP', 200, 0, { tag: 'U1' }), c1 = put(doc, 'C', 400, 0, { tag: 'C1' });
  let plan = R.routeNet(src(doc), [{ ent: r1, pin: 'b' }, { ent: c1, pin: 'a' }]);
  const opbox = { x0: 160, y0: -40, x1: 260, y1: 40 };
  ok(!plan.bad && !plan.failed.length && plan.add.length === 1 && square(plan.add[0]) && !hits(plan.add[0], opbox), 'R1 to C1 goes round the op-amp', plan);
  const n0 = doc.undoStack.length;
  R.applyPlan(doc, plan);
  ok(doc.undoStack.length === n0 + 1 && wires(doc).length === 1, 'one run is one undo step');
  ok(netText(doc) === [r1 + '.b', c1 + '.a'].sort().join('+'), 'and one net', netText(doc));
  // another net across the way
  const v = put(doc, 'R', 80, -200, { tag: 'R2', turns: 1 }), w = put(doc, 'R', 80, 200, { tag: 'R3', turns: 1 });
  const p2 = R.routeNet(src(doc), [{ ent: v, pin: 'a' }, { ent: w, pin: 'a' }]);
  R.applyPlan(doc, p2);
  ok(!p2.bad && !p2.failed.length && netText(doc).split(' ').length === 2, 'a second net across the first stays separate', { p2, nets: netText(doc) });
  // three pins, one net with a junction
  const d = new Doc();
  const a = put(d, 'R', 0, 0, { tag: 'R1' }), b = put(d, 'R', 300, 0, { tag: 'R2' }), c = put(d, 'C', 160, -160, { tag: 'C1', turns: 1 });
  const p3 = R.routeNet(src(d), [{ ent: a, pin: 'b' }, { ent: b, pin: 'a' }, { ent: c, pin: 'a' }]);
  R.applyPlan(d, p3);
  ok(p3.add.length === 2 && netText(d).split(' ').length === 1 && netText(d).split('+').length === 3 && junctions(d) === 1, 'three pins: one net, one junction dot', { p3, nets: netText(d), j: junctions(d) });
  d.undo();
  ok(wires(d).length === 0 && junctions(d) === 0, 'one Undo removes the whole run');
}

section('Walled in');
{
  const doc = new Doc();
  const a = put(doc, 'R', 0, 0, { tag: 'R1' }), b = put(doc, 'R', 400, 0, { tag: 'R2' });
  // wires of other nets shut R1.b in on every side
  wire(doc, [60, -40], [60, 40]); wire(doc, [20, 40], [60, 40]); wire(doc, [20, -40], [60, -40]); wire(doc, [20, -40], [20, 40]);
  const plan = R.routeNet(src(doc), [{ ent: a, pin: 'b' }, { ent: b, pin: 'a' }]);
  ok(!plan.bad && !plan.failed.length && plan.add.length === 1, 'a ring of another net\'s wires is crossed, never joined', plan);
  const e = new Doc();
  const x = put(e, 'R', 0, 0, { tag: 'R1' }), y = put(e, 'R', 400, 0, { tag: 'R2' }), z = put(e, 'R', 0, 300, { tag: 'R3' }), q = put(e, 'R', 400, 300, { tag: 'R4' });
  // other parts' pins and boxes shut R1.b in
  for (const [px, py, t] of [[80, 0, 'R5'], [40, 40, 'R6'], [40, -40, 'R7']]) put(e, 'R', px + (t === 'R5' ? 40 : 0), py, { tag: t });
  put(e, 'R', 40, 0, { tag: 'R8', turns: 1 });
  const p2 = R.routeNet(src(e), [{ ent: x, pin: 'b' }, { ent: y, pin: 'a' }, { ent: z, pin: 'b' }, { ent: q, pin: 'a' }]);
  ok(!p2.bad && p2.failed.length === 1 && /R1\.b/.test(p2.failed[0].from + p2.failed[0].to) && p2.add.length >= 1, 'the walled pin is named and the rest is routed', p2);
}

section('A moved part: route again');
{
  const doc = new Doc();
  const v = put(doc, 'V', 0, 0, { tag: 'V1', values: { dc: '10' } }), r1 = put(doc, 'R', 120, 80, { tag: 'R1', values: { value: '1k' } }), r2 = put(doc, 'R', 280, 0, { tag: 'R2', turns: 1, values: { value: '3k' } }), g = put(doc, 'GND', 0, -160);
  R.applyPlan(doc, R.routeNet(src(doc), [{ ent: v, pin: 'p' }, { ent: r1, pin: 'a' }]));
  R.applyPlan(doc, R.routeNet(src(doc), [{ ent: r1, pin: 'b' }, { ent: r2, pin: 'a' }]));
  R.applyPlan(doc, R.routeNet(src(doc), [{ ent: v, pin: 'n' }, { ent: r2, pin: 'b' }, { ent: g, pin: 'g' }]));
  const before = netText(doc), volts = () => SIM.runOp(FD.readSheet(src(doc)).sheet).nets.map((n) => Number(n.v.toPrecision(10))).sort((a, b) => a - b).join();
  const v0 = volts();
  ok(before.split(' ').length === 3 && v0.split(',').some((x) => Math.abs(Number(x) - 7.5) < 1e-6), 'a divider is wired by the router', { before, v0 });
  move(doc, r1, 60, 100);
  ok(netText(doc) !== before, 'moving R1 alone leaves its wires behind');
  const mem = memory.get(doc.space);
  const plan = R.reroute(src(doc), { partIds: [r1], memory: mem });
  const n0 = doc.undoStack.length;
  R.applyPlan(doc, plan, 'CRREROUTE');
  ok(!plan.bad && !plan.failed.length && netText(doc) === before && doc.undoStack.length === n0 + 1, 'Route again reaches its pins: the net list is as before the move', { plan, after: netText(doc), before });
  ok(volts() === v0, 'and the operating point is the same', [volts(), v0]);
  doc.undo();
  ok(netText(doc) !== before, 'one Undo takes the whole second run back');
  doc.redo();
  // a wire alone
  const w = wires(doc)[0];
  const p2 = R.reroute(src(doc), { wireIds: [w.id], memory: mem });
  R.applyPlan(doc, p2);
  ok(!p2.bad && !p2.nothing && netText(doc) === before, 'Route again on one wire keeps the nets', { p2, after: netText(doc) });
  ok(R.reroute(src(doc), { partIds: [], wireIds: [] }).nothing, 'nothing chosen: nothing done');
  // a second move before routing keeps the first record
  move(doc, r1, 0, 40); move(doc, r1, 40, 0);
  const p3 = R.reroute(src(doc), { partIds: [r1], memory: mem });
  R.applyPlan(doc, p3);
  ok(netText(doc) === before, 'two moves in a row, then Route again', { p3, after: netText(doc) });
}

section('A turned part: route again');
for (const [label, rot] of [['a quarter turn', Math.PI / 2], ['a half turn, which puts each pin where the other was', Math.PI]]) {
  const doc = new Doc();
  const a = put(doc, 'R', 0, 0, { tag: 'R1' }), b = put(doc, 'R', 200, 0, { tag: 'R2' }), c = put(doc, 'R', 400, 0, { tag: 'R3' });
  R.applyPlan(doc, R.routeNet(src(doc), [{ ent: a, pin: 'b' }, { ent: b, pin: 'a' }]));
  R.applyPlan(doc, R.routeNet(src(doc), [{ ent: b, pin: 'b' }, { ent: c, pin: 'a' }]));
  const before = netText(doc);
  doc.change('ROTATE', () => { const e = doc.space.get(b); doc.update(b, { ...e, rot }, doc.space); });
  const plan = R.reroute(src(doc), { partIds: [b], memory: memory.get(doc.space) });
  const wrote = R.applyPlan(doc, plan);
  ok(wrote && netText(doc) === before, label + ': the nets come back as they were', { plan, after: netText(doc), before });
}

section('Moved onto its own old wire; a net that cannot be redrawn');
{
  const doc = new Doc();
  const a = put(doc, 'R', 0, 0, { tag: 'R1' }), b = put(doc, 'R', 200, 0, { tag: 'R2' }), c = put(doc, 'R', 400, 0, { tag: 'R3' });
  R.applyPlan(doc, R.routeNet(src(doc), [{ ent: a, pin: 'b' }, { ent: b, pin: 'a' }]));
  R.applyPlan(doc, R.routeNet(src(doc), [{ ent: b, pin: 'b' }, { ent: c, pin: 'a' }]));
  const before = netText(doc);
  move(doc, b, -80, 0);   // R2.b now sits where R2.a was
  const plan = R.reroute(src(doc), { partIds: [b], memory: memory.get(doc.space) });
  R.applyPlan(doc, plan);
  ok(netText(doc) === before, 'a pin moved onto the other pin\'s old wire is taken off it again', { plan, after: netText(doc), before });
  // a pin buried under other parts: that net keeps its old wires
  move(doc, b, 0, 400);
  for (const [x, y, turns] of [[80, 400, 1], [160, 400, 1]]) put(doc, 'R', x, y, { turns, tag: 'X' + x });
  const had = netText(doc), n = wires(doc).length;
  const p2 = R.reroute(src(doc), { partIds: [b], memory: memory.get(doc.space) });
  R.applyPlan(doc, p2);
  ok(!p2.bad && p2.failed.length >= 1 && (p2.add.length || netText(doc) === had) && wires(doc).length >= n - 1, 'a net with no way is named and keeps its wires', { p2, after: netText(doc), had });
}

section('Net names and the net check');
{
  const doc = new Doc();
  const a = put(doc, 'R', 0, 0, { tag: 'R1' }), b = put(doc, 'R', 300, 100, { tag: 'R2' });
  R.applyPlan(doc, R.routeNet(src(doc), [{ ent: a, pin: 'b' }, { ent: b, pin: 'a' }]));
  const w = wires(doc)[0], mid = { x: (w.pts[0].x + w.pts[1].x) / 2, y: (w.pts[0].y + w.pts[1].y) / 2 };
  const blk = B.netNameBlock();
  doc.change('n', () => { doc.defineBlock(blk); doc.add({ type: 'insert', block: blk.name, x: mid.x, y: mid.y, sx: 1, sy: 1, rot: 0, layer: 'CR-NET', color: null, attrs: { NET: 'out' } }, doc.space); });
  move(doc, b, 0, 100);
  const plan = R.reroute(src(doc), { partIds: [b], memory: memory.get(doc.space) });
  R.applyPlan(doc, plan);
  const read = FD.readSheet(src(doc));
  ok(read.info.names === 1 && !read.problems.some((p) => p.key === 'circuit.draw.nameloose'), 'a net name on a redrawn wire stays on the net', { problems: read.problems, plan });
  // names merge nets: joining two clicked pins is expected, anything else refuses the run
  ok(R.applyPlan(doc, { add: [[P(0, 0), P(20, 0)]], remove: [], moveNames: [], bad: { from: 'a', to: 'b' } }) === false, 'a plan that failed the net check is not written');
}

console.log(`\ntest-route: ${pass} passed, ${fail} failed (${((Date.now() - T0) / 1000).toFixed(1)} s)`);
process.exit(fail ? 1 : 0);
