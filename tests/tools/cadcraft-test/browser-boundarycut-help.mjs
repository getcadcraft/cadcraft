#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * The worked example of the BOUNDARYCUT help section, typed as written.
 *   tools/gpu-remote/run.sh --session mw1334-doc --lab --timeout 600 -- tools/cadcraft-test/browser-boundarycut-help.mjs
 */
import { start, ok, near, finish } from './msg1206-harness.mjs';
const H = await start('mw1334-doc', 'boundarycut-help');
try {
  const T = await H.open({});
  await T.cc(() => { window.cadcraft.doc.load({ entities: [], layers: [{ name: '0' }] }); window.cadcraft.host.zoomWindow({ x: -10, y: -8 }, { x: 40, y: 18 }); });
  const say = async (...list) => { for (const s of list) { if (s === '') await T.key('Enter'); else await T.typeCmd(s); await T.page.waitForTimeout(300); } };
  const ents = () => T.cc(() => [...window.cadcraft.doc.model.values()].map((e) => JSON.parse(JSON.stringify(e))));
  await say('LINE', '0,5', '#30,5', '', 'CIRCLE', '#20,5', '4');
  const before = await ents();
  ok(before.length === 2 && before[0].x2 === 30 && before[1].r === 4, 'the line and the circle', JSON.stringify(before));
  await say('BCUT', 'ALL', '', 'R', '0,0', '#20,10', '');
  const e = await ents();
  const line = e.find((x) => x.type === 'line'), arc = e.find((x) => x.type === 'arc');
  ok(e.length === 2 && line && near(line.x2, 20, 1e-6), 'the line ends at X 20', JSON.stringify(e));
  ok(arc && near(arc.a0, Math.PI / 2, 1e-6) && near(arc.a1, 3 * Math.PI / 2, 1e-6), 'the circle is the arc on its left half', JSON.stringify(e));
  await T.shot('example');
  await T.key('Control+z');
  await T.page.waitForTimeout(300);
  ok(JSON.stringify(await ents()) === JSON.stringify(before), 'Ctrl+Z brings both back');
  await T.ctx.close();
} catch (err) { ok(false, 'script', String(err.stack || err)); }
await H.done();
finish();
