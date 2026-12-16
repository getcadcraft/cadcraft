#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-cadcraft-vector-out.mjs — CadCraft FX.1270 (suggestion 2847): SVG and .ai (layered PDF) export. Node, no browser.
 *   node bin/test-cadcraft-vector-out.mjs [--build dev|x.y] [--keep <folder>]
 * A drawing with a line, arc, circle, ellipse, spline, polyline with bulges, solid and gradient hatch, text and two layers is written
 * as SVG (selection, model, layout) and as .ai; the SVG is checked element by element, the .ai is read back by CadCraft's own PDF reader
 * and its layers are counted with poppler / python when present (skipped, and said, when missing). The drawing must be unchanged.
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
const Pl = await load('plot.js');
const Vo = await load('svgout.js');
const Cu = await load('curves.js');
const Sp = await load('spline.js');
const Hg = await load('hatch-gradient.js');
Pl.setPdfFont(async () => new Uint8Array(fs.readFileSync(path.join(ROOT, 'public_html/assets/vendor/liberation-sans/current/LiberationSans-Regular.ttf'))));
const tmp = opt('--keep', null) || fs.mkdtempSync(path.join(os.tmpdir(), 'cc-vout-'));
fs.mkdirSync(tmp, { recursive: true });

let pass = 0, fail = 0;
const ok = (c, name, extra = '') => { if (c) pass++; else { fail++; console.log('  FAIL ' + name + (extra ? ' — ' + extra : '')); } };
const section = async (name, fn) => { console.log('\n' + name); try { await fn(); } catch (err) { fail++; console.log('  FAIL threw: ' + (err.stack || err).toString().split('\n').slice(0, 4).join(' | ')); } };
const near = (a, b, e = 1e-6) => Math.abs(a - b) <= e;
const has = (t) => { try { execFileSync('which', [t], { stdio: 'ignore' }); return true; } catch { return false; } };

function make() {
  const d = new Doc();
  d.addLayer({ name: 'WALLS', color: 1 });
  d.addLayer({ name: 'Notes & Text', color: 3 });
  const spl = Sp.fitSpline([{ x: 0, y: 30 }, { x: 10, y: 38 }, { x: 20, y: 30 }, { x: 30, y: 36 }]);
  d.change('make', () => {
    d.add({ type: 'line', layer: 'WALLS', x1: 0, y1: 0, x2: 50, y2: 0 });
    d.add({ type: 'arc', layer: 'WALLS', cx: 60, cy: 10, r: 10, a0: 0, a1: Math.PI / 2 });
    d.add({ type: 'circle', layer: 'WALLS', cx: 80, cy: 10, r: 5 });
    d.add({ type: 'ellipse', layer: 'WALLS', cx: 100, cy: 10, mx: 12, my: 0, ratio: 0.5, t0: 0, t1: Math.PI * 2 });
    d.add({ ...spl, layer: 'WALLS' });
    d.add({ type: 'poly', layer: 'WALLS', closed: false, pts: [{ x: 0, y: 50, b: 0 }, { x: 20, y: 50, b: 0.5 }, { x: 40, y: 60, b: 0 }, { x: 60, y: 60 }] });
    d.add({ type: 'hatch', layer: 'WALLS', solid: true, color: '#ff0000', loops: [[0, 70, 20, 70, 20, 90, 0, 90]] });
    d.add(Hg.withGradient({ type: 'hatch', layer: 'WALLS', loops: [[30, 70, 60, 70, 60, 90, 30, 90]] }, { n: 'LINEAR', a: 0, c: 1, o: 0, t: 1, c1: '#0000ff', c2: '#ffff00' }));
    d.add({ type: 'text', layer: 'Notes & Text', x: 5, y: 100, h: 4, rot: 0, s: 'Plan <A> & B', ha: 'left', va: 'baseline' });
  });
  return d;
}
const attr = (s, name) => [...s.matchAll(new RegExp(name + '="([^"]*)"', 'g'))].map((m) => m[1]);

await section('curves: real Beziers', async () => {
  const el = Cu.ellipseBeziers({ cx: 5, cy: 5, mx: 10, my: 0, ratio: 0.5, t0: 0, t1: Math.PI * 2 });
  ok(el.length === 4 && el.every((q) => q.k === 'B'), 'a full ellipse is four pieces');
  // each piece's midpoint (t = 0.5) lies on the ellipse within 0.03 % of the major axis
  let worst = 0;
  for (const q of el) { const x = 0.125 * q.x1 + 0.375 * q.c1x + 0.375 * q.c2x + 0.125 * q.x2, y = 0.125 * q.y1 + 0.375 * q.c1y + 0.375 * q.c2y + 0.125 * q.y2; worst = Math.max(worst, Math.abs(Math.hypot((x - 5) / 10, (y - 5) / 5) - 1)); }
  ok(worst < 3e-4, 'ellipse pieces stay on the ellipse', worst);
  const spl = Sp.fitSpline([{ x: 0, y: 0 }, { x: 10, y: 8 }, { x: 20, y: 0 }, { x: 30, y: 6 }, { x: 40, y: -2 }]);
  const sb = Cu.splineBeziers(spl);
  ok(sb && sb.length >= 2, 'a cubic spline cuts into Bezier pieces', sb && sb.length);
  const ptsOf = Sp.points(spl, { tol: 0.001 });
  let off = 0;
  for (const q of sb) for (const t of [0.25, 0.5, 0.75]) { const u = 1 - t, x = u ** 3 * q.x1 + 3 * u * u * t * q.c1x + 3 * u * t * t * q.c2x + t ** 3 * q.x2, y = u ** 3 * q.y1 + 3 * u * u * t * q.c1y + 3 * u * t * t * q.c2y + t ** 3 * q.y2; off = Math.max(off, Math.min(...ptsOf.map((p) => Math.hypot(p.x - x, p.y - y)))); }
  ok(off < 0.05, 'the Bezier pieces follow the spline (within 0.05 of 40 units)', off);
  ok(near(sb[0].x1, 0) && near(sb[0].y1, 0) && near(sb[sb.length - 1].x2, 40) && near(sb[sb.length - 1].y2, -2), 'the ends are the spline\'s ends');
  ok(Cu.splineBeziers({ ...spl, weights: spl.ctrl.map((_, i) => (i === 2 ? 2 : 1)) }) === null, 'a rational spline is left to the lines');
});

await section('SVG of a selection', async () => {
  const d = make(), before = JSON.stringify([...d.model.values()]), ver = d.version;
  const ids = new Set([...d.model.keys()]);
  const r = await Vo.buildSvg(d, { ids });
  const s = r.text;
  fs.writeFileSync(path.join(tmp, 'selection.svg'), s);
  ok(r.report.scope === 'selection' && r.report.count === d.model.size, 'scope and count', JSON.stringify(r.report));
  ok(/^<\?xml/.test(s) && /<svg [^>]*xmlns="http:\/\/www.w3.org\/2000\/svg"/.test(s), 'an SVG document');
  ok(/width="\d+(\.\d+)?mm" height="\d+(\.\d+)?mm"/.test(s), 'sized in millimeters (true size)');
  ok(/<g id="WALLS" inkscape:groupmode="layer" inkscape:label="WALLS" data-layer="WALLS">/.test(s), 'a group per layer with id and label');
  ok(/id="Notes_x20__x26__x20_Text" [^>]*inkscape:label="Notes &amp; Text"/.test(s), 'a layer name with spaces and & : a safe id, the real name as the label');
  ok((s.match(/A-?\d/g) || []).length >= 6, 'the arc, the circle and the bulge are SVG arcs (A)', (s.match(/A-?\d/g) || []).length);
  ok((s.match(/C-?\d/g) || []).length >= 6, 'the ellipse and the spline are cubic curves (C)', (s.match(/C-?\d/g) || []).length);
  ok(r.report.curves >= 6, 'report counts the curves', r.report.curves);
  ok(/<linearGradient id="grad0" gradientUnits="userSpaceOnUse"/.test(s) && /fill="url\(#grad0\)"/.test(s), 'the gradient hatch is a gradient fill');
  ok(/stop-color="#0000ff"/i.test(s) && /stop-color="#ffff00"/i.test(s), 'its two colors');
  ok(/fill="#ff0000"/i.test(s), 'the solid hatch is a solid fill');
  ok(/<text [^>]*>Plan &lt;A&gt; &amp; B<\/text>/.test(s), 'text stays text, escaped');
  ok(attr(s, 'stroke-width').length > 0 && attr(s, 'stroke-width').every((w) => +w > 0), 'line weights are written');
  ok(attr(s, 'stroke').includes('#ff0000') || attr(s, 'stroke').length > 0, 'stroke colors are written', attr(s, 'stroke').join(','));
  ok(JSON.stringify([...d.model.values()]) === before && d.version === ver, 'the drawing is unchanged');
  // well-formed: xmllint when present
  if (has('xmllint')) { try { execFileSync('xmllint', ['--noout', path.join(tmp, 'selection.svg')], { stdio: 'pipe' }); ok(true, 'xmllint'); } catch (e) { ok(false, 'well-formed XML', String(e.stderr || e.message).slice(0, 200)); } } else console.log('  (xmllint not installed: well-formedness not checked here)');
  // the polyline with bulges draws arcs: its path has an A command whose radius is not the circle's 5
  const radii = [...s.matchAll(/A(-?[\d.]+) (-?[\d.]+) 0/g)].map((m) => +m[1]);
  ok(radii.some((x) => near(x, 5, 1e-3)) && radii.some((x) => near(x, 10, 1e-3)) && radii.some((x) => x > 0 && !near(x, 5, 1e-3) && !near(x, 10, 1e-3)), 'arc radii 10, circle 5 and the bulge arc', radii.join(','));
});

await section('only the selected objects', async () => {
  const d = make();
  const line = [...d.model.values()].find((e) => e.type === 'line');
  const r = await Vo.buildSvg(d, { ids: new Set([line.id]) });
  ok(r.report.count === 1 && !/<text /.test(r.text) && !/Gradient/.test(r.text) && r.report.layers === 1, 'one line: no text, no gradient, one layer', JSON.stringify(r.report));
  let threw = false; try { await Vo.buildSvg(d, { ids: new Set() , scope: 'selection' }); } catch (e) { threw = e.message === 'empty'; }
  ok(threw, 'an empty selection says "empty"');
});

await section('SVG of a layout: paper scale, clipped viewport', async () => {
  const d = make();
  d.layouts.push({ name: 'Sheet1', paper: { w: 420, h: 297, unit: 'mm', x0: 0, y0: 0 }, entities: new Map([[9001, { id: 9001, type: 'viewport', layer: '0', color: null, x: 200, y: 150, w: 200, h: 150, cx: 50, cy: 40, s: 1, tw: 0 }], [9002, { id: 9002, type: 'text', layer: 'Notes & Text', x: 10, y: 10, h: 5, rot: 0, s: 'TITLE', ha: 'left', va: 'baseline' }]]) });
  d.setSpace(d.layouts[0].name);
  const r = await Vo.buildSvg(d, {});
  fs.writeFileSync(path.join(tmp, 'layout.svg'), r.text);
  ok(r.report.scope === 'layout', 'scope: the open layout', r.report.scope);
  ok(/width="420mm" height="297mm" viewBox="0 0 420 297"/.test(r.text), 'the paper size');
  ok(/<clipPath id="v0"><path d="M[^"]+"\/><\/clipPath>/.test(r.text) && /clip-path="url\(#v0\)"/.test(r.text), 'the viewport clips the model content');
  ok(/>TITLE<\/text>/.test(r.text), 'paper space text is there');
  d.setSpace(null);
});

await section('.ai: a PDF with one layer per drawing layer', async () => {
  const d = make(), before = JSON.stringify([...d.model.values()]);
  const r = await Vo.buildAi(d, { ids: new Set([...d.model.keys()]) });
  const f = path.join(tmp, 'selection.ai');
  fs.writeFileSync(f, r.bytes);
  const head = Buffer.from(r.bytes.slice(0, 8)).toString('latin1');
  ok(head.startsWith('%PDF-'), 'starts as a PDF', head);
  ok(r.report.layers === 2 && r.report.layerNames.includes('WALLS') && r.report.layerNames.includes('Notes & Text'), 'two layers reported', JSON.stringify(r.report.layerNames));
  const txt = Buffer.from(r.bytes).toString('latin1');
  ok((txt.match(/\/Type \/OCG/g) || []).length === 2, 'two optional-content groups in the file');
  ok(/\/OCProperties/.test(txt) && /\/Order \[/.test(txt) && /\/ON \[/.test(txt), 'OCProperties with Order and ON (shown, listed)');
  ok(/\/Properties/.test(txt), 'the page lists its layers as properties');
  if (has('pdfinfo')) { const info = execFileSync('pdfinfo', [f]).toString(); ok(/Pages:\s+1/.test(info), 'pdfinfo reads it', info.split('\n')[0]); } else console.log('  (pdfinfo missing)');
  if (has('python3')) {
    const py = `
import re,sys,zlib
b=open(sys.argv[1],'rb').read()
names=re.findall(rb'/Type /OCG /Name \\(([^)]*)\\)',b)
print(len(names), b'|'.join(names).decode('latin1'))
`;
    const out = execFileSync('python3', ['-I', '-c', py, f]).toString().trim();
    ok(/^2 /.test(out), 'python: two OCG names', out);
  }
  // one layer alone is still written as a layer for .ai
  const one = await Vo.buildAi(d, { ids: new Set([[...d.model.values()].find((e) => e.type === 'line').id]) });
  ok(one.report.layers === 1, 'a single layer is written as a layer in .ai', JSON.stringify(one.report));
  ok(JSON.stringify([...d.model.values()]) === before, 'the drawing is unchanged');
});

// ---------------------------------------------------------------------------
// MW.834: block attributes as PDF properties. The file is read back by walking its objects from the cross-reference table.
const { readPdf, readTree, marksOf, checkFile: check } = await import(pathToFileURL(path.join(ROOT, 'tools/cadcraft-test/pdf-tree-read.mjs')).href);
const checkFile = (bytes, label) => check(bytes, label, ok);
const HARD = 'a(b)\\c é Ж 漢';
function makeProps({ copies = 3, extra = false } = {}) {
  const d = new Doc();
  d.addLayer({ name: 'EQUIP', color: 2 });
  d.addLayer({ name: 'OTHER', color: 5 });
  d.change('make', () => {
    d.defineBlock({ name: 'PUMP', base: { x: 0, y: 0 }, entities: [{ type: 'circle', layer: '0', cx: 0, cy: 0, r: 4 }, { type: 'line', layer: '0', x1: -4, y1: 0, x2: 4, y2: 0 }],
      attdefs: [{ tag: 'TAG', def: '', x: -3, y: 6, h: 2 }, { tag: 'SIZE', def: '', x: -3, y: -8, h: 2 }, { tag: 'PARTNO', def: '', x: -3, y: -11, h: 2, invisible: true }] });
    for (let i = 0; i < copies; i++) d.add({ type: 'insert', layer: 'EQUIP', block: 'PUMP', x: 20 * (i % 50), y: 30 * Math.floor(i / 50), sx: 1, sy: 1, rot: 0, attrs: { TAG: 'P-' + (i + 1), SIZE: i === 1 ? HARD : 'DN' + (50 + i), PARTNO: 'X' + i } });
    d.add({ type: 'line', layer: 'OTHER', x1: -10, y1: -20, x2: 60, y2: -20 });
    if (extra) {
      d.defineBlock({ name: 'TWO', base: { x: 0, y: 0 }, entities: [{ type: 'insert', layer: '0', block: 'PUMP', x: 0, y: 0, sx: 1, sy: 1, rot: 0, attrs: { TAG: 'IN', SIZE: 'line1\nline2', PARTNO: '' } }, { type: 'line', layer: '0', x1: -6, y1: -6, x2: 6, y2: 6 }] });
      d.add({ type: 'insert', layer: 'OTHER', block: 'TWO', x: 0, y: 40, sx: 1, sy: 1, rot: 0 });
      d.add({ type: 'insert', layer: 'OTHER', block: 'TWO', x: 30, y: 40, sx: 1, sy: 1, rot: 0 });
      d.defineBlock({ name: 'RACK', base: { x: 0, y: 0 }, entities: [{ type: 'insert', layer: '0', block: 'PUMP', x: 0, y: 0, sx: 1, sy: 1, rot: 0, attrs: { TAG: 'R', SIZE: '', PARTNO: '' } }], attdefs: [{ tag: 'BAY', def: '', x: 0, y: 8, h: 2 }] });
      d.add({ type: 'insert', layer: 'OTHER', block: 'RACK', x: 50, y: 40, sx: 1, sy: 1, rot: 0, attrs: { BAY: 'B1' } });
    }
  });
  return d;
}
const bounds = { minX: -10, minY: -20, maxX: 60, maxY: 50 };
const modelList = (d, blockProps, area = bounds) => Pl.displayList(d, Pl.modelSheet(d, { area, paper: 'iso-a4' }), { shareBlocks: true, blockProps });

await section('MW.834: three blocks, the model', async () => {
  const d = makeProps();
  const made = await Pl.toPdf(modelList(d, true));
  ok(made.report.blockProps === 3, 'the report says 3 blocks', JSON.stringify(made.report));
  const { T } = checkFile(made.bytes, 'model');
  ok(T.blocks.length === 3, 'three elements', String(T.blocks.length));
  const got = T.blocks.map((b) => Object.fromEntries(b.props));
  ok(T.blocks.every((b) => b.props.map((p) => p[0]).join() === 'Block,Layer,TAG,SIZE,PARTNO'), 'Block, Layer, TAG, SIZE, PARTNO in that order', JSON.stringify(T.blocks[0].props));
  ok(got.every((g, i) => g.Block === 'PUMP' && g.Layer === 'EQUIP' && g.TAG === 'P-' + (i + 1) && g.PARTNO === 'X' + i), 'the values', JSON.stringify(got));
  ok(got[1].SIZE === HARD, 'brackets, backslash, accent and non-Latin letters read back', JSON.stringify(got[1].SIZE));
  const off = await Pl.toPdf(modelList(d, false));
  ok(!/StructTreeRoot|MarkInfo|StructParents|MCID/.test(Buffer.from(off.bytes).toString('latin1')) && off.report.blockProps === undefined, 'tick off: no structure tree, nothing reported');
  // the painting is the same: what is left of the marked page after taking the marks out draws the same operators in the same order
  const ops = (bytes) => readPdf(bytes).content(0).split('\n').filter((l) => !/(BDC|EMC)$/.test(l) && l !== 'S').join('\n').replace(/\n(?=\S+ \S+ m\n)/g, '\n');
  ok(ops(made.bytes) === ops(off.bytes), 'same operators in the same order, apart from the marks and where a path is painted');
});

await section('MW.834: nested blocks, layers, two viewports, several sheets, a window, no block', async () => {
  const d = makeProps({ extra: true });
  d.change('sheets', () => {
    const vp = (x) => ({ type: 'viewport', layer: '0', x, y: 100, w: 120, h: 150, cx: 20, cy: 15, s: 1, id: d.nextId++ });
    d.setLayouts(['S1', 'S2'].map((name) => ({ name, paper: { key: 'iso-a4', unit: 'mm', w: 297, h: 210, x0: 0, y0: 0 }, entities: new Map([vp(75), vp(215)].map((v) => [v.id, v])) })));
  });
  const one = await Pl.toPdf(Pl.displayList(d, Pl.layoutSheet(d, d.layouts[0]), { shareBlocks: true, blockProps: true }));
  const { P, T } = checkFile(one.bytes, 'two viewports');
  ok(/OC\/OC|\/OC \/OC/.test(P.content(0)), 'with layers on');
  ok(one.report.blockProps === 7, 'three pumps, the pump inside each of two plain outer blocks, a rack and its pump', String(one.report.blockProps));
  const rack = T.blocks.find((b) => b.props[0][1] === 'RACK'), nested = rack && T.blocks.find((b) => b.parent === rack.n);
  ok(rack && rack.kids.length === 1 && nested && nested.props[0][1] === 'PUMP' && nested.marks.length >= 2 && rack.marks.length >= 2, 'an attributed block inside an attributed block is its child, each with its own ids', JSON.stringify([rack, nested]));
  const inner = T.blocks.filter((b) => b.props[2]?.[1] === 'IN');
  ok(inner.length === 2, 'the inner block of each outer one has its own element');
  ok(T.blocks.filter((b) => b.props.some((p) => p[0] === 'SIZE' && p[1] === 'line1\nline2')).length === 2, 'a multi-line value keeps its line break');
  ok(T.blocks.filter((b) => b.marks.length >= 2 || b.kids.length).length >= 5, 'a block seen twice has one element with two ids');
  const two = await Pl.toPdfPages(d.layouts.map((l) => Pl.displayList(d, Pl.layoutSheet(d, l), { shareBlocks: true, blockProps: true })));
  const r2 = checkFile(two.bytes, 'two sheets');
  ok(two.report.blockProps === T.blocks.filter(() => true).length && r2.T.blocks.length === two.report.blockProps, 'the same elements over two sheets', String(two.report.blockProps));
  const part = await Pl.toPdf(modelList(d, true, { minX: -10, minY: -5, maxX: 8, maxY: 8 }));
  ok(part.report.blockProps === 1, 'a window plot carries only the blocks inside it', String(part.report.blockProps));
  const bare = makeProps({ copies: 0 });
  const none = await Pl.toPdf(modelList(bare, true)), plain = await Pl.toPdf(modelList(bare, false));
  ok(none.report.blockProps === 0 && none.bytes.length === plain.bytes.length && !/StructTreeRoot/.test(Buffer.from(none.bytes).toString('latin1')), 'no block with attributes: no structure tree');
});

await section('MW.834: many blocks and many pages: grouped elements and a balanced number tree', async () => {
  const d = makeProps({ copies: 5000 });
  const list = modelList(d, true, { minX: -10, minY: -20, maxX: 1000, maxY: 3000 });
  const made = await Pl.toPdf(list);
  ok(made.report.blockProps === 5000, '5000 blocks', String(made.report.blockProps));
  const P = readPdf(made.bytes), T = readTree(P);
  ok(T.blocks.length === 5000 && T.top.length <= 64, 'grouped: at most 64 kids at the top', String(T.top.length));
  const small = makeProps({ copies: 2 });
  const many = await Pl.toPdfPages(Array.from({ length: 4200 }, () => modelList(small, true)), { font: false, layers: false });
  const r = readTree(readPdf(many.bytes));
  ok(r.parentTree.size === 4200 && r.blocks.length === 2, '4200 pages: the parent tree holds each, two elements', r.parentTree.size + ' ' + r.blocks.length);
});

await section('MW.834: fills, gradients, wipeouts and masked text inside a block; tiled pages', async () => {
  const d = makeProps({ copies: 2 });
  d.change('more', () => {
    d.defineBlock({ name: 'TAGGED', base: { x: 0, y: 0 }, attdefs: [{ tag: 'K', def: 'v', constant: true, x: 0, y: 9, h: 2 }], entities: [
      { type: 'hatch', layer: '0', solid: true, loops: [[0, 0, 8, 0, 8, 8, 0, 8]] },
      Hg.withGradient({ type: 'hatch', layer: '0', loops: [[10, 0, 18, 0, 18, 8, 10, 8]] }, { n: 'LINEAR', a: 0, c: 1, o: 0, t: 1, c1: '#0000ff', c2: '#ffff00' }),
      { type: 'wipeout', layer: '0', pts: [{ x: 2, y: 2 }, { x: 6, y: 2 }, { x: 6, y: 6 }, { x: 2, y: 6 }] },
      { type: 'text', layer: '0', x: 1, y: 1, h: 2, rot: 0, s: 'T', ha: 'left', va: 'baseline', bgm: { color: 'bg', scale: 1.2 } },
      { type: 'point', layer: '0', x: 20, y: 4 }] });
    d.add({ type: 'insert', layer: 'EQUIP', block: 'TAGGED', x: 40, y: 20, sx: 1, sy: 1, rot: 0, tr: 50 });
  });
  const made = await Pl.toPdf(modelList(d, true));
  const { T } = checkFile(made.bytes, 'fills');
  const tagged = T.blocks.find((b) => b.props[0][1] === 'TAGGED');
  ok(made.report.blockProps === 3 && tagged && tagged.marks.length > 1 && JSON.stringify(tagged.props.slice(2)) === '[["K","v"]]', 'a constant attribute; a block painted in several turns has one element with several ids', JSON.stringify(tagged));
  const Tl = await load('plot-tiles.js');
  const area = { minX: -10, minY: -20, maxX: 60, maxY: 50 };
  const plan = Tl.tilePlan(d, { area, paper: 'iso-a4', portrait: false, n: 0.2, margins: { left: 5, bottom: 5, right: 5, top: 5 }, overlap: 10, skipEmpty: false }, {});
  const lists = Tl.tileSheets(d, plan).map((sh) => Pl.displayList(d, sh, { blockProps: true }));
  const tiled = await Pl.toPdfPages(lists);
  const r = checkFile(tiled.bytes, 'tiled');
  ok(lists.length > 1 && tiled.report.blockProps === 3 && r.T.blocks.length === 3, 'tiled: ' + lists.length + ' pages, one element for each block', String(tiled.report.blockProps));
});

console.log('\n' + pass + ' passed, ' + fail + ' failed' + (opt('--keep', null) ? ' (files in ' + tmp + ')' : ''));
process.exit(fail ? 1 : 0);
