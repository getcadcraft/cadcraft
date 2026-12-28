#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * MW.242: linked drawings as attach or overlay, links inside links, the circle check, the repair of moved files, ETRANSMIT. Node only.
 *   node tools/cadcraft-test/test-xref-nested.mjs [--build dev]
 */
import path from 'node:path'; import fs from 'node:fs'; import { fileURLToPath, pathToFileURL } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const bi = process.argv.indexOf('--build');
const APP = path.join(ROOT, 'public_html/assets/apps/cadcraft', bi > 0 ? process.argv[bi + 1] : 'dev');
const load = (f) => import(pathToFileURL(path.join(APP, f)).href);
const I18n = await load('i18n.js'); I18n.init({ strings: JSON.parse(fs.readFileSync(path.join(APP, 'lang/en.json'), 'utf8')) });
const { Doc } = await load('doc.js'); await load('commands.js');
const { readDxf, writeDxf } = await load('dxf.js'); const { writeDxf2000 } = await load('dxf2000.js');
const { saveDwg } = await load('dwg-save.js'); const { readDwg } = await load('dwg/read.js'); const { importDwg } = await load('dwg-import.js');
const X = await load('xref.js'); const N = await load('xref-nested.js'); const ET = await load('etransmit.js');
let pass = 0, fail = 0;
const ok = (c, m, x = '') => { if (c) pass++; else { fail++; console.log('  FAIL ' + m + (x ? ' - ' + x : '')); } };

const line = (layer, y) => ({ type: 'line', layer, x1: 0, y1: y, x2: 100, y2: y });
const ref = (block) => ({ type: 'insert', layer: '0', block, x: 0, y: 0, sx: 1, sy: 1, rot: 0 });
/** A drawing: `n` lines on layer <tag>, and links { name: { path, overlay } }. */
function drawing(tag, n, links = {}) {
  const d = new Doc();
  d.change('x', () => {
    d.setLayerState({ ...d.layerState(), list: [...d.layerState().list, { name: tag, color: 1, on: true, frozen: false, locked: false, plot: true, linetype: 'Continuous', lineweight: -3 }] });
    for (let i = 0; i < n; i++) d.add(line(tag, i));
    for (const [name, l] of Object.entries(links)) {
      d.defineBlock({ name, base: { x: 0, y: 0 }, entities: [], xref: { path: l.path || name + '.dwg', ...(l.overlay ? { overlay: true } : {}) } });
      d.add(ref(name));
    }
  });
  return d;
}
const asRead = (d) => importDwg(readDwg(saveDwg(d, { version: '2018' }).bytes), { versionTag: 'x' });
const FORMATS = [
  ['DXF R12', (d) => readDxf(writeDxf(d).text)], ['DXF 2000', (d) => readDxf(writeDxf2000(d).text)],
  ...['2000', '2004', '2007', '2010', '2013', '2018'].map((v) => ['DWG ' + v, (d) => importDwg(readDwg(saveDwg(d, { version: v }).bytes), { versionTag: 'x' })]),
];
const entry = (d, fileName) => ({ drawing: asRead(d), fileName });
const finder = (files) => async (p) => files[N.fileKey(p)] || null;
const C = drawing('Survey', 3), B = drawing('Base', 2, { C: {} }), Bo = drawing('Base', 2, { C: { overlay: true } });
const files = { 'c.dwg': entry(C, 'C.dwg') };
const names = (d) => N.flatTree(N.xrefTree(d)).map((n) => n.name + ':' + n.state);
const host = (source = 'A.dwg') => { const d = new Doc(); d.meta.source = source; return d; };

console.log('== kind is written and read in every format');
{
  const d = drawing('Own', 1, { Att: {}, Ov: { overlay: true } });
  for (const [f, fn] of FORMATS) {
    const back = new Doc(); back.load(fn(d));
    const k = Object.fromEntries(N.xrefTree(back).map((n) => [n.name.toUpperCase(), n.overlay]));
    ok(k.ATT === false && k.OV === true, f + ': attach and overlay come back', JSON.stringify(k));
  }
}
console.log('== nested links load');
let A;
{
  A = host();
  const r = await N.loadLink(A, null, entry(B, 'B.dwg'), { find: finder(files) });
  A.change('r', () => A.add(ref('B')));
  ok(r.name === 'B' && !r.missing.length && !r.circles.length, 'B loaded with nothing missing', JSON.stringify([r.missing, r.circles]));
  ok(names(A).join() === 'B:loaded,B|C:loaded', 'the tree lists C under B', names(A).join());
  ok(A.blocks.get('B|C').entities.length === 3 && A.blocks.get('B|C').entities[0].layer === 'B|C|Survey' && A.layers.has('B|C|Survey') && A.blocks.get('B|C').xref.of === 'B', 'C\'s objects and layers are in A as B|C|…');
  ok(A.blocks.get('B').entities.some((e) => e.type === 'insert' && e.block === 'B|C'), 'B\'s reference to C points at B|C');
  ok(N.xrefTree(A)[0].children[0].refs === 1, 'reference count of the nested link');
  for (const [f, fn] of FORMATS) {
    A.setLayer('B|C|Survey', { color: 5 });
    const back = new Doc(); back.meta.source = 'A.dwg'; back.load(fn(A));
    back.meta.source = 'A.dwg';
    const up = f === 'DXF R12';
    const node = N.xrefTree(back)[0];
    ok(node && node.state === 'unloaded' && !node.children.length && back.blocks.size === 1, f + ': A keeps B as a link only (nested content stays in its files)', JSON.stringify([...back.blocks.keys()]));
    await N.loadLink(back, node.name, entry(B, 'B.dwg'), { find: finder(files), savePath: node.path });
    const t = names(back).join().toUpperCase();
    ok(t === 'B:LOADED,B|C:LOADED', f + ': after the reload the tree is as before', t);
    const L = [...back.layers.values()].find((l) => l.name.toUpperCase() === 'B|C|SURVEY');
    ok(L && L.color === 5, f + ': a setting on the nested layer comes back', JSON.stringify([L, [...back.layers.keys()], up]));
  }
}
console.log('== the autosave copy keeps the nested link loaded');
{
  const back = new Doc(); back.load(importDwg(readDwg(saveDwg(A, { version: '2018', keepLinkData: true }).bytes), { versionTag: 'x' }));
  ok(names(back).join() === 'B:loaded,B|C:loaded' && back.blocks.get('B|C').entities.length === 3, 'recovered: B and B|C', names(back).join());
}
console.log('== an overlay does not travel on');
{
  const d = host();
  await N.loadLink(d, null, entry(Bo, 'B.dwg'), { find: finder(files) });
  ok(names(d).join() === 'B:loaded' && ![...d.blocks.keys()].some((n) => n.includes('C')) && ![...d.layers.keys()].some((n) => n.includes('Survey')), 'C is not in A', JSON.stringify([[...d.blocks.keys()], [...d.layers.keys()]]));
  ok(!d.blocks.get('B').entities.some((e) => e.type === 'insert'), 'nor a reference to it');
  const b = host('B.dwg'); b.load(asRead(Bo)); b.meta.source = 'B.dwg';
  await N.loadLink(b, 'C', files['c.dwg'], {});
  ok(b.blocks.get('C').entities.length === 3 && N.xrefTree(b)[0].overlay, 'opening B, C still shows, and a reload keeps its kind');
  N.setKind(b, 'C', false);
  ok(!N.xrefTree(b)[0].overlay, 'made attached');
  const again = new Doc(); again.load(asRead(b));
  ok(!N.xrefTree(again)[0].overlay, 'and it saves as attached');
  const direct = host();
  direct.change('x', () => X.attachXref(direct, asRead(Bo), 'B.dwg'));
  ok(![...direct.blocks.keys()].includes('B|C'), 'attachXref alone leaves overlays out too');
}
console.log('== a circle is refused');
{
  const Ba = drawing('Base', 2, { A: {} });
  const Af = drawing('Own', 1, { B: {} });
  const d = host(); d.load(asRead(Af)); d.meta.source = 'A.dwg';
  const r = await N.loadLink(d, 'B', entry(Ba, 'B.dwg'), { find: finder({ 'a.dwg': entry(Af, 'A.dwg'), 'b.dwg': entry(Ba, 'B.dwg') }) });
  ok(r.circles.length === 1 && r.circles[0].join(' > ').toLowerCase() === 'a.dwg > b.dwg > a.dwg', 'the message names the files in order', JSON.stringify(r.circles));
  ok(names(d).join() === 'B:loaded,B|A:circle' && d.blocks.get('B').entities.length === 3 && !d.blocks.get('B|A').entities.length, 'B is shown once', names(d).join());
  const lines = N.nestedLines(r, I18n.t);
  ok(/circle: A\.dwg → B\.dwg → A\.dwg/i.test(lines.join()), 'the words', lines.join());
  const self = await N.loadLink(d, null, entry(Af, 'A.dwg'), {});
  ok(self.refused && !d.blocks.has('A'), 'a drawing cannot link itself');
  // two links to each other below the host
  const P = drawing('P', 1, { Q: {} }), Q = drawing('Q', 1, { P: {} });
  const e = host('Host.dwg');
  const r2 = await N.loadLink(e, null, entry(P, 'P.dwg'), { find: finder({ 'p.dwg': entry(P, 'P.dwg'), 'q.dwg': entry(Q, 'Q.dwg') }) });
  ok(r2.circles.length === 1 && r2.circles[0].join().toLowerCase() === 'host.dwg,p.dwg,q.dwg,p.dwg' && names(e).join() === 'P:loaded,P|Q:loaded,P|Q|P:circle', 'a circle further down; the rest loads', JSON.stringify([r2.circles, names(e)]));
}
console.log('== depth limit');
{
  const chain = {};
  for (let i = 20; i >= 1; i--) chain['l' + i + '.dwg'] = entry(drawing('T' + i, 1, i < 20 ? { ['L' + (i + 1)]: {} } : {}), 'L' + i + '.dwg');
  const d = host();
  const r = await N.loadLink(d, null, chain['l1.dwg'], { find: finder(chain) });
  const flat = N.flatTree(N.xrefTree(d));
  ok(flat.filter((n) => n.state === 'loaded').length === 16 && flat.some((n) => n.state === 'depth' && n.level === 17) && r.deep.length === 1, '16 levels load, the 17th says it is too deep', JSON.stringify(flat.map((n) => n.level + ':' + n.state)));
}
console.log('== a browser is asked for nested files, round by round');
{
  const D = drawing('Deep', 4), C2 = drawing('Survey', 1, { D: {} });
  const d = host(); const asked = [];
  await N.loadAsking(d, null, entry(B, 'B.dwg'), {}, async (m) => { asked.push(m.map((x) => x.path).join()); return [entry(C2, 'C.dwg'), entry(D, 'D.dwg')].filter((g) => m.some((x) => N.fileKey(x.path) === N.fileKey(g.fileName))); });
  ok(asked.join('|') === 'C.dwg|D.dwg' && names(d).join() === 'B:loaded,B|C:loaded,B|C|D:loaded', 'asked for C, then D', JSON.stringify([asked, names(d)]));
  const e = host();
  await N.loadAsking(e, null, entry(B, 'B.dwg'), {}, async () => []);
  ok(names(e).join() === 'B:loaded,B|C:missing', 'nothing chosen: C says file not found', names(e).join());
}
console.log('== find in a folder');
{
  const src = drawing('Own', 1, { B: { path: 'X:\\old\\B.dwg' }, E: { path: 'X:\\old\\E.dwg', overlay: true }, F: { path: 'X:\\old\\F.dwg' }, G: { path: 'X:\\gone\\G.dwg' } });
  const d = host(); d.load(asRead(src)); d.meta.source = 'A.dwg';
  const folder = { 'B.dwg': B, 'sub/C.dwg': C, 'sub/E.dwg': drawing('E', 1), 'F.dwg': drawing('F', 2) };
  const place = { paths: Object.keys(folder), read: async (p) => entry(folder[p], p.split('/').pop()), savePath: (p) => '.\\' + p.split('/').join('\\') };
  const r = await N.repairFromFiles(d, place);
  ok(r.repaired === 3 && r.total === 4, 'three of four links repaired', JSON.stringify(r));
  const tree = N.xrefTree(d);
  ok(tree.map((n) => n.name + '=' + n.path + ':' + n.state).join() === 'B=.\\B.dwg:loaded,E=.\\sub\\E.dwg:loaded,F=.\\F.dwg:loaded,G=X:\\gone\\G.dwg:missing', 'paths change; the one not there says so', tree.map((n) => n.name + '=' + n.path + ':' + n.state).join());
  ok(tree[1].overlay, 'the kind stays');
  ok(tree[0].children[0]?.state === 'loaded', 'the nested C comes from the folder too');
  for (const [f, fn] of FORMATS) {
    const back = new Doc(); back.load(fn(d));
    ok(N.xrefTree(back).map((n) => n.path).join() === tree.map((n) => n.path).join(), f + ': the new paths are kept', N.xrefTree(back).map((n) => n.path).join());
  }
  // something nested missing in a link already loaded
  const e = host();
  await N.loadAsking(e, null, entry(B, 'B.dwg'), {}, null);
  const r2 = await N.repairFromFiles(e, { ...place, sources: N.sourcesOf(e) });
  ok(r2.repaired === 1 && r2.total === 1 && names(e).join() === 'B:loaded,B|C:loaded', 'a missing nested link is repaired', JSON.stringify([r2, names(e)]));
  ok(N.bestFile(['a/Plan.dwg', 'job/xref/Plan.dwg'], 'C:\\job\\xref\\plan.dwg') === 'job/xref/Plan.dwg', 'same name twice: the folders decide');
}
console.log('== bind takes the nested ones along');
{
  const d = host(); await N.loadLink(d, null, entry(B, 'B.dwg'), { find: finder(files) });
  d.change('b', () => X.bindXref(d, 'B'));
  ok(d.blocks.has('B$0$C') && d.layers.has('B$0$C$0$Survey') && ![...d.blocks.keys(), ...d.layers.keys()].some((n) => n.includes('|')) && !d.blocks.get('B$0$C').xref, 'ordinary names, no bar left', JSON.stringify([...d.blocks.keys(), ...d.layers.keys()]));
}
console.log('== Studio loads nested links by path');
{
  const XO = await load('xref-open.js');
  const disk = { 'D:/job/lib/B.dwg': drawing('Base', 2, { C: { path: '.\\C.dwg' } }), 'D:/job/lib/C.dwg': C };
  const d = new Doc(); d.load(asRead(drawing('Own', 1, { B: { path: '.\\lib\\B.dwg' } })));
  const lines = [];
  await XO.relinkOnOpen({ doc: d, hostPath: 'D:\\job\\A.dwg', print: (x) => lines.push(x), t: I18n.t,
    readBytes: async (p) => { if (disk[p]) return saveDwg(disk[p]).bytes; throw new Error('ENOENT'); }, readDrawing: async (b) => ({ drawing: importDwg(readDwg(b), { versionTag: 'x' }) }) });
  ok(names(d).join() === 'B:loaded,B|C:loaded', 'relative to the drawing that links it', JSON.stringify([names(d), lines]));
}
console.log('== ETRANSMIT: nested links are packed, a linked drawing\'s overlays are not');
{
  const root = drawing('Own', 1, { B: {}, H: { overlay: true } });
  const b = drawing('Base', 1, { C: {}, O: { overlay: true } });
  const disk = { 'job/B.dwg': b, 'job/C.dwg': C, 'job/O.dwg': drawing('O', 1), 'job/H.dwg': drawing('H', 1) };
  for (const [fmt, bytes, name] of [['DWG', (d) => saveDwg(d).bytes, '.dwg'], ['DXF', (d) => new TextEncoder().encode(writeDxf2000(d).text), '.dxf']]) {
    const pk = await ET.packDrawing({ name: 'A' + name, bytes: bytes(root), rootPath: 'job/A' + name, folder: { read: async (p) => { if (disk[p]) return saveDwg(disk[p]).bytes; throw new Error('no'); } } });
    const got = pk.files.map((f) => f.path).sort().join();
    ok(got === ['A' + name, 'B.dwg', 'C.dwg', 'H.dwg'].sort().join() && !pk.missing.length, fmt + ': its own overlay H and the nested C go, the overlay O of B does not', got + ' ' + JSON.stringify(pk.missing));
  }
}
console.log('== MW.1160: not used, the flat list\'s order, detach all as one step');
{
  const d = drawing('Own', 1, {});
  for (const [name, f, fn] of [['B', B, 'B.dwg'], ['Z', drawing('Zed', 1, {}), 'Z.dwg'], ['K', drawing('Kay', 1, {}), 'K.dwg']]) {
    await N.loadLink(d, null, entry(f, fn), { find: finder(files) });
    d.change('r', () => d.add(ref(name)));
  }
  const tree = () => Object.fromEntries(N.flatTree(N.xrefTree(d)).map((n) => [n.name, n.unused]));
  ok(Object.values(tree()).every((u) => u === false), 'every link in use', JSON.stringify(tree()));
  const erase = (name, map = d.model) => d.change('e', () => { for (const e of [...map.values()]) if (e.block === name) d.remove(e.id, map); });
  erase('B'); erase('Z');
  ok(tree().B === true && tree().Z === true && tree().K === false && tree()['B|C'] === false, 'a top link with no reference is not used; what is inside it is', JSON.stringify(tree()));
  ok(N.xrefTree(d).find((n) => n.name === 'B').state === 'loaded', 'the state itself stays loaded (only a mark is added)');
  d.change('h', () => d.defineBlock({ name: 'Holder', base: { x: 0, y: 0 }, entities: [ref('Z')] }));
  ok(tree().Z === true, 'a reference inside a block nothing uses does not count');
  d.change('h', () => d.add(ref('Holder')));
  ok(tree().Z === false, 'inside a used block it does');
  erase('Holder');
  const sheet = { name: 'S1', entities: new Map() };
  d.change('s', () => { d.setLayouts([...d.layouts, sheet]); d.add(ref('Z'), sheet.entities); });
  ok(tree().Z === false, 'a reference on a sheet counts'); erase('Z', sheet.entities);
  d.change('s', () => d.setLayouts(d.layouts.filter((l) => l !== sheet)));
  d.change('p', () => d.add(ref('B|C')));
  ok(tree().B === false, 'a part of the link drawn here keeps the link in use'); erase('B|C');
  // nested: the parent stops drawing it
  d.change('p', () => d.defineBlock({ ...d.blocks.get('B'), entities: d.blocks.get('B').entities.filter((e) => e.block !== 'B|C') }));
  ok(tree()['B|C'] === true, 'a nested link its parent no longer draws is not used', JSON.stringify(tree()));
  // reload of the parent from a file in which the reference was erased: the definition stays, so the row reads not used
  const Be = drawing('Base', 2, { C: {} });
  Be.change('e', () => { for (const e of [...Be.model.values()]) if (e.block === 'C') Be.remove(e.id); });
  const d2 = host(); await N.loadLink(d2, null, entry(Be, 'B.dwg'), { find: finder(files) });
  const kid = N.xrefTree(d2)[0].children[0];
  ok(kid && kid.name === 'B|C' && kid.unused === true, 'after a load from a file without the reference the nested row is still there, not used', JSON.stringify(kid));
  const rows = N.flatTree(N.xrefTree(d));
  const order = (c, dir) => N.sortRows(rows, c, dir).map((n) => n.name).join();
  ok(order('name', 1) === 'B,B|C,K,Z' && order('name', -1) === 'Z,K,B|C,B', 'sorted by name both ways (the short name)', order('name', 1) + ' / ' + order('name', -1));
  ok(order('state', 1) === 'B,B|C,Z,K', 'state: not used first', order('state', 1));
  ok(order('inside', -1) === 'B|C,B,K,Z', 'inside', order('inside', -1));
  d.change('m', () => d.defineBlock({ name: 'M', base: { x: 0, y: 0 }, entities: [], xref: { path: 'M.dwg', missing: true } }));
  d.change('m', () => d.add(ref('M')));
  ok(N.sortRows(N.flatTree(N.xrefTree(d)), 'state', 1).slice(0, 1)[0].name === 'M', 'not found comes before not used', N.sortRows(N.flatTree(N.xrefTree(d)), 'state', 1).map((n) => n.name).join());
  // the mark is never saved; a not used link is written as before
  const back = new Doc(); back.load(asRead(d));
  ok(back.blocks.has('B') && back.blocks.has('Z') && !('unused' in (back.blocks.get('Z').xref || {})), 'a not used link is saved as a link', [...back.blocks.keys()].join());
  const names = N.xrefTree(d).filter((n) => n.unused).map((n) => n.name);
  ok(names.join() === 'B,Z', 'the two not used', names.join());
  const mark = d.mark();
  d.change('XREF', () => { for (const n of names) X.detachXref(d, n); });
  ok(d.mark() === mark + 1 && !d.blocks.has('B') && !d.blocks.has('B|C') && !d.blocks.has('Z') && d.blocks.has('K'), 'detach all is one step', [...d.blocks.keys()].join());
  d.undo();
  ok(d.blocks.has('B') && d.blocks.has('B|C') && d.blocks.has('Z'), 'one undo brings them back');
}
console.log('== MW.1364: IFC links inside a link are asked for with their own level and cut height');
{
  const rec = { level: 'Level 1', elevation: 0, cut: 1200, below: true };
  const D = drawing('Model', 1);
  D.change('x', () => { for (const [n, cut] of [['mlow', 1200], ['mhigh', 2500]]) { D.defineBlock({ name: n, base: { x: 0, y: 0 }, entities: [], xref: { path: 'm.ifc', ifc: { ...rec, cut } } }); D.add(ref(n)); } });
  const asked = [], H = host();
  const got = (ifc) => ({ drawing: asRead(drawing('IFC', ifc.cut > 2000 ? 2 : 4)), fileName: 'm.ifc', ifc });
  const r = await N.loadAsking(H, null, entry(D, 'D.dwg'), {}, async (missing) => { asked.push(...missing.map((m) => m.ifc?.cut)); return missing.map((m) => got(m.ifc)); });
  ok(asked.sort().join() === '1200,2500' && !r.missing.length, 'each set of choices is asked for', JSON.stringify([asked, r.missing]));
  ok(H.blocks.get('D|mlow').entities.length === 4 && H.blocks.get('D|mhigh').entities.length === 2 && H.blocks.get('D|mhigh').xref.ifc.cut === 2500, 'and each link gets its own drawing', JSON.stringify([...H.blocks.keys()]));
}
console.log('\n' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
