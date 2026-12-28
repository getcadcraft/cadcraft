#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * BOUNDARYCUT in the lab app: the brief's acceptance steps, typed at the command line.
 *   tools/gpu-remote/run.sh --session mw1334 --lab --timeout 600 -- tools/cadcraft-test/browser-boundarycut.mjs
 */
import fs from 'node:fs';
import { start, ok, near, finish } from './msg1206-harness.mjs';
const H = await start('mw1334', 'boundarycut');
const A = '/assets/apps/cadcraft/dev/';

const draw = (T) => T.cc(async (A) => {
  const S = await import(A + 'spline.js');
  const d = window.cadcraft.doc;
  d.load({ entities: [], layers: [{ name: '0' }] });
  d.change('x', () => {
    d.add({ type: 'line', color: 1, x1: -40, y1: 20, x2: 140, y2: 20 });
    d.add({ type: 'poly', closed: false, pts: [{ x: -40, y: 35, b: 0 }, { x: 90, y: 35, b: 1 }, { x: 90, y: 65, b: 0 }, { x: -40, y: 65, b: 0 }] });
    d.add({ type: 'circle', cx: 100, cy: 80, r: 15 });
    d.add({ type: 'ellipse', cx: 0, cy: 80, mx: 25, my: 0, ratio: 0.4, t0: 0, t1: Math.PI * 2 });
    d.add(S.fitSpline([{ x: -30, y: -10 }, { x: 20, y: 30 }, { x: 60, y: -5 }, { x: 130, y: 15 }]));
    d.add({ type: 'hatch', solid: false, pattern: 'ANSI31', loops: [[60, 40, 130, 40, 130, 60, 60, 60, 60, 40]] });
    d.add({ type: 'text', x: 50, y: 90, h: 6, s: 'inside', rot: 0 });
    d.add({ type: 'text', x: 120, y: 90, h: 6, s: 'outside', rot: 0 });
  });
  window.cadcraft.host.zoomWindow({ x: -90, y: -50 }, { x: 200, y: 150 });
}, A);
const ents = (T) => T.cc(() => [...window.cadcraft.doc.model.values()].map((e) => JSON.parse(JSON.stringify(e))));
const hist = async (T, n = 700) => (await T.history()).slice(-n);
const say = async (T, ...list) => { for (const s of list) { if (s === '') await T.key('Enter'); else await T.typeCmd(s); await T.page.waitForTimeout(250); } };
const bounds = (T) => T.cc(async (A) => {
  const G = await import(A + 'geom.js'); const d = window.cadcraft.doc;
  return [...d.model.values()].filter((e) => e.type !== 'text' && e.type !== 'insert').map((e) => { const b = G.entityBounds(e, d.blocks); return { t: e.type, ...b }; });
}, A);

try {
  const T = await H.open({});
  // ---- 1. rectangle, keep inside ----
  await draw(T);
  const before = await ents(T);
  await say(T, 'BCUT', 'ALL', '', 'R', '0,0', '#110,100');
  await T.page.waitForTimeout(200);
  const sp = await T.screen(50, 50); await T.page.mouse.move(sp.x, sp.y); await T.page.waitForTimeout(300);
  await T.shot('1-preview');
  await say(T, '');
  let e = await ents(T);
  const b = await bounds(T);
  ok(b.every((x) => x.minX >= -1e-3 && x.maxX <= 110.001 && x.minY >= -1e-3 && x.maxY <= 100.001), 'only the parts inside remain', JSON.stringify(b));
  ok(e.filter((x) => x.type === 'arc').length === 1 && !e.some((x) => x.type === 'circle'), 'the circle is an arc', e.map((x) => x.type).join(','));
  ok(e.filter((x) => x.type === 'spline').length >= 1, 'the spline is still a spline', e.map((x) => x.type).join(','));
  ok(e.some((x) => x.type === 'poly' && x.pts.some((p) => Math.abs(p.b - 1) < 1e-9)), 'the polyline keeps its arc');
  const h = e.find((x) => x.type === 'hatch');
  ok(h && Math.max(...h.loops.flat().filter((_, i) => i % 2 === 0)) <= 110.001 && h.pattern === 'ANSI31', 'the hatch ends at the rectangle, pattern kept');
  ok(e.filter((x) => x.type === 'text').length === 1, 'one text kept whole, one erased');
  ok(/1 kept whole, 1 erased whole/.test(await hist(T)), 'the command line counts them', await hist(T));
  await T.shot('1-inside');
  const sid = e.find((x) => x.type === 'spline').id;
  await T.cc((id) => window.cadcraft.host.setSelection(new Set([id])), sid);
  await say(T, 'LIST');
  ok(/spline/i.test(await hist(T, 400)), 'LIST says spline', await hist(T, 400));
  await T.cc(() => window.cadcraft.host.setSelection(new Set()));
  // ---- 5. save as DWG and open ----
  const dwg = await T.cc(async (A) => {
    const { saveDwg } = await import(A + 'dwg-save.js'); const { readDwg } = await import(A + 'dwg/read.js'); const { importDwg } = await import(A + 'dwg-import.js');
    const G = await import(A + 'geom.js'); const d = window.cadcraft.doc;
    const u = saveDwg(d, { version: '2013' }).bytes;
    const back = importDwg(readDwg(u), { versionTag: new TextDecoder().decode(u.subarray(0, 6)) });
    const box = (list) => list.filter((e) => e.type !== 'text').map((e) => { const b = G.entityBounds(e, d.blocks); return [e.type, b.minX, b.minY, b.maxX, b.maxY].map((v) => (typeof v === 'number' ? Math.round(v * 100) / 100 : v)).join(' '); }).sort();
    return { a: box([...d.model.values()]), b: box(back.entities) };
  }, A);
  ok(JSON.stringify(dwg.a) === JSON.stringify(dwg.b), 'DWG save and open: the cut objects are as they were', JSON.stringify(dwg));
  await say(T, 'U');
  const undone = await ents(T);
  ok(JSON.stringify(undone) === JSON.stringify(before), 'one undo step brings everything back', undone.length + ' vs ' + before.length);
  // ---- 2. keep outside, a circle picked as the boundary ----
  await T.cc(() => { const d = window.cadcraft.doc; d.change('x', () => d.add({ type: 'circle', color: 3, cx: 40, cy: 40, r: 25 })); });
  const circle = (await ents(T)).at(-1);
  await say(T, 'BCUT', 'ALL', '', 'O');
  await T.clickAt(40 + 25 * Math.cos(2), 40 + 25 * Math.sin(2));
  await say(T, 'O');
  e = await ents(T);
  ok(JSON.stringify(e.find((x) => x.id === circle.id)) === JSON.stringify(circle), 'the boundary circle is still there, uncut');
  const inHole = await T.cc(async ([A, id]) => {
    const G = await import(A + 'geom.js'); const d = window.cadcraft.doc; let n = 0;
    for (const x of d.model.values()) { if (x.id === id || x.type === 'text' || x.type === 'hatch') continue; for (const q of G.prims(x, d.blocks)) for (const t of [0.1, 0.5, 0.9]) { const p = G.primPoint(q, t); if (Math.hypot(p.x - 40, p.y - 40) < 25 - 0.05) n++; } }
    return n;
  }, [A, circle.id]);
  ok(inHole === 0, 'the hole is round: nothing left inside the circle', String(inHole));
  await T.shot('2-outside-circle');
  // the side picked by a click
  await say(T, 'U');
  await say(T, 'BCUT', 'ALL', '', 'R', '0,0', '#110,100');
  await T.clickAt(150, 120);
  e = await ents(T);
  ok(e.filter((x) => x.type === 'line').length === 2, 'a click outside keeps the outside', e.map((x) => x.type).join(','));
  // a locked layer and a block reference
  await T.cc(() => {
    const d = window.cadcraft.doc; d.load({ entities: [], layers: [{ name: '0' }, { name: 'L', locked: true }], blocks: [{ name: 'B', base: { x: 0, y: 0 }, entities: [{ type: 'line', x1: -5, y1: 0, x2: 5, y2: 0 }] }] });
    d.change('x', () => { d.add({ type: 'insert', block: 'B', x: 9, y: 5, sx: 1, sy: 1, rot: 0 }); d.add({ type: 'insert', block: 'B', x: 11, y: 5, sx: 1, sy: 1, rot: 0 }); d.add({ type: 'line', layer: 'L', x1: -5, y1: 2, x2: 25, y2: 2 }); d.add({ type: 'line', x1: -5, y1: 8, x2: 25, y2: 8 }); });
    window.cadcraft.host.zoomWindow({ x: -20, y: -15 }, { x: 40, y: 30 });
  });
  await say(T, 'BCUT', 'ALL', '', 'P', '0,0', '#10,0', '#10,10', '#0,10', '', '');
  e = await ents(T);
  ok(e.filter((x) => x.type === 'insert').length === 1 && e.find((x) => x.type === 'insert').x === 9, 'block reference kept or erased whole by its insertion point', JSON.stringify(e));
  ok(/1 kept whole, 1 erased whole/.test(await hist(T)) && /locked layers left alone: 1/.test(await hist(T)), 'counts: whole and locked', await hist(T));

  // ---- 4. a box solid across a polygon boundary on the 3D tab ----
  await T.cc(() => { window.cadcraft.doc.load({ entities: [], layers: [{ name: '0' }] }); });
  await say(T, 'BOX', '0,0', '#10,10', '5');
  await say(T, 'VIEW'); await T.page.waitForTimeout(2500); await say(T, 'T');
  await T.page.waitForTimeout(1500);
  const vol = () => T.cc(async (A) => {
    const M = await import(A + 'm3d/model.js'); const m = window.cadcraft.doc.model3d, k = m.k;
    return [...m.root.insts].map(([id, i]) => { const def = m.def(i.def), s = M.solidInfo(def); return { kind: def.kind, closed: s.closed, v: s.volume === null ? null : Math.abs(s.volume) / k ** 3, area: s.area / k ** 2 }; });
  }, A);
  const v0 = await vol();
  ok(v0.length === 1 && near(v0[0].v, 500, 1e-3), 'a 10 × 10 × 5 box', JSON.stringify(v0));
  await say(T, 'BCUT', 'ALL', '', 'P', '-5,-5', '#4,-5', '#4,15', '#-5,15', '', '');
  await T.page.waitForTimeout(2500);
  const v1 = await vol();
  ok(v1.length === 1 && near(v1[0].v, 200, 1e-2), 'keep inside: the part inside the prism, volume 200', JSON.stringify(v1) + await hist(T));
  ok(/volume now: 200 /.test(await hist(T)), 'the report names the volume', await hist(T));
  await T.shot('4-box-inside');
  await say(T, 'U');
  let v2 = await vol();
  ok(v2.length === 1 && near(v2[0].v, 500, 1e-3), 'one undo step brings the box back', JSON.stringify(v2));
  await say(T, 'BCUT', 'ALL', '', 'R', '4,-5', '#15,15', 'O');
  await T.page.waitForTimeout(2000);
  v2 = await vol();
  ok(v2.length === 1 && near(v2[0].v, 200, 1e-2), 'keep outside: subtract', JSON.stringify(v2) + await hist(T));
  await say(T, 'U');
  // the default (isometric) view: the boundary goes along the line of sight
  await say(T, 'VIEW', 'I');
  await say(T, 'BCUT', 'ALL', '', 'R', '-100,-100', '#100,100', '');
  await T.page.waitForTimeout(1500);
  v2 = await vol();
  ok(v2.length === 1 && near(v2[0].v, 500, 1e-3), 'isometric view, a boundary round everything leaves it whole', JSON.stringify(v2) + await hist(T));
  // an open mesh (a box without its top) is clipped, a surface that is not a mesh is skipped
  await T.cc(async (A) => {
    const M = await import(A + 'm3d/model.js'); const { ident } = await import(A + 'm3d/vec.js');
    const d = window.cadcraft.doc; d.load({ entities: [], layers: [{ name: '0' }] });
    const m = d.model3d, k = m.k, P = (x, y, z) => [x * k, y * k, z * k];
    const open = (x) => [[P(x, 0, 0), P(x, 10, 0), P(x + 10, 10, 0), P(x + 10, 0, 0)], [P(x, 0, 0), P(x + 10, 0, 0), P(x + 10, 0, 5), P(x, 0, 5)], [P(x, 10, 0), P(x, 10, 5), P(x + 10, 10, 5), P(x + 10, 10, 0)]];
    m.change('x', (mm) => {
      const tmp = M.meshDef(mm, open(0), 'tmp', 'group'); const md = mm.newMeshDef(M.meshFromGeometry(tmp).mesh, 'OpenMesh'); mm.defs.delete(tmp.id); mm.place(mm.root, md.id, ident());
      const s = M.meshDef(mm, open(0).slice(0, 1), 'Sheet', 'group'); mm.place(mm.root, s.id, ident());
    });
  }, A);
  await say(T, 'VIEW'); await T.page.waitForTimeout(2500); await say(T, 'T');
  await T.page.waitForTimeout(800);
  const s0 = await vol();
  await say(T, 'BCUT', 'ALL', '', 'R', '-5,-5', '#4,15', '');
  await T.page.waitForTimeout(1500);
  const s1 = await vol();
  const meshA = s1.find((x) => x.kind === 'mesh');
  // floor 4 × 10 = 40, two walls 4 × 5 = 20 each
  ok(meshA && near(meshA.area, 80, 1e-2) && !meshA.closed, 'the open mesh is clipped and stays open', JSON.stringify({ s0, s1 }) + await hist(T));
  // MW.1495: the one-face sheet (the floor, 10 x 10) is cut too: 4 x 10 stays; nothing is skipped
  ok(near(s1.filter((x) => x.kind !== 'mesh').reduce((a, x) => a + x.area, 0), 40, 1e-2), 'the face sheet is cut to the part inside', JSON.stringify(s1));
  ok(/Face sheets cut: 1/.test(await hist(T)) && /Open meshes cut: 1/.test(await hist(T)) && !/skipped/.test((await hist(T, 200))), 'sheet and mesh reported, nothing skipped', await hist(T));
  await T.shot('4-mesh');

  // ---- MW.1495 acceptance: sheet, twelve 3D faces, polygon mesh, region with a hole, imported surfaces ----
  const SATS = JSON.parse(fs.readFileSync(new URL('./boundarycut-surfaces.json', import.meta.url), 'utf8'));
  const CX = -9, DISC = 48 * 225 * Math.sin(Math.PI * 2 / 96);
  const scene = () => T.cc(async ([A, SATS, CX]) => {
    const M = await import(A + 'm3d/model.js'), { ident } = await import(A + 'm3d/vec.js'), { readDxf } = await import(A + 'dxf.js'), G = await import(A + 'groups.js');
    const g = (c, v) => `${c}\n${v}\n`;
    let t = g(0, 'SECTION') + g(2, 'ENTITIES');
    for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) {   // twelve 3DFACEs, 40 x 30
      const x = CX - 20 + i * 10, y = -15 + j * 10, P = [[x, y], [x + 10, y], [x + 10, y + 10], [x, y + 10]];
      t += g(0, '3DFACE') + g(8, '0') + P.map((p, n) => g(10 + n, p[0]) + g(20 + n, p[1]) + g(30 + n, 3)).join('');
    }
    t += g(0, 'POLYLINE') + g(8, '0') + g(62, 3) + g(66, 1) + g(70, 16) + g(71, 6) + g(72, 6);   // 6 x 6 polygon mesh, 40 x 40
    for (let i = 0; i < 6; i++) for (let j = 0; j < 6; j++) t += g(0, 'VERTEX') + g(8, '0') + g(10, CX - 20 + i * 8) + g(20, -20 + j * 8) + g(30, 6) + g(70, 64);
    t += g(0, 'SEQEND');
    // the surfaces and the body in the file's own form: the ACIS text in group 1 / 3 lines, its characters coded as DXF codes them
    const code = (line) => [...line].map((c) => { const n = c.charCodeAt(0); if (n < 0x21 || n > 0x7e) return c; const o = String.fromCharCode(0x9f - n); return o === '^' ? '^ ' : o; }).join('');
    for (const [type, data] of Object.entries(SATS)) {
      t += g(0, type) + g(8, '0') + g(100, 'AcDbModelerGeometry') + g(70, 1);
      for (const line of data.split('\n')) { if (!line) continue; const c = code(line).match(/(\^ |[^^]){1,120}/g); t += c.map((x, i) => g(i ? 3 : 1, x)).join(''); }
    }
    t += g(0, 'ENDSEC') + g(0, 'EOF');
    const r = readDxf(t), d = window.cadcraft.doc;
    d.load({ ...r, layers: [{ name: '0' }] });
    const m = d.model3d, k = m.k;
    m.change('x', (mm) => {
      const faces = [];
      for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { const x = CX - 20 + i * 10, y = -20 + j * 10; faces.push([[x, y, 0], [x + 10, y, 0], [x + 10, y + 10, 0], [x, y + 10, 0]].map((p) => p.map((v) => v * k))); }
      mm.place(mm.root, M.meshDef(mm, faces, 'Sheet', 'group').id, ident());
    });
    d.change('x', () => {
      const grp = [{ name: '*Rmw1495', desc: '', selectable: true }];
      d.add(G.withGroups({ type: 'poly', closed: true, pts: [[-20, -20], [20, -20], [20, 20], [-20, 20]].map(([x, y]) => ({ x: CX + x, y, b: 0 })) }, grp));
      d.add(G.withGroups({ type: 'poly', closed: true, pts: [{ x: CX + 5, y: 0, b: 1 }, { x: CX - 5, y: 0, b: 1 }] }, grp));
      d.add({ type: 'circle', color: 1, cx: CX, cy: 0, r: 15 });
    });
  }, [A, SATS, CX]);
  const state = (doc = null) => T.cc(async ([A, text]) => {
    const M = await import(A + 'm3d/model.js'), R = await import(A + 'region2d.js'), V = await import(A + 'm3d/vec.js');
    let d = window.cadcraft.doc;
    if (text) {   // the drawing as it comes back from a file
      const { Doc } = await import(A + 'doc.js');
      if (text === 'dxf') { const { writeDxf, readDxf } = await import(A + 'dxf.js'); const n = new Doc(); n.load(readDxf(writeDxf(d).text)); d = n; }
      else { const { saveDwg } = await import(A + 'dwg-save.js'), { readDwg } = await import(A + 'dwg/read.js'), { importDwg } = await import(A + 'dwg-import.js'); const u = saveDwg(d, { version: '2013' }).bytes; const n = new Doc(); n.load(importDwg(readDwg(u), { versionTag: new TextDecoder().decode(u.subarray(0, 6)) })); d = n; }
    }
    const m = d.model3d, k = m.k;
    const sheets = [...m.root.insts.values()].map((i) => { const def = m.def(i.def), s = M.solidInfo(def); let rmax = 0; for (const v0 of def.verts.values()) { const v = V.apply(i.m, v0); rmax = Math.max(rmax, Math.hypot(v[0] / k + 9, v[1] / k)); } return { name: def.name, area: s.area / k ** 2, vol: s.volume === null ? null : Math.abs(s.volume) / k ** 3, rmax }; }).sort((a, b) => a.name.localeCompare(b.name));
    const regs = [...d.model.values()].filter((e) => R.regionKey(e));
    const areas = regs.map((e) => Math.abs(R.loopIntegrals(e).A)).sort((a, b) => b - a);
    return { sheets, regions: regs.length, groups: new Set(regs.map((e) => R.regionKey(e))).size, areas, kept: (d.solids || []).map((s) => s.type) };
  }, [A, doc]);
  const by = (st, re) => st.sheets.filter((x) => re.test(x.name));
  const sum = (l) => l.reduce((a, x) => a + x.area, 0);
  const to3d = async () => { await say(T, 'VIEW'); await T.page.waitForTimeout(2000); await say(T, 'T'); await T.page.waitForTimeout(800); };
  await scene(); await to3d();
  const w = await state();
  ok(w.sheets.length === 2 && w.kept.length === 5 && near(sum(w.sheets), 2800, 1e-3), 'the drawing: a sheet, twelve 3D faces, a mesh, a region, four surfaces and bodies', JSON.stringify(w));
  const cutBy = async (side, answer = 'Y') => { await say(T, 'BCUT', 'ALL', '', 'O', `#${CX + 15},0`, side); await T.page.waitForTimeout(800); if (answer) await say(T, answer); await T.page.waitForTimeout(3500); return hist(T, 1800); };
  const asked = await cutBy('I');
  ok(/Surfaces and bodies from another program to be cut: 4/.test(asked), 'the surfaces ask once', asked);
  const inn = await state(), rep = await hist(T, 900);
  await say(T, 'VIEW', 'I'); await T.page.waitForTimeout(1200); await T.shot('5-inside'); await say(T, 'VIEW', 'T'); await T.page.waitForTimeout(800);
  ok(inn.kept.length === 0, 'no raw object is left', JSON.stringify(inn.kept));
  ok(/Face sheets cut: 2/.test(rep) && /meshes turned into faces[^:]*: 1/.test(rep) && /Surfaces turned into faces[^:]*: 3/.test(rep) && /replaced by drawn solids: 1/.test(rep) && /Regions cut: 1/.test(rep), 'the report lists every kind', rep);
  const flats = by(inn, /^(Sheet|Mesh|Faces)/);
  ok(flats.length === 3 && flats.every((x) => Math.abs(x.area - Math.PI * 225) / (Math.PI * 225) < 0.005 && near(x.area, DISC, 1e-2)), 'sheet, 3D faces and mesh read pi x 15 squared within 0.5 percent', JSON.stringify(inn.sheets));
  ok(inn.sheets.every((x) => x.rmax <= 15 + 1e-2), 'no corner lies outside the circle', JSON.stringify(inn.sheets));
  ok(flats.every((x) => near(x.rmax, 15, 1e-2)), 'the cut edge is on the circle');
  ok(inn.regions === 2 && inn.groups === 1 && near(inn.areas[0], Math.PI * 225, 1e-3) && near(inn.areas[1], Math.PI * 25, 1e-3), 'the region is still a region with its hole, worked areas', JSON.stringify(inn.areas));
  for (const [kind, tag] of [['dxf', 'DXF'], ['dwg', 'DWG']]) {
    const b = await state(kind);
    ok(b.sheets.length === inn.sheets.length && near(sum(b.sheets), sum(inn.sheets), 1e-2) && b.regions === 2 && near(b.areas[0], inn.areas[0], 1e-3) && b.kept.length === 0, `save as ${tag} and reopen: same counts and areas`, JSON.stringify(b));
  }
  await say(T, 'U');
  const back = await state();
  ok(JSON.stringify(back) === JSON.stringify(w), 'one undo restores all', JSON.stringify(back));
  await cutBy('O');
  const out = await state();
  await T.shot('5-outside');
  ok(near(sum(by(out, /^(Sheet|Mesh|Faces)/)) + sum(flats), 1600 + 1600 + 1200, 0.05), 'Outside is the complement of the flat ones', JSON.stringify(out.sheets));
  const surf = (st) => by(st, /surface/i);
  ok(surf(inn).length === 3 && surf(out).length === 3 && surf(inn).every((x, i) => surf(out)[i].name === x.name), 'three surfaces each side', JSON.stringify([surf(inn), surf(out)]));
  const both = surf(inn).map((x, i) => x.area + surf(out)[i].area).sort((a, b) => a - b);
  ok([39, 107.66, 400.77].every((w, i) => Math.abs(both[i] - w) / w < 0.002), 'inside plus outside is each surface whole', JSON.stringify([surf(inn), surf(out)]));
  const sv = by(inn, /solid/i)[0], ov = by(out, /solid/i)[0];
  ok(sv && ov && Math.abs(sv.vol + ov.vol - 2 / 3 * Math.PI * 512) < 0.01 * 2 / 3 * Math.PI * 512, 'the imported body is cut closed: the two volumes sum to the whole', JSON.stringify([sv, ov]));
  ok(near(out.areas[0], 1600, 1e-3) && near(out.areas[1], Math.PI * 225, 1e-3), 'region outside', JSON.stringify(out.areas));
  await say(T, 'U');
  // Skip them: counted, left as they were
  await cutBy('I', 'S');
  const sk = await state();
  ok(sk.kept.length === 4 && /skipped by your choice: 4/.test(await hist(T, 700)), 'Skip leaves the surfaces and says so', JSON.stringify(sk.kept) + await hist(T, 700));
  await say(T, 'U');
  // a rectangle, then a closed polyline drawn in the drawing
  await say(T, 'BCUT', 'ALL', '', 'R', `${CX - 10},-10`, `#${CX + 10},10`, ''); await T.page.waitForTimeout(800); await say(T, 'Y'); await T.page.waitForTimeout(3500);
  const rc = await state();
  ok(by(rc, /^(Sheet|Mesh|Faces)/).every((x) => near(x.area, 400, 1e-2)) && near(rc.areas[0], 400, 1e-3), 'rectangle boundary', JSON.stringify(rc));
  await say(T, 'U');
  await T.cc((CX) => { const d = window.cadcraft.doc; d.change('x', () => d.add({ type: 'poly', closed: true, pts: [[-12, -12], [12, -12], [0, 14]].map(([x, y]) => ({ x: CX + x, y, b: 0 })) })); }, CX);
  await say(T, 'BCUT', 'ALL', '', 'O', `#${CX},-12`, 'I'); await T.page.waitForTimeout(800); await say(T, 'Y'); await T.page.waitForTimeout(3500);
  const tri = await state();
  ok(by(tri, /^(Sheet|Mesh|Faces)/).every((x) => near(x.area, 312, 1e-2)), 'closed polyline boundary (triangle, area 312)', JSON.stringify(tri.sheets));
  await T.ctx.close();
} catch (err) { ok(false, 'script', String(err.stack || err)); }
await H.done();
finish();
