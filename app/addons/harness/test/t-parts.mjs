/* SPDX-License-Identifier: Apache-2.0 */
// Part of test.mjs: "each wire as its own part": part numbers for wires, cables and harnesses, kept in the drawing; off = the lists as before.
const { ok, section, APP, mine } = globalThis.__hnTest;
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const P = await mine('lib/parts.js');
const { setup } = await mine('test/harness.mjs');
const { build } = await mine('test/fixture.mjs');

section('Each wire as its own part: patterns, numbers, lists, cables, harnesses');
ok(P.formatPn('W-{n}', 7) === 'W-7' && P.formatPn('A{n:03}', 7) === 'A007', 'patterns');
ok(P.highestPn('W-{n}', ['W-2', 'W-10', 'X-99', 'W-']) === 10 && P.highestPn('{n}', ['4']) === 4, 'highest number of a pattern');
ok(P.cableSize(['1.5', '1.5', '2.5']) === '2 × 1.5, 1 × 2.5', 'cable size');

const H = await setup();
const { doc, type, started, log } = H;
const F = await build(APP, doc);
const ex = (id) => started.exporters().find((x) => x.id.endsWith(id));
const csv = async (id) => String(await ex(id).write(doc)).replace(/^﻿/, '').split('\r\n').filter(Boolean).map((l) => l.split(',').map((c) => c.replace(/^'/, '')));
const bomBefore = JSON.stringify(await csv('harness-bom')), cutBefore = JSON.stringify(await csv('harness-wires'));
const nBefore = doc.undoStack.length;

// the choice is a setting in the add-on's own storage: set it, then load the add-on again
const setChoice = async (v) => {
  await started.loader.setEnabled('harness', false);
  H.storage.setItem('cc-addon:cadcraft:harness:settings', JSON.stringify({ ownParts: v }));
  await started.loader.setEnabled('harness', true);
};
await setChoice(true);
let bom = await csv('harness-bom');
const wires = () => bom.filter((r) => r[0] === 'Wire');
ok(bom[0][1] === 'Part number' && wires().length === 4 && wires().map((r) => r[1]).sort().join() === 'W-1,W-2,W-3,W-4', 'parts list: one row per wire, numbered', bom.map((r) => r.join('/')).join(' | '));
ok(doc.undoStack.length === nBefore + 1, 'numbering is one undo step');
await csv('harness-bom');
ok(doc.undoStack.length === nBefore + 1, 'a second list writes nothing');
const byEnds = () => new Map(wires().map((r) => [r[7] + '>' + r[8], r[1]]));
const first = byEnds();
let cut = await csv('harness-wires'), ft = await csv('harness-fromto');
ok(cut[0][0] === 'Part number' && ft[0][0] === 'Part number', 'wire list and from-to carry the column');
const numOf = (list, a, b) => list.find((r) => r.includes(a) && r.includes(b))?.[0];
ok([...first].every(([k, v]) => { const [a, b] = k.split('>'); return numOf(cut, a, b) === v && numOf(ft, a, b) === v; }), 'the same number in all three lists');

// add a wire: earlier numbers stay
F.wire([F.parts.S1.pins.P2, { x: F.parts.S1.pins.P2.x + 10, y: F.parts.S1.pins.P2.y }, F.parts.X1b.pins.P2]);
bom = await csv('harness-bom');
ok(wires().length === 5 && [...first].every(([k, v]) => byEnds().get(k) === v) && wires().some((r) => r[1] === 'W-5'), 'a new wire gets W-5, the others keep theirs', wires().map((r) => r[1]).join());

// a typed number is kept, also through save and reopen
H.host.setSelection([F.w.f1k1.id]);
await type('HWIRE', 'P', 'MY-77', '');
bom = await csv('harness-bom');
ok(wires().some((r) => r[1] === 'MY-77') && wires().length === 5, 'a typed number is used', wires().map((r) => r[1]).join());
const { saveDwg } = await H.load('dwg-save.js'), { readDwg } = await H.load('dwg/read.js'), { importDwg } = await H.load('dwg-import.js');
const reopened = new H.Doc();
reopened.load(importDwg(readDwg(saveDwg(doc, { version: '2018' }).bytes)));
doc.load(importDwg(readDwg(saveDwg(doc, { version: '2018' }).bytes)));
const before = wires().map((r) => r[1]).sort().join();
bom = await csv('harness-bom');
ok(wires().map((r) => r[1]).sort().join() === before && before.includes('MY-77'), 'save and reopen: the numbers stay', wires().map((r) => r[1]).join());
const xl = await ex('harness-xlsx').write(doc);
ok(xl && xl.length > 500, 'workbook still writes');

// a harness drawing is a part
await type('HHARN', '', 'Main', '0,200', '50,200', '');
bom = await csv('harness-bom');
const harn = () => bom.filter((r) => r[0] === 'Harness');
ok(harn().length === 1 && harn()[0][1] === 'H-1' && harn()[0][2] === 'Main' && harn()[0][6] === '50', 'the harness drawing has its own line with H-1 and its length', JSON.stringify(harn()));

// a cable tag over one wire: the cable is the part, its core goes by the cable's number
const E = await import(pathToFileURL(path.join(APP, 'addons/electrical/lib/symbols.js')).href);
const y = F.parts.X1a.pins.P2.y - 5, x = F.parts.X1a.pins.P2.x;
let marker;
doc.change('cable', () => {
  E.ensureBlock(doc, E.helperBlock('cable'));
  doc.add({ type: 'line', layer: 'EL-CABLE', x1: x - 3, y1: y, x2: x + 3, y2: y });
  marker = doc.add({ type: 'insert', block: 'EL_CABLE', x: x + 3, y, sx: 1, sy: 1, rot: 0, layer: 'EL-CABLE', attrs: { TAG: '-W10', TYPE: 'Flex 2x1.5', CORES: '', LENGTH: '' } });
});
bom = await csv('harness-bom');
const cab = bom.filter((r) => r[0] === 'Cable');
ok(cab.length === 1 && cab[0][1] === 'C-1' && cab[0][2] === '-W10' && wires().length === 4, 'the cable has its own line and its core no wire line', JSON.stringify([cab, wires().map((r) => r[1])]));
cut = await csv('harness-wires');
ok(cut.some((r) => r[0] === 'C-1'), 'the core shows the cable number in the wire list');

// typed in Properties: a cable's number on its tag, a wire's on the wire (read-only on a cable's core)
const PD = await import(pathToFileURL(path.join(APP, 'propdefs.js')).href);
const pnDef = (e) => PD.defsFor(e.type, [e], {}).find((d) => d.label === 'Part number');
const tagDef = pnDef(marker);
ok(tagDef && tagDef.get(marker) === 'C-1', 'cable tag Properties shows the number');
if (tagDef) doc.change('prop', () => doc.update(marker.id, tagDef.set(marker, 'CAB-5')));
ok((await csv('harness-bom')).some((r) => r[0] === 'Cable' && r[1] === 'CAB-5'), 'a number typed on the cable tag is used');
const w1 = doc.get(F.w.f1k1.id), wDef = pnDef(w1);
ok(wDef && wDef.set, 'wire Properties has the number');
if (wDef?.set) doc.change('prop', () => doc.update(w1.id, wDef.set(w1, 'WIRE-9')));
ok((await csv('harness-bom')).some((r) => r[0] === 'Wire' && r[1] === 'WIRE-9'), 'a number typed on the wire is used');

await setChoice(false);
ok(JSON.stringify((await csv('harness-wires'))[0]) === JSON.stringify(JSON.parse(cutBefore)[0]), 'off: the wire list columns as before');
ok((await csv('harness-bom'))[0].join() === JSON.parse(bomBefore)[0].join(), 'off: the grouped parts list');
