#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
// lane: browser
// time-limit: 300
/**
 * browser-fx982-safe-graphics.mjs — FX.982 (Studio on Windows, no separate graphics card: slow pointer over the drawing). In the real /lab CadCraft page:
 *  1. the view names its drawing method (window.ccDrawingMethod: card / canvas / canvas-software / ...), the same word Studio puts in its start-up log;
 *  2. About shows that line and a "Safe graphics" switch;
 *  3. turning the switch on at once makes the plain canvas draw (method canvas-safe, no card), it is kept (localStorage), and turning it off gives the card back where it exists;
 *  4. `?gl=0` in the address does the same without the switch;
 *  5. a line drawn in either method really paints (pixels differ from the empty drawing).
 *  6. MW.1403: Settings' "Drawing is drawn by" (automatic / graphics card / plain) with its status line; it, About's switch and
 *     GLCARD stay in step and the choice is kept over a reload; in a browser with only a software card (a second browser),
 *     automatic gives the plain canvas with the reason and "graphics card" gives the card with a warning.
 *   tools/gpu-remote/run.sh --session w3-fx982 --lab --timeout 600 -- tools/cadcraft-test/browser-fx982-safe-graphics.mjs
 */
import fs from 'node:fs';
import { launch, labCookie, machine, BASE } from '../gpu-remote/browser.mjs';
const SHOTS = 'tmp/mw1403';
fs.mkdirSync(SHOTS, { recursive: true });
let pass = 0, fail = 0;
const check = (ok, what, x) => { if (ok) pass++; else fail++; console.log((ok ? 'ok   ' : 'FAIL ') + what + (ok || x === undefined ? '' : ' ' + JSON.stringify(x))); };
const browser = await launch({ webgl: true });
try {
  const ctx = await browser.newContext({ viewport: { width: 1400, height: 900 }, reducedMotion: 'reduce' });
  await ctx.addCookies(labCookie());
  await ctx.addInitScript(() => { try { localStorage.setItem('cc-autofocus', 'off'); localStorage.setItem('cc-hw-share', 'off'); localStorage.setItem('cc-tours', 'off'); localStorage.setItem('cc-newhere', 'done'); } catch { /* */ } });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message.slice(0, 300)));
  const open = async (q) => {
    await page.goto(BASE + '/lab/cadcraft' + (q || ''), { waitUntil: 'load', timeout: 180000 });
    await page.waitForFunction(() => window.cadcraft?.view && window.cadcraft?.doc, null, { timeout: 120000 });
    await page.evaluate(() => { const { doc, view } = window.cadcraft; doc.change('fx982', () => { for (let i = 0; i < 40; i++) doc.add({ type: 'line', x1: i * 10, y1: 0, x2: i * 10 + 80, y2: 300 }); }); view.fit(); view.invalidate?.(true); view.redraw?.(); });
    await page.waitForFunction(() => !!window.ccDrawingMethod, null, { timeout: 30000 }).catch(() => {});
    await page.waitForTimeout(800);
  };
  const method = () => page.evaluate(() => window.ccDrawingMethod || null);
  const inked = () => page.evaluate(() => { const cs = [...document.querySelectorAll('canvas')].filter((c) => c.width > 400); let best = 0; for (const c of cs) { try { const g = c.getContext('2d'); if (!g) continue; const d = g.getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 3; i < d.length; i += 40) if (d[i]) n++; best = Math.max(best, n); } catch { /* */ } } return best; });

  await open('');
  console.log(await machine(page));
  const first = await method();
  check(!!first && /^(card|canvas)/.test(first), 'the view names its drawing method', first);
  const inkFirst = await inked();
  check(inkFirst > 0, 'the drawing paints in the first method (' + first + ')', inkFirst);

  // About shows the line and the switch
  await page.evaluate(() => window.dispatchEvent(new Event('cc-about-open')));
  await page.waitForSelector('[data-about] [data-about-drawing]:not([hidden])', { timeout: 10000 }).catch(() => {});
  const line = await page.evaluate(() => document.querySelector('[data-about-drawing] p')?.textContent || '');
  check(/Drawing: /.test(line), 'About shows the drawing method line', line);
  const box = page.locator('[data-about-safe-graphics]');
  check(await box.count() === 1 && !(await box.isChecked()), 'the Safe graphics switch is there and off');

  // switch on: plain canvas at once
  await box.check();
  await page.waitForTimeout(800);
  check(await method() === 'canvas-safe', 'Safe graphics on: the plain canvas draws at once', await method());
  const line2 = await page.evaluate(() => document.querySelector('[data-about-drawing] p')?.textContent || '');
  check(/Safe graphics is on/.test(line2), 'About says Safe graphics is on', line2);
  check(await page.evaluate(() => localStorage.getItem('cc.safeGraphics')) === '1', 'the setting is kept');
  check(await page.evaluate(() => !window.cadcraft.view.glPainter()), 'the view has no graphics card painter now');
  await page.evaluate(() => { const v = window.cadcraft.view; v.invalidate?.(true); v.redraw?.(); });
  await page.waitForTimeout(600);
  check(await inked() > 0, 'the drawing still paints with the plain canvas', await inked());

  // kept over a reload
  await page.evaluate(() => document.querySelector('[data-about]')?.close?.());
  await open('');
  check(await method() === 'canvas-safe', 'after a reload the drawing still starts on the plain canvas', await method());

  // switch off again
  await page.evaluate(() => window.dispatchEvent(new Event('cc-about-open')));
  await page.waitForSelector('[data-about-safe-graphics]', { state: 'visible', timeout: 10000 });
  await page.locator('[data-about-safe-graphics]').uncheck();
  await page.waitForTimeout(800);
  const back = await method();
  check(back !== 'canvas-safe' && /^(card|canvas)/.test(back || ''), 'Safe graphics off: the setting is let go (method ' + back + ')', back);
  check(await page.evaluate(() => localStorage.getItem('cc.safeGraphics')) === null, 'the setting is removed');

  // ?gl=0
  await open('?gl=0');
  check(await method() === 'canvas-safe', '?gl=0 gives the plain canvas without the switch', await method());
  check(await inked() > 0, '?gl=0 paints', await inked());

  // MW.1403: Settings, About and GLCARD are one kept choice
  await open('');
  const settings = async (p) => {
    await p.evaluate(() => document.querySelector('[data-about]')?.close?.());
    await p.keyboard.press('Control+Comma');
    await p.waitForSelector('[data-app-settings][open]', { timeout: 15000 });
    // the app's own tab, then the section of the list on the left that holds the choice (clicked as a person would)
    await p.evaluate(() => {
      const d = document.querySelector('[data-app-settings]'), set = d.querySelector('[data-cc-drawnby-set]');
      d.querySelector('[data-settings-tab]:not([data-settings-tab="general"]):not([data-settings-tab="studio"])')?.click();
      for (const b of d.querySelectorAll('.shell-sec-nav button')) { if (set.offsetParent) break; b.click(); }
      set.scrollIntoView({ block: 'center' });
    });
    await p.waitForTimeout(700);
  };
  const close = (p) => p.evaluate(() => document.querySelector('[data-app-settings]').close());
  const state = (p) => p.evaluate(() => {
    const d = document.querySelector('[data-app-settings]'), q = (s) => d.querySelector(s);
    return { choice: d.querySelector('input[name="ccDrawnBy"]:checked')?.value || null, now: q('[data-cc-drawnby-now]').textContent, slow: !q('[data-cc-drawnby-slow]').hidden,
      textOff: [...d.querySelectorAll('input[name="ccTextCard"]')].every((r) => r.disabled), textWhy: !q('[data-cc-textcard-off]').hidden,
      method: window.ccDrawingMethod, safe: localStorage.getItem('cc.safeGraphics'), card: localStorage.getItem('cc.cardGraphics') };
  });
  const pick = async (p, v) => { await p.locator('[data-app-settings] input[name="ccDrawnBy"][value="' + v + '"]').check(); await p.waitForTimeout(900); };
  const command = async (p, line) => { await p.evaluate(() => document.querySelector('[data-app-settings]').close()); await p.keyboard.type(line); await p.keyboard.press('Enter'); await p.waitForTimeout(900); };
  await settings(page);
  let st = await state(page);
  const legend = await page.locator('[data-cc-drawnby-set] legend').isVisible();
  check(legend && st.choice === 'auto' && /^Now: /.test(st.now), 'Settings shows the choice (automatic) and a status line', st);
  check(!st.textOff && !st.textWhy, 'Text on the graphics card is free in automatic', st);
  await page.screenshot({ path: SHOTS + '/mw1403-settings-auto.png' });
  await pick(page, 'plain');
  st = await state(page);
  check(st.choice === 'plain' && st.method === 'canvas-safe' && st.safe === '1' && /Safe graphics is on/.test(st.now), 'Plain drawing: redrawn at once, Safe graphics on', st);
  check(st.textOff && st.textWhy, 'Text on the graphics card is greyed with a reason', st);
  await page.screenshot({ path: SHOTS + '/mw1403-settings-plain.png' });
  await close(page);
  await page.evaluate(() => window.dispatchEvent(new Event('cc-about-open')));
  await page.waitForTimeout(500);
  check(await page.locator('[data-about-safe-graphics]').isChecked(), 'About shows Safe graphics on');
  await open('');
  await settings(page);
  st = await state(page);
  check(st.choice === 'plain' && st.method === 'canvas-safe', 'after a reload the choice is still plain', st);
  // About's switch while Settings is open behind it: Settings follows without a reload
  await page.evaluate(() => window.ccSetSafeGraphics(false));
  await page.waitForTimeout(900);
  st = await state(page);
  check(st.choice === 'auto' && st.method === first && !st.textOff, 'the Safe graphics switch off: Settings follows (automatic, ' + first + ' again)', st);
  await close(page);
  await page.evaluate(() => window.dispatchEvent(new Event('cc-about-open')));
  await page.locator('[data-about-safe-graphics]').check();
  await page.waitForTimeout(900);
  await settings(page);
  check((await state(page)).choice === 'plain', 'About switch on: Settings says plain', await state(page));
  await command(page, 'GLCARD');
  await settings(page);
  st = await state(page);
  check(st.choice === 'auto' && st.method === first && st.safe === null, 'GLCARD from plain: on = automatic, Settings follows', st);
  await command(page, 'GLCARD');
  await settings(page);
  st = await state(page);
  check(st.choice === 'plain' && st.method === 'canvas-safe' && st.safe === '1', 'GLCARD again: off = plain, kept', st);
  await pick(page, 'card');
  st = await state(page);
  check(st.choice === 'card' && st.card === '1' && st.safe === null && st.method === 'card' && !st.slow, 'Graphics card: the card, no warning on a real one', st);
  await close(page);
  await open('');
  await settings(page);
  check((await state(page)).choice === 'card', 'Graphics card is kept over a reload', await state(page));
  await pick(page, 'auto');
  st = await state(page);
  check(st.method === first && st.card === null && st.safe === null, 'Automatic: back to ' + first, st);
  await close(page);
  check(errors.length === 0, 'no page errors', errors.slice(0, 3));

  // only a software card
  const soft = await launch({ webgl: true, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  try {
    const c2 = await soft.newContext({ viewport: { width: 1400, height: 900 }, reducedMotion: 'reduce' });
    await c2.addCookies(labCookie());
    await c2.addInitScript(() => { try { localStorage.setItem('cc-autofocus', 'off'); localStorage.setItem('cc-hw-share', 'off'); localStorage.setItem('cc-tours', 'off'); localStorage.setItem('cc-newhere', 'done'); } catch { /* */ } });
    const p2 = await c2.newPage();
    p2.on('pageerror', (e) => errors.push(e.message.slice(0, 300)));
    await p2.goto(BASE + '/lab/cadcraft', { waitUntil: 'load', timeout: 180000 });
    await p2.waitForFunction(() => window.cadcraft?.view && window.ccDrawingMethod, null, { timeout: 120000 });
    console.log(await machine(p2));
    await p2.evaluate(() => { const { doc, view } = window.cadcraft; doc.change('mw1403', () => { for (let i = 0; i < 40; i++) doc.add({ type: 'line', x1: i * 10, y1: 0, x2: i * 10 + 80, y2: 300 }); }); view.fit(); view.invalidate(true); });
    await p2.waitForTimeout(800);
    await settings(p2);
    let s2 = await state(p2);
    check(s2.choice === 'auto' && s2.method === 'canvas-software' && /processor-drawn/.test(s2.now) && !s2.slow, 'software card, automatic: plain drawing with the reason', s2);
    await pick(p2, 'card');
    s2 = await state(p2);
    check(s2.method === 'card' && s2.slow, 'software card, graphics card: the card draws, with the warning', s2);
    await p2.screenshot({ path: SHOTS + '/mw1403-settings-software-card.png' });
    await pick(p2, 'auto');
    s2 = await state(p2);
    check(s2.method === 'canvas-software' && !s2.slow, 'software card, automatic again: plain drawing', s2);
    check(errors.length === 0, 'no page errors (software card)', errors.slice(0, 3));
  } finally { await soft.close(); }
} finally { await browser.close(); }
console.log(pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
