#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/** MW.568: Annotative on text styles and dimension styles (textstyles.js, dimstyles.js, anno-scale-cad.js). Usage: node bin/test-cadcraft-annstyle.mjs [--build dev] */
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const bi = process.argv.indexOf('--build');
const APP = path.join(ROOT, 'public_html/assets/apps/cadcraft', bi >= 0 ? process.argv[bi + 1] : 'dev');
const load = (f) => import(pathToFileURL(path.join(APP, f)).href);
const I18n = await load('i18n.js');
I18n.init({ strings: JSON.parse(fs.readFileSync(path.join(APP, 'lang/en.json'), 'utf8')) });
const { Doc } = await load('doc.js');
const TS = await load('textstyles.js');
const DS = await load('dimstyles.js');
const A = await load('anno-scale-cad.js');
let pass = 0, fail = 0;
const ok = (c, n, x = '') => { if (c) pass++; else { fail++; console.log('  FAIL ' + n + (x ? ' — ' + x : '')); } };
const near = (a, b) => Math.abs(a - b) < 1e-9;

const doc = new Doc();
doc.meta.units = 'millimeters';
A.setAnnoScale(doc, 50);
ok(!TS.styleOf(doc, 'Standard').ann, 'default: a style is not annotative');
TS.newStyle(doc, 'Notes', null);
TS.modifyStyle(doc, 'Notes', { h: 2.5, ann: true });
ok(TS.styleOf(doc, 'Notes').ann === true && TS.listStyles(doc).find((r) => r.name === 'Notes').ann === true, 'text style: flag kept and listed');
ok(near(TS.fixedHeight(doc), 125), 'annotative style 2.5 at 1:50 gives model height 125', String(TS.fixedHeight(doc)));
const p = TS.newTextProps(doc);
ok(p.ann === true && p.as === 50 && p.style === 'Notes', 'new text is annotative for 1:50', JSON.stringify(p));
const t1 = doc.change('T', () => doc.add({ type: 'text', x: 0, y: 0, h: TS.fixedHeight(doc), s: 'a', wf: 1, ...p }));
const e1 = doc.all().find((e) => e.type === 'text');
ok(near(A.paperSizeOf(doc, e1), 2.5), 'paper size 2.5 mm');
A.setAnnoScale(doc, 100);
ok(near(doc.get(e1.id).h, 250), 'ANNOSCALE 1:100 doubles the model height');
TS.modifyStyle(doc, 'Notes', { ann: false });
ok(!TS.styleOf(doc, 'Notes').ann && doc.get(e1.id).ann, 'tick off: style plain, object unchanged');
ok(!('ann' in TS.newTextProps(doc)), 'plain style: new text not annotative');

// a style in use by three texts
TS.newStyle(doc, 'Plain', null);
doc.change('T', () => { for (let i = 0; i < 3; i++) doc.add({ type: 'text', x: i, y: 5, h: 3, s: 'b', wf: 1, style: 'Plain' }); });
TS.modifyStyle(doc, 'Plain', { ann: true });
ok(TS.usersNotAnnotative(doc, 'Plain') === 3, 'three users not annotative');
const before = doc.undoStack.length;
ok(TS.makeUsersAnnotative(doc, 'Plain').n === 3 && doc.all().filter((e) => e.style === 'Plain').every((e) => e.ann), 'Yes: all three annotative');
ok(doc.undoStack.length === before + 1, 'one undo step');
doc.undo();
ok(doc.all().filter((e) => e.style === 'Plain').every((e) => !e.ann), 'one Undo puts them back');

// dimension style
A.setAnnoScale(doc, 50);
ok(DS.saveStyle(doc, 'Ann', { ...doc.current.dim, ann: true }, { makeCurrent: true }).ok, 'dim style saved with the flag');
ok(DS.listStyles(doc).find((r) => r.name === 'Ann').ann === true && !DS.listStyles(doc).find((r) => r.name === 'Standard').ann, 'dim list marks it');
const nd = A.newDimAnno(doc);
ok(nd.ann === true && nd.as === 50 && near(nd.st.scale, 50), 'new dimension annotative, scale 1 x 50', JSON.stringify(nd));
DS.setCurrent(doc, 'Standard');
ok(Object.keys(A.newDimAnno(doc)).length === 0, 'plain dim style: nothing added');
doc.change('D', () => { for (let i = 0; i < 2; i++) doc.add({ type: 'dim', kind: 'linear', p1: { x: 0, y: 0 }, p2: { x: 10, y: 0 }, loc: { x: 5, y: 5 }, rot: 0, text: '', st: { ...doc.current.dim }, dimstyle: 'Ann' }); });
ok(DS.usersNotAnnotative(doc, 'Ann') === 2 && DS.makeUsersAnnotative(doc, 'Ann').n === 2 && DS.usersNotAnnotative(doc, 'Ann') === 0, 'dim users made annotative');

// file round trip (our own form: doc.load of the saved lists)
const back = new Doc();
const dump = { textStyles: [...doc.textStyles], dimStyles: [...doc.dimStyles] };
TS.modifyStyle(doc, 'Plain', { ann: true });
back.load({ textStyles: [...doc.textStyles], dimStyles: [...doc.dimStyles] });
ok(back.textStyles.get('Plain')?.ann === true && back.dimStyles.get('Ann')?.ann === true, 'load keeps both flags');
const old = new Doc(); old.load({ textStyles: [['X', { font: '', h: 0, wf: 1, obl: 0 }]] });
ok(!old.textStyles.get('X').ann, 'an old file reads as before');

console.log(fail ? `FAIL ${fail}` : `ok ${pass}`);
process.exit(fail ? 1 : 0);
