#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-cadcraft-drafting-line.mjs — ORTHO, SNAP, -OSNAP, COLOR and REDRAW at the command line and from LISP routines (drafting-line-cmd.js).
 * Usage: node bin/test-cadcraft-drafting-line.mjs        (npm test; or node tests/bin/test-cadcraft-drafting-line.mjs from the clone)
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
const { installLisp } = await load('lisp/install.js');
if (!installLisp.ctx) installLisp({ def: Cmd.commandRegistry.add, lookup: Cmd.lookup, commands: new Map(), aliases: new Map() });

let passed = 0, failed = 0;
const same = (got, want, what) => { const g = JSON.stringify(got), w = JSON.stringify(want); if (g === w) passed++; else { failed++; console.log(`  FAIL ${what}\n       wanted: ${w}\n       got:    ${g}`); } };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const L = await load('drafting-line-cmd.js');
const { gridOf } = await load('gridspec.js');
const { runInput } = await load('agents.js');
const { View } = await load('view.js');
/** A drawing and a page with the status bar's buttons. */
function start() {
  const doc = new Doc(), said = [], on = { ortho: false, gsnap: false, grid: true }, snaps = { on: true, kinds: ['end', 'cen'] };
  const host = { on, snaps, drawn: 0, menus: 0, cursor: { x: 0, y: 0 }, selection: new Set(), print: (s) => said.push(String(s)), prompt() {}, preview() {}, onCommand() {}, setSelection(s) { this.selection = new Set(s); }, pickAt: () => null, view: { scale: 1 },
    getToggle: (k) => on[k], setToggle(k, v) { on[k] = v; }, getSnapState: () => ({ on: snaps.on, kinds: [...snaps.kinds] }), setSnapState(kinds, v) { snaps.kinds = [...kinds]; snaps.on = v; }, redraw() { this.drawn++; }, openSnapKinds() { this.menus++; } };
  return { doc, said, host, on, snaps, eng: new Cmd.Engine(doc, host) };
}
async function run(name, answers = [], h = start()) {
  h.said.length = 0;
  h.eng.run(name); await wait(2);
  for (const a of answers) { h.eng.text(a); await wait(2); }
  h.ask = h.eng.running ? h.eng.promptText() : '';
  if (h.ask) { h.eng.escape(); await wait(2); }
  return h;
}
const lisp = async (h, code) => { await installLisp.ctx.runHidden(h.eng, '_LISPEVAL', code, { kind: 'eval', text: code }); await wait(5); return h.said.find((s) => /; error/.test(s)) || (h.eng.running ? 'still asks: ' + h.eng.promptText() : 'ok'); };

// ORTHO and SNAP
{ const h = await run('ORTHO', ['ON']); same([h.on.ortho, h.said.at(-1)], [true, 'Ortho on.'], 'ORTHO ON'); await run('ORTHO', [''], h); same(h.on.ortho, true, 'Enter keeps it'); await run('ORTHO', ['OFF'], h); same(h.on.ortho, false, 'ORTHO OFF'); }
{ const h = await run('SNAP', ['ON']); same([h.on.gsnap, gridOf(h.doc.meta).set], [true, false], 'SNAP ON: the grid stays as it is'); await run('SNAP', ['OFF'], h); same(h.on.gsnap, false, 'SNAP OFF'); }
{ const h = await run('SNAP', ['5']); same([h.on.gsnap, gridOf(h.doc.meta).step, h.said.some((s) => s.includes('the grid has that spacing now: 5'))], [true, 5, true], 'SNAP 5: on, with the grid at 5, and it says so'); h.eng.run('U'); await wait(5); same(gridOf(h.doc.meta).set, false, 'undo gives the grid back'); }
{ const h = await run('SNAP', ['0']); same([h.on.gsnap, h.ask.startsWith('Specify snap spacing')], [false, true], 'a spacing of 0 is refused, and it asks again'); }
{ const h = await run('SNAP', ['']); same([h.on.gsnap, h.ask], [false, ''], 'Enter changes nothing'); }

// -OSNAP
same(['END,MID,INT', '_endp,_cen', 'NONE', 'off', 'END,foo', 'END,NONE', '_end,_ext,_appint'].map(L.osnapModes), [{ n: 35, left: [] }, { n: 5, left: [] }, { n: 0, left: [] }, { n: 0, left: [] }, { bad: 'foo' }, { bad: 'none' }, { n: 1, left: ['EXT', 'APPINT'] }], 'the words');
{ const h = await run('-OSNAP', ['MID,INT']); same([h.snaps, h.said.at(-1)], [{ on: true, kinds: ['mid', 'int'] }, 'Object snaps: MID,INT.'], '-OSNAP with names'); await run('-OSNAP', ['NONE'], h); same([h.snaps, h.said.at(-1)], [{ on: false, kinds: ['mid', 'int'] }, 'Object snaps: NONE.'], 'NONE: off, and F3 brings the same ones back'); await run('-OSNAP', [''], h); same(h.snaps.on, false, 'Enter keeps it off'); }
{ const h = start(); h.snaps.kinds = []; await run('-OSNAP', [''], h); same(h.snaps, { on: true, kinds: [] }, 'Enter with none ticked changes nothing'); await run('-OS', ['END,EXT'], h); same([h.snaps, h.said.some((s) => s.includes('no object snap EXT'))], [{ on: true, kinds: ['end'] }, true], '-OS, and a snap CadCraft does not have: left out, with a word'); await run('-OSNAP', ['PAR'], h); same(h.snaps.kinds, ['end'], 'only such a one: the snaps stay'); }
{ const h = await run('-OSNAP', ['FOO']); same([h.snaps.kinds, h.said.some((s) => s.startsWith('foo is not')), !!h.ask], [['end', 'cen'], true, true], 'a wrong word is refused, and it asks again'); }
{ const h = await run('OSNAP'); same([h.host.menus, h.ask], [1, ''], 'OSNAP typed by a person opens the menu'); }

// COLOR
for (const [typed, want] of [['1', 1], ['red', 1], ['_Green', 3], ['ByBlock', 0], ['255,0,10', '#ff000a'], ['#00ff00', '#00ff00'], ['RGB:1,2,3', '#010203'], ['_bylayer', null]]) same((await run('COLOR', [typed])).doc.current.color, want, 'COLOR ' + typed);
{ const h = await run('COLOR', ['5']); await run('COLOR', [''], h); same(h.doc.current.color, 5, 'Enter keeps the color'); await run('COL', ['bylayer'], h); same(h.doc.current.color, null, 'ByLayer'); await run('COLOR', ['300'], h); same([h.doc.current.color, h.said.some((s) => s.startsWith('300 is not a color')), !!h.ask], [null, true, true], 'a wrong one is refused, and it asks again'); await run('COLOR', ['T', '1,2,3'], h); same(h.doc.current.color, '#010203', 'Truecolor'); }

// REDRAW, and 'ORTHO inside another command
{ const h = await run('REDRAW'); same([h.host.drawn, h.ask], [1, ''], 'REDRAW'); }
{ const h = start(); h.eng.run('LINE'); await wait(2); for (const a of ['0,0', "'ORTHO", 'ON', '10,0', '']) { h.eng.text(a); await wait(3); } same([h.on.ortho, h.doc.all().map((e) => [e.x1, e.y1, e.x2, e.y2])], [true, [[0, 0, 10, 0]]], "'ORTHO inside LINE"); }

// LISP routines
{
  const h = start(), line = ' (command "_.LINE" "0,0" "1,1" "")';
  same(await lisp(h, '(command "_.OSNAP" "_NONE")' + line), 'ok', 'LISP: OSNAP NONE asks at the command line');
  same([h.snaps.on, h.host.menus, h.doc.all().length], [false, 0, 1], 'it turned the snaps off, opened no menu, and the line after it was drawn');
  same(await lisp(h, '(command "_.-OSNAP" "_END,_MID") (command "_.ORTHO" "_ON") (command "_.SNAP" 2.5) (command "_.COLOR" 3) (command "_.REDRAW")' + line), 'ok', 'LISP: all five in a row');
  same([h.snaps, h.on, gridOf(h.doc.meta).step, h.doc.all().at(-1).color], [{ on: true, kinds: ['end', 'mid'] }, { ortho: true, gsnap: true, grid: true }, 2.5, 3], 'and each did its work');
}
{   // a wrong word stops the routine there: it does not take the commands after it as more answers
  for (const code of ['(command "_.-OSNAP" "_FOO")', '(command "_.COLOR" "999")', '(command "_.ORTHO" "_FOO")']) { const h = start(), r = await lisp(h, code + ' (command "_.LINE" "0,0" "1,1" "")'); same([r.includes('; error'), h.doc.all().length, !!h.eng.running], [true, 0, false], code); }
  const h = start(); same(await lisp(h, '(command "_.OSNAP" "_END,_INT,_EXT") (command "_.LINE" "0,0" "1,1" "")'), 'ok', 'a snap we do not have does not stop it'); same([h.snaps.kinds, h.doc.all().length], [['end', 'int'], 1], 'the others are set and the line is drawn');
  await lisp(h, '(command "_.OSNAP") (command "_.LINE" "0,0" "1,1" "")'); same([h.host.menus, h.doc.all().length], [1, 2], 'OSNAP with nothing after it: the menu, and the line');
}
// scripts
const script = async (text, h = start()) => { h.r = await runInput(h.eng, h.doc, h.host, text, { capture: () => () => {} }); await wait(3); return [h.r.waiting, h.doc.all().length, h]; };
for (const [text, test] of [['OSNAP END\nLINE 0,0 5,5 \n', (h) => h.snaps.kinds.join() === 'end' && !h.host.menus], ['-OSNAP NONE LINE 0,0 5,5 \n', (h) => !h.snaps.on], ['COLOR 1 LINE 0,0 5,5 \n', (h) => h.doc.all()[0].color === 1], ['-COLOR T 255,0,0\nLINE 0,0 5,5 \n', (h) => h.doc.all()[0].color === '#ff0000'],
  ['OSNAP\nLINE 0,0 5,5 \n', (h) => h.host.menus === 1], ['OSNAP\nINSERT\n\nLINE 0,0 5,5 \n', (h) => h.host.menus === 1], ['ORTHO ON SNAP 2 LINE 0,0 5,5 \n', (h) => h.on.ortho && h.on.gsnap]]) { const [waits, n, h] = await script(text); same([waits, n, test(h)], [null, 1, true], 'script: ' + text.trim().replace(/\n/g, ' | ')); }

// the spacing Grid snap goes by (view.js): also while the grid is hidden, and automatic on a sheet
{
  const step = Object.getOwnPropertyDescriptor(View.prototype, 'gridStep').get;
  const at = (doc, zoom) => step.call({ doc, zoom });
  const h = await run('SNAP', ['7']);
  same([at(h.doc, 1), at(h.doc, 0.01), at(new Doc(), 1), at(new Doc(), 2), at({ inModel: false, meta: h.doc.meta }, 3)], [7, 7, 20, 10, 7], 'its own spacing, or the automatic one for this zoom');
}

console.log(`${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
