#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-cadcraft-handle-find.mjs — an object picked by its handle (MW.1216): handle-find.js, H and a typed code at
 * "Select objects", and the Handle line of LIST.
 * Usage: node bin/test-cadcraft-handle-find.mjs [--build dev|x.y] [--verbose]
 */
import path from 'node:path';
import fs from 'node:fs';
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
const { Engine } = await load('commands.js');
const { findByHandle, handleOf, looksLikeCodes } = await load('handle-find.js');

let pass = 0, fail = 0;
const ok = (c, name, extra) => { if (c) { pass++; if (VERBOSE) console.log('  ok  ' + name); } else { fail++; console.log('  FAIL ' + name + (extra !== undefined ? ' — ' + JSON.stringify(extra) : '')); } };
const line = (y, layer = '0', handle) => ({ type: 'line', layer, x1: 0, y1: y, x2: 10, y2: y, ...(handle ? { handle } : {}) });

// ---- a drawing as a file gives it: handles
const doc = new Doc();
doc.load({ entities: [line(0, '0', '2F4'), line(1, '0', '2F5'), line(2, 'L', '2F6'), line(3, '0', 'ADD'), line(4, 'OFF', '2F7')], layers: [{ name: '0' }, { name: 'L', locked: true }, { name: 'OFF', on: false }] });
const ids = doc.all().map((e) => e.id);
ok(handleOf(doc, doc.get(ids[0])) === '2F4', 'the file\'s handle names the object');
let r = findByHandle(doc, '2f4');
ok(r.ids.join() === String(ids[0]), 'lower case', r);
ok(findByHandle(doc, '002F4').ids.length === 1, 'leading zeros are ignored');
r = findByHandle(doc, '2F4, 2f5 ,ZZZ,FFFF');
ok(r.ids.length === 2 && r.bad.join() === 'ZZZ' && r.none.join() === 'FFFF', 'a list, a bad code, a code nothing has', r);
ok(findByHandle(doc, '12345678901234567').bad.length === 1, 'more than 16 digits is no handle');
ok(looksLikeCodes('2F4') && looksLikeCodes('2F4,2F5') && !looksLikeCodes('ADD') && !looksLikeCodes('BA') && !looksLikeCodes('2P') && !looksLikeCodes('2,3.5'), 'what reads as a bare code');

// ---- a drawing with handles: an object drawn since the last save has none yet
doc.change('add', () => doc.add(line(5)));
const fresh = doc.all().at(-1);
ok(handleOf(doc, fresh) === '' && findByHandle(doc, fresh.id.toString(16)).ids.length === 0, 'a new object in a drawing with handles has no code', handleOf(doc, fresh));

// ---- a drawing never saved to DXF: the number in hex
const d2 = new Doc();
d2.change('add', () => { for (let i = 0; i < 12; i++) d2.add(line(i)); });
const e11 = d2.all()[10];
ok(handleOf(d2, e11) === e11.id.toString(16).toUpperCase() && findByHandle(d2, handleOf(d2, e11).toLowerCase()).ids[0] === e11.id, 'no file handles: the id in hex', handleOf(d2, e11));

// ---- at the prompt
const run = (d) => {
  const log = [];
  const host = { cursor: { x: 0, y: 0 }, selection: new Set(), shift: false, print: (s) => log.push(s), prompt: (s) => { host.lastPrompt = s; }, setSelection: (s) => { host.selection = new Set(s); }, preview: () => {} };
  const eng = new Engine(d, host);
  const type = async (...a) => { for (const s of a) { eng.text(s); await new Promise((res) => setTimeout(res, 0)); } };
  return { eng, host, log, type, last: () => log.at(-1) };
};
let c = run(doc);
c.eng.run('ERASE');
await c.type('H');
ok(c.host.lastPrompt === 'Handle:', 'H asks for a handle', c.host.lastPrompt);
await c.type('2f4');
ok(c.last() === '1 found' && c.host.selection.has(ids[0]) && /Select objects/.test(c.host.lastPrompt), 'H then a code: selected, the prompt goes on', [c.log, c.host.lastPrompt]);
await c.type('HANDLE', 'ZZZ');
ok(/"ZZZ" is not a handle/.test(c.last()), 'not a code: one line', c.last());
await c.type('H', 'FFFF');
ok(c.last() === 'No object has the handle FFFF.' && c.host.selection.size === 1, 'no such object', c.last());
await c.type('H', '');
ok(c.host.selection.size === 1 && /Select objects/.test(c.host.lastPrompt), 'Enter at Handle: changes nothing');
await c.type('2F6');
ok(c.last() === 'That object is on a locked layer.' && c.host.selection.size === 1, 'a locked layer refuses', c.last());
await c.type('2F7');
ok(/hidden, or on a layer/.test(c.last()) && c.host.selection.size === 1, 'an off layer refuses', c.last());
await c.type('2F5');
ok(c.host.selection.size === 2, 'a code typed as it is', c.log.slice(-2));
await c.type('R', '2F5');
ok(c.host.selection.size === 1 && /1 removed|Removed|removed/i.test(c.last()), 'in Remove mode a code takes out', [c.last(), c.host.selection.size]);
await c.type('ADD', '2F4,2F5');
ok(c.host.selection.size === 2 && c.last() === '1 found', 'ADD is the word; a list adds what is new', [c.last(), c.host.selection.size]);
await c.type('H', 'ADD');
ok(c.host.selection.size === 3, 'after H a word-like code is a code', c.log.slice(-2));
await c.type('');
await c.eng.done;
ok(!doc.get(ids[0]) && !doc.get(ids[1]) && !doc.get(ids[3]) && !!doc.get(ids[2]), 'ERASE erased what was picked');
doc.undo();
ok(!!doc.get(ids[0]), 'undo');

c = run(doc);
c.eng.run('LIST');
await c.type('2F4', '');
await c.eng.done;
ok(c.log.includes('  Handle: 2F4'), 'LIST shows the handle', c.log);
c = run(doc);
c.host.selection = new Set([fresh.id]);
c.eng.run('LIST');
await c.eng.done;
ok(c.log.some((l) => /Handle: none yet/.test(l)), 'LIST says in words when there is none yet', c.log);
c = run(doc);
c.eng.run('MOVE');
c.eng.text('2F4', { script: true });
ok(c.host.selection.size === 0, 'a script\'s bare code is read as before');
c.eng.escape();

console.log('\n' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
