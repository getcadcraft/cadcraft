#!/usr/bin/env node
// SPDX-License-Identifier: Apache-2.0
// lane: light
/**
 * test-cadcraft-interact.mjs — drawing interaction (suggestions s-3261, s-3269, s-3283), headless:
 * PLINE keeps its segments when ended; a zoom inside a command leaves it waiting; no object snap on the ends of
 * extension lines (OSOPTIONS); dynamic input X and Y fields after the first point.
 *   node bin/test-cadcraft-interact.mjs
 */
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const { CadSession } = await import(pathToFileURL(path.join(ROOT, 'tools/cli/headless/cad.mjs')).href);
const { load } = await import(pathToFileURL(path.join(ROOT, 'tools/cli/headless/apps.mjs')).href);
let pass = 0, fail = 0;
const ok = (c, m, extra = '') => { if (c) { pass++; console.log('  ok   ' + m); } else { fail++; console.log('  FAIL ' + m + (extra ? '  ' + extra : '')); } };
const tick = () => new Promise((r) => setTimeout(r, 0));

await CadSession.blank();
const G = await load('cadcraft', 'geom.js');
const { DynInput } = await load('cadcraft', 'dynin.js');
const polys = (s) => [...s.doc.entities.values()].filter((e) => e.type === 'poly').map((e) => e.pts.length).join(',');

console.log('PLINE ended part way');
{
  const s = await CadSession.blank(), E = s.eng;
  E.run('PLINE'); for (const p of ['0,40', '40,40', '40,50']) { E.text(p); await tick(); }
  E.escape(); await E.done;
  ok(polys(s) === '3', 'Esc keeps the two segments', polys(s));
  E.run('PLINE'); E.text('0,0'); await tick(); E.escape(); await E.done;
  ok(polys(s) === '3', 'Esc after one point adds nothing', polys(s));
}

console.log('zoom inside a command');
{
  const s = await CadSession.blank(), E = s.eng;
  const zoomed = [];
  s.host.zoomExtents = () => zoomed.push('E'); s.host.zoomPrevious = () => (zoomed.push('P'), true); s.host.zoomWindow = () => zoomed.push('W');
  E.run('PLINE'); for (const p of ['0,0', '10,0']) { E.text(p); await tick(); }
  const prompt = E.waiting.prompt;
  for (const k of ['E', 'P']) { E.run('ZOOM'); E.text(k, { script: true }); await tick(); await tick(); }
  ok(zoomed.join() === 'E,P' && E.running === 'PLINE' && E.waiting?.prompt === prompt, 'ZOOM E and ZOOM P leave PLINE asking', zoomed.join() + ' ' + E.running);
  E.run('ZOOM'); E.text('W', { script: true }); await tick(); E.text('0,0'); await tick(); E.text('5,5'); await tick(); await tick();
  ok(zoomed.join() === 'E,P,W' && E.running === 'PLINE', 'ZOOM Window takes its own two points', zoomed.join() + ' ' + E.running);
  E.run('ZOOM'); await tick(); ok(E.escapeView() === true && E.running === 'PLINE', 'Esc in the zoom ends only the zoom'); await tick();
  E.text('10,10'); await tick(); E.text(''); await E.done;
  ok(polys(s) === '3', 'the polyline goes on and takes no zoom point', polys(s));
  E.run('LINE'); E.text('0,0'); await tick(); E.run('ZOOM'); await tick(); E.run('CIRCLE'); await tick();
  ok(E.running === 'CIRCLE', 'another command from inside a zoom ends both', String(E.running));
  E.escape(); await E.done;
}

console.log('object snap and dimension extension lines');
{
  const dim = { type: 'dim', kind: 'linear', p1: { x: 20, y: 20 }, p2: { x: 50, y: 20 }, loc: { x: 35, y: 35 }, rot: 0, text: '', st: { txt: 2.5, asz: 2.5, exe: 1.25, exo: 0.625, gap: 0.625 } };
  const ends = (e, extEnds, blocks = null) => G.snapPoints(e, { x: 50, y: 20.6 }, 1, new Set(['end', 'mid']), blocks, null, false, extEnds).length;
  ok(ends(dim, false) === 0, 'no end at the foot of an extension line');
  ok(ends(dim, true) === 1, 'OSOPTIONS without 4 snaps there');
  const top = G.snapPoints(dim, { x: 50, y: 35 }, 0.5, new Set(['end']), null, null);
  ok(top.length >= 1 && top.every((c) => c.y === 35), 'the dimension line ends stay');
  const blocks = new Map([['*D1', { name: '*D1', base: { x: 0, y: 0 }, entities: [{ type: 'line', x1: 50, y1: 20.625, x2: 50, y2: 36.25 }, { type: 'line', x1: 20, y1: 35, x2: 50, y2: 35 }] }]]);
  ok(ends({ ...dim, block: '*D1' }, false, blocks) === 0 && ends({ ...dim, block: '*D1' }, true, blocks) === 1, 'the same for a dimension imported with its block');
}

console.log('dynamic input: X and Y after the first point');
{
  const d = new DynInput(), base = { x: 30, y: 28 }, cur = { x: 45, y: 36 };
  d.forPoint(true, 'polar', 'relative'); ok(d.mode === 'polar', 'length and angle by default');
  d.forPoint(true, 'xy', 'relative'); ok(d.live(cur, base).join() === '15,8', 'from the last point', d.live(cur, base).join());
  d.tab('5', () => true); ok(d.apply(cur, base, Number).x === 35 && d.commit('2', cur, base, { last: base }) === '@5,2', 'locked and typed values count from it');
  d.forPoint(true, 'xy', 'absolute'); ok(d.live(cur, base).join() === '45,36', 'from the origin');
  d.tab('60', () => true); ok(d.commit('10', cur, base, { last: base }) === '#60,10', 'sent as absolute');
  d.forPoint(false, 'xy', 'relative'); d.tab('1', () => true); ok(d.commit('2', cur, null) === '1,2', 'the first point is unchanged');
}

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
