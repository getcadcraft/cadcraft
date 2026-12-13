#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-drawing-sheets.mjs — 0.15 MW.654: the sheet sizes (drawing-papers.js), the PNG pixel size and resolution
 * (drawing-png.js), the dimension text height and the model line colors on a composed sheet, in the PDF, SVG, DXF and DWG,
 * and reading them from a file.
 *   node tools/partcraft-test/test-drawing-sheets.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const DEV = path.join(REPO, 'public_html/assets/apps/partcraft/dev/');
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('  FAIL ' + m); } };
const pc = (f) => import(pathToFileURL(DEV + f).href);

const K = await pc('kernel.js'), P = await pc('part.js'), S = await pc('sketch.js'), D = await pc('drawing.js'), DD = await pc('drawing-dims.js');
const PP = await pc('drawing-papers.js'), PNG = await pc('drawing-png.js'), MDL = await pc('drawing-model.js'), C = await pc('drawing-color.js');
const { sheetSvg } = await pc('drawing-svg.js');
const { sheetDxf } = await pc('drawing-dxf.js');
const { sheetDwg, sheetDwgModel } = await pc('drawing-dwg.js');
const { solveSketch } = await pc('solver.js');
const I18N = await pc('i18n.js');
I18N.init({ strings: JSON.parse(fs.readFileSync(DEV + 'lang/en.json', 'utf8')) });
const { default: Module } = await import(path.join(REPO, 'public_html/assets/vendor/manifold-3d/current/manifold.js'));
const M = await Module(); M.setup();

// ---- the size table
for (const [k, w, h] of [['a4x3', 630, 297], ['a4x4', 841, 297], ['a4x5', 1051, 297], ['a3x3', 891, 420], ['a3x4', 1189, 420], ['a3', 420, 297], ['ansi-b', 431.8, 279.4]]) {
  ok(PP.paperOf(k).join() === w + ',' + h && P.SHEET_KEYS.includes(k), k + ' is ' + w + ' × ' + h);
}
ok(PP.sheetLabel('a4x3') === 'A4×3 (630 × 297 mm)' && PP.paperName('ansi-d') === 'ANSI D' && PP.sheetLabel('a3') === 'A3 (420 × 297 mm)', 'labels');
ok(PP.customKey(500, 250) === 'custom:500x250' && PP.paperOf('custom:500x250').join() === '500,250' && PP.paperOf('custom:500x250', true).join() === '500,250', 'a custom size is as typed, whatever the orientation');
ok(PP.customKey(8.5 * 25.4 * 2, 11 * 25.4) === 'custom:431.8x279.4', 'inches become millimeters');
ok(PP.customKey(149, 300) === null && PP.customKey(300, 5001) === null && PP.customKey(NaN, 300) === null && !PP.isPaperKey('custom:10x10') && !PP.isPaperKey('toString') && !PP.isPaperKey('custom:500x250junk'), 'out of range and nonsense are refused');
ok(PP.sheetLabel('custom:500x250') === '500 × 250 mm', 'custom label');

// ---- PNG
const sz = (k, dpi) => { const [w, h] = PP.paperOf(k); return PNG.pngSize(w, h, dpi); };
ok(JSON.stringify(sz('a3', 150)) === '{"w":2480,"h":1754,"dpi":150,"capped":false}', 'A3 at 150 DPI is 2480 × 1754: ' + JSON.stringify(sz('a3', 150)));
ok(sz('a4', 96).w === 1123 && sz('a4', 300).w === 3508 && sz('a4', 300).h === 2480, 'A4 at 96 and 300 DPI');
const big = sz('a0', 300);
ok(big.capped && big.dpi < 300 && big.w * big.h <= PNG.PNG_MAX_PIXELS && big.w <= PNG.PNG_MAX_SIDE, 'A0 at 300 DPI is lowered to fit: ' + JSON.stringify(big));
const long = PNG.pngSize(5000, 150, 300);
ok(long.capped && long.w <= PNG.PNG_MAX_SIDE, 'a very long sheet is lowered by its side: ' + JSON.stringify(long));
const fake = new Uint8Array(33 + 12); fake.set([137, 80, 78, 71, 13, 10, 26, 10, 0, 0, 0, 13, 73, 72, 68, 82]); fake.set([0, 0, 0, 0, 73, 69, 78, 68], 33);
const res = PNG.withResolution(fake, 150), view = new DataView(res.buffer);
ok(res.length === fake.length + 21 && String.fromCharCode(...res.subarray(37, 41)) === 'pHYs' && view.getUint32(41) === 5906 && res[49] === 1, 'the resolution is written as 5906 pixels per metre');

// ---- a part: a section, two dimensions, a hidden hole
const part = P.newPart('Plate'), sk = S.newSketch(), r = S.addRect(sk, [0, 0], [120, 80]);
S.addConstraint(sk, 'distance', [r.lines[0]]); S.addConstraint(sk, 'distance', [r.lines[1]]); solveSketch(sk);
const s1 = P.addFeature(part, 'sketch', { plane: { kind: 'base', name: 'top' }, sketch: sk });
const e1 = P.addFeature(part, 'extrude', { sketch: s1.id, depth: 20 });
const hs = S.newSketch(); S.addPoint(hs, 30, 30);
const s2 = P.addFeature(part, 'sketch', { plane: { kind: 'face', feature: e1.id, face: 'end' }, sketch: hs });
P.addFeature(part, 'hole', { sketch: s2.id, d: 10, through: true });
const regen = K.regenerate(part, M);
const drawing = P.readDrawing({ section: { of: 'front' }, detail: null, notes: [] });
const data = D.meshViews(regen.mesh, { M, section: { of: 'front' }, drawing });
const model = DD.dimModel(part, regen, D.partHoles(part, regen));
const compose = (extra) => D.composeSheet(data, { name: 'Plate', date: new Date('2026-12-13T00:00:00Z'), drawing: { ...drawing, ...extra }, model, holes: D.partHoles(part, regen) });

for (const k of ['a4x3', 'custom:500x250']) {
  const q = compose({ sheet: k }), [w, h] = PP.paperOf(k);
  const border = q.strokes.find((s) => s.width === 0.7).segs;
  ok(q.w === w && q.h === h && Math.max(...border.map((g) => g[0])) === w - 10 && Math.min(...border.map((g) => g[1])) === 10, k + ': the sheet and its border');
  const tb = q.titleCells[I18N.t('drawing.tb.title')];
  ok(tb && Math.abs(tb.x - (w - 10 - 180)) < 1e-9 && q.texts.some((x) => x.text === PP.paperName(k)), k + ': the title block is bottom right and names the size');
}

// ---- text height
const sizes = (q) => q.texts.filter((x) => /^(120|80|20)$/.test(x.text)).map((x) => x.size);
const plain = compose({});
ok(sizes(plain).length >= 3 && sizes(plain).every((v) => v === 3.5), 'as before the overall figures are 3.5 mm: ' + sizes(plain));
const five = compose({ textHeight: 5 });
ok(sizes(five).every((v) => v === 5), 'text height 5: every overall figure is 5 mm: ' + sizes(five));
const arrowLen = (q) => Math.max(...q.fills.map((f) => Math.max(...f.pts.map((p) => Math.hypot(p[0] - f.pts[0][0], p[1] - f.pts[0][1])))));
ok(Math.abs(arrowLen(five) / arrowLen(plain) - 5 / 3.5) < 1e-9 || arrowLen(five) > arrowLen(plain), 'arrowheads grow with it');
const map = { toSheet: (u, v) => [u, v], s: 1 };
const lin = { shape: 'linear', a: [0, 0], b: [50, 0], value: 50, kind: 'h' }, m = { type: 'h', off: [0, 10] };
const d35 = DD.drawDim(m, lin, map), d7 = DD.drawDim(m, lin, map, 7);
ok(d35.texts[0].size === 3.5 && d7.texts[0].size === 7 && Math.abs(d7.fills[0].pts[1][0] - d7.fills[0].pts[0][0]) === 6 && d7.segs[0][1] === 2, 'one dimension at 7 mm: figure, arrow and gap double');
const read = (d) => { const o = {}; MDL.readViewSet(d, o); return o; };
const dim = { id: 'm1', view: 'front', type: 'h', refs: [{ k: 'uv', uv: [0, 0] }, { k: 'uv', uv: [120, 0] }], off: [0, -10], th: 3.5 };
const rd = read({ textHeight: 5, dims: [dim] });
ok(rd.textHeight === 5 && rd.dims?.[0].th === 3.5, 'the height and a dimension’s own are read');
ok(!('textHeight' in read({ textHeight: 100 })) && !('textHeight' in read({})), 'a height out of range is dropped');
const both = compose({ textHeight: 5, dims: rd.dims });
ok(both.dims.length === 1 && both.texts.some((x) => x.text === '120' && x.size === 3.5) && both.texts.some((x) => x.text === '120' && x.size === 5), 'the dimension at 3.5 keeps its own beside the 5 mm ones');

// ---- line colors
ok(!plain.lineColors && plain.strokes.every((s) => !s.color && !s.kind), 'all black by default');
const blue = compose({ lineColors: { hidden: '#1447b8', section: '#c0161c' } });
const hidden = blue.strokes.find((s) => s.dash?.join() === '2,1');
ok(hidden.color === '#1447b8' && hidden.segs.length > 0, 'hidden lines are blue on the sheet');
ok(blue.strokes.some((s) => s.kind === 'section' && s.color === '#c0161c' && s.segs.length), 'hatch and cutting line have their own red pens');
ok(sheetSvg(blue).includes('stroke="#1447b8"'), 'SVG has the blue');
const pdf = Buffer.from((await D.toPdf(blue)).bytes);
const zlib = await import('node:zlib');
const from = pdf.indexOf('stream\n') + 7, content = zlib.inflateSync(pdf.subarray(from, pdf.indexOf('\nendstream'))).toString('latin1');
ok(content.includes('0.0784 0.2784 0.7216 RG'), 'PDF has the blue stroke color');
const mod = sheetDwgModel(blue), layer = (n) => mod.tables.layers.find((l) => l.name === n);
ok(layer('PC-HIDDEN').color.index !== 7 && layer('PC-SECTION').color.index !== 7 && layer('PC-VISIBLE').color.index === 7, 'DXF/DWG: the hidden and section layers are colored: ' + mod.tables.layers.map((l) => l.name + ' ' + l.color.index));
const onHidden = mod.blocks[0].entities.filter((e) => e.layer === 'PC-HIDDEN');
ok(onHidden.length > 0 && onHidden.every((e) => e.color.index === 256), 'the hidden lines stay ByLayer');
ok(mod.blocks[0].entities.filter((e) => e.layer === 'PC-SECTION').every((e) => e.lineweight > 0) && mod.tables.linetypes.some((l) => l.name === 'PC_SECTION'), 'section entities say their own width, the cutting line its dashes');
ok(sheetDxf(blue).includes('PC-SECTION') && sheetDwg(blue).length > 1000, 'DXF and DWG are written');
const black = C.blackSheet(blue);
ok(!black.lineColors && black.strokes.every((s) => !s.color) && sheetDwgModel(black).tables.layers.every((l) => l.color.index === 7), 'Print in black: black lines and black layers');
ok(sheetDwgModel(plain).tables.layers.every((l) => l.color.index === 7 && l.name !== 'PC-SECTION' && l.name !== 'PC-TANGENT'), 'an uncolored drawing has the layers it had');
const rc = read({ lineColors: { visible: '#000000', hidden: '#1447B8', other: '#ffffff' } });
ok(JSON.stringify(rc.lineColors) === '{"hidden":"#1447b8"}', 'line colors are read clean');

// ---- the file version
const saved = (d) => { const p = JSON.parse(P.toJSON(part)); p.drawing = d; return JSON.parse(P.toJSON(P.readPart(JSON.stringify(p)))).version; };
for (const [what, d] of [['a long sheet', { sheet: 'a4x3', notes: [] }], ['a custom sheet', { sheet: 'custom:500x250', notes: [] }], ['a text height', { textHeight: 5, notes: [] }], ['a line color', { lineColors: { hidden: '#1447b8' }, notes: [] }]]) {
  ok(saved(d) === 64, what + ' saves as version 64 (' + saved(d) + ')');
}
ok(saved({ sheet: 'a1', notes: [] }) < 64, 'an ordinary sheet keeps its old version');

console.log(`test-drawing-sheets: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
