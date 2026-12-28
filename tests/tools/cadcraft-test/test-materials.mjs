#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * Materials (materials.js, materials-dxf.js; MW.1670): the table with undo, rename and remove, old names, DXF written then
 * read with the links, the DWG record, another program's DXF and Content from a drawing. Node only.
 *   node tools/cadcraft-test/test-materials.mjs
 */
import path from 'node:path'; import fs from 'node:fs'; import { fileURLToPath, pathToFileURL } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const APP = path.join(ROOT, 'public_html/assets/apps/cadcraft/dev');
const load = (f) => import(pathToFileURL(path.join(APP, f)).href);
const I18n = await load('i18n.js'); I18n.init({ strings: JSON.parse(fs.readFileSync(path.join(APP, 'lang/en.json'), 'utf8')) });
const { Doc } = await load('doc.js'); await load('commands.js');
const { readDxf, writeDxf } = await load('dxf.js'); const { writeDxf2000 } = await load('dxf2000.js');
const { saveDwg } = await load('dwg-save.js'); const { readDwg } = await load('dwg/read.js'); const { importDwg } = await load('dwg-import.js');
const M = await load('materials.js'); const MD = await load('materials-dxf.js');

let pass = 0, fail = 0;
const ok = (c, m, x = '') => { if (c) pass++; else { fail++; console.log('  FAIL ' + m + (x ? ' - ' + x : '')); } };
const J = JSON.stringify;

// ---- table, undo, rename, remove ----
const d = new Doc();
d.meta.units = 'millimeters';
d.change('t', () => {
  d.setLayerState({ current: '0', list: [...d.layerState().list, { name: 'WALL', color: 1, on: true, frozen: false, locked: false, plot: true, linetype: 'Continuous', lineweight: -3 }] });
});
let brick, glass;
d.change('MATERIALS', () => { brick = M.addMaterial(d, { name: 'Brick', color: '#aa4422', shine: 0.3, note: 'facing', map: { pic: 'brick.png', w: 1000, h: 500, turn: 30, ox: 10, oy: 20 } }); });
d.change('MATERIALS', () => { glass = M.addMaterial(d, { name: 'Glass', color: '#88bbcc', tr: 0.6 }); });
ok(brick === 'Brick' && d.materials.size === 2, 'two materials');
d.change('MATERIALS', () => { ok(M.addMaterial(d, { name: 'brick' }) === 'brick 2', 'a taken name (any case) gets a number'); });
d.undo(); ok(d.materials.size === 2, 'undo takes the added one away');
d.change('t', () => {
  d.add({ type: 'line', layer: '0', x1: 0, y1: 0, x2: 10, y2: 0, mat: 'Brick' });
  d.add({ type: 'circle', layer: 'WALL', cx: 0, cy: 0, r: 5 });
  d.defineBlock({ name: 'B', base: { x: 0, y: 0 }, entities: [{ type: 'line', layer: '0', x1: 0, y1: 0, x2: 1, y2: 1, mat: 'ByBlock' }, { type: 'line', layer: '0', x1: 0, y1: 0, x2: 2, y2: 1, mat: 'Brick' }] });
  d.add({ type: 'insert', layer: '0', block: 'B', x: 0, y: 0, sx: 1, sy: 1, rot: 0, mat: 'Glass' });
});
d.change('LAYER', () => { const st = d.layerState(); st.list.find((l) => l.name === 'WALL').mat = 'Glass'; d.setLayerState(st); });
const [line, circle, ins] = [...d.model.values()];
ok(M.effective(d, line).name === 'Brick', 'named');
ok(M.effective(d, circle).name === 'Glass', 'by layer');
ok(M.effective(d, { layer: '0', mat: 'ByBlock' }, M.materialOf(d, 'Brick')).name === 'Brick', 'by block');
ok(M.effective(d, { layer: '0' }) === null, 'none');
let u = M.usedBy(d, 'Brick'); ok(u.ids.length === 1 && u.inBlocks === 1 && M.useCount(u) === 2, 'used by', J(u));
ok(M.usedBy(d, 'glass').layers[0] === 'WALL', 'used by a layer');
d.change('MATERIALS', () => { ok(M.renameMaterial(d, 'Glass', 'Window glass'), 'rename'); });
ok(d.layers.get('WALL').mat === 'Window glass' && d.model.get(ins.id).mat === 'Window glass' && d.materials.has('Window glass') && !d.materials.has('Glass'), 'rename follows');
d.undo(); ok(d.layers.get('WALL').mat === 'Glass' && d.materials.has('Glass') && d.model.get(ins.id).mat === 'Glass', 'undo of rename');
d.redo(); ok(d.layers.get('WALL').mat === 'Window glass', 'redo');
d.undo();
d.change('MATERIALS', () => { M.removeMaterial(d, 'Brick'); });
ok(!d.materials.has('Brick') && d.model.get(line.id).mat === undefined && d.blocks.get('B').entities[1].mat === undefined, 'remove clears the links');
d.undo(); ok(d.materials.has('Brick') && d.model.get(line.id).mat === 'Brick', 'undo of remove');
d.change('MATERIALS', () => { M.addMaterial(d, { name: 'Spare' }); });
ok(J(M.unused(d)) === J(['Spare']), 'unused', J(M.unused(d)));
d.undo();
ok(J(M.texturePictures(d)) === J(['brick.png']), 'texture pictures');
ok(!M.validName('ByLayer') && !M.validName('a<b') && M.validName('Oak 2'), 'names');

// ---- old drawings ----
const old = new Doc(); old.load({ entities: [{ type: 'line', x1: 0, y1: 0, x2: 1, y2: 1, mat: 'Concrete' }, { type: 'line', x1: 0, y1: 0, x2: 1, y2: 1, mat: 'ByBlock' }] });
ok(old.materials.size === 1 && old.materials.get('Concrete').color === M.DEFAULT_COLOR && !old.dirty, 'old names become materials');

// ---- the diffuse map's transform ----
const pl = MD.placingOf(MD.transformOf({ w: 1000, h: 500, turn: 30, ox: 10, oy: 20 }));
ok(pl.w === 1000 && pl.h === 500 && Math.abs(pl.turn - 30) < 1e-9 && Math.abs(pl.ox - 10) < 1e-9 && Math.abs(pl.oy - 20) < 1e-9, 'transform round trip', J(pl));

// ---- files ----
const check = (x, what) => {
  const b = x.materials.get('Brick'), g = x.materials.get('Glass');
  ok(b && g, what + ': both materials', J([...x.materials.keys()]));
  if (!b || !g) return;
  ok(b.color === '#aa4422' && b.map?.pic === 'brick.png' && b.map.w === 1000 && b.map.h === 500 && Math.abs(b.map.turn - 30) < 1e-9 && b.note === 'facing' && Math.abs(b.shine - 0.3) < 1e-9, what + ': brick and its texture', J(b));
  ok(Math.abs(g.tr - 0.6) < 1e-9, what + ': see-through', J(g));
  ok(x.layers.get('WALL')?.mat === 'Glass', what + ': layer link');
  const es = [...x.model.values()];
  ok(es.find((e) => e.type === 'line')?.mat === 'Brick' && es.find((e) => e.type === 'insert')?.mat === 'Glass', what + ': object links');
  ok(x.blocks.get('B')?.entities[0].mat === 'ByBlock', what + ': ByBlock in a block');
  ok(![...x.blocks.keys()].includes(M.MATERIALS_BLOCK), what + ': the record block is not a block of the drawing');
};
const open = (input) => { const x = new Doc(); x.load(input); return x; };
for (const v of ['2007', '2018']) {
  const text = writeDxf2000(d, { version: v }).text;
  const count = (re) => (text.match(re) || []).length;
  ok(count(/\n\s*0\r?\nMATERIAL\r?\n/g) === 5, v + ': MATERIAL objects (ByBlock, ByLayer, Global and two)', String(count(/\n\s*0\r?\nMATERIAL\r?\n/g)));
  ok(/ACAD_MATERIAL/.test(text) && count(/\n\s*347\r?\n/g) >= 3, v + ': dictionary and 347 links', String(count(/\n\s*347\r?\n/g)));
  check(open(readDxf(text)), 'DXF ' + v);
  // another program's file: without CadCraft's record and data the native objects and links alone give the materials back
  const foreign = text.replace(/CCMTL:/g, 'XXMTL:').replace(/CCMAT:/g, 'XXMAT:');
  const x = open(readDxf(foreign));
  const b = x.materials.get('Brick');
  ok(b?.color === '#aa4422' && b.map?.pic === 'brick.png' && Math.abs(b.map.h - 500) < 1e-6 && Math.abs(b.map.turn - 30) < 1e-9, v + ' native: brick', J(b));
  ok(x.layers.get('WALL')?.mat === 'Glass' && [...x.model.values()].find((e) => e.type === 'line')?.mat === 'Brick', v + ' native: 347 links', J([x.layers.get('WALL')?.mat]));
  // saved again: one set of MATERIAL objects, not the kept ones twice
  const again = writeDxf2000(x, { version: v }).text;
  ok((again.match(/\n\s*0\r?\nMATERIAL\r?\n/g) || []).length === 5 && (again.match(/ACAD_MATERIAL/g) || []).length === 1, v + ' native: saved again, once');
}
const oldText = writeDxf2000(d, { version: '2000' }).text;
ok(!/\n\s*0\r?\nMATERIAL\r?\n/.test(oldText) && !/\n\s*347\r?\n/.test(oldText), '2000: no MATERIAL objects, no 347');
check(open(readDxf(oldText)), 'DXF 2000 (CadCraft\'s record)');
for (const v of ['2000', '2004', '2010', '2013', '2018']) {
  const bytes = saveDwg(d, { version: v });
  const data = bytes.data || bytes.bytes || bytes;
  check(open(importDwg(readDwg(data))), 'DWG ' + v);
}
// ---- Content from a drawing ----
const C = await load('drawing-content.js');
const png = Uint8Array.from(Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAIAAAD91JpzAAAAFklEQVR4nGP4z8DwHwQZ/v//DwYMAE3ZCfdCDS2tAAAAAElFTkSuQmCC', 'base64'));
const P = await load('pictures.js');
const src = readDxf(writeDxf2000(d, { version: '2018' }).text);
const rows = C.listContent(src, new Doc()).materials;
ok(rows.length === 2 && rows.find((r) => r.name === 'Brick')?.missing && rows.find((r) => r.name === 'Brick')?.uses >= 2, 'content: listed, picture file missing', J(rows.map((r) => [r.name, r.uses, r.missing])));
P.addPicture(C.otherDrawing(src), 'brick.png', png);
ok(P.missingPictures(C.otherDrawing(src)).length === 0 && !C.listContent(src).materials.find((r) => r.name === 'Brick').missing, 'content: the added file is there');
const t1 = new Doc(); t1.meta.units = 'millimeters';
let got = C.bringIn(t1, src, { materials: ['Brick'] });
ok(t1.materials.get('Brick')?.map?.pic === 'brick.png' && !!P.findPicture(t1, 'brick.png') && t1.materials.size === 1, 'content: brought in with its texture', J(got.added));
got = C.bringIn(t1, src, { materials: ['Brick'] });
ok(t1.materials.size === 1 && got.kept.some((x) => x.name === 'Brick'), 'content: again keeps it');
t1.change('x', () => M.editMaterial(t1, 'Brick', { color: '#000000' }));
got = C.bringIn(t1, src, { materials: ['Brick'] });
ok(t1.materials.size === 2 && got.materialRenamed[0]?.to === 'Brick 2', 'content: a different one of the name is renamed', J([...t1.materials.keys()]));
C.bringIn(t1, src, { materials: ['Brick'] });
ok(t1.materials.size === 2, 'content: and is used again the next time');
const t2 = new Doc(); t2.meta.units = 'millimeters';
C.bringIn(t2, src, { blocks: ['B'], layers: ['WALL'] });
ok(t2.materials.has('Brick') && t2.layers.get('WALL')?.mat === 'Glass' && t2.materials.has('Glass'), 'content: a block and a layer bring their materials', J([...t2.materials.keys()]));
t2.undo(); ok(t2.materials.size === 0 && !t2.blocks.has('B'), 'content: one undo');
// ---- PURGE ----
const PL = await load('purge-list.js');
const pd = new Doc(); pd.change('x', () => { M.addMaterial(pd, { name: 'Used' }); M.addMaterial(pd, { name: 'Spare' }); pd.add({ type: 'line', layer: '0', x1: 0, y1: 0, x2: 1, y2: 1, mat: 'Used' }); });
const found = PL.unused(pd).find((g) => g.kind === 'material');
ok(J(found?.items.map((i) => i.name)) === J(['Spare']), 'purge lists the unused one', J(found));
PL.purge(pd, [{ kind: 'material', name: 'Spare' }, { kind: 'material', name: 'Used' }]);
ok(J([...pd.materials.keys()]) === J(['Used']), 'purge removes it and never a used one');
pd.undo(); ok(pd.materials.size === 2, 'undo of purge');
console.log(`test-materials: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
