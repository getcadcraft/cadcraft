#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/** s-3285, s-3287, s-3289, s-3253 in the real lab page: typing at the command line, the list, clickable prompt options. */
// lane: browser
import { start, finish, ok } from './msg1206-harness.mjs';

const H = await start('cmd1223b', 'cmdline-1223b');
const T = await H.open({});
const st = () => T.cc(() => {
  const C = window.cadcraft, d = C.engine.doc;
  return { run: C.engine.running, prompt: document.querySelector('[data-prompt]').textContent, last: [...document.querySelectorAll('[data-history] li')].slice(-5).map((l) => l.textContent).join(' | '),
    dlg: !!document.querySelector('dialog[open]'), layer: d.current.layer, count: d.count(), layers: [...d.layers.keys()], ortho: C.engine.host.getToggle?.('ortho') };
});
const esc = async () => { await T.cc(() => document.querySelectorAll('dialog[open]').forEach((d) => d.close())); for (let i = 0; i < 3; i++) await T.key('Escape'); await T.page.fill('[data-cmd-input]', ''); };
const run = async (...s) => { for (const x of s) await T.typeCmd(x); return st(); };

let s = await run('CLAYER');
ok(s.run === 'CLAYER' && /CLAYER <"0">/.test(s.prompt) && s.count === 0, 'CLAYER asks for the value, COPYTOLAYER does not start', JSON.stringify(s));
await esc();
s = await run('OSMODE'); ok(s.run === 'OSMODE' && /OSMODE <\d+>/.test(s.prompt), 'OSMODE', s.prompt); await esc();
for (const n of ['MIRRTEXT', 'PICKFIRST', 'PDMODE', 'ORTHOMODE', 'FILLETRAD', 'DIMZIN']) {
  await T.page.click('[data-cmd-input]'); await T.page.keyboard.type(n); await T.page.waitForTimeout(150);
  const note = await T.cc(() => document.querySelector('.cc-cmdline, form:has([data-cmd-input])')?.textContent || document.body.textContent);
  await T.key('Enter'); s = await st();
  ok(!/No such command/i.test(note) && s.run === n, n + ' by name', s.run + ' ' + s.last);
  await esc();
}
s = await run('ORTHOMODE', '1'); ok(s.ortho === true, 'ORTHOMODE 1 turns Ortho on', JSON.stringify(s)); await run('ORTHOMODE', '0');
s = await run('SETVAR', '?', 'DIMZ*'); ok(/DIMZIN = 8/.test(s.last), 'SETVAR ?', s.last); await esc();
s = await run('CIRCEL'); ok(/Did you mean CIRCLE/.test(s.prompt) && s.run !== 'CIRCLE', 'CIRCEL asks', s.prompt);
s = await run('Y'); await T.page.waitForTimeout(200); s = await st(); ok(s.run === 'CIRCLE', 'Yes starts CIRCLE', s.run);
const opts = await T.page.$$eval('[data-prompt] .cc-prompt-opt', (b) => b.map((x) => x.textContent));
ok(opts.length >= 3, 'the options of CIRCLE are clickable', opts.join(','));
await T.page.click('[data-prompt] [data-prompt-opt="3P"]'); await T.page.waitForTimeout(200);
s = await st(); ok(s.run === 'CIRCLE' && /first point/i.test(s.prompt), 'clicking 3P takes it', s.prompt);
await T.shot('options'); await esc();
s = await run('L', '0,0', "'Z"); ok(s.run === 'LINE' && /^>>/.test(s.prompt), "'Z inside LINE", s.prompt); await T.shot('transparent');
s = await run('E'); ok(s.run === 'LINE' && /Resuming LINE/.test(s.last) && !/^>>/.test(s.prompt), 'LINE resumes', s.prompt + ' / ' + s.last);
s = await run("'PAN", '0,0', '20,0', '100,0'); ok(s.run === 'LINE' && s.count === 1, "'PAN inside LINE", JSON.stringify(s)); await esc();
s = await run('L', 'M2P', '0,0', '40,20', '@', '@0,30'); ok(s.count >= 2, 'M2P and @ at point prompts', s.last); await esc();
const last = await T.cc(() => window.cadcraft.engine.doc.all().at(-1));
ok(last && last.x1 === 20 && last.y1 === 10, 'the line starts midway', JSON.stringify(last));
s = await run('-LAYER'); ok(s.run === '-LAYER' && !s.dlg && /\?\/Make/.test(s.prompt), '-LAYER prompts, no window', s.prompt); await esc();
s = await run('(command "_.-LAYER" "_M" "TESTLAYER" "_C" "3" "" "")'); await T.page.waitForTimeout(500); s = await st();
ok(s.layers.includes('TESTLAYER') && s.layer === 'TESTLAYER' && !s.dlg, 'the script makes the layer', JSON.stringify(s));
await esc();
s = await run('C', '0,0', '50', 'DIMDIAMETER', '#50,0', '@20,20'); ok(!/Select an object\.?$/.test(s.prompt) && s.count >= 4, 'DIMDIAMETER takes a typed point', JSON.stringify(s));
await esc();
s = await run('P'); ok(s.run === 'PAN', 'P is PAN', s.run); await esc();
await H.done(); finish();
