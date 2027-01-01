#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-cadcraft-routine-lines.mjs — UCS, -VIEW, -LAYOUT, -UNITS, -GROUP, AUDIT and ATTSYNC answered by LISP routines and scripts as other programs take them.
 * Usage: node bin/test-cadcraft-routine-lines.mjs        (npm test; or node tests/bin/test-cadcraft-routine-lines.mjs from the clone)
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
const { installLisp } = await load('lisp/install.js');
if (!installLisp.ctx) installLisp({ def: Cmd.commandRegistry.add, lookup: Cmd.lookup, commands: new Map(), aliases: new Map() });

let passed = 0, failed = 0;
const same = (got, want, what) => { const g = JSON.stringify(got), w = JSON.stringify(want); if (g === w) passed++; else { failed++; console.log(`  FAIL ${what}\n       wanted: ${w}\n       got:    ${g}`); } };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const G = await load('geom.js');
const { runInput } = await load('agents.js');
for (const f of ['groups-cmd.js', 'audit-cmd.js', 'layout-ops.js']) await load(f);
const Groups = await load('groups.js');
if (!Cmd.lookup('VIEW')) (await load('commands3d.js')).install3d(Cmd.commandRegistry.add, Cmd.commandRegistry.option, Cmd.lookup);
const R = (v) => +(+v).toFixed(3) + 0;
function start() {
  const doc = new Doc(), said = [], seen = [];
  doc.change('x', () => { doc.add({ type: 'line', x1: 0, y1: 0, x2: 10, y2: 0, layer: '0' }); doc.add({ type: 'circle', cx: 5, cy: 5, r: 2, layer: '0' }); });
  const host = { cursor: { x: 0, y: 0 }, selection: new Set(), print: (s) => said.push(String(s)), prompt() {}, preview() {}, onCommand() {}, setSelection(s) { this.selection = new Set(s); }, view: { scale: 1 }, settings: {},
    pickAt: (p) => { let best = null, bd = 0.5; for (const e of doc.all()) { const d = G.distToEntity(e, p, doc.blocks); if (d < bd) { bd = d; best = e.id; } } return best; },
    turnView: (a) => seen.push('turn ' + R(a)), zoomExtents: () => seen.push('extents'), zoomWindow: (a, b) => seen.push('window ' + [a.x, a.y, b.x, b.y].map(R).join(',')), viewRect: () => ({ cx: 5, cy: 5, w: 20, h: 10 }) };
  return { doc, said, seen, host, eng: new Cmd.Engine(doc, host) };
}
/** Run a routine; a line drawn last shows that it went on. → the drawing, or the error. */
async function lisp(code, h = start()) {
  const n = h.doc.model.size, all = code + ' (command "_.LINE" "90,90" "91,91" "")';
  await installLisp.ctx.runHidden(h.eng, '_LISPEVAL', all, { kind: 'eval', text: all }); await wait(5);
  h.fine = !h.said.some((s) => /; error|Unknown command/.test(s)) && !h.eng.running && (h.doc.layout ? h.doc.layout.entities : h.doc.model).size > (h.doc.layout ? 0 : n);
  if (!h.fine) { h.why = h.said.slice(-2); h.eng.escape(); await wait(2); }
  return h;
}
const script = async (text, h = start()) => { h.r = await runInput(h.eng, h.doc, h.host, text, { capture: () => () => {} }); await wait(3); h.fine = !h.r.waiting && !h.said.some((s) => /Unknown command/.test(s)); return h; };
const typed = async (answers, h = start()) => { for (const a of answers) { h.eng.text(a); await wait(3); } h.ask = h.eng.running ? h.eng.promptText() : ''; if (h.ask) { h.eng.escape(); await wait(2); } return h; };
const ucs = (h) => (h.doc.ucs ? [h.doc.ucs.x, h.doc.ucs.y, h.doc.ucs.ang * 180 / Math.PI].map(R) : null);

// UCS
for (const [code, want] of [['"_N" "5,6"', [5, 6, 0]], ['"_N" (list 5 6)', [5, 6, 0]], ['"_O" "5,6"', [5, 6, 0]], ['"_M" "5,6"', [5, 6, 0]], ['"_N" "5,6" "5,9"', [5, 6, 90]], ['"_N" "5,6" ""', [5, 6, 0]], ['"_N" "_Z" 30', [0, 0, 30]], ['"_Z" 30', [0, 0, 30]], ['"_W"', null], ['"_N" "_3" "1,1" "1,5" "0,1"', [1, 1, 90]], ['"_E" (entlast)', [5, 5, 0]]]) {
  const h = await lisp('(command "_.UCS" ' + code + ')'); same([h.fine, ucs(h)?.slice(0, 2) ?? null, code.includes('_E') ? null : ucs(h)?.[2] ?? null], [true, want?.slice(0, 2) ?? null, code.includes('_E') ? null : want?.[2] ?? null], 'UCS ' + code);
}
{ const h = await lisp('(command "_.UCS" "_N" "5,6") (command "_.UCS" "_S" "Here") (command "_.UCS" "_W") (command "_.UCS" "_R" "Here")'); same([h.fine, ucs(h), h.doc.ucsNamed.map((u) => u.name)], [true, [5, 6, 0], ['Here']], 'UCS Save, World, Restore');
  await lisp('(command "_.UCS" "_W") (command "_.UCS" "_S" "Here" "_Y") (command "_.UCS" "_O" "1,1") (command "_.UCS" "_R" "Here")', h); same([h.fine, ucs(h)], [true, null], 'UCS Save over it, with Yes');
  await lisp('(command "_.UCS" "_O" "1,1") (command "_.UCS" "_S" "Here" "_N") (command "_.UCS" "_R" "Here")', h); same([h.fine, ucs(h)], [true, null], 'UCS Save, with No');
  await lisp('(command "_.UCS" "_D" "Here")', h); same([h.fine, h.doc.ucsNamed.length], [true, 0], 'UCS Delete'); }
{ const h = await script('UCS N S Here\nUCS M 5,6\nUCS S There\nUCS O 0,1\nUCS R There\nLINE 0,0 1,1 \n'); same([h.fine, ucs(h), h.doc.ucsNamed.map((u) => u.name), h.doc.all().length], [true, [5, 6, 0], ['Here', 'There'], 3], 'a script: N and O are NAmed and OBject as before; M, S and R'); }
{ const h = await lisp('(command "_.UCS" "_O" (entlast))'); same([h.fine, ucs(h)?.slice(0, 2)], [true, [5, 5]], 'UCS _O and an object'); }
{ const h = await typed(['UCS', 'N']); same(h.ask.includes('Restore'), true, 'typed by a person: N is short for NAmed, as before'); }
{ const h = await typed(['UCS', '5,6']); same(h.ask.includes('X-axis'), true, 'typed by a person: an origin, then the X axis, as before'); }

// -LAYOUT
const sheets = (h) => h.doc.layouts.map((l) => l.name);
{ const h = await lisp('(command "_.-LAYOUT" "_N" "Plan") (command "_.-LAYOUT" "_N" "") (command "_.-LAYOUT" "_C" "Plan" "Plan B") (command "_.-LAYOUT" "_R" "Plan B" "Roof") (command "_.-LAYOUT" "_S" "Plan")');
  same([h.fine, sheets(h), h.doc.layout?.name], [true, ['Plan', 'Roof', 'Layout2'], 'Plan'], '-LAYOUT New with a name, New with Enter, Copy, Rename, Set');
  await lisp('(command "_.-LAYOUT" "_D" "Nope") (command "_.-LAYOUT" "_R" "Nope" "New") (command "_.-LAYOUT" "_D" "r*,layout*")', h); same([h.fine, sheets(h)], [true, ['Plan']], '-LAYOUT: a sheet there is not, and Delete with a pattern');
  await lisp('(command "_.-LAYOUT" "_N" "Plan")', h); same([h.fine, sheets(h)], [true, ['Plan']], '-LAYOUT New with a name there is: none made');
  await lisp('(command "_.-LAYOUT" "_D" "*")', h); same([h.fine, sheets(h)], [true, []], '-LAYOUT Delete *'); }
{ const h = await lisp('(command "_.-LAYOUT" "_D" "Layout1")'); same([h.fine, sheets(h)], [true, []], '-LAYOUT Delete in a drawing without sheets'); }
{ const h = await script('LAYOUT N\nLINE 0,0 1,1 \n'); same([h.fine, sheets(h)], [true, ['Layout1']], 'a script: LAYOUT N, then another command, as before'); }
{ const h = await script('LAYOUT N Roof\nMSPACE\n'); same(sheets(h), ['Roof'], 'a script: LAYOUT N and a name'); }
{ const h = await typed(['LAYOUT', 'N']); same([h.ask, sheets(h)], ['', ['Layout1']], 'typed by a person: no question for the name, as before'); }

// -VIEW
{ const h = await lisp('(command "_.-VIEW" "_S" "Plan") (command "_.-VIEW" "_W" "Corner" "0,0" "4,2") (command "_.-VIEW" "_R" "corner")');
  same([h.fine, h.doc.views.map((v) => v.name), h.seen], [true, ['Plan', 'Corner'], ['window 0,0,4,2']], '-VIEW Save, Window, Restore');
  await lisp('(command "_.-VIEW" "_D" "Plan")', h); same([h.fine, h.doc.views.map((v) => v.name)], [true, ['Corner']], '-VIEW Delete'); }
for (const top of ['"_TOP"', '"_T"', '"_O" "_T"', '"_O" "_TOP"']) { const h = start(); h.doc.ucs = { x: 1, y: 1, ang: 1 }; await lisp('(command "_.-VIEW" ' + top + ')', h); same([h.fine, ucs(h), h.seen], [true, null, ['turn 0', 'extents']], '-VIEW ' + top + ' in a flat drawing'); }
{ const h = start(); h.host.open3d = async () => { h.seen.push('3D tab'); return null; }; await script('VIEW R\nLINE 0,0 1,1 \n', h); same([h.seen, h.doc.all().length], [['3D tab'], 3], 'a script: VIEW R (Right), then another command, as before'); }

{ const h = start(); h.host.open3d = async () => { h.seen.push('3D tab'); return null; }; await script('VIEW T\nLINE 0,0 1,1 \n', h); same(h.seen, ['3D tab'], 'a script: VIEW T is the 3D view, as before'); }

// names that are also a pattern, a command or a setting
const withSheets = async (...names) => { const h = start(); for (const n of names) await lisp('(command "_.-LAYOUT" "_N" "' + n + '")', h); return h; };
for (const [all, del, left] of [[['Plan, 1', 'Plan', 'Other'], 'Plan, 1', ['Plan', 'Other']], [['2*4', '2x4', '2 by 4'], '2*4', ['2x4', '2 by 4']], [['2x4', '2 by 4', 'Roof'], '2*4', ['Roof']]]) { const h = await withSheets(...all); await lisp('(command "_.-LAYOUT" "_D" "' + del + '")', h); same(sheets(h), left, 'Delete "' + del + '" of ' + all.join(' | ') + ': the sheet with that very name first'); }
{ const h = await withSheets('A,B', 'A', 'B'); await script('-LAYOUT D A,B\n', h); same(sheets(h), ['A', 'B'], 'the same in a script'); }
{ const h = start(); h.eng.variableCommand ||= (n) => (/^(OSMODE|CLAYER)$/i.test(n) ? { name: n, fn: async (c) => { h.seen.push(n + ' ' + await c.string('New value')); } } : null); await script('-LAYOUT N\nOSMODE 33\n', h); same([sheets(h), h.seen], [['Layout1'], ['OSMODE 33']], 'a script: a setting on the next line is no name of a sheet'); h.host.open3d = async () => { h.seen.push('3D tab'); return null; }; await lisp('(command "_.-LAYOUT" "_D" "*")', h); h.seen.length = 0; await script('VIEW R\nCLAYER 0\n', h); same(h.seen, ['3D tab', 'CLAYER 0'], 'nor of a view'); }
{ const h = start(); let rest = ['N', 'LINE', '0,0', '1,1', '']; h.eng.run('LAYOUT'); await wait(3); while (rest.length) { const a = rest.shift(), then = rest.slice(); h.eng.ahead = () => then; if (h.eng.running) h.eng.text(a); else h.eng.run(a); await wait(8); } h.eng.ahead = null; same([sheets(h), h.doc.layout ? h.doc.layout.entities.size > 0 : false], [['Layout1'], true], 'a toolbar button: the next command, without an underscore, is no name'); }
{ const h = start(); const n = h.doc.all().length; await script('ATTSYNC\nCIRCLE 0,0 1\nLINE 0,0 1,1 \n', h); same([h.fine, h.doc.all().length], [true, n + 2], 'a script: ATTSYNC without attributes lets the next lines be'); const k = await lisp('(command "_.ATTSYNC" "")'); same(k.fine, true, 'and a routine goes on'); }
{ const h = start(); h.doc.ucsNamed = [{ name: 'Here', x: 1, y: 2, ang: 0 }]; await lisp('(command "_.UCS" "_N" "?")', h); same([h.fine, h.said.some((s) => s.includes('Here'))], [true, true], 'UCS _N ? lists the named ones, as before'); }
{ const h = await lisp('(command "_.-GROUP" "_C" "G1" "" (ssget "_X") "")'); await lisp('(command "_.-GROUP" "_REN" "G1" "")', h); same([h.said.some((s) => /Error: /.test(s)), h.fine], [false, true], '-GROUP: Enter at the new name ends it'); }

// -UNITS
{ const h = start(), was = [h.doc.meta.lunits, h.doc.undoStack.length]; await lisp('(command "_.-UNITS" 4 8 7)', h); same([h.doc.meta.lunits, h.doc.undoStack.length], was, 'a refused answer changes nothing'); }
const units = (h) => [h.doc.meta.lunits, h.doc.meta.luprec, h.doc.meta.aunits, h.doc.meta.auprec];
for (const [code, want] of [['2 3 1 2 0 "_N"', [2, 3, 0, 2]], ['"4" "16" "5" "1" "" ""', [4, 4, 4, 1]], ['4 256 2 0 0 "_N"', [4, 8, 1, 0]], ['"" ""', null]]) if (want) { const h = await lisp('(command "_.-UNITS" ' + code + ')'); same([h.fine, units(h)], [true, want], '-UNITS ' + code); }
{ const h = await lisp('(command "_.-UNITS" 2 3 1 2 90 "_Y")'); same([h.fine, h.said.some((s) => s.startsWith('Angles still start at east'))], [true, true], '-UNITS with another direction: it says so'); }
{ const h = await lisp('(command "_.-UNITS" 4 5 1 2 0 "_N")'); same(h.fine, false, '-UNITS refuses a denominator of 5'); }
{ const h = await lisp('(command "_.UNITS" "_D" 3)'); same([h.fine, h.doc.meta.luprec], [true, 3], "UNITS' own answers, as before"); }
{ const h = await typed(['UNITS', '2']); same(h.doc.meta.luprec === 2, false, 'typed by a person, 2 is no format'); }

// -GROUP
const groups = (h) => [...Groups.listGroups(h.doc).values()].map((g) => [g.name, g.ids.length, g.desc || '', g.selectable !== false]);
{ const h = await lisp('(command "_.-GROUP" "_C" "Door" "Front" (entlast) "")'); same([h.fine, groups(h)], [true, [['Door', 1, 'Front', true]]], '-GROUP Create');
  await lisp('(command "_.-GROUP" "_A" "door" (entnext) "") (command "_.-GROUP" "_REN" "Door" "Gate") (command "_.-GROUP" "_S" "Gate" "_N")', h); same([h.fine, groups(h)], [true, [['Gate', 2, 'Front', false]]], '-GROUP Add, REName, Selectable');
  await lisp('(command "_.-GROUP" "_R" "Gate" (entnext) "")', h); same([h.fine, groups(h).map((g) => g[1])], [true, [1]], '-GROUP Remove');
  await lisp('(command "_.-GROUP" "_C" "Gate" "" (entnext) "")', h); same(h.fine, false, '-GROUP Create with a name there is: the routine stops'); h.said.length = 0;
  await lisp('(command "_.-GROUP" "_E" "Gate")', h); same([h.fine, groups(h)], [true, []], '-GROUP Explode'); }
{ const h = await lisp('(command "_.-GROUP" "_C" "*" "" (ssget "_X") "")'); same([h.fine, groups(h).map((g) => [g[0], g[1]])], [true, [['*A1', 2]]], '-GROUP Create without a name'); }
{ const h = await lisp('(command "_.GROUP" (ssget "_X") "" "Both" "")'); same([h.fine, groups(h).map((g) => g[0])], [true, ['Both']], "GROUP's own order, as before"); }

// AUDIT, ATTSYNC
{ const h = await lisp('(command "_.AUDIT" "_Y") (command "_.AUDIT" "_N")'); same(h.fine, true, 'AUDIT Yes and No in a sound drawing'); }
{ const h = start(); h.doc.change('x', () => h.doc.add({ type: 'line', x1: 3, y1: 3, x2: 3, y2: 3, layer: '0' })); const n = h.doc.all().length; await lisp('(command "_.AUDIT" "_Y")', h); same([h.said.some((s) => /; error|Unknown/.test(s)), h.doc.all().length], [false, n], 'AUDIT Yes takes the line without a length out'); }
{ const h = await typed(['AUDIT']); same([h.ask, h.said.length > 0], ['', true], 'typed by a person: no question when there is nothing to fix'); }
const tagged = () => { const h = start(); h.doc.change('x', () => { for (const n of ['Door', 'Window']) { h.doc.defineBlock({ name: n, base: { x: 0, y: 0 }, entities: [{ type: 'line', x1: 0, y1: 0, x2: 1, y2: 0, layer: '0' }], attdefs: [{ tag: 'NO', prompt: '', def: '1', x: 0, y: 0, h: 1 }] }); h.doc.add({ type: 'insert', block: n, x: 20, y: n === 'Door' ? 0 : 9, sx: 1, sy: 1, rot: 0, layer: '0' }); } }); return h; };
const full = (h) => h.doc.all().filter((e) => e.type === 'insert').map((e) => e.attrs?.NO ?? null);
for (const [code, want] of [['"_N" "Door"', ['1', null]], ['"_N" "*"', ['1', '1']], ['"_N" "Nope"', [null, null]], ['"_S" (entlast) "_Y"', [null, '1']], ['"_S" (entlast) "_N"', [null, null]], ['"_S" (entlast)', [null, '1']]]) { const h = await lisp('(command "_.ATTSYNC" ' + code + ')', tagged()); same([h.fine, full(h)], [true, want], 'ATTSYNC ' + code); }
{ const h = await lisp('(command "_.ATTSYNC" "_N" "Door")'); same(h.fine, true, 'ATTSYNC in a drawing without attributes'); }

console.log(`${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
