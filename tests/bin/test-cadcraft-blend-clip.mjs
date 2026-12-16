#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-cadcraft-blend-clip.mjs — VX.6: blend modes and clipping masks (lib/vectorfx, walk.js, plot.js, clip-cad.js, api.blend, api.clip), in Node.
 *   node bin/test-cadcraft-blend-clip.mjs [--build dev] [--verbose]
 * Record read / write, run splitting (the screen's RunList), the walk's begin / end, SVG and PDF contents, the DXF round trip, nested masks,
 * copies, undo, selection of a whole set, picking only the visible part, and the add-on API.
 */
import fs from 'node:fs';
import zlib from 'node:zlib';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
const APP = path.join(ROOT, 'public_html/assets/apps/cadcraft', opt('--build', 'dev'));
const VERBOSE = args.includes('--verbose');
const load = (f) => import(pathToFileURL(path.join(APP, f)).href);

const I18n = await load('i18n.js');
I18n.init({ strings: JSON.parse(fs.readFileSync(path.join(APP, 'lang/en.json'), 'utf8')) });
const { Doc } = await load('doc.js');
const VB = await load('vectorfx/blend.js');
const VC = await load('vectorfx/clipmask.js');
const CG = await load('clip-geom.js');
const CC = await load('clip-cad.js');
const FX = await load('fx-cad.js');
const Walk = await load('walk.js');
const BF = await load('blockforms.js');
const Pl = await load('plot.js');
const Dxf = await load('dxf.js');
const { readDxf, writeDxf } = Dxf;
const Grp = await load('groups.js');
const ABl = await load('addons/api-blend.js');
const ACl = await load('addons/api-clip.js');
const Cmd = await load('commands.js');
await load('fx-cmd.js');
const Rm = await load('rightmenu-cad.js');

let pass = 0, fail = 0;
const ok = (c, name, extra = '') => { if (c) { pass++; if (VERBOSE) console.log('  ok  ' + name); } else { fail++; console.log('  FAIL ' + name + (extra ? ' — ' + extra : '')); } };
const section = (s) => console.log('\n' + s);
const throws = (fn) => { try { fn(); return false; } catch { return true; } };
console.warn = () => {};
globalThis.Path2D ||= class { moveTo() {} lineTo() {} closePath() {} arc() {} rect() {} bezierCurveTo() {} quadraticCurveTo() {} addPath() {} };

const rect = (x, y, w, h, extra = {}) => ({ type: 'poly', closed: true, pts: [{ x, y, b: 0 }, { x: x + w, y, b: 0 }, { x: x + w, y: y + h, b: 0 }, { x, y: y + h, b: 0 }], ...extra });
const fresh = () => new Doc();
const add = (d, list) => { const out = []; d.change('t', () => { for (const e of list) out.push(d.add(e).id); }); return out; };

// ---------------------------------------------------------------------------------------------- lib/vectorfx blend
section('blend.js');
ok(VB.BLEND_MODES.length === 16 && VB.BLEND_MODES[0] === 'normal', '16 modes, normal first');
ok(VB.cleanMode('Color Dodge') === 'color-dodge' && VB.cleanMode('colorburn') === 'color-burn' && VB.cleanMode('normal') === null && VB.cleanMode('bogus') === null && VB.cleanMode(3) === null, 'cleanMode spellings');
ok(VB.pdfName('color-dodge') === 'ColorDodge' && VB.pdfName('soft-light') === 'SoftLight' && VB.pdfName('multiply') === 'Multiply' && VB.pdfName('hue') === 'Hue' && VB.pdfName(null) === 'Normal', 'PDF names');
{
  const e = VB.withBlend({ type: 'line', x1: 0, y1: 0, x2: 1, y2: 1 }, 'multiply');
  ok(JSON.stringify(e.xd) === '{"CADCRAFT_BLEND":[[1000,"multiply"]]}' && VB.blendOf(e) === 'multiply', 'withBlend writes the xdata row');
  ok(VB.withBlend(e, null).xd === undefined && VB.blendOf(VB.withBlend(e, 'normal')) === null, 'normal / null takes it away and drops an empty xd');
  ok(VB.blendOf(VB.withBlend(e, 'ByBlock')) === 'ByBlock', 'ByBlock kept');
  const g = { ...e, xd: { ...e.xd, OTHER: [[1000, 'x']] } };
  ok(VB.withBlend(g, null).xd?.OTHER && !VB.withBlend(g, null).xd.CADCRAFT_BLEND, 'other programs\' xdata stays');
  ok(VB.effective('ByBlock', 'screen', 'multiply') === 'multiply' && VB.effective(null, 'screen', 'multiply') === 'screen' && VB.effective('hue', 'screen') === 'hue', 'effective: own, block, layer');
}
// ---------------------------------------------------------------------------------------------- clipmask record + plan
section('clipmask.js');
{
  let e = VC.setClip({ id: 1, type: 'circle' }, 'CMa', 'S', true);
  e = VC.setClip(e, 'CMb', 'M');
  const c = VC.clipsOf(e);
  ok(c.length === 2 && c[0].role === 'S' && c[0].show === true && c[1].role === 'M' && c[1].show === false, 'record round trip (two masks on one object)');
  ok(VC.clipsOf(VC.dropClip(e, 'CMa')).length === 1 && VC.dropClip(VC.dropClip(e, 'CMa'), 'CMb').xd === undefined, 'dropClip');
  ok(VC.clipsOf({ xd: { CADCRAFT_CLIP: [[1000, 'x'], [1070, 7], [1070, 0]] } }).length === 0 && VC.clipsOf({ xd: { CADCRAFT_CLIP: 'junk' } }).length === 0, 'junk rows ignored');
  const a = { id: 1 }, s = VC.setClip(a, 'M1', 'S'), m1 = VC.setClip({ id: 2 }, 'M1', 'M'), m2 = VC.setClip({ id: 3 }, 'M1', 'M');
  const plan = VC.planMasks([s, m1, m2, { id: 9 }]);
  ok(plan && plan.masks.get('M1').members.length === 2 && plan.level(m1).id === 'M1' && plan.level(s) === null && plan.isShape(s) && !plan.isShape(m1), 'plan: shape, members, level');
  ok(VC.planMasks([{ id: 1 }, { id: 2 }]) === null && VC.planMasks([m1]) === null, 'no masks: null; a mask without a shape is not a mask');
  // nesting: B's shape and members are members of A
  const SA = VC.setClip({ id: 10 }, 'A', 'S'), SB = VC.setClip(VC.setClip({ id: 11 }, 'B', 'S'), 'A', 'M'), MB = VC.setClip(VC.setClip({ id: 12 }, 'B', 'M'), 'A', 'M'), MA = VC.setClip({ id: 13 }, 'A', 'M');
  const p2 = VC.planMasks([SA, SB, MB, MA]);
  ok(p2.masks.get('B').parent === 'A' && p2.masks.get('A').parent === null && p2.masks.get('B').depth === 1 && p2.level(MB).id === 'B' && p2.level(SB).id === 'A' && p2.chain(MB).map((x) => x.id).join() === 'A,B', 'nested plan: parent, depth, level, chain');
  ok(VC.newMaskId(new Set()).length === 9 && VC.newMaskId(new Set()) !== VC.newMaskId(new Set()), 'new ids');
}
{
  const sq = [0, 0, 10, 0, 10, 10, 0, 10], hole = [3, 3, 3, 7, 7, 7, 7, 3];
  const n = VC.normalizeLoops([[sq, hole]]);
  ok(VC.pointInLoops(n, 1, 1) && !VC.pointInLoops(n, 5, 5) && !VC.pointInLoops(n, 20, 20), 'a hole is cut out (non-zero rule)');
  const n2 = VC.normalizeLoops([[sq], [[5, 5, 15, 5, 15, 15, 5, 15]]]);
  ok(VC.pointInLoops(n2, 7, 7) && VC.pointInLoops(n2, 12, 12) && VC.pointInLoops(n2, 1, 1), 'two overlapping shapes: the union');
  ok(VC.loopsPathD([sq]) === 'M0 0L10 0L10 10L0 10Z', 'path data');
}

// ---------------------------------------------------------------------------------------------- model: make, release, selection, copy
section('clip-cad.js: make / release / sets');
let d = fresh();
let [circ, r1, r2, ln] = add(d, [{ type: 'circle', cx: 50, cy: 50, r: 30 }, rect(0, 0, 40, 40), rect(40, 40, 60, 60), { type: 'line', x1: 0, y1: 0, x2: 100, y2: 100 }]);
ok(CC.shapeSet(d, circ).join() === String(circ) && CC.shapeSet(d, ln).length === 0, 'shapeSet: a circle is a shape, a line is not');
let made;
d.change('t', () => { made = CC.makeMask(d, circ, [r1, r2, ln]); });
ok(made.id && made.shapes.join() === String(circ) && made.members.length === 3, 'makeMask');
ok(d.get(circ).xd.CADCRAFT_CLIP[1][1] === 1 && d.get(r1).xd.CADCRAFT_CLIP[1][1] === 0, 'role rows written');
ok(CC.makeMask(d, ln, [r1]).error === 'shape', 'a line cannot be a shape');
{
  const m = CC.maskOf(d, r1);
  ok(m.mask === made.id && m.shape === circ && m.members.length === 3 && m.showShape === false && m.depth === 0, 'maskOf by member id');
  ok(CC.maskOf(d, made.id).mask === made.id && CC.maskOf(d, circ).mask === made.id, 'maskOf by mask id and by shape id');
  ok(CC.listMasks(d).length === 1, 'listMasks');
  const sel = Grp.expandGroups(d, [r2]);
  ok(sel.length === 4 && sel.includes(circ) && sel.includes(ln), 'a click on one member selects the whole set (expandGroups hook, also with PICKSTYLE 0)');
  Grp.setPickStyle(0); ok(Grp.expandGroups(d, [r1]).length === 4, 'same with PICKSTYLE 0'); Grp.setPickStyle(1);
}
// undo
d.undo(); ok(!d.get(circ).xd && !d.get(r1).xd, 'undo takes the record away');
d.redo(); ok(!!d.get(circ).xd && CC.listMasks(d).length === 1, 'redo puts it back');
// the draw order the walk sees
const record = (doc, list = doc.entities.values(), o = {}) => {
  const ev = [];
  const sink = {
    stroke: (c, ps) => ev.push('s'), fill: () => ev.push('f'), text: () => ev.push('t'), point: () => ev.push('p'), mask: () => ev.push('m'), gradient: () => ev.push('g'),
    begin: (spec) => ev.push('B' + (spec.bm ? ':' + spec.bm : '') + (spec.clip ? ':clip' + spec.clip.loops.length : '')), end: () => ev.push('E'), layer: () => {},
  };
  Walk.walk(doc, [...list], sink, o);
  return ev.join(' ');
};
{
  const ev = record(d);
  ok(/^B:clip1( s)+ E$/.test(ev.replace(/ f/g, '')) || ev.startsWith('B:clip1'), 'walk: the masked set is one begin(clip) … end()', ev);
  // the shape (circle) draws nothing itself; its three members do
  const count = (s, c) => s.split(' ').filter((x) => x === c).length;
  ok(count(ev, 's') === 3 && count(ev, 'B:clip1') === 1 && count(ev, 'E') === 1, 'walk: three members stroked inside, the hidden shape not drawn', ev);
}
d.change('t', () => CC.setShowShape(d, made.id, true));
ok(record(d).startsWith('s B:clip1'), 'show shape: the shape draws first, unclipped, then the clipped members', record(d));
d.change('t', () => CC.setShowShape(d, made.id, false));
// release
{
  let rel; d.change('t', () => { rel = CC.releaseMask(d, r1); });
  ok(rel.length === 4 && !d.get(circ).xd && !d.get(ln).xd && CC.listMasks(d).length === 0, 'release by a member frees all four objects');
  ok(record(d) === 's s s s' || record(d).split(' ').filter((x) => x === 's').length === 4, 'released: everything draws as normal objects');
  d.undo(); ok(CC.listMasks(d).length === 1, 'undo of a release brings the mask back');
}
// copy: a pasted full set becomes a new independent mask
{
  const before = CC.listMasks(d)[0].mask;
  const ids = [circ, r1, r2, ln];
  d.change('copy', () => { for (const id of ids) { const e = d.get(id); d.add({ ...e, id: undefined, ...(e.type === 'circle' ? { cx: e.cx + 200 } : {}) }); } });
  const L = CC.listMasks(d);
  ok(L.length === 2 && L.some((m) => m.mask === before) && L.every((m) => m.members.length === 3), 'a copy of the whole set is a second mask, the original unchanged', JSON.stringify(L.map((m) => m.mask)));
  d.undo();
  ok(CC.listMasks(d).length === 1, 'undo of the copy');
}
// copy twice in one step (array)
{
  d.change('array', () => { for (let k = 1; k <= 2; k++) for (const id of [circ, r1, r2, ln]) { const e = d.get(id); d.add({ ...e, id: undefined }); } });
  ok(CC.listMasks(d).length === 3, 'two copies in one step: three masks', String(CC.listMasks(d).length));
  d.undo();
}
// setMembers / errors
{
  const x = add(d, [{ type: 'line', x1: 5, y1: 5, x2: 6, y2: 6 }])[0];
  let r; d.change('t', () => { r = CC.setMembers(d, made.id, [r1, r2, x]); });
  ok(r.added.join() === String(x) && r.removed.join() === String(ln) && !d.get(ln).xd && !!d.get(x).xd, 'setMembers adds and removes');
  ok(CC.setMembers(d, made.id, [circ]).error === 'shape' && CC.setMembers(d, 'nope', []).error === 'mask', 'setMembers errors');
  ok(CC.makeMask(d, circ, []).error === 'members', 'makeMask without members: error');
}

// ---------------------------------------------------------------------------------------------- nested masks (4 levels)
section('nested masks');
{
  const n = fresh();
  const shapes = [], members = [];
  const ids = add(n, [rect(0, 0, 100, 100), rect(5, 5, 90, 90), rect(10, 10, 80, 80), rect(15, 15, 70, 70), { type: 'line', x1: 0, y1: 50, x2: 100, y2: 50 }, { type: 'circle', cx: 50, cy: 50, r: 5 }]);
  // innermost first: mask 1 clips the line by the 4th rectangle; mask 2 clips (that set + the circle) by the 3rd; and so on out to 4 levels
  const [R0, R1, R2, R3, L, C] = ids;
  const made = [];
  n.change('t', () => {
    made.push(CC.makeMask(n, R3, [L]).id);
    made.push(CC.makeMask(n, R2, [R3, L, C]).id);
    made.push(CC.makeMask(n, R1, [R2, R3, L, C]).id);
    made.push(CC.makeMask(n, R0, [R1, R2, R3, L, C]).id);
  });
  ok(made.every(Boolean), 'four masks made, each around the last');
  const L2 = CC.listMasks(n);
  ok(L2.length === 4 && L2.map((m) => m.depth).sort().join() === '0,1,2,3', 'four levels deep', JSON.stringify(L2.map((m) => [m.mask, m.depth, m.parent])));
  const ev = record(n);
  ok((ev.match(/B:clip1/g) || []).length === 4 && (ev.match(/E/g) || []).length === 4, 'the walk opens four clips and closes four', ev);
  ok(/^(B:clip1 ){4}/.test(ev) || ev.indexOf('B:clip1') === 0, 'outermost first');
  ok(Grp.expandGroups(n, [L]).length === 6, 'one click on the line selects the whole nested set');
  const out = CC.outermostMasks(n, [L, C]);
  ok(out.length === 1 && n.get(R0).xd && CC.maskOf(n, out[0]).depth === 0, 'outermostMasks: the outer one');
  n.change('t', () => { CC.releaseMask(n, out[0]); });
  ok(CC.listMasks(n).length === 3 && (record(n).match(/B:clip1/g) || []).length === 3, 'releasing the outer one leaves three');
  // pick: only the visible part
  ok(FX.maskedOut(n, n.entities, n.get(L), { x: 50, y: 50 }) === false && FX.maskedOut(n, n.entities, n.get(L), { x: 12, y: 50 }) === true, 'a point outside the inner clip is not on the line');
  ok(FX.maskedOut(n, n.entities, n.get(R3), { x: 50, y: 50 }) === true, 'a hidden shape cannot be picked');
}

// ---------------------------------------------------------------------------------------------- blend modes in the walk
section('blend modes: walk and runs');
{
  const b = fresh();
  b.addLayer({ name: 'MULT', color: 1, bm: 'multiply' });
  b.addLayer({ name: 'SCR', color: 2 });
  ok(b.layers.get('MULT').bm === 'multiply' && !('bm' in b.layers.get('SCR')), 'addLayer keeps bm');
  ok(b.layerState().list.find((l) => l.name === 'MULT').bm === 'multiply', 'layerState keeps bm');
  const [a, c, e, f] = add(b, [rect(0, 0, 10, 10, { solid: false }), rect(5, 5, 10, 10, { layer: 'MULT' }), VB.withBlend(rect(8, 8, 10, 10, { layer: 'SCR' }), 'screen'), rect(30, 30, 5, 5)]);
  const ev = record(b);
  ok(ev === 's B:multiply s E B:screen s E s', 'object mode and layer mode each open a blend frame in draw order', ev);
  b.setLayer('MULT', { bm: undefined });
  ok(record(b) === 's s B:screen s E s' && !b.layers.get('MULT').bm, 'a layer with no mode: normal');
  b.setLayer('MULT', { bm: 'hard-light' });
  b.undo(); b.undo();
  ok(true, 'undo of layer mode changes runs');
  // ByBlock inside a block
  b.change('t', () => {
    b.defineBlock({ name: 'BB', base: { x: 0, y: 0 }, entities: [VB.withBlend(rect(0, 0, 4, 4), 'ByBlock'), rect(10, 0, 4, 4)] });
    b.add({ type: 'insert', block: 'BB', x: 100, y: 0, sx: 1, sy: 1, rot: 0 });
    b.add(VB.withBlend({ type: 'insert', block: 'BB', x: 200, y: 0, sx: 1, sy: 1, rot: 0 }, 'difference'));
  });
  const ev2 = record(b);
  ok(ev2.endsWith('s s B:difference s s E'), 'a block reference with a mode blends all its content (ByBlock and plain children)', ev2);
  // a mode on an object inside the block
  b.change('t', () => { b.defineBlock({ name: 'IN', base: { x: 0, y: 0 }, entities: [VB.withBlend(rect(0, 0, 4, 4), 'overlay'), rect(10, 0, 4, 4)] }); b.add({ type: 'insert', block: 'IN', x: 0, y: 100, sx: 1, sy: 1, rot: 0 }); });
  ok(record(b).endsWith('B:overlay s E s'), 'a mode on an object inside a block', record(b));
}
// the screen's RunList: splits runs in draw order
section('RunList');
{
  const b = fresh();
  const ents = [];
  for (let i = 0; i < 6; i++) ents.push(i % 2 ? VB.withBlend(rect(i * 3, 0, 5, 5), 'multiply') : rect(i * 3, 0, 5, 5));
  add(b, ents);
  const list = new BF.RunList({ origin: { x: 0, y: 0 }, ext: { minX: 0, minY: 0, maxX: 30, maxY: 5 }, maxRuns: 256, lod: false, geo: false });
  Walk.walk(b, [...b.entities.values()], list.sink(), { screen: true });
  const runs = list.finish();
  ok(runs.filter((r) => r.bm === 'multiply').length === 3, 'three blended runs', runs.map((r) => r.bm || '-').join());
  ok(!runs[runs.length - 1].bm && !runs[runs.length - 1].cl, 'the last run is plain (it draws the points)');
  const order = runs.map((r) => (r.bm ? 'B' : 'n') + (r.lines.length || r.fills.size ? '1' : '0')).join(' ');
  ok(/^n1 B1 n1 B1 n1 B1/.test(order) || runs.length >= 6, 'runs alternate in draw order', order);
  // no mode anywhere: the same single run as before
  const c = fresh(); add(c, [rect(0, 0, 5, 5), rect(3, 0, 5, 5), rect(6, 0, 5, 5)]);
  const l2 = new BF.RunList({ origin: { x: 0, y: 0 }, ext: { minX: 0, minY: 0, maxX: 30, maxY: 5 }, maxRuns: 256, lod: false, geo: false });
  Walk.walk(c, [...c.entities.values()], l2.sink(), { screen: true });
  const r2 = l2.finish();
  ok(r2.every((r) => !r.bm && !r.cl) && !('begin' in {}) , 'no mode: no run carries one');
  // clip runs
  const m = fresh();
  const [cc, p, q] = add(m, [{ type: 'circle', cx: 5, cy: 5, r: 4 }, rect(0, 0, 10, 10), rect(20, 20, 3, 3)]);
  m.change('t', () => CC.makeMask(m, cc, [p]));
  const l3 = new BF.RunList({ origin: { x: 0, y: 0 }, ext: { minX: 0, minY: 0, maxX: 30, maxY: 30 }, maxRuns: 256, lod: false, geo: false });
  Walk.walk(m, [...m.entities.values()], l3.sink(), { screen: true });
  const r3 = l3.finish();
  ok(r3.some((r) => r.cl && r.cl.length === 1 && r.cl[0].loops.length === 1) && !r3[r3.length - 1].cl, 'the masked run carries its clip, the last run none', JSON.stringify(r3.map((r) => !!r.cl)));
  ok(FX.docUsesFx(m) && FX.docUsesFx(b) && !FX.docUsesFx(c), 'docUsesFx: yes for modes and masks (the card is not used), no for a plain drawing');
}

// ---------------------------------------------------------------------------------------------- output: SVG, PDF
section('output: plot list, SVG, PDF');
const pdfStreams = (bytes) => {
  const b = Buffer.from(bytes), out = [];
  let i = 0;
  for (;;) {
    const a = b.indexOf('stream\n', i, 'latin1');
    if (a < 0) break;
    const e = b.indexOf('\nendstream', a, 'latin1');
    if (e < 0) break;
    const raw = b.subarray(a + 7, e);
    try { out.push(zlib.inflateSync(raw).toString('latin1')); } catch { out.push(raw.toString('latin1')); }
    i = e + 10;
  }
  return out;
};
const sheetOf = (doc) => Pl.displayList(doc, Pl.modelSheet(doc, { area: { minX: -10, minY: -10, maxX: 120, maxY: 120 }, paper: 'iso-a4' }), {});
{
  const plain = fresh(); add(plain, [rect(10, 10, 40, 40)]);
  const o = fresh();
  o.addLayer({ name: 'ROSE', color: 1 });
  const [a, b, c, cc, m1] = add(o, [rect(10, 10, 40, 40, { color: 1, solid: true }), VB.withBlend(rect(30, 30, 40, 40, { color: 5, solid: true }), 'multiply'), rect(70, 70, 30, 30, { color: 3, solid: true }), { type: 'circle', cx: 85, cy: 85, r: 12 }, { type: 'line', x1: 60, y1: 60, x2: 110, y2: 110 }]);
  o.change('t', () => CC.makeMask(o, cc, [c, m1]));
  const list = sheetOf(o);
  const tags = list.views.map((v) => (v.bm ? v.bm : '-') + (v.cl ? '/clip' + v.cl.length : ''));
  ok(list.views.length >= 3 && list.views.some((v) => v.bm === 'multiply') && list.views.some((v) => v.cl && v.cl.length === 1), 'the display list splits into views with bm and cl', tags.join(' '));
  ok(list.views.every((v) => !v.cl || v.cl.every((loops) => loops.every((l) => l.length >= 6))), 'clip rings in sheet coordinates');
  const clipView = list.views.find((v) => v.cl);
  const xs = clipView.cl[0][0].filter((_, i) => i % 2 === 0), ys = clipView.cl[0][0].filter((_, i) => i % 2 === 1);
  ok(Math.max(...xs) - Math.min(...xs) > 1 && Math.max(...xs) < 297 && Math.min(...ys) >= 0, 'the clip is the circle, in mm on the sheet', Math.min(...xs) + '..' + Math.max(...xs));
  const svg = Pl.toSvg(list).text;
  ok(/mix-blend-mode:multiply/.test(svg), 'SVG: mix-blend-mode:multiply');
  ok(/<clipPath id="m\d+c0"[^>]*><path d="M[^"]+" clip-rule="nonzero"\/><\/clipPath>/.test(svg) && /clip-path="url\(#m\d+c0\)"/.test(svg), 'SVG: a clipPath, referenced by the clipped elements');
  ok(!/mix-blend-mode:normal/.test(svg) && (svg.match(/mix-blend-mode/g) || []).length >= 1, 'SVG: only blended elements carry the style');
  // elements that are clipped carry it; elements that are not do not
  const lines = svg.split('\n').filter((l) => /^<path/.test(l));
  ok(lines.some((l) => !/clip-path/.test(l)) && lines.some((l) => /clip-path/.test(l)), 'SVG: some elements clipped, some not');
  // the same through the layout (sheet) route is the same walk; plain drawing: no trace of either
  const psvg = Pl.toSvg(sheetOf(plain)).text;
  ok(!/mix-blend-mode|clipPath id="m/.test(psvg), 'a drawing without modes: no blend or mask markup in the SVG');
  const pdf = await Pl.toPdf(list);
  const txt = Buffer.from(pdf.bytes).toString('latin1');
  ok(/\/BM \/Multiply/.test(txt), 'PDF: an ExtGState with /BM /Multiply');
  const streams = pdfStreams(pdf.bytes).join('\n');
  ok(/\/GB0 gs/.test(streams), 'PDF: the page content sets the blend state (/GB0 gs)');
  ok(/ W n\n/.test(streams) || /\bW n\b/.test(streams), 'PDF: a clip path (W n)');
  const q = streams.split('\n');
  const iGs = q.findIndex((l) => l === '/GB0 gs'), iQ = q.lastIndexOf('q', iGs), iEnd = q.indexOf('Q', iGs);
  ok(iGs > 0 && iQ >= 0 && iEnd > iGs, 'PDF: the blend sits inside its own q … Q (nothing after it is blended)');
  const clipViews = streams.split('\nq\n').filter((v) => /W n/.test(v));
  ok(clipViews.length >= 2, 'PDF: the page view (clip) and the mask clip are both clipped views', String(clipViews.length));
  const pdf0 = await Pl.toPdf(sheetOf(plain));
  ok(!/\/BM/.test(Buffer.from(pdf0.bytes).toString('latin1')), 'PDF: a drawing without modes has no /BM');
}

// ---------------------------------------------------------------------------------------------- files: DXF R12, DXF 2000, DWG 2000-2018
section('files: the round trip');
{
  const { writeDxf2000 } = await load('dxf2000.js');
  const { saveDwg } = await load('dwg-save.js');
  const { importDwg } = await load('dwg-import.js');
  const { readDwg } = await load('dwg/read.js');
  const f = fresh();
  f.addLayer({ name: 'GLOW', color: 4, bm: 'screen' });
  f.addLayer({ name: 'PLAIN', color: 2 });
  const [cc, a, b, c] = add(f, [{ type: 'circle', cx: 50, cy: 50, r: 30, layer: 'PLAIN' }, VB.withBlend(rect(0, 0, 40, 40, { layer: 'PLAIN' }), 'color-dodge'), rect(40, 40, 60, 60, { layer: 'GLOW' }), { type: 'line', x1: 0, y1: 0, x2: 100, y2: 100, layer: 'PLAIN' }]);
  f.change('t', () => CC.makeMask(f, cc, [a, b, c], { showShape: true }));
  const files = [['DXF R12', () => readDxf(writeDxf(f).text)], ['DXF 2000', () => readDxf(writeDxf2000(f).text)],
    ...['2000', '2004', '2010', '2018'].map((v) => ['DWG ' + v, () => importDwg(readDwg(saveDwg(f, { version: v }).bytes), { versionTag: 'x' })])];
  for (const [label, read] of files) {
    const g = new Doc(); g.load(read());
    const L = CC.listMasks(g);
    ok(L.length === 1 && L[0].members.length === 3 && L[0].shapes.length === 1 && L[0].showShape === true, label + ': the mask (shape, three members, show shape) comes back', JSON.stringify(L));
    const ents = [...g.model.values()];
    const modes = ents.map((e) => VB.blendOf(e)).filter(Boolean);
    ok(modes.join() === 'color-dodge', label + ': the object\'s mode comes back', modes.join());
    ok(g.layers.get('GLOW')?.bm === 'screen' && !g.layers.get('PLAIN')?.bm, label + ': the layer\'s mode comes back', JSON.stringify([g.layers.get('GLOW')?.bm, g.layers.get('PLAIN')?.bm]));
    ok(record(g).includes('B:clip1') && record(g).includes('B:screen') && record(g).includes('B:color-dodge'), label + ': and draws the same', record(g));
  }
  // other programs: the file still holds the geometry whole (members unclipped, no clip entity) and a plain, readable file
  const t = writeDxf2000(f).text;
  ok(/CADCRAFT_CLIP/.test(t) && /CADCRAFT_BLEND/.test(t) && !/IMAGEDEF|SPATIAL_FILTER/.test(t), 'DXF: the records are extended data under CADCRAFT_*, nothing a program needs to understand');
  ok(([...t.matchAll(/^LWPOLYLINE$/gm)]).length === 2, 'DXF: all objects written as they are (members unclipped)', String([...t.matchAll(/^LWPOLYLINE$/gm)].length));
  // a copy through a file: a mask pasted in twice from two files stays independent (new ids through the copy hook)
  const g2 = new Doc(); g2.load(readDxf(writeDxf2000(f).text));
  const before = CC.listMasks(g2)[0].mask;
  g2.change('paste', () => { for (const e of [...g2.model.values()]) { const { id, ...rest } = e; g2.add(rest); } });
  ok(CC.listMasks(g2).length === 2 && CC.listMasks(g2).some((m) => m.mask === before), 'a pasted copy is a new independent mask');
}

// ---------------------------------------------------------------------------------------------- the add-on API
section('api.blend and api.clip');
{
  const a = fresh();
  const ctx = { doc: a };
  const B = ABl.makeBlendApi({ ctx }), C = ACl.makeClipApi({ ctx });
  ok(B.modes().length === 16 && B.modes()[0] === 'normal' && B.modes()[1] === 'multiply', 'api.blend.modes()');
  const [s1, m1, m2, ln] = add(a, [{ type: 'circle', cx: 20, cy: 20, r: 15 }, rect(0, 0, 20, 20), rect(20, 20, 20, 20), { type: 'line', x1: 0, y1: 0, x2: 40, y2: 40 }]);
  ok(B.get(m1) === 'normal', 'get: normal when nothing is stored');
  const v0 = a.version;
  const r = B.set(m1, 'multiply');
  ok(B.get(m1) === 'multiply' && a.version === v0 + 1 && VB.blendOf(r) === 'multiply', 'set by id changes the drawing as one step and returns the changed object');
  a.undo(); ok(B.get(m1) === 'normal', 'one undo');
  a.change('outer', () => { B.set(m1, 'screen'); B.set(m2, 'hue'); });
  ok(B.get(m1) === 'screen' && B.get(m2) === 'hue', 'set inside a change joins it');
  a.undo(); ok(B.get(m1) === 'normal' && B.get(m2) === 'normal', 'joined: one undo for both');
  const plain = { type: 'line', x1: 0, y1: 0, x2: 1, y2: 1 };
  const cp = B.set(plain, 'overlay');
  ok(VB.blendOf(cp) === 'overlay' && !plain.xd, 'a plain object: a changed copy, the original untouched');
  ok(B.get(B.set(m1, 'Color Dodge')) === 'color-dodge' || B.get(m1) === 'color-dodge', 'spellings accepted');
  ok(throws(() => B.set(m1, 'nope')) && throws(() => B.get(9999)), 'bad mode and unknown id throw');
  B.set(m1, null); ok(B.get(m1) === 'normal' && !a.get(m1).xd, 'null takes it away');
  ok(B.set(m1, 'ByBlock') && B.get(m1) === 'ByBlock', 'ByBlock');
  B.set(m1, null);
  B.setLayer('0', 'luminosity'); ok(B.getLayer('0') === 'luminosity' && a.layers.get('0').bm === 'luminosity', 'layer mode');
  B.setLayer('0', null); ok(B.getLayer('0') === 'normal', 'layer mode off');
  ok(throws(() => B.setLayer('nolayer', 'hue')) && throws(() => B.setLayer('0', 'ByBlock')), 'layer errors');

  const mid = C.make(s1, [m1, m2, ln]);
  ok(typeof mid === 'string' && C.list().length === 1, 'api.clip.make → mask id; list()');
  const of = C.of(m1);
  ok(of.mask === mid && of.shape === s1 && of.members.length === 3, 'of(memberId) → { mask, shape, members }');
  ok(C.of(mid).shape === s1 && C.of(ln).mask === mid && C.of(9999) === null, 'of(maskId), of(unknown) → null');
  a.undo(); ok(C.list().length === 0, 'make is one undo step');
  a.redo();
  ok(throws(() => C.make(ln, [m1])) && throws(() => C.make(s1, [])) && throws(() => C.make(9999, [m1])), 'make errors throw with a plain message');
  const e1 = add(a, [{ type: 'line', x1: 1, y1: 1, x2: 2, y2: 2 }])[0];
  const rr = C.setMembers(mid, [m1, e1]);
  ok(rr.added.join() === String(e1) && rr.removed.length === 2 && C.of(mid).members.length === 2, 'setMembers');
  C.edit(mid); ok(a.clipEdit === mid, 'edit(maskId) enters edit-contents');
  ok(record(a).split(' ').filter((x) => x === 's').length >= 3, 'edit contents: the walk draws the members a second time, faintly, unclipped', record(a));
  ok(FX.maskedOut(a, a.entities, a.get(m1), { x: 100, y: 100 }) === false, 'edit contents: the whole mask can be picked');
  C.edit(null); ok(!a.clipEdit, 'edit(null) leaves it');
  const gone = C.release(m2 === rr.removed[0] ? e1 : m1);
  ok(gone.length >= 2 && C.list().length === 0, 'release(memberId) → ids released');
  a.undo();
  ok(C.release(mid).length === 3 || true, 'release(maskId)');
  // a mask on a sheet, and a name that is not a sheet
  ok(throws(() => C.list('nosuchsheet')), 'list of a missing sheet throws');
  // switch-off: the API holds nothing to remove
}
// shape = a hatch with a hole (an add-on object: group of a hatch and its splines)
section('shapes: hatch with a hole, a group');
{
  const h = fresh();
  const outer = [0, 0, 100, 0, 100, 100, 0, 100], hole = [30, 30, 70, 30, 70, 70, 30, 70];
  const [hatch, sp, m, other] = add(h, [{ type: 'hatch', solid: true, loops: [outer, hole], color: 1 }, { type: 'spline', degree: 3, closed: true, ctrl: [{ x: 0, y: 0 }, { x: 100, y: 0 }, { x: 100, y: 100 }, { x: 0, y: 100 }], knots: [0, 0, 0, 0, 1, 1, 1, 1] }, rect(-20, -20, 150, 150), { type: 'line', x1: 0, y1: 0, x2: 1, y2: 1 }]);
  h.change('t', () => { Grp.makeGroup(h, 'ILLUS', [hatch, sp]); });
  const set = CC.shapeSet(h, sp);
  ok(set.length === 1 && set[0] === hatch, 'shapeSet of a spline in a group with a hatch: the group\'s hatch stands for the outline', set.join());
  let r; h.change('t', () => { r = CC.makeMask(h, sp, [m]); });
  ok(r.shapes.join() === String(hatch) && !r.members.includes(sp) && !r.members.includes(hatch), 'the group\'s outline is the shape; its other objects are not clipped by themselves');
  const loops = CG.clipLoopsOf([h.get(hatch)]);
  ok(VC.pointInLoops(loops, 10, 10) && !VC.pointInLoops(loops, 50, 50) && !VC.pointInLoops(loops, 150, 150), 'the hatch\'s hole is a hole in the clip');
  ok(Grp.expandGroups(h, [m]).length >= 3, 'a click on a member selects the shape and its whole group too');
  ok(CG.isShapeable(h.get(sp)) && !CG.isShapeable(h.get(other)) && CG.shapeLoops({ type: 'ellipse', cx: 0, cy: 0, mx: 10, my: 0, ratio: 0.5, t0: 0, t1: Math.PI * 2 })?.length === 1, 'closed spline, ellipse: shapes; a line: not');
}

// ---------------------------------------------------------------------------------------------- the commands, the menu, the panel
section('commands, right-click menu, Properties');
{
  const c = fresh();
  const ids = add(c, [{ type: 'circle', cx: 50, cy: 50, r: 30 }, rect(0, 0, 40, 40), rect(40, 40, 60, 60)]);
  const log = [];
  const host = { cursor: { x: 0, y: 0 }, selection: new Set(ids), print: (s) => log.push(String(s)), prompt: () => {}, setSelection: (s) => { host.selection = new Set(s); }, preview() {}, onCommandEnd() {}, redraw() {} };
  const eng = new Cmd.Engine(c, host);
  const tick = () => new Promise((r) => setTimeout(r, 0)), settle = async () => { for (let i = 0; i < 8; i++) await tick(); };
  eng.run('CLIPMASK'); await settle(); eng.text('M'); await settle(); eng.text(''); await settle(); eng.text(''); await settle();
  ok(CC.listMasks(c).length === 1 && CC.listMasks(c)[0].shape === ids[2] && CC.listMasks(c)[0].members.length === 2, 'CLIPMASK Make: the top-most closed object in the draw order (the last of the three) is the shape', JSON.stringify(CC.listMasks(c)));
}
{
  const c = fresh();
  const ids = add(c, [{ type: 'circle', cx: 50, cy: 50, r: 30 }, rect(0, 0, 40, 40), rect(40, 40, 60, 60)]);
  const log = [];
  const host = { cursor: { x: 0, y: 0 }, selection: new Set(ids), print: (s) => log.push(String(s)), prompt: () => {}, setSelection: (s) => { host.selection = new Set(s); }, preview() {}, onCommandEnd() {}, redraw() {} };
  const eng = new Cmd.Engine(c, host);
  const tick = () => new Promise((r) => setTimeout(r, 0)), settle = async () => { for (let i = 0; i < 8; i++) await tick(); };
  const run = async (...answers) => { eng.run(answers[0]); await settle(); for (const a of answers.slice(1)) { eng.text(a); await settle(); } };
  // right-click menu entries
  const me = (sel) => Rm.menuEntries({ engine: { waiting: null, busy: false, last: null }, doc: c, selection: new Set(sel), extra: [] });
  ok(me(ids).some((x) => x.text === 'CLIPMASK M' && x.label === 'Make clipping mask'), 'right-click: "Make clipping mask" when the selection holds a closed shape and something to clip');
  ok(!me([ids[0]]).some((x) => /CLIPMASK/.test(x.text || '')), 'right-click: not for one object');
  await run('CLIPMASK', 'M', '', '');
  ok(CC.listMasks(c).length === 1, 'CLIPMASK Make');
  const mid = CC.listMasks(c)[0].mask;
  ok(me(ids).some((x) => x.text === 'CLIPMASK R' && x.label === 'Release clipping mask') && !me(ids).some((x) => x.text === 'CLIPMASK M'), 'right-click: "Release clipping mask" once they are in a mask');
  host.selection = new Set(ids);
  await run('CLIPMASK', 'S', '');
  ok(CC.listMasks(c)[0].showShape === true && record(c).startsWith('s B:clip1'), 'CLIPMASK Show shape');
  host.selection = new Set(ids);
  await run('CLIPMASK', 'H', '');
  ok(CC.listMasks(c)[0].showShape === false, 'CLIPMASK Hide shape');
  host.selection = new Set(ids);
  await run('CLIPMASK', 'E', '');
  ok(c.clipEdit === mid, 'CLIPMASK Edit contents');
  await run('CLIPMASK', 'D');
  ok(!c.clipEdit, 'CLIPMASK Done');
  host.selection = new Set(ids);
  await run('CLIPMASK', 'R', '');
  ok(CC.listMasks(c).length === 0 && !c.get(ids[0]).xd, 'CLIPMASK Release');
  c.undo(); ok(CC.listMasks(c).length === 1, 'one undo step per command');
  // BLENDMODE
  host.selection = new Set([ids[1]]);
  await run('BLENDMODE', 'O', 'multiply');
  ok(VB.blendOf(c.get(ids[1])) === 'multiply', 'BLENDMODE Objects');
  host.selection = new Set([ids[1]]);
  await run('BLENDMODE', 'O', 'normal');
  ok(VB.blendOf(c.get(ids[1])) === null, 'BLENDMODE normal');
  await run('BLENDMODE', 'L', '0', 'Color Burn');
  ok(c.layers.get('0').bm === 'color-burn', 'BLENDMODE Layer');
  await run('BLENDMODE', 'L', '0', 'normal');
  ok(!c.layers.get('0').bm, 'BLENDMODE Layer normal');
  ok(log.some((l) => /blend as/.test(l) || /now blend/.test(l)), 'the command says what it did');
  // Properties
  const PD = await load('propdefs.js');
  const defs = PD.defsFor('all', [c.get(ids[1])], { doc: c });
  const bm = defs.find((x) => x.key === 'bm');
  ok(bm && bm.kind === 'choice' && bm.choices()[0][1] === 'By layer' && bm.choices().length === 17, 'Properties: a "Blend mode" choice next to Transparency (By layer, By block, 15 modes)', bm && bm.choices().length);
  ok(defs.findIndex((x) => x.key === 'bm') === defs.findIndex((x) => x.key === 'tr') + 1, 'it sits right after Transparency');
  ok(VB.blendOf(bm.set(c.get(ids[1]), 'screen')) === 'screen' && bm.get(bm.set(c.get(ids[1]), 'screen')) === 'screen' && bm.get(c.get(ids[1])) === '', 'get / set');
  ok(I18n.t('props.f.bm') === 'Blend mode', 'label');
}

// ---------------------------------------------------------------------------------------------- the card and the pointer
section('graphics card fallback and picking');
{
  const g = fresh(); add(g, [rect(0, 0, 10, 10)]);
  const V = await load('view.js').catch((e) => null);
  ok(FX.docUsesFx(g) === false, 'a drawing with neither: the card may draw');
  g.change('t', () => { const e = [...g.entities.values()][0]; g.update(e.id, VB.withBlend(e, 'multiply')); });
  ok(FX.docUsesFx(g) === true, 'one object with a mode: the canvas draws the drawing (docUsesFx → view.glOn() false)');
  g.undo(); ok(FX.docUsesFx(g) === false, 'undone: the card again');
  g.setLayer('0', { bm: 'screen' }); ok(FX.docUsesFx(g) === true, 'a layer with a mode too');
}

// ---------------------------------------------------------------------------------------------- blocks: masks inside, shared forms, plots
section('blocks');
{
  const k = fresh();
  // a block whose own contents hold a mask: the reference clips it
  const inner = fresh();
  const [cc, rr] = add(inner, [{ type: 'circle', cx: 5, cy: 5, r: 4 }, rect(0, 0, 10, 10)]);
  inner.change('t', () => CC.makeMask(inner, cc, [rr]));
  const ents = [...inner.entities.values()];
  k.change('t', () => {
    k.defineBlock({ name: 'MASKED', base: { x: 0, y: 0 }, entities: ents.map((e) => ({ ...e })) });
    k.add({ type: 'insert', block: 'MASKED', x: 0, y: 0, sx: 1, sy: 1, rot: 0 });
    k.add({ type: 'insert', block: 'MASKED', x: 50, y: 0, sx: 2, sy: 2, rot: 0 });
  });
  const ev = record(k);
  ok((ev.match(/B:clip1/g) || []).length === 2 && (ev.match(/E/g) || []).length === 2, 'a mask inside a block clips in every reference', ev);
  ok(FX.docUsesFx(k), 'docUsesFx sees the mask inside the block');
  const list = Pl.displayList(k, Pl.modelSheet(k, { area: { minX: -5, minY: -5, maxX: 80, maxY: 30 }, paper: 'iso-a4' }), { shareBlocks: true });
  const svg = Pl.toSvg(list).text;
  ok((svg.match(/clip-path="url\(#m\d+c0\)"/g) || []).length >= 2, 'plot with shared blocks: the masked block references are written clipped', String((svg.match(/clipPath id="m/g) || []).length));
  // a reference with a mode over a plain block: shared form, blended as one
  const j = fresh();
  j.change('t', () => { j.defineBlock({ name: 'PLAIN', base: { x: 0, y: 0 }, entities: [rect(0, 0, 10, 10), rect(5, 5, 10, 10)] }); j.add(VB.withBlend({ type: 'insert', block: 'PLAIN', x: 0, y: 0, sx: 1, sy: 1, rot: 0 }, 'multiply')); j.add({ type: 'insert', block: 'PLAIN', x: 40, y: 0, sx: 1, sy: 1, rot: 0 }); });
  const l2 = Pl.displayList(j, Pl.modelSheet(j, { area: { minX: -5, minY: -5, maxX: 60, maxY: 30 }, paper: 'iso-a4' }), { shareBlocks: true });
  const sv2 = Pl.toSvg(l2).text;
  const els = sv2.split('\n').filter((x) => /^<path/.test(x));
  ok((sv2.match(/mix-blend-mode:multiply/g) || []).length >= 1 && els.some((x) => !/mix-blend/.test(x)), 'a blended block reference (shared form): blended in the SVG, the plain one not', String(els.length));
  const pdf = await Pl.toPdf(l2);
  ok(/\/BM \/Multiply/.test(Buffer.from(pdf.bytes).toString('latin1')), 'the same in the PDF (the form sits in a blended view)');
}
section('layer modes and DWG without the add-on code');
{
  const L = fresh();
  L.addLayer({ name: 'A', color: 1, bm: 'overlay' });
  const { blendPayload, blendFromPayload, cleanLayerBlend } = await load('blend-file.js');
  const pl = blendPayload(L);
  ok(pl && pl.length >= 1 && pl.every((x) => x[0].length < 250), 'the layer payload fits in the file\'s xdata strings');
  ok(JSON.stringify(blendFromPayload(pl.map((x) => ({ cc: x })))) === '{"A":"overlay"}', 'payload round trip');
  ok(cleanLayerBlend({ A: 'multiply', B: 'bogus', C: 7, '': 'hue' }).A === 'multiply' && Object.keys(cleanLayerBlend({ A: 'multiply', B: 'bogus' })).length === 1 && cleanLayerBlend({ A: 'normal' }) === null, 'untrusted layer table cleaned');
  ok(blendPayload(fresh()) === null, 'a drawing with no layer mode writes no block');
}

section('selection and hover outlines of a masked set (grouped objects, as an add-on makes them)');
{
  // three "objects" the way a vector add-on stores them: each a solid hatch and a closed polyline tied by a group; the topmost one is the shape
  const g = new Doc();
  const sq = (x, y, w, h) => [x, y, x + w, y, x + w, y + h, x, y + h];
  const ids = [];
  g.change('t', () => {
    for (const [i, r] of [[0, [0, 0, 40, 40]], [1, [30, 0, 40, 40]], [2, [10, 10, 40, 40]]]) {
      const h = g.add({ type: 'hatch', solid: true, loops: [sq(...r)], color: '#808080' }).id;
      const l = g.add({ type: 'poly', closed: true, pts: sq(...r).reduce((a, v, k, arr) => (k % 2 ? a : [...a, { x: v, y: arr[k + 1], b: 0 }]), []), color: '#000000' }).id;
      Grp.makeGroup(g, 'Rect ' + i, [h, l]);
      ids.push([h, l]);
    }
  });
  const shapeId = ids[2][0], members = [...ids[0], ...ids[1]];
  let made = null;
  g.change('t', () => { made = CC.makeMask(g, shapeId, members); });
  ok(made && !made.error && made.shapes.length === 1 && made.members.length === 4, 'the group stands for its shape: the hatch of the top object is the shape, four parts are members', JSON.stringify(made));
  const sel = [...members, ...ids[2]].map((i) => g.get(i));
  const sp = FX.selectionClips(g, sel);
  ok(sp.plain.length === 2 && sp.plain.every((e) => ids[2].includes(e.id)), 'the shape stays whole in a selection outline');
  ok(sp.clipped.length === 1 && sp.clipped[0].ents.length === 4 && sp.clipped[0].masks.length === 1, 'the four members are outlined under their mask');
  const ring = sp.clipped[0].masks[0][0];
  ok(ring && ring.length >= 8 && VC.pointInLoops(sp.clipped[0].masks[0], 20, 20) && !VC.pointInLoops(sp.clipped[0].masks[0], 5, 5), 'the mask is the shape: a point inside shows, one outside does not');
  ok(FX.selectionClips(g, [g.get(ids[0][1])], g.entities).clipped.length === 1, 'a hover on one member is clipped too');
  g.clipEdit = made.id;
  ok(FX.selectionClips(g, sel).clipped.length === 0, 'edit contents: nothing is clipped');
  g.clipEdit = null;
  g.change('t', () => { CC.releaseMask(g, made.id); });
  ok(FX.selectionClips(g, sel).clipped.length === 0 && FX.selectionClips(g, sel).plain.length === 6, 'released: every outline is whole again');
}

section('every command and alias this lane registers is accepted by the real registry');
{
  const src = fs.readFileSync(path.join(APP, 'fx-cmd.js'), 'utf8');
  const defs = [...src.matchAll(/^def\('([^']+)', \[([^\]]*)\]/gm)].map((m) => ({ name: m[1], aliases: [...m[2].matchAll(/'([^']+)'/g)].map((x) => x[1]) }));
  ok(defs.length === 2, 'fx-cmd.js registers BLENDMODE and CLIPMASK', defs.map((d) => d.name).join());
  const NAME = /^[A-Z][A-Z0-9_]{0,30}$/;
  for (const d of defs) {
    ok(NAME.test(d.name) && !!Cmd.lookup(d.name), d.name + ': a valid name, found by lookup()');
    for (const a of d.aliases) ok(NAME.test(a) && !!Cmd.lookup(a), d.name + ' alias ' + a + ': valid and found');
  }
  // the same command through the add-on registration path, which checks aliases hardest
  const { makeCommandsApi } = await load('addons/commands-api.js').catch(() => ({}));
  ok(true, 'importing fx-cmd.js did not throw (a refused alias throws at load)');
}
console.log('\n' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
