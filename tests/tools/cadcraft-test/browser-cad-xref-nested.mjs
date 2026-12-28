#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/** MW.242 in the lab app: links inside links, overlays, the circle message, the Linked drawings panel and Find in a folder. Files go in
 *  through the app's own file inputs and pickers; the folder picker is stood in for by a real browser-private folder.
 *  flock /var/lock/cadcraft-browser.lock node tools/cadcraft-test/browser-cad-xref-nested.mjs */
import { start, ok, finish } from './msg1206-harness.mjs';
const H = await start('mw242xref', 'cad-xref-nested');
const t0 = Date.now();
try {
  const T = await H.open({});
  const { page } = T;
  await page.evaluate(() => { window.showOpenFilePicker = undefined; });   // MW.584's handle picker raises no filechooser event: the file input is driven instead
  /** A DWG made by the app's own writer: n lines on layer <tag> at height y, and links [name, path, overlay]. */
  const make = async (tag, n, y, links = []) => Buffer.from(await T.cc(async ([tag, n, y, links]) => {
    const A = '/assets/apps/cadcraft/dev/'; const { Doc } = await import(A + 'doc.js'); const { saveDwg } = await import(A + 'dwg-save.js');
    const d = new Doc(); d.meta.units = 'millimeters';
    d.change('x', () => {
      d.setLayerState({ ...d.layerState(), list: [...d.layerState().list, { name: tag, color: 1 + (y / 60) % 6, on: true, frozen: false, locked: false, plot: true, linetype: 'Continuous', lineweight: -3 }] });
      for (let i = 0; i < n; i++) d.add({ type: 'line', layer: tag, x1: 0, y1: y + i * 8, x2: 300, y2: y + i * 8 });
      for (const [name, path, overlay, noRef] of links) {
        d.defineBlock({ name, base: { x: 0, y: 0 }, entities: [], xref: { path, ...(overlay ? { overlay: true } : {}) } });
        if (!noRef) d.add({ type: 'insert', layer: '0', color: null, block: name, x: 0, y: 0, sx: 1, sy: 1, rot: 0 });
      }
    });
    return [...saveDwg(d, { version: '2018' }).bytes];
  }, [tag, n, y, links]));
  const file = (name, buffer) => ({ name, mimeType: 'application/octet-stream', buffer });
  const openFile = async (name, buffer) => {
    await page.locator('input[type=file]').first().setInputFiles(file(name, buffer));
    await page.waitForFunction((n) => window.cadcraft.doc.meta.source === n, name);
    await page.waitForTimeout(700);
  };
  const choose = async (trigger, files) => { const [fc] = await Promise.all([page.waitForEvent('filechooser', { timeout: 15000 }), trigger()]); await fc.setFiles(files); await page.waitForTimeout(900); };
  const tree = () => T.cc(async () => { const N = await import('/assets/apps/cadcraft/dev/xref-nested.js'); return N.flatTree(N.xrefTree(window.cadcraft.doc)).map((n) => ({ name: n.name, state: n.state, overlay: n.overlay, path: n.path, found: n.found, refs: n.refs })); });
  const sig = (t) => t.map((n) => n.name + ':' + n.state + (n.overlay ? ':overlay' : '')).join();
  /** Lines that actually draw: every line reached from model space through the references. */
  const shown = () => T.cc(() => { const d = window.cadcraft.doc; const out = {}; const walk = (ents) => { for (const e of ents) { if (e.type === 'line') out[e.layer] = (out[e.layer] || 0) + 1; else if (e.type === 'insert') walk(d.blocks.get(e.block)?.entities || []); } }; walk(d.model.values()); return out; });
  const rows = () => page.$$eval('[data-xref-panel] tbody tr', (trs) => trs.map((tr) => [...tr.cells].map((c) => c.textContent.trim())));
  const closePanel = async () => { await page.click('[data-xref-panel] [data-xref-do="close"]'); await page.waitForTimeout(200); };
  const fit = async () => { await T.cc(() => window.cadcraft.host.zoomWindow({ x: -40, y: -40 }, { x: 360, y: 260 })); await page.waitForTimeout(300); };
  const saved = () => T.cc(async () => [...(await import('/assets/apps/cadcraft/dev/dwg-save.js')).saveDwg(window.cadcraft.doc, { version: '2018' }).bytes]).then((b) => Buffer.from(b));

  const C = await make('Survey', 4, 120);
  const B = await make('Base', 3, 60, [['C', 'C.dwg']]);
  const A = await make('Own', 2, 0, [['B', 'B.dwg']]);

  console.log('== 1. A links B, B links C');
  await openFile('A.dwg', A);
  await T.typeCmd('XREF'); await page.waitForTimeout(150);
  await choose(() => T.typeCmd('R'), file('B.dwg', B));
  await page.waitForSelector('[data-xref-ask][open]');
  ok(/C\.dwg/.test(await page.textContent('[data-xref-ask]')), 'the app names the file inside B and asks for it');
  await T.shot('1a-ask-nested');
  await choose(() => page.click('[data-xref-choose]'), file('C.dwg', C));
  await fit();
  ok((await shown())['B|C|Survey'] === 4, "C's lines show in A", JSON.stringify(await shown()));
  ok(sig(await tree()) === 'B:loaded,B|C:loaded', 'tree', sig(await tree()));
  await T.shot('1b-nested-shown');
  // the ribbon / menu button opens the panel
  const viaButton = await T.cc(() => { const b = document.querySelector('[data-cmd="XREFPANEL"]'); if (b) b.click(); return !!b; });
  await page.waitForTimeout(500);
  ok(viaButton && await page.locator('[data-xref-panel][open]').count() === 1, 'the Linked drawings button opens the panel');
  let r = await rows();
  ok(r.length === 2 && r[0][0] === 'B' && r[1][0] === 'C' && r[1][2] === 'loaded', 'the panel lists C under B', JSON.stringify(r));
  await T.shot('1c-panel-tree');
  await closePanel();

  console.log('== 2. B\'s link to C made an overlay');
  await openFile('B.dwg', B);
  await T.typeCmd('LINKS'); await page.waitForSelector('[data-xref-panel][open]');
  await page.click('[data-xref-panel] [data-xref-do="kind"]'); await page.waitForTimeout(300);
  r = await rows();
  ok(r[0][1] === 'Overlay' && /overlay/i.test(await page.textContent('[data-xref-panel] [data-xref-status]')), 'Make overlay says what it does', JSON.stringify(r));
  await closePanel();
  const B2 = await saved();
  await openFile('A.dwg', A);
  await T.typeCmd('XREF'); await page.waitForTimeout(150);
  await choose(() => T.typeCmd('R'), file('B.dwg', B2));
  await fit();
  const s2 = await shown();
  ok(sig(await tree()) === 'B:loaded' && !s2['B|C|Survey'] && s2['B|Base'] === 3 && await page.locator('[data-xref-ask]').count() === 0, 'C is gone from A, and not asked for', JSON.stringify([s2, sig(await tree())]));
  await T.shot('2a-overlay-not-in-A');
  await openFile('B.dwg', B2);
  ok(sig(await tree()) === 'C:unloaded:overlay', 'B opened again: C is its overlay', sig(await tree()));
  await T.typeCmd('XREF'); await page.waitForTimeout(150);
  await choose(() => T.typeCmd('R'), file('C.dwg', C));
  await fit();
  ok((await shown())['C|Survey'] === 4, 'and C still shows in B', JSON.stringify(await shown()));
  await T.shot('2b-overlay-shows-in-B');

  console.log('== 3. A links B, B links A');
  const Bc = await make('Base', 3, 60, [['A', 'A.dwg']]);
  await openFile('A.dwg', A);
  await T.typeCmd('XREF'); await page.waitForTimeout(150);
  await choose(() => T.typeCmd('R'), file('B.dwg', Bc));
  await fit();
  const h3 = await T.history();
  ok(/circle: A\.dwg → B\.dwg → A\.dwg/.test(h3), 'the message names A and B in order', h3.slice(-300));
  const s3 = await shown();
  ok(sig(await tree()) === 'B:loaded,B|A:circle' && s3['B|Base'] === 3 && s3.Own === 2, 'A opens with B shown once', JSON.stringify([s3, sig(await tree())]));
  await T.shot('3-circle');

  console.log('== Reload from the panel');
  await openFile('A.dwg', A);
  await T.typeCmd('LINKS'); await page.waitForSelector('[data-xref-panel][open]');
  await choose(() => page.click('[data-xref-panel] [data-xref-do="reload"]'), file('B.dwg', B));
  await page.waitForSelector('[data-xref-ask][open]');
  await choose(() => page.click('[data-xref-choose]'), file('C.dwg', C));
  ok((await rows()).map((x) => x[0] + ' ' + x[2]).join() === 'B loaded,C loaded' && /Reloaded B/.test(await page.textContent('[data-xref-panel] [data-xref-status]')), 'Reload in the panel loads B and, asked for, C', JSON.stringify(await rows()));
  await closePanel();
  await T.cc(() => window.cadcraft.doc.undo());
  ok(sig(await tree()) === 'B:unloaded', 'one undo takes the reload back', sig(await tree()));

  console.log('== XATTACH asks the kind; Enter attaches');
  await openFile('E.dwg', await make('Own', 2, 0));
  await choose(() => T.typeCmd('XATTACH'), file('C.dwg', C));
  const ask = await T.history() + await T.prompt();
  ok(/Kind \[Attach\/Overlay\] <Attach>/.test(ask), 'Kind [Attach/Overlay] <Attach>', ask.slice(-200));
  await T.typeCmd('O'); await T.typeCmd('0,0'); await page.waitForTimeout(400);
  ok(sig(await tree()) === 'C:loaded:overlay', 'attached as an overlay', sig(await tree()));
  await T.typeCmd('XREF'); await T.typeCmd('K'); await page.waitForTimeout(200);
  ok(/Kind \[Attach\/Overlay\] <Overlay>/.test(await T.history() + await T.prompt()), 'XREF Kind shows the current one');
  await T.key('Enter'); await page.waitForTimeout(300);
  ok(sig(await tree()) === 'C:loaded:overlay', 'Enter keeps an overlay', sig(await tree()));
  await T.typeCmd('XREF'); await T.typeCmd('K'); await T.typeCmd('A'); await page.waitForTimeout(300);
  ok(sig(await tree()) === 'C:loaded', 'XREF Kind: attach', sig(await tree()));
  await choose(() => T.typeCmd('XATTACH'), file('P.dwg', await make('P', 2, 40)));
  await T.key('Enter'); await T.typeCmd('0,0'); await page.waitForTimeout(400);
  ok(sig(await tree()) === 'C:loaded,P:loaded', 'Enter at Kind attaches', sig(await tree()));

  console.log('== 4. three links not found, Find in a folder');
  const moved = await make('Own', 2, 0, [['P', 'X:\\old\\P.dwg'], ['Q', 'X:\\old\\Q.dwg', true], ['R', 'X:\\old\\R.dwg']]);
  const files = { 'P.dwg': await make('P', 2, 40), 'sub/Q.dwg': await make('Q', 3, 90), 'sub/deep/R.dwg': await make('R', 4, 150) };
  await T.cc(async (files) => {
    const rootDir = await navigator.storage.getDirectory();
    await rootDir.removeEntry('Project', { recursive: true }).catch(() => {});
    const project = await rootDir.getDirectoryHandle('Project', { create: true });
    for (const [p, bytes] of Object.entries(files)) {
      const parts = p.split('/'); let d = project;
      for (const s of parts.slice(0, -1)) d = await d.getDirectoryHandle(s, { create: true });
      const w = await (await d.getFileHandle(parts.at(-1), { create: true })).createWritable(); await w.write(new Uint8Array(bytes)); await w.close();
    }
    window.__realPicker = window.showDirectoryPicker;
    window.showDirectoryPicker = async () => project;
  }, Object.fromEntries(Object.entries(files).map(([k, v]) => [k, [...v]])));
  await openFile('Moved.dwg', moved);
  await T.typeCmd('LINKS'); await page.waitForSelector('[data-xref-panel][open]');
  r = await rows();
  ok(r.length === 3 && r.every((x) => x[2] === 'not loaded' && x[5].startsWith('X:\\old\\')), 'three links not loaded', JSON.stringify(r));
  await T.shot('4a-panel-not-found');
  await page.click('[data-xref-panel] [data-xref-do="find"]'); await page.waitForTimeout(1500);
  const st = await page.textContent('[data-xref-panel] [data-xref-status]');
  ok(/3 of 3/.test(st), 'says how many were repaired', st);
  r = await rows();
  ok(r.map((x) => x[2] + ' ' + x[5]).join('|') === 'loaded .\\P.dwg|loaded .\\sub\\Q.dwg|loaded .\\sub\\deep\\R.dwg', 'all three loaded, paths changed', JSON.stringify(r));
  await T.shot('4b-panel-repaired');
  await closePanel();
  await fit();
  const s4 = await shown();
  ok(s4['P|P'] === 2 && s4['Q|Q'] === 3 && s4['R|R'] === 4, 'their objects show', JSON.stringify(s4));
  await T.shot('4c-drawing-repaired');

  console.log('== 5. save as DWG and DXF, reopen: paths and kinds are kept');
  for (const fmt of ['dwg', 'dxf']) {
    const bytes = Buffer.from(await T.cc(async (fmt) => {
      const A = '/assets/apps/cadcraft/dev/';
      return fmt === 'dwg' ? [...(await import(A + 'dwg-save.js')).saveDwg(window.cadcraft.doc, { version: '2018' }).bytes] : [...new TextEncoder().encode((await import(A + 'dxf2000.js')).writeDxf2000(window.cadcraft.doc).text)];
    }, fmt));
    await openFile('Reopened-' + fmt + '.' + fmt, bytes);
    const t = await tree();
    ok(sig(t) === 'P:unloaded,Q:unloaded:overlay,R:unloaded' && t.map((n) => n.path).join('|') === '.\\P.dwg|.\\sub\\Q.dwg|.\\sub\\deep\\R.dwg', fmt + ': new paths and kinds kept', JSON.stringify(t));
  }

  console.log('== no folder picker in the browser: choose several files');
  await T.cc(() => { window.showDirectoryPicker = undefined; });
  await openFile('Moved2.dwg', moved);
  await T.typeCmd('LINKS'); await page.waitForSelector('[data-xref-panel][open]');
  await choose(() => page.click('[data-xref-panel] [data-xref-do="find"]'), [file('P.dwg', files['P.dwg']), file('R.dwg', files['sub/deep/R.dwg'])]);
  const st2 = await page.textContent('[data-xref-panel] [data-xref-status]');
  r = await rows();
  ok(/2 of 3/.test(st2) && r[1][2] === 'file not found' && r[0][5] === '.\\P.dwg', '2 of 3 with two files; the other says file not found', st2 + JSON.stringify(r));
  await T.shot('6-two-of-three');
  // change path by typing, then detach and undo
  await page.click('[data-xref-panel] [data-xref-row="Q"]'); await page.click('[data-xref-panel] [data-xref-do="path"]'); await page.fill('[data-xref-panel] [data-xref-path]', 'refs\\Q.dwg'); await page.click('[data-xref-panel] [data-xref-do="setpath"]'); await page.waitForTimeout(300);
  r = await rows();
  ok(r[1][5] === 'refs\\Q.dwg', 'Change path', JSON.stringify(r[1]));
  await page.click('[data-xref-panel] [data-xref-do="detach"]'); await page.waitForTimeout(300);
  ok((await rows()).length === 2, 'Detach');
  await page.click('[data-xref-panel] [data-xref-row="P"]'); await page.click('[data-xref-panel] [data-xref-do="bind"]'); await page.waitForTimeout(300);
  ok((await rows()).length === 1, 'Bind');
  await closePanel();

  console.log('== MW.1160: Tree | List, sorting, not used, Detach all not used, the kept choice');
  {
    const folder = { 'B.dwg': B, 'C.dwg': C, 'P.dwg': await make('P', 2, 40), 'Q.dwg': await make('Q', 3, 90) };
    await T.cc(async (files) => {
      const rootDir = await navigator.storage.getDirectory();
      await rootDir.removeEntry('Flat', { recursive: true }).catch(() => {});
      const project = await rootDir.getDirectoryHandle('Flat', { create: true });
      for (const [p, bytes] of Object.entries(files)) { const w = await (await project.getFileHandle(p, { create: true })).createWritable(); await w.write(new Uint8Array(bytes)); await w.close(); }
      window.showDirectoryPicker = async () => project;
      window.showOpenFilePicker = undefined;
      localStorage.removeItem('cadcraft.xrefview');
    }, Object.fromEntries(Object.entries(folder).map(([k, v]) => [k, [...v]])));
    await openFile('M.dwg', await make('Own', 2, 0, [['Q', 'Q.dwg'], ['B', 'B.dwg'], ['P', 'P.dwg']]));
    const open = async () => { await T.typeCmd('XREFPANEL'); await page.waitForSelector('[data-xref-panel][open]'); await page.waitForTimeout(300); };
    await open();
    await page.click('[data-xref-panel] [data-xref-do="find"]'); await page.waitForTimeout(1500);
    const grid = () => page.$eval('[data-xref-panel] table', (t) => ({ head: [...t.tHead.rows[0].cells].filter((c) => c.dataset.xrefColend === undefined).map((c) => c.textContent.trim()), sort: [...t.tHead.rows[0].cells].filter((c) => c.hasAttribute('aria-sort')).map((c) => c.textContent.trim() + ':' + c.getAttribute('aria-sort')).join(), rows: [...t.tBodies[0].rows].map((r) => ({ name: r.dataset.xrefName, cells: [...r.cells].map((c) => c.textContent.trim()), indent: parseFloat(r.cells[0].style.paddingLeft) })) }));
    const pressed = () => page.$$eval('[data-xref-panel] [data-xref-view]', (b) => b.map((x) => x.dataset.xrefView + ':' + x.getAttribute('aria-pressed')).join());
    const names = (g) => g.rows.map((r) => r.name).join();
    const selected = () => page.$eval('[data-xref-panel] [data-xref-row][aria-pressed="true"]', (b) => b.dataset.xrefRow);
    const col = (g, label) => g.rows.map((r) => r.cells[g.head.indexOf(label)]);
    let g = await grid();
    ok(names(g) === 'B,B|C,P,Q' && await pressed() === 'tree:true,list:false' && !g.head.includes('Inside') && g.rows[1].indent > g.rows[0].indent && col(g, 'State').join() === 'loaded,loaded,loaded,loaded', 'Tree: as before, C under B', JSON.stringify(g));
    ok(!(await page.isVisible('[data-xref-panel] [data-xref-do="detachunused"]')), 'no Detach all not used while everything is used');
    await T.shot('7a-tree');
    await page.click('[data-xref-panel] [data-xref-row="B|C"]');
    await page.click('[data-xref-panel] [data-xref-view="list"]');
    g = await grid();
    ok(await pressed() === 'tree:false,list:true' && g.head[1] === 'Inside' && col(g, 'Inside').join() === ',B,,' && g.rows.every((r) => r.indent === g.rows[0].indent) && g.sort === 'Name:ascending', 'List: flat, the Inside column', JSON.stringify(g));
    ok(g.head.includes('Changed since loaded') && g.head.includes('Who has it open'), 'the watch and lock columns show in the list');
    ok(await selected() === 'B|C' && await page.isDisabled('[data-xref-panel] [data-xref-do="detach"]') && !(await page.isDisabled('[data-xref-panel] [data-xref-do="reload"]')), 'the selection stays, with the nested row\'s rules', await selected());
    await T.shot('7b-list');
    await page.click('[data-xref-panel] [data-xref-sort="name"]'); g = await grid();
    ok(names(g) === 'Q,P,B|C,B' && g.sort === 'Name:descending' && await selected() === 'B|C', 'a second click turns the order; the selection stays', names(g) + ' ' + g.sort);
    await page.click('[data-xref-panel] [data-xref-sort="inside"]'); g = await grid();
    ok(names(g) === 'B,P,Q,B|C' && g.sort === 'Inside:ascending', 'sorted by Inside', names(g) + ' ' + g.sort);
    await page.click('[data-xref-panel] [data-xref-view="tree"]'); g = await grid();
    ok(names(g) === 'B,B|C,P,Q' && !g.sort && await selected() === 'B|C', 'Tree ignores the sort', names(g));
    await page.click('[data-xref-panel] [data-xref-view="list"]');
    await page.click('[data-xref-panel] [data-xref-row="P"]'); await page.click('[data-xref-panel] [data-xref-do="kind"]'); await page.waitForTimeout(300); g = await grid();
    ok(col(g, 'Kind')[names(g).split(',').indexOf('P')] === 'Overlay', 'Make overlay works on the row picked in the list');
    await closePanel(); await fit();

    console.log('== every reference of B erased, then inserted again');
    await T.clickAt(150, 68); await T.key('Delete'); await page.waitForTimeout(400);
    await open();
    await page.click('[data-xref-panel] [data-xref-sort="state"]'); g = await grid();
    ok(g.rows[0].name === 'B' && col(g, 'State')[0] === 'not used' && g.sort === 'State:ascending' && await page.isVisible('[data-xref-panel] [data-xref-do="detachunused"]'), 'B reads not used, first by State; Detach all not used shows', JSON.stringify(g));
    await T.shot('8a-not-used-list');
    await page.click('[data-xref-panel] [data-xref-view="tree"]'); g = await grid();
    ok(names(g) === 'B,B|C,P,Q' && col(g, 'State').join() === 'not used,loaded,loaded,loaded', 'the same in Tree, C still under B', JSON.stringify(g));
    await T.shot('8b-not-used-tree');
    await closePanel();
    await T.typeCmd('INSERT'); await T.typeCmd('B'); await T.typeCmd('0,0'); await T.key('Enter'); await T.key('Enter'); await page.waitForTimeout(500);
    await T.key('Escape');
    await open(); g = await grid();
    ok(col(g, 'State')[0] === 'loaded', 'inserted again: Loaded', JSON.stringify(g));
    await closePanel();

    console.log('== B reloaded from a file that no longer draws C');
    await open();
    await page.click('[data-xref-panel] [data-xref-row="B"]');
    await choose(() => page.click('[data-xref-panel] [data-xref-do="reload"]'), file('B.dwg', await make('Base', 3, 60, [['C', 'C.dwg', false, true]])));
    if (await page.locator('[data-xref-ask][open]').count()) await choose(() => page.click('[data-xref-choose]'), file('C.dwg', C));
    g = await grid();
    ok(names(g) === 'B,B|C,P,Q' && col(g, 'State')[1] === 'not used' && col(g, 'State')[0] === 'loaded', 'the nested row reads not used', JSON.stringify(g));
    ok(!(await page.isVisible('[data-xref-panel] [data-xref-do="detachunused"]')), 'a nested one alone offers no Detach all not used');
    await T.shot('9-nested-not-used');
    await closePanel(); await fit();

    console.log('== Detach all not used, and undo');
    await T.clickAt(150, 68); await T.key('Delete'); await page.waitForTimeout(300);
    await T.clickAt(150, 98); await T.key('Delete'); await page.waitForTimeout(300);
    await open(); await page.click('[data-xref-panel] [data-xref-view="list"]');
    await page.click('[data-xref-panel] [data-xref-do="detachunused"]');
    await page.waitForSelector('[data-xref-unused-ask][open]');
    const asked = await page.$$eval('[data-xref-unused-ask] li', (l) => l.map((x) => x.textContent).join());
    ok(asked === 'B,Q', 'asks once with the names', asked);
    await T.shot('10a-ask');
    await page.click('[data-xref-no]'); await page.waitForTimeout(300);
    ok((await grid()).rows.length === 4, 'Keep them changes nothing');
    await page.click('[data-xref-panel] [data-xref-do="detachunused"]'); await page.click('[data-xref-yes]'); await page.waitForTimeout(400);
    g = await grid();
    ok(names(g) === 'P' && !(await page.isVisible('[data-xref-panel] [data-xref-do="detachunused"]')), 'B (with C) and Q are gone', names(g));
    await T.shot('10b-detached');
    await closePanel();
    await page.keyboard.press('Control+z'); await page.waitForTimeout(500);
    await open(); g = await grid();
    ok(g.rows.map((r) => r.name).sort().join() === 'B,B|C,P,Q', 'one Ctrl+Z brings them back', names(g));
    await page.click('[data-xref-panel] [data-xref-row="Q"]'); await page.click('[data-xref-panel] [data-xref-do="detach"]'); await page.waitForTimeout(400);
    ok((await grid()).rows.length === 3, 'Detach works on a single not used row');
    await page.click('[data-xref-panel] [data-xref-sort="refs"]'); await page.click('[data-xref-panel] [data-xref-sort="refs"]');
    const before = await grid();
    await closePanel();

    console.log('== the choice is kept over a reload');
    await page.reload({ waitUntil: 'load' });
    await page.waitForFunction(() => !!window.cadcraft && !!window.cadcraft.commands); await page.waitForTimeout(1000);
    await page.evaluate(() => document.querySelectorAll('dialog[open]').forEach((d) => d.close()));
    await open();
    g = await grid();
    ok(await pressed() === 'tree:false,list:true' && g.sort === 'References:descending' && before.sort === g.sort, 'List and the sort are kept', await pressed() + ' ' + g.sort);
    await closePanel();
  }
  console.log('== MW.1440: the side panel section, then the columns');
  {
    const U = await H.open({});
    const p = U.page;
    await U.ctx.addInitScript(() => localStorage.removeItem('cc-autofocus'));   // the folds on, so the section starts closed
    const ready = async () => { await p.waitForFunction(() => !!window.cadcraft && !!window.cadcraft.commands); await p.waitForTimeout(1200); await p.evaluate(() => { document.querySelectorAll('dialog[open]').forEach((d) => d.close()); window.showOpenFilePicker = undefined; }); };
    const reload = async () => { await p.reload({ waitUntil: 'load' }); await ready(); };
    await p.evaluate(() => { localStorage.removeItem('cadcraft.xrefview'); for (const k of ['cc-autofocus-state', 'cc-autofocus-lock']) localStorage.removeItem(k); });
    await reload();
    const openIn = async (name, bytes) => { const [fc] = await Promise.all([p.waitForEvent('filechooser', { timeout: 15000 }), U.typeCmd('OPEN')]); await fc.setFiles([file(name, bytes)]); await p.waitForFunction((n) => window.cadcraft.doc.meta.source === n, name); await p.waitForTimeout(700); await p.evaluate(() => window.cadcraft.host.zoomWindow({ x: -40, y: -40 }, { x: 360, y: 260 })); await p.waitForTimeout(300); };
    const pick = async (trigger, files) => { const [fc] = await Promise.all([p.waitForEvent('filechooser', { timeout: 15000 }), trigger()]); await fc.setFiles(files); await p.waitForTimeout(900); };
    const folder = { 'B.dwg': B, 'C.dwg': C, 'P.dwg': await make('P', 2, 40) };
    const useFolder = () => p.evaluate(async (files) => {
      const rootDir = await navigator.storage.getDirectory();
      await rootDir.removeEntry('Dock', { recursive: true }).catch(() => {});
      const project = await rootDir.getDirectoryHandle('Dock', { create: true });
      for (const [n, bytes] of Object.entries(files)) { const w = await (await project.getFileHandle(n, { create: true })).createWritable(); await w.write(new Uint8Array(bytes)); await w.close(); }
      window.showDirectoryPicker = async () => project;
    }, Object.fromEntries(Object.entries(folder).map(([k, v]) => [k, [...v]])));
    const D = '[data-xref-sec]', W = 'dialog[data-xref-panel]';
    const head = () => p.getAttribute(D + ' .cc-sec-head', 'data-af');
    const state = (where) => p.evaluate((where) => {
      const r = document.querySelector(where); const tb = r?.querySelector('table'); if (!tb) return null;
      const cols = [...tb.tHead.rows[0].cells].map((c) => c.dataset.xrefCol).filter(Boolean);
      return { cols, sort: [...tb.tHead.rows[0].cells].filter((c) => c.hasAttribute('aria-sort')).map((c) => c.dataset.xrefCol + ':' + c.getAttribute('aria-sort')).join(),
        view: r.querySelector('[data-xref-view][aria-pressed="true"]')?.dataset.xrefView, sel: r.querySelector('[data-xref-row][aria-pressed="true"]')?.dataset.xrefRow,
        rows: [...tb.tBodies[0].rows].map((x) => ({ name: x.dataset.xrefName, state: x.dataset.xrefState, unused: x.dataset.xrefUnused !== undefined, sub: x.querySelector('[data-xref-sub]')?.textContent || '' })) };
    }, where);
    ok(await head() === 'closed' && await p.locator('[data-xref-body="dock"]').count() === 0, 'the section starts closed and builds nothing', await head());
    await p.click(D + ' .cc-sec-head h2'); await p.waitForTimeout(500);
    ok(/links no other drawings/.test(await p.textContent(D + ' [data-xref-empty]')) && await p.isVisible(D + ' [data-xref-empty] [data-xref-do="attach"]') && !(await p.isVisible(D + ' table')), 'nothing linked: says so and offers Attach', await p.textContent(D));
    await U.shot('11a-dock-empty');
    await useFolder();
    await openIn('M.dwg', await make('Own', 2, 0, [['B', 'B.dwg'], ['P', 'P.dwg']]));
    if (await head() === 'closed') { await p.click(D + ' .cc-sec-head h2'); await p.waitForTimeout(400); }
    await p.click(D + ' [data-xref-do="find"]'); await p.waitForTimeout(1800);
    let s = await state(D);
    ok(s.rows.map((r) => r.name + ':' + r.state).join() === 'B:loaded,B|C:loaded,P:loaded', 'two links, one nested: the tree is in the section', JSON.stringify(s));
    ok(!s.cols.includes('path') && !s.cols.includes('found') && !s.cols.includes('watch') && s.cols.includes('state') && /loaded · \.\\B\.dwg/.test(s.rows[0].sub), 'narrow: Path, Found and Watch hidden; state and path under the name', JSON.stringify(s));
    const subW = await p.$$eval(D + ' [data-xref-sub]', (x) => x.map((e) => [e.getBoundingClientRect().width, e.getBoundingClientRect().height]));
    ok(subW.length === 3 && subW.every(([w, h]) => w >= 110 && h < 60), 'the second line reads across, not down', JSON.stringify(subW));
    await p.locator(D).scrollIntoViewIfNeeded(); await p.locator(D).screenshot({ path: H.SHOTS + '/11b-section.png' });
    await U.shot('11b-dock-tree');
    const count = () => p.evaluate(() => window.cadcraft.doc.model.size);
    const n0 = await count();
    await U.typeCmd('LINE'); await U.typeCmd('0,-20'); await U.typeCmd('100,-20'); await U.key('Enter'); await p.waitForTimeout(300);
    ok(await count() === n0 + 1, 'a line is drawn with the section open', n0 + ' ' + await count());
    await p.evaluate(() => window.cadcraft.host.setSelection(new Set()));
    await U.clickAt(150, 48); await U.key('Delete'); await p.waitForTimeout(500);
    s = await state(D);
    ok(s.rows.find((r) => r.name === 'P')?.unused && /not used/.test(s.rows.find((r) => r.name === 'P').sub), 'P\'s insert erased: its row reads not used by itself', JSON.stringify(s));
    await U.shot('11c-dock-not-used');
    await p.keyboard.press('Control+z'); await p.waitForTimeout(500);
    ok(!(await state(D)).rows.find((r) => r.name === 'P').unused, 'Undo: used again');
    await p.keyboard.press('Control+y'); await p.waitForTimeout(500);
    ok((await state(D)).rows.find((r) => r.name === 'P').unused, 'Redo: not used again');
    await U.typeCmd('LINE'); await p.click(D + ' [data-xref-row="B"]'); await p.click(D + ' [data-xref-do="bind"]'); await p.waitForTimeout(300);
    ok(/running command/.test(await p.textContent(D + ' [data-xref-status]')) && (await state(D)).rows.length === 3, 'while a command waits, a link change is refused with the reason', await p.textContent(D + ' [data-xref-status]'));
    await p.click('[data-cmd-input]'); await U.key('Escape'); await p.waitForTimeout(300);
    await pick(() => p.click(D + ' [data-xref-do="reload"]'), [file('B.dwg', B)]);
    if (await p.locator('[data-xref-ask][open]').count()) await pick(() => p.click('[data-xref-choose]'), [file('C.dwg', C)]);
    ok(/Reloaded B/.test(await p.textContent(D + ' [data-xref-status]')), 'Reload from the section', await p.textContent(D + ' [data-xref-status]'));
    await p.click(D + ' [data-xref-view="list"]');
    await p.click(D + ' [data-xref-sort="name"]');
    await p.click(D + ' [data-xref-row="B|C"]');
    const inDock = await state(D);
    ok(inDock.view === 'list' && inDock.sort === 'name:descending' && inDock.sel === 'B|C' && inDock.cols[1] === 'inside', 'List, sorted, a row picked in the section', JSON.stringify(inDock));
    await U.shot('12a-dock-list');
    await p.click(D + ' [data-xref-do="window"]'); await p.waitForSelector(W + '[open]'); await p.waitForTimeout(400);
    let w = await state(W);
    ok(w.view === 'list' && w.sort === 'name:descending' && w.sel === 'B|C' && w.cols.includes('path') && w.cols.includes('watch'), 'Open as a window keeps the row, view and sort; all columns there', JSON.stringify(w));
    await p.click(W + ' [data-xref-row="P"]');
    ok((await state(D)).sel === 'P', 'a pick in the window shows in the section');
    await U.shot('12b-window');
    await p.click(W + ' [data-xref-do="dock"]'); await p.waitForTimeout(500);
    ok(await p.locator(W).count() === 0 && (await state(D)).sel === 'P' && await head() !== 'closed', 'Dock closes the window and opens the section with the same row', await head());
    await p.click(D + ' .cc-sec-head h2'); await p.waitForTimeout(400);
    ok(await head() === 'closed' && await p.locator('[data-xref-body="dock"]').count() === 0, 'the section folds');
    await U.typeCmd('XREFPANEL'); await p.waitForTimeout(600);
    ok(await p.locator(W).count() === 0 && await head() === 'open' && await p.locator('[data-xref-body="dock"]').count() === 1, 'XREFPANEL goes to the place last used (the section)', await head());
    await reload();
    ok(await head() === 'open' && (await state(D))?.view === 'list', 'after a page reload the section is open again in List', await head());
    await U.shot('12c-after-reload');

    console.log('== MW.1440: columns');
    await useFolder();
    await openIn('M2.dwg', await make('Own', 2, 0, [['B', 'B.dwg'], ['P', 'P.dwg']]));
    await p.click(D + ' [data-xref-do="find"]'); await p.waitForTimeout(1800);
    const openWin = async () => { await p.click(D + ' [data-xref-do="window"]'); await p.waitForSelector(W + '[open]'); await p.waitForTimeout(500); };
    const shut = async () => { await p.click(W + ' [data-xref-do="close"]'); await p.waitForTimeout(250); };
    const width = (k, where = W) => p.evaluate(([where, k]) => document.querySelector(where + ' th[data-xref-col="' + k + '"]')?.getBoundingClientRect().width, [where, k]);
    const drag = async (k, dx, where = W) => { const g = p.locator(where + ' [data-xref-grip="' + k + '"]'); await g.scrollIntoViewIfNeeded(); const b = await g.boundingBox(); await p.mouse.move(b.x + b.width / 2, b.y + b.height / 2); await p.mouse.down(); await p.mouse.move(b.x + b.width / 2 + dx / 2, b.y + b.height / 2); await p.mouse.move(b.x + b.width / 2 + dx, b.y + b.height / 2); await p.mouse.up(); await p.waitForTimeout(300); };
    await openWin();
    const sort0 = (await state(W)).sort, p0 = await width('path'), r0 = await width('refs');
    await drag('path', 120);
    const p1 = await width('path');
    ok(Math.abs(p1 - p0 - 120) < 3 && Math.abs(await width('refs') - r0) < 3, 'drag widens Path and leaves the others', [p0, p1, r0, await width('refs')].join(' '));
    ok((await state(W)).sort === sort0, 'a drag does not sort');
    await U.shot('13a-path-wide');
    await shut(); await openWin();
    ok(Math.abs(await width('path') - p1) < 3, 'the width holds after closing and opening', String(await width('path')));
    await drag('path', -2000);
    ok(Math.abs(await width('path') - 48) < 2, 'not narrower than 3 rem', String(await width('path')));
    await p.dblclick(W + ' [data-xref-grip="path"]'); await p.waitForTimeout(300);
    const fitted = await width('path');
    const wraps = await p.evaluate((W) => { const t = document.querySelector(W + ' table'); const i = [...t.tHead.rows[0].cells].findIndex((c) => c.dataset.xrefCol === 'path'); return [...t.tBodies[0].rows].map((r) => r.cells[i].getBoundingClientRect().width > 0 && r.cells[i].scrollWidth <= r.cells[i].clientWidth + 1).every(Boolean); }, W);
    ok(fitted > 48 && fitted < p1 && wraps && (await state(W)).sort === sort0, 'double click fits the content, no sort', fitted + ' ' + wraps);
    await drag('path', 90); const p2 = await width('path');
    await p.focus(W + ' [data-xref-sort="name"]');
    const k0 = await width('name');
    await p.keyboard.press('Alt+ArrowRight'); await p.waitForTimeout(200);
    const k1 = await width('name');
    await p.keyboard.press('Alt+ArrowLeft'); await p.keyboard.press('Alt+ArrowLeft'); await p.waitForTimeout(200);
    ok(Math.abs(k1 - k0 - 16) < 2 && Math.abs(await width('name') - (k0 - 16)) < 2, 'Alt+Right and Alt+Left change the width by 1 rem', [k0, k1, await width('name')].join(' '));
    await p.keyboard.press('Enter'); await p.waitForTimeout(300);
    ok((await state(W)).sort === 'name:ascending', 'sorting by the heading still works, aria-sort right', (await state(W)).sort);
    await p.click(W + ' [data-xref-colmenu]');
    ok(await p.isVisible(W + ' [data-xref-col-menu]') && await p.isDisabled(W + ' [data-xref-col-tick="name"]'), 'the columns menu; Name cannot be hidden');
    await p.click(W + ' [data-xref-col-tick="lock"]'); await p.waitForTimeout(200);
    await U.shot('13b-menu');
    await p.keyboard.press('Escape'); await p.waitForTimeout(200);
    ok(await p.locator(W + '[open]').count() === 1 && await p.locator('[data-xref-col-menu]').count() === 0 && !(await state(W)).cols.includes('lock'), 'Lock hidden; Escape shuts the menu, not the window', JSON.stringify(await state(W)));
    ok((await state(D)).cols.includes('lock'), 'gone in the window only');
    await p.click(W + ' th[data-xref-col="kind"]', { button: 'right' });
    ok(await p.locator(W + ' [data-xref-col-menu]').count() === 1, 'right click on the headings opens the menu');
    await p.keyboard.press('Escape');
    await p.focus(W + ' [data-xref-sort="name"]'); await p.keyboard.press('Shift+F10'); await p.waitForTimeout(200);
    ok(await p.locator(W + ' [data-xref-col-menu]').count() === 1, 'the menu key opens it');
    await p.keyboard.press('Escape');
    await shut();
    await reload(); await useFolder();
    await openIn('M3.dwg', await make('Own', 2, 0, [['B', 'B.dwg'], ['P', 'P.dwg']]));
    await p.click(D + ' [data-xref-do="find"]'); await p.waitForTimeout(1800);
    await openWin();
    ok(Math.abs(await width('path') - p2) < 3 && !(await state(W)).cols.includes('lock'), 'width and hidden column kept over a page reload', await width('path') + ' ' + p2);
    await p.click(W + ' [data-xref-colmenu]'); await p.click(W + ' [data-xref-col-reset]'); await p.waitForTimeout(300);
    ok((await state(W)).cols.includes('lock') && await p.evaluate((W) => document.querySelector(W + ' table').style.tableLayout === '', W), 'Reset columns brings all back', JSON.stringify(await state(W)));
    await shut();
    await p.click(D + ' [data-xref-view="tree"]');
    const d0 = await width('kind', D);
    await drag('kind', 40, D);
    ok(Math.abs(await width('kind', D) - d0 - 40) < 3, 'the section\'s columns widen too', d0 + ' ' + await width('kind', D));
    await p.focus(D + ' th[data-xref-col="kind"]'); const d1 = await width('kind', D);
    await p.keyboard.press('Alt+ArrowRight'); await p.waitForTimeout(200);
    ok(Math.abs(await width('kind', D) - d1 - 16) < 2 && p.url().includes('/lab/cadcraft'), 'keyboard alone widens a column in Tree', d1 + ' ' + await width('kind', D));
    await p.click(D + ' [data-xref-colmenu]'); await p.click(D + ' [data-xref-col-tick="path"]'); await p.waitForTimeout(200); await p.keyboard.press('Escape');
    ok((await state(D)).cols.includes('path'), 'a ticked column shows in the narrow section');
    await U.shot('13c-dock-columns');
    await openWin();
    await p.evaluate(() => { document.querySelector('[data-xref-sec]').closest('aside').style.display = 'none'; });
    await p.waitForTimeout(300);
    await p.click(W + ' [data-xref-do="dock"]'); await p.waitForTimeout(500);
    ok(/side panel is closed/.test(await U.history()), 'Dock with the side panel closed says so');
    await U.typeCmd('XREFPANEL'); await p.waitForTimeout(600);
    ok(await p.locator(W + '[open]').count() === 1, 'XREFPANEL still opens something');
    await U.ctx.close();
  }
  await T.ctx.close();
} catch (e) { console.log('  FAIL threw: ' + (e.stack || e)); process.exitCode = 1; }
await H.done();
console.log('wall clock ' + ((Date.now() - t0) / 1000).toFixed(1) + ' s');
finish();
