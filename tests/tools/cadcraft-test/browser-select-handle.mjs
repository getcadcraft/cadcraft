#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/** MW.1216: an object picked by typing its handle at "Select objects", and LIST's Handle line. The DXF is made here.
 *  flock -w 1500 /var/lock/cmp-browser.lock tools/gpu-remote/run.sh --session selhandle --lab --timeout 600 -- tools/cadcraft-test/browser-select-handle.mjs */
import fs from 'node:fs';
import { launch, labCookie, machine, BASE } from '../gpu-remote/browser.mjs';
let pass = 0, fail = 0; const problems = [];
const ok = (c, m, x = '') => { if (c) { pass++; console.log('  ok   ' + m); } else { fail++; console.log('  FAIL ' + m + (x !== '' ? ' - ' + JSON.stringify(x) : '')); } };
fs.mkdirSync('tmp/shots/selhandle', { recursive: true });

const dxfLine = (h, layer, y) => ['0', 'LINE', '5', h, '8', layer, '10', '0', '20', String(y), '30', '0', '11', '100', '21', String(y), '31', '0'];
const dxf = ['0', 'SECTION', '2', 'TABLES', '0', 'TABLE', '2', 'LAYER', '70', '2',
  '0', 'LAYER', '2', '0', '70', '0', '62', '7', '6', 'CONTINUOUS', '0', 'LAYER', '2', 'KEEP', '70', '4', '62', '1', '6', 'CONTINUOUS',
  '0', 'ENDTAB', '0', 'ENDSEC', '0', 'SECTION', '2', 'ENTITIES',
  ...dxfLine('2F4', '0', 0), ...dxfLine('2F5', '0', 20), ...dxfLine('2F6', 'KEEP', 40), ...dxfLine('ADD', '0', 60),
  '0', 'ENDSEC', '0', 'EOF', ''].join('\r\n');

const browser = await launch();
async function newPage() {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, serviceWorkers: 'block' });
  await ctx.addCookies([...labCookie(), { name: 'cc_lang', value: 'en', domain: 'getcadcraft.com', path: '/', secure: true }]);
  await ctx.addInitScript(() => { try { localStorage.setItem('cadcraft.tour', 'skipped'); localStorage.setItem('cc-newhere', 'skipped'); localStorage.setItem('cc-tours', 'off'); localStorage.setItem('cc-autofocus', 'off'); localStorage.removeItem('cadcraft.aliases'); } catch {} });
  const page = await ctx.newPage();
  page.on('console', (m) => { if (m.type() === 'error' && !/429/.test(m.text())) problems.push('console: ' + m.text()); });
  page.on('pageerror', (e) => problems.push('pageerror: ' + e.message));
  await page.goto(BASE + '/lab/cadcraft', { waitUntil: 'load', timeout: 90000 });
  await page.waitForFunction(() => !!window.cadcraft && !!window.cadcraft.commands, null, { timeout: 60000 });
  await page.waitForTimeout(800);
  await page.evaluate(() => document.querySelectorAll('dialog[open]').forEach((d) => d.close()));
  return { ctx, page };
}
const tools = (page) => ({
  type: async (...words) => { for (const s of words) { await page.click('[data-cmd-input]'); if (s) await page.keyboard.type(s); await page.keyboard.press('Enter'); await page.waitForTimeout(250); } },
  history: () => page.evaluate(() => document.querySelector('.cc-history')?.textContent || ''),
  since: async (fn) => { const h = () => page.evaluate(() => [...(document.querySelector('.cc-history')?.children || [])].map((x) => x.textContent)); const n = (await h()).length; await fn(); return (await h()).slice(n).join('\n'); },
  sel: () => page.evaluate(() => [...window.cadcraft.host.selection].map((id) => window.cadcraft.doc.get(id)?.handle ?? String(id)).sort()),
  prompt: () => page.evaluate(() => window.cadcraft.engine.promptText()),
  count: () => page.evaluate(() => window.cadcraft.doc.count()),
  esc: async () => { await page.keyboard.press('Escape'); await page.keyboard.press('Escape'); },
});

try {
  const { ctx, page } = await newPage();
  console.log(await machine(page));
  const T = tools(page);
  await page.setInputFiles('[data-file]', { name: 'handles.dxf', mimeType: 'application/octet-stream', buffer: Buffer.from(dxf) });
  await page.waitForFunction(() => window.cadcraft.doc.count() === 4, null, { timeout: 60000 });
  await page.waitForTimeout(1200);
  console.log('== 1: LIST');
  let out = await T.since(() => T.type('LIST', '2F4', ''));
  ok(/Handle: 2F4/.test(out), 'LIST shows Handle: 2F4', out);
  console.log('== 2: ERASE, H, 2F4');
  await T.esc();
  await T.type('ERASE', 'H');
  ok((await T.prompt()) === 'Handle:', 'H asks Handle:', await T.prompt());
  out = await T.since(() => T.type('2F4'));
  ok(/1 found/.test(out) && (await T.sel()).join() === '2F4' && /Select objects/.test(await T.prompt()), '1 found, the line selected, the prompt goes on', [out, await T.sel(), await T.prompt()]);
  await page.screenshot({ path: 'tmp/shots/selhandle/1-highlighted.png' });
  await T.type('');
  ok((await T.count()) === 3, 'Enter erases it', await T.count());
  await T.type('U');
  ok((await T.count()) === 4, 'Undo brings it back', await T.count());
  console.log('== 3: MOVE, bare code and list');
  await T.esc();
  await T.type('MOVE', '2F4');
  ok((await T.sel()).join() === '2F4', 'a code typed as it is selects', await T.sel());
  await T.esc();
  await T.type('MOVE', '2f4,2f5');
  ok((await T.sel()).join() === '2F4,2F5', 'lower case, a list: both', await T.sel());
  console.log('== 4: words win, H reads the code');
  await T.type('R', '2F5');
  ok((await T.sel()).join() === '2F4', 'in Remove mode a code takes out', await T.sel());
  await T.type('ADD');
  ok((await T.sel()).join() === '2F4' && /Select objects/.test(await T.prompt()), 'ADD is the word (back to adding)', [await T.sel(), await T.prompt()]);
  await T.type('H', 'ADD');
  ok((await T.sel()).join() === '2F4,ADD', 'after H the same letters are the code', await T.sel());
  console.log('== 5: refusals');
  out = await T.since(() => T.type('H', 'ZZZ'));
  ok(/"ZZZ" is not a handle/.test(out), 'not a code', out);
  out = await T.since(() => T.type('H', 'FFFF'));
  ok(/No object has the handle FFFF\./.test(out), 'no such object', out);
  out = await T.since(() => T.type('2F6'));
  ok(/That object is on a locked layer\./.test(out), 'locked layer refused', out);
  ok((await T.sel()).join() === '2F4,ADD' && /Select objects/.test(await T.prompt()), 'selection unchanged, prompt goes on', await T.sel());
  await page.screenshot({ path: 'tmp/shots/selhandle/2-refusals.png' });
  out = await T.since(() => T.type('?'));
  ok(/H \(handle\)/.test(out), '? lists H', out);
  await T.esc();
  console.log('== 6: a new object in a drawing with file handles');
  await T.type('LINE', '0,80', '100,80', '');
  await T.esc();
  out = await T.since(() => T.type('LIST', 'L', ''));
  ok(/Handle: none yet\. Saving the drawing as DXF/.test(out), 'LIST says there is no handle yet', out);
  await ctx.close();

  console.log('== 7: a drawing never saved to DXF');
  const b = await newPage();
  const N = tools(b.page);
  await N.type('NEW');
  await b.page.waitForTimeout(1000);
  await b.page.evaluate(() => document.querySelectorAll('dialog[open]').forEach((d) => d.close()));
  await N.esc();
  await N.type('LINE', '0,0', '100,0', '');
  await N.esc();
  out = await N.since(() => N.type('LIST', 'L', ''));
  const code = /Handle: ([0-9A-F]+)/.exec(out)?.[1];
  const want = await b.page.evaluate(() => window.cadcraft.doc.all().at(-1).id.toString(16).toUpperCase());
  ok(code === want, 'LIST shows the number in hex', [out, want]);
  await N.esc();
  const before = await N.count();
  await N.type('ERASE', 'H', String(code), '');
  ok((await N.count()) === before - 1, 'H takes that code and the object is erased', [before, await N.count()]);
  await b.page.screenshot({ path: 'tmp/shots/selhandle/3-new-drawing.png' });
  await b.ctx.close();
} catch (err) { ok(false, 'run failed', err.message); }
ok(problems.length === 0, 'no page errors', problems);
await browser.close();
console.log('\n' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
