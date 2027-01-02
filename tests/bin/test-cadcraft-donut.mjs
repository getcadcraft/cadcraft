#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-cadcraft-donut.mjs — DONUT and SOLID (donut-cmd.js): what they draw, at the command line and in a LISP routine, and how DXF keeps it.
 * Usage: node bin/test-cadcraft-donut.mjs        (npm test; or node tests/bin/test-cadcraft-donut.mjs from the clone)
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
const D = await load('donut-cmd.js');
const Dxf = await load('dxf.js');
/** A donut as its center, hole and whole diameter; a solid as its outline. */
function told(e) {
  if (e.type === 'hatch') { const l = e.loops[0]; return 'solid ' + l.slice(0, -2).map((v, i) => R(v) + (i % 2 ? ' ' : ',')).join('').trim(); }
  const [p, q] = e.pts, d = Math.hypot(q.x - p.x, q.y - p.y), w = e.w || 0;
  return `donut ${R((p.x + q.x) / 2)},${R((p.y + q.y) / 2)} ${R(d - w)} ${R(d + w)}${e.closed && p.b === 1 && q.b === 1 ? '' : ' not round'}`;
}
function start() {
  const doc = new Doc(), said = [];
  const host = { cursor: { x: 0, y: 0 }, selection: new Set(), print: (s) => said.push(String(s)), prompt() {}, preview() {}, onCommand() {}, setSelection(s) { this.selection = new Set(s); }, pickAt: () => null, view: { scale: 1 } };
  return { doc, said, host, eng: new Cmd.Engine(doc, host) };
}
/** A command with these answers; `h` goes on in the same session. → what it drew, with what it still asks. */
async function run(name, answers, h = start()) {
  const had = h.doc.all().length;
  h.eng.run(name); await wait(2);
  for (const a of answers) { h.eng.text(a); await wait(2); }
  h.ask = h.eng.running ? h.eng.promptText() : '';
  h.made = h.doc.all().slice(had).map(told);
  if (h.ask) { h.eng.escape(); await wait(2); }
  return h;
}
const after = async (...a) => { const h = await run(...a); return [...h.made, ...(h.ask ? ['asks: ' + h.ask] : [])]; };

// DONUT
same(await after('DONUT', ['10', '20', '5,5', '']), ['donut 5,5 10 20'], 'DONUT: a ring of 10 and 20');
same(await after('DO', ['0', '4', '0,0', '']), ['donut 0,0 0 4'], 'no hole: a filled dot');
same(await after('DOUGHNUT', ['20', '10', '0,0', '']), ['donut 0,0 10 20'], 'the two diameters in the other order');
same(await after('DONUT', ['10', '20', '0,0', '50,0', '100,0']), ['donut 0,0 10 20', 'donut 50,0 10 20', 'donut 100,0 10 20', 'asks: Specify center of donut (Enter to end):'], 'one for each point');
{ const h = await run('DONUT', ['10', '20', '']); await run('DONUT', ['', '', '0,0', ''], h); same(h.made, ['donut 0,0 10 20'], 'the diameters stay for the next time'); }
same(await after('DONUT', ['', '', '0,0', '']), ['donut 0,0 0.5 1'], 'the first time: 0.5 and 1');
same(await after('DONUT', ['30', '', '0,0', '']), ['donut 0,0 30 30'], 'Enter after a hole larger than the last ring: a circle without a fill');
{ const h = await run('DONUT', ['0', '0']); same([h.made, h.said.some((s) => s.startsWith('The outside diameter')), h.ask.startsWith('Specify outside')], [[], true, true], 'two times 0 is refused, and it asks again'); }
{ const h = start(); h.eng.run('DONUT'); await wait(2); for (const a of ['10', '20']) { h.eng.text(a); await wait(2); } same(h.eng.preview({ x: 3, y: 4 }).map(told), ['donut 3,4 10 20'], 'the preview follows the pointer'); }
{ const h = await run('DONUT', ['10', '20', '0,0', '50,0', '']); h.doc.change('x', () => {}); h.eng.run('U'); await wait(5); same(h.doc.all().length, 0, 'one undo for the command'); }

// SOLID
same(await after('SOLID', ['0,0', '10,0', '0,5', '10,5', '']), ['solid 0,0 10,0 10,5 0,5'], 'SOLID: two pairs of corners');
same(await after('SO', ['0,0', '10,0', '10,5', '0,5', '']), ['solid 0,0 10,0 10,5 0,5'], 'the corners all the way round: the same area');
same(await after('SOLID', ['0,0', '10,0', '5,8', '', '']), ['solid 0,0 10,0 5,8'], 'three corners');
same(await after('SOLID', ['0,0', '10,0', '0,5', '10,5', '0,9', '10,9', '']), ['solid 0,0 10,0 10,5 0,5', 'solid 0,5 10,5 10,9 0,9'], 'the next one starts on the last side');
same(await after('SOLID', ['0,0', '10,0', '']), [], 'two points make nothing');
for (const q of ['0,0', '10,0', '5,8']) same(await after('SOLID', ['0,0', '10,0', '5,8', q, '']), ['solid 0,0 10,0 5,8'], 'the fourth point back on a corner, ' + q + ': three corners');
{   // typed at the command line with typed coordinates counting from the last point
  const h = start();
  h.eng.run('SOLID'); await wait(2);
  for (const a of ['10,10', '5,0', '0,5', '-5,0', '']) { h.eng.text(h.eng.typedRelative(a) ?? a); await wait(2); }
  same(h.doc.all().map(told), ['solid 10,10 15,10 15,15 10,15'], 'every point after the first counts from the one before it');
}
{ const h = await run('SOLID', ['0,0', '5,0', '10,0', '', '']); same([h.made, h.said.some((s) => s.startsWith('Those points'))], [[], true], 'three points on a line: said, and nothing drawn'); }
same([D.solidOf([{ x: 5e6, y: 5e6 }, { x: 5e6 + 1, y: 5e6 }, { x: 5e6, y: 5e6 + 1 }]) !== null, D.solidOf([{ x: 1, y: 1 }, { x: 1, y: 1 }, { x: 1, y: 1 }])], [true, null], 'far from 0,0, and three times the same point');

// the layer and color of new objects, and a routine
{
  const h = start(); h.doc.change('LAYER', () => { h.doc.addLayer?.({ name: 'Fill', color: 3 }); h.doc.current.layer = 'Fill'; h.doc.current.color = 1; });
  await run('DONUT', ['1', '2', '0,0', ''], h); await run('SOLID', ['0,0', '1,0', '0,1', '', ''], h);
  same(h.doc.all().map((e) => [e.layer, e.color]), [['Fill', 1], ['Fill', 1]], 'on the current layer, in the current color');
}
{
  const h = start(), code = '(command "_.DONUT" 0 5 (list 1 1) "") (command "_.SOLID" (list 0 0) (list 10 0) (list 5 8) "" "")';
  await installLisp.ctx.runHidden(h.eng, '_LISPEVAL', code, { kind: 'eval', text: code }); await wait(5);
  same([h.doc.all().map(told), !!h.eng.running], [['donut 1,1 0 5', 'solid 0,0 10,0 5,8'], false], 'LISP: a dot and an arrowhead');
}

// DXF: a polyline with a width, and a SOLID, there and back
{
  const h = start(); await run('DONUT', ['10', '20', '5,5', ''], h); await run('SOLID', ['0,0', '10,0', '10,5', '0,5', ''], h);
  const w = Dxf.writeDxf(h.doc), text = typeof w === 'string' ? w : w.text, back = Dxf.readDxf(text).entities.filter((e) => e.type === 'poly' || e.type === 'hatch');
  const solid = text.replace(/\r/g, '').split('\nSOLID\n')[1]?.split('\n').map((v) => v.trim()) || [], at = (code) => +solid[solid.findIndex((v, i) => v === code && i % 2 === 0) + 1];
  same([back.map(told), ['10', '20', '11', '21', '12', '22', '13', '23'].map(at)], [['donut 5,5 10 20', 'solid 0,0 10,0 10,5 0,5'], [0, 0, 10, 0, 0, 5, 10, 5]], 'DXF: a polyline with a width and a SOLID, its corners 1, 2, 4, 3; read back the same');
}

console.log(`${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
