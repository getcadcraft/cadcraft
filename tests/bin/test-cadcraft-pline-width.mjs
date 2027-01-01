#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-cadcraft-pline-width.mjs — PLINE's Width and Halfwidth (commands.js drawnWidths, askWidths): a starting and an ending width for the next segment,
 * the ones after it go on with the ending width; typed, in a LISP routine, undone, closed, with arcs, and through DXF.
 * Usage: node bin/test-cadcraft-pline-width.mjs        (npm test; or node tests/bin/test-cadcraft-pline-width.mjs from the clone)
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const MIRROR = path.join(ROOT, 'public_html/assets/apps/cadcraft/dev');
const APP = fs.existsSync(MIRROR) ? MIRROR : path.join(ROOT, '..', 'app');
const load = (f) => import(pathToFileURL(path.join(APP, f)).href);
(await load('i18n.js')).init({ strings: JSON.parse(fs.readFileSync(path.join(APP, 'lang/en.json'), 'utf8')) });
const { Doc } = await load('doc.js');
const Cmd = await load('commands.js');
await load('cmdline-cmds.js');
const DXF = await load('dxf.js');
const { polyBands } = await load('walk.js');
const { txEntity, mScale, mTranslate, mMirror } = await load('geom.js');
const { installLisp } = await load('lisp/install.js');
if (!installLisp.ctx) installLisp({ def: Cmd.commandRegistry.add, lookup: Cmd.lookup, commands: new Map(), aliases: new Map() });

let passed = 0, failed = 0;
const same = (got, want, what) => { const g = JSON.stringify(got), w = JSON.stringify(want); if (g === w) passed++; else { failed++; console.log(`  FAIL ${what}\n       wanted: ${w}\n       got:    ${g}`); } };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
function start() {
  const doc = new Doc(), said = [];
  const host = { cursor: { x: 0, y: 0 }, selection: new Set(), print: (s) => said.push(String(s)), prompt() {}, preview() {}, onCommand() {}, setSelection(s) { this.selection = new Set(s); }, pickAt: () => null, settings: {} };
  return { doc, said, eng: new Cmd.Engine(doc, host) };
}
/** The one polyline as [its own width, then each vertex's "start end" width], nothing where there is none. */
const widths = (doc) => { const e = doc.all()[0]; return !e || doc.all().length !== 1 ? doc.all().length + ' objects' : [e.w ?? null, ...e.pts.map((p) => ('sw' in p || 'ew' in p ? p.sw + ' ' + p.ew : ''))]; };
async function typed(line, end = true) {
  const h = start(), [name, ...rest] = line.split(' ');
  h.eng.run(name); await wait(2);
  for (const a of rest) { h.eng.text(a === '-' ? '' : a); await wait(2); }
  h.prompt = h.eng.running ? h.eng.promptText() : '';
  if (end && h.eng.running) { h.eng.text(''); await wait(2); }
  return h;
}
const drawn = async (line) => widths((await typed(line)).doc);

same(await drawn('PLINE 0,0 10,0 10,10'), [null, '', '', ''], 'no width asked: none kept');
same(await drawn('PLINE 0,0 W 2 2 10,0 10,10'), [2, '', '', ''], 'the same width all along is the polyline\'s own');
same(await drawn('PLINE 0,0 W 2 - 10,0 10,10'), [2, '', '', ''], 'Enter at the ending width takes the starting one');
same(await drawn('PLINE 0,0 H 1 - 10,0 10,10'), [2, '', '', ''], 'Halfwidth is half of it');
same(await drawn('PLINE 0,0 10,0 W 2 0 15,0'), [null, '0 0', '2 0', '0 0'], 'an arrow at the end of a line');
same(await drawn('PLINE 0,0 W 0 2 10,0 20,0'), [null, '0 2', '2 2', '2 2'], 'the next segment goes on with the ending width');
same(await drawn('PLINE 0,0 W 1 1 10,0 W 0 0 20,0'), [null, '1 1', '0 0', '0 0'], 'back to no width');
same(await drawn('PLINE 0,0 W 0 0 10,0 20,0'), [null, '', '', ''], 'a width of 0 is none');
same(await drawn('PLINE 0,0 W -1 2 2 10,0 20,0'), [2, '', '', ''], 'a width below 0 is asked again');
same(await drawn('PLINE 0,0 W 0 2 10,0 20,0 U U 10,0'), [null, '0 2', '2 2'], 'Undo gives the segment its widths back');
same(await drawn('PLINE 0,0 W 2 2 10,0 10,10 C'), [2, '', '', ''], 'Close: the closing segment has the width too');
same(await drawn('PLINE 0,0 10,0 10,10 W 0 2 C'), [null, '0 0', '0 0', '0 2'], 'Close: a width for the closing segment only');
same(await drawn('PLINE 0,0 10,0 A W 1 - 10,10'), [null, '0 0', '1 1', '1 1'], 'with an arc');
{
  const h = await typed('PLINE 0,0', false); same(h.prompt.replace(/\s*:?\s*$/, ''), 'Specify next point [Arc/Halfwidth/Undo/Width/Fill]', 'the prompt names both'); h.eng.escape();
  const g = await typed('PLINE 0,0 W 0 4', false), p = g.eng.previewFn?.({ x: 10, y: 0 }) || []; same([p[0]?.pts[0].sw, p[0]?.pts[0].ew], [0, 4], 'the width shows before the click'); g.eng.escape();
  const k = await typed('PLINE 0,0 W 0 4 10,0', false); k.eng.escape(); await wait(5); same(widths(k.doc), [null, '0 4', '4 4'], 'Esc keeps the segments with their widths');
}
{
  const { doc } = await typed('PLINE 0,0 W 0 2 10,0'), b = polyBands(doc.all()[0]); same([b?.loops.length, b?.plain.length], [1, 0], 'it is drawn as a filled band');
  const e = DXF.readDxf(DXF.writeDxf(doc).text).entities[0]; same([e.type, e.pts.map((q) => q.sw + ' ' + q.ew)], ['poly', ['0 2', '2 2']], 'and comes back from DXF');
  doc.undo(); same(doc.all().length, 0, 'one undo step');
}
{
  const run = async (text) => { const h = start(); await Promise.race([installLisp.ctx.runHidden(h.eng, '_LISPEVAL', text, { kind: 'eval', text }), wait(1000)]); return [h.said.find((s) => /; error:/.test(s)) || '', widths(h.doc)]; };
  same(await run('(command "_.PLINE" "0,0" "10,0" "_W" "2" "0" "15,0" "")'), ['', [null, '0 0', '2 0', '0 0']], 'an arrow in a LISP routine');
  same(await run('(command "_.PLINE" \'(0.0 0.0) "_Width" 1.5 1.5 \'(10.0 0.0) \'(10.0 10.0) "_Close")'), ['', [1.5, '', '', '']], 'a closed outline with a width in a LISP routine');
  same(await run('(command "_.PLINE" "0,0" "_H" 1 1 "10,0" "")'), ['', [2, '', '']], 'Halfwidth in a LISP routine');
}
{   // moved, mirrored and scaled: the widths come along
  const arrow = (await typed('PLINE 0,0 10,0 W 2 0 15,0')).doc.all()[0], band = (await typed('PLINE 0,0 W 2 2 10,0 10,10')).doc.all()[0], of = (e) => [e.w ?? null, ...e.pts.map((p) => ('sw' in p ? p.sw + ' ' + p.ew : ''))];
  same(of(txEntity(arrow, mTranslate(5, 5))), [null, '0 0', '2 0', '0 0'], 'MOVE keeps the arrow');
  same(of(txEntity(arrow, mMirror({ x: 0, y: 0 }, { x: 0, y: 1 }))), [null, '0 0', '2 0', '0 0'], 'MIRROR keeps it');
  same([of(txEntity(arrow, mScale(3))), of(txEntity(band, mScale(3)))], [[null, '0 0', '6 0', '0 0'], [6, '', '', '']], 'SCALE makes both kinds of width larger');
  const plain = (await typed('PLINE 0,0 10,0')).doc.all()[0]; same('w' in txEntity(plain, mScale(3)), false, 'no width stays no width');
}

console.log(`${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
