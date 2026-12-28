// SPDX-License-Identifier: Apache-2.0
/**
 * test-mw1762.mjs — Node checks: the typed ORI word, the slider path for PDF underlays (copy of a shared block, one undo step),
 * the values through DWG and DXF, and the contrast of a plotted underlay.
 *   node tools/cadcraft-test/test-mw1762.mjs
 */
const D = new URL('../../public_html/assets/apps/cadcraft/dev/', import.meta.url).href;
const load = (f) => import(D + f);
const { Doc } = await load('doc.js');
const { snapWord } = await load('commands.js');
const { pdfBlock, pdfFrame } = await load('pdfmodel.js');
const { adjustPdfs } = await load('pdfunder.js');
const { emitPdf } = await load('pdf-emit.js');
const { saveDwg } = await load('dwg-save.js');
const { readDwg } = await load('dwg/read.js');
const { importDwg } = await load('dwg-import.js');
const { readDxf } = await load('dxf.js');
const { writeDxf2000 } = await load('dxf2000.js');   // SAVE's DXF (R12 has no underlay object)
let pass = 0, fail = 0;
const ok = (c, m, extra = '') => { if (c) pass++; else fail++; console.log((c ? '  ok   ' : '  FAIL ') + m + (extra !== '' ? ' — ' + extra : '')); };

ok(snapWord('ORI')?.kind === 'origin' && snapWord('origin')?.kind === 'origin' && snapWord('or') === null, 'ORI and ORIGIN name the Origin snap');

const d = new Doc();
const blk = pdfBlock('*P1', { file: 'a.pdf', page: 1, w: 300, h: 200, fade: 0, contrast: 50, mono: false });
d.change('setup', () => {
  d.defineBlock(blk);
  for (const x of [0, 400]) d.add({ type: 'insert', block: '*P1', layer: '0', x, y: 0, sx: 1, sy: 1, rot: 0 });
});
const refs = () => [...d.model.values()].filter((e) => e.type === 'insert');
const values = (doc) => [...doc.model.values()].filter((e) => e.type === 'insert').map((e) => { const f = pdfFrame(doc.blocks.get(e.block))?.pdf; return f ? [f.fade || 0, f.contrast ?? 50, !!f.mono] : e.block; });
const n = d.undoStack.length;
adjustPdfs(d, [refs()[0]], { fade: 40 });
ok(refs()[0].block !== refs()[1].block && JSON.stringify(values(d)) === '[[40,50,false],[0,50,false]]', 'a shared block is copied before one reference is changed', JSON.stringify(values(d)));
adjustPdfs(d, refs(), { fade: 35, contrast: 80, mono: true });
const want = '[[35,80,true],[35,80,true]]';
ok(JSON.stringify(values(d)) === want && d.undoStack.length === n + 2, 'several at once, one undo step', JSON.stringify(values(d)));
ok(adjustPdfs(d, refs(), { fade: 35 }) === 0 && d.undoStack.length === n + 2, 'an unchanged value makes no undo step');

const through = (load2) => { const e = new Doc(); e.load(load2()); return values(e); };
const a = through(() => importDwg(readDwg(saveDwg(d, { version: '2018' }).bytes), { versionTag: 'x' }));
ok(JSON.stringify(a) === want, 'DWG keeps fade, contrast and monochrome', JSON.stringify(a));
const b = through(() => readDxf(writeDxf2000(d, { version: '2018' }).text));
ok(JSON.stringify(b) === want, 'DXF keeps them', JSON.stringify(b));

const cols = (contrast) => {
  const got = [];
  const o = { stroke: (c) => got.push(c), fill: (c) => got.push(c), text: (c) => got.push(c) };
  const shapes = ['#000000', '#ff0000', '#808080'].map((c) => ({ stroke: c, lw: 1, subs: [{ ops: [['M', 0, 0], ['L', 9, 9]] }] }));
  emitPdf({ shapes, texts: [{ x: 0, y: 0, h: 5, rot: 0, s: 'x' }] }, { m: [1, 0, 0, 1, 0, 0], contrast }, o);
  return got.join(' ');
};
ok(cols(50) === 'ink #ff0000 #808080 ink', 'plot: contrast 50 leaves the colours as the file has them', cols(50));
ok(cols(30) === '#1a1a1a #e61a1a #808080 #1a1a1a', 'plot: contrast 30 pulls towards mid grey, as the screen does', cols(30));
ok(cols(80) !== cols(30) && cols(80).startsWith('ink '), 'plot: contrast 80 differs from 30', cols(80));
console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
