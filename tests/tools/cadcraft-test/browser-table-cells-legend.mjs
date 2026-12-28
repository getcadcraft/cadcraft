#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * browser-table-cells-legend.mjs — copy and paste of table cells, and LEGEND, in the lab (real pointer and keys).
 *   flock -w 1500 /var/lock/cmp-browser.lock tools/gpu-remote/run.sh --session mw1261 --lab --timeout 600 -- tools/cadcraft-test/browser-table-cells-legend.mjs
 * (or directly on this server: node tools/cadcraft-test/browser-table-cells-legend.mjs [--shots <dir>])
 */
import fs from 'node:fs';
import path from 'node:path';
import { launch, labCookie, machine, BASE } from '../gpu-remote/browser.mjs';

const args = process.argv.slice(2);
const si = args.indexOf('--shots');
const SHOTS = si >= 0 ? args[si + 1] : (process.env.CC_GPU_REMOTE ? 'tmp/mw1261-shots' : null);
if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });
let pass = 0, fail = 0;
const ok = (c, m, extra = '') => { if (c) { pass++; console.log('  ok   ' + m); } else { fail++; console.log('  FAIL ' + m + (extra !== '' ? ' — ' + (typeof extra === 'string' ? extra : JSON.stringify(extra)) : '')); } };

const browser = await launch({});
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, serviceWorkers: 'block', acceptDownloads: true });
await ctx.addCookies(labCookie());
await ctx.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: BASE });
await ctx.addInitScript(() => { try { localStorage.setItem('cadcraft.tour', 'skipped'); localStorage.setItem('cc-newhere', 'skipped'); localStorage.removeItem('cadcraft.tables.keepSizes'); } catch { /* no storage */ } });
const page = await ctx.newPage();
const problems = [];
page.on('console', (m) => { if (m.type() === 'error' && !/status of 429/.test(m.text())) problems.push('console: ' + m.text()); });
page.on('pageerror', (e) => problems.push('pageerror: ' + e.message));
const shot = async (name) => { if (SHOTS) await page.screenshot({ path: path.join(SHOTS, name + '.png') }); };
const wait = (ms = 250) => page.waitForTimeout(ms);
const typeCmd = async (s) => { await page.click('[data-cmd-input]'); await page.keyboard.type(s); await page.keyboard.press('Enter'); await wait(200); };
const history = () => page.evaluate(() => [...document.querySelectorAll('.cc-history li')].map((li) => li.textContent).slice(-8));
const tables = () => page.evaluate(async () => {
  const C = await import('/assets/apps/cadcraft/dev/tables-cad.js');
  const doc = window.cadcraft.doc;
  return C.tablesOf(doc).map((t) => ({ id: t.ent.id, x: t.ent.x, y: t.ent.y, cells: t.rec.cells, shown: C.tableShown(doc, t.ent), rows: t.rec.rows, cols: t.rec.cols, merges: t.rec.merges, legend: t.rec.legend || null }));
});
/** Page coordinates of the middle of a table's cell. */
const cellAt = (id, r, c) => page.evaluate(async ([id, r, c]) => {
  const C = await import('/assets/apps/cadcraft/dev/tables-cad.js');
  const { doc, view } = window.cadcraft, k = C.cellCorners(doc, doc.get(id), r, c);
  const mid = { x: (k[0].x + k[2].x) / 2, y: (k[0].y + k[2].y) / 2 }, s = view.toScreen(mid.x, mid.y), box = document.querySelector('.cc-stage, [data-stage]').getBoundingClientRect();
  return { x: box.left + s.x + (view.x0 || 0), y: box.top + s.y + (view.y0 || 0) };
}, [id, r, c]);
const editor = () => page.evaluate(() => ({ cell: document.querySelector('[data-tables-cell-edit]')?.dataset.tablesCellEdit || null, range: document.querySelector('[data-tables-range]')?.dataset.tablesRange || '' }));
const dbl = async (id, r, c) => { const p = await cellAt(id, r, c); await page.mouse.dblclick(p.x, p.y); await wait(350); };
const click = async (id, r, c) => { const p = await cellAt(id, r, c); await page.mouse.click(p.x, p.y); await wait(350); };
const esc = async () => { await page.keyboard.press('Escape'); await wait(200); };
const clip = () => page.evaluate(() => navigator.clipboard.readText().catch(() => '(not readable)'));

try {
  await page.goto(BASE + '/lab/cadcraft', { waitUntil: 'networkidle' });
  await page.waitForFunction(() => !!window.cadcraft);
  console.log('machine: ' + await machine(page));
  ok(problems.length === 0, 'the lab opens with no console errors', problems.join(' | '));

  console.log('\n== two tables');
  await typeCmd('TABLE'); await typeCmd('3'); await typeCmd('3'); await typeCmd('2.5'); await typeCmd('0,100');
  await typeCmd('TABLE'); await typeCmd('2'); await typeCmd('2'); await typeCmd('2.5'); await typeCmd('130,100');
  await typeCmd('ZOOM'); await typeCmd('E'); await wait(400);
  await typeCmd('ZOOM'); await typeCmd('0.7X'); await wait(400);
  let ts = await tables();
  ok(ts.length === 2, 'two tables placed', ts.length);
  const [A, B] = ts.map((t) => t.id);

  await dbl(A, 2, 0);
  ok((await editor()).cell === 'A3', 'double-click opens the editor on A3', await editor());
  await page.keyboard.type('4'); await page.keyboard.press('Tab'); await wait(300);
  await page.keyboard.type('5'); await page.keyboard.press('Tab'); await wait(300);
  await page.keyboard.type('=A3+B3'); await page.keyboard.press('Enter'); await wait(300);
  await page.evaluate((id) => window.cadcraft.host.setSelection(new Set([id])), A);
  await typeCmd('TABLEDIT'); await typeCmd('M'); await typeCmd('A4'); await typeCmd('B4'); await esc();
  await dbl(A, 3, 0); await page.keyboard.type('joined'); await page.keyboard.press('Enter'); await wait(300);
  // a fill, a taller row and a wider column (no command sets a fill, so it is set on the record)
  await page.evaluate(async (id) => {
    const C = await import('/assets/apps/cadcraft/dev/tables-cad.js'), T = await import('/assets/apps/cadcraft/dev/tables.js');
    C.editTable(window.cadcraft.doc, id, (rec) => T.setColWidth(T.setRowHeight(T.setCell(rec, 2, 1, null, { bg: 2 }), 3, 9), 0, 38));
  }, A);
  await wait(200);
  ts = await tables();
  ok(ts[0].shown[2][2] === '9' && ts[0].merges.some((m) => m.join() === '3,0,3,1'), 'table 1 has a formula and a merged pair', [ts[0].cells[2], ts[0].merges]);

  console.log('\n== choose a block by dragging, copy');
  await dbl(A, 2, 0);
  let p = await cellAt(A, 2, 0); const q = await cellAt(A, 3, 2);
  await page.mouse.move(p.x, p.y); await page.mouse.down(); await page.mouse.move((p.x + q.x) / 2, (p.y + q.y) / 2, { steps: 6 }); await page.mouse.move(q.x, q.y, { steps: 6 }); await page.mouse.up(); await wait(300);
  ok((await editor()).range === 'A3:C4', 'a drag from A3 to C4 chooses the block', await editor());
  await shot('mw1261-1-range');
  await page.keyboard.press('Control+c'); await wait(400);
  const text = await clip();
  ok(text === '4\t5\t9\njoined\t\t', 'the system clipboard gets tab-separated text', JSON.stringify(text));
  await page.keyboard.press('Shift+ArrowUp'); await wait(150);
  ok((await editor()).range === 'A3:C3', 'Shift+Up takes a row off the block', await editor());
  await page.keyboard.press('Shift+ArrowDown'); await wait(150);
  ok((await editor()).range === 'A3:C4', 'Shift+Down puts it back', await editor());

  console.log('\n== paste into the second table');
  await click(B, 2, 1);
  ok((await editor()).cell === 'B3', 'a click on a cell of the other table moves the editor there', await editor());
  ok(await page.locator('[data-tables-keep-sizes]').count() === 1 && !(await page.locator('[data-tables-keep-sizes]').isChecked()), 'Keep row heights and column widths is offered, off');
  await page.locator('[data-tables-keep-sizes]').click(); await wait(200);
  ok((await editor()).cell === 'B3' && await page.locator('[data-tables-keep-sizes]').isChecked(), 'ticking it keeps the editor open', await editor());
  const before = (await tables())[1];
  await page.keyboard.press('Control+v'); await wait(600);
  ts = await tables();
  const b = ts[1];
  ok(b.cols.length === 4 && b.shown[2][1] === '4' && b.shown[2][2] === '5' && b.cells[2][3] === '=B3+C3' && b.shown[2][3] === '9', 'Ctrl+V: text and the formula moved by one column, the table grew', [b.cells, await history()]);
  ok(b.merges.some((m) => m.join() === '3,1,3,2') && b.cells[3][1] && (b.cells[3][1].s ?? b.cells[3][1]) === 'joined' && b.cells[2][2].bg === 2, 'the merge and the fill came along', [b.merges, b.cells[2]]);
  ok(Math.abs(b.rows[3] - 9) < 1e-9 && Math.abs(b.cols[1] - 38) < 1e-9, 'rows and columns took the copied sizes', [b.rows, b.cols]);
  await shot('mw1261-2-pasted');
  await esc();
  await typeCmd('U'); await wait(400);
  const undone = (await tables())[1];
  ok(JSON.stringify(undone.cells) === JSON.stringify(before.cells) && undone.cols.length === before.cols.length, 'one Undo takes the whole paste back', [undone.cols.length, undone.cells]);
  await typeCmd('REDO'); await wait(400);

  console.log('\n== cut, cells from a spreadsheet into a cell, typing after a click');
  await dbl(B, 2, 1);
  await page.keyboard.press('Control+x'); await wait(600);
  let cur = (await tables())[1];
  ok(((c) => (c?.s ?? c))(cur.cells[2][1]) === '' && (await clip()) === '4', 'Ctrl+X cuts the cell and puts its text on the clipboard', [cur.cells[2], await clip()]);
  await esc();
  await dbl(B, 2, 1);
  await page.evaluate(() => navigator.clipboard.writeText('x\ty\r\nz\tw\r\n'));
  await page.keyboard.press('Control+v'); await wait(600);
  cur = (await tables())[1];
  const t2 = (r, c) => cur.cells[r][c]?.s ?? cur.cells[r][c];
  ok(t2(2, 1) === 'x' && t2(2, 2) === 'y' && t2(3, 1) === 'z', 'cells from a spreadsheet paste into the table at the cell', cur.cells);
  await esc();
  await dbl(A, 2, 0);
  const box = await page.locator('[data-tables-cell-edit] textarea').boundingBox();
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2); await wait(300);
  await page.keyboard.type('!'); await page.keyboard.press('Enter'); await wait(400);
  const a3 = (await tables())[0].cells[2][0];
  ok((a3?.s ?? a3) === '4!', 'a click in the box places the caret for typing', a3);
  await typeCmd('U'); await wait(300);

  console.log('\n== Ctrl+V with no cell in focus, and the command line');
  await page.evaluate(() => window.cadcraft.host.setSelection(new Set()));
  await page.click('[data-cmd-input]'); await page.keyboard.press('Control+v'); await wait(700);
  ok(await page.evaluate(() => window.cadcraft.engine.running) === 'TABLEPASTE', 'with no cell in focus Ctrl+V makes a new table from the cells, as before', await history());
  await esc();
  await page.evaluate((id) => window.cadcraft.host.setSelection(new Set([id])), A);
  await typeCmd('TABLEDIT'); await typeCmd('CO'); await typeCmd('A3:B3'); await wait(300);
  ok((await clip()) === '4\t5', 'TABLEDIT COpy with a range', JSON.stringify(await clip()));
  await typeCmd('P'); await typeCmd('A5'); await wait(500); await esc();
  ok(((c) => (c?.s ?? c))((await tables())[0].cells[4][1]) === '5', 'TABLEDIT Paste at a cell', (await tables())[0].cells[4]);

  console.log('\n== LEGEND');
  await page.evaluate(() => {
    const { doc, host } = window.cadcraft;
    host.setSelection(new Set());
    doc.change('setup', () => {
      for (const [n, color] of [['Walls', 1], ['Doors', 3], ['Furniture', 4], ['Electric', 5], ['Notes', 6]]) doc.addLayer({ name: n, color });
      doc.layers.get('Electric').linetype = 'DASHED'; doc.layers.get('Walls').lineweight = 70;
      const L = (x1, y1, x2, y2) => ({ type: 'line', layer: '0', x1, y1, x2, y2 });
      doc.defineBlock({ name: 'Door', base: { x: 0, y: 0 }, entities: [L(0, 0, 0, 9), { type: 'arc', layer: '0', cx: 0, cy: 0, r: 9, a0: 0, a1: Math.PI / 2 }, L(0, 0, 9, 0)] });
      doc.defineBlock({ name: 'Socket', base: { x: -500, y: -500 }, entities: [{ type: 'circle', layer: '0', cx: 3, cy: 3, r: 3 }, L(0, 3, 6, 3)] });   // drawn far from its base point
      doc.defineBlock({ name: 'Table', base: { x: 0, y: 0 }, entities: [{ type: 'poly', layer: '0', closed: true, pts: [{ x: 0, y: 0, b: 0 }, { x: 16, y: 0, b: 0 }, { x: 16, y: 8, b: 0 }, { x: 0, y: 8, b: 0 }] }, { type: 'circle', layer: '0', cx: 8, cy: 4, r: 2 }] });
      for (let i = 0; i < 3; i++) doc.add({ type: 'insert', block: 'Door', layer: 'Doors', x: i * 25, y: 0, sx: 1, sy: 1, rot: 0 });
      for (let i = 0; i < 4; i++) doc.add({ type: 'insert', block: 'Socket', layer: 'Electric', x: i * 25 - 500, y: -520, sx: 1, sy: 1, rot: 0 });
      for (let i = 0; i < 2; i++) doc.add({ type: 'insert', block: 'Table', layer: 'Furniture', x: i * 25, y: -40, sx: 1, sy: 1, rot: 0 });
      doc.add({ type: 'line', layer: 'Walls', x1: -5, y1: 20, x2: 100, y2: 20 });
      doc.add({ type: 'text', layer: 'Notes', x: 0, y: 25, h: 3, s: 'Plan', ha: 'left', va: 'base', rot: 0 });
    });
  });
  await typeCmd('ZOOM'); await typeCmd('E'); await wait(300); await typeCmd('ZOOM'); await typeCmd('0.4X'); await wait(400);
  const canvas = async (x, y) => page.evaluate(([x, y]) => { const { view } = window.cadcraft, s = view.toScreen(x, y), box = document.querySelector('.cc-stage, [data-stage]').getBoundingClientRect(); return { x: box.left + s.x + (view.x0 || 0), y: box.top + s.y + (view.y0 || 0) }; }, [x, y]);
  await typeCmd('LEGEND'); await typeCmd('L'); await wait(200);
  let at = await canvas(150, 60);
  await page.mouse.click(at.x, at.y); await wait(600);
  ts = await tables();
  const lg = ts.find((t) => t.legend);
  const rowsOf = (t) => t.cells.map((r) => r.map((x) => (typeof x === 'object' ? x.s : x)).join('|'));
  ok(!!lg && lg.cells[0][0] === 'Legend' && rowsOf(lg).includes('|Door|3') && rowsOf(lg).includes('|Socket|4') && rowsOf(lg).includes('|Table|2'), 'LEGEND places the legend: a row and a count per block', lg ? rowsOf(lg) : await history());
  ok(!!lg && ['Doors', 'Electric', 'Furniture', 'Walls', 'Notes'].every((n) => rowsOf(lg).includes('|' + n + '|')), 'and a row per layer in use', lg && rowsOf(lg));
  const marks = () => page.evaluate(() => [...window.cadcraft.doc.model.values()].filter((e) => e.xd?.CADCRAFT_LEGEND).map((e) => ({ type: e.type, block: e.block, layer: e.layer })));
  let m = await marks();
  ok(m.filter((e) => e.type === 'insert').length === 3 && m.filter((e) => e.type === 'line').length >= 5, 'pictures are block references, sample lines are on their layers', m);
  await typeCmd('ZOOM'); await typeCmd('E'); await wait(500);
  await shot('mw1261-3-legend');

  const doorRow = rowsOf(lg).indexOf('|Door|3');
    await dbl(lg.id, doorRow, 1);
  ok((await editor()).cell !== null, 'a description cell opens in the editor', await editor());
  await page.keyboard.type('Front door'); await page.keyboard.press('Enter'); await wait(400);
  await page.evaluate(() => {
    const { doc, host } = window.cadcraft;
    host.setSelection(new Set());
    doc.change('more', () => {
      for (let i = 3; i < 5; i++) doc.add({ type: 'insert', block: 'Door', layer: 'Doors', x: i * 25, y: 0, sx: 1, sy: 1, rot: 0 });
      doc.defineBlock({ name: 'Window', base: { x: 0, y: 0 }, entities: [{ type: 'line', layer: '0', x1: 0, y1: 0, x2: 12, y2: 0 }, { type: 'line', layer: '0', x1: 0, y1: 2, x2: 12, y2: 2 }] });
      doc.add({ type: 'insert', block: 'Window', layer: 'Doors', x: 60, y: 30, sx: 1, sy: 1, rot: 0 });
    });
  });
  await typeCmd('LEGEND'); await typeCmd('U');
  const title = await cellAt(lg.id, 0, 0);
  await page.mouse.click(title.x, title.y); await wait(700);
  const now = (await tables()).find((t) => t.legend);
  ok(rowsOf(now).includes('|Front door|5') && rowsOf(now).includes('|Window|1'), 'LEGEND Update: the count changes, a new block gains a row, typed words stay', [rowsOf(now), await history()]);
  m = await marks();
  ok(m.filter((e) => e.type === 'insert').length === 4, 'the new block has its picture, the old ones are redrawn once', m.map((e) => e.block || e.type));
  await typeCmd('ZOOM'); await typeCmd('E'); await wait(500);
  await shot('mw1261-4-updated');

  console.log('\n== PDF and DXF');
  const out = await page.evaluate(async () => {
    const Pl = await import('/assets/apps/cadcraft/dev/plot.js'), { writeDxf2000 } = await import('/assets/apps/cadcraft/dev/dxf2000.js');
    const C = await import('/assets/apps/cadcraft/dev/tables-cad.js'), { readDxf } = await import('/assets/apps/cadcraft/dev/dxf.js');
    const doc = window.cadcraft.doc;
    const list = Pl.displayList(doc, Pl.modelSheet(doc, { area: Pl.extentsOf(doc), paper: 'iso-a3' }), {});
    const pdf = await Pl.toPdf(list, {});
    const dxf = writeDxf2000(doc);
    const back = new doc.constructor(); back.load(readDxf(typeof dxf === 'string' ? dxf : dxf.text));
    return { pdf: new TextDecoder('latin1').decode(pdf.bytes.slice(0, 5)), flat: JSON.stringify(list).includes('Front door'), table: C.tablesOf(back).some((t) => t.rec.legend), pics: [...back.model.values()].filter((e) => e.xd?.CADCRAFT_LEGEND && e.type === 'insert').length };
  });
  ok(out.pdf === '%PDF-' && out.flat, 'the legend plots to PDF', out);
  ok(out.table && out.pics === 4, 'saved as DXF and read back: a legend table and its pictures as block inserts', out);
  ok(await page.locator('[data-cmd="LEGEND"]').count() >= 1, 'LEGEND is in the menus beside TABLE');
  ok(problems.length === 0, 'no console errors in the whole run', problems.join(' | '));
} catch (err) {
  fail++;
  console.log('  FAIL the run stopped: ' + (err.stack || err.message));
  await shot('mw1261-error');
} finally {
  await browser.close();
}
console.log('\n' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
