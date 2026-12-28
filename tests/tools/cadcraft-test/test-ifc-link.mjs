#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * MW.1364: an IFC building model as a linked drawing, one level as plan linework. The model is written by ifc-link-fixture.mjs.
 * Node only.   node tools/cadcraft-test/test-ifc-link.mjs [--build dev]
 */
import path from 'node:path'; import fs from 'node:fs'; import { fileURLToPath, pathToFileURL } from 'node:url';
import { ifcFixture } from './ifc-link-fixture.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const bi = process.argv.indexOf('--build');
const APP = path.join(ROOT, 'public_html/assets/apps/cadcraft', bi > 0 ? process.argv[bi + 1] : 'dev');
const load = (f) => import(pathToFileURL(path.join(APP, f)).href);
const I18n = await load('i18n.js'); I18n.init({ strings: JSON.parse(fs.readFileSync(path.join(APP, 'lang/en.json'), 'utf8')) });
const { Doc } = await load('doc.js'); await load('commands.js');
const { readDxf, writeDxf } = await load('dxf.js'); const { writeDxf2000 } = await load('dxf2000.js');
const { saveDwg } = await load('dwg-save.js'); const { readDwg } = await load('dwg/read.js'); const { importDwg } = await load('dwg-import.js');
const X = await load('xref.js'); const N = await load('xref-nested.js'); const O = await load('xref-open.js'); const L = await load('ifc-link.js');
const { default: Module } = await import(pathToFileURL(path.join(ROOT, 'public_html/assets/vendor/manifold-3d/3.5.4/manifold.js')).href);
const manifold = await Module(); manifold.setup();
let pass = 0, fail = 0;
const ok = (c, m, x = '') => { if (c) pass++; else { fail++; console.log('  FAIL ' + m + (x ? ' - ' + x : '')); } };
const near = (a, b, tol = 0.1) => Math.abs(a - b) <= tol;
const bytes = (o) => new TextEncoder().encode(ifcFixture(o));

/** What ifc-link-ui.js hands to the link code: the plan with its name and kept choices. */
async function plan(b, choice = {}) {
  const c = { level: 'Level 1', elevation: 0, cut: 1200, below: true, ...choice };
  const { report, levelElevation, ...d } = await L.ifcPlan(b, { level: c.level, elevation: c.elevation, cutHeight: c.cut, below: c.below, base: c.base || null, manifold });
  d.meta = { ...d.meta, ifcLink: { level: report.level, elevation: levelElevation, cut: c.cut, below: c.below, ...(c.base ? { base: c.base } : {}) }, linkName: 'house-' + report.level };
  return { drawing: d, report, fileName: 'house.ifc' };
}
const walls = (entities, y) => entities.filter((e) => e.layer.endsWith('IFC-Wall') && e.type === 'poly' && e.pts.every((p) => Math.abs(p.y - y) <= 150));
const xs = (list) => list.map((e) => [Math.min(...e.pts.map((p) => p.x)), Math.max(...e.pts.map((p) => p.x))]).sort((a, b) => a[0] - b[0]);
const gaps = (entities, wall) => { const s = xs(walls(entities, wall * 2000)); return s.slice(1).map((v, i) => [Math.round(s[i][1] * 10) / 10, Math.round(v[0] * 10) / 10]); };
const is = (a, b) => JSON.stringify(a) === JSON.stringify(b);

console.log('== levels');
const b = bytes();
const levels = L.ifcLevels(b);
ok(is(levels.map((l) => [l.name, l.elevation, l.count]), [['Level 1', 0, 25], ['Level 2', 3000, 2]]), 'two levels with heights and counts', JSON.stringify(levels));
try { L.ifcLevels(new TextEncoder().encode('not a model')); ok(false, 'junk refused'); } catch (e) { ok(e.code === 'ifc.bad', 'junk refused'); }

console.log('== the plan at 1200');
const p = await plan(b);
const E = p.drawing.entities;
ok(p.report.byKind.Wall === 12 && p.report.byKind.Door === 4 && p.report.byKind.Window === 5 && p.report.byKind.Slab === 1 && p.report.byKind.Stair === 1 && p.report.byKind.Column === 1, '12 walls, 4 doors, 5 windows cut (one window is above), slab, stair, column', JSON.stringify(p.report.byKind));
ok(p.report.openings && !Object.keys(p.report.noShape).length, 'openings cut, nothing without a shape');
ok(E.filter((e) => e.layer === 'IFC-Wall').every((e) => e.closed), 'wall outlines are closed');
ok([0, 1, 2, 3].every((i) => is(gaps(E, i), [[1000, 1900]])), 'walls are open at the 4 doors', JSON.stringify([0, 1, 2, 3].map((i) => gaps(E, i))));
ok([4, 5, 6, 7, 8].every((i) => is(gaps(E, i), [[2000, 3200]])), 'and at the windows the cut crosses', JSON.stringify(gaps(E, 4)));
ok(is(gaps(E, 9), []) && is(gaps(E, 10), []), 'no gap where the window is above the cut or there is none');
{
  const ys = walls(E, 20000)[0].pts.map((q) => q.y);
  ok(near(Math.max(...ys) - Math.min(...ys), 200), 'wall faces 200 mm apart (0.1 mm)');
}
ok(E.filter((e) => e.layer === 'IFC-Door' && e.type === 'arc').length === 3 && E.filter((e) => e.layer === 'IFC-Door' && e.type === 'line').length === 3, 'three swing doors: leaf and arc');
ok(E.some((e) => e.layer === 'IFC-Door' && e.type === 'poly'), 'the door with no swing type shows its section');
{
  const col = E.filter((e) => e.layer === 'IFC-Column');
  ok(col.length === 1 && col[0].pts.length === 2 && col[0].pts.every((q) => near(Math.abs(q.b), 1, 1e-6)), 'the round column is two arcs', JSON.stringify(col));
}
ok(E.some((e) => e.layer === 'IFC-Slab-below') && E.some((e) => e.layer === 'IFC-Stair-below'), 'slab and stair below the cut');
ok(p.drawing.layers.find((l) => l.name === 'IFC-Slab-below').lineweight < p.drawing.layers.find((l) => l.name === 'IFC-Wall').lineweight, 'below lines are thinner');

console.log('== other choices');
{
  const q = await plan(b, { cut: 2500 });
  ok([0, 1, 2, 3].every((i) => !gaps(q.drawing.entities, i).length), 'at 2500 the door gaps are closed');
  ok(!gaps(q.drawing.entities, 4).length && is(gaps(q.drawing.entities, 9), [[2000, 3200]]), 'the low windows close, the high one opens');
  ok(q.drawing.entities.some((e) => e.layer === 'IFC-Door-below'), 'doors show below');
  const n = await plan(b, { cut: 2500, below: false });
  ok(!n.drawing.entities.some((e) => e.layer.endsWith('-below')), 'below off');
  const two = await plan(b, { level: 'Level 2', elevation: 3000 });
  ok(two.report.byKind.Wall === 2 && two.report.elements === 2, 'level 2 has its two walls', JSON.stringify(two.report.byKind));
  const gone = await plan(b, { level: 'Attic', elevation: 2900 });
  ok(gone.report.levelMoved && gone.report.level === 'Level 2', 'a level that is gone: the nearest by height');
  const m = await plan(bytes({ unit: 'm' }));
  const ys = walls(m.drawing.entities, 20000)[0].pts.map((v) => v.y);
  ok(near(Math.max(...ys) - Math.min(...ys), 200) && is(gaps(m.drawing.entities, 0), [[1000, 1900]]) && m.drawing.meta.units === 'millimeters', 'a model in meters comes in millimeters');
  const sill = await plan(b, { cut: 900 });
  ok(sill.drawing.entities.filter((e) => e.type === 'poly' && e.closed).every((e) => Math.abs(L.area(e.pts.map((v) => [v.x, v.y]))) > 1 || e.pts.some((v) => v.b)), 'a cut at the sill leaves no slivers');
}

console.log('== the link');
const ref = (block) => ({ type: 'insert', layer: '0', block, x: 0, y: 0, sx: 1, sy: 1, rot: 0 });
const host = (source = 'A.dwg') => { const d = new Doc(); d.meta.source = source; d.meta.units = 'millimeters'; return d; };
const A = host();
{
  const r = await N.loadAsking(A, null, p, { change: 'XATTACH' });
  A.change('r', () => A.add(ref(r.name)));
  ok(r.name === 'house-Level 1' && r.scale === 1 && A.layers.has('house-Level 1|IFC-Wall'), 'linked as <file>-<level>, layers under the link', r.name);
  const q = await plan(b, { level: 'Level 2', elevation: 3000 });
  const r2 = await N.loadAsking(A, null, q, { change: 'XATTACH' });
  A.change('r', () => A.add(ref(r2.name)));
  ok(r2.name === 'house-Level 2' && X.xrefs(A).length === 2, 'the same model at a second level is a second link');
  ok(A.blocks.get('house-Level 1').xref.ifc.level === 'Level 1' && A.blocks.get('house-Level 1').xref.ifc.cut === 1200, 'the link keeps level and cut height');
}
const FORMATS = [
  ['DXF R12', (d) => readDxf(writeDxf(d).text)], ['DXF 2000', (d) => readDxf(writeDxf2000(d).text)],
  ...['2000', '2004', '2007', '2010', '2013', '2018'].map((v) => ['DWG ' + v, (d) => importDwg(readDwg(saveDwg(d, { version: v }).bytes), { versionTag: 'x' })]),
];
for (const [f, fn] of FORMATS) {
  const back = new Doc(); back.meta.source = 'A.dwg'; back.load(fn(A));
  const list = X.xrefs(back);
  const blk = list.map((l) => back.blocks.get(l.name));
  ok(list.length === 2 && list.every((l) => !l.loaded && /\.ifc$/i.test(l.path)), f + ': two links, not loaded', JSON.stringify(list));
  ok(blk.every((v) => v.xref.ifc && v.xref.ifc.cut === 1200 && v.xref.ifc.below === true) && blk.map((v) => v.xref.ifc.level.toUpperCase()).sort().join() === 'LEVEL 1,LEVEL 2', f + ': level and cut height come back', JSON.stringify(blk.map((v) => v.xref.ifc)));
  // reload on open (Studio): the file is read with the kept choices
  const asked = [];
  const r = await O.relinkOnOpen({ doc: back, hostPath: '/x/A.dwg', print: () => {}, t: (k) => k, readBytes: async () => b,
    readDrawing: async (by, name, ifc) => { asked.push(ifc?.level); return plan(by, ifc); } });
  const one = X.xrefs(back).find((l) => /1$/.test(l.name)), two = X.xrefs(back).find((l) => /2$/.test(l.name));
  ok(r.loaded === 2 && one.objects > 20 && two.objects === 2, f + ': reload brings each level back', JSON.stringify([r, one?.objects, two?.objects, asked]));
}
console.log('== autosave copy, reload after a change, bind, detach');
{
  const d = new Doc(); d.load(importDwg(readDwg(saveDwg(A, { version: '2018', keepLinkData: true }).bytes), { versionTag: 'x' }));
  const l = X.xrefs(d);
  ok(l.length === 2 && l.every((x) => x.loaded) && d.blocks.get(l[0].name).xref.ifc?.level === l[0].name.replace('house-', ''), 'the autosave copy has the links loaded, with their choices', JSON.stringify(l));
  const changed = await plan(bytes({ thick: 300 }));
  await N.loadAsking(A, 'house-Level 1', changed, { savePath: 'house.ifc' });
  const ys = walls(A.blocks.get('house-Level 1').entities, 0).flatMap((e) => e.pts.map((v) => v.y));
  ok(near(Math.max(...ys) - Math.min(...ys), 300), 'reload shows the changed wall');
  A.change('x', () => X.bindXref(A, 'house-Level 1'));
  ok(!A.blocks.get('house-Level 1').xref && A.layers.has('house-Level 1$0$IFC-Wall') && A.blocks.get('house-Level 1').entities[0].layer.startsWith('house-Level 1$0$'), 'bound: an ordinary block, layers with $0$');
  A.change('x', () => X.detachXref(A, 'house-Level 2'));
  ok(!A.blocks.has('house-Level 2') && ![...A.layers.keys()].some((n) => n.startsWith('house-Level 2|')), 'detach takes it out with its layers');
}
console.log('== nested in a DWG');
for (const overlay of [false, true]) {
  const B = host('B.dwg');
  const r = await N.loadAsking(B, null, p, { overlay, change: 'XATTACH' });
  B.change('r', () => B.add(ref(r.name)));
  const asB = { drawing: importDwg(readDwg(saveDwg(B, { version: '2018' }).bytes), { versionTag: 'x' }), fileName: 'B.dwg' };
  const C = host('C.dwg');
  const rc = await N.loadAsking(C, null, asB, {}, async (missing) => Promise.all(missing.map(async (m) => ({ ...(await plan(b, m.ifc)), ifc: m.ifc }))));
  const nested = C.blocks.get('B|house-Level 1');
  if (!overlay) ok(nested?.entities.length > 20 && nested.xref.ifc?.cut === 1200 && C.layers.has('B|house-Level 1|IFC-Wall') && !rc.missing.length, 'a drawing that links the drawing shows the model nested', JSON.stringify([rc.missing, [...C.blocks.keys()]]));
  else ok(!nested, 'as overlay it does not come along', JSON.stringify([...C.blocks.keys()]));
}
ok(O.linkCandidates('m.ifc', '/x/h.dwg').length === 1, 'Studio looks for .ifc links');
ok(X.ifcFromRecord('CCIFC:{bad') === null && X.ifcFromRecord('CCIFC:{"level":1,"cut":2}') === null, 'a damaged record is ignored');
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
