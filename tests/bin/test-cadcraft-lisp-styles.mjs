#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-cadcraft-lisp-styles.mjs — a LISP routine sees the drawing's own text and dimension styles (tblsearch, tblnext, the vla- collections), and can
 * make a text style current (TEXTSTYLE), as many routines do before they write (lisp/style-records.js, sysvar-table.js, lisp/vla-host.js).
 * Usage: node bin/test-cadcraft-lisp-styles.mjs        (npm test; or node tests/bin/test-cadcraft-lisp-styles.mjs from the clone)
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
const Text = await load('textstyles.js');
const Dim = await load('dimstyles.js');
const { sessionFor } = await load('lisp/session.js');
const { installLisp } = await load('lisp/install.js');
if (!installLisp.ctx) installLisp({ def: Cmd.commandRegistry.add, lookup: Cmd.lookup, commands: new Map(), aliases: new Map() });

let passed = 0, failed = 0;
const same = (got, want, what) => { const g = JSON.stringify(got), w = JSON.stringify(want); if (g === w) passed++; else { failed++; console.log(`  FAIL ${what}\n       wanted: ${w}\n       got:    ${g}`); } };

/** A drawing with the text style Notes and the dimension style Bau, which is current. */
function drawing() {
  const doc = new Doc();
  Text.newStyle(doc, 'Notes'); Text.modifyStyle(doc, 'Notes', { font: 'Arial', h: 3.5, wf: 0.8, obl: 0.25 }); Text.setCurrent(doc, 'Standard');
  Dim.saveStyle(doc, 'Bau', { ...doc.current.dim, asz: 7, txt: 5, dec: 1 }); Dim.setCurrent(doc, 'Bau');
  return doc;
}
async function run(code, doc = drawing()) {
  const host = { cursor: { x: 0, y: 0 }, selection: new Set(), print() {}, prompt() {}, preview() {}, setSelection(s) { this.selection = s; }, settings: {} };
  const r = await sessionFor(new Cmd.Engine(doc, host), { lookup: Cmd.lookup }).evalText(code);
  return { doc, error: r.ok ? '' : String(r.error), text: r.ok ? r.text : null };
}
const say = async (code) => { const r = await run(code); return r.error || r.text; };
const names = (table) => `(setq l nil r (tblnext "${table}" T)) (while r (setq l (cons (cdr (assoc 2 r)) l) r (tblnext "${table}"))) (reverse l)`;
const field = (table, name, code) => `(cdr (assoc ${code} (tblsearch "${table}" "${name}")))`;
const VLA = '(vl-load-com) (setq d (vla-get-activedocument (vlax-get-acad-object))) ';

// ---- text styles -------------------------------------------------------------------------------------------------------------------
same(await say('(tblsearch "STYLE" "Notes")'), '((0 . "STYLE") (2 . "Notes") (70 . 0) (40 . 3.5) (41 . 0.8) (50 . 0.25) (71 . 0) (42 . 3.5) (3 . "Arial") (4 . ""))', 'the record of a text style: its height, width factor, slant and font');
same(await say(field('STYLE', 'NOTES', 2)), '"Notes"', 'found in any capitals, with its own spelling');
same([await say(field('STYLE', 'Standard', 40)), await say(field('STYLE', 'Standard', 3))], ['0.0', '"txt"'], 'Standard, as before');
same(await say('(tblsearch "STYLE" "Nope")'), 'nil', 'one the drawing does not have');
same(await say(names('STYLE')), '("Standard" "Notes")', 'tblnext goes through them');

let r = await run('(setvar "TEXTSTYLE" "Notes")');
same([r.error, Text.currentName(r.doc)], ['', 'Notes'], 'TEXTSTYLE makes a text style current');
r = await run('(setvar "TEXTSTYLE" "NOTES") (getvar "TEXTSTYLE")');
same([r.error, r.text], ['', '"Notes"'], 'in any capitals');
r = await run('(if (not (tblsearch "STYLE" "Notes")) (exit)) (setvar "TEXTSTYLE" "Notes") (command "_.TEXT" "0,0" "0" "Hello" "")');
same([r.error, r.doc.all().map((e) => [e.type, e.style, e.h])], ['', [['text', 'Notes', 3.5]]], 'and the text that follows has it');
for (const bad of ['"Nope"', '3', 'nil']) { r = await run(`(setvar "TEXTSTYLE" ${bad})`); same([r.error !== '', Text.currentName(r.doc)], [true, 'Standard'], 'refused: ' + bad); }

// ---- dimension styles ----------------------------------------------------------------------------------------------------------------
same([await say(field('DIMSTYLE', 'bau', 2)), await say(field('DIMSTYLE', 'Bau', 41)), await say(field('DIMSTYLE', 'Bau', 140)), await say(field('DIMSTYLE', 'Bau', 271))], ['"Bau"', '7.0', '5.0', '1'], 'the record of a dimension style: arrow size, text height, decimals');
same(await say(field('DIMSTYLE', 'Bau', 70)), '0', 'group 70 is the flags of the record');
same([await say(field('DIMSTYLE', 'Bau', 3)), await say(field('DIMSTYLE', 'Bau', 4)), await say(field('DIMSTYLE', 'Bau', 277)), await say(field('DIMSTYLE', 'Bau', 141))], ['""', '""', '2', '3.5'], 'no prefix or suffix is an empty text; the length format and the center mark are in the record too');
{
  const many = new Doc(); many.change('X', () => { for (let i = 0; i < 400; i++) { many.setStyle('textStyles', 'S' + i, { font: '', h: i, wf: 1, obl: 0 }); many.setStyle('dimStyles', 'D' + i, { ...many.current.dim }); } });
  const walk = (tb) => '(progn (setq n 0 a (tblnext "' + tb + '" T)) (while a (setq n (1+ n) a (tblnext "' + tb + '"))) n)';
  const t1 = performance.now(), got = [(await run(walk('STYLE'), many)).text, (await run(walk('DIMSTYLE'), many)).text], took = performance.now() - t1;
  same([got, took < 2000], [['401', '401'], true], '400 styles of each kind are walked at once (took ' + Math.round(took) + ' ms)');
}
same(await say(field('DIMSTYLE', 'Standard', 41)), '2.5', 'Standard has its own settings, also while another style is current');
same(await say(names('DIMSTYLE')), '("Standard" "Bau")', 'tblnext goes through them');
same([await say('(getvar "DIMSTYLE")'), (await run('(setvar "DIMSTYLE" "Standard")')).error !== ''], ['"Bau"', true], 'DIMSTYLE can be read, not set, as before');

// ---- vla- ------------------------------------------------------------------------------------------------------------------------------
same([await say(VLA + '(vla-get-count (vla-get-textstyles d))'), await say(VLA + '(vla-get-name (vla-item (vla-get-textstyles d) "notes"))')], ['2', '"Notes"'], 'the collection of text styles');
same([await say(VLA + '(vla-get-count (vla-get-dimstyles d))'), await say(VLA + '(vla-get-name (vla-item (vla-get-dimstyles d) "Bau"))')], ['2', '"Bau"'], 'the collection of dimension styles');
r = await run(VLA + '(vla-put-activetextstyle d (vla-item (vla-get-textstyles d) "Notes")) (vla-get-name (vla-get-activetextstyle d))');
same([r.error, r.text, Text.currentName(r.doc)], ['', '"Notes"', 'Notes'], 'the active text style');
r = await run(VLA + '(vla-put-activedimstyle d (vla-item (vla-get-dimstyles d) "Standard")) (vla-get-name (vla-get-activedimstyle d))');
same([r.error, r.text, Dim.currentName(r.doc)], ['', '"Standard"', 'Standard'], 'the active dimension style');
r = await run(VLA + '(vla-put-activetextstyle d (vla-get-activelayer d))');
same([r.error !== '', Text.currentName(r.doc)], [true, 'Standard'], 'a layer is not a text style');

// ---- time ------------------------------------------------------------------------------------------------------------------------------
{
  const doc = drawing(); doc.change('x', () => { for (let i = 0; i < 20000; i++) doc.add({ type: 'text', layer: '0', color: null, style: 'Notes', x: i, y: 0, h: 1, rot: 0, s: 'a' }); });
  const t0 = performance.now(); r = await run('(repeat 300 (tblsearch "STYLE" "Notes") (tblsearch "DIMSTYLE" "Bau"))', doc); const ms = performance.now() - t0;
  same([r.error, ms < 3000], ['', true], `600 searches in a drawing with 20,000 texts (${Math.round(ms)} ms)`);
}

console.log(`${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
