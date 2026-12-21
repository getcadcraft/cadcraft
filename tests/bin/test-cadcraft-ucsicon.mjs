#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
// lane: node
/**
 * test-cadcraft-ucsicon.mjs — MW.1203: the UCS icon's place and hit test (ucsicon.js), a grip drag's result, the named-system
 * functions the UCS command and UCSMAN share (ucs.js), and the dialog's rows (ucsman-ui.js ucsRows). No browser.
 *   node bin/test-cadcraft-ucsicon.mjs [--build dev]
 */
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const bi = process.argv.indexOf('--build');
const DIR = path.join(ROOT, 'public_html/assets/apps/cadcraft', bi > 0 ? process.argv[bi + 1] : 'dev');
const imp = (f) => import(pathToFileURL(path.join(DIR, f)).href);
let pass = 0, fail = 0;
const ok = (c, m, x) => { if (c) pass++; else { fail++; console.log('FAIL ' + m + (x ? ' ' + x : '')); } };
const near = (a, b, e = 1e-9) => Math.abs(a - b) < e;

const I = await imp('ucsicon.js');
const U = await imp('ucs.js');
let rows = null;
try { rows = (await imp('ucsman-ui.js')).ucsRows; } catch (err) { console.log('note: ucsman-ui.js not loadable in Node: ' + String(err.message).slice(0, 100)); }

// a 800x600 pane; the world maps 1:1 with y up from the lower-left corner
const V = (tw = 0) => ({ w: 800, h: 600, tw, toScreen: (x, y) => ({ x, y: 600 - y }) });
const st = (o) => I.cleanIconState(o);

// state
ok(JSON.stringify(st(undefined)) === '{"on":true,"origin":false,"selectable":true}', 'default state: on, corner, selectable');
ok(st({ origin: 1, selectable: false }).origin === false && st({ selectable: false }).selectable === false, 'state is cleaned');

// place: corner
let pl = I.iconPlace(V(), null, st({}));
ok(!pl.atOrigin && pl.x === 18 && near(pl.y, 600 - 18, 1e-9), 'corner place', JSON.stringify(pl));
ok(near(pl.ux, 1) && near(pl.uy, 0) && near(pl.vx, 0) && near(pl.vy, -1), 'X right, Y up on screen');
// Origin on screen
pl = I.iconPlace(V(), { x: 300, y: 200, ang: 0 }, st({ origin: true }));
ok(pl.atOrigin && near(pl.x, 300) && near(pl.y, 400), 'origin place at the UCS origin', JSON.stringify(pl));
// turned to its X axis
pl = I.iconPlace(V(), { x: 300, y: 200, ang: Math.PI / 6 }, st({ origin: true }));
ok(pl.atOrigin && near(pl.ux, Math.cos(Math.PI / 6)) && near(pl.uy, -Math.sin(Math.PI / 6)), 'icon turned to the X axis');
// off screen and too near the edge: the corner
pl = I.iconPlace(V(), { x: 5000, y: 200, ang: 0 }, st({ origin: true }));
ok(!pl.atOrigin && pl.x === 18, 'origin off screen falls back to the corner');
pl = I.iconPlace(V(), { x: 790, y: 300, ang: 0 }, st({ origin: true }));
ok(!pl.atOrigin, 'origin too near the edge for the icon falls back to the corner');
pl = I.iconPlace(V(), { x: 300, y: 200, ang: 0 }, st({ origin: false }));
ok(!pl.atOrigin, 'Noorigin: always the corner');
pl = I.iconPlace(V(), { x: 300, y: 200, ang: 0 }, st({ origin: true }), { cube: true });
ok(!pl.atOrigin, 'with the cube showing, Origin places nothing new');
// world UCS with Origin: at the world origin when it fits
pl = I.iconPlace(V(), null, st({ origin: true }));
ok(!pl.atOrigin, 'world origin at the pane corner does not fit: corner');

// hit
const at = I.iconPlace(V(), { x: 300, y: 200, ang: 0 }, st({ origin: true }));   // (300,400)
const g = I.gripPoints(at);
ok(near(g.x.x, 334) && near(g.x.y, 400) && near(g.y.x, 300) && near(g.y.y, 366), 'grip points', JSON.stringify(g));
ok(I.iconHit({ x: 300, y: 400 }, at, { grips: true }) === 'origin', 'hit: origin grip');
ok(I.iconHit({ x: 334, y: 401 }, at, { grips: true }) === 'x', 'hit: X grip');
ok(I.iconHit({ x: 300, y: 367 }, at, { grips: true }) === 'y', 'hit: Y grip');
ok(I.iconHit({ x: 317, y: 400 }, at, { grips: true }) === 'body', 'hit: body');
ok(I.iconHit({ x: 334, y: 401 }, at, { grips: false }) === 'body', 'not selected: the grip spot is the body');
ok(I.iconHit({ x: 500, y: 100 }, at, { grips: true }) === null, 'hit: nothing');
ok(I.iconHit({ x: 334, y: 412 }, at, { grips: true }) === null && I.iconHit({ x: 334, y: 412 }, at, { grips: true, r: 14 }) === 'x', 'finger-sized grips take a wider hit');

// drag results
let u = I.dragUcs('origin', { x: 1, y: 2, ang: 0.5 }, { x: 10, y: 20 });
ok(u.x === 10 && u.y === 20 && u.ang === 0.5, 'origin grip keeps the angle');
u = I.dragUcs('x', { x: 1, y: 2, ang: 0.5 }, { x: 1, y: 12 });
ok(near(u.ang, Math.PI / 2) && u.x === 1, 'X grip points X at the pointer');
u = I.dragUcs('y', { x: 1, y: 2, ang: 0.5 }, { x: 1, y: 12 });
ok(near(u.ang, 0), 'Y grip points Y at the pointer (X turned back a right angle)', String(u.ang));
u = I.dragUcs('x', null, { x: 0, y: 5 });
ok(near(u.ang, Math.PI / 2), 'drag from the world');

// named functions
const doc = { ucs: null, ucsPrev: [], ucsNamed: [] };
doc.ucs = U.cleanUcs({ x: 5, y: 6, ang: 1 });
ok(U.saveNamed(doc, 'A').ok && doc.ucsNamed.length === 1 && doc.ucsNamed[0].x === 5, 'save the current under a name');
ok(U.saveNamed(doc, 'a').replaced === true && doc.ucsNamed.length === 1, 'saving a name again replaces (case-insensitive)');
ok(!U.saveNamed(doc, 'bad<name').ok && !U.saveNamed(doc, '').ok, 'the name rule refuses');
U.setUcs(doc, null);
ok(U.restoreNamed(doc, 'A') && doc.ucs.x === 5 && doc.ucsPrev[doc.ucsPrev.length - 1] === null, 'restore sets it current, Previous gets the old one');
ok(U.restoreNamed(doc, 'nope') === null, 'restore of an unknown name does nothing');
U.saveNamed(doc, 'B', { x: 1, y: 1, ang: 0 });
ok(U.renameNamed(doc, 'B', 'a').error === 'taken', 'rename to a taken name is refused');
ok(U.renameNamed(doc, 'B', 'C').ok && doc.ucsNamed[1].name === 'C', 'rename');
ok(U.renameNamed(doc, 'C', 'c').ok, 'a change of case alone is allowed');
ok(U.renameNamed(doc, 'zz', 'q').error === 'none' && U.renameNamed(doc, 'c', 'x:y').error === 'name', 'rename: unknown, bad name');
const before = doc.ucs;
ok(U.deleteNamed(doc, 'A') && doc.ucs === before && doc.ucs.x === 5 && doc.ucsNamed.length === 1, 'deleting the current one leaves it in force but unnamed');
ok(U.deleteNamed(doc, 'A') === false, 'delete of a missing one');

// the dialog's rows are the command's list
if (rows) {
  const d2 = { ucs: null, ucsPrev: [], ucsNamed: [] };
  let r = rows(d2);
  ok(r.length === 1 && r[0].kind === 'world' && r[0].current, 'rows: only World, current');
  U.setUcs(d2, { x: 2, y: 3, ang: 0.3 });
  U.saveNamed(d2, 'Base');
  r = rows(d2);
  ok(r.map((x) => x.key).join() === '#world,#prev,Base' && r[2].current && !r[0].current, 'rows: World, Previous, Base (current)', JSON.stringify(r.map((x) => x.key)));
  U.setUcs(d2, null, { remember: false }); d2.ucsPrev = [];
  ok(rows(d2).map((x) => x.key).join() === '#world,Base', 'rows: no Previous when there is none');
}

// saved systems survive the files (the dialog adds nothing to the file: the same doc.ucsNamed the UCS command fills)
try {
  const { Doc } = await imp('doc.js');
  const { readDxf, writeDxf } = await imp('dxf.js');
  const { saveDwg } = await imp('dwg-save.js');
  const { importDwg } = await imp('dwg-import.js');
  const { readDwg } = await imp('dwg/read.js');
  const dd = new Doc();
  U.setUcs(dd, { x: 12, y: 34, ang: 0.5 });
  U.saveNamed(dd, 'Site'); U.saveNamed(dd, 'Roof', { x: -5, y: 7, ang: 1.25 });
  const chk = (d, label) => {
    const a = d.ucsNamed.find((n) => n.name.toUpperCase() === 'SITE'), b = d.ucsNamed.find((n) => n.name.toUpperCase() === 'ROOF');
    ok(a && b && near(a.x, 12, 1e-6) && near(a.y, 34, 1e-6) && near(a.ang, 0.5, 1e-6) && near(b.x, -5, 1e-6) && near(b.ang, 1.25, 1e-6), label + ': the saved systems come back', JSON.stringify(d.ucsNamed));
  };
  const d1 = new Doc(); d1.load(readDxf(writeDxf(dd).text)); chk(d1, 'DXF');
  const d2 = new Doc(); d2.load(importDwg(readDwg(saveDwg(dd).bytes), { versionTag: 'AC1015' })); chk(d2, 'DWG');
} catch (err) { ok(false, 'file round trip ran', String(err.stack || err).slice(0, 300)); }
console.log('\n' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
