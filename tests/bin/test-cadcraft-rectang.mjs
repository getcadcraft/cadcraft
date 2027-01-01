#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-cadcraft-rectang.mjs — RECTANG with Chamfer, Fillet, Width, Area, Dimensions and Rotation (commands.js).
 * Usage: node bin/test-cadcraft-rectang.mjs        (npm test; or node tests/bin/test-cadcraft-rectang.mjs from the clone)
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
const R = (v) => +(+v).toFixed(4) + 0;
const poly = (e) => (e.closed ? '' : 'open ') + e.pts.map((p) => [R(p.x), R(p.y), ...(p.b ? ['b' + R(p.b)] : [])].join(',')).join(' ') + (e.w ? ' w' + R(e.w) : '');
function start(meta = {}) {
  const doc = new Doc(), said = [];
  Object.assign(doc.meta, meta);
  const host = { cursor: { x: 0, y: 0 }, selection: new Set(), shown: [], print: (s) => said.push(String(s)), prompt() {}, preview(l) { this.shown = l || []; }, onCommand() {}, setSelection(s) { this.selection = new Set(s); }, pickAt: () => null, view: { scale: 1 } };
  return { doc, said, host, eng: new Cmd.Engine(doc, host) };
}
/** RECTANG with these answers: text typed, { x, y } clicked; the same drawing and session again with `h`. */
async function run(answers, h = start(), name = 'RECTANG') {
  const had = h.doc.all().length;
  h.eng.run(name); await wait(2);
  for (const a of answers) { if (typeof a === 'string') h.eng.text(a); else { h.host.cursor = a; h.eng.click(a, a); } await wait(2); }
  h.ask = h.eng.running ? h.eng.promptText() : '';
  h.made = h.doc.all().slice(had).map(poly);
  if (h.ask) h.eng.escape();
  await wait(2);
  return h;
}
const after = async (...a) => { const h = await run(...a); return h.ask ? 'still asks: ' + h.ask : h.made; };
const c5 = R(Math.SQRT2 - 1), area = (e) => { const f = []; e.pts.forEach((p, i) => { const q = e.pts[(i + 1) % e.pts.length]; f.push((p.x * q.y - p.y * q.x) / 2); if (p.b) { const L = Math.hypot(q.x - p.x, q.y - p.y), t = 4 * Math.atan(p.b), r = L / 2 / Math.sin(t / 2); f.push(r * r * (t - Math.sin(t)) / 2); } }); return R(Math.abs(f.reduce((s, v) => s + v, 0))); };

same(await after(['0,0', '20,10']), ['0,0 20,0 20,10 0,10'], 'two corners, as before');
const plain = ['0,0 20,0 20,10 0,10'], round2 = [`0,2,b${c5} 2,0 18,0,b${c5} 20,2 20,8,b${c5} 18,10 2,10,b${c5} 0,8`];

same(await after(['0,0', '20,10']), plain, 'two corners, as before');
same(await after(['0,0', '@20,10']), plain, 'the second one from the first, as before');

// corners and width
same(await after(['FI', '2', '0,0', '20,10']), round2, 'Fillet: round corners');
same(await after(['C', '2', '', '0,0', '20,10']), ['0,2 2,0 18,0 20,2 20,8 18,10 2,10 0,8'], 'Chamfer: Enter takes the first distance for the second');
same(await after(['C', '1', '3', '0,0', '20,10']), ['0,1 3,0 19,0 20,3 20,9 17,10 1,10 0,7'], 'Chamfer with two distances');
same(await after(['C', '0', '3', '0,0', '20,10']), plain, 'a chamfer with one distance 0 cuts nothing');
same(await after(['W', '.5', '0,0', '20,10']), ['0,0 20,0 20,10 0,10 w0.5'], 'Width');
same(await after(['FI', '5', '0,0', '20,10']), [`0,5,b${c5} 5,0 15,0,b${c5} 20,5,b${c5} 15,10 5,10,b${c5}`], 'a fillet of half the height: round ends');
same(await after(['FI', '1', 'S', '0,0', '5']), [`0,1,b${c5} 1,0 4,0,b${c5} 5,1 5,4,b${c5} 4,5 1,5,b${c5} 0,4`], 'Square takes them too');
{ const h = await run(['FI', '6', '0,0', '20,10']); same([h.made, h.said.some((s) => s.startsWith('The corners do not fit'))], [plain, true], 'corners that do not fit: square ones, and it says so'); }
{
  const h = await run(['FI', '2', '0,0', '20,10']); await run(['0,0', '20,10'], h);
  same([h.made, h.said.includes('Current rectangle settings: fillet 2')], [round2, true], 'the next rectangle keeps them, and the command says so');
  await run(['C', '2', '', '0,0', '20,10'], h); same(h.made, ['0,2 2,0 18,0 20,2 20,8 18,10 2,10 0,8'], 'Chamfer takes the place of Fillet');
  const n = h.said.length; await run(['C', '0', '', '0,0', '20,10'], h); await run(['0,0', '20,10'], h);
  same([h.made, h.said.slice(n).filter((s) => s.startsWith('Current')).length], [plain, 1], '0 turns it off');
}
{ const h = start(); h.eng.run('RECTANG'); await wait(2); for (const a of ['FI', '2', '0,0']) { h.eng.text(a); await wait(2); } same(h.eng.preview({ x: 20, y: 10 }).map(poly), round2, 'the preview has the corners'); }

// size
same(await after(['0,0', 'D', '20', '10', { x: 5, y: 5 }]), plain, 'Dimensions: length, width, and a click for the direction');
same(await after(['0,0', 'D', '20', '10', { x: -5, y: -5 }]), ['0,0 -20,0 -20,-10 0,-10'], 'to the left and down');
same(await after(['0,0', 'A', '200', 'L', '20']), plain, 'Area by the length');
same(await after(['0,0', 'A', '200', 'W', '10']), plain, 'Area by the width');
same(await after(['0,0', 'A', '200', '', '20']), plain, 'Enter: by the length');
for (const [o, what] of [[['FI', '2'], 'round'], [['C', '1', '3'], 'cut']]) { const h = await run([...o, '0,0', 'A', '200', 'L', '20']); same(area(h.doc.all()[0]), 200, `Area with ${what} corners: what is left is that area`); }
same(await after(['0,0', 'D', '0', '5']), 'still asks: Specify other corner point [Area/Dimensions/Rotation]:', 'a length of 0 is refused, and it asks again');

// turned
same(await after(['0,0', 'R', '90', { x: -10, y: 20 }]), ['0,0 0,20 -10,20 -10,0'], 'Rotation');
same(await after(['0,0', 'R', '30', 'D', '20', '10', { x: 1, y: 5 }]), ['0,0 17.3205,10 12.3205,18.6603 -5,8.6603'], 'Rotation, then Dimensions');
same(await after(['0,0', 'R', '30', 'A', '200', 'L', '20']), ['0,0 17.3205,10 12.3205,18.6603 -5,8.6603'], 'Rotation, then Area');
{ const h = await run(['0,0', 'R', '90', '-10,20']); await run(['S', '0,0', { x: 5, y: 5 }], h); await run(['0,0', 'R', '0', '20,10'], h); same(h.made, plain, 'Rotation 0 turns it back'); }

// a script, feet and inches, a LISP routine, undo
same(await after(['FI', "1'", '0,0', "10',5'"], start({ units: 'inches', lunits: 4 })), [`0,12,b${c5} 12,0 108,0,b${c5} 120,12 120,48,b${c5} 108,60 12,60,b${c5} 0,48`], 'a radius in feet');
{
  const h = start(), code = '(command "_.RECTANG" "_Fillet" 2 (list 0 0) (list 20 10)) (command "_.RECTANG" "_FI" 0 "0,0" "_D" 20 10 "5,5")';
  await installLisp.ctx.runHidden(h.eng, '_LISPEVAL', code, { kind: 'eval', text: code }); await wait(5);
  same([h.doc.all().map(poly), !!h.eng.running], [[...round2, ...plain], false], 'LISP: options by word and by letter');
  h.eng.run('U'); await wait(5); same(h.doc.all().length, 0, 'one undo takes back what the routine drew');
}
{   // a routine and a script start plain, keep their own settings to their end, and leave the person's alone
  const h = await run(['FI', '2', '0,0', '20,10']), lisp = async (code) => { const n = h.doc.all().length; await installLisp.ctx.runHidden(h.eng, '_LISPEVAL', code, { kind: 'eval', text: code }); await wait(5); return h.doc.all().slice(n).map(poly); };
  const two = '(command "_.RECTANG" "0,0" "20,10")';
  same(await lisp(two), plain, 'LISP after a person set a fillet: plain corners');
  same(await lisp('(command "_.RECTANG" "_C" 2 2 "0,0" "20,10")' + two), ['0,2 2,0 18,0 20,2 20,8 18,10 2,10 0,8', '0,2 2,0 18,0 20,2 20,8 18,10 2,10 0,8'], 'a routine keeps its own to its end');
  same(await lisp(two), plain, 'the next one starts plain again');
  h.eng.scripted = 1; h.eng.scriptRun = {}; await run(['0,0', '20,10'], h); same(h.made, plain, 'a script starts plain'); h.eng.scripted = 0;
  await run(['0,0', '20,10'], h); same(h.made, round2, 'and the person still has the fillet');
}

console.log(`${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
