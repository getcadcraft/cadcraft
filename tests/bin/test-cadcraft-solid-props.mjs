#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
// MASSPROP and LIST on the 3D tab's solids (app/solid-props.js): typed ALL on both tabs, clicks and windows on the 3D tab, solids
// selected first; volume, centroid and bounding box against figures worked out by hand; flat objects get what they got before.
// Node only; run: node bin/test-cadcraft-solid-props.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
const D = new URL('../public_html/assets/apps/cadcraft/dev/', import.meta.url);
const load = (f) => import(new URL(f, D));
const { init } = await load('i18n.js');
init({ strings: JSON.parse(fs.readFileSync(new URL('lang/en.json', D), 'utf8')) });
const G = await load('geom.js');
const { Doc } = await load('doc.js');
const { Engine } = await load('commands.js');
await load('region2d-cmd.js');
const M3 = await load('model3d.js');
const V = await load('m3d/vec.js');
const { Workspace3D } = await load('ws3d-core.js');
const B = await load('boolean3d.js');
const M = await B.manifold(() => import(new URL('../public_html/assets/vendor/manifold-3d/current/manifold.js', import.meta.url)));

let n = 0;
const test = async (name, fn) => { try { await fn(); n++; } catch (e) { console.error('FAIL', name, '-', e.message); process.exitCode = 1; } };

/** A drawing with typed commands; on3d: its 3D tab is open, looked at from the iso corner. */
function drawing({ on3d = false, units = '' } = {}) {
  const doc = new Doc(), log = [], files = [];
  doc.meta.units = units;
  const host = {
    cursor: { x: 0, y: 0 }, selection: new Set(), shift: false, print: (s) => log.push(s), prompt: (s) => { host.asked = s; },
    setSelection: (s) => { host.selection = new Set(s); }, preview() {}, zoomExtents() {}, zoomWindow() {},
    pickAt: (p) => doc.all().find((e) => G.distToEntity(e, p, doc.blocks) < 0.5)?.id ?? null, pickWindow: () => [],
    saveBlob: (name, text) => files.push({ name, text }),
  };
  const eng = new Engine(doc, host), h = { doc, host, eng, log, files };
  h.wait = async () => { for (let i = 0; i < 3; i++) await new Promise((r) => setTimeout(r, 0)); };
  h.type = async (...lines) => { for (const l of lines) { eng.text(l); await h.wait(); } };
  /** Run lines and give back only what they print. */
  h.says = async (...lines) => { log.length = 0; await h.type(...lines); return log.filter((l) => !/^Command: /.test(l)); };
  h.open = () => {
    const ws = h.ws = host.ws3d = new Workspace3D({ doc, engine: eng, host });
    ws.active = true; ws.cam.setSize(800, 600); ws.cam.persp = false; ws.view('iso');
    return h;
  };
  /** Where a point (drawing units) is on the 3D view. */
  h.at = (x, y, z = 0) => { const k = h.ws.k, p = h.ws.cam.project([x * k, y * k, z * k]); return { x: p[0], y: p[1] }; };
  h.click = async (x, y, z, mods) => { const p = h.at(x, y, z); h.ws.click(p.x, p.y, mods); await h.wait(); };
  h.drag = async (a, b, mods = {}) => { h.ws.down({ ...a, button: 0, ...mods }); h.ws.move({ ...b, dragging: true, ...mods }); h.ws.up({ ...b, dragged: true, ...mods }); await h.wait(); };
  h.iids = () => [...doc.model3d.root.insts.keys()];
  return on3d ? h.open() : h;
}
const bool = (h, op, a, b = []) => B.booleanSolids(M, h.doc.model3d, op, a, b).iid;

const BOX = [
  '3D solid "Box#1"',
  '  Volume: 75000 cubic drawing units, of its flat faces',
  '  Centroid: X 25, Y 25, Z 15',
  '  Bounding box: X 0 to 50, Y 0 to 50, Z 0 to 30',
];
const LISTED = ['3D solid "Box#1" on layer "CC-3D": 75000 cubic drawing units, of its flat faces', BOX[2], BOX[3]];
const box = ['BOX', '0,0', '@50,50', '30'];
const none = 'Select regions, circles, closed polylines, closed ellipses, closed splines or 3D solids.';

/** The numbers of the first line that starts so. */
const figures = (lines, start) => { const l = lines.find((x) => x.trim().startsWith(start)); assert.ok(l, `no "${start}" in ${lines.join(' | ')}`); return l.match(/-?\d+(\.\d+)?(e[-+]\d+)?/g).map(Number); };
const near = (got, want, tol = 1e-4) => { assert.equal(got.length, want.length); got.forEach((g, i) => assert.ok(Math.abs(g - want[i]) <= tol, `${got.join(', ')}, want ${want.join(', ')}`)); };

for (const on3d of [true, false]) {
  const tab = on3d ? 'the 3D tab' : 'the Model tab';
  await test(`MASSPROP, ALL on ${tab}`, async () => {
    const h = drawing({ on3d });
    await h.type(...box);
    assert.deepEqual(await h.says('MASSPROP', 'ALL', '', 'N'), ['1 found', 'Solids (drawing units)', ...BOX]);
    assert.ok(!h.eng.busy);
  });
  await test(`LIST, ALL on ${tab}`, async () => {
    const h = drawing({ on3d });
    await h.type(...box);
    assert.deepEqual(await h.says('LIST', 'ALL', ''), ['1 found', ...LISTED]);
  });
  await test(`nothing to measure on ${tab}`, async () => {
    const h = drawing({ on3d });
    assert.deepEqual(await h.says('MASSPROP', 'ALL', ''), ['0 found', none]);
    assert.deepEqual(await h.says('LIST', 'ALL', ''), ['0 found']);
  });
  await test(`flat objects and a solid together on ${tab}: the flat ones as before`, async () => {
    const flat = drawing({ on3d }), both = drawing({ on3d });
    for (const h of [flat, both]) await h.type('REC', '100,0', '@20,10', 'L', '0,-50', '10,-50', '', 'C', '200,0', '5');
    const alone = await flat.says('MASSPROP', 'ALL', '', 'N'), listed = await flat.says('LIST', 'ALL', '');
    await both.type(...box);
    assert.equal(alone.length, 13);
    assert.deepEqual(await both.says('MASSPROP', 'ALL', '', 'N'), ['4 found', ...alone.slice(1), 'Solids (drawing units)', ...BOX]);
    assert.deepEqual(await both.says('LIST', 'ALL', ''), ['4 found', ...listed.slice(1), ...LISTED]);
  });
}

await test('solids selected first are not asked for again', async () => {
  const h = drawing({ on3d: true });
  await h.type(...box);
  h.ws.selectAll();
  assert.deepEqual(await h.says('MASSPROP', 'N'), ['1 found', 'Solids (drawing units)', ...BOX]);
  assert.deepEqual(await h.says('LIST'), ['1 found', ...LISTED]);
  await h.type('C', '200,0', '5');
  h.host.selection = new Set([h.doc.all()[0].id]);
  assert.deepEqual((await h.says('LIST')).filter((l) => /found|on layer/.test(l)).map((l) => l.replace(/:.*/, '')), ['2 found', 'Circle on layer "0"', '3D solid "Box#1" on layer "CC-3D"']);
  // a face picked inside an open solid stands for that solid
  h.ws.th.path = h.iids();
  h.ws.th.sel = [{ t: 'f', id: 1 }];
  assert.deepEqual(await h.says('LIST'), ['1 found', ...LISTED]);
});

await test('clicks on the 3D tab take solids and flat objects', async () => {
  const h = drawing({ on3d: true });
  await h.type('REC', '0,0', '@50,50', 'EXTRUDE', 'ALL', '', '10', 'C', '150,0', '20');
  h.ws.view('iso');
  const [solid] = h.iids(), circle = h.doc.all().find((e) => e.type === 'circle').id;
  await h.type('LIST');
  await h.click(-200, -200, 0);
  assert.equal(h.log.at(-1), 'Nothing found there. Click on a solid or a 2D object, or inside a closed one, or type ALL.');
  // the top of the box: the ground behind it is inside the rectangle it came from, which is still there
  await h.click(25, 25, 10);
  assert.deepEqual([h.ws.th.sel, [...h.host.selection]], [[{ t: 'i', id: solid }], []]);
  await h.click(25, 25, 10, { shift: true });
  assert.deepEqual(h.ws.th.sel, []);
  await h.click(25, 25, 10);
  await h.click(150, 0, 0);
  assert.deepEqual([...h.host.selection], [circle]);
  const said = await h.says('');
  assert.deepEqual(said.filter((l) => /on layer/.test(l)).map((l) => l.replace(/ on layer.*/, '')), ['Circle', '3D solid "Extrusion#1"']);
  assert.deepEqual(h.ws.th.sel, [], 'what was picked for the command stays selected');
  h.ws.th.path = [solid];   // the solid is open, nothing in it selected
  await h.type('LIST', 'ALL', '');
  assert.deepEqual([h.ws.th.path, h.ws.th.sel], [[solid], []]);
});

await test('a drawn line in front of a solid, or beside its edge, is still picked', async () => {
  const h = drawing({ on3d: true });
  await h.type('BOX', '0,0', '@50,50', '-30', 'L', '10,10', '40,40', '');
  h.ws.view('iso');
  await h.type('LIST');
  await h.click(25, 25, 0);   // the line lies on the box's top
  assert.deepEqual([h.ws.th.sel.length, h.host.selection.size], [0, 1]);
  await h.click(40, 10, 0);   // the top beside the line
  assert.deepEqual([h.ws.th.sel.length, h.host.selection.size], [1, 1]);
});

await test('windows on the 3D tab take solids too', async () => {
  const h = drawing({ on3d: true });
  await h.type(...box, 'C', '150,0', '20');
  h.ws.view('top');
  const a = h.at(-10, 60), b = h.at(60, -10), c = h.at(200, -30);
  await h.type('LIST');
  await h.drag(a, b);
  assert.deepEqual([h.log.at(-1), h.ws.th.sel.length, h.host.selection.size], ['1 found', 1, 0]);
  await h.drag(a, b, { shift: true });
  assert.equal(h.ws.th.sel.length, 0);
  await h.drag(a, c);
  assert.deepEqual([h.log.at(-1), h.ws.th.sel.length, h.host.selection.size], ['2 found', 1, 1]);
  h.eng.escape(); await h.wait();
  assert.deepEqual(h.ws.th.sel, [], 'Esc leaves the solids selected');
  // a window that catches half of the box takes nothing, a crossing takes it
  await h.type('LIST');
  await h.drag(a, h.at(25, -10));
  assert.equal(h.ws.th.sel.length, 0);
  await h.drag(h.at(25, -10), a);
  assert.equal(h.ws.th.sel.length, 1);
});

await test('the pointer over a solid lights the solid, not the flat object behind it', async () => {
  const h = drawing({ on3d: true });
  await h.type('REC', '0,0', '@50,50', 'EXTRUDE', 'ALL', '', '10');
  h.ws.view('iso');
  const p = h.at(25, 25, 10);
  await h.type('MASSPROP');
  h.ws.move(p);
  assert.deepEqual([h.ws.th.overlayState?.hover, h.ws.hover2d], [{ t: 'i', id: h.iids()[0] }, null]);
  h.eng.escape(); await h.wait();
  await h.type('EXTRUDE');
  h.ws.move(p);
  assert.ok(!h.ws.th.overlayState?.hover && h.ws.hover2d);
});

await test('other commands take flat objects only, as before', async () => {
  for (const on3d of [true, false]) {
    const h = drawing({ on3d });
    await h.type(...box, 'C', '150,0', '20');
    assert.equal((await h.says('EXTRUDE', 'ALL'))[0], '1 found');
    h.eng.escape(); await h.wait();
  }
});

await test('a cylinder: from the true curves, turned as well', async () => {
  const h = drawing();
  await h.type('CYLINDER', '10,20', '10', '30');
  let said = await h.says('MASSPROP', 'ALL', '', 'N');
  assert.equal(said[3], '  Volume: 9424.778 cubic drawing units, from the true curves');
  near(figures(said, 'Centroid'), [10, 20, 15]);
  near(figures(said, 'Bounding box'), [0, 20, 10, 30, 0, 30]);
  assert.ok(!said.some((l) => /flat faces/.test(l)), said.join(' | '));
  // a turn by half a step: the corners no longer reach the circle's sides, the circle does
  const a = Math.PI / 48, m = h.doc.model3d;
  m.change('turn', (x) => { const i = x.root.insts.get(h.iids()[0]); i.m = V.mmul([Math.cos(a), Math.sin(a), 0, 0, -Math.sin(a), Math.cos(a), 0, 0, 0, 0, 1, 0, 0, 0, 0, 1], V.mmul(V.translation([-0.01, -0.02, 0]), i.m)); });
  const s = M3.solidsOf(m)[0];
  assert.ok(s.bbox.max[0] < 0.00999, 'the corners still reach the side');
  near(figures(await h.says('LIST', 'ALL', ''), 'Bounding box'), [-10, 10, -10, 10, 0, 30]);
});

await test('a plate with a hole off its middle: the centroid is the true one', async () => {
  const h = drawing();
  await h.type('BOX', '0,0', '@100,100', '20', 'CYLINDER', '25,50', '10', '20');
  const [plate, drill] = h.iids();
  bool(h, 'subtract', [plate], [drill]);
  const hole = Math.PI * 100 * 20, v = 200000 - hole;
  const said = await h.says('MASSPROP', 'ALL', '', 'N');
  near(figures(said, 'Volume'), [v]);
  near(figures(said, 'Centroid'), [(50 * 200000 - 25 * hole) / v, 50, 10]);
  near(figures(said, 'Bounding box'), [0, 100, 0, 100, 0, 20]);
  assert.ok(!said.some((l) => /flat faces/.test(l)), said.join(' | '));
});

await test('only the volume is known from the curves: the rest says it is of the flat faces', async () => {
  const cut = drawing();
  await cut.type(...box, 'CYLINDER', '0,0', '5', '30');
  bool(cut, 'subtract', [cut.iids()[0]], [cut.iids()[1]]);
  const turned = drawing();
  await turned.type('REC', '10,0', '@10,30', 'REVOLVE', 'ALL', '', 'Y', '');
  for (const [h, want] of [[cut, 75000 - Math.PI * 25 * 30 / 4], [turned, Math.PI * (400 - 100) * 30]]) {
    const said = await h.says('LIST', 'ALL', ''), at = said.findIndex((l) => /3D solid/.test(l));
    assert.match(said[at], /from the true curves$/);
    near([Number(said[at].match(/: ([\d.]+) cubic/)[1])], [want], 1e-3);
    assert.equal(said.at(-1), '  The centroid and the bounding box are of the flat faces it is drawn with.');
  }
});

await test('a swept arc has the volume SWEEP said, and says of which it is', async () => {
  const h = drawing();
  await h.type('REC', '-2,-2', '@4,4', 'ARC', '0,0', '30,10', '60,0');
  const [rect, arc] = h.doc.all();
  h.host.selection = new Set([rect.id]);
  h.log.length = 0;
  await h.type('SWEEP');
  h.eng.resolve({ id: arc.id, point: { x: 0, y: 0 } }); await h.wait();
  const made = h.log.join(' ').match(/([\d.]+) cubic drawing units(, from the true curves)?/);
  assert.ok(made, h.log.join(' | '));
  const line = (await h.says('LIST', 'ALL', '')).find((l) => /3D solid/.test(l));
  assert.ok(line.endsWith(`: ${made[1]} cubic drawing units${made[2] || ', of its flat faces'}`), line);
});

await test('several solids: each one, then all together', async () => {
  const h = drawing();
  await h.type(...box, 'BOX', '100,0', '@10,10', '10', 'CYLINDER', '0,200', '10', '30');
  const said = await h.says('MASSPROP', 'ALL', '', 'N');
  assert.equal(said.filter((l) => /^3D solid "/.test(l)).length, 3);
  const c = Math.PI * 100 * 30, v = 76000 + c;
  const all = said.slice(said.findIndex((l) => /together/.test(l)));
  assert.match(all[0], /^3 solids together: /);
  near([Number(all[0].match(/([\d.]+) cubic/)[1])], [v]);
  near(figures(all, 'Centroid'), [(25 * 75000 + 105 * 1000) / v, (25 * 75000 + 5 * 1000 + 200 * c) / v, (15 * 75000 + 5 * 1000 + 15 * c) / v]);
});

await test('moved, turned upside down and mirrored: the figures follow', async () => {
  const h = drawing();
  await h.type('WEDGE', '0,0', '@30,20', '12');
  const m = h.doc.model3d, put = (mat) => m.change('place', (x) => { const i = x.root.insts.get(h.iids()[0]); i.m = V.mmul(mat, i.m); });
  // full height at x = 0: the centre is a third of the way along X and up Z
  near(figures(await h.says('LIST', 'ALL', ''), 'Centroid'), [10, 10, 4]);
  put([1, 0, 0, 0, 0, -1, 0, 0, 0, 0, -1, 0, 0.1, 0, 0, 1]);
  let said = await h.says('LIST', 'ALL', '');
  near(figures(said, 'Centroid'), [110, -10, -4]);
  near(figures(said, 'Bounding box'), [100, 130, -20, 0, -12, 0]);
  put([-1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
  said = await h.says('LIST', 'ALL', '');
  near(figures(said, 'Centroid'), [-110, -10, -4]);
  assert.match(said[1], /: 3600 cubic/);
});

await test('small and very large volumes: no digits lost, no noise', async () => {
  for (const [units, side, h0, want] of [['meters', '0.05', '0.05', '0.000125'], ['', '10000', '10000', '1000000000000'], ['', '1', '1', '1']]) {
    const h = drawing({ units });
    await h.type('BOX', '0,0', `@${side},${side}`, h0);
    assert.equal((await h.says('MASSPROP', 'ALL', '', 'N'))[3], `  Volume: ${want} cubic drawing unit${want === '1' ? '' : 's'}, of its flat faces`);
  }
});

await test('drawing units: inches, and lengths as LIST writes them', async () => {
  const h = drawing({ units: 'inches' });
  await h.type('BOX', '0,0', '@30,20', '10');
  assert.deepEqual((await h.says('MASSPROP', 'ALL', '', 'N')).slice(3), ['  Volume: 6000 cubic drawing units, of its flat faces', '  Centroid: X 15, Y 10, Z 5', '  Bounding box: X 0 to 30, Y 0 to 20, Z 0 to 10']);
  h.doc.meta.lunits = 4;
  assert.match((await h.says('LIST', 'ALL', '')).at(-1), /^  Bounding box: X 0'-0" to 2'-6", Y 0'-0" to 1'-8", Z 0'-0" to 0'-10"$/);
});

await test('open faces, a group, a hidden solid and a sheet', async () => {
  const h = drawing();
  h.doc.load({ entities: [{ type: 'face3d', layer: '0', pts: [[0, 0, 0], [10, 0, 0], [10, 10, 5], [0, 10, 5]] }] });
  let said = await h.says('MASSPROP', 'ALL', '', 'N');
  assert.deepEqual(said.slice(-2), ['  No volume: it is not a closed solid.', '  Bounding box: X 0 to 10, Y 0 to 10, Z 0 to 5']);
  const g = drawing();
  await g.type(...box);
  const m = g.doc.model3d;
  m.change('group', (x) => { const [i] = x.root.insts.values(), d = x.newDef('group', 'Pair'); x.root.insts.clear(); x.place(d, i.def, i.m); x.place(x.root, d.id, V.ident()); });
  assert.deepEqual((await g.says('LIST', 'ALL', '')).slice(1), ['3D solid "Pair" on layer "CC-3D": No volume: it is a group of other shapes.', BOX[3]]);
  m.change('hide', (x) => { for (const i of x.root.insts.values()) i.hidden = true; });
  assert.deepEqual(await g.says('LIST', 'ALL', ''), ['0 found']);
  const s = drawing();
  await s.type(...box);
  s.doc.setSpace(s.doc.layouts[0] || null);
  if (!s.doc.inModel) assert.equal((await s.says('LIST', 'ALL', ''))[0], '0 found');
});

await test('objects of other programs that cannot be selected are counted', async () => {
  const h = drawing();
  await h.type(...box);
  h.doc.solids = [{ type: '3DSOLID', layer: '0' }];
  const left = '1 object from another program (a solid, region, surface or mesh) was left out: it cannot be selected.';
  assert.ok((await h.says('MASSPROP', 'ALL', '', 'N')).includes(left));
  assert.equal((await h.says('LIST', 'ALL', '')).at(-1), left);
});

await test('the text file holds the solids, and reading them changes nothing', async () => {
  const h = drawing({ on3d: true });
  await h.type(...box, 'C', '150,0', '20');
  const was = JSON.stringify(h.doc.model3d.toJSON()), steps = h.doc.undoStack.length;
  const said = await h.says('MASSPROP', 'ALL', '', 'Y');
  assert.deepEqual(h.files.map((f) => [f.name, f.text]), [['Drawing1-massprop.txt', said.slice(1, -1).join('\r\n') + '\r\n']]);
  for (const l of BOX) assert.ok(h.files[0].text.includes(l));
  await h.type('LIST', 'ALL', '');
  assert.deepEqual([JSON.stringify(h.doc.model3d.toJSON()), h.doc.undoStack.length], [was, steps]);
});

await test('LIST of a flat object leaves the 3D faces of a big file waiting (0.11 PERF.9)', async () => {
  const h = drawing(), entities = [{ type: 'line', layer: '0', x1: 0, y1: 0, x2: 5, y2: 5 }];
  for (let i = 0; i < 2100; i++) entities.push({ type: 'face3d', layer: '0', pts: [[i, 0, 0], [i + 1, 0, 0], [i + 1, 1, 0], [i, 1, 0]] });
  h.doc.load({ entities });
  assert.ok(h.doc._m3d.facesWaiting, 'nothing waits: the check below says nothing');
  h.host.selection = new Set([h.doc.all()[0].id]);
  assert.match((await h.says('LIST'))[1], /^Line on layer "0"/);
  assert.ok(h.doc._m3d.facesWaiting);
});

console.log(process.exitCode ? 'some checks failed' : 'ok', '-', n, 'passed');
