#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-cadcraft-rotate-scale.mjs — ROTATE and SCALE with Copy and Reference (commands.js), and a typed point as the answer to a question for a
 * distance or an angle (Engine.clickTyped).
 * Usage: node bin/test-cadcraft-rotate-scale.mjs        (npm test; or node tests/bin/test-cadcraft-rotate-scale.mjs from the clone)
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
/** A drawing with one line, already selected (`line` = x1,y1,x2,y2), and the answers after the command's name: text typed, { x, y } clicked. */
function start(line = [0, 0, 10, 0], meta = {}) {
  const doc = new Doc(), said = [];
  Object.assign(doc.meta, meta);
  const host = { cursor: { x: 0, y: 0 }, selection: new Set(), shown: [], print: (s) => said.push(String(s)), prompt() {}, preview(l) { this.shown = l || []; }, onCommand() {}, setSelection(s) { this.selection = new Set(s); }, pickAt: () => null, view: { scale: 1 } };
  if (line) doc.change('LINE', () => doc.add({ type: 'line', layer: '0', x1: line[0], y1: line[1], x2: line[2], y2: line[3] }));
  host.selection = new Set(doc.all().map((e) => e.id));
  return { doc, said, host, eng: new Cmd.Engine(doc, host) };
}
const told = (doc) => doc.all().map((e) => (e.type === 'line' ? [e.x1, e.y1, e.x2, e.y2] : e.type === 'circle' ? ['circle', e.cx, e.cy, e.r] : [e.type]).map((v) => (typeof v === 'number' ? R(v) : v)).join(' '));
async function run(name, answers, line, meta) {
  const h = start(line, meta);
  h.eng.run(name); await wait(2);
  for (const a of answers) { if (typeof a === 'string') h.eng.text(a); else h.eng.click(a, a); await wait(2); }
  h.open = !!h.eng.running; h.ask = h.open ? h.eng.promptText() : '';
  return h;
}
const after = async (...a) => { const h = await run(...a); return h.open ? 'still asks: ' + h.ask : told(h.doc); };

// ROTATE
same(await after('ROTATE', ['0,0', '90']), ['0 0 0 10'], 'ROTATE by an angle, as before');
same(await after('ROTATE', ['0,0', { x: 0, y: 5 }]), ['0 0 0 10'], 'ROTATE toward a click, as before');
same(await after('ROTATE', ['0,0', 'C', '90']), ['0 0 10 0', '0 0 0 10'], 'Copy: the original stays');
same(await after('ROTATE', ['0,0', 'R', '30', '90'], [0, 0, 8.660254, 5]), ['0 0 0 10'], 'Reference: from 30 to 90 degrees');
same(await after('ROTATE', ['0,0', 'R', { x: 0, y: 0 }, { x: 3, y: 4 }, '0'], [0, 0, 3, 4]), ['0 0 5 0'], 'Reference by two clicks: a line at an unknown angle set level');
same(await after('ROTATE', ['0,0', 'R', '0,0', '3,4', '0'], [0, 0, 3, 4]), ['0 0 5 0'], 'Reference by two typed points');
same(await after('ROTATE', ['0,0', 'R', '1,1', '@3,4', '0'], [0, 0, 3, 4]), ['0 0 5 0'], 'the second one from the first');
same(await after('ROTATE', ['0,0', 'R', '0', { x: 0, y: 7 }]), ['0 0 0 10'], 'the new angle by a click: toward it from the base point');
same(await after('ROTATE', ['0,0', 'R', '0', 'P', '20,20', '20,30']), ['0 0 0 10'], 'the new angle by two points elsewhere');
same(await after('ROTATE', ['0,0', 'C', 'R', '0', '90']), ['0 0 10 0', '0 0 0 10'], 'Copy, then Reference');
same(await after('ROTATE', ['0,0', 'R', '', '45'], [0, 0, 10, 0]), ['0 0 7.0711 7.0711'], 'Enter for the reference angle is 0');
{ const h = await run('ROTATE', ['0,0', 'C', '90']); h.eng.run('U'); await wait(5); same([told(h.doc), h.said.some((s) => /copy/i.test(s))], [['0 0 10 0'], true], 'Copy says so, and one undo takes it back'); }
{ const h = await run('ROTATE', ['0,0', 'R', '30']); h.host.cursor = { x: 0, y: 5 }; same([h.ask.includes('Points'), h.eng.preview({ x: 0, y: 5 }).map((e) => [R(e.x2), R(e.y2)])], [true, [[5, 8.6603]]], 'the preview turns from the reference angle'); }

// SCALE
same(await after('SCALE', ['0,0', '2']), ['0 0 20 0'], 'SCALE by a factor, as before');
same(await after('SCALE', ['0,0', 'C', '2']), ['0 0 10 0', '0 0 20 0'], 'Copy: the original stays');
same(await after('SCALE', ['0,0', 'R', '10', '25']), ['0 0 25 0'], 'Reference: 10 becomes 25');
same(await after('SCALE', ['0,0', 'R', { x: 0, y: 0 }, { x: 10, y: 0 }, '25']), ['0 0 25 0'], 'Reference by two clicks');
same(await after('SCALE', ['0,0', 'R', '0,0', '10,0', '25']), ['0 0 25 0'], 'Reference by two typed points');
same(await after('SCALE', ['0,0', 'R', '10', { x: 0, y: 5 }]), ['0 0 5 0'], 'the new length by a click: from the base point');
same(await after('SCALE', ['0,0', 'R', '10', 'P', '50,50', '50,80']), ['0 0 30 0'], 'the new length by two points elsewhere');
same(await after('SCALE', ['0,0', 'C', 'R', '10', '5']), ['0 0 10 0', '0 0 5 0'], 'Copy, then Reference');
same(await after('SCALE', ['0,0', 'R', '0']), 'still asks: ' + (await run('SCALE', ['0,0'])).ask, 'a reference length of 0 is refused, and it asks again');
same(await after('SCALE', ['0,0', 'R', "1'", "2'"], [0, 0, 10, 0], { units: 'inches', lunits: 4 }), ['0 0 20 0'], 'Reference in feet and inches');

// a typed point where a distance or an angle is asked
same(await after('CIRCLE', ['0,0', '3,4'], null), ['circle 0 0 5'], 'CIRCLE: the radius to a typed point');
same(await after('CIRCLE', ['1,1', '@3,4'], null), ['circle 1 1 5'], 'CIRCLE: the radius to a point typed from the last one');
same(await after('CIRCLE', ['0,0', '7'], null), ['circle 0 0 7'], 'CIRCLE: a typed radius, as before');
same(await after('ROTATE', ['0,0', '0,5']), ['0 0 0 10'], 'ROTATE toward a typed point');
{ const h = await run('CIRCLE', ['0,0', '3,4'], null); same(h.said.filter((s) => s.startsWith('Measured')), ['Measured to that point: 5'], 'what the point came to is said'); }

// where that point counts from: as typed at the command line with coordinates from the last point (the usual setting), and the last point stays what it was
async function typed(name, answers, line, h = start(line)) {
  h.eng.run(name); await wait(2);
  for (const a of answers) { if (typeof a === 'string') h.eng.text(h.eng.typedRelative(a) || a); else h.eng.click(a, a); await wait(2); }
  return h.eng.running ? 'still asks: ' + h.eng.promptText() : told(h.doc);
}
same(await typed('CIRCLE', ['10,10', '3,4'], null), ['circle 10 10 5'], 'CIRCLE 10,10 then 3,4: radius 5');
same(await typed('CIRCLE', ['10,10', '5<30'], null), ['circle 10 10 5'], 'and 5<30');
same(await typed('CIRCLE', ['10,10', '#13,14'], null), ['circle 10 10 5'], '# counts from 0,0');
same(await typed('ROTATE', ['10,10', '0,5'], [10, 10, 20, 10]), ['10 10 10 20'], 'ROTATE about 10,10 toward 0,5');
same(await typed('ROTATE', ['10,10', 'R', '20,20', '0,10', '0'], [10, 10, 10, 20]), ['10 10 20 10'], 'the second of two counts from the first');
same(await typed('ROTATE', ['10,10', 'R', '0', 'P', '20,20', '0,10'], [10, 10, 20, 10]), ['10 10 10 20'], 'as it does with Points');
for (const two of [['1,1', '#4,5'], [{ x: 1, y: 1 }, { x: 4, y: 5 }], [{ x: 1, y: 1 }, '@3,4']]) same(await typed('ROTATE', ['0,0', 'R', ...two, '@0,5']), ['0 0 8 6'], 'the two points do not change the last point: ' + JSON.stringify(two));
{ const h = start(null); await typed('CIRCLE', ['0,0', '3,4'], null, h); same(h.eng.lastPoint, { x: 0, y: 0 }, 'nor does a radius'); }
{ const h = start(null); h.doc.ucs = { x: 0, y: 0, ang: Math.PI / 6 }; await typed('TEXT', ['0,0', '2', '5<30'], null, h); same(h.said.filter((s) => s.startsWith('Measured')), ['Measured to that point: 30°'], 'an angle is said as the prompt counts it, in the UCS'); }
{ const h = start([0, 0, 1, 0], { units: 'inches', lunits: 4 }); await typed('SCALE', ['0,0', '3,4'], null, h); same([told(h.doc), h.said.filter((s) => s.startsWith('Measured'))], [['0 0 5 0'], ['Measured to that point: 5']], 'a scale factor is a number, no length'); }
{ const h = start(null); const r = await typed('ARC', ['0,0', 'E', '10,0', 'R', '3,4'], null, h); same([r, h.said.some((s) => s.startsWith('Measured'))], [['arc'], true], 'ARC: a radius to a typed point, and it says what it came to'); }
{
  const { decimalComma, typedText } = await load('decimalcomma.js'), was = decimalComma.on; decimalComma.on = true;
  same([typedText('distance', '3;4'), typedText('angle', '@3;4'), typedText('distance', '1,5')], ['3,4', '@3,4', '1.5'], 'with a decimal comma: 3;4 is a point, 1,5 a number'); decimalComma.on = was;
}

// a LISP routine
async function routine(code, line) { const h = start(line); h.host.selection = new Set(); await installLisp.ctx.runHidden(h.eng, '_LISPEVAL', code, { kind: 'eval', text: code }); await wait(5); return h.eng.running ? 'still asks: ' + h.eng.promptText() : told(h.doc); }
same(await routine('(command "_.ROTATE" (entlast) "" "0,0" "_R" 0 90)'), ['0 0 0 10'], 'LISP: ROTATE with Reference');
same(await routine('(command "_.ROTATE" (entlast) "" (list 0 0) "_R" (list 0 0) (list 3 4) 0)', [0, 0, 3, 4]), ['0 0 5 0'], 'LISP: the reference angle as two point lists');
same(await routine('(command "_.SCALE" (entlast) "" "0,0" "_C" "_R" 10 25)'), ['0 0 10 0', '0 0 25 0'], 'LISP: SCALE with Copy and Reference');

same(await routine('(command "_.SCALE" (entlast) "" "0,0" "_R" "0,0" "10,0" 25)'), ['0 0 25 0'], 'LISP: the reference length as two points in text');

console.log(`${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
