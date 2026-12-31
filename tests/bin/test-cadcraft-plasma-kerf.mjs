#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-cadcraft-plasma-kerf.mjs: a plasma cutter's file is offset by a Cut layer's kerf, and the Help says so. node bin/test-cadcraft-plasma-kerf.mjs
 * The plasma page listed kerf offset as not built, so a person could correct the drawing and have the file corrected again.
 */
import fs from 'node:fs';
import { cleanJob } from '../public_html/assets/apps/cadcraft/dev/laser/laser-model.js';
import { plan } from '../public_html/assets/apps/cadcraft/dev/laser/laser-plan.js';
import { plasmaBlocks } from '../public_html/assets/apps/cadcraft/dev/laser/laser-plasma.js';

let pass = 0, fail = 0;
const ok = (c, m, extra = '') => { if (c) pass++; else { fail++; console.log('  FAIL ' + m + (extra ? ' - ' + extra : '')); } };

// a 40 mm square with a 10 mm square hole in it
const square = (x, y, s) => [{ x, y }, { x: x + s, y }, { x: x + s, y: y + s }, { x, y: y + s }];
const job = cleanJob({ machine: { kind: 'plasma' }, layers: [{ name: 'CUT', mode: 'cut', speed: 1000, kerf: 1.5 }] });
const blocks = plasmaBlocks(plan(job, { shapes: [{ layer: 'CUT', loops: [square(0, 0, 40)] }, { layer: 'CUT', loops: [square(15, 15, 10)] }] }));
const across = (b) => Math.max(...b.moves.map((m) => m.x)) - Math.min(...b.moves.map((m) => m.x));
ok(blocks.length === 2, 'two cuts', String(blocks.length));
ok(Math.abs(across(blocks[0]) - 8.5) < 1e-3, 'the hole is cut a kerf smaller', String(across(blocks[0])));
ok(Math.abs(across(blocks[1]) - 41.5) < 1e-3, 'the outline is cut a kerf larger', String(across(blocks[1])));

const help = fs.readFileSync(new URL('../public_html/assets/apps/cadcraft/dev/help/plasma-cutting.md', import.meta.url), 'utf8').replace(/\r/g, '');
const section = (name) => help.split('\n## ').find((s) => s.startsWith(name + '\n')) || '';
ok(section('Not built yet') && !section('Not built yet').toLowerCase().includes('kerf'), 'the Help does not list kerf offset as not built');
ok(section('Kerf').includes('{{ui:Kerf (mm)}}'), 'the Help says where the kerf is typed');

console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
