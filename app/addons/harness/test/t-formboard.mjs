/* SPDX-License-Identifier: Apache-2.0 */
// Part of test.mjs (0.12 EC.3): the full-size formboard. The engine against hand-worked layouts (closed forms), then HFORM in CadCraft through
// CadCraft's own loader on the same small schematic the other parts use.
const { ok, section, near, mine, APP } = globalThis.__hnTest;
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const R = await mine('lib/route.js');
const F = await mine('lib/formboard.js');

section('Formboard: every segment at its true length');
{
  // drawn 100 and 50 long, typed 300 and 400: the board uses the typed lengths and the drawn directions
  const g = R.harnessGraph({ k: 1, nodes: [{ id: 'N1', x: 0, y: 0 }, { id: 'N2', x: 100, y: 0 }, { id: 'N3', x: 100, y: 50 }], segs: [{ id: 'S1', a: 'N1', b: 'N2', len: 300 }, { id: 'S2', a: 'N2', b: 'N3', len: 400 }] });
  const L = F.layoutTrue(g, 1);
  ok(near(L.pos.get('N2').x, 300) && near(L.pos.get('N2').y, 0) && near(L.pos.get('N3').x, 300) && near(L.pos.get('N3').y, 400) && L.loops.length === 0, 'typed lengths 300 and 400 along the drawn directions: N2 (300, 0), N3 (300, 400)');
  // a drawing in units of half a millimetre (k = 2 units per mm): 200 units drawn = 100 mm
  const g2 = R.harnessGraph({ k: 2, nodes: [{ id: 'A', x: 40, y: 20 }, { id: 'B', x: 240, y: 20 }], segs: [{ id: 'S1', a: 'A', b: 'B', len: null }] });
  const L2 = F.layoutTrue(g2, 2);
  ok(near(L2.pos.get('A').x, 20) && near(L2.pos.get('A').y, 10) && near(L2.pos.get('B').x, 120), 'drawing units are turned into millimetres (k = 2): 200 units is 100 mm');
  // a 3-4-5 triangle whose third side is typed 600: it closes a loop, laid 500 apart
  const g3 = R.harnessGraph({ k: 1, nodes: [{ id: 'N1', x: 0, y: 0 }, { id: 'N2', x: 300, y: 0 }, { id: 'N3', x: 300, y: 400 }], segs: [{ id: 'S1', a: 'N1', b: 'N2' }, { id: 'S2', a: 'N2', b: 'N3' }, { id: 'S3', a: 'N3', b: 'N1', len: 600 }] });
  const fb3 = F.formboard({ graph: g3 });
  // breadth first from N1: S1 and S3 are laid out (S3 at its typed 600 along its drawn direction), S2 closes the loop
  const lp = fb3.warnings.find((w) => w.code === 'loop');
  const n3 = fb3.pos.get('N3');
  ok(fb3.loops.length === 1 && lp && lp.seg === 'S2' && near(Math.hypot(n3.x, n3.y), 600, 1e-9) && near(lp.len, 400) && near(lp.laid, Math.hypot(n3.x - 300, n3.y), 0.06), 'a loop: the closing segment is reported with its length and the distance its ends lie apart', JSON.stringify(fb3.warnings));
  // two branches that cross after straightening
  const g4 = R.harnessGraph({ k: 1, nodes: [{ id: 'N1', x: 0, y: 0 }, { id: 'N2', x: 100, y: 0 }, { id: 'N3', x: 200, y: 0 }, { id: 'N4', x: 100, y: 100 }, { id: 'N5', x: 150, y: -50 }, { id: 'N6', x: 150, y: 50 }],
    segs: [{ id: 'S1', a: 'N1', b: 'N2' }, { id: 'S2', a: 'N2', b: 'N3' }, { id: 'S3', a: 'N2', b: 'N4' }, { id: 'S4', a: 'N4', b: 'N5', len: 300 }] });
  const fb4 = F.formboard({ graph: g4 });
  ok(fb4.warnings.some((w) => w.code === 'cross' && [w.seg, w.other].sort().join() === 'S2,S4'), 'segments that cross on the board are reported', JSON.stringify(fb4.warnings));
  ok(F.segmentsCross({ x: 0, y: 0 }, { x: 2, y: 2 }, { x: 0, y: 2 }, { x: 2, y: 0 }) && !F.segmentsCross({ x: 0, y: 0 }, { x: 1, y: 1 }, { x: 1, y: 1 }, { x: 2, y: 0 }) && !F.segmentsCross({ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 0, y: 1 }, { x: 1, y: 1 }), 'crossing test: a proper crossing yes; a shared end and parallels no');
}

section('Formboard: fixtures');
{
  // a T: trunk N1–N2 1000 mm, branches N2–N3 300 mm (up) and N2–N4 90 mm (right); bundle diameters 10, 6, 4
  const g = R.harnessGraph({ k: 1, nodes: [{ id: 'N1', x: 0, y: 0 }, { id: 'N2', x: 1000, y: 0 }, { id: 'N3', x: 1000, y: 300 }, { id: 'N4', x: 1090, y: 0 }], segs: [{ id: 'S1', a: 'N1', b: 'N2' }, { id: 'S2', a: 'N2', b: 'N3' }, { id: 'S3', a: 'N2', b: 'N4' }] });
  const usage = new Map([['S1', { n: 5, od: 10 }], ['S2', { n: 3, od: 6 }], ['S3', { n: 2, od: 4 }]]);
  const fb = F.formboard({ name: 'T', graph: g, usage, opts: { pegPitch: 200, forkOffset: 25, clear: 1, pegDia: 4 } });
  const sup = fb.fixtures.filter((f) => f.kind === 'support');
  const s1 = sup.filter((f) => f.ref === 'S1').map((f) => f.x).sort((a, b) => a - b);
  ok(s1.length === 4 && [200, 400, 600, 800].every((x, i) => near(s1[i], x)), '1000 mm at a 200 mm pitch: 4 supports, at 200, 400, 600 and 800', s1.join());
  ok(sup.filter((f) => f.ref === 'S2').length === 1 && near(sup.find((f) => f.ref === 'S2').y, 150) && sup.filter((f) => f.ref === 'S3').length === 0, '300 mm: one support in the middle; 90 mm: none');
  const forks = fb.fixtures.filter((f) => f.kind === 'fork');
  ok(forks.length === 3 && forks.every((f) => near(Math.hypot(f.x - 1000, f.y), 25)), 'the branch point gets a fork on each of its three segments, 25 mm out');
  const f1 = forks.find((f) => f.ref === 'N2/S1'), pegs = F.pegsOf(f1);
  ok(near(f1.gap, 10 + 2 * 1 + 4) && near(Math.abs(pegs[0].y - pegs[1].y), 16) && near(pegs[0].x, 975), 'a peg pair opens to the bundle diameter plus 1 mm each side (centres 16 mm apart for a 10 mm bundle and 4 mm pegs)');
  ok(fb.fixtures.filter((f) => f.kind === 'end').length === 3 && fb.counts.pegs === (4 + 1 + 3 + 3) * 2 && fb.counts.holder === 0, 'three loose ends get an end peg pair; 22 pegs in all', JSON.stringify(fb.counts));
  // a bend of 90 degrees gets a fork each side; a straight-through node none
  const gb = R.harnessGraph({ k: 1, nodes: [{ id: 'A', x: 0, y: 0 }, { id: 'B', x: 100, y: 0 }, { id: 'C', x: 200, y: 0 }, { id: 'D', x: 200, y: 100 }], segs: [{ id: 'S1', a: 'A', b: 'B' }, { id: 'S2', a: 'B', b: 'C' }, { id: 'S3', a: 'C', b: 'D' }] });
  const fbb = F.formboard({ graph: gb });
  ok(fbb.fixtures.filter((f) => f.kind === 'fork').map((f) => f.ref).sort().join() === 'C/S2,C/S3', 'a bend gets a fork each side; a node the bundle runs straight through gets none');
  // the drilling list: measured from the board's lower left corner (margin 60 below and left of the lowest, leftmost thing)
  const list = F.fixtureList(fb);
  const row = list.rows.find((r) => r[1] === 'S1' && near(Number(r[2]), 200 + 60));
  ok(list.rows.length === 22 && row && (near(Number(row[3]), 60 + 8) || near(Number(row[3]), 60 - 8)) && row[4] === '12', 'the drilling list gives every peg from the lower left corner, with the opening between the pegs', JSON.stringify(row));
  const ents = F.formboardEnts(fb, { title: 'formboard' });
  const inside = ents.every((e) => (e.type === 'line' ? Math.min(e.x1, e.x2) >= -1e-9 && Math.max(e.x1, e.x2) <= fb.board.w + 1e-9 && Math.min(e.y1, e.y2) >= -1e-9 && Math.max(e.y1, e.y2) <= fb.board.h + 1e-9 : e.type === 'circle' ? e.cx - e.r >= 0 && e.cx + e.r <= fb.board.w && e.cy - e.r >= 0 && e.cy + e.r <= fb.board.h : true));
  ok(inside && near(fb.board.w, 1090 + 120) && ents.filter((e) => e.type === 'circle' && e.layer === 'HN-FIXTURE').length === 22, 'the drawing: 22 peg circles, everything inside the board, which is the harness plus the margin', fb.board.w + ' × ' + fb.board.h);
  const trunk = ents.filter((e) => e.type === 'line' && e.layer === 'HN-FORMBOARD' && near(Math.abs(e.x2 - e.x1), 1000));
  ok(trunk.length === 2 && near(Math.abs(trunk[0].y1 - trunk[1].y1), 10), 'a bundle is drawn at its true width (the 10 mm trunk as two lines 10 mm apart)');
}

section('Formboard: connector faces and pin-out tables');
{
  const g = R.harnessGraph({ k: 1, nodes: [{ id: 'N1', x: 0, y: 0 }, { id: 'N2', x: 500, y: 0 }], segs: [{ id: 'S1', a: 'N1', b: 'N2' }] });
  const rows = [
    { key: 'a', id: 'W1', from: '-X1:1', to: '-X2:A', fromDev: '-X1', toDev: '-X2', color: 'RD', gauge: '1.5' },
    { key: 'b', id: 'W2', from: '-X1:3', to: '-X2:B', fromDev: '-X1', toDev: '-X2', color: 'BU', gauge: '1.5' },
    { key: 'c', id: 'W9', from: '-X1:2', to: '-K7:A1', fromDev: '-X1', toDev: '-K7', color: 'BK', gauge: '1' },   // not routed in this harness
  ];
  const routes = new Map([['a', { how: 'harness', harness: 'H' }], ['b', { how: 'harness', harness: 'H' }], ['c', { how: null }]]);
  const fb = F.formboard({ name: 'H1', id: 'H', graph: g, ends: { '-X1': 'N1', '-X2': 'N2' }, rows, routes, usage: new Map([['S1', { n: 2, od: 4.9 }]]), pins: new Map([['-X1', ['1', '2', '3', '4', '5', '6']]]) });
  const x1 = fb.connectors.find((c) => c.dev === '-X1'), x2 = fb.connectors.find((c) => c.dev === '-X2');
  ok(fb.connectors.length === 2 && x1.lines.map((l) => l.pin + '=' + l.wire).join() === '1=W1,3=W2' && x2.lines.map((l) => l.pin + '>' + l.to).join() === 'A>-X1:1,B>-X1:3', 'each connector lists its pins with the wire and the far end; a wire that is not in this harness is left out', JSON.stringify(x1.lines));
  ok(x1.cavities.length === 6 && x1.cavities.filter((c) => c.used).map((c) => c.pin).join() === '1,3' && x2.cavities.length === 2, 'the face shows every cavity of the device (6), the wired ones marked');
  ok(x1.x < 0 && x2.x > 500 && near(x1.y, 0), 'faces sit beyond their end of the harness, pointing away from it');
  ok(x1.table.x + x1.table.w <= x1.x - x1.w / 2 && x2.table.x >= x2.x + x2.w / 2, 'and the pin-out table beyond the face, clear of it');
  ok(fb.counts.holder === 2 && fb.fixtures.filter((f) => f.kind === 'end').length === 0, 'a node with a connector gets a holder instead of an end peg');
  const pin = F.pinoutList(fb);
  ok(pin.rows.length === 4 && pin.rows[0].join('|') === '-X1|N1|1|W1|RD|1.5|-X2:A', 'the pin-out list: device, node, pin, wire, colour, gauge, to', pin.rows[0].join('|'));
  const ents = F.formboardEnts(fb, { title: 'formboard', pin: 'Pin', wire: 'Wire', color: 'Colour', gauge: 'Gauge', to: 'To' });
  ok(ents.some((e) => e.type === 'text' && e.s === 'H1: formboard') && ents.some((e) => e.type === 'text' && e.s === '-X1') && ents.some((e) => e.type === 'text' && e.s === 'S1  500') && ents.some((e) => e.type === 'text' && e.s === '2 × Ø4.9'), 'the drawing names the board, the connectors, each segment with its length, and the wires and diameter of each bundle');
}

section('HFORM in CadCraft');
{
  const { setup } = await import(pathToFileURL(path.join(APP, 'addons/harness/test/harness.mjs')).href);
  const { build } = await import(pathToFileURL(path.join(APP, 'addons/harness/test/fixture.mjs')).href);
  const Cmd = await import(pathToFileURL(path.join(APP, 'commands.js')).href);
  const H = await setup();
  const { doc, log, type, started } = H;
  ok(Cmd.lookup('HFORM') && Cmd.commandRegistry.owner('HFORM') === 'harness' && !/^cmd\./.test(Cmd.commandList().find((c) => c.name === 'HFORM')?.help || 'cmd.'), 'HFORM is registered with help in words');
  await build(APP, doc);
  await type('HNUM');
  await type('HHARN', '', 'H1', '0,0', '300,0', '300,400', 'B', '300,0', '600,0', '');
  await type('HEND', '0,0', '-F1');
  H.eng.click({ x: 300, y: 400 }); await H.settle(); await type('-K1');
  H.eng.click({ x: 600, y: 0 }); await H.settle(); await type('-X1', '');
  await type('HROUTE');
  const before = doc.all().length, u = doc.undoStack.length;
  log.length = 0;
  await type('HFORM', '2000,0');
  const made = doc.all().slice(before);
  ok(log.some((l) => /^Formboard of H1: \d+ × \d+ mm at full size, 3 segments, \d+ pegs, 3 connector holders, 3 pin-out tables\.$/.test(l)), 'HFORM says what it drew', log.join(' | '));
  ok(made.length > 60 && doc.undoStack.length === u + 1 && made.every((e) => ['HN-FORMBOARD', 'HN-FIXTURE', 'HN-REPORT'].includes(e.layer)), 'one undo step; everything on the formboard, fixture and report layers', made.length + ' objects');
  ok(doc.layers.has('HN-FORMBOARD') && doc.layers.has('HN-FIXTURE'), 'the layers are made');
  const texts = made.filter((e) => e.type === 'text').map((e) => e.s);
  ok(texts.includes('H1: formboard') && texts.includes('-F1') && texts.includes('-K1') && texts.includes('-X1') && texts.includes('S2  400') && texts.some((s) => /^2 × Ø\d/.test(s)) && texts.includes('W001'), 'board title, the three connectors, segment S2 at 400 mm carrying two wires, and wire ids in the tables', texts.filter((s) => /×|S\d/.test(s)).join(' | '));
  const board = made.find((e) => e.type === 'poly' && e.layer === 'HN-FORMBOARD' && e.closed);
  ok(board && near(board.pts[0].x, 2000) && near(board.pts[0].y, 0), 'the board\'s lower left corner is where it was asked for');
  // true lengths: node N3 lies 400 mm above N2 on the board, whatever the margin
  const nodeC = made.filter((e) => e.type === 'circle' && e.layer === 'HN-FORMBOARD');
  const ys = nodeC.map((c) => c.cy).sort((a, b) => a - b), xs = nodeC.map((c) => c.cx).sort((a, b) => a - b);
  ok(nodeC.length === 4 && near(ys[3] - ys[0], 400) && near(xs[3] - xs[0], 600), 'the four nodes span 600 × 400 mm at full size');
  doc.undo();
  ok(doc.all().length === before, 'undo takes the whole board away');
  const ex = started.exporters().find((x) => x.id.endsWith('harness-formboard'));
  const csv = String(await ex.write(doc)).replace(/^﻿/, '');
  ok(/H1: Formboard fixtures/.test(csv) && /Support peg,S\d,\d/.test(csv) && /H1: Pin-out tables/.test(csv) && /W001/.test(csv) && !/fb\.|col\./.test(csv), 'the export has the drilling list and the pin-out tables in words', csv.slice(0, 200));
  await started.loader.setEnabled('harness', false);
}
