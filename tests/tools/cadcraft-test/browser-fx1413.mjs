#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/** FX.1413: a script that opens a window stops with a message; "12,15" at Select objects is a point when no object has those codes. */
// lane: browser
import { start, finish, ok } from './msg1206-harness.mjs';

const H = await start('fx1413', 'fx1413');
const T = await H.open({});
const st = () => T.cc(() => {
  const C = window.cadcraft, d = C.engine.doc;
  return { run: C.engine.running || '', busy: C.engine.busy, last: [...document.querySelectorAll('[data-history] li')].slice(-8).map((l) => l.textContent).join(' | '),
    dlg: !!document.querySelector('dialog[open]'), count: d.count(), layer: d.current.layer, layers: [...d.layers.keys()], sel: C.host?.selection?.size };
});
const run = async (...s) => { for (const x of s) await T.typeCmd(x); await T.page.waitForTimeout(700); return st(); };
const script = async (text) => { await T.cc((t) => window.cadcraft.host.runScriptText('t.scr', t), text); await T.page.waitForTimeout(300); return st(); };

let t0 = Date.now();
let s = await script('LAYER\nCIRCLE 0,0 5');
ok(!s.dlg && !s.busy && /LAYER opens a window/.test(s.last) && s.count === 0 && Date.now() - t0 < 20000, 'SCRIPT with LAYER stops with the message', JSON.stringify(s) + ' ' + (Date.now() - t0) + ' ms');
await T.shot('script-window');
s = await script('OPEN\nCIRCLE 0,0 5');
ok(!s.dlg && !s.busy && /opens a window/.test(s.last) && s.count === 0, 'SCRIPT with OPEN (file chooser) stops', JSON.stringify(s));
t0 = Date.now();
s = await run('(command "LAYER")'); await T.page.waitForTimeout(800); s = await st();
ok(!s.dlg && !s.busy && /LAYER opens a window/.test(s.last), '(command "LAYER") stops with the message', JSON.stringify(s) + ' ' + (Date.now() - t0) + ' ms');
s = await run('(command "_.-LAYER" "_M" "TESTLAYER" "_C" "3" "" "")');
ok(s.layers.includes('TESTLAYER') && !s.dlg && !s.busy, '-LAYER from a script still runs', JSON.stringify(s));
s = await script('-LAYER M S2 C 1  \nCIRCLE 0,0 5');
ok(s.layers.includes('S2') && s.count === 1 && !s.busy, 'a script without windows runs through', JSON.stringify(s));
s = await run('LAYER'); ok(s.dlg, 'typed by a person, LAYER still opens its window', JSON.stringify(s));
await T.cc(() => document.querySelectorAll('dialog[open]').forEach((d) => d.close())); await T.key('Escape');
s = await run('L', '0,30', '#40,30', '');
s = await run('ERASE', '20,30'); s = await run('');
ok(s.count === 1, '"20,30" typed at Select objects picks the line there', JSON.stringify(s));
await H.done(); finish();
