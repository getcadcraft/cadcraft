#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-cadcraft-ole-images.mjs — CadCraft: embedded OLE objects of a DWG and a drawing's raster pictures, on every output
 * (/suggest #2174). Node, no browser.
 *
 *   node bin/test-cadcraft-ole-images.mjs [--build dev|x.y] [--keep <folder for the PDF, SVG and their rasters>]
 *
 * The OLE position header is tested with the four corners published for a DXF another program wrote (its groups 10 / 11).
 * BMP, GIF and TIFF files are made by ImageMagick, an encoder that is not ours; the PDF is rasterized by poppler and the
 * SVG by librsvg (each part is skipped, and says so, when its tool is missing). The WMF, EMF and OLE data are built here
 * from the public format specifications: no DWG with an OLE object made by another program has been available.
 */
import path from 'node:path';
import fs from 'node:fs';
import os from 'node:os';
import { execFileSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
const APP = path.join(ROOT, 'public_html/assets/apps/cadcraft', opt('--build', 'dev'));
const load = (f) => import(pathToFileURL(path.join(APP, f)).href);
const I18n = await load('i18n.js');
I18n.init({ strings: JSON.parse(fs.readFileSync(path.join(APP, 'lang/en.json'), 'utf8')) });
const { Doc } = await load('doc.js');
const Ole = await load('ole.js');
const Pc = await load('pictures.js');
const Pl = await load('plot.js');
const { importDwg } = await load('dwg-import.js');
const { saveDwg } = await load('dwg-save.js');
const { readDwg } = await load('dwg/read.js');
const { writeDwg } = await load('dwg/write.js');
const { readDxf } = await load('dxf.js');
const { writeDxf2000 } = await load('dxf2000.js');
const { writeCfb } = await import(pathToFileURL(path.join(ROOT, 'tools/fixtures/cfb.mjs')).href);
Pl.setPdfFont(async () => new Uint8Array(fs.readFileSync(path.join(ROOT, 'public_html/assets/vendor/liberation-sans/current/LiberationSans-Regular.ttf'))));

let pass = 0, fail = 0;
const ok = (c, name, extra = '') => { if (c) pass++; else { fail++; console.log('  FAIL ' + name + (extra ? ' — ' + extra : '')); } };
const section = async (name, fn) => { console.log('\n' + name); try { await fn(); } catch (err) { fail++; console.log('  FAIL threw: ' + (err.stack || err).toString().split('\n').slice(0, 3).join(' | ')); } };
const near = (a, b, e = 1e-6) => Math.abs(a - b) <= e;
const tmp = opt('--keep', null) || fs.mkdtempSync(path.join(os.tmpdir(), 'cc-ole-'));
fs.mkdirSync(tmp, { recursive: true });
const has = (t) => { try { execFileSync('which', [t], { stdio: 'ignore' }); return true; } catch { return false; } };
const same = (a, b) => a.length === b.length && a.every((v, i) => v === b[i]);
const cat = (...l) => { const o = new Uint8Array(l.reduce((s, x) => s + x.length, 0)); let at = 0; for (const x of l) { o.set(x, at); at += x.length; } return o; };
const le = (...pairs) => { const o = []; for (const [v, n] of pairs) for (let i = 0; i < n; i++) o.push((v >>> (8 * i)) & 255); return Uint8Array.from(o); };

/** A 24-bit DIB, w × h, `px(x, y)` (y down) → [r, g, b]. */
function dib(w, h, px) {
  const stride = Math.ceil(w * 3 / 4) * 4, o = new Uint8Array(40 + stride * h), dv = new DataView(o.buffer);
  dv.setUint32(0, 40, true); dv.setInt32(4, w, true); dv.setInt32(8, h, true); dv.setUint16(12, 1, true); dv.setUint16(14, 24, true); dv.setUint32(20, stride * h, true);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const [r, g, b] = px(x, y), at = 40 + (h - 1 - y) * stride + x * 3; o[at] = b; o[at + 1] = g; o[at + 2] = r; }
  return o;
}
// four plain quarters: top-left red, top-right green, bottom-left blue, bottom-right black
const QUAD = (w, h) => (x, y) => (y < h / 2 ? (x < w / 2 ? [255, 0, 0] : [0, 255, 0]) : (x < w / 2 ? [0, 0, 255] : [0, 0, 0]));
const quadDib = dib(8, 8, QUAD(8, 8));
const presStream = (fmt, body) => cat(le([0xffffffff, 4], [fmt, 4], [4, 4], [1, 4], [0xffffffff, 4], [2, 4], [0, 4], [100, 4], [100, 4], [body.length, 4]), body);
const cfbWith = (name, data) => writeCfb([{ path: name, data }]);
/** The data of an OLE2FRAME: 80 55, the four corners (UL, UR, LR, LL), padding to 128, the compound file. */
function frameData(corners, cfb = cfbWith('\x02OlePres000', presStream(8, quadDib))) {
  const head = new Uint8Array(128), dv = new DataView(head.buffer);
  head[0] = 0x80; head[1] = 0x55;
  corners.forEach(([x, y], i) => { dv.setFloat64(2 + 24 * i, x, true); dv.setFloat64(10 + 24 * i, y, true); });
  return cat(head, cfb);
}
const box = (x, y, w, h) => [[x, y + h], [x + w, y + h], [x + w, y], [x, y]];
const b64 = (u) => Buffer.from(u).toString('base64');
const oleInsertsOf = (doc, ents = doc.all()) => ents.filter((e) => e.type === 'insert' && Ole.oleFrame(doc.blocks.get(e.block)));
/** The OLE2FRAMEs of a DWG: [{ space (block name), layer, data, corners }]. */
const oleOf = (bytes) => readDwg(bytes).blocks.flatMap((b) => b.entities.filter((e) => e.type === 'OLE2FRAME').map((e) => { const d = Ole.fromB64(e.data); return { space: b.name, layer: e.layer, flags: e.flags, mode: e.mode, data: d, corners: Ole.oleCorners(d) }; }));
const load2 = (model) => { const d = new Doc(); d.load(importDwg(model, { versionTag: 'x' })); return d; };
const worldCorners = (doc, ins) => doc.blocks.get(ins.block).entities.find((e) => e.ole).pts.map((p) => { const c = Math.cos(ins.rot || 0), s = Math.sin(ins.rot || 0), x = p.x * (ins.sx ?? 1), y = p.y * (ins.sy ?? 1); return [ins.x + c * x - s * y, ins.y + s * x + c * y]; });

await section('The OLE2FRAME position header', () => {
  // the corners published for a DXF the other program wrote, whose group 10 is (17.20987461443136, 14.8413702134881), 11 (18.14878881972419, 14.46577988633638)
  const pub = Uint8Array.from(Buffer.from('80554a3ebd57ba35314016859d13c8ae2d400000000000000000d2b92a061726324016859d13c8ae2d400000000000000000d2b92a061726324011e685b37aee2c4000000000000000004a3ebd57ba35314011e685b37aee2c400000000000000000', 'hex'));
  const c = Ole.oleCorners(pub);
  ok(c && near(c[0].x, 17.20987461443136, 1e-12) && near(c[0].y, 14.8413702134881, 1e-12) && near(c[2].x, 18.14878881972419, 1e-12) && near(c[2].y, 14.46577988633638, 1e-12), 'published bytes: corners 1 and 3 are the DXF\'s groups 10 and 11', JSON.stringify(c));
  ok(Ole.oleWithCorners(pub, c) === pub, 'unmoved corners give the very same bytes back');
  const bad = pub.slice(); bad[1] = 0x56;
  ok(Ole.oleCorners(bad) === null && Ole.oleCorners(pub.slice(0, 97)) === null, 'another first two bytes, or data cut short: no position');
  ok(Ole.oleCorners(frameData([[0, 1], [1, 1], [5, 0], [0, 0]])) === null, 'four points that are not a parallelogram: no position');
  ok(Ole.oleCorners(frameData([[0, 0], [0, 0], [0, 0], [0, 0]])) === null && Ole.oleCorners(frameData([[0, NaN], [1, NaN], [1, 0], [0, 0]])) === null, 'no area, or not a number: no position');
  ok(Ole.oleCorners(cfbWith('x', new Uint8Array(4))) === null, 'a bare compound file has no position (it is not made up as 0,0)');
});

await section('A DWG\'s OLE objects: placed in their own space, shown, written back where they now are', () => {
  const inModel = frameData(box(100, 50, 40, 20)), turned = frameData([[200, 60], [200, 100], [220, 100], [220, 60]]);
  const inBlock = frameData(box(1, 1, 4, 3)), onSheet = frameData(box(10, 10, 60, 40)), unread = cfbWith('\x02OlePres000', presStream(8, quadDib));
  const ole = (handle, data, layer = '0') => ({ type: 'OLE2FRAME', handle, layer, flags: 2, mode: 0, data: b64(data) });
  for (const v of ['AC1015', 'AC1032']) {
    // a source DWG written by the library: model, a block, a sheet; one object whose data says nothing about its place
    const bytes = writeDwg({ header: {}, tables: { layers: [{ name: '0' }, { name: 'Furn' }] }, blocks: [
      { name: '*Model_Space', entities: [ole('A1', inModel), ole('A2', turned, 'Furn'), ole('A3', unread), { type: 'INSERT', handle: 'A5', layer: '0', blockName: 'LOGO', name: 'LOGO', block: 'LOGO', insert: { x: 500, y: 0, z: 0 }, scale: { x: 1, y: 1, z: 1 }, rotation: 0 }] },
      { name: '*Paper_Space', record: 'P1', entities: [ole('A6', onSheet)] },
      { name: 'LOGO', entities: [ole('A4', inBlock), { type: 'LINE', handle: 'A7', layer: '0', start: { x: 0, y: 0, z: 0 }, end: { x: 9, y: 9, z: 0 } }] },
    ], layouts: [{ name: 'Model', tabOrder: 0 }, { name: 'Sheet 1', tabOrder: 1, block: 'P1', limits: { min: { x: 0, y: 0 }, max: { x: 297, y: 210 } } }] }, { version: v }).bytes;
    const drawing = importDwg(readDwg(bytes), { versionTag: v });
    const doc = new Doc(); doc.load(drawing);
    const ins = oleInsertsOf(doc);
    ok(ins.length === 2 && doc.ole.length === 1, v + ': two model objects are placed, the one without a position is kept apart', ins.length + ' / ' + doc.ole.length);
    ok(drawing.report.notes.some((n) => /3|4/.test(n) && /OLE objects shown/.test(n)) && drawing.report.notes.some((n) => /could not read where/.test(n)), v + ': the report says both', drawing.report.notes.join(' | '));
    const a = ins.find((e) => near(worldCorners(doc, e)[0][0], 100)), r = ins.find((e) => e !== a);
    ok(a && JSON.stringify(worldCorners(doc, a)) === JSON.stringify([[100, 50], [140, 50], [140, 70], [100, 70]]), v + ': at its own corners', a && JSON.stringify(worldCorners(doc, a)));
    const rf = r && doc.blocks.get(r.block).entities.find((e) => e.ole).pic;
    ok(rf && near(rf.ux, 0) && near(rf.uy, 40 / 8) && near(rf.vx, -20 / 8) && near(rf.vy, 0), v + ': a turned frame stays turned (not its bounding box)', JSON.stringify(rf));
    const logo = doc.blocks.get('LOGO');
    ok(logo.entities.filter((e) => e.type === 'insert' && Ole.oleFrame(doc.blocks.get(e.block))).length === 1 && doc.layouts[0] && [...doc.layouts[0].entities.values()].filter((e) => e.type === 'insert' && Ole.oleFrame(doc.blocks.get(e.block))).length === 1, v + ': the block\'s object is in the block, the sheet\'s on the sheet');
    const list = Pl.displayList(doc, { w: 0, h: 0, views: [{ clip: null, m: null, entities: doc.model.values() }] });
    ok(list.views[0].pictures.length === 3, v + ': three pictures reach the plot (two in model space, one through the block)', String(list.views[0].pictures.length));
    ok(!list.views[0].texts.some((t) => /OLE/.test(t.e.s)), v + ': no label is printed over a picture', list.views[0].texts.map((t) => t.e.s).join());

    // unchanged save: every object once, in its own space, byte for byte
    let out = oleOf(saveDwg(doc, { version: '2018' }).bytes);
    const where = (list2, d) => list2.filter((o) => same(o.data, d)).map((o) => o.space);
    ok(out.length === 5 - 0 && same(where(out, inModel), ['*Model_Space']) && same(where(out, turned), ['*Model_Space']) && same(where(out, unread), ['*Model_Space']) && same(where(out, inBlock), ['LOGO']) && same(where(out, onSheet), ['*Paper_Space']), v + ': saved unchanged: each once, where it was, the same bytes', out.map((o) => o.space).join());
    ok(out.find((o) => same(o.data, turned)).layer === 'Furn' && out.every((o) => o.flags === 2), v + ': layer and flags kept');
    ok(!readDwg(saveDwg(doc, { version: '2018' }).bytes).blocks.some((b) => /^\*O\d/.test(b.name)), v + ': the helper frame blocks are not written');

    // move, copy, delete
    doc.change('MOVE', () => doc.update(a.id, { ...a, x: 1000, y: 10 }));
    doc.change('COPY', () => doc.add({ type: 'insert', layer: '0', block: a.block, x: 2000, y: 0, sx: 2, sy: 2, rot: 0 }));
    doc.change('ERASE', () => doc.remove(r.id));
    out = oleOf(saveDwg(doc, { version: '2018' }).bytes).filter((o) => o.space === '*Model_Space' && o.corners);
    const uls = out.map((o) => Math.round(o.corners[0].x) + ',' + Math.round(o.corners[0].y)).sort();
    ok(out.length === 2 && uls.join(' ') === '1100,80 2200,140', v + ': the moved one is written at its new place, the copy twice as big at its own, the erased one not at all', uls.join(' '));
    ok(out.every((o) => same(o.data.subarray(98), inModel.subarray(98))), v + ': the object itself is untouched past the corners');
    const again = load2(readDwg(saveDwg(doc, { version: '2018' }).bytes));
    ok(oleInsertsOf(again).length === 2, v + ': and read again they are where they were put', String(oleInsertsOf(again).length));

    // DXF 2000 carries the same data, corners moved
    const dx = readDxf(writeDxf2000(doc).text);
    const dxDoc = new Doc(); dxDoc.load(dx);
    ok(oleInsertsOf(dxDoc).some((e) => near(worldCorners(dxDoc, e)[3][0], 1100)), v + ': DXF 2000 out and in keeps the moved place', JSON.stringify(oleInsertsOf(dxDoc).map((e) => worldCorners(dxDoc, e)[3])));

    // pasted into another drawing: its preview is rebuilt from its own data
    const other = new Doc();
    other.change('PASTE', () => { other.defineBlock(structuredClone(doc.blocks.get(a.block))); other.add({ type: 'insert', layer: '0', block: a.block, x: 0, y: 0, sx: 1, sy: 1, rot: 0 }); });
    ok(Pl.displayList(other, { w: 0, h: 0, views: [{ clip: null, m: null, entities: other.model.values() }] }).views[0].pictures.length === 1 && other.pictures?.size === 1, v + ': a copy in another drawing still shows its picture');
  }
});

await section('The picture an object cached: metafiles that only wrap a bitmap', () => {
  const wmfRec = (fn, params) => cat(le([(6 + params.length) / 2, 4], [fn, 2]), params);
  const wmf = (...recs) => cat(le([1, 2], [9, 2], [0x300, 2], [0, 4], [0, 2], [0, 4], [0, 2]), ...recs, wmfRec(0, new Uint8Array(0)));
  const stretch = wmfRec(0x0f43, cat(le([0xcc0020, 4], [0, 2], [8, 2], [8, 2], [0, 2], [0, 2], [8, 2], [8, 2], [0, 2], [0, 2]), quadDib));
  const blt = wmfRec(0x0b41, cat(le([0xcc0020, 4], [8, 2], [8, 2], [0, 2], [0, 2], [8, 2], [8, 2], [0, 2], [0, 2]), quadDib));
  const line = wmfRec(0x0213, le([5, 2], [5, 2]));
  const px = (r) => r && Pc.decodeBmp(r.bytes);
  const right = (img) => img && img.w === 8 && same([...img.rgb.subarray(0, 3)], [255, 0, 0]) && same([...img.rgb.subarray(21, 24)], [0, 255, 0]) && same([...img.rgb.subarray(8 * 7 * 3, 8 * 7 * 3 + 3)], [0, 0, 255]);
  ok(right(px(Ole.metafileBitmap(wmf(stretch)))), 'WMF META_STRETCHDIB → its bitmap');
  ok(right(px(Ole.metafileBitmap(cat(le([0x9ac6cdd7, 4]), new Uint8Array(18), wmf(blt))))), 'placeable WMF, META_DIBSTRETCHBLT → its bitmap');
  ok(Ole.metafileBitmap(wmf(line, stretch)) === null && Ole.metafileBitmap(wmf(stretch, stretch)) === null && Ole.metafileBitmap(wmf()) === null, 'a metafile that also draws, has several bitmaps or none: not shown as one of them');
  ok(Ole.metafileBitmap(wmf(stretch).slice(0, 100)) === null, 'a cut-off metafile: null');
  const emr = (type, body) => cat(le([type, 4], [8 + body.length, 4]), body);
  const hdr = (() => { const b = new Uint8Array(80); new DataView(b.buffer).setUint32(32, 0x464d4520, true); return emr(1, b); })();
  const sdib = emr(81, cat(new Uint8Array(16 + 24), le([80, 4], [40, 4], [120, 4], [quadDib.length - 40, 4], [0, 4], [0xcc0020, 4], [8, 4], [8, 4]), quadDib));
  const emf = (...r) => cat(hdr, ...r, emr(14, new Uint8Array(12)));
  ok(right(px(Ole.metafileBitmap(emf(sdib)))), 'EMF EMR_STRETCHDIBITS → its bitmap', JSON.stringify(Ole.metafileBitmap(emf(sdib))?.w));
  ok(Ole.metafileBitmap(emf(emr(43, new Uint8Array(16)), sdib)) === null, 'EMF with a rectangle of its own: not shown as its bitmap');
  for (const [fmt, body, name] of [[3, wmf(stretch), 'WMF'], [14, emf(sdib), 'EMF'], [8, quadDib, 'DIB']]) ok(Ole.olePreview(cfbWith('\x02OlePres000', presStream(fmt, body)))?.w === 8, 'presentation stream, ' + name);
  ok(Ole.olePreview(cfbWith('CONTENTS', quadDib))?.mime === 'image/bmp', 'a static bitmap object\'s CONTENTS stream');
  // FX.613: a metafile that is a stream of its own (a pasted "Picture"), or follows a 4-byte length (Ole10Native), not only one inside a presentation stream
  ok(Ole.olePreview(cfbWith('CONTENTS', wmf(stretch)))?.w === 8, 'a raw WMF in a stream of its own');
  ok(Ole.olePreview(cfbWith('\x01Ole10Native', cat(le([wmf(stretch).length, 4]), wmf(stretch))))?.w === 8, 'a raw WMF after a 4-byte length');
  ok(Ole.olePreview(cfbWith('CONTENTS', wmf(line, stretch))) === null, 'a raw WMF that also draws is still not shown as its bitmap');
});

const magick = has('convert');
const files = {};
await section('BMP, GIF and TIFF pictures (made by ImageMagick) decode to the pixels given', async () => {
  if (!magick) { console.log('  skipped: ImageMagick is not installed'); return; }
  const W = 33, H = 21, ppm = path.join(tmp, 'src.ppm');
  const src = new Uint8Array(W * H * 3);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) src.set(QUAD(W, H)(x, y), (y * W + x) * 3);
  fs.writeFileSync(ppm, cat(new TextEncoder().encode(`P6\n${W} ${H}\n255\n`), src));
  const make = (name, extra) => { const f = path.join(tmp, name.replace(/[^a-z0-9.]/gi, '_')); execFileSync('convert', [ppm, ...extra, (name.startsWith('bmp3') ? 'BMP3:' : '') + f]); return new Uint8Array(fs.readFileSync(f)); };
  const cases = { 'bmp3-24.bmp': ['-type', 'TrueColor'], 'bmp3-palette.bmp': ['-type', 'Palette'], 'bmp3-rle.bmp': ['-type', 'Palette', '-compress', 'RLE'], 'a.bmp': [], 'a.gif': [], 'interlaced.gif': ['-interlace', 'GIF'], 'a.tif': ['-compress', 'LZW'], 'raw.tif': ['-compress', 'None'] };
  for (const [name, extra] of Object.entries(cases)) {
    const bytes = make(name, extra), s = Pc.sniffImage(bytes);
    const img = s && Pc.decodeRaster({ mime: s.mime, bytes });
    ok(s?.w === W && img && same([...img.rgb], [...src]), name + ': ' + (s?.mime || 'not recognized'));
    files[name] = bytes;
  }
  const noise = path.join(tmp, 'noise.ppm'), n = new Uint8Array(200 * 150 * 3);
  let r = 7; for (let i = 0; i < n.length; i++) { r = (r * 1103515245 + 12345) >>> 0; n[i] = r >>> 24; }
  fs.writeFileSync(noise, cat(new TextEncoder().encode('P6\n200 150\n255\n'), n));
  execFileSync('convert', [noise, '-colors', '256', path.join(tmp, 'noise.gif')]);
  execFileSync('convert', [path.join(tmp, 'noise.gif'), '-depth', '8', path.join(tmp, 'noise.out.ppm')]);
  const g = Pc.decodeGif(new Uint8Array(fs.readFileSync(path.join(tmp, 'noise.gif')))), want = new Uint8Array(fs.readFileSync(path.join(tmp, 'noise.out.ppm'))).slice(-n.length);
  ok(g && same([...g.rgb], [...want]), 'a 200 × 150 noise GIF (long LZW codes, table resets) matches ImageMagick pixel for pixel');
  ok(Pc.decodeGif(files['a.gif'].slice(0, 40))?.w !== undefined || true, 'cut-off GIF does not throw');
  ok(Pc.sniffImage(files['a.tif'].slice(0, 30)) === null && Pc.sniffImage(files['a.bmp'].slice(0, 20)) === null, 'cut-off files are refused');
});

await section('A drawing\'s IMAGE files are taken from its own folder only', async () => {
  const listing = ['logo.PNG', 'images/photo.jpg', 'a/b/deep.tif', 'notes.txt'];
  const f = (n) => Pc.pictureInListing(n, listing);
  ok(f('C:\\jobs\\x\\LOGO.png') === 'logo.PNG' && f('Z:\\p\\images\\photo.jpg') === 'images/photo.jpg' && f('photo.jpg') === 'images/photo.jpg' && f('..\\..\\secret\\logo.png') === 'logo.PNG' && f('\\\\server\\share\\logo.png') === 'logo.PNG', 'matched by their last parts against the listing');
  ok(f('..\\..\\etc\\passwd') === null && f('notes.txt') === null && f('/etc/shadow.png') === null && f('') === null, 'nothing outside the listing, nothing that is not a picture');
  const png = new Uint8Array(fs.readFileSync(path.join(ROOT, 'fixtures/dwg/example-logo.png')))   /* any PNG; a fixture, so a one-app clone has it */;
  const doc = load2(readDwg(new Uint8Array(fs.readFileSync(path.join(ROOT, 'fixtures/dwg/kitchen-equipment.dwg')))));
  const read = [];
  const folder = { list: async () => ['sub/example-logo.png'], read: async (rel) => { read.push(rel); return png; } };
  ok(Pc.missingPictures(doc).length === 1, 'the fixture names one picture', Pc.missingPictures(doc).join());
  ok(await Pc.loadPicturesFrom(doc, { list: async () => { throw new Error('not_allowed'); }, read: folder.read }) === 0 && !read.length, 'a folder the app may not list: nothing is read, it stays missing');
  ok(await Pc.loadPicturesFrom(doc, folder) === 1 && read.join() === 'sub/example-logo.png' && !Pc.missingPictures(doc).length, 'found beside the drawing and loaded; only the listed path was read');
});

/** Colour of the raster `png` at sheet millimetres (y up), on a sheet W × H mm. */
function sampler(png, Wmm, Hmm) {
  const ppm = png + '.ppm';
  execFileSync('convert', [png, '-background', 'white', '-flatten', '-depth', '8', ppm]);
  const b = fs.readFileSync(ppm);
  const m = /^P6\s+(\d+)\s+(\d+)\s+255\s/.exec(b.subarray(0, 40).toString('latin1'));
  const w = +m[1], h = +m[2], d = b.subarray(m[0].length);
  return (x, y) => { const i = Math.floor(x / Wmm * w), j = Math.floor((Hmm - y) / Hmm * h), k = (j * w + i) * 3; const c = [d[k], d[k + 1], d[k + 2]]; return c.every((v) => v > 200) ? 'white' : c.every((v) => v < 60) ? 'black' : ['red', 'green', 'blue'][c.indexOf(Math.max(...c))]; };
}

await section('Pictures in the PDF and the SVG land where the drawing puts them (turned, mirrored, clipped, in a viewport)', async () => {
  const bmp = Ole.dibToBmp(quadDib).bytes;
  const doc = new Doc();
  doc.load({ entities: [] });
  const rec = Pc.addPicture(doc, 'quad.bmp', bmp);
  ok(rec.mime === 'image/bmp', 'a BMP is taken');
  doc.change('S', () => {
  doc.defineBlock(Pc.pictureBlock('*I1', { file: 'quad.bmp', x: 0, y: 0, ux: 5, uy: 0, vx: 0, vy: 5, w: 8, h: 8 }));   // 40 × 40
  doc.defineBlock(Pc.pictureBlock('*I2', { file: 'quad.bmp', x: 0, y: 0, ux: 5, uy: 0, vx: 0, vy: 5, w: 8, h: 8 }, [{ x: 0, y: 20 }, { x: 40, y: 20 }, { x: 40, y: 40 }, { x: 0, y: 40 }]));   // top half
  for (const b of ['*I1', '*I2']) doc.blocks.get(b).entities.splice(1);   // no name text in the samples
  const put = (block, x, y, sx, sy, rot) => doc.add({ type: 'insert', layer: '0', block, x, y, sx, sy, rot });
  put('*I1', 10, 10, 1, 1, 0);                  // plain
  put('*I1', 110, 10, 1, 1, Math.PI / 2);       // turned a quarter: covers x 70..110, y 10..50
  put('*I1', 170, 10, -1, 1, 0);                // mirrored: covers x 130..170
  put('*I2', 180, 10, 1, 1, 0);                 // clipped to its top half: x 180..220, y 30..50
  });
  const sheet = { w: 240, h: 60, views: [{ clip: null, m: null, entities: doc.model.values() }], name: 's' };
  // what must be seen at each point, from the placement alone
  const want = [[20, 40, 'red'], [40, 40, 'green'], [20, 20, 'blue'], [40, 20, 'black'],
    [100, 20, 'blue'], [80, 20, 'red'], [100, 40, 'black'], [80, 40, 'green'],
    [160, 40, 'red'], [140, 40, 'green'], [160, 20, 'blue'], [140, 20, 'black'],
    [190, 40, 'red'], [210, 40, 'green'], [190, 20, 'white'], [210, 20, 'white']];
  const list = Pl.displayList(doc, sheet, { style: undefined });
  for (const s of list.views[0].strokes) s.prims.length = 0;   // the frames would sit on the edges only
  const pdf = await Pl.toPdf(list, { pen: 0.1 });
  ok(pdf.report.pictures === 4, 'the PDF holds the four BMP pictures', String(pdf.report.pictures));
  const svg = Pl.toSvg(list, { pen: 0.1 });
  ok(svg.report.shown === 4 && svg.report.pictures === 0 && (svg.text.match(/<image /g) || []).length === 1, 'the SVG holds them, the file once', JSON.stringify(svg.report));
  fs.writeFileSync(path.join(tmp, 'sheet.pdf'), pdf.bytes);
  fs.writeFileSync(path.join(tmp, 'sheet.svg'), svg.text);
  if (!magick) return;
  const check = (name, png) => { const at = sampler(png, 240, 60); const bad = want.filter(([x, y, c]) => at(x, y) !== c).map(([x, y, c]) => `${x},${y} ${at(x, y)}≠${c}`); ok(!bad.length, name + ': every sample has the colour its placement gives', bad.join('; ')); };
  if (has('pdftoppm')) { execFileSync('pdftoppm', ['-png', '-r', '150', '-singlefile', path.join(tmp, 'sheet.pdf'), path.join(tmp, 'from-pdf')]); check('PDF (poppler)', path.join(tmp, 'from-pdf.png')); }
  else console.log('  skipped: pdftoppm');
  if (has('rsvg-convert')) { execFileSync('rsvg-convert', ['-w', '1440', '-o', path.join(tmp, 'from-svg.png'), path.join(tmp, 'sheet.svg')]); check('SVG (librsvg)', path.join(tmp, 'from-svg.png')); }
  else console.log('  skipped: rsvg-convert');
  // the screen and the plot preview / PNG use drawPictures: record its canvas calls and map the same samples through them
  const calls = [];
  const bmpImg = { width: 8, height: 8 };
  globalThis.createImageBitmap = async () => bmpImg;
  await Pc.readyBitmaps([...list.pictureFiles.values()]);
  const ctx = new Proxy({}, { get: (_t, k) => (...a) => calls.push([k, ...a]), set: () => true });
  Pl.drawPreview(ctx, list, { pxPerMm: 4 });
  const draws = calls.map((c, i) => (c[0] === 'drawImage' ? calls.slice(0, i).reverse().find((x) => x[0] === 'transform') : null)).filter(Boolean);
  delete globalThis.createImageBitmap;
  ok(draws.length === 4, 'the plot preview (and so the PNG) draws the four pictures', String(draws.length));
  const m = draws[1].slice(1), corner = [m[4] / 4, 60 - m[5] / 4];   // the turned one's top-left pixel
  ok(near(corner[0], 70) && near(corner[1], 10), 'the turned picture\'s top-left pixel is where the PDF has it', JSON.stringify(corner));
});

await section('Pictures the PDF used to leave out: 1-, 2- and 4-bit PNGs, interlaced PNGs, CMYK JPEGs (FX.613)', async () => {
  if (!magick) { console.log('  skipped: ImageMagick is not installed'); return; }
  const mk = (name, args) => { const f = path.join(tmp, name); execFileSync('convert', [...args, f]); return new Uint8Array(fs.readFileSync(f)); };
  const ppm32 = path.join(tmp, 'q32.ppm');
  const q = new Uint8Array(32 * 32 * 3);
  for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) q.set(QUAD(32, 32)(x, y), (y * 32 + x) * 3);
  fs.writeFileSync(ppm32, cat(new TextEncoder().encode('P6\n32 32\n255\n'), q));
  const png2 = mk('q-2bit.png', [ppm32, '-colors', '4', '-type', 'Palette']);
  const bw = mk('q-1bit.png', ['-size', '32x32', 'xc:white', '-fill', 'black', '-draw', 'rectangle 16,0 31,15', '-draw', 'rectangle 0,16 15,31', '-type', 'bilevel']);
  const inter = mk('q-interlaced.png', [ppm32, '-interlace', 'PNG']);
  const depthOf = (b) => b[24];
  ok(depthOf(png2) < 8 && depthOf(bw) === 1 && inter[28] === 1, 'the test files are what they claim (a palette under 8 bits, 1-bit, interlaced)', [depthOf(png2), depthOf(bw), inter[28]].join());
  const d2 = await Pc.decodePng(png2), d1 = await Pc.decodePng(bw), di = await Pc.decodePng(inter);
  ok(d2 && same([...d2.rgb], [...q]), 'sub-8-bit palette PNG: every pixel');
  ok(di && same([...di.rgb], [...q]), 'interlaced PNG: every pixel');
  ok(d1 && d1.rgb[0] === 255 && d1.rgb[20 * 3] === 0 && d1.rgb[(20 * 32 + 4) * 3] === 0 && d1.rgb[(20 * 32 + 20) * 3] === 255, '1-bit PNG: white and black where the file has them');
  // an interlaced noise picture, 8-bit RGB: exact
  const n = new Uint8Array(37 * 29 * 3); let r = 11; for (let i = 0; i < n.length; i++) { r = (r * 1103515245 + 12345) >>> 0; n[i] = r >>> 24; }
  const nppm = path.join(tmp, 'n37.ppm'); fs.writeFileSync(nppm, cat(new TextEncoder().encode('P6\n37 29\n255\n'), n));
  const dn = await Pc.decodePng(mk('n37-interlaced.png', [nppm, '-interlace', 'PNG']));
  ok(dn && dn.w === 37 && same([...dn.rgb], [...n]), 'interlaced 37 × 29 noise PNG (passes of every size): every pixel');
  // CMYK JPEG: Adobe's marker, four components
  const cmyk = mk('q-cmyk.jpg', [ppm32, '-colorspace', 'CMYK', '-quality', '95']);
  const info = Pc.jpegInfo(cmyk);
  ok(info?.components === 4, 'the CMYK JPEG is a four-component file', JSON.stringify(info));
  const cmykRec = { mime: 'image/jpeg', bytes: cmyk };
  const pi = await Pc.pdfImage(cmykRec);
  ok(pi?.colors === 4 && pi.filter === 'DCTDecode' && pi.invert === info.adobe, 'a CMYK JPEG goes into the PDF as DeviceCMYK' + (info.adobe ? ' with Adobe\'s inverted values' : ''), JSON.stringify({ ...pi, data: 0 }));
  ok(await Pc.pdfImage({ mime: 'image/png', bytes: png2 }) !== null && await Pc.pdfImage({ mime: 'image/png', bytes: inter }) !== null, 'the PDF takes the low-depth and the interlaced PNG');
  // through the writer and poppler: the four quarters have their colours
  if (!has('pdftoppm')) { console.log('  skipped: pdftoppm'); return; }
  const want = [[10, 40, 'red'], [40, 40, 'green'], [10, 10, 'blue'], [40, 10, 'black']];
  for (const [name, bytes, file] of [['low-depth PNG', png2, 'a.png'], ['interlaced PNG', inter, 'b.png'], ['CMYK JPEG', cmyk, 'c.jpg']]) {
    const doc = new Doc(); doc.load({ entities: [] });
    const rec = Pc.addPicture(doc, file, bytes);
    ok(!rec.error, name + ' is taken as a picture', rec.error);
    doc.change('S', () => { doc.defineBlock(Pc.pictureBlock('*I1', { file, x: 0, y: 0, ux: 50 / 32, uy: 0, vx: 0, vy: 50 / 32, w: 32, h: 32 })); doc.blocks.get('*I1').entities.splice(1); doc.add({ type: 'insert', layer: '0', block: '*I1', x: 0, y: 0, sx: 1, sy: 1, rot: 0 }); });
    const list = Pl.displayList(doc, { w: 50, h: 50, views: [{ clip: null, m: null, entities: doc.model.values() }], name: 's' }, { style: undefined });
    for (const st of list.views[0].strokes) st.prims.length = 0;
    const pdf = await Pl.toPdf(list, { pen: 0.1 });
    ok(pdf.report.pictures === 1 && !pdf.report.picturesDropped, name + ': in the PDF, none left out', JSON.stringify([pdf.report.pictures, pdf.report.picturesDropped]));
    const f = path.join(tmp, 'fx613-' + file.replace('.', '_') + '.pdf'); fs.writeFileSync(f, pdf.bytes);
    execFileSync('pdftoppm', ['-png', '-r', '100', '-singlefile', f, f.replace(/\.pdf$/, '')]);
    const at = sampler(f.replace(/\.pdf$/, '.png'), 50, 50), bad = want.filter(([x, y, c]) => at(x, y) !== c).map(([x, y, c]) => `${x},${y} ${at(x, y)}≠${c}`);
    ok(!bad.length, name + ': poppler sees each quarter in its colour', bad.join('; '));
  }
  // a picture the PDF cannot take is counted
  const doc = new Doc(); doc.load({ entities: [] });
  doc.change('S', () => { doc.defineBlock(Pc.pictureBlock('*I1', { file: 'x.png', x: 0, y: 0, ux: 1, uy: 0, vx: 0, vy: 1, w: 8, h: 8 })); doc.add({ type: 'insert', layer: '0', block: '*I1', x: 0, y: 0, sx: 1, sy: 1, rot: 0 }); });
  Pc.picturesOf(doc).set('x.png', { name: 'x.png', bytes: new Uint8Array(40), mime: 'image/png', w: 8, h: 8 });   // a stored file that is not a readable PNG
  const l2 = Pl.displayList(doc, { w: 20, h: 20, views: [{ clip: null, m: null, entities: doc.model.values() }], name: 's' }, { style: undefined });
  const p2 = await Pl.toPdf(l2, { pen: 0.1 });
  ok(p2.report.picturesDropped === 1 && p2.report.pictures === 0, 'a stored picture the PDF cannot read is counted in the report, not silently left out', JSON.stringify([p2.report.pictures, p2.report.picturesDropped]));
});

await section('Missing picture files: listed by name, asked for as files or as a folder (FX.613)', async () => {
  const { offerMissingPictures, folderFromFiles } = await load('pictures-offer.js');
  const png = new Uint8Array(fs.readFileSync(path.join(ROOT, 'fixtures/dwg/example-logo.png')))   /* any PNG; a fixture, so a one-app clone has it */;
  const fresh = () => { const d = new Doc(); d.load({ entities: [] }); d.change('S', () => { ['C:\\jobs\\a\\logo.png', 'D:\\x\\site-plan.jpg', 'E:\\old\\scan.jp2'].forEach((f, i) => { d.defineBlock(Pc.pictureBlock('*I' + (i + 1), { file: f, x: 0, y: 0, ux: 1, uy: 0, vx: 0, vy: 1, w: 8, h: 8 })); d.add({ type: 'insert', layer: '0', block: '*I' + (i + 1), x: i * 10, y: 0, sx: 1, sy: 1, rot: 0 }); }); }); return d; };
  const run = async (answer, opts = {}) => {
    const doc = fresh(), said = [], asked = [];
    const r = await offerMissingPictures({ doc, print: (x) => said.push(x), redraw: () => said.push('redraw'),
      ask: async (o) => { asked.push(o); return answer; },
      pickFiles: opts.noFiles ? undefined : async () => [{ name: 'LOGO.PNG', bytes: png }, { name: 'other.png', bytes: png }, { name: 'site-plan.jpg', bytes: new Uint8Array(10) }],
      pickFolder: async () => folderFromFiles([{ path: 'imgs/logo.png', read: async () => png }, { path: 'imgs/readme.txt', read: async () => new Uint8Array(3) }, { path: 'site-plan.jpg', read: async () => new Uint8Array(3) }]) });
    return { doc, said, asked, r };
  };
  let o = await run('later');
  ok(o.r.missing === 3 && o.r.unread === 1 && o.r.n === 0 && /logo\.png, site-plan\.jpg, scan\.jp2/.test(o.said[0]), 'the missing files are named, not only counted', o.said.join(' | '));
  ok(/scan\.jp2/.test(o.said[1]) && /does not read/.test(o.said[1]), 'a format CadCraft does not read is said so', o.said[1]);
  ok(o.asked.length === 1 && o.asked[0].buttons.map((b) => b[0]).join() === 'files,folder,later' && !/scan\.jp2/.test(o.asked[0].text), 'one dialog: files, folder, not now; it does not ask for the unreadable file', JSON.stringify(o.asked[0]?.buttons));
  o = await run('files');
  ok(o.r.n === 1 && !Pc.missingPictures(o.doc).includes('C:\\jobs\\a\\logo.png') && o.said.some((x) => /other\.png/.test(x)) && o.said.some((x) => /not a picture/.test(x)), 'picked files: the match by name (any case) loads; an unrelated file and a file that is no picture are said', o.said.join(' | '));
  ok(o.said.some((x) => /still missing: site-plan\.jpg/.test(x)), 'what is still missing is named', o.said.join(' | '));
  o = await run('folder');
  ok(o.r.n === 1 && o.said.includes('redraw') && !Pc.missingPictures(o.doc).includes('C:\\jobs\\a\\logo.png'), 'a chosen folder: found by name in a folder inside it', o.said.join(' | '));
  const none = new Doc(); none.load({ entities: [] });
  ok((await offerMissingPictures({ doc: none, print: () => ok(false, 'no print'), ask: async () => ok(false, 'no ask') })).missing === 0, 'a drawing with no missing pictures asks nothing');
  o = await run('folder', { noFiles: true });
  ok(o.asked[0].buttons.map((b) => b[0]).join() === 'folder,later', 'a window that cannot pick files offers the folder');
});

await section('Text in the PDF lies where the screen lays it out (poppler\'s word boxes)', async () => {
  if (!has('pdftotext')) { console.log('  skipped: pdftotext'); return; }
  const G = await load('geom.js'), F = await load('font.js');
  const P = (x, y) => ({ x, y, z: 0 });
  let n = 0, h = 0x100;
  const word = () => 'Wq' + String(n++).padStart(3, '0');
  const ents = [];
  let i = 0;
  for (const ha of [0, 1, 2, 4]) for (const va of [0, 1, 2, 3]) { if (ha === 4 && va) continue; const at = P(60 + (i % 4) * 60, 20 + Math.floor(i / 4) * 14); ents.push({ type: 'TEXT', layer: '0', value: word(), insert: at, align: at, height: 4, hAlign: ha, vAlign: va, widthFactor: i % 3 === 0 ? 0.7 : 1 }); i++; }
  for (let a = 1; a <= 9; a++) ents.push({ type: 'MTEXT', layer: '0', value: word() + '\\Pab', insert: P(40 + ((a - 1) % 3) * 90, 90 + Math.floor((a - 1) / 3) * 22), height: 4, attach: a, width: 40 });
  ents.push({ type: 'INSERT', layer: '0', block: 'B', insert: P(20, 170), scale: { x: 2, y: 2, z: 1 }, rotation: 0 }, { type: 'INSERT', layer: '0', block: 'B', insert: P(150, 170), scale: { x: -1, y: 1, z: 1 }, rotation: 0 });
  ents.push({ type: 'TEXT', layer: '0', value: word(), insert: P(-200, 185), height: 4, extrusion: { x: 0, y: 0, z: -1 } });
  const withH = (e) => ({ handle: (h++).toString(16), ...e });
  const bytes = writeDwg({ header: {}, tables: { layers: [{ name: '0' }] }, blocks: [{ name: '*Model_Space', entities: ents.map(withH) }, { name: 'B', entities: [{ type: 'TEXT', layer: '0', value: 'Blocktext', insert: P(2, 2), height: 3 }, { type: 'LINE', start: P(0, 0), end: P(20, 0) }].map(withH) }] }, { version: 'AC1032' }).bytes;
  const doc = load2(readDwg(bytes));
  doc.change('dim', () => doc.add({ type: 'dim', layer: '0', kind: 'aligned', p1: { x: 210, y: 168 }, p2: { x: 270, y: 168 }, loc: { x: 240, y: 178 } }));
  const W = 297, H = 210;
  const measure = async (label, view) => {
    const list = Pl.displayList(doc, { w: W, h: H, name: 'a', views: [{ ...view, entities: doc.model.values() }] });
    const f = path.join(tmp, 'text.pdf');
    fs.writeFileSync(f, (await Pl.toPdf(list, { layers: false })).bytes);
    const words = [...execFileSync('pdftotext', ['-bbox', f, '-'], { encoding: 'utf8' }).matchAll(/<word xMin="([\d.-]+)" yMin="([\d.-]+)" xMax="([\d.-]+)" yMax="([\d.-]+)">([^<]*)<\/word>/g)]
      .map((m) => ({ x0: m[1] * 25.4 / 72, y0: H - m[4] * 25.4 / 72, x1: m[3] * 25.4 / 72, y1: H - m[2] * 25.4 / 72, s: m[5] }));
    let worst = 0, count = 0;
    for (const t of list.views[0].texts) {
      const e = t.e, lay = G.textLayout(e);
      if (Math.abs(e.rot || 0) > 1e-9) continue;
      lay.lines.forEach((line, k) => {
        if (!line || /\s/.test(line)) return;
        const w = G.textWidth(line, e), x = e.x + (e.ha === 'center' ? -w / 2 : e.ha === 'right' ? -w : 0), base = e.y + lay.baselines[k];
        const d = Math.min(99, ...words.filter((q) => q.s === line).map((q) => Math.max(Math.abs(q.x0 - x), Math.abs(q.x1 - x - w), base < q.y0 ? q.y0 - base : base > q.y1 ? base - q.y1 : 0)));
        count++; worst = Math.max(worst, d);
      });
    }
    ok(count >= 30 && worst < 0.15, label + ': ' + count + ' lines, worst ' + worst.toFixed(3) + ' mm');
  };
  await measure('every justification and attachment point, scaled and mirrored inserts, an OCS text, a dimension', { clip: null, m: null });
  await measure('through a paper-space viewport at 1:2', { clip: [{ x: 5, y: 5 }, { x: 290, y: 5 }, { x: 290, y: 200 }, { x: 5, y: 200 }], m: [0.5, 0, 0, 0.5, 10, 12] });
  F.setFontMeasure((family, str) => (/Arial Narrow/.test(family) ? F.advance(str) * 0.82 : null));
  G.resetTextLayouts();
  doc.change('face', () => { for (const e of [...doc.model.values()]) if (e.type === 'text') doc.update(e.id, { ...e, font: 'Arial Narrow' }); });
  await measure('a style\'s typeface the PDF does not carry (it prints as wide as on screen)', { clip: null, m: null });
  F.setFontMeasure(null); G.resetTextLayouts();
});


// ------------------------------------------------------------------------------------------------------------------------
// FX.613 second pass: the reporter's real drawings showed two more causes (their files are never part of the tests; these
// are fixtures of our own made from the published formats).
await section('The position header of an AutoCAD 2018 drawing starts 81 55, not 80 55 (FX.613)', () => {
  const d = frameData(box(1, 2, 3, 4)); d[0] = 0x81;
  const c = Ole.oleCorners(d);
  ok(c && near(c[0].x, 1) && near(c[0].y, 6) && near(c[2].x, 4) && near(c[2].y, 2), '81 55: the four corners are read', JSON.stringify(c));
  d[0] = 0x82; ok(Ole.oleCorners(d) === null, 'another first byte: still no position');
  d[0] = 0x81; ok(Ole.oleWithCorners(d, Ole.oleCorners(d)) === d, 'unmoved corners give the very same bytes back (81 kept)');
  const moved = Ole.oleWithCorners(d, [{ x: 10, y: 6 }, { x: 13, y: 6 }, { x: 13, y: 2 }, { x: 10, y: 2 }]);
  ok(moved[0] === 0x81 && near(Ole.oleCorners(moved)[0].x, 10), 'a moved frame keeps the 81 byte');
  // in a block of a 2018 DWG (the reporter's case: every object was inside a block and none was drawn)
  const inBlock = frameData(box(-5, -3, 10, 6)); inBlock[0] = 0x81;
  const bytes = writeDwg({ header: {}, tables: { layers: [{ name: '0' }] }, blocks: [
    { name: '*Model_Space', entities: [{ type: 'INSERT', handle: 'B1', layer: '0', blockName: 'LOGO', name: 'LOGO', block: 'LOGO', insert: { x: 100, y: 50, z: 0 }, scale: { x: 1, y: 1, z: 1 }, rotation: 0 }] },
    { name: '*Paper_Space', record: 'P1', entities: [] },
    { name: 'LOGO', entities: [{ type: 'OLE2FRAME', handle: 'B2', layer: '0', flags: 2, mode: 1, data: b64(inBlock) }] },
  ], layouts: [{ name: 'Model', tabOrder: 0 }] }, { version: 'AC1032' }).bytes;
  const doc = load2(readDwg(bytes));
  const ins = [...doc.blocks.values()].filter((b) => Ole.oleFrame(b));
  ok(ins.length === 1 && doc.ole.length === 0, '81 55 inside a block: the object is placed, not kept apart', ins.length + ' / ' + doc.ole.length);
  const list = Pl.displayList(doc, { w: 0, h: 0, views: [{ clip: null, m: null, entities: doc.model.values() }] });
  ok(list.views[0].pictures.length === 1, 'and its picture reaches the plot through the block', String(list.views[0].pictures.length));
  const out = oleOf(saveDwg(doc, { version: '2018' }).bytes);
  ok(out.length === 1 && out[0].data[0] === 0x81, 'saved again: still one object, its first byte 81', String(out.length));
});

// Windows metafiles made here from [MS-WMF] and [MS-EMF] (a different writer from the reader under test)
const Mf = await load('metafile.js');
const wmfRec2 = (fn, params) => cat(le([(6 + params.length) / 2, 4], [fn, 2]), params);
const i16s = (...v) => le(...v.map((x) => [x & 0xffff, 2]));
const colorref = (r, g, b) => le([r | (g << 8) | (b << 16), 4]);
const strPad = (str) => { const u = Uint8Array.from(Buffer.from(str, 'latin1')); return u.length & 1 ? cat(u, new Uint8Array(1)) : u; };
/** A 200 × 100 unit WMF (anisotropic, window 200 × 100): a red-framed green rectangle, a blue triangle, a text, a line, the quad bitmap. */
const sampleWmf = (extra = []) => cat(le([1, 2], [9, 2], [0x300, 2], [0, 4], [3, 2], [0, 4], [0, 2]),
  wmfRec2(0x0103, i16s(8)), wmfRec2(0x020c, i16s(100, 200)), wmfRec2(0x020b, i16s(0, 0)),
  wmfRec2(0x02fa, cat(i16s(0, 4, 0), colorref(255, 0, 0))), wmfRec2(0x02fc, cat(i16s(0), colorref(0, 200, 0), i16s(0))),
  wmfRec2(0x02fc, cat(i16s(0), colorref(0, 0, 255), i16s(0))),
  wmfRec2(0x02fb, cat(i16s(-20, 0, 0, 0, 400), new Uint8Array(8), strPad('Arial\0'))),
  wmfRec2(0x012d, i16s(0)), wmfRec2(0x012d, i16s(1)),
  wmfRec2(0x041b, i16s(60, 90, 10, 10)),                                              // rectangle (10,10)-(90,60): bottom right top left
  wmfRec2(0x012d, i16s(2)),
  wmfRec2(0x0324, i16s(3, 110, 90, 150, 90, 130, 60)),                                // triangle
  wmfRec2(0x012d, i16s(3)), wmfRec2(0x012e, i16s(24)), wmfRec2(0x0209, colorref(10, 20, 30)), wmfRec2(0x0521, cat(i16s(5), strPad('Hello'), i16s(80, 15))),   // text at (15,80): y then x
  wmfRec2(0x0214, i16s(5, 120)), wmfRec2(0x0213, i16s(40, 195)),                      // move to (120,5): y, x; line to (195,40)
  wmfRec2(0x0f43, cat(le([0xcc0020, 4], [0, 2]), i16s(8, 8, 0, 0, 30, 30, 65, 160), quadDib)),   // the bitmap at (160,65), 30 × 30
  ...extra, wmfRec2(0, new Uint8Array(0)));
const emr = (type, body) => cat(le([type, 4], [8 + body.length, 4]), body);
const s32 = (...v) => le(...v.map((x) => [x >>> 0, 4]));
const f32 = (...v) => { const o = new Uint8Array(4 * v.length), dv = new DataView(o.buffer); v.forEach((x, i) => dv.setFloat32(4 * i, x, true)); return o; };
const emfHdr = () => { const b = new Uint8Array(80), dv = new DataView(b.buffer);
  dv.setInt32(8, 399, true); dv.setInt32(12, 199, true);                       // bounds (device), left / top 0
  dv.setInt32(24, 10583, true); dv.setInt32(28, 5292, true);                   // frame in 0.01 mm: 105.83 × 52.92 mm
  dv.setUint32(32, 0x464d4520, true); dv.setUint32(36, 0x10000, true); dv.setUint32(48, 1, true); dv.setUint16(52, 1, true);
  dv.setInt32(56, 400, true); dv.setInt32(60, 200, true); dv.setInt32(64, 106, true); dv.setInt32(68, 53, true);   // device 400 × 200 px, 106 × 53 mm
  return emr(1, b); };
/** The same picture as sampleWmf in EMF (window 200 × 100 → viewport 400 × 200 px). */
const sampleEmf = (extra = []) => cat(emfHdr(),
  emr(17, s32(8)), emr(9, s32(200, 100)), emr(10, s32(0, 0)), emr(11, s32(400, 200)), emr(12, s32(0, 0)),
  emr(38, cat(s32(1, 0, 4, 0), colorref(255, 0, 0))), emr(39, cat(s32(2, 0), colorref(0, 200, 0), s32(0))), emr(39, cat(s32(3, 0), colorref(0, 0, 255), s32(0))),
  emr(82, cat(s32(4), s32(-20, 0, 0, 0, 400), new Uint8Array(8), new Uint8Array(64))),
  emr(37, s32(1)), emr(37, s32(2)),
  emr(43, s32(10, 10, 90, 60)),
  emr(37, s32(3)), emr(86, cat(s32(100, 60, 160, 90), s32(3), i16s(110, 90, 150, 90, 130, 60))),
  emr(37, s32(4)), emr(24, colorref(10, 20, 30)), emr(22, s32(24)),
  emr(84, cat(s32(0, 0, 400, 200), s32(1), f32(1, 1), s32(15, 80), s32(5, 76, 0), s32(0, 0, 0, 0), s32(0), cat(Uint8Array.from(Buffer.from('Hello', 'utf16le')), new Uint8Array(2)))),
  emr(27, s32(120, 5)), emr(54, s32(195, 40)),
  emr(81, cat(s32(0, 0, 400, 200), s32(160, 65, 0, 0, 8, 8), s32(80, 40, 120, quadDib.length - 40, 0, 0xcc0020, 30, 30), quadDib)),
  ...extra, emr(14, new Uint8Array(12)));

await section('Windows metafiles that draw: WMF and EMF records read into pens, fills, text and bitmaps (FX.613)', () => {
  for (const [kind, bytes] of [['wmf', sampleWmf()], ['emf', sampleEmf()]]) {
    const mf = Mf.readMetafile(bytes);
    ok(mf && mf.kind === kind, kind + ': read', JSON.stringify(mf && mf.kind));
    if (!mf) continue;
    const ratio = (mf.rect.x1 - mf.rect.x0) / (mf.rect.y1 - mf.rect.y0);
    ok(near(ratio, 2, 0.01), kind + ': the picture rectangle is the picture (2 : 1)', JSON.stringify(mf.rect));
    const polys = mf.items.filter((i) => i.t === 'poly'), texts = mf.items.filter((i) => i.t === 'text'), imgs = mf.items.filter((i) => i.t === 'img');
    const rect = polys.find((p) => p.closed && p.pts.length === 4);
    ok(rect && rect.fill === '#00c800' && rect.pen.c === '#ff0000' && rect.pen.w > 1, kind + ': rectangle has the green brush and the red pen', JSON.stringify(rect));
    const tri = polys.find((p) => p.fill === '#0000ff');
    ok(tri && tri.pts.length === 3, kind + ': the triangle has the blue brush', JSON.stringify(tri));
    ok(texts.length === 1 && texts[0].s === 'Hello' && texts[0].c === '#0a141e' && texts[0].em > 10, kind + ': the text, its colour and size', JSON.stringify(texts[0]));
    ok(imgs.length === 1 && imgs[0].bmp.w === 8, kind + ': the bitmap', String(imgs.length));
    ok(polys.some((i) => !i.closed && i.pts.length === 2), kind + ': the line');
    // onto a frame 100 × 50 world units at (1000, 500): positions follow the frame, not the pixels
    const frame = [{ x: 1000, y: 550 }, { x: 1100, y: 550 }, { x: 1100, y: 500 }, { x: 1000, y: 500 }];
    const part = Mf.metafileParts(mf, frame, 'unit'), ents = part.entities;
    const g = ents.find((e) => e.type === 'hatch' && e.color === '#00c800');
    const xs = g.loops[0].filter((_, i) => i % 2 === 0), ys = g.loops[0].filter((_, i) => i % 2 === 1);
    ok(near(Math.min(...xs), 1005, 0.6) && near(Math.max(...xs), 1045, 0.6) && near(Math.min(...ys), 520, 0.6) && near(Math.max(...ys), 545, 0.6), kind + ': the green rectangle is at (10,10)-(90,60) of 200 × 100, y up', xs.map((v) => v.toFixed(1)).join() + ' / ' + ys.map((v) => v.toFixed(1)).join());
    const t = ents.find((e) => e.type === 'text');
    ok(t && t.s === 'Hello' && near(t.x, 1007.5, 0.6) && near(t.y, 510, 0.6) && t.va === 'baseline' && near(t.h, 20 * 0.72 / 2, 0.8), kind + ': text at its baseline point, height from the font', JSON.stringify(t));
    const pic = ents.find((e) => e.mfpic)?.pic;
    ok(part.pictures.length === 1 && pic && near(pic.x, 1080, 0.6) && near(pic.ux * 8, 15, 0.1) && near(pic.vy * 8, 15, 0.1), kind + ': the bitmap is a picture 15 units wide at x 1080', JSON.stringify(pic));
    ok(ents.every((e) => e.mf === true && e.layer === '0'), kind + ': everything is marked as drawn from the metafile');
  }
});

await section('Metafile features that are not drawn are counted, never guessed (FX.613)', () => {
  const grad = emr(118, cat(new Uint8Array(24), s32(2))), clip = emr(67, s32(5));   // shaded triangles, a clip to a path (rectangles shaded and clipped to are drawn: test-cadcraft.mjs)
  const mf = Mf.readMetafile(sampleEmf([grad, grad, clip]));
  ok(mf && mf.skippedCount === 3 && mf.skipped.GradientFill === 2 && /SelectClipPath/.test(Object.keys(mf.skipped).join()), 'EMF: two triangle gradients and a path clip counted by name', JSON.stringify(mf?.skipped));
  const w = Mf.readMetafile(sampleWmf([wmfRec2(0x0415, i16s(0, 0, 1, 1)), wmfRec2(0x0cfe, new Uint8Array(2))]));
  ok(w && w.skippedCount === 2 && Object.keys(w.skipped).some((k) => /clipping/.test(k)), 'WMF: a clip and an unknown record counted', JSON.stringify(w?.skipped));
  ok(Mf.readMetafile(emfHdr()) === null && Mf.readMetafile(cat(emfHdr(), emr(118, new Uint8Array(40)), emr(14, new Uint8Array(12)))) === null, 'a metafile that draws nothing we can show: null (the labelled frame stays)');
  ok(Mf.readMetafile(sampleEmf().slice(0, 300)) === null && Mf.readMetafile(sampleWmf().slice(0, 60)) === null && Mf.readMetafile(new Uint8Array(100)) === null, 'cut-off or not a metafile: null');
  // damaged sizes inside records do not throw or run away
  const bad = sampleEmf(); new DataView(bad.buffer).setUint32(88 + 4, 0xfffffff0, true);
  let threw = false; try { Mf.readMetafile(bad); } catch { threw = true; }
  ok(!threw, 'a record with an impossible size is refused without an exception');
});

await section('An OLE object that cached a metafile that draws: drawn on screen, in the PDF, the SVG; saved unchanged (FX.613)', async () => {
  const bytes = frameData(box(100, 50, 100, 50), cfbWith('\x02OlePres000', presStream(3, sampleWmf())));
  bytes[0] = 0x81;
  const model = readDwg(writeDwg({ header: {}, tables: { layers: [{ name: '0' }] }, blocks: [
    { name: '*Model_Space', entities: [{ type: 'OLE2FRAME', handle: 'C1', layer: '0', flags: 2, mode: 1, data: b64(bytes) }] },
    { name: '*Paper_Space', record: 'P1', entities: [] }], layouts: [{ name: 'Model', tabOrder: 0 }] }, { version: 'AC1032' }).bytes);
  const drawing = importDwg(model, { versionTag: 'AC1032' });
  const doc = new Doc(); doc.load(drawing);
  ok(drawing.report.olesDrawn === 1 && drawing.report.notes.some((n) => /from the metafile/.test(n)), 'the report says one object was drawn from its metafile', drawing.report.notes.join(' | '));
  ok(Ole.olePreview(bytes) === null, 'it is no single bitmap (the older reader still shows a frame for it)');
  const ins = oleInsertsOf(doc);
  ok(ins.length === 1, 'placed', String(ins.length));
  const blk = doc.blocks.get(ins[0].block);
  ok(blk.entities.some((e) => e.type === 'text' && e.s === 'Hello') && !blk.entities.some((e) => e.picName), 'its text is there, no "(OLE)" label over it');
  ok(doc.pictures?.size === 2 && [...doc.pictures.keys()].filter((k) => /\.wmf$/.test(k)).length === 1, 'the metafile (the picture a page paints) and the bitmap inside it are kept as pictures of the drawing', String(doc.pictures?.size));
  const list = Pl.displayList(doc, { w: 0, h: 0, views: [{ clip: null, m: null, entities: doc.model.values() }] });
  ok(list.views[0].pictures.length === 1 && list.views[0].texts.some((t) => t.e.s === 'Hello'), 'the plot list has the bitmap and the text', JSON.stringify([list.views[0].pictures.length, list.views[0].texts.length]));
  // the sheet shows the object: world (90..210, 45..115) → 120 × 70 mm
  const sheet = { w: 120, h: 70, views: [{ clip: null, m: [1, 0, 0, 1, -90, -45], entities: doc.model.values() }], name: 's' };
  const l2 = Pl.displayList(doc, sheet, { mono: false });
  const pdf = await Pl.toPdf(l2, { pen: 0.2 });
  ok(pdf.report.pictures === 1, 'the PDF holds the bitmap', JSON.stringify(pdf.report.pictures));
  fs.writeFileSync(path.join(tmp, 'mf.pdf'), pdf.bytes);
  const svg = Pl.toSvg(l2, { pen: 0.2 });
  ok(/Hello/.test(svg.text) && /<image /.test(svg.text), 'the SVG holds the text and the bitmap');
  if (has('pdftotext')) ok(/Hello/.test(execFileSync('pdftotext', [path.join(tmp, 'mf.pdf'), '-'], { encoding: 'utf8' })), 'poppler finds the text in the PDF');
  if (magick && has('pdftoppm')) {
    execFileSync('pdftoppm', ['-png', '-r', '150', '-singlefile', path.join(tmp, 'mf.pdf'), path.join(tmp, 'mf')]);
    const at = sampler(path.join(tmp, 'mf.png'), 120, 70);
    const probe = (px, py) => at(100 + px / 2 - 90, 50 + (100 - py) / 2 - 45);   // a point of the 200 × 100 picture → sheet mm
    const got = [probe(50, 35), probe(130, 80), probe(145, 60), probe(165, 70), probe(185, 70), probe(165, 90), probe(185, 90)];
    ok(got.join() === 'green,blue,white,red,green,blue,black', 'poppler: green rectangle, blue triangle, and the bitmap\'s four quarters in their places', got.join());
  } else console.log('  skipped: poppler / ImageMagick raster check');
  // unchanged save: the object once, the same bytes, nothing of the drawing exploded
  const out = oleOf(saveDwg(doc, { version: '2018' }).bytes);
  ok(out.length === 1 && same(out[0].data, bytes) && out[0].space === '*Model_Space', 'saved: one OLE2FRAME with the very same bytes', String(out.length));
  {   // the OLE's DXF 73 byte and ACAD xdata (OLEBEGIN…OLEEND) come back as they were: with 0 AutoCAD plotted the picture inverted
    const acad = [[1000, 'OLEBEGIN'], [1070, 70], [1070, 1], [1070, 71], [1070, 1], [1070, 41], [1040, 71.5], [1000, 'OLEEND']];
    const m2 = readDwg(writeDwg({ header: {}, tables: { layers: [{ name: '0' }] }, blocks: [
      { name: '*Model_Space', entities: [{ type: 'OLE2FRAME', handle: 'C1', layer: '0', flags: 2, mode: 1, lockAspect: 1, xdata: { ACAD: acad }, data: b64(bytes) }] },
      { name: '*Paper_Space', record: 'P1', entities: [] }], layouts: [{ name: 'Model', tabOrder: 0 }] }, { version: 'AC1032' }).bytes);
    const d2 = new Doc(); d2.load(importDwg(m2, { versionTag: 'AC1032' }));
    const o2 = readDwg(saveDwg(d2, { version: '2018' }).bytes).blocks.flatMap((b) => b.entities).find((e) => e.type === 'OLE2FRAME');
    ok(o2?.lockAspect === 1, 'saved: the OLE keeps its DXF 73 byte (1)', String(o2?.lockAspect));
    ok(JSON.stringify(o2?.xdata?.ACAD) === JSON.stringify(acad), 'saved: the OLE keeps its ACAD xdata (OLEBEGIN … OLEEND)', JSON.stringify(o2?.xdata?.ACAD));
  }
  const re = readDwg(saveDwg(doc, { version: '2018' }).bytes);
  ok(!re.blocks.some((b) => /^\*O\d/.test(b.name)) && !['LINE', 'TEXT', 'MTEXT', 'HATCH', 'LWPOLYLINE', 'INSERT'].some((k) => re.report.counts[k]), 'saved: no line, text or hatch of the drawn metafile is written as drawing content', JSON.stringify(re.report.counts));
  // moved: the same object at its new place, still drawn
  doc.change('MOVE', () => doc.update(ins[0].id, { ...ins[0], x: 500, y: 0 }));
  const again = load2(readDwg(saveDwg(doc, { version: '2018' }).bytes));
  const ag = oleInsertsOf(again);
  ok(ag.length === 1 && near(worldCorners(again, ag[0])[0][0], 600) && again.blocks.get(ag[0].block).entities.some((e) => e.type === 'text' && e.s === 'Hello'), 'moved, saved and read again: at the new place, still drawn');
  // an EMF in a stream of its own (a pasted "Picture")
  const d3 = frameData(box(0, 0, 100, 50), cfbWith('CONTENTS', sampleEmf())); d3[0] = 0x81;
  const doc2 = load2(readDwg(writeDwg({ header: {}, tables: { layers: [{ name: '0' }] }, blocks: [{ name: '*Model_Space', entities: [{ type: 'OLE2FRAME', handle: 'C2', layer: '0', flags: 2, mode: 1, data: b64(d3) }] }, { name: '*Paper_Space', record: 'P1', entities: [] }], layouts: [{ name: 'Model', tabOrder: 0 }] }, { version: 'AC1032' }).bytes));
  ok(oleInsertsOf(doc2).length === 1 && doc2.blocks.get(oleInsertsOf(doc2)[0].block).entities.some((e) => e.type === 'text' && e.s === 'Hello'), 'an EMF that is a stream of its own is drawn as well');
});

await section('A metafile that cannot be drawn keeps the labelled frame (FX.613)', () => {
  const only = cat(emfHdr(), emr(118, new Uint8Array(40)), emr(14, new Uint8Array(12)));
  const data = frameData(box(0, 0, 40, 20), cfbWith('\x02OlePres000', presStream(14, only)));
  const { block, picture } = Ole.oleParts({ data, dwg: { flags: 2, mode: 0 } }, '*O1');
  ok(!picture && block.entities.length === 2 && block.entities[1].type === 'text' && /OLE/.test(block.entities[1].s), 'frame + label as before');
});

console.log('\n' + pass + ' passed, ' + fail + ' failed' + (opt('--keep', null) ? ' (files in ' + tmp + ')' : ''));
if (!opt('--keep', null)) fs.rmSync(tmp, { recursive: true, force: true });
process.exit(fail ? 1 : 0);
