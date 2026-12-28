#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/** FX.1421: the PRO-cad1 ribbon of the other apps at 1366 px: no overflow the named buttons cause, no overlapping tools, some names. */
// lane: browser
import { start, finish, ok } from './msg1206-harness.mjs';

const H = await start('fx1421apps', 'fx1421');
const ctx = await H.browser.newContext({ viewport: { width: 1366, height: 800 }, serviceWorkers: 'block' });
const first = await H.open({});   // only for the signed-in cookie
await ctx.addCookies(await first.ctx.cookies());
await ctx.addInitScript(() => { try { localStorage.setItem('cc-tours', 'off'); localStorage.setItem('cc-newhere', 'skipped'); localStorage.setItem('cc-autofocus', 'off'); } catch {} });
for (const app of ['bimcraft', 'modelcraft', 'markupcraft', 'takeoffcraft', 'civilcraft', 'detailcraft', 'partcraft']) {
  const page = await ctx.newPage();
  try {
    await page.goto('https://getcadcraft.com/lab/' + app + '?workspace=pro-cad1&space=paper', { waitUntil: 'load', timeout: 60000 });
    await page.waitForSelector('.ws-ribbon .ws-tool', { timeout: 30000 }); await page.waitForTimeout(1500);
    const r = await page.evaluate(() => {
      const n = document.querySelector('.ws-ribbon'), tools = [...n.querySelectorAll('.ws-group-tools .ws-tool')].filter((b) => b.offsetWidth && !b.closest('.tr-more-list'));
      const box = tools.map((b) => b.getBoundingClientRect());
      let hit = 0; for (let i = 0; i < box.length; i++) for (let j = i + 1; j < box.length; j++) if (Math.min(box[i].right, box[j].right) - Math.max(box[i].left, box[j].left) > 2 && Math.min(box[i].bottom, box[j].bottom) - Math.max(box[i].top, box[j].top) > 2) hit++;
      return { cls: n.className, over: n.scrollWidth - n.clientWidth, hit, total: tools.length, named: tools.filter((b) => b.lastElementChild?.tagName === 'SPAN' && b.lastElementChild.offsetWidth).map((b) => b.getAttribute('aria-label')) };
    });
    await page.screenshot({ path: H.SHOTS + '/' + app + '.png' });
    ok(r.hit === 0 && r.named.length > 0 && (!r.cls.includes('ws-tight') || r.over <= 1), `${app}: ${r.cls.replace('ws-ribbon ws-block', '').trim() || 'full'}, ${r.named.length}/${r.total} named`, JSON.stringify(r));
  } catch (e) { ok(false, app, e.message.split('\n')[0]); }
  await page.close();
}
await H.done(); finish();
