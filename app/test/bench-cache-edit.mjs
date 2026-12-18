#!/usr/bin/env node
// SPDX-License-Identifier: Apache-2.0
/**
 * bench-cache-edit.mjs — 0.13 PERF.28 (cad-13): what the redraw cache costs after a change. Opens each file in /lab/cadcraft, then times, in JS (the cache build is
 * main-thread work) and as the frame interval: one entity moved (edit), the undo of it, one layer switched off and on, and a zoom-in redraw. Prints one
 * RESULT line per file; the same numbers go in docs/results/0.13/.
 *   tools/gpu-remote/run.sh --session cad-13-perf --lab --with testfiles/generated/scale10 --with testfiles/generated/scale11 -- \
 *     public_html/assets/apps/cadcraft/0.15.1/test/bench-cache-edit.mjs [--files a,b]
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { launch, labCookie, machine, BASE } from '../../../../../../tools/gpu-remote/browser.mjs';
const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../../../..');
const args = process.argv.slice(2);
const flag = (k, d) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
const FILES = (flag('--files', null)?.split(',') || ['testfiles/generated/scale10/entities-100k.dxf', 'testfiles/generated/scale11/Plans.dwg']).map((f) => path.resolve(REPO, f)).filter((f) => fs.existsSync(f));
const REPS = +flag('--reps', 3);
const browser = await launch({ webgl: true });
for (const file of FILES) {
  const ctx = await browser.newContext({ viewport: { width: 1400, height: 900 } });
  await ctx.addCookies(labCookie());
  await ctx.addInitScript(() => { try { localStorage.setItem('cadcraft.tour', 'skipped'); localStorage.setItem('cc-newhere', 'skipped'); } catch { /* */ } });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => console.log('pageerror', e.message));
  await page.goto(`${BASE}/lab/cadcraft`, { waitUntil: 'domcontentloaded', timeout: 120000 });
  await page.waitForFunction(() => !!window.cadcraft?.view, null, { timeout: 90000 });
  console.log('machine', JSON.stringify(await machine(page)));
  const t0 = Date.now();
  await page.setInputFiles('[data-file]', file);
  await page.waitForFunction((n) => window.cadcraft.doc.meta.source === n && /Opened|objects/.test(document.querySelector('[data-history]')?.textContent || ''), path.basename(file), { timeout: 900000, polling: 500 });
  await page.evaluate(() => new Promise((res) => requestAnimationFrame(() => requestAnimationFrame(res))));
  const openS = +((Date.now() - t0) / 1000).toFixed(1);
  await page.waitForTimeout(4000);
  const r = await page.evaluate(async (REPS) => {
    const { doc, view: v } = window.cadcraft;
    const frame = () => new Promise((res) => requestAnimationFrame(() => requestAnimationFrame(res)));
    const timed = async (label, fn) => { const a = performance.now(); fn(); const b = performance.now(); v.ensureCache(); const c = performance.now(); v._otherBase = true; v.invalidate(true); await frame(); const d = performance.now(); v.nearEntities({ x: first.x1 ?? first.x ?? 0, y: first.y1 ?? first.y ?? 0 }, 1); const e = performance.now(); return { label, js: Math.round(c - a), cache: Math.round(c - b), toFrame: Math.round(d - a), pick: Math.round(e - d) }; };
    const out = { objects: doc.count(), rows: [] };
    v.ensureCache(); await frame();
    const first = doc.entities.values().next().value, id = first.id, ids = [...doc.entities.keys()], mid = ids[ids.length >> 1];
    const moved = (i) => doc.change('bench move', () => { const e = doc.get(i); doc.update(i, { ...e, ...(e.x1 !== undefined ? { x1: e.x1 + 1, x2: e.x2 + 1 } : e.x !== undefined ? { x: e.x + 1 } : {}) }); });
    for (let k = 0; k < REPS; k++) {
      out.rows.push(await timed('move one (first)', () => moved(id)));
      out.rows.push(await timed('move one (middle)', () => moved(mid)));
      out.rows.push(await timed('undo', () => doc.undo()));
      out.rows.push(await timed('undo', () => doc.undo()));
    }
    const layer = [...doc.layers.keys()].find((n) => n !== '0') || '0';
    for (let k = 0; k < Math.min(REPS, 2); k++) { out.rows.push(await timed('layer off', () => doc.setLayer(layer, { on: false }))); out.rows.push(await timed('layer on', () => doc.setLayer(layer, { on: true }))); }
    const keep0 = v.vs; const keep = v.vs; v.zoomAt(v.w / 2, v.h / 2, 20);
    const zs = []; for (let k = 0; k < 4; k++) { const a = performance.now(); v._otherBase = true; v.invalidate(true); await frame(); zs.push(Math.round(performance.now() - a)); }
    out.zoomed = zs; v.restore(keep);
    const es = []; for (let k = 0; k < 4; k++) { const a = performance.now(); v._otherBase = true; v.invalidate(true); await frame(); es.push(Math.round(performance.now() - a)); }
    out.extents = es;
    // redraw at extents and zoomed in 20 times for each way of caching: the whole drawing in one cache (the 0.12.1 build), segments drawn one by one, segments drawn joined
    out.modes = {};
    for (const [name, seg, nom] of [['whole', 1e12, false], ['segments', 8192, true], ['segments+join', 8192, false]]) {
      v.segFrom = seg; v.noMerge = nom; v.caches = new WeakMap(); v.restore(keep0);
      const c0 = performance.now(); v.ensureCache(); const build = Math.round(performance.now() - c0);
      const cc = v.ensureCache(); const res = { build, runs: cc.runs.length, merged: cc.merged ? cc.merged.length : (cc.runs.length), fills: cc.fills.length, paths: cc.paths.length, texts: cc.texts.length };
      for (const [lab, z] of [['extents', 0], ['zoom20', 20]]) {
        v.restore(keep0); if (z) v.zoomAt(v.w / 2, v.h / 2, z);
        const ts = []; for (let k = 0; k < 9; k++) { const a = performance.now(); v._otherBase = true; v.invalidate(true); await frame(); ts.push(Math.round(performance.now() - a)); }
        const js = []; for (let k = 0; k < 5; k++) { const a = performance.now(); v.renderBase(); js.push(Math.round(performance.now() - a)); } res[lab + 'Js'] = js.join('/');
        ts.shift(); ts.sort((x, y) => x - y); res[lab] = ts[ts.length >> 1] + ' (' + ts[0] + '-' + ts[ts.length - 1] + ')';
      }
      out.modes[name] = res;
    }
    v.segFrom = undefined; v.noMerge = false; v.caches = new WeakMap(); v.restore(keep0);
    out.mem = performance.memory ? Math.round(performance.memory.usedJSHeapSize / 1048576) : null;
    return out;
  }, REPS);
  const agg = {}; for (const x of r.rows) (agg[x.label] ||= []).push(x);
  const line = Object.entries(agg).map(([k, a]) => `${k}: js ${a.map((x) => x.js).join('/')} cache ${a.map((x) => x.cache).join('/')} frame ${a.map((x) => x.toFrame).join('/')} firstPick ${a.map((x) => x.pick).join('/')}`).join(' | ');
  console.log(`RESULT ${path.basename(file)} ${r.objects} objects | open ${openS} s | ${line} | extents redraw ${r.extents.join('/')} ms, zoomed 20x ${r.zoomed.join('/')} ms | heap ${r.mem} MB | modes ${JSON.stringify(r.modes)}`);
  await ctx.close();
}
await browser.close();
