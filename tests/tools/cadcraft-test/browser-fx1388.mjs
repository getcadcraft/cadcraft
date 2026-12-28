#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/** FX.1388: /lab/cadcraft, 3D: SUBTRACT by picking a cylinder that cuts half a hole into a plate edge gives the true volume. */
// lane: browser
// gpu-with: tools/cadcraft-test/msg1206-harness.mjs
import { start, finish, ok } from './msg1206-harness.mjs';

const H = await start('fx1388', 'fx1388c');
const P = await H.open({});
const { page, cc, typeCmd, key, shot } = P;
for (const s of ['REC', '0,0', '@100,100', 'C', '0,50', '10', 'ZOOM', 'E']) await typeCmd(s);
await page.click('[data-tabs] [role="tab"]:has-text("3D")');
await page.waitForFunction(() => window.cadcraft.host.ws3d?.active === true, null, { timeout: 20000 });
await page.waitForTimeout(400);
const at3 = (x, y, z) => cc(([x, y, z]) => { const w = window.cadcraft.host.ws3d, k = w.k, r = document.querySelector('.cc-3d-over').getBoundingClientRect(); const p = w.cam.project([x * k, y * k, z * k]); return { x: r.left + p[0], y: r.top + p[1] }; }, [x, y, z]);
const pick = async (x, y, z) => { const p = await at3(x, y, z); await page.mouse.move(p.x, p.y); await page.waitForTimeout(150); await page.mouse.click(p.x, p.y); await page.waitForTimeout(150); };
const extrude = async (x, y, h) => { await typeCmd('EXTRUDE'); await pick(x, y, 0); await key('Enter'); await page.keyboard.type(String(h)); await key('Enter'); await page.waitForTimeout(400); };
await extrude(100, 80, 20);
await extrude(-10, 50, 40);
const solids = () => cc(() => { const m = window.cadcraft.doc.model3d; return [...m.root.insts.keys()].length; });
ok(await solids() === 2, 'a plate and a cylinder on its edge', String(await solids()));
await cc(() => { window.cadcraft.host.ws3d.view?.('iso'); window.cadcraft.host.ws3d.fit?.(); });
await page.waitForTimeout(500);
await typeCmd('SUBTRACT');
await pick(80, 80, 20); await key('Enter');
await pick(-7, 50, 40); await key('Enter');
await page.waitForFunction(() => window.cadcraft.doc.model3d.root.insts.size === 1, null, { timeout: 30000 }).catch(() => {});
await page.waitForTimeout(500);
ok(await solids() === 1, 'SUBTRACT by picking leaves one solid');
const got = await cc(async () => {
  const src = document.querySelector('script[type="module"][src*="/apps/cadcraft/"]')?.src.replace(/[^/]+(\?.*)?$/, 'model3d.js') || '/assets/apps/cadcraft/dev/model3d.js';
  const M3 = await import(src), w = window.cadcraft.host.ws3d;
  return { s: M3.solidsOf(window.cadcraft.doc.model3d)[0], k: w.k };
});
const want = (100 * 100 - Math.PI * 100 / 2) * 20 * got.k ** 3;
ok(got.s.curve && Math.abs(got.s.volume - want) <= 2e-6 * want, 'the half hole: (10000 − π·10²/2)·20', got.s.volume + ' want ' + want + ' curve ' + got.s.curve);
const history = await cc(() => document.querySelector('.cc-history')?.textContent || '');
console.log(history.slice(-260));
ok(/from the true curves/.test(history.slice(-260)), 'the history says the volume is from the true curves');
await shot('cut');
await H.done(); finish();
