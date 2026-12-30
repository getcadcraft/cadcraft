#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
// lane: browser
// time-limit: 600
/**
 * browser-perf76-layers.mjs — PERF.76: the Layers panel of CadCraft and MarkupCraft keeps the rows that did not change.
 * In the real /lab page, with N layers: every row shows its layer's state after changes of each kind, unchanged rows are
 * the same nodes, a kept row's buttons still work, and one layer change is timed.
 *   node tools/cadcraft-test/browser-perf76-layers.mjs [--n 500] [--app cadcraft|markupcraft]
 * Ends with "N passed, M failed".
 */
import fs from 'node:fs';
import { launch, labCookie, BASE } from '../gpu-remote/browser.mjs';
const arg = (k) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : null; };
const N = Number(arg('--n') || 500), ONLY = arg('--app');
let pass = 0, fail = 0;
const check = (ok, what) => { if (ok) pass++; else fail++; console.log((ok ? 'ok   ' : 'FAIL ') + what); };
const browser = await launch({});
async function open(app) {
  const ctx = await browser.newContext({ viewport: { width: 1400, height: 900 } });
  await ctx.addCookies(labCookie());
  await ctx.addInitScript(() => { try { localStorage.setItem('cc-autofocus', 'off'); localStorage.setItem('cc-hw-share', 'off'); } catch { /* */ } });
  const page = await ctx.newPage();
  const before = arg('--before');   // a folder of the old files, served in place of the lab's: the "before" figures
  if (before) for (const f of ['cadui-layers.js', 'layers-ui.js']) await page.route(new RegExp('/' + f.replace('.', '\\.') + '(\\?|$)'), (route) => route.fulfill({ status: 200, contentType: 'text/javascript', body: fs.readFileSync(`${before}/${f}`, 'utf8') }));
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message.slice(0, 300)));
  await page.goto(`${BASE}/lab/${app}`, { waitUntil: 'load', timeout: 180000 });
  await page.waitForFunction((a) => a === 'cadcraft' ? window.cadcraft?.doc : window.markupcraft?.store, app, { timeout: 120000 });
  await page.waitForTimeout(1500);
  return { ctx, page, errors };
}
try {
  if (!ONLY || ONLY === 'cadcraft') {
    const { ctx, page, errors } = await open('cadcraft');
    const r = await page.evaluate((N) => {
      const { doc } = window.cadcraft;
      for (let i = 0; i < N; i++) doc.layers.set('L' + i, { name: 'L' + i, color: 1 + (i % 7), on: true, frozen: false, locked: false, plot: true });
      doc.setLayer('L0', { color: 3 });
      const list = document.querySelector('[data-layer-row="L1"]').parentNode;
      const row = (n) => list.querySelector(`[data-layer-row="${n}"]`);
      const flags = (n) => [...row(n).querySelectorAll('.cc-layer-flags > .cc-flag')].map((b) => b.getAttribute('aria-pressed'));
      /** every row against its layer: order, classes, the four flags */
      const truth = () => {
        const rows = [...list.querySelectorAll('[data-layer-row]')], want = [...doc.layers.values()].map((l) => l.name).sort((a, b) => (a === '0' ? -1 : b === '0' ? 1 : a.localeCompare(b, undefined, { numeric: true })));
        const bad = [];
        if (rows.map((x) => x.dataset.layerRow).join() !== want.join()) bad.push('order');
        for (const li of rows) {
          const l = doc.layers.get(li.dataset.layerRow); if (!l) { bad.push('gone ' + li.dataset.layerRow); continue; }
          const got = flags(l.name).join(), exp = [!l.on, l.frozen, l.locked, l.plot === false].map(String).join();
          if (got !== exp || li.classList.contains('is-current') !== (doc.current.layer === l.name) || li.classList.contains('is-off') !== (!l.on || l.frozen)) bad.push(l.name);
        }
        return bad.slice(0, 5).join(' ');
      };
      const out = { n: list.querySelectorAll('[data-layer-row]').length, steps: [] };
      const step = (name, fn) => { fn(); const bad = truth(); out.steps.push([name, bad]); };
      const keptNode = row('L7'), changed = row('L5');
      step('lock one', () => doc.setLayer('L5', { locked: true }));
      out.kept = row('L7') === keptNode; out.remade = row('L5') !== changed;
      const sw = row('L6').querySelector('.cc-swatch').style.background;
      step('color', () => doc.setLayer('L6', { color: 5 }));
      out.swatch = row('L6').querySelector('.cc-swatch').style.background !== sw;
      step('off', () => doc.setLayer('L8', { on: false }));
      step('current', () => doc.setLayer('L9', {}, { current: true }));
      step('undo', () => doc.undo());
      step('redo', () => doc.redo());
      step('new layer', () => doc.setLayer('L3a', { color: 2 }));
      step('rename', () => doc.setLayer('L11', { name: 'Zed' }));
      // a row that was kept through all of it still works, twice (no stale layer object behind it)
      const lock = () => row('L7').querySelectorAll('.cc-layer-flags > .cc-flag')[2];
      step('kept row: lock', () => lock().click()); const a = doc.layers.get('L7').locked;
      step('kept row: unlock', () => lock().click()); out.clicks = a === true && doc.layers.get('L7').locked === false;
      const filter = document.querySelector('[data-layer-filter]');
      if (filter) { filter.value = 'L1'; filter.dispatchEvent(new Event('input', { bubbles: true })); out.filtered = [...list.querySelectorAll('[data-layer-row]')].every((li) => li.dataset.layerRow.toLowerCase().includes('l1')); filter.value = ''; filter.dispatchEvent(new Event('input', { bubbles: true })); step('filter off', () => {}); }
      // time: one layer's lock switched, the panel redrawn and laid out
      const time = () => { const t = []; for (let i = 0; i < 20; i++) { const t0 = performance.now(); doc.setLayer('L20', { locked: i % 2 === 0 }); void list.offsetHeight; t.push(performance.now() - t0); } t.sort((x, y) => x - y); return t[10]; };
      out.ms = time();
      return out;
    }, N);
    check(r.n >= N, `CadCraft: ${r.n} layer rows`);
    for (const [name, bad] of r.steps) check(!bad, `CadCraft: rows match the layers after "${name}"${bad ? ': ' + bad : ''}`);
    check(r.kept && r.remade, 'CadCraft: an unchanged row is the same node, the changed one is new');
    check(r.swatch, 'CadCraft: a new color shows');
    check(r.clicks, 'CadCraft: a kept row locks and unlocks its layer');
    check(r.filtered !== false, 'CadCraft: the filter box still narrows the list' + (r.filtered === undefined ? ' (no filter box found)' : ''));
    console.log(`CadCraft, ${r.n} layers: one lock change with the panel redraw, median ${r.ms.toFixed(1)} ms`);
    check(!errors.length, 'CadCraft: no page errors ' + errors.join(' | '));
    await ctx.close();
  }
  if (!ONLY || ONLY === 'markupcraft') {
    const { ctx, page, errors } = await open('markupcraft');
    const r = await page.evaluate((N) => {
      const { store } = window.markupcraft;
      store.change('perf76', (tx) => { for (let i = 0; i < 10000; i++) tx.add({ type: 'line', sheet: 's1', layer: 'L' + (i % N), pts: [[0, 0], [10, 10]], author: 'bench' }); });
      const list = document.querySelector('[data-layer-list]');
      const row = (n) => list.querySelector(`[data-layer="${n}"]`);
      const truth = () => {
        const names = store.layerNames(), rows = [...list.querySelectorAll('[data-layer]')].slice(1), bad = [];
        if (rows.map((x) => x.dataset.layer).join() !== names.join()) bad.push('order');
        const count = new Map(); for (const m of store.all()) count.set(m.layer || '', (count.get(m.layer || '') || 0) + 1);
        for (const li of rows) {
          const n = li.dataset.layer, st = store.layerState(n), b = li.querySelector('[data-layer-act="lock"]'), e = li.querySelector('[data-layer-act="eye"]');
          if (b.getAttribute('aria-pressed') !== String(!!st.locked) || e.getAttribute('aria-pressed') !== String(!st.hidden) || li.querySelector('.mc-layer-n').textContent !== String(count.get(n) || 0) || li.querySelector('[data-layer-color]').value.toLowerCase() !== store.layerColor(n).toLowerCase()) bad.push(n);
        }
        return bad.slice(0, 5).join(' ');
      };
      const out = { n: list.querySelectorAll('[data-layer]').length - 1, steps: [] };
      const step = (name, fn) => { fn(); out.steps.push([name, truth()]); };
      const kept = row('L7');
      step('hide', () => store.setLayer('L5', { hidden: true }));
      out.kept = row('L7') === kept;
      step('color', () => store.setLayer('L6', { color: '#ff0000' }));
      step('one more markup', () => store.change('x', (tx) => tx.add({ type: 'line', sheet: 's1', layer: 'L9', pts: [[0, 0], [1, 1]], author: 'b' })));
      step('new layer', () => store.setLayer('Aaa'));
      step('dropped layer', () => store.dropLayer('Aaa'));
      step('undo', () => store.undo());
      row('L7').querySelector('[data-layer-act="lock"]').click(); out.a = store.layerState('L7').locked;
      row('L7').querySelector('[data-layer-act="lock"]').click(); out.b = store.layerState('L7').locked;
      step('kept row clicks', () => {});
      const t = []; for (let i = 0; i < 20; i++) { const t0 = performance.now(); store.setLayer('L20', { locked: i % 2 === 0 }); void list.offsetHeight; t.push(performance.now() - t0); } t.sort((x, y) => x - y); out.ms = t[10];
      return out;
    }, N);
    check(r.n >= N, `MarkupCraft: ${r.n} layer rows, 10,000 markups`);
    for (const [name, bad] of r.steps) check(!bad, `MarkupCraft: rows match the layers after "${name}"${bad ? ': ' + bad : ''}`);
    check(r.kept, 'MarkupCraft: an unchanged row is the same node');
    check(r.a === true && r.b === false, 'MarkupCraft: a kept row locks and unlocks its layer');
    console.log(`MarkupCraft, ${r.n} layers, 10,000 markups: one lock change with the panel redraw, median ${r.ms.toFixed(1)} ms`);
    check(!errors.length, 'MarkupCraft: no page errors ' + errors.join(' | '));
    await ctx.close();
  }
} catch (e) { fail++; console.log('FAIL ' + (e.stack || e).toString().slice(0, 900)); }
finally { await browser.close(); }
console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
