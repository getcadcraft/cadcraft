#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-cadcraft-dimstyle-undo.mjs — Undo and Redo of a dimension style bring back what new dimensions use too: which style is current and its settings
 * (dimstyles.js setLive, doc.js apply).
 * Usage: node bin/test-cadcraft-dimstyle-undo.mjs        (npm test; or node tests/bin/test-cadcraft-dimstyle-undo.mjs from the clone)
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
const Dim = await load('dimstyles.js');
const { bringIn } = await load('drawing-content.js');

let passed = 0, failed = 0;
const same = (got, want, what) => { const g = JSON.stringify(got), w = JSON.stringify(want); if (g === w) passed++; else { failed++; console.log(`  FAIL ${what}\n       wanted: ${w}\n       got:    ${g}`); } };
/** What a new dimension uses: the style, its arrow size and its text height; then the styles of the drawing. */
const now = (doc) => [Dim.currentName(doc), doc.current.dim.asz, doc.current.dim.txt, [...doc.dimStyles.keys()].sort()];
const start = () => { const doc = new Doc(); doc.current.dim = { ...doc.current.dim, asz: 9, txt: 4 }; return doc; };

{   // the way most people meet it: a new style, made current, then Undo
  const doc = start();
  Dim.saveStyle(doc, 'Bau', { ...doc.current.dim, asz: 2, txt: 7 }, { makeCurrent: true });
  same(now(doc), ['Bau', 2, 7, ['Bau', 'Standard']], 'a new style that is made current');
  doc.undo(); same(now(doc), ['Standard', 9, 4, ['Bau', 'Standard']], 'Undo: Standard is current again, with its own settings');
  doc.undo(); same(now(doc), ['Standard', 9, 4, []], 'Undo again: the style is gone');
  doc.redo(); doc.redo(); same(now(doc), ['Bau', 2, 7, ['Bau', 'Standard']], 'Redo twice: made and current');
  Dim.setCurrent(doc, 'Standard'); same(now(doc).slice(0, 3), ['Standard', 9, 4], 'back to Standard: its settings were kept');
  doc.undo(); same(now(doc).slice(0, 3), ['Bau', 2, 7], 'and Undo of that');
}
{   // a style from a file, Standard never parked
  const doc = start(); doc.change('X', () => doc.setStyle('dimStyles', 'Bau', { ...doc.current.dim, asz: 2 }));
  Dim.setCurrent(doc, 'Bau'); doc.undo(); Dim.setCurrent(doc, 'Bau'); Dim.setCurrent(doc, 'Standard');
  same(now(doc).slice(0, 3), ['Standard', 9, 4], 'current, Undo, current, back: Standard keeps its settings');
}
for (const name of ['Standard', 'Bau']) {   // a change to the current style
  const doc = start(); if (name === 'Bau') Dim.saveStyle(doc, 'Bau', { ...doc.current.dim }, { makeCurrent: true });
  Dim.modifyStyle(doc, name, { asz: 20, fxlon: true });
  same([doc.current.dim.asz, doc.current.dim.fxlon], [20, true], name + ' is changed: new dimensions use it');
  doc.undo(); same([doc.current.dim.asz, 'fxlon' in doc.current.dim && doc.current.dim.fxlon === true, Dim.currentName(doc)], [9, false, name], name + ', Undo: new dimensions have the old arrows again');
  doc.redo(); same(doc.current.dim.asz, 20, name + ', Redo');
  doc.current.dim = { ...doc.current.dim, scale: 50 };   // DIMSCALE typed since: not an undo step
  doc.undo(); same([doc.current.dim.asz, doc.current.dim.scale], [9, 50], name + ', Undo: a setting typed since stays');
}
{
  const doc = start(); Dim.saveStyle(doc, 'Bau', { ...doc.current.dim, asz: 2 }, { makeCurrent: true });
  Dim.renameStyle(doc, 'Bau', 'Plan'); same(Dim.currentName(doc), 'Plan', 'the current style is renamed');
  doc.current.dim = { ...doc.current.dim, scale: 50 };
  doc.undo(); same([Dim.currentName(doc), Dim.findName(doc, 'Plan'), doc.current.dim.scale], ['Bau', null, 50], 'Undo: the current style has its old name, the one the table has, and DIMSCALE typed since stays');
  const steps = doc.undoStack.length; Dim.setCurrent(doc, 'bau'); same(doc.undoStack.length, steps, 'the style that is current already: no undo step');
}
{   // another drawing's style of the same name takes the place of the current one
  const doc = start(); Dim.saveStyle(doc, 'Bau', { ...doc.current.dim }, { makeCurrent: true });
  bringIn(doc, { entities: [], layers: [], blocks: [], linetypes: [], textStyles: [], meta: {}, dimStyles: [['Bau', { ...doc.current.dim, asz: 30 }]] }, { dimStyles: ['Bau'] }, { replace: true });
  same([Dim.currentName(doc), doc.current.dim.asz], ['Bau', 30], 'replaced by another drawing\'s: new dimensions use it');
  doc.current.dim = { ...doc.current.dim, scale: 50 };
  doc.undo(); same([doc.current.dim.asz, doc.dimStyles.get('Bau').asz, doc.current.dim.scale], [9, 9, 50], 'Undo: the old one is back, and DIMSCALE typed since stays');
  doc.redo(); same([doc.current.dim.asz, doc.dimStyles.get('Bau').asz], [30, 30], 'Redo');
}

console.log(`${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
