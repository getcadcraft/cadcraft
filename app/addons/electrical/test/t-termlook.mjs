/* SPDX-License-Identifier: Apache-2.0 */
// Part of test.mjs: MW.914 — terminals drawn as numbered boxes, and a Type on each terminal.
const { ok, section, mine, sheetDoc } = globalThis.__elTest;

const M = await mine('lib/model.js');
const W = await mine('lib/wires.js');
const S = await mine('lib/symbols.js');
const RP = await mine('lib/reports.js');

section('MW.914 terminal box look and type');
{
  for (const std of S.STANDARDS) {
    const c = S.symbolBlock('terminal', std), x = S.symbolBlock('terminal', std, { look: 'box' });
    const pins = (b) => JSON.stringify(S.readMeta(b).pins);
    ok(x.name === c.name + '_BOX' && pins(x) === pins(c) && S.readMeta(x).look === 'box' && !S.readMeta(c).look, std + ': the box block has the same pins and says its look');
    ok(x.attdefs.map((d) => d.tag).join() === c.attdefs.map((d) => d.tag).join() && c.attdefs.find((d) => d.tag === 'TYPE').invisible, std + ': same attributes, TYPE invisible');
    const n = x.attdefs.find((d) => d.tag === 'P1');
    ok(n.x === 0 && n.y === 0 && n.ha === 'center' && n.va === 'middle' && x.entities.length === 1 && x.entities[0].closed, std + ': one rectangle, number in the middle');
  }
  const three = S.symbolBlock('terminal', 'iec', { look: 'box', levels: '3' });
  ok(three.name === 'EL_IEC_TERMINAL_BOX3' && three.entities.length === 3, 'a level of three shows two more box edges');
  ok(S.symbolBlock('fuse', 'iec', { look: 'box' }).name === 'EL_IEC_FUSE', 'the look is for terminals only');

  const b = sheetDoc(1);
  const t1 = b.place(0, 'terminal', 100, 150, { TAG: '-X1', P1: '7' });
  b.wire(0, [[100, 152.5], [100, 170]]); b.wire(0, [[100, 147.5], [100, 130]]);
  // a circle block from before TYPE existed
  const blk = b.doc.blocks.get('EL_IEC_TERMINAL');
  blk.attdefs = blk.attdefs.filter((d) => d.tag !== 'TYPE');
  const get = () => M.scan(b.doc).devices.find((d) => d.id === t1.id);
  const planRow = () => RP.terminalPlan(M.scan(b.doc)).rows[0];
  ok(planRow().type === '', 'a terminal without TYPE reads as empty');
  const netsBefore = W.netlist(M.scan(b.doc)).nets.map((n) => n.pins.length).join();
  const swap = (look) => b.doc.change('look', () => { const e = get().e; const map = M.scan(b.doc).devices.find((d) => d.id === t1.id).space.map; b.doc.update(e.id, S.withLook(b.doc, e, look), map); });
  swap('box');
  ok(get().e.block === 'EL_IEC_TERMINAL_BOX' && get().attrs.P1 === '7' && get().attrs.TAG === '-X1' && get().e.x === 100 && get().e.y === 150, 'circle to box keeps number, tag and point');
  const netsAfter = W.netlist(M.scan(b.doc)).nets.map((n) => n.pins.length).join();
  ok(netsBefore === '2' && netsAfter === netsBefore, 'wires stay connected (one net through the terminal)', netsBefore + ' / ' + netsAfter);
  b.doc.change('type', () => { const d = get(); b.doc.update(d.id, { ...d.e, attrs: { ...d.e.attrs, TYPE: 'Ground' } }, d.space.map); });
  ok(planRow().type === 'Ground' && RP.terminalPlan(M.scan(b.doc)).columns.some((c) => c.key === 'type'), 'the plan lists the Type');
  swap('circle');
  ok(get().e.block === 'EL_IEC_TERMINAL' && get().attrs.TYPE === 'Ground' && b.doc.blocks.get('EL_IEC_TERMINAL').attdefs.some((d) => d.tag === 'TYPE'), 'back to circle keeps the Type, and the old block gets TYPE');
  const same = get().e;
  ok(S.withLook(b.doc, same, 'circle') === same, 'the look it already has changes nothing');
}
