#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/** test-cadcraft-picture-adjust.mjs — MW.87 picture adjustments (picture-adjust.js, IMAGEADJUST's model step, DWG / DXF). Node, no browser.
 *   node bin/test-cadcraft-picture-adjust.mjs [--build dev] */
import path from 'node:path';
import fs from 'node:fs';
import zlib from 'node:zlib';
import { fileURLToPath, pathToFileURL } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2), bi = args.indexOf('--build');
const APP = path.join(ROOT, 'public_html/assets/apps/cadcraft', bi >= 0 ? args[bi + 1] : 'dev');
const load = (f) => import(pathToFileURL(path.join(APP, f)).href);
(await load('i18n.js')).init({ strings: JSON.parse(fs.readFileSync(path.join(APP, 'lang/en.json'), 'utf8')) });
const { Doc } = await load('doc.js'); const A = await load('picture-adjust.js'); const Pc = await load('pictures.js');
const Pcmd = await load('pictures-cmd.js'); const { saveDwg } = await load('dwg-save.js'); const { readDwg } = await load('dwg/read.js');
const { importDwg } = await load('dwg-import.js'); const { writeDxf2000 } = await load('dxf2000.js'); const { readDxf } = await load('dxf.js');
const Walk = await load('walk.js');
let pass = 0, fail = 0;
const ok = (c, n, x = '') => { if (c) pass++; else { fail++; console.log('  FAIL ' + n + (x ? ' — ' + x : '')); } };
const eq = (a, b) => JSON.stringify(a) === JSON.stringify(b);

// a 2×2 PNG made here
const crc = (b) => { let c, t = []; for (let n = 0; n < 256; n++) { c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } let r = ~0; for (const x of b) r = t[(r ^ x) & 255] ^ (r >>> 8); return (~r) >>> 0; };
const chunk = (ty, d) => { const b = Buffer.concat([Buffer.from(ty), d]), o = Buffer.alloc(12 + d.length); o.writeUInt32BE(d.length, 0); b.copy(o, 4); o.writeUInt32BE(crc(b), 8 + d.length); return o; };
const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(2, 0); ihdr.writeUInt32BE(2, 4); ihdr[8] = 8; ihdr[9] = 2;
const png = new Uint8Array(Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(Buffer.from([0, 20, 40, 60, 80, 20, 20, 0, 30, 90, 200, 50, 70, 10, 10, 10]))), chunk('IEND', Buffer.alloc(0))]));

console.log('picture-adjust.js');
ok(eq(A.adjustOf({}), { brightness: 50, contrast: 50, fade: 0, saturation: 100, hue: 0 }), 'neutral defaults');
ok(A.isNeutral({}) && !A.isNeutral({ hue: 5 }), 'isNeutral');
let id = true; for (let r = 0; r < 256; r += 17) for (let g = 0; g < 256; g += 17) for (let b = 0; b < 256; b += 17) { const o = A.colourFn({})(r, g, b); if (o[0] !== r || o[1] !== g || o[2] !== b) id = false; }
ok(id, 'neutral = identity');
const f = (p, c) => A.colourFn(p)(...c);
ok(eq(f({ saturation: 0 }, [200, 40, 40]).map((v, i, a) => v === a[0]), [true, true, true]), 'saturation 0 is grey');
ok(eq(f({ brightness: 100 }, [10, 10, 10]), [138, 138, 138]) && eq(f({ brightness: 0 }, [200, 200, 200]), [72, 72, 72]), 'brightness ends');
ok(eq(f({ contrast: 0 }, [10, 200, 90]), [128, 128, 128]) && f({ contrast: 100 }, [100, 100, 100])[0] === 16, 'contrast ends');
const h180 = f({ hue: 180 }, [200, 40, 40]); ok(h180[0] < 40 && h180[1] > 80, 'hue 180 turns red towards cyan', h180.join());
ok(eq(f({ hue: 360 > 180 ? 0 : 0 }, [1, 2, 3]), [1, 2, 3]), 'hue 0 unchanged');
ok(A.checkValue('brightness', 101) === null && A.checkValue('hue', -181) === null && A.checkValue('saturation', 200) === 200 && A.checkValue('fade', NaN) === null, 'out of range refused');
ok(eq(A.withAdjust({ file: 'a', hue: 30 }, { hue: 0, fade: 20 }), { file: 'a', fade: 20 }), 'reset removes the key; old pics stay as they were');
const px = new Uint8ClampedArray([200, 40, 40, 255, 10, 200, 90, 128]); A.adjustPixels(px, { hue: 70, saturation: 150, contrast: 65, brightness: 40 });
const e1 = f({ hue: 70, saturation: 150, contrast: 65, brightness: 40 }, [200, 40, 40]), e2 = f({ hue: 70, saturation: 150, contrast: 65, brightness: 40 }, [10, 200, 90]);
ok([0, 1, 2].every((i) => Math.abs(px[i] - e1[i]) <= 2 && Math.abs(px[4 + i] - e2[i]) <= 2) && px[3] === 255 && px[7] === 128, 'pixel path = colour function within 2 levels; alpha kept');

console.log('adjustPictures, walk, DWG and DXF');
const mk = () => { const d = new Doc(); const rec = Pc.addPicture(d, 'p.png', png); let ids = []; const mkRef = (name, x) => { d.change('T', () => { d.defineBlock(Pc.pictureBlock(name, { file: rec.name, x: 0, y: 0, ux: 5, uy: 0, vx: 0, vy: 5, w: rec.w, h: rec.h })); ids.push(d.add({ type: 'insert', layer: '0', color: null, block: name, x, y: 0, sx: 1, sy: 1, rot: 0 })); }); return ids[ids.length - 1]; }; return { d, a: mkRef('*I1', 0), b: mkRef('*I2', 100) }; };
const { d, a, b } = mk();
const outOf = (doc, e) => { const got = []; Walk.walk(doc, [e], { picture: (p) => got.push(p), stroke() {}, fill() {}, text() {}, pdf() {}, hatch() {}, infinite() {} }); return got; };
const ref = (id) => d.get(id.id ?? id);
ok(Pcmd.adjustPictures(d, [ref(a), ref(b)], { brightness: 70, saturation: 0 }) === 2, 'two pictures adjusted together');
let pa = Pc.pictureFrame(d.blocks.get(ref(a).block)).pic;
ok(pa.brightness === 70 && pa.saturation === 0 && pa.contrast === undefined && pa.hue === undefined, 'only the changed keys are kept', JSON.stringify(pa));
let o = outOf(d, ref(a)); ok(o.length === 1 && o[0].adj && o[0].adj.brightness === 70 && o[0].adj.saturation === 0, 'the draw list carries adj', JSON.stringify(o[0]?.adj));
d.undo(); pa = Pc.pictureFrame(d.blocks.get(ref(a).block)).pic;
ok(pa.brightness === undefined, 'one undo returns both (one step)'); ok(Pc.pictureFrame(d.blocks.get(ref(b).block)).pic.brightness === undefined, 'second picture too');
Pcmd.adjustPictures(d, [ref(a)], { brightness: 70, contrast: 30, fade: 25, saturation: 40, hue: -90 });
Pcmd.adjustPictures(d, [ref(a)], { contrast: 50 });
pa = Pc.pictureFrame(d.blocks.get(ref(a).block)).pic; ok(!('contrast' in pa) && pa.hue === -90, 'reset one row puts only that row back');
Pcmd.adjustPictures(d, [ref(a)], { brightness: 70, contrast: 30, fade: 25, saturation: 40, hue: -90 });
// DWG round trip
const back = (doc) => { const nd = new Doc(); nd.load(importDwg(readDwg(saveDwg(doc, { version: '2018' }).bytes), { versionTag: 'x' })); return nd; };
const nd = back(d); const picsOf = (doc) => [...doc.blocks.values()].map(Pc.pictureFrame).filter(Boolean).map((x) => x.pic);
const ps = picsOf(nd).filter((x) => x.hue !== undefined || x.brightness !== undefined);
ok(ps.length === 1 && ps[0].brightness === 70 && ps[0].contrast === 30 && ps[0].fade === 25 && ps[0].saturation === 40 && ps[0].hue === -90, 'DWG round trip keeps all five', JSON.stringify(picsOf(nd)));
ok(picsOf(nd).filter((x) => x.brightness === undefined && x.contrast === undefined && x.saturation === undefined && x.hue === undefined).length === 1, 'the plain picture reads back neutral');
const old = mk(); const oldBack = picsOf(back(old.d)); ok(oldBack.every((x) => x.brightness === undefined && x.contrast === undefined && x.hue === undefined && x.saturation === undefined), 'a drawing with no adjustments is unchanged on a round trip');
// DXF: the writer keeps a picture only as its frame (no IMAGE object, 0.5 WL.14), so there is nothing to round-trip yet (MW.87 row says so)
console.log('sheet viewports');
const V = await load('viewport-adjust.js'); const Pl = await load('plot.js'); const { readDxf: rdxf, writeDxf } = await load('dxf.js');
ok(V.cleanAdj({}) === null && V.cleanAdj({ fade: 0, saturation: 100 }) === null && V.cleanAdj({ fade: 200, hue: 'x' }) === null, 'neutral or out of range = no adj');
const id2 = V.paintFn({}, '#ffffff'); ok(['#000000', '#123456', '#ffffff'].every((c) => id2(c) === c), 'neutral = identity');
ok(V.paintFn({ fade: 100 }, '#f3f6f8')('#000000') === '#f3f6f8' && V.paintFn({ fade: 60 }, '#ffffff')('#000000') === '#999999', 'fade blends toward the paper colour');
ok(V.paintFn({ fade: 60, saturation: 0 }, '#ffffff')('#ff0000') === '#afafaf', 'saturation 0 then fade', V.paintFn({ fade: 60, saturation: 0 }, '#ffffff')('#ff0000'));
const pic = { alpha: 0.8, adj: { brightness: 70, contrast: 50, fade: 20, saturation: 100, hue: 0 } };
const through = V.pictureThrough(pic, { saturation: 0, fade: 50 });
const want = A.colourFn({ saturation: 0 })(...A.colourFn({ brightness: 70 })(200, 40, 40));
ok(Math.abs(through.alpha - 0.4) < 1e-12 && eq(A.colourFn(through.adj)(200, 40, 40), want), 'a picture inside: its own values, then the viewport\'s; fade multiplies');
const px2 = new Uint8ClampedArray([200, 40, 40, 255]); A.adjustPixels(px2, through.adj); ok([0, 1, 2].every((i) => Math.abs(px2[i] - want[i]) <= 2), 'pixel path of the combination');
ok(!A.colourNeutral({ then: { saturation: 0 } }) && A.adjustKey(through.adj) !== A.adjustKey({ ...through.adj, then: undefined }), 'the combination has its own cache key');
const sheetDoc = () => {
  const d = new Doc();
  d.change('T', () => { d.add({ type: 'line', layer: '0', color: 1, x1: 0, y1: 0, x2: 100, y2: 50 }); d.add({ type: 'hatch', layer: '0', color: 3, solid: true, loops: [[0, 0, 10, 0, 10, 10, 0, 10, 0, 0]] }); d.add({ type: 'text', layer: '0', color: 5, x: 5, y: 20, h: 5, rot: 0, s: 'HELLO' }); });
  d.load({ entities: [...d.model.values()], layers: [...d.layers.values()], layouts: [{ name: 'L1', paper: { unit: 'mm', key: 'iso-a4', x0: 0, y0: 0, w: 297, h: 210 }, entities: [
    { type: 'viewport', layer: '0', x: 70, y: 100, w: 100, h: 80, cx: 50, cy: 25, s: 0.5 }, { type: 'viewport', layer: '0', x: 200, y: 100, w: 100, h: 80, cx: 50, cy: 25, s: 0.5 },
    { type: 'line', layer: '0', color: 1, x1: 10, y1: 10, x2: 280, y2: 10 }] }] });
  d.setSpace('L1');
  return d;
};
let sd; try { sd = sheetDoc(); } catch (err) { ok(false, 'a sheet to test with', err.message); }
if (sd) {
  const vps = () => [...sd.layouts[0].entities.values()].filter((e) => e.type === 'viewport');
  const coloursOf = () => { const l = Pl.displayList(sd, Pl.layoutSheet(sd, sd.layouts[0]), { mono: false }); return l.views.map((v) => ({ s: v.strokes.map((x) => x.color).sort(), f: v.fills.map((x) => x.color), t: v.texts.map((x) => x.color) })); };
  const before = coloursOf(), u = sd.undoStack.length;
  ok(vps().length === 2 && before.length === 3, 'two viewports and the sheet', JSON.stringify(before.length));
  ok(V.adjustViewports(sd, [vps()[0]], { fade: 60, saturation: 0 }) === 1 && sd.undoStack.length === u + 1, 'adjustViewports: one undo step');
  ok(eq(vps()[0].adj, { fade: 60, saturation: 0 }) && vps()[1].adj === undefined, 'only the changed values are kept, on that viewport');
  const after = coloursOf();
  const grey = (c) => /^#(..)\1\1$/.test(c);
  ok(after[0].s.every(grey) && after[0].f.every(grey) && after[0].t.every(grey) && !eq(after[0], before[0]), 'plot: lines, fills and text of that viewport are pale grey', JSON.stringify(after[0]));
  ok(eq(after[1], before[1]) && eq(after[2], before[2]), 'plot: the other viewport and the sheet\'s own objects do not change');
  V.adjustViewports(sd, [vps()[0]], { fade: 60 }); ok(sd.undoStack.length === u + 1, 'no change = no undo step');
  V.adjustViewports(sd, vps(), { hue: 45, brightness: 70, contrast: 30 });
  const all5 = { brightness: 70, contrast: 30, fade: 60, saturation: 0, hue: 45 };
  const fmt = [['DWG', (doc) => { const n = new Doc(); n.load(importDwg(readDwg(saveDwg(doc, { version: '2018' }).bytes), { versionTag: 'x' })); return n; }],
    ['DXF 2000', (doc) => { const n = new Doc(); n.load(rdxf(writeDxf2000(doc).text)); return n; }],
    ['DXF R12', (doc) => { const n = new Doc(); n.load(rdxf(writeDxf(doc).text)); return n; }]];
  for (const [label, trip] of fmt) {
    try {
      const got = [...trip(sd).layouts[0].entities.values()].filter((e) => e.type === 'viewport').map((e) => e.adj);
      ok(got.length === 2 && ['brightness', 'contrast', 'fade', 'saturation', 'hue'].every((k) => got[0][k] === all5[k]) && eq(got[1], { brightness: 70, contrast: 30, hue: 45 }), label + ' round trip keeps the viewport\'s values', JSON.stringify(got));
    } catch (err) { ok(false, label + ' round trip', err.stack.split('\n').slice(0, 4).join(' | ')); }
  }
  V.adjustViewports(sd, vps(), { brightness: 50, contrast: 50, fade: 0, saturation: 100, hue: 0 });
  ok(vps().every((v) => !('adj' in v)) && eq(coloursOf(), before), 'Reset all leaves no adj and the plot colours as before');
  const plain = [...fmt[0][1](sd).layouts[0].entities.values()].filter((e) => e.type === 'viewport'); ok(plain.every((v) => v.adj === undefined), 'a sheet with nothing adjusted reads back unchanged');
}
console.log(`\n${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
