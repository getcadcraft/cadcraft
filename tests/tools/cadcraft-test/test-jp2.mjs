#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-jp2.mjs (MW.1520): JPEG 2000 pictures: boxes and sizes, the decoder loader, location from the GeoJP2 box, a world
 * file and an XML grid, the affine in a drawing (units, another system), limits and broken files.
 *   python3 -I tools/cadcraft-test/make-jp2.py   (once)   then   node tools/cadcraft-test/test-jp2.mjs     Node only.
 */
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { registerHooks } from 'node:module';
import { addBox, addGeoBox, geoAt, gmlXml, worldText } from './jp2-helpers.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const APP = path.join(ROOT, 'public_html/assets/apps/cadcraft/dev');
const DATA = path.join(ROOT, 'tools/cadcraft-test/jp2-fixtures');
if (!fs.existsSync(path.join(DATA, 'color.jp2'))) { console.log('skipped: run python3 -I tools/cadcraft-test/make-jp2.py first'); process.exit(0); }
const file = (n) => new Uint8Array(fs.readFileSync(path.join(DATA, n)));
const load = (f) => import(pathToFileURL(path.join(APP, f)).href);
const manifest = JSON.parse(fs.readFileSync(path.join(APP, 'manifest.json'), 'utf8'));
registerHooks({ resolve(spec, ctx, next) { const m = spec === 'proj4' && manifest.imports?.[spec]; return m ? { url: pathToFileURL(path.join(ROOT, 'public_html', m)).href, shortCircuit: true } : next(spec, ctx); } });
const I18n = await load('i18n.js');
I18n.init({ strings: JSON.parse(fs.readFileSync(path.join(APP, 'lang/en.json'), 'utf8')) });
let pass = 0, fail = 0;
const ok = (c, name, extra) => { if (c) pass++; else { fail++; console.log('FAIL', name, extra ?? ''); } };
const near = (a, b, tol = 1e-3) => Math.abs(a - b) <= tol;

const R = await load('jp2-read.js'), D = await load('jp2-decode.js'), P = await load('jp2-place.js'), C = await load('crs.js'), Pic = await load('pictures.js'), Off = await load('pictures-offer.js');
C.setCatalog(JSON.parse(fs.readFileSync(path.join(APP, 'crs-db.json'), 'utf8')));
const wasm = pathToFileURL(path.join(ROOT, 'public_html/assets/vendor/pdfjs/6.3.289/wasm') + '/').href;
const read = async (url) => fs.readFileSync(fileURLToPath(url));

// ---- boxes and sizes
const color = file('color.jp2'), j2k = file('color.j2k'), gray = file('gray16.jp2');
for (const [b, kind, name] of [[color, 'jp2', 'jp2'], [j2k, 'j2k', 'codestream']]) {
  const i = R.readJp2(b);
  ok(i?.kind === kind && i.w === 600 && i.h === 400 && i.channels === 3 && i.depth === 8 && i.levels >= 3, name + ' header', JSON.stringify(i && { ...i, xml: 0 }));
  ok(JSON.stringify(Pic.sniffImage(b)) === '{"mime":"image/jp2","w":600,"h":400}', name + ' is sniffed');
}
ok(R.readJp2(gray)?.depth === 16 && R.readJp2(gray).channels === 1, '16-bit gray header');
ok(R.readJp2(color.subarray(0, 20)) === null && R.readJp2(new Uint8Array(64)) === null, 'a cut or foreign file is not read');
for (const e of ['jp2', 'j2k', 'jpx']) ok(Pic.PIC_TYPES[e] === 'image/jp2' && Pic.unreadPictureFormat('a.' + e) === '', e + ' is a read format');
ok(Pic.unreadPictureFormat('a.ecw') === 'ecw', 'other formats are still named');
ok(Pic.pictureInListing('C:\\x\\A.JP2', ['a.jp2']) === 'a.jp2', 'folder search finds a .jp2');
ok((await Off.folderFromFiles([{ path: 'a.j2k', read: async () => j2k }]).list()).length === 1, 'the folder offer takes .j2k');
ok(R.reductionFor(600, 400, 64e6) === 0 && R.reductionFor(12000, 9000, 64e6) === 1 && R.reductionFor(40000, 40000, 64e6) === 3, 'reduction steps');
ok(D.decodePlan({ w: 101, h: 51, levels: 2 }, 1400).w === 51 && D.decodePlan({ w: 101, h: 51, levels: 0 }, 1400) === null, 'the planned size, and no smaller copy in the file');

// ---- the decoder: WebAssembly and the plain-script build give the same pixels
const O = await load('jp2-openjpeg.js');
const at = (img, x, y) => [...img.rgb.subarray((y * img.w + x) * 3, (y * img.w + x) * 3 + 3)].join();
const WANT = ['220,30,30', '30,180,60', '40,70,210', '240,200,20'];
const quads = (img) => [[0.25, 0.25], [0.75, 0.25], [0.25, 0.75], [0.75, 0.75]].map(([x, y]) => at(img, Math.floor(img.w * x), Math.floor(img.h * y)));
for (const [label, fetchBytes] of [['wasm', read], ['no-wasm', async () => { throw new Error('none'); }]]) {
  const dec = await O.openJpeg(wasm, fetchBytes);
  for (const b of [color, j2k]) { const i = R.readJp2(b), out = dec(b, D.decodePlan(i)); ok(out.w === 600 && out.alpha === null && quads(out).join('|') === WANT.join('|'), label + ' ' + i.kind + ' pixels', quads(out).join('|')); }
  const g = dec(gray, D.decodePlan(R.readJp2(gray)));
  ok(g.w === 300 && near(g.rgb[0], 40000 / 257, 1) && g.rgb[0] === g.rgb[2], label + ' 16-bit gray to 8', g.rgb[0]);
}
// a large picture needs the module to take more memory than it starts with (the wasm file's own import letters)
D.setJp2Assets({ url: wasm, fetchBytes: read });
const huge = await D.decodeJp2(file('big.jp2'));
ok(huge.reduced?.w === 6000 && huge.reduced.h === 4500 && quads(huge).join('|') === WANT.join('|'), '12,000 x 9,000 is shown at 6,000 x 4,500', JSON.stringify(huge.reduced));
D.setJp2Assets({ url: wasm, fetchBytes: read, max: 100000 });
const small = await D.decodeJp2(color);
ok(small.reduced?.w === 300 && small.reduced.h === 200 && quads(small).join('|') === WANT.join('|'), 'over the limit: half size, said', JSON.stringify(small.reduced));
D.setJp2Assets({ url: wasm, fetchBytes: read });
const broken = color.slice(); broken.fill(0xff, color.length - 2000, color.length - 100); for (let i = 0; i < broken.length - 1; i++) if (broken[i] === 0xff && broken[i + 1] === 0x52) { broken.fill(0, i + 2, i + 8); break; }
let why = ''; try { await D.decodeJp2(broken); } catch (e) { why = e.message; }
ok(/could not be decoded|damaged/.test(why), 'a broken file says why', why);
const { Doc } = await load('doc.js');
const doc = new Doc();
const rec = Pic.addPicture(doc, 'broken.jp2', broken);
await rec.decoding;
ok(!!rec.failed && !rec.raster && (await Pic.jp2Notes(doc))[0].includes('broken.jp2'), 'a broken record keeps its reason', rec.failed);
const good = Pic.addPicture(doc, 'color.jp2', color);
await good.decoding;
ok(good.w === 600 && Pic.decodeRaster(good)?.w === 600, 'a record has its pixels');
const pdf = await Pic.pdfImage(good);
ok(pdf?.w === 600 && pdf.filter === 'FlateDecode', 'goes into a PDF as pixels');

const Plot = await load('plot.js');
doc.change('t', () => { doc.defineBlock(Pic.pictureBlock('*I1', { file: 'color.jp2', x: 0, y: 0, ux: 1, uy: 0, vx: 0, vy: 1, w: 600, h: 400 })); doc.add({ type: 'insert', layer: '0', block: '*I1', x: 0, y: 0, sx: 1, sy: 1, rot: 0 }); });
const sheet = Plot.modelSheet(doc, { area: { minX: 0, minY: 0, maxX: 600, maxY: 400 } });
ok(/data:image\/png;base64,/.test(JSON.stringify(Plot.toSvg(Plot.displayList(doc, sheet)))), 'a plot to SVG carries it as a PNG');

// ---- location
const E = 2600000, N = 1200000;
const geo = addGeoBox(color, geoAt(E, N, 0.5));
const L = P.findLocation(geo);
ok(L?.source === 'geojp2' && L.code === 2056 && L.crs && JSON.stringify(L.gt) === JSON.stringify([E, 0.5, 0, N, 0, -0.5]), 'GeoJP2 box', JSON.stringify(L));
ok(quads((await D.decodeJp2(geo))).join('|') === WANT.join('|'), 'the box does not disturb the pixels');
const point = P.findLocation(addGeoBox(color, { ...geoAt(E, N, 0.5), keys: { 1024: 1, 1025: 2, 3072: 2056 } }));
ok(point.gt[0] === E - 0.25 && point.gt[3] === N + 0.25, 'pixel-is-point is shifted half a pixel');
const mat = P.findLocation(addGeoBox(color, { matrix: [0, 0.5, 0, E, 0.5, 0, 0, N, 0, 0, 0, 0, 0, 0, 0, 1], keys: { 1024: 1, 3072: 2056 } }));
ok(mat.gt[1] === 0 && mat.gt[2] === 0.5 && mat.gt[4] === 0.5, 'a transformation matrix');
const sides = P.sidecarsFor('color.jp2', [{ name: 'color.j2w', bytes: new TextEncoder().encode(worldText(E, N, 0.5)) }, { name: 'other.j2w', bytes: new Uint8Array(1) }]);
const W = P.findLocation(color, sides);
ok(W?.source === 'world' && W.gt.every((v, i) => near(v, L.gt[i], 1e-9)) && W.crs === null, 'world file', JSON.stringify(W));
ok(P.findLocation(geo, sides).source === 'geojp2', 'the box comes before the world file');
ok(!!P.findLocation(color, { world: '1 2 3' }).error, 'a bad world file says so');
const X = P.findLocation(addBox(color, 'xml ', gmlXml(E, N, 0.5)));
ok(X?.source === 'gml' && X.code === 2056 && X.gt.every((v, i) => near(v, L.gt[i], 1e-9)), 'XML rectified grid', JSON.stringify(X));
ok(P.findLocation(color) === null, 'no location');

// ---- placing
const sys = C.crsFromEntry(C.byCode(2056));
const metres = { ...sys, local: { scale: 1, rotation: 0, from: [0, 0], to: [0, 0] } };
const mm = { ...sys, local: { scale: 0.001, rotation: 0, from: [0, 0], to: [0, 0] } };
const m = P.placeInDrawing(L, 600, 400, metres);
ok(near(m.x, E) && near(m.y, N - 200) && near(m.u[0] * 600, 300) && near(m.v[1] * 400, 200) && m.note === null, 'meters: corners within 1 mm', JSON.stringify(m));
const k = P.placeInDrawing(L, 600, 400, mm);
ok(near(k.x, E * 1000, 1) && near(k.u[0] * 600, 300000, 1e-3), 'millimeters: 1000 times', JSON.stringify(k));
const none = P.placeInDrawing(L, 600, 400, null);
ok(none.note === 'nomap' && near(none.x, E) && near(none.u[0], 0.5), 'no map position: the file\'s coordinates');
const other = { ...C.crsFromEntry(C.byCode(32632)), local: { scale: 1, rotation: 0, from: [0, 0], to: [0, 0] } };
const o = P.placeInDrawing(L, 600, 400, other);
const to = C.transformer(C.defFor(sys), C.defFor(other));
const [e0, n0] = to(E, N - 200), [e1, n1] = to(E + 300, N - 200);
ok(o.note === 'converted' && near(o.x, e0) && near(o.y, n0) && near(o.u[0] * 600, e1 - e0) && near(o.u[1] * 600, n1 - n0), 'another system: converted corners', JSON.stringify(o));
const f = P.picFields(o);
ok(near(Math.atan2(n1 - n0, e1 - e0), f.rot, 1e-9) && f.uy === 0 && f.vy > 0, 'the turn is kept', JSON.stringify(f));
ok(P.placeInDrawing({ gt: [E, 0.5, 0.2, N, 0, -0.5], crs: sys, code: 2056 }, 600, 400, metres).error === 'shear', 'shear is refused');
ok(P.placeInDrawing({ gt: [E, 0.5, 0, N, 0, -0.5], crs: null, code: 999999 }, 600, 400, metres).error === 'systems', 'an unknown system is refused');
const tr = P.picFields(P.placeInDrawing({ gt: [0, 0, 1, 0, 1, 0], crs: null, code: null }, 4, 4, null));
ok(tr.vy !== 0, 'a mirrored grid keeps its sides', JSON.stringify(tr));
console.log(`test-jp2: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
