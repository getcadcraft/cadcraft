#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-cadcraft-style-line.mjs — -STYLE answered with a name (commands.js textStyleInOrder): font, height, width factor, oblique angle, backwards,
 * upside down, vertical, as scripts and LISP routines do; STYLE in a routine asks the same. Its options (Current, New, Font …) are as before.
 * Usage: node bin/test-cadcraft-style-line.mjs        (npm test; or node tests/bin/test-cadcraft-style-line.mjs from the clone)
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
const { installLisp } = await load('lisp/install.js');
if (!installLisp.ctx) installLisp({ def: Cmd.commandRegistry.add, lookup: Cmd.lookup, commands: new Map(), aliases: new Map() });

let passed = 0, failed = 0;
const same = (got, want, what) => { const g = JSON.stringify(got), w = JSON.stringify(want); if (g === w) passed++; else { failed++; console.log(`  FAIL ${what}\n       wanted: ${w}\n       got:    ${g}`); } };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
/** A drawing with the style Old (Arial, width factor 0.8) and a text in it; Standard is current. */
function start() {
  const doc = new Doc(), said = [];
  let windows = 0;
  doc.change('X', () => { doc.setStyle('textStyles', 'Old', { font: 'Arial', h: 0, wf: 0.8, obl: 0 }); doc.add({ type: 'text', x: 0, y: 0, h: 2, rot: 0, s: 'A', ha: 'left', va: 'baseline', wf: 0.8, style: 'Old', font: 'Arial', layer: '0' }); });
  const host = { cursor: { x: 0, y: 0 }, selection: new Set(), print: (s) => said.push(String(s)), prompt() {}, preview() {}, onCommand() {}, setSelection(s) { this.selection = new Set(s); }, pickAt: () => null, textStyleManager: async () => { windows++; }, settings: {} };
  return { doc, said, eng: new Cmd.Engine(doc, host), windows: () => windows };
}
/** A style as font, height, width factor, degrees, and whether it is the current one. */
const style = (doc, name) => { const s = doc.textStyles.get(name); return s ? [s.font, s.h, s.wf, Math.round(s.obl * 1800 / Math.PI) / 10, doc.current.textStyle === name] : null; };
const NEXT = ' (command "_.LINE" "0,0" "1,1" "")';
async function routine(what, text, name, want) {
  const h = start();
  await Promise.race([installLisp.ctx.runHidden(h.eng, '_LISPEVAL', text + NEXT, { kind: 'eval', text: text + NEXT }), wait(1500)]);
  same([h.said.find((s) => /; error:/.test(s)) || '', style(h.doc, name), h.doc.all().length, h.windows()], ['', want, 2, 0], what);
  return h;
}
async function typed(answers, script = false) {
  const h = start(); h.eng.run(answers[0]); await wait(3);
  for (const a of answers.slice(1)) { h.eng.text(a, { script }); await wait(3); }
  h.open = h.eng.running ? h.eng.promptText() : ''; if (h.eng.running) h.eng.escape();
  return h;
}

for (const name of ['_.-STYLE', '-style', '_.STYLE', 'style']) await routine(`${name}: a new style`, `(command "${name}" "Notes" "arial.ttf" "2.5" "0.9" "15" "_N" "_N")`, 'Notes', ['arial.ttf', 2.5, 0.9, 15, true]);
await routine('numbers as values', '(command "_.-STYLE" "Notes" "Arial" 0 1.0 0 "_N" "_N")', 'Notes', ['Arial', 0, 1, 0, true]);
await routine('an SHX font asks for vertical too', '(command "_.-STYLE" "Notes" "romans.shx" "0" "1" "0" "_N" "_N" "_N")', 'Notes', ['romans.shx', 0, 1, 0, true]);
await routine('and may leave it out', '(command "_.-STYLE" "Notes" "romans.shx" "0" "1" "0" "_N" "_N")', 'Notes', ['romans.shx', 0, 1, 0, true]);
await routine('a font by its path', '(command "_.-STYLE" "Notes" "C:/Fonts/romans.shx" "0" "1" "0" "_N" "_N" "_N")', 'Notes', ['romans.shx', 0, 1, 0, true]);
await routine('Enter keeps the values of a style that is there', '(command "_.-STYLE" "OLD" "" "" "" "" "" "")', 'Old', ['Arial', 0, 0.8, 0, true]);
await routine('a name alone makes it current', '(command "_.STYLE" "Old")', 'Old', ['Arial', 0, 0.8, 0, true]);
{
  const h = await routine('a style that is there is changed', '(command "_.-STYLE" "Old" "Times New Roman" "0" "1.2" "0" "_N" "_N")', 'Old', ['Times New Roman', 0, 1.2, 0, true]);
  const e = h.doc.all().find((x) => x.type === 'text'); same([e.wf, e.font], [1.2, 'Times New Roman'], 'its text follows');
  const b = await routine('backwards is not drawn: the style is made without it', '(command "_.-STYLE" "Notes" "Arial" "0" "1" "0" "_Y" "_N")', 'Notes', ['Arial', 0, 1, 0, true]); same(b.said.some((s) => /does not draw backwards/.test(s)), true, 'and a message says so');
}
{
  let h = await typed(['-STYLE', 'Notes', 'Arial', '3', '1', '0', 'N', 'N'], true); same([h.open, style(h.doc, 'Notes')], ['', ['Arial', 3, 1, 0, true]], '-STYLE in a script');
  h.doc.undo(); same(style(h.doc, 'Notes'), null, 'one undo step');
  h = await typed(['-STYLE', 'Notes', 'Arial', '3', '20', '2', '0', 'N', 'N']); same([h.open, style(h.doc, 'Notes')], ['', ['Arial', 3, 2, 0, true]], 'a width factor of 20 is asked again');
  h = await typed(['-STYLE', 'a/b', '', '', '', '', '', '', '']); same([h.open, [...h.doc.textStyles.keys()].filter((n) => !/^(Standard|Old)$/.test(n))], ['', []], 'a name that cannot be one makes nothing');
  h = await typed(['-STYLE', 'N', 'Mine', 'F', 'Mine', 'Verdana', '']); same([h.open, style(h.doc, 'Mine')], ['', ['Verdana', 0, 1, 0, true]], 'New and Font, as before');
  h = await typed(['-STYLE', 'C', 'Old', '']); same([h.open, h.doc.current.textStyle], ['', 'Old'], 'Set current, as before');
  h = await typed(['STYLE']); same(h.windows(), 1, 'STYLE typed by a person opens its window');
}

await routine('romans without .shx asks for vertical too', '(command "_.-STYLE" "Notes" "romans" "0" "1" "0" "_N" "_N" "_N")', 'Notes', ['romans', 0, 1, 0, true]);
await routine('and the built-in face, which stands for txt', '(command "_.-STYLE" "Notes" "" "3" "1" "0" "_N" "_N" "_N")', 'Notes', ['', 3, 1, 0, true]);
{   // choosing a style, or Enter for every value, is no change: text with a width, slant or font of its own keeps them
  const own = (h) => { const e = h.doc.all().find((x) => x.type === 'text'); h.doc.change('X', () => h.doc.update(e.id, { ...e, style: 'Old', font: 'Verdana', wf: 1.5, obl: 0.3 })); };
  for (const answers of [['-STYLE', 'Old'], ['-STYLE', 'Old', '', '', '', '', '', '']]) {
    const h = start(); own(h); h.eng.run('-STYLE'); await wait(3); for (const a of answers.slice(1)) { h.eng.text(a); await wait(3); } while (h.eng.running) { h.eng.text(''); await wait(3); }
    const e = h.doc.all().find((x) => x.type === 'text'); same([e.font, e.wf, e.obl, h.doc.current.textStyle, h.said.some((x) => /Old/.test(x) && /current/i.test(x))], ['Verdana', 1.5, 0.3, 'Old', true], answers.length + ' answers: the text keeps its own values');
  }
}
for (const wf of [0.05, 12]) {   // as some files have it
  const h = start(); h.doc.change('X', () => h.doc.setStyle('textStyles', 'Thin', { font: 'Arial', h: 0, wf, obl: 0 }));
  const text = '(command "_.-STYLE" "Thin") (command "_.CIRCLE" "0,0" 1)'; await Promise.race([installLisp.ctx.runHidden(h.eng, '_LISPEVAL', text, { kind: 'eval', text }), wait(1500)]);
  same([h.doc.textStyles.get('Thin').wf, h.doc.current.textStyle, h.doc.all().some((x) => x.type === 'circle')], [wf, 'Thin', true], 'a width factor of ' + wf + ' from a file is kept, and the routine goes on');
}

console.log(`${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
