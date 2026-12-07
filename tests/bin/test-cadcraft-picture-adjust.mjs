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
console.log(`\n${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
