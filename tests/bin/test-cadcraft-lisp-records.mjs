#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-cadcraft-lisp-records.mjs — the records of the drawing's tables in LISP (lisp/records.js): entmake makes a layer with its linetype and
 * lineweight, a text style and a linetype; entget reads what tblobjname gives, entmod changes it, entnext goes into a block.
 * Usage: node bin/test-cadcraft-lisp-records.mjs        (npm test; or node tests/bin/test-cadcraft-lisp-records.mjs from the clone)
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
const { readDxf, writeDxf } = await load('dxf.js');
const { sessionFor } = await load('lisp/session.js');
const { installLisp } = await load('lisp/install.js');
if (!installLisp.ctx) installLisp({ def: Cmd.commandRegistry.add, lookup: Cmd.lookup, commands: new Map(), aliases: new Map() });

let passed = 0, failed = 0;
const same = (got, want, what) => { const g = JSON.stringify(got), w = JSON.stringify(want); if (g === w) passed++; else { failed++; console.log(`  FAIL ${what}\n       wanted: ${w}\n       got:    ${g}`); } };

/** Two layers (Walls is current), a line on Walls, a text style with a big font, a block of two lines and a linetype. */
function drawing() {
  const doc = new Doc();
  doc.change('X', () => {
    doc.addLayer({ name: 'Walls', color: 1 }); doc.addLayer({ name: 'Paint', color: '#336699' });
    doc.add({ type: 'line', x1: 0, y1: 0, x2: 9, y2: 0, layer: 'Walls' });
    doc.setStyle('textStyles', 'Asia', { font: 'romans.shx', big: 'bigfont.shx', h: 2, wf: 1, obl: 0 });
    doc.setStyle('linetypes', 'MyDash', { name: 'MyDash', description: 'Mine', pattern: [3, -1] });
    doc.defineBlock({ name: 'Chair', base: { x: 0, y: 0 }, entities: [{ type: 'line', x1: 0, y1: 0, x2: 1, y2: 0, layer: '0' }, { type: 'circle', cx: 0, cy: 0, r: 1, layer: '0' }] });
  });
  doc.setLayer('Walls', {}, { current: true });
  return doc;
}
async function run(code, doc = drawing()) {
  const host = { cursor: { x: 0, y: 0 }, selection: new Set(), print() {}, prompt() {}, preview() {}, setSelection(s) { this.selection = s; }, settings: {} };
  const r = await sessionFor(new Cmd.Engine(doc, host), { lookup: Cmd.lookup }).evalText(code);
  return { doc, error: r.ok ? '' : String(r.error), text: r.ok ? r.text : null };
}
const say = async (code, doc) => { const r = await run(code, doc); return r.error || r.text; };
const rec = (type, cls, ...groups) => `(list '(0 . "${type}") '(100 . "AcDbSymbolTableRecord") '(100 . "${cls}") ${groups.map(([c, v]) => `(cons ${c} ${typeof v === 'string' ? JSON.stringify(v) : v})`).join(' ')})`;
const layerRec = (...g) => rec('LAYER', 'AcDbLayerTableRecord', ...g), styleRec = (...g) => rec('STYLE', 'AcDbTextStyleTableRecord', ...g), ltRec = (...g) => rec('LTYPE', 'AcDbLinetypeTableRecord', ...g);
const layer = (doc, n) => { const l = doc.layers.get(n); return l ? [l.color, l.on !== false, !!l.frozen, !!l.locked, l.plot !== false, l.linetype || 'Continuous', l.lineweight ?? -3] : null; };
const mod = (table, name, code, value) => `(progn (setq d (entget (tblobjname "${table}" "${name}"))) (if (entmod (if (assoc ${code} d) (subst (cons ${code} ${value}) (assoc ${code} d) d) (append d (list (cons ${code} ${value}))))) "yes" "no"))`;
const field = (table, name, code) => `(cdr (assoc ${code} (entget (tblobjname "${table}" "${name}"))))`;

// ---- a layer made by a routine ----
{
  let r = await run(`(entmake ${layerRec([2, 'Hidden'], [70, 0], [62, 3], [6, 'hidden'], [370, 50], [290, 0])})`);
  same(layer(r.doc, 'Hidden'), [3, true, false, false, false, 'HIDDEN', 0.5], 'the layer has the linetype, the lineweight and the plot setting of the list');
  r = await run(`(entmake ${layerRec([2, 'Plain'], [70, 4], [62, -2])})`);
  same(layer(r.doc, 'Plain'), [2, false, false, true, true, 'Continuous', -3], 'without them: as before');
  r = await run(`(entmake ${layerRec([2, 'Odd'], [70, 0], [62, 2], [6, 'NOT-HERE'])})`);
  same(layer(r.doc, 'Odd'), [2, true, false, false, true, 'Continuous', -3], 'a linetype the drawing does not know is left out, the layer is made');
  r = await run(`(entmake ${layerRec([2, 'Blue'], [70, 0], [62, 5], [420, 1193046])})`);
  same(layer(r.doc, 'Blue')[0], '#123456', 'a true color');
  same(await say(`(cdr (assoc 2 (entget (entmakex ${layerRec([2, 'New'], [70, 0])}))))`), '"New"', 'entmakex gives the entity name of the record');
}

// ---- a text style and a linetype made by a routine ----
{
  let r = await run(`(progn (entmake ${styleRec([2, 'Notes'], [70, 0], [40, 3.5], [41, 0.8], [50, 0.25], [71, 0], [42, 3.5], [3, 'arial.ttf'], [4, ''])}) (setvar "TEXTSTYLE" "notes") (getvar "TEXTSTYLE"))`);
  same([r.error || r.text, r.doc.textStyles.get('Notes')], ['"Notes"', { font: 'arial.ttf', h: 3.5, wf: 0.8, obl: 0.25 }], 'entmake of a STYLE: the style is made, and the routine makes it current');
  r = await run(`(entmake ${styleRec([2, 'Kanji'], [70, 0], [40, 0], [41, 1], [3, 'txt.shx'], [4, 'bigfont.shx'])})`);
  same(r.doc.textStyles.get('Kanji')?.big, 'bigfont.shx', 'with its big font');
  r = await run(`(entmake ${styleRec([2, 'ASIA'], [70, 0], [40, 9], [3, 'arial.ttf'])})`);
  same([r.text, [...r.doc.textStyles.keys()], r.doc.textStyles.get('Asia')?.h], ['nil', ['Asia'], 2], 'a style the drawing has, in other capitals: nil, and the style stays as it is');
  same([await say(`(entmake ${styleRec([2, 'Wide'], [70, 0], [41, 20.5], [3, 'arial.ttf'])})`), await say(`(entmake ${styleRec([2, 'Down'], [70, 4], [3, 'arial.ttf'])})`)], ['nil', 'nil'], 'a width factor or a direction a style cannot have: nil');
  same(await say(`(entmake ${styleRec([2, 'a|b'], [70, 0], [3, 'arial.ttf'])})`), 'nil', 'a name that cannot be one: nil');
  r = await run(`(entmake ${ltRec([2, 'Fence'], [70, 0], [3, 'Fence __ . __'], [72, 65], [73, 4], [40, 9.0], [49, 6.0], [74, 0], [49, -1.5], [74, 0], [49, 0.0], [74, 0], [49, -1.5], [74, 0])})`);
  same(r.doc.linetypes.get('Fence'), { name: 'Fence', description: 'Fence __ . __', pattern: [6, -1.5, 0, -1.5] }, 'entmake of an LTYPE');
  const used = await run(`(entmake ${layerRec([2, 'Border'], [70, 0], [62, 2], [6, 'Fence'])})`, r.doc), back = readDxf(writeDxf(used.doc).text);
  same([layer(r.doc, 'Border')[5], back.linetypes?.map((x) => x.pattern)], ['Fence', [[6, -1.5, 0, -1.5]]], 'a layer made with it, and a DXF, have it');
  r.doc.undo();
  same([await say(`(entmake ${ltRec([2, 'mydash'], [70, 0], [3, ''], [49, 1.0], [49, -1.0])})`), await say(`(entmake ${ltRec([2, 'Continuous'], [70, 0], [3, ''])})`)], ['nil', 'nil'], 'a linetype the drawing has: nil');
  same(await say(`(entmake ${ltRec([2, 'Gas'], [70, 0], [3, 'GAS'], [49, 1.0], [74, 2], [9, 'GAS'], [49, -1.0], [74, 0])})`), 'nil', 'a linetype with texts in it: nil, not a wrong pattern');
  r.doc.undo();
  same(r.doc.linetypes.has('Fence'), false, 'undo takes it away again');
}

// ---- reading and changing a record ----
{
  same([await say(field('LAYER', 'WALLS', 2)), await say(field('LAYER', 'Walls', 62)), await say(field('LAYER', 'Paint', 420)), await say(field('STYLE', 'Asia', 4))], ['"Walls"', '1', '3368601', '"bigfont.shx"'], 'entget of what tblobjname gives');
  const change = async (...a) => { const r = await run(mod(...a)); return [r.error || r.text, r.doc]; };
  let [ok, doc] = await change('LAYER', 'Walls', 62, 4);
  same([ok, layer(doc, 'Walls')], ['"yes"', [4, true, false, false, true, 'Continuous', -3]], 'entmod: a layer\'s color, and only that');
  doc.undo(); same(layer(doc, 'Walls')[0], 1, 'one undo brings it back');
  [ok, doc] = await change('LAYER', 'Paint', 62, 4); same(layer(doc, 'Paint')[0], 4, 'a color number in place of a true color');
  [ok, doc] = await change('LAYER', 'Paint', 62, -7); same(layer(doc, 'Paint').slice(0, 2), ['#336699', false], 'a negative number turns it off and keeps the true color');
  [ok, doc] = await change('LAYER', 'Walls', 6, '"MYDASH"'); same([ok, layer(doc, 'Walls')[5]], ['"yes"', 'MyDash'], 'its linetype, in the drawing\'s own spelling');
  [ok, doc] = await change('LAYER', 'Walls', 6, '"NOT-HERE"'); same([ok, layer(doc, 'Walls')[5]], ['"no"', 'Continuous'], 'a linetype that is not there: nil, and nothing is changed');
  [ok, doc] = await change('LAYER', 'Walls', 370, 35); same(layer(doc, 'Walls')[6], 0.35, 'its lineweight');
  for (const w of [5000, 36, -9]) { [ok, doc] = await change('LAYER', 'Walls', 370, w); same([ok, layer(doc, 'Walls')[6]], ['"no"', -3], 'a lineweight there is none of (' + w + '): nil'); }
  {
    const r = await run('(progn (setq d (entget (tblobjname "LAYER" "Paint"))) (entmod (subst (cons 62 7) (assoc 62 d) (vl-remove (assoc 420 d) d))))');
    same([r.error, layer(r.doc, 'Paint')[0]], ['', 7], 'the true color taken out of the list: the color number counts');
    same(layer((await run('(entmod (list (cons -1 (tblobjname "LAYER" "Paint")) (cons 290 0)))')).doc, 'Paint'), ['#336699', true, false, false, false, 'Continuous', -3], 'a list with one group changes only that');
  }
  [ok, doc] = await change('LAYER', 'Paint', 70, 5); same(layer(doc, 'Paint').slice(2, 4), [true, true], 'frozen and locked');
  [ok, doc] = await change('LAYER', 'Walls', 70, 1); same([ok, layer(doc, 'Walls')[2]], ['"no"', false], 'the current layer cannot be frozen');
  [ok, doc] = await change('LAYER', 'Walls', 2, '"Mauer"'); same([ok, [...doc.layers.keys()], doc.all()[0].layer], ['"yes"', ['0', 'Mauer', 'Paint'], 'Mauer'], 'a new name goes to its objects too');
  same(await say('(progn (setq e (tblobjname "LAYER" "Walls") d (entget e)) (entmod (subst (cons 2 "A") (assoc 2 d) d)) (setq d (entget e)) (entmod (subst (cons 2 "B") (assoc 2 d) d)) (setq d (entget e)) (entmod (subst (cons 62 6) (assoc 62 d) d)) (list (cdr (assoc 2 (entget e))) (cdr (assoc 62 (entget (tblobjname "LAYER" "B"))))))'), '("B" 6)', 'the entity name stays good after a rename, also a second one');
  [ok, doc] = await change('LAYER', 'Walls', 2, '"PAINT"'); same([ok, [...doc.layers.keys()]], ['"no"', ['0', 'Walls', 'Paint']], 'a name another layer has: nil');
  [ok, doc] = await change('STYLE', 'Asia', 40, '5.0'); same([ok, doc.textStyles.get('Asia')], ['"yes"', { font: 'romans.shx', h: 5, wf: 1, obl: 0, big: 'bigfont.shx' }], 'a text style\'s height; its big font stays');
  for (const [c, v] of [[41, '20.0'], [50, '2.0'], [40, '-1.0'], [71, '2'], [70, '4'], [3, '5']]) { [ok, doc] = await change('STYLE', 'Asia', c, v); same([ok, doc.textStyles.get('Asia')], ['"no"', drawing().textStyles.get('Asia')], 'a value a style cannot have (' + c + ' . ' + v + '): nil, and nothing is changed'); }
  [ok, doc] = await change('STYLE', 'Standard', 3, '"arial.ttf"'); same([ok, doc.textStyles.get('Standard')?.font], ['"yes"', 'arial.ttf'], 'the font of Standard');
  for (const [tb, n] of [['LAYER', '0'], ['STYLE', 'Asia'], ['LTYPE', 'MyDash'], ['BLOCK', 'Chair'], ['DIMSTYLE', 'Standard']]) {
    const d = drawing(), r = await run(`(if (entmod (entget (tblobjname "${tb}" "${n}"))) "yes" "no")`, d);
    same([r.error || r.text, d.undoStack.length], ['"yes"', drawing().undoStack.length], tb + ': entmod of an unchanged list is fine and is no undo step');
  }
  same(await say(mod('LTYPE', 'MyDash', 3, '"Other"')), '"no"', 'a linetype cannot be changed yet: nil');
}

// ---- into a block ----
same(await say('(progn (setq e (tblobjname "BLOCK" "chair") out nil) (while (setq e (entnext e)) (setq out (cons (cdr (assoc 0 (entget e))) out))) (reverse out))'), '("LINE" "CIRCLE")', 'entnext of a block\'s record goes through the objects in the block');

console.log(`${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
