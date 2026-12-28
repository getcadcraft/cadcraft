#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/** MW.1338 help pictures: the worked example of review-notes.md, step by step on the sample house in the lab app (PRO-cad1 layout).
 *  tools/gpu-remote/run.sh --session mw1338-shots --lab -- tools/cadcraft-test/shots-reviewnotes-1338.mjs */
import { start, ok, finish } from './msg1206-harness.mjs';
const H = await start('mw1338', 'reviewnotes-shots');
try {
  const A = await H.open({ url: '/lab/cadcraft?shot=1&workspace=pro-cad1', lunits: 0 });
  const { page, cc, typeCmd, clickAt, key, shot, prompt } = A;
  const wait = (ms) => page.waitForTimeout(ms);
  const notes = () => cc(() => JSON.parse(JSON.stringify(window.cadcraft.doc.meta.reviewNotes || [])));
  await page.getByText('No thanks', { exact: true }).click({ timeout: 2000 }).catch(() => {});
  const ring = (sel, n, pad = 6) => cc(([sel, n, pad]) => {
    const els = [...document.querySelectorAll(sel)]; if (!els.length) return;
    const bs = els.map((e) => e.getBoundingClientRect());
    const x = Math.min(...bs.map((b) => b.left)) - pad, y = Math.min(...bs.map((b) => b.top)) - pad;
    const w = Math.max(...bs.map((b) => b.right)) + pad - x, h = Math.max(...bs.map((b) => b.bottom)) + pad - y;
    const d = document.createElement('div'); d.setAttribute('data-hw-ring', '');
    d.style.cssText = `position:fixed;z-index:2147483647;pointer-events:none;border:3px solid #e8590c;border-radius:6px;box-shadow:0 0 0 2px rgba(255,255,255,.85);left:${x}px;top:${y}px;width:${w}px;height:${h}px`;
    const c = document.createElement('div'); c.setAttribute('data-hw-ring', ''); c.textContent = String(n);
    c.style.cssText = `position:fixed;z-index:2147483647;pointer-events:none;width:46px;height:46px;border-radius:50%;background:#e8590c;color:#fff;border:3px solid #fff;box-shadow:0 2px 6px rgba(0,0,0,.45);font:700 26px/40px Arial,sans-serif;text-align:center;left:${Math.max(4, x - 30)}px;top:${Math.max(4, y - 30)}px`;
    document.body.append(d, c);
  }, [sel, n, pad]);
  const picture = async (n) => { await wait(500); await shot('review-notes-' + n); await cc(() => document.querySelectorAll('[data-hw-ring]').forEach((e) => e.remove())); };

  await typeCmd('SAMPLES'); await page.locator('[data-sample="sample-house.dwg"] button').first().click();
  await page.waitForFunction(() => window.cadcraft.doc.model.size > 50, null, { timeout: 30000 }); await wait(1500);
  const zoom = async () => { await typeCmd('ZOOM'); await typeCmd('W'); await typeCmd('-110,-75'); await typeCmd('640,390'); await wait(900); };
  await zoom();
  await cc(() => window.cadcraft.host.reviewNotes.setName('Ana'));
  const add = async (at, text) => { await typeCmd('REVNOTE'); await typeCmd(at); await typeCmd(text); await wait(500); };
  await add('140,20', 'Make the front door 36 inches wide');
  await typeCmd('REVNOTE'); await typeCmd('O'); await clickAt(354, 333); await typeCmd('Center this window on the bedroom wall'); await wait(700);
  await add('420,70', 'Show the exhaust fan in the bath');
  let n = await notes();
  ok(n.length === 3 && !!n[1].on, 'three notes, the second on the window', JSON.stringify(n));
  await page.mouse.move(900, 60);
  await ring('[data-rnote-mark]:nth-of-type(1)', 1, 10);
  await picture(1);

  await cc(() => window.cadcraft.host.reviewNotes.setName('Ben'));
  await page.click('[data-rnote-mark] >> nth=0'); await wait(400);
  await page.fill('[data-rnote-reply]', 'A 36 inch door fits. Changing it today.'); await page.click('[data-rnote-send]'); await wait(600);
  await ring('[data-rnote-card]', 2, 4);
  await picture(2);
  await page.click('[data-rnote-close]');

  const before = (await notes())[1].at;
  await typeCmd('MOVE'); await clickAt(354, 333); await key('Enter'); await typeCmd('0,0'); await typeCmd('-50,0'); await wait(900);
  n = await notes();
  console.log('mark 2', JSON.stringify(before), JSON.stringify(n[1].at), await prompt());
  ok(Math.abs(n[1].at[0] - (before[0] - 50)) < 0.01, 'mark 2 followed the window');
  await page.mouse.move(900, 60);
  await ring('[data-rnote-mark]:nth-of-type(2)', 3, 10);
  await picture(3);

  await page.click('[data-rnote-mark] >> nth=0'); await page.click('[data-rnote-state]'); await wait(300); await page.click('[data-rnote-close]');
  await typeCmd('REVNOTES'); await page.waitForSelector('[data-rnote-panel]'); await wait(600);
  await ring('[data-rnote-panel]', 4, 2);
  await picture(4);
  await page.check('[data-rnote-hide]'); await wait(500);
  ok((await page.locator('[data-rnote-mark]').count()) === 2, 'Hide done notes hides the done mark');
} catch (e) { ok(false, 'the run', String(e && e.stack || e)); }
await H.done();
finish();
