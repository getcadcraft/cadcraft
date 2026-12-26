#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-cadcraft-enter-busy.mjs: Enter while a command is busy between two prompts, FX.874 (commands.js Engine.text).
 *   node bin/test-cadcraft-enter-busy.mjs [--build dev] [--verbose]
 * A routine in a loop of point prompts (tools/cadcraft-test/lisp/number-tags.lsp, command NTAG) is busy for a moment
 * after every pick: it makes its object and only then asks again. Enter in that moment (or a right-click, or Space where
 * it is Enter) found no prompt waiting and was read as "repeat the last command": the engine stopped the routine and
 * started it again. A busy command that cannot be stopped was started a second time as soon as it ended.
 * Real doc.js and the real command engine with a stub host; no browser. Ends with one line "N passed, M failed".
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

let pass = 0, fail = 0;
const ok = (c, name, extra = '') => { if (c) { pass++; if (VERBOSE) console.log('  ok  ' + name); } else { fail++; console.log('  FAIL ' + name + (extra ? ' - ' + extra : '')); } };
const section = (s) => console.log('\n' + s);
const tick = () => new Promise((r) => setTimeout(r, 0));
const settle = async () => { for (let i = 0; i < 8; i++) await tick(); };

/**
 * An engine with the stub host, and ZZTAGS: a command that asks for points until Enter, as a routine's getpoint loop
 * does, and is busy after each pick until `go()` lets it ask again. While it is busy `host.cancelEdit` stops it, which
 * is what Esc does to a routine in the page (appload.js). With `fixed` nothing stops it, as nothing stops a built-in
 * command that is busy.
 */
function harness({ fixed = false } = {}) {
  const log = [];
  const st = { placed: 0, stopped: 0, go: null, stop: null };
  const host = {
    cursor: { x: 0, y: 0 }, selection: new Set(), print: (s) => log.push(String(s)), prompt: () => {}, setSelection: (s) => { host.selection = new Set(s); },
    onSelectionChange: () => () => {}, preview: () => {}, pickAt: () => null, pickWindow: () => [], zoomExtents: () => {},
    cancelEdit: () => { if (fixed || !st.stop) return false; st.stopped++; st.stop(); return true; },
  };
  const eng = new Cmd.Engine(new Doc(), host);
  const busy = () => new Promise((resolve, reject) => {
    st.go = () => { st.go = st.stop = null; resolve(); };
    st.stop = () => { st.go = st.stop = null; reject(new Cmd.Cancel()); };
  });
  const remove = Cmd.commandRegistry.add('ZZTAGS', [], async (c) => {
    for (;;) {
      const p = await c.point('Point for the next tag <done>', { none: true });
      if (!p) return;
      st.placed++;
      await busy();
    }
  });
  const starts = () => log.filter((l) => l === 'Command: ZZTAGS').length;
  const pick = async (x, y) => { eng.click({ x, y }); await settle(); };
  return { eng, log, st, starts, pick, remove };
}

section('Enter while a command is busy between two prompts');
{
  const { eng, log, st, starts, pick, remove } = harness();
  try {
    eng.text('ZZTAGS'); await settle();
    ok(eng.running === 'ZZTAGS' && eng.expects === 'point' && starts() === 1, 'the command asks for its first point', log.join('|'));
    await pick(1, 1);
    ok(eng.running === 'ZZTAGS' && !eng.waiting && st.placed === 1 && !!st.go, 'after the pick it is busy: running, and nothing is asked');
    eng.text(''); await settle();   // Enter in that moment
    ok(st.stopped === 0 && !log.includes('*Cancel*'), 'Enter while it is busy does not stop it', log.join('|'));
    ok(eng.running === 'ZZTAGS' && starts() === 1, 'and does not start it again', log.join('|'));
    st.go?.(); await settle();
    ok(eng.running === 'ZZTAGS' && eng.expects === 'point' && st.placed === 1, 'it goes on to its next prompt', log.join('|'));
    eng.text(''); await settle();   // Enter at the prompt
    ok(!eng.running && st.placed === 1 && starts() === 1 && !log.includes('*Cancel*'), 'Enter at the prompt ends it quietly', log.join('|'));
  } finally { remove(); }
}
{
  const { eng, log, st, starts, pick, remove } = harness({ fixed: true });
  try {
    eng.text('ZZTAGS'); await settle();
    await pick(1, 1);
    eng.text(''); await settle();   // Enter while it is busy and cannot be stopped
    st.go?.(); await settle();
    ok(eng.running === 'ZZTAGS' && eng.expects === 'point' && starts() === 1, 'a busy command that cannot be stopped goes on to its next prompt', log.join('|'));
    eng.text(''); await settle();   // Enter at the prompt
    ok(!eng.running && starts() === 1, 'and that Enter does not start it a second time once it has ended', log.join('|'));
  } finally { remove(); }
}

section('What stays as it was');
{
  const { eng, log, st, starts, pick, remove } = harness();
  try {
    eng.text('ZZTAGS'); await settle();
    eng.text(''); await settle();
    ok(!eng.running && eng.last === 'ZZTAGS', 'Enter at the first prompt ends the command; it is the last command');
    eng.text(''); await settle();
    ok(eng.running === 'ZZTAGS' && eng.expects === 'point' && starts() === 2, 'Enter with no command running repeats the last command', log.join('|'));
    await pick(2, 2);
    eng.escape(); await settle();
    ok(st.stopped === 1 && !eng.running && log.includes('*Cancel*'), 'Esc while the command is busy stops it', log.join('|'));
    eng.text('ZZTAGS'); await settle();
    await pick(3, 3);
    ok(eng.running === 'ZZTAGS' && !eng.waiting, 'busy again after a pick');
    eng.text('LINE'); await settle();
    ok(st.stopped === 2 && eng.running === 'LINE' && eng.expects === 'point', 'a command typed while another is busy ends that one and starts', log.join('|'));
    eng.escape(); await settle();
    ok(!eng.running, 'Esc ends it');
  } finally { remove(); }
}

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
