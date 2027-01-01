#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-cadcraft-style-bigfont.mjs — a text style keeps its big font (the second SHX font of older drawings with Asian text) when its height, width or
 * slant is changed, when it is copied, and in the DXF written after that (textstyles.js).
 * Usage: node bin/test-cadcraft-style-bigfont.mjs        (npm test; or node tests/bin/test-cadcraft-style-bigfont.mjs from the clone)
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
const { readDxf, writeDxf } = await load('dxf.js');
const TS = await load('textstyles.js');

let passed = 0, failed = 0;
const same = (got, want, what) => { const g = JSON.stringify(got), w = JSON.stringify(want); if (g === w) passed++; else { failed++; console.log(`  FAIL ${what}\n       wanted: ${w}\n       got:    ${g}`); } };

const g = (...p) => p.map(String).join('\n') + '\n';
const FILE = g(0, 'SECTION', 2, 'TABLES', 0, 'TABLE', 2, 'STYLE', 70, 1, 0, 'STYLE', 2, 'KANJI', 70, 0, 40, 0, 41, 1, 50, 0, 71, 0, 42, 2.5, 3, 'romans.shx', 4, 'bigfont.shx', 0, 'ENDTAB', 0, 'ENDSEC',
  0, 'SECTION', 2, 'ENTITIES', 0, 'TEXT', 8, '0', 10, 0, 20, 0, 40, 2.5, 1, 'x', 7, 'KANJI', 0, 'ENDSEC', 0, 'EOF');
const open = (text) => { const doc = new Doc(); doc.load(readDxf(text)); return doc; };
const big = (doc, n = 'KANJI') => doc.textStyles.get(n)?.big;
const again = (doc) => open(writeDxf(doc).text);

let doc = open(FILE);
same([big(doc), big(again(doc))], ['bigfont.shx', 'bigfont.shx'], 'the file\'s big font is read and written');
for (const [patch, what] of [[{ h: 5 }, 'height'], [{ wf: 0.8 }, 'width factor'], [{ obl: 0.2 }, 'slant'], [{ ann: true }, 'Annotative'], [{ font: 'simplex.shx' }, 'another SHX font'], [{ font: 'ROMANC' }, 'another SHX font, named without .shx']]) {
  doc = open(FILE); TS.modifyStyle(doc, 'kanji', patch);
  same([big(doc), big(again(doc))], ['bigfont.shx', 'bigfont.shx'], what + ' changed: the big font stays, in the DXF too');
}
doc = open(FILE); TS.modifyStyle(doc, 'KANJI', { font: 'Arial' });
same([big(doc) ?? null, doc.textStyles.get('KANJI').font], [null, 'Arial'], 'a TrueType font takes its place: it has no big font beside it');
doc.undo();
same([big(doc), doc.textStyles.get('KANJI').font], ['bigfont.shx', 'romans.shx'], 'undo brings both back');
TS.newStyle(doc, 'Copy', 'KANJI');
same(big(doc, 'Copy'), 'bigfont.shx', 'a new style made from it has it too');
TS.newStyle(doc, 'Plain'); TS.modifyStyle(doc, 'Plain', { h: 3 });
same(doc.textStyles.get('Plain'), { font: '', h: 3, wf: 1, obl: 0 }, 'a style without one is as before');

console.log(`${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
