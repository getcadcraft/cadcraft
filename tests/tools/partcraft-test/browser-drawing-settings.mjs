#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * browser-drawing-settings.mjs — 0.14 MW.385: the Drawing panel's Standard and Line group (headless Chromium, lab).
 * A part with a section view: pick ASME (the name reads SECTION A-A), back to ISO, pick line group 0.7 / 0.35 (the sheet's
 * pens, the saved keys), Undo, save and reopen.
 *   PC_EXACT=0 node tools/partcraft-test/browser-drawing-settings.mjs [--state /tmp/claude-0/pc-browser-state.json] [--out dir]
 */
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export async function run(h) {
  const { page, ok, pc, built, shot, tool } = h;
  console.log('\n== drawing settings: standard and line group (MW.385)');
  const part = h.F.flange().part; part.drawing = { section: { of: 'front' } };
  await pc((t) => window.partcraft.openText(t, 'Bracket.partcraft.json'), JSON.stringify(part));
  await built();
  if ((await page.evaluate(() => document.querySelector('main').dataset.activeWorkspace)) !== 'design') { await page.selectOption('[data-workspace]', 'design'); await page.waitForTimeout(300); }
  await tool('drawing');
  await page.waitForFunction(() => window.partcraft.mode === 'drawing' && window.partcraft.drawing?.sheet, null, { timeout: 20000 });
  const words = () => pc(() => window.partcraft.drawing.sheet.texts.map((q) => q.text));
  const pens = () => pc(() => [...new Set(window.partcraft.drawing.sheet.strokes.filter((q) => q.segs.length).map((q) => q.width))].sort());
  const pick = (name, v) => page.selectOption(`[data-props] [data-draw="${name}"]`, v);
  ok(await page.locator('[data-props] [data-draw="standard"]').count() === 1 && await page.locator('[data-props] [data-draw="line-group"]').count() === 1, 'the Drawing panel has Standard and Line group');
  ok((await words()).includes('Section A-A'), 'ISO: the section is named Section A-A');
  const p0 = await pens();
  await pick('standard', 'asme'); await page.waitForTimeout(400);
  ok((await words()).includes('SECTION A-A') && await pc(() => window.partcraft.part.drawing.standard === 'asme'), 'ASME: the section is named SECTION A-A, the key is saved');
  await shot('settings-asme');
  await pick('standard', 'iso'); await page.waitForTimeout(400);
  ok((await words()).includes('Section A-A') && await pc(() => window.partcraft.part.drawing.standard === undefined), 'back to ISO: Section A-A, the key is gone');
  await pick('line-group', '0.7'); await page.waitForTimeout(400);
  const p1 = await pens();
  ok(p1.includes(0.7) && p1.includes(0.35) && !p1.includes(0.5), 'line group 0.7 / 0.35: the sheet pens are ' + p1 + ' (before: ' + p0 + ')');
  const w = await page.evaluate(() => [...document.querySelectorAll('[data-sheet] svg [stroke-width]')].map((e) => Number(e.getAttribute('stroke-width'))));
  ok(w.includes(0.7), 'the sheet in the page draws a 0.7 mm line');
  await shot('settings-line-group');
  await page.keyboard.press('Control+z'); await page.waitForTimeout(300);
  ok(!(await pc(() => window.partcraft.part.drawing.lineGroup)), 'Undo takes the line group back');
  // MW.654: a color for a kind of model line, and Print in black
  await page.click('[data-props] [data-line-kind="visible"] button[data-color="green"]'); await page.waitForTimeout(400);
  const inked = () => page.evaluate(() => [...document.querySelectorAll('[data-sheet] svg path[data-ink="#17803d"]')].length);
  ok(await pc(() => window.partcraft.part.drawing.lineColors?.visible === '#17803d') && await inked() > 0, 'MW.654: visible edges green on the sheet, saved with the drawing');
  await page.keyboard.press('Control+z'); await page.waitForTimeout(300);
  ok(!(await pc(() => window.partcraft.part.drawing.lineColors)) && await inked() === 0, 'MW.654: Undo takes the color back');
  await pick('line-group', '0.35'); await page.waitForTimeout(300);
  const saved = await pc(() => JSON.stringify(window.partcraft.part));
  await pc((t) => window.partcraft.openText(t, 'Bracket.partcraft.json'), saved); await built();
  ok(await pc(() => window.partcraft.part.drawing?.lineGroup === 0.35), 'saved and reopened: the line group is kept');
  // lane 2: font, language, use as my default
  await tool('drawing');
  await page.waitForFunction(() => window.partcraft.mode === 'drawing' && window.partcraft.drawing?.sheet, null, { timeout: 20000 });
  ok(await page.locator('[data-props] [data-draw="font"]').count() === 1 && await page.locator('[data-props] [data-draw="language"]').count() === 1 && await page.locator('[data-props] [data-draw="use-default"]').count() === 1, 'the panel has Font, Language and Use as my default');
  const before = await pc(() => window.partcraft.drawing.sheet.texts.find((q) => /Section A-A/.test(q.text))?.text);
  await pick('font', 'serif'); await page.waitForTimeout(400);
  ok(await pc(() => window.partcraft.part.drawing.font === 'serif' && window.partcraft.drawing.sheet.font === 'serif'), 'Font serif: the key is saved and the sheet carries it');
  const fam = await page.evaluate(() => [...document.querySelectorAll('[data-sheet] svg text')].map((e) => getComputedStyle(e).fontFamily).filter(Boolean).slice(0, 3));
  ok(fam.length > 0 && fam.every((f) => /Times|serif/i.test(f)), 'the sheet in the page writes its words in a serif family: ' + fam[0]);
  const wid = await pc(() => window.partcraft.drawing.sheet.texts.find((q) => /^Section/.test(q.text))?.text);
  await shot('settings-font-serif');
  await pick('standard', 'asme'); await pick('language', 'es-ES'); await page.waitForTimeout(900);
  const ws = await words();
  ok(await pc(() => window.partcraft.part.drawing.language === 'es-ES'), 'language Spanish is saved with the drawing');
  ok(ws.some((x) => /SECCI.N A-A/i.test(x)) && !ws.includes('Section A-A') && !ws.includes('SECTION A-A'), 'ASME with Spanish: the section name is Spanish: ' + ws.filter((x) => /A-A/.test(x)));
  ok(ws.some((x) => /^Escala$|^ESCALA|^Escala/i.test(x)) || ws.some((x) => /escala/i.test(x)), 'the title block captions are Spanish: ' + ws.filter((x) => /scale|escala/i.test(x)).join(','));
  await shot('settings-asme-spanish');
  const dl = page.waitForEvent('download');
  await page.click('[data-props] button:has-text("Export PDF")');
  const pdfPath = path.join(h.OUT, 'drawing-settings.pdf');
  await (await dl).saveAs(pdfPath);
  const { spawnSync } = await import('node:child_process');
  if (spawnSync('which', ['pdftotext']).status === 0) {
    const txt = spawnSync('pdftotext', ['-layout', pdfPath, '-'], { encoding: 'utf8' }).stdout, fonts = spawnSync('pdffonts', [pdfPath], { encoding: 'utf8' }).stdout;
    ok(/SECCI.N A-A/i.test(txt) && /Escala/i.test(txt) && !/SECTION A-A/.test(txt), 'the PDF has the Spanish section name and title block caption');
    ok(/Times/.test(fonts), 'the PDF names the Times face: ' + fonts.split('\n').slice(2, 3).join(''));
  } else console.log('  skip pdftotext missing');
  await page.locator('[data-props] [data-draw="use-default"]').click(); await page.waitForTimeout(300);
  const dflt = await page.evaluate(() => JSON.parse(localStorage.getItem('pc.drawing.defaults') || 'null'));
  ok(dflt && dflt.font === 'serif' && dflt.language === 'es-ES' && dflt.standard === 'asme', 'Use as my default keeps the settings in this browser: ' + JSON.stringify(dflt));
  // a new part's drawing starts with the default
  const part2 = h.F.flange().part;
  await pc((t) => window.partcraft.openText(t, 'Plain.partcraft.json'), JSON.stringify(part2)); await built();
  await page.waitForTimeout(500);
  const started = await pc(() => { const d = window.partcraft.part.drawing; return d ? { font: d.font, language: d.language, standard: d.standard } : null; });
  ok(!started || started.font === undefined, 'a part saved before keeps looking as it did until the drawing is opened (' + JSON.stringify(started) + ')');
  await tool('drawing');
  await page.waitForFunction(() => window.partcraft.mode === 'drawing' && window.partcraft.drawing?.sheet, null, { timeout: 20000 });
  await page.waitForTimeout(800);
  ok(await pc(() => window.partcraft.drawing.sheet.font === 'serif') && (await page.locator('[data-props] [data-draw="standard"]').inputValue()) === 'asme' && (await page.locator('[data-props] [data-draw="language"]').inputValue()) === 'es-ES', 'a drawing opened for the first time starts with the default (serif, ASME, Spanish)');
  await page.evaluate(() => localStorage.removeItem('pc.drawing.defaults'));
  await templates(h);
  const app = h.problems.filter((p) => !/status of 429|Too Many Requests/.test(p));
  ok(app.length === 0, 'no console errors' + (app.length ? ': ' + app.join(' | ') : ''));
}

/** MW.663: drawing templates and an own border read from an SVG. */
async function templates(h) {
  const { page, ok, pc, built, shot, tool } = h;
  console.log('\n== drawing templates and own border (MW.663)');
  const { default: fs } = await import('node:fs');
  const { spawnSync } = await import('node:child_process');
  await page.evaluate(() => localStorage.removeItem('partcraft.drawingTemplates'));
  const openPart = async (name) => {
    const part = h.F.flange().part; part.name = name;
    await pc(([t, f]) => window.partcraft.openText(t, f), [JSON.stringify(part), name + '.partcraft.json']); await built();
    if ((await page.evaluate(() => document.querySelector('main').dataset.activeWorkspace)) !== 'design') { await page.selectOption('[data-workspace]', 'design'); await page.waitForTimeout(300); }
    await tool('drawing');
    await page.waitForFunction(() => window.partcraft.mode === 'drawing' && window.partcraft.drawing?.sheet, null, { timeout: 20000 });
  };
  const pick = (name, v) => page.selectOption(`[data-props] [data-draw="${name}"]`, v);
  const click = (sel) => page.click('[data-props] ' + sel);
  const dialog = (key) => page.click(`dialog.pc-dialog button[data-key="${key}"]`);
  const dset = () => pc(() => { const d = window.partcraft.part.drawing || {}, sh = window.partcraft.drawing.sheet; return { paper: sh.paper, standard: d.standard || 'iso', lineGroup: d.lineGroup || null, company: d.title?.company || '' }; });
  const words = () => pc(() => window.partcraft.drawing.sheet.texts.map((q) => q.text));

  await openPart('Flange');
  await pick('sheet-size', 'a3'); await pick('standard', 'iso'); await pick('line-group', '0.5'); await page.waitForTimeout(400);
  await page.fill('[data-props] [data-title-field="company"]', 'Acme Works'); await page.press('[data-props] [data-title-field="company"]', 'Tab'); await page.waitForTimeout(400);
  await page.fill('[data-props] [data-template-name]', 'Office A3'); await click('[data-template-save]'); await page.waitForTimeout(300);
  ok((await page.locator('[data-props] [data-template-pick] option').allTextContents()).includes('Office A3'), 'Save as template: Office A3 is listed');
  const a = await dset();
  await openPart('Second'); await pick('sheet-size', 'a4'); await page.waitForTimeout(400);
  await click('[data-template-apply]'); await page.waitForTimeout(1200);
  const b = await dset();
  ok(JSON.stringify(a) === JSON.stringify(b) && b.paper === 'a3' && b.lineGroup === 0.5 && b.company === 'Acme Works', 'new part, Apply: same sheet and settings ' + JSON.stringify(b));
  await shot('template-applied');

  // the border
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="420mm" height="297mm" viewBox="0 0 420 297">
<rect x="8" y="8" width="404" height="281" fill="none" stroke="#000" stroke-width="0.7"/>
<polyline points="232,289 232,249 412,249" fill="none" stroke="#000" stroke-width="0.5"/>
<line x1="232" y1="269" x2="412" y2="269" stroke="#000" stroke-width="0.25"/>
<text x="236" y="262" font-size="7" font-family="Arial">{title}</text>
<text x="236" y="282" font-size="5" font-family="Arial">Date {date}</text>
<image x="10" y="10" width="20" height="20" href="data:image/png;base64,AAAA"/>
</svg>`;
  const svgPath = path.join(h.OUT, 'office-border.svg'); fs.writeFileSync(svgPath, svg);
  const choose = async (sel, file) => { const fc = page.waitForEvent('filechooser'); await click(sel); await (await fc).setFiles(file); await page.waitForTimeout(900); };
  await choose('[data-border-read]', svgPath);
  const today = new Date().toISOString().slice(0, 10);
  const w1 = await words();
  ok(w1.includes('Second') && w1.includes('Date ' + today) && !w1.includes('Company'), 'the sheet shows the own border with the title and today: ' + w1.filter((x) => /Second|Date/.test(x)));
  ok(/Pictures left out: 1/.test(await h.statusText()), 'the status says the picture was left out: ' + await h.statusText());
  ok(await page.locator('[data-props] [data-border-state="drawn"]').count() === 1, 'the panel says the own border is used');
  await shot('border-svg');
  const dl = page.waitForEvent('download');
  await page.click('[data-props] button:has-text("Export PDF")');
  const pdfPath = path.join(h.OUT, 'border.pdf'); await (await dl).saveAs(pdfPath); await page.waitForTimeout(500);
  if (spawnSync('which', ['pdftotext']).status === 0) {
    const txt = spawnSync('pdftotext', ['-layout', pdfPath, '-'], { encoding: 'utf8' }).stdout;
    ok(txt.includes('Second') && txt.includes('Date ' + today), 'the PDF shows the title and today');
    spawnSync('pdftoppm', ['-png', '-r', '80', '-singlefile', pdfPath, path.join(h.OUT, 'border-pdf')]);
  } else console.log('  skip pdftotext missing');
  // saved with the part
  const saved = await pc(async () => JSON.stringify(window.partcraft.part));
  ok(JSON.parse(saved).drawing.border?.lines.length === 7, 'the part keeps the border (' + JSON.parse(saved).drawing.border?.lines.length + ' lines)');
  await pick('sheet-size', 'ansi-b'); await page.waitForTimeout(500);
  ok(await page.locator('[data-props] [data-border-state="shape"]').count() === 1 && (await words()).includes('Company'), 'on ANSI B (another shape) the built-in block is drawn and the panel says so');
  await pick('sheet-size', 'a3'); await page.waitForTimeout(500);

  // the template keeps the border; file out, delete, file in
  await page.fill('[data-props] [data-template-name]', 'Office A3 border'); await click('[data-template-save]'); await page.waitForTimeout(300);
  const d2 = page.waitForEvent('download'); await click('[data-template-file]');
  const tplPath = path.join(h.OUT, 'office.pctemplate.json'); await (await d2).saveAs(tplPath);
  await click('[data-template-delete]'); await dialog('go'); await page.waitForTimeout(300);
  const names = () => page.locator('[data-props] [data-template-pick] option').allTextContents();
  ok(!(await names()).includes('Office A3 border') && (await names()).includes('Office A3'), 'deleted: ' + await names());
  await choose('[data-template-read]', tplPath);
  ok((await names()).includes('Office A3 border'), 'read back from the file: ' + await names());
  // New drawing from it, on another part
  await openPart('Third');
  await page.selectOption('[data-props] [data-template-pick]', 'Office A3 border'); await page.waitForTimeout(300);
  await click('[data-template-new]'); await page.waitForTimeout(300);
  if (await page.locator('dialog.pc-dialog').count()) await dialog('go');
  await page.waitForTimeout(1500);
  const w3 = await words(), d3 = await dset();
  ok(w3.includes('Third') && w3.includes('Date ' + today) && d3.company === 'Acme Works' && d3.lineGroup === 0.5, 'New drawing from it: border filled for this part, ' + JSON.stringify(d3));
  await shot('template-new');
  await click('[data-border-remove]'); await page.waitForTimeout(500);
  ok((await words()).includes('Company') && !(await pc(() => window.partcraft.part.drawing.border)), 'Remove own border: the built-in block is back');
  await page.keyboard.press('Control+z'); await page.waitForTimeout(600);
  ok(await pc(() => !!window.partcraft.part.drawing.border), 'Undo brings the border back');
  await page.evaluate(() => localStorage.removeItem('partcraft.drawingTemplates'));
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const { startHarness, cliArgs } = await import('./browser-harness.mjs');
  const h = await startHarness(cliArgs());
  try { await run(h); } catch (err) { await h.failed(err); }
  await h.finish();
}
