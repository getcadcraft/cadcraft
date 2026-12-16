#!/usr/bin/env node
// SPDX-License-Identifier: Apache-2.0
// lane: light
/**
 * test-cadcraft-script.mjs — CadCraft's SCRIPT command (script-cmd.js, s-2849): a .scr command script run as typed, ONE undo step.
 * Headless, on the same runner the page uses (agents.js runInput through tools/cli/headless/cad.mjs).
 *   node bin/test-cadcraft-script.mjs
 */
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const { CadSession } = await import(pathToFileURL(path.join(ROOT, 'tools/cli/headless/cad.mjs')).href);
const { load } = await import(pathToFileURL(path.join(ROOT, 'tools/cli/headless/apps.mjs')).href);
let pass = 0, fail = 0;
const ok = (c, m, extra = '') => { if (c) { pass++; console.log('  ok   ' + m); } else { fail++; console.log('  FAIL ' + m + (extra ? '  ' + extra : '')); } };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

const s0 = await CadSession.blank();   // loads commands.js first
const SC = await load('cadcraft', 'script-cmd.js');   // registers SCRIPT in the same registry
const kinds = (s) => [...s.doc.entities.values()].map((e) => e.type).sort().join(',');

console.log('scriptStats');
ok(JSON.stringify(SC.scriptStats('LINE 0,0 1,1\n\n; a note\nCIRCLE 0,0 1\n')) === JSON.stringify({ lines: 4, commands: 2 }), 'lines and commands counted (a ; line is a comment, the last newline ends the file)');

console.log('a script as typed: one undo step');
{
  const s = await CadSession.blank();
  const before = s.doc.undoStack.length;
  const r = await s.run('RECTANG 0,0 100,50\nCIRCLE 50,25 20\n', { label: 'SCRIPT box.scr' });
  ok(!r.error, 'no error', r.error || '');
  ok(r.added.length === 2 && kinds(s) === 'circle,poly', 'a rectangle and a circle: ' + kinds(s));
  const c = [...s.doc.entities.values()].find((e) => e.type === 'circle');
  ok(c && Math.abs(c.r - 20) < 1e-9 && Math.abs(c.cx - 50) < 1e-9 && Math.abs(c.cy - 25) < 1e-9, 'the circle is where the script said');
  ok(s.doc.undoStack.length === before + 1 && r.undo === 'SCRIPT box.scr', 'ONE undo step, named SCRIPT box.scr: ' + r.undo);
  s.undo(1, { any: true });
  ok(s.doc.entities.size === 0, 'one Undo takes the whole script back');
}

console.log('an empty line is Enter; spaces end answers');
{
  const s = await CadSession.blank();
  const r = await s.run('LINE 0,0 10,0 10,10\n\nCIRCLE 5,5 2\n', { label: 'SCRIPT lines.scr' });
  ok(!r.error && kinds(s) === 'circle,line,line', 'two lines, ended by the empty line, then a circle: ' + kinds(s), r.error || '');
}

console.log('a command left waiting at the end is ended');
{
  const s = await CadSession.blank();
  const r = await s.run('LINE 0,0 10,0', { label: 'SCRIPT open.scr' });
  ok(!r.error && kinds(s) === 'line', 'the line is kept, LINE is ended: ' + kinds(s), r.error || '');
}

console.log('the SCRIPT command: pick, then hand over to the page runner');
{
  const s = await CadSession.blank();
  const got = [];
  s.host.runScriptText = (name, text) => got.push({ name, text });
  s.host.pickText = async ({ accept }) => { got.push({ accept }); return { name: 'box.scr', text: 'CIRCLE 0,0 5\n' }; };
  await s.run('SCRIPT');
  await wait(20);
  ok(got[0]?.accept === '.scr,.txt', 'the picker asks for .scr and .txt files');
  ok(got[1]?.name === 'box.scr' && got[1]?.text === 'CIRCLE 0,0 5\n', 'the picked file goes to the runner after SCRIPT ends');
  const out = [];
  s.host.pickText = async () => ({ name: 'empty.scr', text: '  \n' });
  const p = s.host.print; s.host.print = (x) => { out.push(String(x)); p(x); };
  await s.run('SCRIPT'); await wait(20);
  ok(out.some((l) => /empty\.scr is empty/.test(l)) && got.length === 2, 'an empty file is named and not run');
  s.host.scriptRunning = true; out.length = 0;
  await s.run('SCRIPT'); await wait(20);
  ok(out.some((l) => /already running/.test(l)), 'a second SCRIPT while one runs is refused');
}

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
