#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-cadcraft-space-enter.mjs: Space pressed on the drawing is the command line's Space (cadui-cmdline.js spaceSends, cadcraft.js cmdSpace).
 * From getcadcraft/cadcraft PR #100 by Shalom (@withshalom).
 *   node bin/test-cadcraft-space-enter.mjs [--build dev] [--verbose]
 * A click in the drawing leaves the drawing focused, not the command line. The page's keydown took the next Space there as a typed
 * character: the first Space after a click wrote a space into the command line, and only the second one ended LINE, answered a prompt
 * or repeated the last command. Checked here without a browser: the rule by itself (spaceSends), the rule on the prompts of real
 * commands (the real command engine with a stub host) with what the sent line then does, and that cadcraft.js asks that one rule from
 * the command line and from the page (its source text: the keys themselves need a browser). Ends with one line "N passed, M failed".
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
const APP = path.join(ROOT, 'public_html/assets/apps/cadcraft', opt('--build', 'dev'));
const VERBOSE = args.includes('--verbose');
const load = (f) => import(pathToFileURL(path.join(APP, f)).href);
const I18n = await load('i18n.js');
I18n.init({ strings: JSON.parse(fs.readFileSync(path.join(APP, 'lang/en.json'), 'utf8')) });
const { Doc } = await load('doc.js');
const Cmd = await load('commands.js');
const { spaceSends } = await load('cadui-cmdline.js');

let pass = 0, fail = 0;
const ok = (c, name, extra = '') => { if (c) { pass++; if (VERBOSE) console.log('  ok  ' + name); } else { fail++; console.log('  FAIL ' + name + (extra ? ' - ' + extra : '')); } };
const section = (s) => console.log('\n' + s);

section('The rule: Space sends the line, except while text is asked for or LISP is being typed');
{
  ok(spaceSends({ expects: null }) === true, 'no command running: Space is Enter');
  for (const kind of ['point', 'distance', 'angle', 'number', 'keyword', 'entity', 'select']) ok(spaceSends({ expects: kind }) === true, 'a prompt for a ' + kind + ': Space is Enter');
  ok(spaceSends({ expects: 'string' }) === false, 'a prompt for text: Space is a typed space');
  ok(spaceSends({ expects: 'string', spaceEnds: true }) === true, 'a text prompt that says Space ends it: Space is Enter');
  ok(spaceSends({ expects: 'string', spaceEnds: false }) === false, 'a text prompt that says it does not: a typed space');
  ok(spaceSends({ expects: null, lisp: true }) === false && spaceSends({ expects: 'point', lisp: true }) === false && spaceSends({ expects: 'string', spaceEnds: true, lisp: true }) === false,
    'a LISP expression being typed: a typed space, whatever is asked');
  ok(spaceSends({ expects: 'point', spaceEnds: undefined, lisp: undefined }) === true && spaceSends() === true, 'what is left out counts as not set');
}

function harness() {
  const doc = new Doc();
  const log = [];
  const host = { cursor: { x: 0, y: 0 }, selection: new Set(), print: (s) => log.push(String(s)), prompt: () => {}, setSelection: (s) => { host.selection = new Set(s); }, onSelectionChange: () => () => {}, preview: () => {}, pickAt: () => null, pickWindow: () => [], zoomExtents: () => {} };
  const eng = new Cmd.Engine(doc, host);
  const tick = () => new Promise((r) => setTimeout(r, 0));
  const settle = async () => { for (let i = 0; i < 8; i++) await tick(); };
  const type = async (...ls) => { for (const l of ls) { eng.text(l); await settle(); } };
  const click = async (x, y) => { eng.click({ x, y }); await settle(); };
  /** What cadcraft.js asks when Space is pressed with nothing typed (cmdSpace). */
  const space = () => spaceSends({ expects: eng.expects, spaceEnds: eng.waiting?.opts.spaceEnds });
  return { doc, host, eng, log, type, click, settle, space };
}

section('LINE drawn by clicks: one Space ends it, the next one repeats it');
{
  const { doc, eng, type, click, settle, space } = harness();
  await type('L');
  await click(0, 0);
  await click(10, 0);
  ok(eng.running === 'LINE' && eng.expects === 'point' && space() === true, 'LINE asks for the next point after two clicks: Space is Enter', String(eng.expects));
  await type('');   // the line the page sends for it
  ok(!eng.running && doc.count() === 1, 'that Enter ends LINE and keeps the segment', String(doc.count()));
  ok(eng.expects === null && space() === true, 'no command running: Space is Enter');
  await type('');
  ok(eng.running === 'LINE' && eng.expects === 'point', 'that Enter repeats LINE', String(eng.running));
  eng.escape(); await settle();
  ok(!eng.running && doc.count() === 1, 'Esc ends the repeat');
}

section('Prompts for text keep their space');
{
  const { eng, type, click, settle, space } = harness();
  await type('TEXT');
  await click(0, 0);
  await type('', '');   // the height and the rotation offered
  ok(eng.running === 'TEXT' && eng.expects === 'string' && space() === false, 'TEXT asks for its text: Space is a typed space', String(eng.expects));
  eng.escape(); await settle();
}
{
  const { doc, host, eng, type, settle, space } = harness();
  await type('L', '0,0', '10,0', '');
  host.selection = new Set(doc.all().map((e) => e.id));
  await type('CHPROP');
  ok(eng.running === 'CHPROP' && eng.expects === 'keyword' && space() === true, 'CHPROP asks which property: Space is Enter', String(eng.expects));
  await type('C');
  ok(eng.expects === 'string' && eng.waiting.opts.spaceEnds === true && space() === true, 'its color is one word (the prompt says Space ends it): Space is Enter', String(eng.expects));
  await type('', 'LA');
  ok(eng.expects === 'string' && eng.waiting.opts.spaceEnds === false && space() === false, 'its layer name can hold spaces: Space is a typed space', String(eng.expects));
  eng.escape(); await settle();
}

section('cadcraft.js: one handler for Space, asked by the command line and by the page');
{
  // cadcraft.js and the cadui-*.js modules its init() sections move to, read as one text (as bin/test-cadcraft.mjs does)
  const js = ['cadcraft.js', ...fs.readdirSync(APP).filter((f) => /^cadui-.*\.js$/.test(f)).sort()].map((f) => fs.readFileSync(path.join(APP, f), 'utf8')).join('\n');
  const part = (from, to) => { const i = js.indexOf(from), j = i < 0 ? -1 : js.indexOf(to, i + from.length); return j < 0 ? '' : js.slice(i, j); };   // the source from one marker to the next
  const fn = part('const cmdSpace = (e) => {', 'return false;');
  ok(/fracSpace\(ui\.input\.value\)/.test(fn) && /takeDrop\(\)/.test(fn) && /spaceSends\(\{ expects: engine\.expects, spaceEnds: engine\.waiting\?\.opts\.spaceEnds, lisp: host\.lispTyping\?\.\(ui\.input\.value\) \}\)/.test(fn),
    'cmdSpace: the space held in 4 1/2", the command list, then the rule with what the engine asks for');
  ok(/if \(e\.key === ' ' && cmdSpace\(e\)\) return;/.test(part('ui.input.addEventListener(\'keydown\', (e) => {', 'ui.input.addEventListener(\'input\'')), 'the command line\'s keydown asks cmdSpace');
  const page = (/if \(e\.key === ' ' && [^\r\n]*cmdSpace\(e\)\) return;/.exec(part('// ---- keyboard ----', 'ui.input.value += keypadPoint(e) || e.key;')) || [''])[0];
  ok(page !== '', 'the page\'s keydown asks it for Space pressed on the drawing, before the key would be typed into the command line');
  ok(/!e\.defaultPrevented/.test(page) && /!ownKeys\(t\)/.test(page) && /\[role="button"\]/.test(page), 'but not for a key a control took, nor in a menu or a list, nor on a link or a button by role');
}

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
