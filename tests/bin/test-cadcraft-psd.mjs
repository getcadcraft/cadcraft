#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/** test-cadcraft-psd.mjs — MW.1344 layered picture files (.psd, .psb): the reader, the writer, pictures and back, DWG / DXF. Node, no browser.
 *   node bin/test-cadcraft-psd.mjs [--build dev] [--write <folder>]   (--write saves the hand-made sample files there) */
import path from 'node:path';
import fs from 'node:fs';
import zlib from 'node:zlib';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { handMade } from './psd-sample.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2), bi = args.indexOf('--build'), wi = args.indexOf('--write');
const APP = path.join(ROOT, 'public_html/assets/apps/cadcraft', bi >= 0 ? args[bi + 1] : 'dev');
const load = (f) => import(pathToFileURL(path.join(APP, f)).href);
(await load('i18n.js')).init({ strings: JSON.parse(fs.readFileSync(path.join(APP, 'lang/en.json'), 'utf8')) });
const R = await load('cvt2d/psd-read.js'), W = await load('cvt2d/psd-write.js'), C = await load('psd-cad.js');
const { Doc } = await load('doc.js'); const Pc = await load('pictures.js'); const G = await load('groups.js');
const Props = await load('propsui-picture.js');
const Walk = await load('walk.js');
const { saveDwg } = await load('dwg-save.js'); const { readDwg } = await load('dwg/read.js'); const { importDwg } = await load('dwg-import.js');
const { writeDxf2000 } = await load('dxf2000.js'); const { readDxf } = await load('dxf.js');
let pass = 0, fail = 0;
const ok = (c, n, x = '') => { if (c) pass++; else { fail++; console.log('  FAIL ' + n + (x ? ' — ' + x : '')); } };
const same = (a, b) => a.length === b.length && Buffer.from(a).equals(Buffer.from(b));
const brief = (l) => ({ name: l.name, left: l.left, top: l.top, width: l.width, height: l.height, opacity: l.opacity, blend: l.blend, visible: l.visible, groupPath: l.groupPath });
const eqj = (a, b) => JSON.stringify(a) === JSON.stringify(b);
async function refused(bytes, code, what, opt) {
  try { await R.readPsd(bytes, opt); ok(false, what, 'read without complaint'); }
  catch (e) { ok(e instanceof R.PsdError && e.code === code, what, String(e.message)); }
}

console.log('the reader: hand-made files');
const want = [
  { name: 'Base', left: 0, top: 0, width: 8, height: 6, opacity: 255, blend: 'normal', visible: true, groupPath: [] },
  { name: 'Half multiply', left: 2, top: 1, width: 4, height: 3, opacity: 128, blend: 'multiply', visible: true, groupPath: [] },
  { name: 'Hidden one é', left: 1, top: 2, width: 3, height: 2, opacity: 255, blend: 'normal', visible: false, groupPath: ['Folder A'] },
];
for (const version of [1, 2]) for (const depth of [8, 16]) {
  const s = handMade({ version, depth });
  const got = await R.readPsd(s.bytes);
  const tag = 'v' + version + ' ' + depth + ' bit';
  ok(got.width === 8 && got.height === 6 && got.dpi === 144 && got.version === version && got.depth === depth, tag + ': header and resolution', `${got.width}x${got.height} ${got.dpi}`);
  ok(eqj(got.layers.map(brief), want), tag + ': three layers with their settings', JSON.stringify(got.layers.map(brief)));
  ok(got.layers.every((l, i) => same(l.rgba, s.rgba[i])), tag + ': pixels exact (raw, PackBits, zip with prediction)');
  ok(got.merged && same(got.merged.rgba, s.merged), tag + ': the flattened picture');
  if (wi >= 0) fs.writeFileSync(path.join(args[wi + 1], `hand-v${version}-${depth}.${version === 2 ? 'psb' : 'psd'}`), s.bytes);
}
const good = handMade({ version: 1, depth: 8 }).bytes;
for (const cut of [3, 20, 60, 200, good.length - 40, good.length - 1]) await refused(good.subarray(0, cut), cut < 4 ? 'notpsd' : 'short', 'cut at ' + cut + ' is refused');
await refused(new Uint8Array([1, 2, 3, 4, 5, 6]), 'notpsd', 'another file is refused');
await refused(good, 'toobig', 'over the pixel budget', { budget: 20 });

console.log('the writer and back');
const first = await R.readPsd(good);
const written = W.writePsd({ width: 8, height: 6, dpi: 144, layers: first.layers });
const again = await R.readPsd(written.bytes);
ok(eqj(again.layers.map(brief), want) && again.layers.every((l, i) => same(l.rgba, first.layers[i].rgba)) && again.dpi === 144, 'written and read: equal', JSON.stringify(again.layers.map(brief)));
ok(written.version === 1 && same(again.merged.rgba, W.composePsd(8, 6, first.layers)), 'flattened picture is composed from the visible layers');
// multiply at 128/255 over opaque: b + a·(b·s − b)
{ const c = W.composePsd(8, 6, first.layers), b = first.layers[0].rgba, s = first.layers[1].rgba, a = 128 / 255, o = (1 * 8 + 2) * 4;
  ok([0, 1, 2].every((k) => Math.abs(c[o + k] - Math.round(b[o + k] * (1 - a) + a * (b[o + k] * s[k]) / 255)) <= 1), 'multiply at half opacity'); }
{ const wide = W.writePsd({ width: 30001, height: 2, layers: [{ name: 'w', left: 0, top: 0, width: 30001, height: 2, rgba: new Uint8Array(30001 * 8).fill(200), opacity: 255, blend: 'normal', visible: true }] });
  const r = await R.readPsd(wide.bytes);
  ok(wide.version === 2 && r.version === 2 && r.width === 30001 && r.layers[0].rgba[30001 * 8 - 1] === 200, 'over 30,000 pixels a side: written as .psb'); }
ok(same(R.unpackBits(W.packBits(Uint8Array.from({ length: 600 }, (_, i) => (i % 300 < 140 ? 7 : i & 255))), new Uint8Array(600)), Uint8Array.from({ length: 600 }, (_, i) => (i % 300 < 140 ? 7 : i & 255))), 'PackBits both ways');

console.log('in a drawing');
const doc = new Doc();
doc.meta.units = 'mm';
const placed = await C.placePsd(doc, first, { name: 'poster.psd' });
const refs = placed.ids.map((id) => doc.get(id));
const pic = (e) => Pc.pictureFrame(doc.blocks.get(e.block)).pic;
ok(refs.length === 3 && refs.every(Boolean), 'three pictures');
const k = 25.4 / 144, near = (a, b) => Math.abs(a - b) < 1e-9;
ok(near(refs[0].x, 0) && near(refs[0].y, 0) && near(refs[1].x, 2 * k) && near(refs[1].y, (6 - 1 - 3) * k) && near(refs[2].x, 1 * k) && near(refs[2].y, 2 * k), 'each in its place at the file\'s resolution');
ok(refs.map((e) => pic(e).lname).join('|') === 'Base|Half multiply|Hidden one é' && near(1 - pic(refs[1]).fade / 100, 128 / 255) && pic(refs[1]).blend === 'multiply' && pic(refs[2]).hidden === true && !pic(refs[0]).hidden, 'names, opacity, blend, visibility');
ok(G.groupsOf(refs[2]).map((g) => g.name).join() === 'Folder_A' && !G.groupsOf(refs[0]).length, 'the group is one of ours');
const pictureOuts = (d, plot) => { const got = []; Walk.walk(d, [...d.entities.values()], { picture: (p) => got.push(p), stroke() {}, fill() {}, text() {}, pdf() {}, hatch() {}, infinite() {}, point() {} }, { plot }); return got; };
ok(pictureOuts(doc, false).length === 2 && pictureOuts(doc, true)[1].blend === 'multiply', 'the hidden one is not drawn; the blend mode goes to the output');

const out = await C.buildPsd(doc);
const back = await R.readPsd(out.bytes);
ok(!out.error && back.width === 8 && back.height === 6 && eqj(back.layers.map(brief), want) && back.layers.every((l, i) => same(l.rgba, first.layers[i].rgba)) && Math.abs(back.dpi - 144) < 0.001, 'saved and opened again: equal, pixel exact', JSON.stringify(back.layers.map(brief)) + ' ' + back.width + 'x' + back.height + ' ' + back.dpi);

// one moved, one renamed
doc.change('MOVE', () => doc.update(refs[1].id, { ...doc.get(refs[1].id), x: refs[1].x + 1 * k, y: refs[1].y - 1 * k }));
Props.setLayerPicture(doc, [doc.get(refs[0].id)], { lname: 'Ground' });
const moved = await R.readPsd((await C.buildPsd(doc)).bytes);
ok(moved.layers[1].left === 3 && moved.layers[1].top === 2 && moved.layers[0].name === 'Ground' && moved.layers[0].left === 0 && moved.width === 8, 'one moved and one renamed come through', JSON.stringify(moved.layers.map(brief)));
ok(moved.layers.every((l, i) => same(l.rgba, first.layers[i].rgba)), 'and their pixels stay exact');
Props.setLayerPicture(doc, [doc.get(refs[2].id)], { hidden: false, blend: 'screen', fade: 25 });
const p2 = pic(doc.get(refs[2].id));
ok(!('hidden' in p2) && p2.blend === 'screen' && p2.fade === 25, 'Properties: visible, blend mode, opacity');
// a turned picture is drawn as it looks
doc.change('ROTATE', () => doc.update(refs[1].id, { ...doc.get(refs[1].id), rot: Math.PI / 2 }));
const turned = await R.readPsd((await C.buildPsd(doc, new Set([refs[1].id]))).bytes);
ok(turned.layers.length === 1 && turned.layers[0].width === 3 && turned.layers[0].height === 4, 'a turned picture is resampled into its layer', JSON.stringify(turned.layers.map(brief)));
ok(/^Drawing|\.psd$/.test((await C.buildPsd(doc)).name), 'file name');
{ const one = new Doc(); const r = await C.placePsd(one, first, { name: 'flat.psd', one: true }); ok(r.ids.length === 1 && Pc.pictureFrame(one.blocks.get(one.get(r.ids[0]).block)).pic.w === 8, 'One picture'); }

console.log('DWG and DXF keep the layer');
doc.change('ROTATE', () => doc.update(refs[1].id, { ...doc.get(refs[1].id), rot: 0 }));
Props.setLayerPicture(doc, [doc.get(refs[2].id)], { hidden: true });
const keep = (d) => [...d.entities.values()].filter((e) => e.type === 'insert' && Pc.pictureFrame(d.blocks.get(e.block))).map((e) => { const p = Pc.pictureFrame(d.blocks.get(e.block)).pic; return { n: p.lname, b: p.blend || 'normal', h: !!p.hidden, f: Math.round((p.fade || 0) * 1e6) / 1e6, g: p.lgroups || [], c: p.canvas, gr: G.groupsOf(e).map((g) => g.name) }; });
for (const [label, round] of [
  ['DWG', (d) => { const n = new Doc(); n.load(importDwg(readDwg(saveDwg(d, { version: '2018' }).bytes), { versionTag: 'x' })); return n; }],
  ['DXF 2000', (d) => { const n = new Doc(); n.load(readDxf(writeDxf2000(d).text)); return n; }],
]) {
  try {
    const n = round(doc);
    ok(eqj(keep(n), keep(doc)), label + ' keeps name, blend, visibility, opacity, groups', '\n' + JSON.stringify(keep(n)) + '\n' + JSON.stringify(keep(doc)));
  } catch (e) { ok(false, label, e.stack.split('\n').slice(0, 4).join(' / ')); }
}
console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
