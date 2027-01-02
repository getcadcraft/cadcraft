#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-cadcraft-all-last.mjs — ALL and Last where objects are asked for, also as scripts and LISP routines write them: _ALL, _L (commands.js).
 * Usage: node bin/test-cadcraft-all-last.mjs        (npm test; or node tests/bin/test-cadcraft-all-last.mjs from the clone)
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
const { runInput } = await load('agents.js');
await load('spline-cmd.js');
function start() {
  const doc = new Doc(), said = [];
  doc.change('x', () => { doc.add({ type: 'circle', cx: 50, cy: 50, r: 2, layer: '0' }); doc.add({ type: 'line', x1: 0, y1: 20, x2: 10, y2: 20, layer: '0' }); doc.add({ type: 'line', x1: 0, y1: 0, x2: 10, y2: 0, layer: '0' }); });
  const host = { cursor: { x: 0, y: 0 }, selection: new Set(), print: (s) => said.push(String(s)), prompt() {}, preview() {}, onCommand() {}, setSelection(s) { this.selection = new Set(s); }, pickAt: () => null, view: { scale: 1 }, settings: {} };
  return { doc, said, host, eng: new Cmd.Engine(doc, host) };
}
const told = (h) => h.doc.all().map((e) => (e.type === 'line' ? [e.x1, e.y1, e.x2, e.y2].join(',') : e.type));
const lisp = async (code, h = start()) => { await installLisp.ctx.runHidden(h.eng, '_LISPEVAL', code, { kind: 'eval', text: code }); await wait(5); const err = h.said.find((s) => /; error/.test(s)); return err || (h.eng.running ? 'still asks: ' + h.eng.promptText() : told(h)); };
const script = async (text, h = start()) => { const r = await runInput(h.eng, h.doc, h.host, text, { capture: () => () => {} }); await wait(3); return r.waiting ? 'still asks: ' + r.waiting.prompt : told(h); };
const typed = async (answers, h = start()) => { for (const a of answers) { h.eng.text(a); await wait(3); } const ask = h.eng.running ? h.eng.promptText() : ''; if (ask) { h.eng.escape(); await wait(2); } return ask ? 'still asks: ' + ask : told(h); };
const TWO = ['circle', '0,20,10,20'];

// at "Select objects"
for (const all of ['_ALL', '_all', 'ALL', '_All']) same(await lisp(`(command "_.ERASE" "${all}" "")`), [], 'LISP: ERASE ' + all);
for (const last of ['_L', '_LAST', 'L', '_last']) same(await lisp(`(command "_.ERASE" "${last}" "")`), TWO, 'LISP: ERASE ' + last);
same(await script('_.ERASE\n_ALL\n\n'), [], 'a script: _ALL');
same(await script('_.ERASE _L \n'), TWO, 'a script: _L');
same(await typed(['ERASE', '_ALL', '']), [], 'typed: _ALL');
same(await lisp('(command "_.MOVE" "_L" "" "0,0" "5,5")'), [...TWO, '5,5,15,5'], 'LISP: MOVE _L');
same(await lisp('(command "_.ERASE" "_ALL" "_R" "_L" "")'), ['0,0,10,0'], 'LISP: everything, then Remove and the last: that one stays');
same(await typed(['ERASE', 'ALL', 'R', 'ALL', 'A', 'L', '']), TWO, 'typed: Remove and ALL, then Add and the last');

// where one object is asked for
same(await lisp('(command "_.PEDIT" "_L" "_Y" "_W" 1 "")').then((r) => r.at(-1)), 'poly', 'LISP: PEDIT _L');
same(await lisp('(command "_.BREAK" "_L" "_F" "2,0" "4,0")'), [...TWO, '0,0,2,0', '4,0,10,0'], 'LISP: BREAK _L');
same(await typed(['BREAK', 'L', 'F', '2,0', '4,0']), [...TWO, '0,0,2,0', '4,0,10,0'], 'typed: BREAK, L');
{ const h = start(); h.eng.run('BREAK'); await wait(2); h.eng.text('LX'); await wait(2); same([h.eng.running, h.doc.all().length], ['BREAK', 3], 'another word is refused as before'); h.eng.escape(); await wait(2); }
{ const h = { ...start() }; h.doc.change('x', () => { for (const e of h.doc.all()) h.doc.remove(e.id); }); h.eng.run('BREAK'); await wait(2); h.eng.text('_L'); await wait(2); same(h.eng.running, 'BREAK', 'an empty drawing: asked again'); h.eng.escape(); await wait(2); }

// TRIM and EXTEND: L is no piece to cut; Last is the newest object that shows
{ const h = start(); await script('TRIM\n_L\n\n', h); same([told(h), h.said.some((l) => /erased|Trimmed/i.test(l))], [['circle', '0,20,10,20', '0,0,10,0'], false], 'a script: TRIM in Quick mode, _L cuts nothing'); }
{ const h = start(); await typed(['TRIM', 'L', ''], h); same(told(h), ['circle', '0,20,10,20', '0,0,10,0'], 'typed: TRIM, L cuts nothing'); }
const hid = (patch) => { const h = start(); h.doc.addLayer({ name: 'Other' }); h.doc.change('x', () => { const e = h.doc.all()[2]; h.doc.update(e.id, { ...e, layer: 'Other' }); }); h.doc.setLayer('Other', patch); return h; };
for (const [patch, want] of [[{ on: false }, ['circle', '0,0,10,0']], [{ frozen: true }, ['circle', '0,0,10,0']], [{ locked: true }, ['circle', '0,20,10,20', '0,0,10,0']]]) same(await lisp('(command "_.ERASE" "_L" "")', hid(patch)), want, 'ERASE _L, the newest object on a layer with ' + JSON.stringify(patch));
{ const h = hid({ locked: true }); await lisp('(command "_.ERASE" "_L" "")', h); same(h.said.includes('That object is on a locked layer.'), true, 'and it says why'); }
{ const h = hid({ on: false }); h.eng.run('BREAK'); await wait(2); const w = h.eng.waiting; h.eng.text('L'); await wait(2); same(h.eng.waiting !== w && w.kind, 'entity', 'BREAK, L'); h.eng.text('F'); await wait(2); h.eng.text('2,20'); await wait(2); h.eng.text('4,20'); await wait(3); same(told(h).sort(), ['0,0,10,0', '0,20,2,20', '4,20,10,20', 'circle'], 'the newest that shows was broken, not the hidden one'); }
{   // solids picked beside the objects (MASSPROP, LIST)
  const h = start(), solids = Object.assign(new Set(), { left: 1, all() { this.add(7); this.add(8); return 2; }, take(ids, out) { for (const i of ids) out ? this.delete(i) : this.add(i); } });
  const c = h.eng.c, p = c.select('x', { solids }); await wait(2);
  for (const a of ['ALL', 'R', 'ALL']) { h.eng.text(a); await wait(2); }
  same([solids.size, solids.left, h.said.at(-1)], [0, 0, '5 removed'], 'Remove and ALL: the solids too'); h.eng.text(''); await p.catch(() => {});
}

console.log(`${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
