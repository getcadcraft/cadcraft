#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-cadcraft-celtscale.mjs — what new objects get, set by typing or from LISP: CELTSCALE (their linetype scale) counts and is kept with the drawing,
 * and CELTYPE and CELWEIGHT refuse a value there is none of (sysvar-table.js, lisp/host-cad.js, doc.js currentStyle, session-file.js).
 * Usage: node bin/test-cadcraft-celtscale.mjs        (npm test; or node tests/bin/test-cadcraft-celtscale.mjs from the clone)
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
async function run(code, doc = new Doc()) {
  const host = { cursor: { x: 0, y: 0 }, selection: new Set(), print() {}, prompt() {}, preview() {}, setSelection(s) { this.selection = s; }, settings: {} };
  const r = await sessionFor(new Cmd.Engine(doc, host), { lookup: Cmd.lookup }).evalText(code);
  return { doc, error: r.ok ? '' : String(r.error), text: r.ok ? r.text : null };
}
const say = async (code, doc) => { const r = await run(code, doc); return r.error ? 'refused' : r.text; };
const LINE = '(command "_.LINE" (list 0.0 0.0) (list 9.0 0.0) "")';
const line = (doc) => doc.all().find((e) => e.type === 'line');

let r = await run(`(setvar "CELTYPE" "hidden") (setvar "CELTSCALE" 0.5) ${LINE}`);
same([line(r.doc)?.lt, line(r.doc)?.lts], ['HIDDEN', 0.5], 'a line drawn after CELTSCALE 0.5 has that scale');
const back = new Doc(); back.load(readDxf(writeDxf(r.doc).text));
same(await say('(getvar "CELTSCALE")', back), '0.5', 'the drawing opens with it again');
same(await say('(getvar "CELTYPE")', back), '"HIDDEN"', 'as with the current linetype');
back.load({}); same(await say('(getvar "CELTSCALE")', back), '1.0', 'another drawing opened in its place starts with 1');
r = await run(`(setvar "CELTSCALE" 0.5) (setvar "CELTSCALE" 1) ${LINE}`);
same([await say('(getvar "CELTSCALE")', r.doc), 'lts' in line(r.doc)], ['1.0', false], 'back to 1: objects have no scale of their own, as before');
same([await say('(setvar "CELTSCALE" 0)'), await say('(setvar "CELTSCALE" -2.0)'), await say('(setvar "CELTSCALE" "x")')], ['refused', 'refused', 'refused'], 'a scale of 0 or less is refused');

for (const [v, want] of [['hidden', '"HIDDEN"'], ['BYLAYER', '"ByLayer"'], ['byblock', '"ByBlock"'], ['CONTINUOUS', '"Continuous"']]) same(await say(`(setvar "CELTYPE" "${v}") (getvar "CELTYPE")`), want, 'CELTYPE ' + v);
r = await run('(setvar "CELTYPE" "hidden")'); same([await say('(setvar "CELTYPE" "hiden")', r.doc), await say('(getvar "CELTYPE")', r.doc)], ['refused', '"HIDDEN"'], 'a linetype there is none of is refused, and the old one stays');
for (const [v, want] of [[35, '35'], [0, '0'], [-1, '-1'], [-2, '-2'], [-3, '-3'], [36, 'refused'], [5000, 'refused'], [-4, 'refused']]) same(await say(`(setvar "CELWEIGHT" ${v}) (getvar "CELWEIGHT")`), want, 'CELWEIGHT ' + v);

console.log(`${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
