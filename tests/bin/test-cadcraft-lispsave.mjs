#!/usr/bin/env node
// SPDX-License-Identifier: Apache-2.0
/**
 * test-cadcraft-lispsave.mjs — s-3251, s-3255, s-3259: a loaded .lsp file runs once (also after a stop), the script forms of
 * -ARRAY and -HATCH, AREA / PERIMETER, entget 42, and what a saved DXF says about dimensions. No browser.
 *
 *   node bin/test-cadcraft-lispsave.mjs
 */
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const APP = path.join(ROOT, 'public_html/assets/apps/cadcraft/dev');
const load = (f) => import(pathToFileURL(path.join(APP, f)).href);
(await load('i18n.js')).init({ strings: JSON.parse(fs.readFileSync(path.join(APP, 'lang/en.json'), 'utf8')) });

let pass = 0, fail = 0;
const ok = (c, name, extra = '') => { if (c) pass++; else { fail++; console.log('  FAIL ' + name + (extra ? ' — ' + extra : '')); } };

// ---- the worker runner, with a stand-in Worker that records what it is sent (s-3251) ----
const sent = [];
let replayCall = null, answer = null;
globalThis.fetch = async () => ({ ok: true, text: async () => '' });
URL.createObjectURL = () => 'blob:test';
globalThis.Worker = class {
  constructor() { this.on = new Set(); setTimeout(() => this.emit({ t: 'ready' }), 0); }
  addEventListener(type, fn) { if (type === 'message') this.on.add(fn); }
  removeEventListener(type, fn) { this.on.delete(fn); }
  emit(data) { for (const fn of [...this.on]) fn({ data }); }
  terminate() {}
  postMessage(m) {
    if (m.t === 'reply') { answer = m; return; }
    if (m.t !== 'run') return;
    sent.push(m.op + ':' + (m.name || ''));
    if (replayCall && m.name === replayCall) this.emit({ t: 'call', id: 1, method: 'command', args: [['_.LINE']] });
    setTimeout(() => this.emit({ t: 'done', id: m.id, res: { ok: true } }), 5);
  }
};
const { workerRunner } = await load('lisp/client.js');
let drew = 0;
const session = { loaded: new Map(), loading: null, out: { write() {} }, defun() {}, cad: { command() { drew++; return true; } } };
const file = (name) => { session.loaded.set(name, { name, text: '', kind: 'lsp' }); session.loading = name; };
file('one.lsp');
const r = await workerRunner(session);
await r.load('one.lsp', '');
ok(sent.join() === 'load:one.lsp', 's-3251: the first worker loads the file once', sent.join());
file('loop.lsp'); r.stop();   // stopped while loading
sent.length = 0; replayCall = 'one.lsp'; file('two.lsp');
await r.load('two.lsp', '');
ok(sent.join() === 'load:one.lsp,unreact:,load:two.lsp', 's-3251: after a stop, earlier files come back once; not the loading one, not the stopped one', sent.join());
ok(drew === 0 && answer && answer.value === null, 's-3251: loading them back draws nothing', String(drew));

// ---- the script forms (s-3259) ----
const { Doc } = await load('doc.js');
const { Engine } = await load('commands.js');
await load('cmdline-cmds.js');
const { sessionFor } = await load('lisp/session.js');
const { installLisp } = await load('lisp/install.js');
const Cmd = await load('commands.js');
const doc = new Doc(), log = [];
const host = { cursor: { x: 0, y: 0 }, selection: new Set(), print: (s) => log.push(String(s)), prompt() {}, preview() {}, setSelection(s) { this.selection = s; }, settings: {} };
const engine = new Engine(doc, host);
if (!installLisp.ctx) installLisp({ def: Cmd.commandRegistry.add, lookup: Cmd.lookup, commands: new Map(), aliases: new Map() });
const s = sessionFor(engine, { lookup: Cmd.lookup });
const lisp = async (t) => { const res = await s.evalText(t); if (!res.ok) log.push('ERR ' + res.error); return res; };
const printed = () => log.join('\n');

await lisp('(command "_.CIRCLE" (list 0 0) 1)');
await lisp('(command "_.-ARRAY" (entlast) "" "_R" "2" "3" "10" "20")');
const at = doc.all().map((e) => e.cx + ':' + e.cy).sort().join(' ');
ok(at === '0:0 0:10 20:0 20:10 40:0 40:10', '-ARRAY R: rows, columns, row spacing, column spacing', at);
await lisp('(command "_.CIRCLE" (list 100 100) 10)');
await lisp('(command "_.-HATCH" "_P" "ANSI31" "2" "45" "_S" (entlast) "" "")');
const h = doc.all().find((e) => e.type === 'hatch');
ok(h && h.pscale === 2 && Math.abs(h.pangle - Math.PI / 4) < 1e-9, '-HATCH P takes pattern, scale, angle', printed().slice(-200));
await lisp('(command "_.RECTANG" (list 0 50) (list 10 70))');
await lisp('(command "_.AREA" "_O" (entlast))');
ok(s.cad.getvar('AREA') === 200 && s.cad.getvar('PERIMETER') === 60, 'AREA and PERIMETER are readable', s.cad.getvar('AREA') + ' ' + s.cad.getvar('PERIMETER'));
await lisp('(command "_.DIMLINEAR" (list 0 0) (list 12 0) (list 5 -4))');
await lisp('(princ (strcat "M=" (rtos (cdr (assoc 42 (entget (entlast)))) 2 1)))');
ok(printed().includes('M=12'), 'entget of a dimension has group 42');
await lisp('(foreach v (list "DIMEXO" "DIMEXE" "DIMGAP" "DIMCEN") (setvar v 0.5))');
ok(['exo', 'exe', 'gap', 'cen'].every((k) => doc.current.dim[k] === 0.5), 'setvar DIMEXO, DIMEXE, DIMGAP, DIMCEN');
await lisp('(setvar "INSUNITS" 4)');
ok(doc.meta.units === 'millimeters', 'setvar INSUNITS');

// ---- what a saved file says (s-3255) ----
const { writeDxf2000 } = await load('dxf2000.js');
const { readDxf } = await load('dxf.js');
const { saveDwg } = await load('dwg-save.js');
const { importDwg } = await load('dwg-import.js');
const { readDwg } = await load('dwg/read.js');
const d = new Doc();
d.current.dim = { ...d.current.dim, scale: 6 };
d.change('x', () => d.add({ type: 'dim', kind: 'linear', layer: '0', p1: { x: 0, y: 0 }, p2: { x: 10, y: 0 }, loc: { x: 5, y: -4 }, rot: 0, st: { ...d.current.dim }, xd: { OTHERAPP: [[1000, 'hello'], [1005, '2F']] } }));
const text = writeDxf2000(d).text.replace(/\r/g, '');
const pairs = text.split('\n').map((x) => x.trim()).join('\n');
ok(/\n\$DIMSCALE\n40\n6\n/.test(pairs), 'header $DIMSCALE is the current 6');
ok(/AcDbDimension\n[\s\S]{0,80}?\n70\n160\n42\n10\n/.test(pairs), 'group 42 carries the measured value');
ok(!/\n1000\nDSTYLE\n/.test(pairs), 'no override list when the dimension matches its style');
const opened = new Doc(); opened.load(readDxf(text));
for (const [name, back] of [['DXF', readDxf(text)], ['DWG', importDwg(readDwg(saveDwg(opened).bytes), { versionTag: 'AC1015' })]]) {
  const q = new Doc(); q.load(back);
  const e = q.all()[0];
  ok(e?.st.scale === 6 && e.kind === 'linear', name + ' reopens with scale 6', JSON.stringify(e?.st.scale));
  ok(e?.xd?.OTHERAPP?.length === 2 && e.xd.OTHERAPP[0][1] === 'hello' && e.xd.OTHERAPP[1][1] === '0', name + ' keeps another application\'s data, its handle emptied', JSON.stringify(e?.xd));
}
const o = new Doc();
o.change('x', () => o.add({ type: 'dim', kind: 'linear', layer: '0', p1: { x: 0, y: 0 }, p2: { x: 10, y: 0 }, loc: { x: 5, y: -4 }, rot: 0, st: { ...o.current.dim, txt: 7 } }));
const q = new Doc(); q.load(readDxf(writeDxf2000(o).text));
ok(q.all()[0].st.txt === 7 && q.all()[0].st.asz === 2.5, 'a dimension\'s own override still round-trips');

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
