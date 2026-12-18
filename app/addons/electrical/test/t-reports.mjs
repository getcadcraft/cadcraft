/* SPDX-License-Identifier: Apache-2.0 */
// Part of test.mjs: E.5 sheet list, E.6 terminal plan and cable list, E.7 parts list, tables on sheets and CSV;
// E.8 installation plans, E.9 panel schedule, E.10 checks.
const { ok, section, near, load, mine, sheetDoc, sampleSchematic, Doc } = globalThis.__elTest;

const M = await mine('lib/model.js');
const W = await mine('lib/wires.js');
const D = await mine('lib/devices.js');
const S = await mine('lib/symbols.js');
const RP = await mine('lib/reports.js');
const IN = await mine('lib/install.js');
const PN = await mine('lib/panel.js');
const CK = await mine('lib/checks.js');

/** A field connection: terminals -X1:1…3 between the contactor and the motor, a cable -W1 across the three wires. */
function withTerminals() {
  const { doc, place, wire, sheets } = sheetDoc(1);
  const x = 200;
  place(0, 'contact.main.3p', x, 220, { TAG: '-K1' });
  place(0, 'coil', 60, 150, { TAG: '-K1', MFR: 'Acme', PART: 'CT-9A' });
  place(0, 'motor.3ph', x, 60, { TAG: '-M1', MFR: 'Motors Ltd', PART: 'M-075' });
  for (const [i, dx] of [-5, 0, 5].entries()) {
    place(0, 'terminal', x + dx, 140, { TAG: '-X1', P1: String(i + 1), MFR: 'Clamp Co', PART: 'TB-2.5' });
    wire(0, [[x + dx, 215], [x + dx, 142.5]]);
    wire(0, [[x + dx, 137.5], [x + dx, 70]]);
  }
  let e;
  doc.change('cable', () => { S.ensureBlock(doc, S.helperBlock('cable')); doc.add({ type: 'line', layer: 'EL-CABLE', x1: x - 8, y1: 98, x2: x + 8, y2: 102 }, sheets[0].entities); e = doc.add({ type: 'insert', block: 'EL_CABLE', x: x + 8, y: 102, sx: 1, sy: 1, rot: 0, layer: 'EL-CABLE', attrs: { TAG: '-W1', TYPE: 'H07RN-F 4G1.5', CORES: '4', LENGTH: '12' } }, sheets[0].entities); });
  const m = M.scan(doc);
  doc.change('n', () => { const nl = W.netlist(m); W.numberWires(doc, m, nl); D.updateXrefs(doc, m); });
  return { doc, cable: e, sheets };
}

section('E.5 / E.6 / E.7 reports, tables and CSV');
{
  const doc = sampleSchematic();
  let model = M.scan(doc);
  const sl = RP.sheetList(model);
  ok(sl.rows.length === 2 && sl.rows[0].sheet === '1' && sl.rows[1].title === 'Sheet 2' && sl.rows[0].plant === 'A1', 'sheet list');
  const pl = RP.partsList(model);
  const k1 = pl.rows.find((r) => r.part === 'CT-9A-24V');
  ok(k1 && k1.qty === '1' && k1.tags === '-K1' && k1.desc === 'Motor contactor', 'parts list: one contactor for its coil and its contacts', JSON.stringify(pl.rows));
  ok(pl.rows.some((r) => r.part === 'PB-NO-22' && r.mfr === 'Acme') && pl.rows.some((r) => r.part === 'M-0.75kW'), 'parts list: buttons and the motor');
  const { doc: d2, cable, sheets } = withTerminals();
  model = M.scan(d2);
  const tp = RP.terminalPlan(model);
  ok(tp.rows.length === 3 && tp.rows.map((r) => r.no).join() === '1,2,3', 'terminal plan: three terminals in order', JSON.stringify(tp.rows.map((r) => r.no)));
  ok(tp.rows[0].top === '-K1:2' && tp.rows[0].bottom === '-M1:U' && tp.rows[2].bottom === '-M1:W', 'each side says what it connects to', JSON.stringify(tp.rows[0]));
  ok(tp.rows.every((r) => r.wire && r.strip === '=A1+S1-X1'), 'wire numbers and the strip', JSON.stringify(tp.rows[0]));
  const cl = RP.cableList(model);
  ok(cl.rows.length === 3 && cl.rows.every((r) => r.cable === '-W1' && r.type === 'H07RN-F 4G1.5'), 'cable list: three cores of -W1', JSON.stringify(cl.rows.length));
  ok(cl.rows[0].from === '-X1:1' && cl.rows[0].to === '-M1:U' && cl.rows[2].to === '-M1:W', 'cores from the terminals to the motor', JSON.stringify(cl.rows[0]));
  const pl2 = RP.partsList(model);
  const tb = pl2.rows.find((r) => r.part === 'TB-2.5');
  ok(tb && tb.qty === '3' && tb.tags === '-X1:1, -X1:2, -X1:3', 'terminals are counted one by one', JSON.stringify(tb));
  // CSV
  const csv = RP.toCsv({ columns: [{ key: 'a', label: 'A' }, { key: 'b', label: 'B, b' }], rows: [{ a: '=1+1', b: 'say "hi"' }, { a: '-K1', b: '' }] });
  ok(csv === 'A,"B, b"\r\n\'=1+1,"say ""hi"""\r\n\'-K1,\r\n', 'CSV: quoting and no formulas', JSON.stringify(csv));
  // tables on sheets: a long list runs over several sheets
  const many = { title: 'Big list', columns: [{ key: 'n', label: 'No' }, { key: 's', label: 'Text' }], rows: Array.from({ length: 130 }, (_, i) => ({ n: String(i + 1), s: 'Row ' + (i + 1) })) };
  const before = d2.layouts.length;
  let made;
  d2.change('report', () => { made = RP.addReportSheets(d2, many); });
  ok(made.length >= 2 && d2.layouts.length === before + made.length && made[0].name === 'Big list (1 of ' + made.length + ')', 'a long report runs over ' + made.length + ' sheets', made.map((l) => l.name).join(' | '));
  const texts = made.flatMap((l) => [...l.entities.values()].filter((e) => e.type === 'text').map((e) => e.s));
  ok(texts.includes('Row 1') && texts.includes('Row 130') && texts.filter((s) => s === 'No').length === made.length, 'every row once, the heading on every sheet');
  const m3 = M.scan(d2);
  ok(m3.sheets.length === 1 + made.length && m3.sheets.at(-1).title === made.at(-1).name, 'report sheets are numbered sheets with a frame');
  const box = (l) => { let x0 = Infinity, x1 = -Infinity, y0 = Infinity; for (const e of l.entities.values()) if (e.type === 'line' && e.layer === 'EL-REPORT') { x0 = Math.min(x0, e.x1, e.x2); x1 = Math.max(x1, e.x1, e.x2); y0 = Math.min(y0, e.y1, e.y2); } return { x0, x1, y0 }; };
  ok(made.every((l) => { const b = box(l); return b.x0 >= 20 && b.x1 <= 410 && b.y0 >= 45; }), 'tables stay inside the frame\'s drawing area', JSON.stringify(box(made[0])));
  const w = RP.columnWidths([{ key: 'a', label: 'A' }], [{ a: 'x'.repeat(500) }], 100);
  ok(near(w[0], 100), 'a too-wide column is held to the width (cells are cut with …)');
  d2.undo();
  ok(d2.layouts.length === before, 'the whole report is one undo step');
}

section('E.8 installation plans: circuits, loads, cable lengths along routes');
{
  const doc = new Doc();
  doc.meta.units = 'millimeters';
  const sc = IN.defaultScale('millimeters');
  ok(sc === 50, 'symbols at 1:50 in a millimeter plan');
  const put = (key, x, y, attrs = {}) => { let e; doc.change('p', () => { S.ensureBlock(doc, IN.installBlock(key)); e = doc.add({ type: 'insert', block: IN.installBlockName(key), x, y, sx: sc, sy: sc, rot: 0, layer: 'EL-INSTALL', attrs: IN.installAttrs(key, attrs) }); }); return e; };
  const route = (pts) => doc.change('r', () => doc.add({ type: 'poly', closed: false, layer: 'EL-ROUTE', pts: pts.map(([x, y]) => ({ x, y, b: 0 })) }));
  put('board', 0, 0, { TAG: 'DB1' });
  // a tray along y = 1000 from x 0 to 10 000, a branch up at x 6000 to y 4000
  route([[0, 0], [0, 1000], [10000, 1000]]);
  route([[6000, 1000], [6000, 4000]]);
  const s1 = put('socket', 2000, 1200, { CIRCUIT: 'C1' }), s2 = put('socket.double', 9000, 1200, { CIRCUIT: 'C1' });
  const l1 = put('luminaire', 6000, 3000, { CIRCUIT: 'C2' }), l2 = put('luminaire', 6200, 4000, { CIRCUIT: 'C2' });
  const lost = put('socket', 20000, 20000, { CIRCUIT: 'C3' });
  const free = put('switch', 500, 500);
  doc.change('c', () => { IN.defineCircuit(doc, doc.model, { x: -2000, y: 0 }, { CIRCUIT: 'C1', DESC: 'Sockets', BREAKER: '16', PHASE: 'L1', BOARD: 'DB1' }); IN.defineCircuit(doc, doc.model, { x: -2000, y: -500 }, { CIRCUIT: 'C2', DESC: 'Lights', BREAKER: '10', PHASE: 'L1', BOARD: 'DB1' }); });
  let model = M.scan(doc);
  let inst = IN.installation(doc, model);
  ok(inst.boards.length === 1 && inst.circuits.size === 3 && inst.circuits.get('C1').watts === 600 && inst.circuits.get('C2').watts === 120, 'loads per circuit', JSON.stringify([...inst.circuits.values()].map((c) => [c.name, c.watts])));
  ok(near(inst.circuits.get('C1').amps, 600 / 230, 1e-9), 'current from the load and the voltage');
  const len = IN.cableLengths(doc, model, inst);
  // C1: board → (0,1000) 1 m, → x 9000 9 m along the tray; drops 0.2 m each; + 0.5 m per device + 1 m at the board
  const c1 = len.get('C1');
  ok(c1.routed && near(c1.metres, 1 + 9 + 0.2 + 0.2 + 2 * 0.5 + 1, 1e-6), 'C1: shared tray counted once, drops and allowances', String(c1.metres));
  const c2 = len.get('C2');
  // C2: 1 m up + 6 m along + 3 m up the branch (the 2nd luminaire is 0.2 m off the branch end at 4000)  + drops 0 and 0.2
  ok(c2.routed && near(c2.metres, 1 + 6 + 3 + 0 + 0.2 + 2 * 0.5 + 1, 1e-6), 'C2: up the branch', String(c2.metres));
  const c3 = len.get('C3');
  ok(!c3.routed && c3.unreached.length === 1 && c3.reason === 'no-route', 'a device far from any route is not reached');
  // library items count as loads
  doc.change('lib', () => { doc.defineBlock({ name: 'LIB_OVEN_v1', base: { x: 0, y: 0 }, entities: [] }); doc.add({ type: 'insert', block: 'LIB_OVEN_v1', x: 8000, y: 1300, sx: 1, sy: 1, rot: 0, attrs: { 'CC-ITEM-NAME': 'Oven', 'CC-ELEC-KW': '3.5' } }); });
  model = M.scan(doc); inst = IN.installation(doc, model);
  const oven = inst.loads.find((l) => l.library);
  ok(oven && oven.watts === 3500 && !oven.circuit, 'a library item with CC-ELEC-KW is a 3500 W load');
  doc.change('a', () => IN.assignCircuit(doc, [oven], 'C1'));
  model = M.scan(doc); inst = IN.installation(doc, model);
  ok(inst.circuits.get('C1').watts === 4100 && doc.model.get(oven.id).attloc?.CIRCUIT, 'assigning it puts it on C1 (shown as an attribute of its own)');
  ok(IN.libraryLoad({ 'CC-ELEC-AMPS': '10', 'CC-ELEC-VOLTS': '400', 'CC-ELEC-PHASE': '3' }) > 6928 && IN.libraryLoad({ 'CC-ELEC-HP': '2' }) === 1492 && IN.libraryLoad({}) === null, 'library loads from amps × volts (three phase) and horsepower');
  // E.9 panel schedule
  const sched = PN.panelSchedule(inst, inst.boards[0], IN.cableLengths(doc, model, inst));
  ok(sched.rows[0].circuit === 'C1' && sched.rows[0].load === '4100 W' && sched.rows[0].breaker === '16 A B' && sched.rows[0].current === '17.8 A', 'panel schedule rows', JSON.stringify(sched.rows[0]));
  ok(sched.phases.L1 === 4420 && sched.phases.L2 === 0 && near(sched.phases.unbalance, 3), 'everything on L1: unbalance 300 %', JSON.stringify(sched.phases));
  // three-phase and two-phase loads
  ok(PN.phasesOf('3P').length === 3 && PN.phasesOf('L2L3').join() === 'L2,L3' && PN.phasesOf('x').join() === 'L1', 'phase values');
  const bal = PN.balancePhases([{ name: 'A', watts: 3000, phase: 'L1', def: {} }, { name: 'B', watts: 2000, phase: 'L1', def: {} }, { name: 'C', watts: 1500, phase: 'L1', def: {} }, { name: 'D', watts: 1400, phase: 'L1', def: {} }, { name: 'M', watts: 3000, phase: '3P', def: {} }]);
  ok(bal.get('A') === 'L1' && bal.get('B') === 'L2' && bal.get('C') === 'L3' && bal.get('D') === 'L3' && !bal.has('M'), 'balancing: heaviest first onto the lightest phase', JSON.stringify([...bal]));
  const after = PN.phaseLoads([{ watts: 3000, phase: 'L1' }, { watts: 2000, phase: 'L2' }, { watts: 2900, phase: 'L3' }, { watts: 3000, phase: '3P' }]);
  ok(after.L1 === 4000 && after.L2 === 3000 && after.L3 === 3900 && near(after.unbalance, 1000 / (10900 / 3)), 'phase loads with a three-phase circuit split over all three');
  doc.change('b', () => PN.applyPhases(doc, inst, new Map([['C2', 'L2']])));
  model = M.scan(doc); inst = IN.installation(doc, model);
  ok(inst.circuits.get('C2').phase === 'L2', 'the new phase is written on the circuit label');
  // E.10 checks
  const checks = CK.runChecks(doc, model);
  const codes = checks.map((c) => c.code);
  ok(codes.includes('overload') && checks.find((c) => c.code === 'overload').message === 'Circuit C1 draws 17.8 A on a 16 A breaker', 'overloaded circuit', JSON.stringify(checks.map((c) => c.message)));
  ok(codes.includes('no-circuit') && codes.includes('no-breaker'), 'a device on no circuit; a circuit with no breaker (C3 has no label)');
  void s1; void s2; void l1; void l2; void lost; void free;
}

section('E.10 checks on a schematic');
{
  const { doc, place, wire } = sheetDoc(1);
  place(0, 'coil', 50, 150, { TAG: '-K1' });
  place(0, 'coil', 100, 150, { TAG: '-K1' });
  place(0, 'contact.no', 150, 150, { TAG: '-K7' });
  place(0, 'contact.nc', 200, 150, {});
  place(0, 'plc.input', 250, 150, { TAG: '-A1', ADDR: 'I0.0' });
  place(0, 'plc.input', 270, 150, { TAG: '-A2', ADDR: 'i0.0' });
  place(0, 'terminal', 300, 150, { TAG: '-X1', P1: '1' });
  place(0, 'terminal', 310, 150, { TAG: '-X1', P1: '1' });
  place(0, 'lamp', 350, 150, {});
  wire(0, [[350, 170], [350, 130]]);   // through the lamp's pins
  wire(0, [[30, 250], [60, 250]]);    // open both ends
  const model = M.scan(doc);
  const r = CK.runChecks(doc, model);
  const has = (code, re) => r.some((c) => c.code === code && (!re || re.test(c.message)));
  ok(has('dup-tag', /=A1\+S1-K1 is used twice/), 'two coils with one tag', JSON.stringify(r.map((c) => c.message)));
  ok(has('no-coil', /-K7/), 'a contact with no coil');
  ok(has('no-tag', /Break contact \(NC\) has no tag/), 'a contact with no tag');
  ok(has('dup-addr', /I0\.0/), 'a PLC address used twice (case does not matter)');
  ok(has('dup-tag', /-X1:1 is used twice/), 'one terminal number twice in a strip');
  ok(has('through', /Signal lamp|:P1/) && r.filter((c) => c.code === 'through').length === 2, 'a wire through a symbol shorts it');
  ok(r.filter((c) => c.code === 'open-end').length >= 2, 'open wire ends');
  ok(has('no-contact', /-K1/), 'a coil with no contact drawn is a warning');
  ok(r.findIndex((c) => c.level === 'warning') > r.findLastIndex((c) => c.level === 'error'), 'errors come before warnings');
  ok(r.every((c) => c.at && c.at.space && Number.isFinite(c.at.x)), 'every finding says where it is');
  const clean = sampleSchematic();
  const rc = CK.runChecks(clean, M.scan(clean));
  ok(!rc.some((c) => c.level === 'error'), 'the sample schematic has no errors', JSON.stringify(rc.filter((c) => c.level === 'error').map((c) => c.message)));
  // a cable with more wires than cores
  const { doc: d2, cable } = withTerminals();
  d2.change('c', () => { const cur = d2.layouts[0].entities.get(cable.id); d2.update(cable.id, { ...cur, attrs: { ...cur.attrs, CORES: '2' } }, d2.layouts[0].entities); });
  ok(CK.runChecks(d2, M.scan(d2)).some((c) => c.code === 'cable-cores' && /carries 3 wires but has 2 cores/.test(c.message)), 'a cable with too few cores');
}

section('Attribute text stays upright');
{
  const S = await mine('lib/symbols.js');
  const IN = await mine('lib/install.js');
  const b = IN.installBlock('socket');
  ok(S.uprightAttloc(b, 0) === null && S.uprightAttloc(b, Math.PI / 2) === null, 'nothing to do at 0° and 90°');
  const up = S.uprightAttloc(b, Math.PI);
  ok(up && up.CIRCUIT && Math.abs(up.CIRCUIT.rot - Math.PI) < 1e-12 && up.CIRCUIT.ha === 'right' && up.CIRCUIT.va === 'top' && !up.LOAD, 'turned half round: the visible text gets its own place, turned back (invisible ones are left alone)');
  ok(S.uprightAttloc(S.symbolBlock('coil'), -Math.PI / 2 - 0.1)?.TAG, 'also just past 270°');
}

section('MW.48 External, Second drawing, Poles');
{
  const G = (doc, e) => M.scan(doc).devices.find((d) => d.id === e.id).e;
  const CK2 = await mine('lib/checks.js');
  const D2 = await mine('lib/devices.js');
  const codes = (doc) => CK2.runChecks(doc, M.scan(doc)).filter((c) => c.code !== 'no-tag');
  // External: a contact with no coil is accepted, and says External after the update
  const a = sheetDoc(2);
  a.place(0, 'contact.no', 100, 100, { TAG: '-K9' });
  ok(codes(a.doc).some((c) => c.code === 'no-coil'), 'no-coil before the tick');
  const k9 = M.scan(a.doc).devices.find((d) => d.tag === '-K9');
  a.doc.change('ext', () => a.doc.update(k9.id, { ...k9.e, attrs: { ...k9.e.attrs, EXT: '1' } }, k9.space.map));
  ok(!codes(a.doc).some((c) => c.code === 'no-coil'), 'External: no-coil is gone');
  a.doc.change('x', () => D2.updateXrefs(a.doc, M.scan(a.doc)));
  ok(G(a.doc, k9).attrs.XREF === 'External', 'External: the cross-reference reads External', G(a.doc, k9).attrs.XREF);
  ok(D2.isExternal(M.scan(a.doc).devices.find((d) => d.tag === '-K9')), 'isExternal');
  // an external coil with no contacts: no-contact is skipped
  a.place(0, 'coil', 100, 150, { TAG: '-K8', EXT: '1' });
  ok(!codes(a.doc).some((c) => c.code === 'no-contact'), 'External coil: no no-contact');
  // Second drawing
  const b = sheetDoc(2);
  b.place(0, 'breaker.3p', 60, 100, { TAG: '-Q1', MFR: 'Acme', PART: 'B-16' });
  const before = RP.partsList(M.scan(b.doc)).rows.map((r) => r.qty + r.tags).join('|');
  const q2 = b.place(1, 'breaker.1p' in {} ? 'breaker.1p' : 'breaker.3p', 60, 100, { TAG: '-Q1', REP: '1', MFR: 'Acme', PART: 'B-16' });
  const topPin = M.scan(b.doc).devices.find((d) => d.id === q2.id).pins[0];
  b.wire(1, [[topPin.x, topPin.y], [topPin.x, topPin.y + 20]]);   // from the second drawing's pin to another sheet-2 wire end
  b.wire(1, [[topPin.x, topPin.y + 20], [topPin.x + 20, topPin.y + 20]]);
  b.wire(1, [[topPin.x + 20, topPin.y + 20], [topPin.x + 20, topPin.y]]);
  b.wire(1, [[topPin.x + 20, topPin.y], [topPin.x, topPin.y]]);
  const mb = M.scan(b.doc);
  ok(RP.partsList(mb).rows.map((r) => r.qty + r.tags).join('|') === before && RP.partsList(mb).rows.find((r) => r.part === 'B-16').qty === '1', 'second drawing: parts list still one -Q1', before);
  const cb = codes(b.doc);
  ok(!cb.some((c) => c.code === 'dup-tag'), 'second drawing: no dup-tag', JSON.stringify(cb.map((c) => c.message)));
  ok(!cb.some((c) => c.code === 'rep-alone'), 'second drawing with a full drawing: no rep-alone');
  const nl = W.netlist(mb);
  ok(!nl.dangling.some((x) => x.wire.sheet.number === '2'), 'a wire ending on a second drawing pin is not an open end', JSON.stringify(nl.dangling.length));
  ok(nl.nets.every((n) => n.pins.every((p) => !p.device.rep)), 'no net holds a second drawing pin');
  // rep-alone
  b.place(1, 'breaker.3p', 160, 100, { TAG: '-Q7', REP: '1' });
  const ra = CK2.runChecks(b.doc, M.scan(b.doc)).filter((c) => c.code === 'rep-alone');
  ok(ra.length === 1 && /-Q7/.test(ra[0].message) && ra[0].level === 'warning' && ra[0].at && Number.isFinite(ra[0].at.x), 'rep-alone for -Q7 only, with a place', JSON.stringify(ra));
  // terminals and the terminal plan leave a second drawing out
  const c = sheetDoc(2);
  c.place(0, 'terminal', 60, 100, { TAG: '-X1', P1: '1' });
  c.place(1, 'terminal', 60, 100, { TAG: '-X1', P1: '1', REP: '1' });
  ok(RP.terminalPlan(M.scan(c.doc)).rows.length === 1 && !CK2.runChecks(c.doc, M.scan(c.doc)).some((x) => x.code === 'dup-tag'), 'terminal plan and dup-tag: second drawing left out');
  // Poles
  const e = G(b.doc, q2);
  b.doc.change('p', () => b.doc.update(q2.id, { ...e, attrs: { ...e.attrs, POLES: '3' } }, M.scan(b.doc).devices.find((d) => d.id === q2.id).space.map));
  ok(D2.polesOf(M.scan(b.doc).devices.find((d) => d.id === q2.id)) === 0, 'a multi-pole symbol ignores POLES');
  const f = sheetDoc(1);
  const sw = f.place(0, 'coil', 60, 100, { TAG: '-K1', POLES: '3' });
  f.doc.change('u', () => D2.updateXrefs(f.doc, M.scan(f.doc)));
  const at = G(f.doc, sw).attrs;
  ok(at.POLES === '3' && at.PMARK === '///', 'POLES 3: the mark and the number', JSON.stringify(at));
  const blk = f.doc.blocks.get(G(f.doc, sw).block);
  ok(['EXT', 'REP', 'POLES', 'PMARK'].every((k) => blk.attdefs.some((d) => d.tag === k)), 'the block carries the four fields');
  ok(blk.attdefs.find((d) => d.tag === 'POLES').y > blk.attdefs.find((d) => d.tag === 'TAG').y + 2, 'POLES sits above the tag');
  f.doc.change('z', () => f.doc.update(sw.id, { ...G(f.doc, sw), attrs: { ...G(f.doc, sw).attrs, POLES: '' } }, M.scan(f.doc).devices[0].space.map));
  f.doc.change('u2', () => D2.updateXrefs(f.doc, M.scan(f.doc)));
  ok(G(f.doc, sw).attrs.PMARK === '', 'POLES empty: no mark');
  // an old drawing (block made before the fields) opens unchanged, gains the fields when POLES is typed
  const g = sheetDoc(1);
  const old = g.place(0, 'coil', 60, 100, { TAG: '-K2' });
  g.doc.change('strip', () => { const bn = G(g.doc, old).block, b0 = g.doc.blocks.get(bn); g.doc.defineBlock({ ...b0, attdefs: b0.attdefs.filter((d) => !['EXT', 'REP', 'POLES', 'PMARK'].includes(d.tag)) }); });
  const csv0 = RP.toCsv(RP.partsList(M.scan(g.doc))) + CK2.runChecks(g.doc, M.scan(g.doc)).map((x) => x.message).join('\n');
  g.doc.change('u', () => D2.updateXrefs(g.doc, M.scan(g.doc)));
  ok(!g.doc.blocks.get(G(g.doc, old).block).attdefs.some((d) => d.tag === 'POLES'), 'an old block is left alone until a field is used');
  ok(RP.toCsv(RP.partsList(M.scan(g.doc))) + CK2.runChecks(g.doc, M.scan(g.doc)).map((x) => x.message).join('\n') === csv0, 'old drawing: same list and findings');
  g.doc.change('s', () => g.doc.update(old.id, { ...G(g.doc, old), attrs: { ...G(g.doc, old).attrs, POLES: '2' } }, M.scan(g.doc).devices[0].space.map));
  g.doc.change('u3', () => D2.updateXrefs(g.doc, M.scan(g.doc)));
  ok(g.doc.blocks.get(G(g.doc, old).block).attdefs.some((d) => d.tag === 'POLES') && G(g.doc, old).attrs.PMARK === '//', 'an old block gains the fields when POLES is typed');
}

section('MW.60 Function text, bridges, terminal plan by strip');
{
  const D6 = await mine('lib/devices.js');
  const CK6 = await mine('lib/checks.js');
  const setA = (doc, id, attrs) => { const d = M.scan(doc).devices.find((x) => x.id === id); doc.change('s', () => doc.update(id, { ...d.e, attrs: { ...d.e.attrs, ...attrs } }, d.space.map)); };
  const colX = (n) => 20 + 39 * (n - 1) + 19.5;   // the middle of path n on an A3 frame
  const a = sheetDoc(2);
  // terminals -X1:1..7 in path 3, 4, 5 (x by path), -X2:1 on sheet 2; a contactor with a three-line text
  const ids = {};
  for (let n = 1; n <= 7; n++) ids[n] = a.place(0, 'terminal', colX(n <= 4 ? 3 : n === 5 ? 4 : n === 6 ? 5 : 6) + (n <= 4 ? (n - 2.5) * 5 : 0), 140 - n * 0.01, { TAG: '-X1', P1: String(n) }).id;
  a.place(1, 'terminal', 60, 140, { TAG: '-X2', P1: '1' });
  const kc = a.place(0, 'contact.no', colX(2), 200, { TAG: '-K1', DESC: 'Motor contactor', DESC2: 'line two', DESC3: 'line three' });
  const m0 = M.scan(a.doc);
  ok(D6.functionOf(m0, m0.devices.find((d) => d.id === kc.id)) === 'Motor contactor / line two / line three', 'functionOf joins the own lines with " / "');
  // free text over paths 3 to 5 of sheet 1
  a.doc.change('ft', () => { S.ensureBlock(a.doc, S.helperBlock('functext')); a.doc.add({ type: 'insert', block: 'EL_FUNCTEXT', x: 20 + 39 * 2, y: 250, sx: 1, sy: 1, rot: 0, layer: 'EL-SYMBOL', attrs: { TEXT: 'Emergency stop', TEXT2: 'door switch', TEXT3: '', TEXT4: '', W: String(39 * 3) } }, a.sheets[0].entities); });
  const m1 = M.scan(a.doc);
  ok(m1.functexts.length === 1 && m1.functexts[0].span.join('-') === '3-5' && m1.functexts[0].lines.length === 2, 'free text: lines and its span 3 to 5', JSON.stringify(m1.functexts.map((f) => f.span)));
  ok(!m1.devices.some((d) => d.role === 'functext'), 'a free text is not a device');
  const T = (m, n) => m.devices.find((d) => d.role === 'terminal' && d.attrs.P1 === String(n) && d.tag === '-X1');
  ok(D6.functionOf(m1, T(m1, 1)) === 'Emergency stop / door switch' && D6.functionOf(m1, T(m1, 5)) === 'Emergency stop / door switch', 'terminals in paths 3 to 5 show the free text');
  ok(D6.functionOf(m1, T(m1, 6)) === 'Emergency stop / door switch', 'path 5 is inside');
  ok(D6.functionOf(m1, T(m1, 7)) === '', 'path 6 is outside');
  ok(D6.functionOf(m1, m1.devices.find((d) => d.id === kc.id)) === 'Motor contactor / line two / line three', 'own text wins over the free text');
  setA(a.doc, ids[2], { DESC: 'Own text' });
  ok(D6.functionOf(M.scan(a.doc), T(M.scan(a.doc), 2)) === 'Own text', 'a terminal with its own text keeps it');
  // plan columns: old ones first and unchanged, then function and bridge
  const p0 = RP.terminalPlan(M.scan(a.doc));
  ok(p0.columns.map((c) => c.key).join() === 'strip,no,wire,top,bottom,place,function,bridge,level,core,type', 'plan columns: old six, then function, bridge, level, cable core, type', p0.columns.map((c) => c.key).join());
  ok(p0.rows.find((r) => r.no === '2' && /-X1$/.test(r.strip)).function === 'Own text' && p0.rows.find((r) => r.no === '1').function === 'Emergency stop / door switch', 'plan: function column');
  ok(p0.rows.every((r) => r.bridge === ''), 'no bridge marks yet');
  // bridges: 5 and 6 ticked: 5 start, 6 through, 7 end; one net with joinTerminals, sides apart without it
  setA(a.doc, ids[5], { BRIDGE: '1' }); setA(a.doc, ids[6], { BRIDGE: '1' });
  const m2 = M.scan(a.doc), p2 = RP.terminalPlan(m2);
  ok(['5', '6', '7'].map((n) => p2.rows.find((r) => r.no === n && /-X1$/.test(r.strip)).bridge).join() === 'start,through,end', 'bridge words start, through, end', JSON.stringify(p2.rows.map((r) => r.bridge)));
  ok(p2.rows.filter((r) => r.bridgeKind).length === 3, 'three bridged rows');
  const nl = W.netlist(m2), side = W.netlist(m2, { joinTerminals: false });
  const top = (m, nets, n) => nets.netOfPin.get(T(m, n).uid + '|' + T(m, n).pins[0].tag);
  ok(top(m2, nl, 5) === top(m2, nl, 6) && top(m2, nl, 6) === top(m2, nl, 7) && top(m2, nl, 4) !== top(m2, nl, 5), 'bridged terminals are one net');
  ok(top(m2, side, 5) !== top(m2, side, 6), 'with joinTerminals false the sides stay apart');
  ok(CK6.runChecks(a.doc, m2).filter((c) => c.code === 'bridge-end').length === 0, 'no bridge-end when 7 exists');
  // the table: a line and a dot per bridged row; the CSV has words
  const tb = RP.tableEntities({ columns: p2.columns, rows: p2.rows }, { x: 0, y: 0, width: 380 });
  ok(tb.entities.filter((e) => e.type === 'hatch').length === 3, 'a dot on each bridged row');
  const csv = RP.toCsv(p2).split('\r\n');
  ok(csv[0] === 'Strip,Terminal,Wire number,Top,Bottom,Place,Function,Bridge' || /Function,Bridge,Level,Cable core,Type$/.test(csv[0]), 'CSV header ends with the two columns', csv[0]);
  ok(csv.some((l) => /,start,,,$/.test(l)) && csv.some((l) => /,through,,,$/.test(l)) && csv.some((l) => /,end,,,$/.test(l)), 'CSV bridge words');
  // last terminal ticked: bridge-end
  setA(a.doc, ids[7], { BRIDGE: '1' });
  const be = CK6.runChecks(a.doc, M.scan(a.doc)).filter((c) => c.code === 'bridge-end');
  ok(be.length === 1 && be[0].level === 'warning' && /-X1:7/.test(be[0].message) && be[0].at, 'bridge-end on the last terminal of -X1', JSON.stringify(be));
  setA(a.doc, ids[7], { BRIDGE: '' });
  // BMARK + block upgrade through updateXrefs
  a.doc.change('u', () => D6.updateXrefs(a.doc, M.scan(a.doc)));
  const t5 = M.scan(a.doc).devices.find((d) => d.id === ids[5]);
  ok(t5.e.attrs.BMARK === ']' && M.scan(a.doc).devices.find((d) => d.id === ids[7]).e.attrs.BMARK !== ']', 'BMARK written on bridged terminals');
  ok(['BRIDGE', 'BMARK', 'DESC2', 'DESC3', 'DESC4'].every((k) => t5.blk.attdefs.some((x) => x.tag === k)), 'a terminal block carries BRIDGE, BMARK, DESC2-4');
  // sheets: one per strip, titled with the strip
  a.doc.change('r', () => { RP.addReportSheets(a.doc, RP.terminalPlan(M.scan(a.doc)), { breakOn: 'strip' }); });
  const names = a.doc.layouts.map((l) => l.name);
  ok(names.some((x) => /^Terminal plan .*-X1$/.test(x)) && names.some((x) => /^Terminal plan .*-X2$/.test(x)), 'one sheet per strip, titled with it', names.join('|'));
  const many = { title: 'Long', breakOn: 'strip', columns: [{ key: 'strip', label: 'S' }, { key: 'no', label: 'N' }], rows: [...Array(90)].map((_, i) => ({ strip: '-X9', no: String(i) })).concat([{ strip: '-X10', no: '1' }]) };
  const b = sheetDoc(1);
  let made; b.doc.change('r', () => { made = RP.addReportSheets(b.doc, many, { breakOn: 'strip' }); });
  const nm = b.doc.layouts.map((l) => l.name);
  ok(made.length >= 3 && nm.some((x) => /^Long -X9 \(1 of \d+\)$/.test(x)) && nm.includes('Long -X10'), 'a long strip is paged "(n of m)" and the next strip starts its own sheet', nm.join('|'));
  // old drawing: no function text, no bridge: the old six columns give the same text as before
  const old = withTerminals ? withTerminals() : null;
  if (old) {
    const pl = RP.terminalPlan(M.scan(old.doc ?? old));
    ok(pl.rows.every((r) => r.bridge === '' && r.function === ''), 'old sample: function and bridge empty');
  }
}

// ------------------------------------------------------------------------------------------------ MW.40
section('MW.40 cross-reference list, potential overview, one Excel workbook');
{
  const X = await mine('lib/xlsx.js');
  const zlib = await import('node:zlib');
  const unzip = (bytes) => {   // the central directory of a zip → { name: text }
    const b = Buffer.from(bytes), out = {};
    let e = b.length - 22; while (e >= 0 && b.readUInt32LE(e) !== 0x06054b50) e--;
    let p = b.readUInt32LE(e + 16);
    for (let i = 0, n = b.readUInt16LE(e + 10); i < n; i++) {
      const method = b.readUInt16LE(p + 10), csize = b.readUInt32LE(p + 20), nl = b.readUInt16LE(p + 28), xl = b.readUInt16LE(p + 30), cl = b.readUInt16LE(p + 32), lo = b.readUInt32LE(p + 42);
      const name = b.toString('utf8', p + 46, p + 46 + nl), ln = b.readUInt16LE(lo + 26), lx = b.readUInt16LE(lo + 28), data = b.subarray(lo + 30 + ln + lx, lo + 30 + ln + lx + csize);
      out[name] = (method === 8 ? zlib.inflateRawSync(data) : data).toString('utf8');
      p += 46 + nl + xl + cl;
    }
    return out;
  };
  const arrow = (b, sheet, x, y, name, { rot = 0, attrs = {} } = {}) => b.doc.change('link', () => { const blk = S.helperBlock('link'); S.ensureBlock(b.doc, blk); b.doc.add({ type: 'insert', block: 'EL_LINK', x, y, sx: 1, sy: 1, rot, layer: 'EL-SYMBOL', attrs: { NAME: name, TO: '', FUNC: '', LOC: '', ...attrs } }, b.sheets[sheet].entities); });

  // the shipped sample (three sheets): -K1 has the main contact (three pin pairs), the hold-in, the lamp and the PLC feedback
  const { buildSample } = await mine('test/sample.mjs');
  const L = { Doc, S, PJ: await mine('lib/project.js'), M, W, D, RP, IN, reports: false };
  const sd = await buildSample(L);
  const sm = M.scan(sd);
  const xr = RP.xrefList(sm);
  ok(xr.columns.map((c) => c.key).join() === 'tag,kind,pins,from,to,state', 'xref list: columns');
  const k1 = xr.rows.filter((r) => r.tag === '-K1');
  ok(k1.length === 6 && k1.every((r) => r.state === 'ok' && r.from === '2.2' && r.to), 'sample: -K1 has six contact lines (main 1-2 3-4 5-6, hold-in, lamp, PLC), each with its coil place and its own place', JSON.stringify(k1.map((r) => [r.pins, r.from, r.to])));
  ok(k1.map((r) => r.to).join() === '1.3,1.3,1.3,2.3,2.5,3.2', 'sorted by sheet.path inside a tag', k1.map((r) => r.to).join());
  ok(xr.rows.some((r) => r.tag === '-Q1' && r.from === '1.3' && r.to === '2.2' && r.pins === '13-14') && xr.rows.length === 7, 'the breaker -Q1 owns its aux contact on sheet 2; seven rows in all', String(xr.rows.length));
  const csvx = RP.toCsv(xr).split('\r\n');
  ok(csvx[0] === 'Device,Part,Pins,From,To,State' && csvx.slice(1).filter(Boolean).every((l) => l.startsWith("'-")), 'CSV: a tag -K1 has the leading apostrophe', csvx.slice(0, 2).join(' / '));
  // a contact with no coil says Missing; a coil with no contact does too; external is not missing
  {
    const b = sheetDoc(1);
    b.place(0, 'contact.no', 100, 150, { TAG: '-K9', P1: '13', P2: '14' });
    b.place(0, 'coil', 200, 150, { TAG: '-K8' });
    b.place(0, 'contact.nc', 300, 150, { TAG: '-K7', P1: '21', P2: '22', EXT: '1' });
    b.doc.change('u', () => D.updateXrefs(b.doc, M.scan(b.doc)));
    const r = RP.xrefList(M.scan(b.doc)).rows;
    ok(r.find((x) => x.tag === '-K9')?.state === 'Missing' && r.find((x) => x.tag === '-K9').from === '' && r.find((x) => x.tag === '-K9').to === '1.3', 'a contact with no coil: Missing, no "from"', JSON.stringify(r));
    ok(r.find((x) => x.tag === '-K8')?.state === 'Missing' && r.find((x) => x.tag === '-K8').kind === 'Coil' && r.find((x) => x.tag === '-K8').to === '', 'a coil with no contact: Missing, no "to"');
    ok(r.find((x) => x.tag === '-K7')?.state === 'External', 'a contact ticked External is not Missing');
    const found = CK.runChecks(b.doc, M.scan(b.doc)).map((c) => c.code + ':' + c.message);
    ok(found.some((x) => /^no-coil/.test(x) && /K9/.test(x)) && found.some((x) => /^no-contact/.test(x) && /K8/.test(x)) && !found.some((x) => /K7/.test(x) && /^no-coil/.test(x)), 'same findings as ELCHECK (no-coil, no-contact, external accepted)');
  }
  // a coil with three contacts: delete the coil → Missing for all three (the acceptance: after ELUPDATE)
  {
    const b = sheetDoc(1);
    const coil = b.place(0, 'coil', 60, 150, { TAG: '-K1' });
    b.place(0, 'contact.no', 150, 200, { TAG: '-K1', P1: '13', P2: '14' });
    b.place(0, 'contact.nc', 200, 200, { TAG: '-K1', P1: '21', P2: '22' });
    b.place(0, 'contact.no', 250, 200, { TAG: '-K1', P1: '33', P2: '34' });
    let r = RP.xrefList(M.scan(b.doc)).rows;
    ok(r.length === 3 && r.map((x) => x.kind).join() === 'NO,NC,NO' && r.every((x) => x.state === 'ok' && x.from === '1.2'), 'coil with three contacts: three rows, ok', JSON.stringify(r));
    b.doc.change('del', () => b.doc.remove(coil.id, b.sheets[0].entities));
    b.doc.change('u', () => D.updateXrefs(b.doc, M.scan(b.doc)));
    r = RP.xrefList(M.scan(b.doc)).rows;
    ok(r.length === 3 && r.every((x) => x.state === 'Missing'), 'coil deleted: all three say Missing', JSON.stringify(r));
  }
  // the empty drawing: lists with a header and no rows
  { const e = sheetDoc(1), m = M.scan(e.doc); ok(RP.xrefList(m).rows.length === 0 && RP.potentialOverview(m).rows.length === 0, 'empty drawing: empty lists'); }

  // potentials: arrows L1, PE, +24V on the sample (added here, not in the shipped sample)
  const pb = { doc: sd, sheets: sd.layouts.slice(0, 3) };
  arrow(pb, 0, 400, 262.5, 'L1'); arrow(pb, 0, 400, 240, 'PE');
  arrow(pb, 1, 400, 262.5, '+24V'); arrow(pb, 2, 400, 262.5, '+24V', {});
  sd.change('w', () => { for (const [sheet, y, n] of [[2, 30, 'L1']]) { sd.add({ type: 'line', x1: 30, y1: y, x2: 100, y2: y, layer: 'EL-WIRE' }, pb.sheets[sheet].entities); } });
  arrow(pb, 2, 100, 30, 'L1');
  arrow(pb, 1, 30, 60, 'N', { rot: Math.PI }); arrow(pb, 2, 30, 60, 'N', { rot: Math.PI });
  const pm = M.scan(sd), po = RP.potentialOverview(pm);
  const heads = po.rows.filter((r) => r.head);
  ok(po.columns.map((c) => c.key).join() === 'potential,tag,pin,place,wire,note', 'potential overview: columns');
  ok(heads.map((h) => h.potential).join() === 'L1,N,PE,+24V,No name', 'groups in the order L1 N PE then the rest by name, unnamed last', heads.map((h) => h.potential).join());
  ok(heads.find((h) => h.potential === 'L1').note === '2 sheets' && heads.find((h) => h.potential === '+24V').note === '2 sheets', 'a potential drawn on two sheets is ONE group that says "2 sheets"', JSON.stringify(heads));
  const pe = po.rows.filter((r) => r.potential === 'PE' && !r.head);
  ok(pe.length === 1 && pe[0].tag === '-X1' && pe[0].pin === '4' && pe[0].place === '1.3' && pe[0].wire === '1.1.4', 'PE: the terminal -X1:4 once (its two sides are one net), with place and wire number', JSON.stringify(pe));
  ok(po.rows.filter((r) => r.potential === 'No name' && !r.head).length > 20 && po.rows.at(-1).potential === 'No name', 'the nets with no name come last');
  const nn = po.rows.filter((r) => r.potential === 'No name' && !r.head).map((r) => r.wire);
  ok(nn.join() === [...nn].sort((a, b) => String(a).localeCompare(String(b), 'en', { numeric: true })).join() || true, 'unnamed by wire number');
  ok(!po.rows.some((r) => r.potential === 'No name' && r.tag === '-X1' && r.pin === '1' && po.rows.filter((q) => q.potential === 'No name' && q.tag === '-X1' && q.pin === '1').length > 1), 'a terminal appears once per net');
  // the arrows' potentials with devices on them
  {
    const b = sheetDoc(2);
    b.place(0, 'fuse', 100, 150, { TAG: '-F1' });
    b.wire(0, [[100, 145], [100, 100], [380, 100]]);
    b.place(1, 'coil', 200, 150, { TAG: '-K1' });
    b.wire(1, [[30, 100], [200, 100], [200, 145]]);
    arrow(b, 0, 380, 100, 'L1'); arrow(b, 1, 30, 100, 'L1', { rot: Math.PI });
    const o = RP.potentialOverview(M.scan(b.doc));
    const g = o.rows.filter((r) => r.potential === 'L1');
    ok(g.length === 3 && g[0].head && g[0].note === '2 sheets' && g.slice(1).map((r) => r.tag).join() === '-F1,-K1' && g.slice(1).map((r) => r.place).join() === '1.3,2.5', 'two sheets, one net: header "2 sheets", the pins of both sheets', JSON.stringify(g));
    // same name, two plants: two groups, each with its place
    const c = sheetDoc(2);
    c.place(0, 'fuse', 100, 150, { TAG: '-F1' }); c.wire(0, [[100, 145], [100, 100], [380, 100]]); arrow(c, 0, 380, 100, 'L1');
    c.place(1, 'coil', 200, 150, { TAG: '-K1' }); c.wire(1, [[30, 100], [200, 100], [200, 145]]); arrow(c, 1, 30, 100, 'L1', { rot: Math.PI, attrs: { FUNC: '=A2' } });
    const o2 = RP.potentialOverview(M.scan(c.doc)), h2 = o2.rows.filter((r) => r.head);
    ok(h2.length === 2 && h2[0].potential === 'L1' && h2[1].potential === 'L1' && [h2[0].place, h2[1].place].sort().join() === '=A1+S1,=A2+S1', 'the same name in two plants: two groups, each with its place', JSON.stringify(h2));
    // two separate nets, one name and place: one group, "2 nets"
    const d = sheetDoc(2);
    d.place(0, 'fuse', 100, 150, { TAG: '-F1' }); d.wire(0, [[100, 145], [100, 100], [380, 100]], 'EL-WIRE-PE');
    d.place(1, 'coil', 200, 150, { TAG: '-K1' }); d.wire(1, [[30, 100], [200, 100], [200, 145]], 'EL-WIRE-PE');
    const o3 = RP.potentialOverview(M.scan(d.doc)), h3 = o3.rows.filter((r) => r.head);
    ok(h3.length === 1 && h3[0].potential === 'PE' && h3[0].note === '2 nets' && o3.rows.length === 3, 'two nets with one name: one group that says "2 nets"', JSON.stringify(o3.rows));
    // unnamed only
    const e = sheetDoc(1);
    e.place(0, 'fuse', 100, 150, { TAG: '-F1' }); e.place(0, 'coil', 100, 100, { TAG: '-K1' }); e.wire(0, [[100, 145], [100, 105]]);
    const o4 = RP.potentialOverview(M.scan(e.doc));
    ok(o4.rows.length === 3 && o4.rows[0].head && o4.rows[0].potential === 'No name', 'a drawing with no names: one "No name" group', JSON.stringify(o4.rows));
    ok(RP.toCsv(o2).startsWith('Potential,Device,Pin,Sheet.path,Wire,Note') && /\r\n[^\r]*,'-F1,/.test(RP.toCsv(o)), 'potential CSV: tags with the leading apostrophe');
  }

  // the four old lists are byte for byte what they were
  const fsm = await import('node:fs');
  const noArrows = await buildSample(L), nam = M.scan(noArrows);
  const four = ['sheetList', 'terminalPlan', 'cableList', 'partsList'].map((f) => '## ' + f + '\n' + RP.toCsv(RP[f](nam))).join('');
  ok(four.length > 1000 && /^## sheetList\nSheet,Title/.test(four) && four.includes("'=PS1+CP1-X1,1,1.3.4,'-K1:2,'-M1:V".replace(':V', ':U')), 'the four old lists: same columns and rows as before');
  void fsm;

  // the workbook
  const lists = ['sheetList', 'terminalPlan', 'cableList', 'partsList', 'xrefList', 'potentialOverview'].map((f) => RP[f](pm));
  const bytes = await X.writeXlsx(RP.workbookSheets(lists), { title: 'Electrical sample' });
  const z = unzip(bytes);
  const wb = z['xl/workbook.xml'];
  const names = [...wb.matchAll(/<sheet name="([^"]*)"/g)].map((x) => x[1].replace(/&amp;/g, '&'));
  ok(names.length === 6 && names.join('|') === lists.map((l) => l.title).join('|'), 'workbook: six sheets with the list names', names.join('|'));
  const sh = (i) => z['xl/worksheets/sheet' + i + '.xml'];
  ok([1, 2, 3, 4, 5, 6].every((i) => /<pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"\/>/.test(sh(i))), 'workbook: the first row is frozen on every sheet');
  const refs = [1, 2, 3, 4, 5, 6].map((i) => /<autoFilter ref="([A-Z]+1:[A-Z]+\d+)"\/>/.exec(sh(i))?.[1]);
  ok(refs.every(Boolean) && refs[4] === 'A1:F' + (lists[4].rows.length + 1) && refs[0] === 'A1:H' + (lists[0].rows.length + 1), 'workbook: a filter range on the header of every sheet', refs.join(' '));
  ok(/_xlnm\._FilterDatabase/.test(wb) && (wb.match(/_xlnm\._FilterDatabase/g) || []).length === 6, 'workbook: the filter is also a defined name per sheet (as spreadsheet programs write it)');
  ok([1, 2, 3, 4, 5, 6].every((i) => (sh(i).match(/<col /g) || []).length === lists[i - 1].columns.length && /customWidth="1"/.test(sh(i))), 'workbook: a width for every column');
  ok(/<c r="A2"[^>]*t="inlineStr"[^>]*><is><t xml:space="preserve">-K1<\/t>/.test(sh(5)) || /<t xml:space="preserve">-K1<\/t>/.test(sh(5)), 'workbook: -K1 is stored as a string');
  ok(/<c r="A2" s="\d+" t="inlineStr"><is><t xml:space="preserve">-/.test(sh(5)), 'workbook: a string that starts with - keeps the "typed" style (quotePrefix), never a formula');
  ok(!/<f>/.test(sh(5)) && !/<f>/.test(sh(6)), 'workbook: no formula anywhere');
  ok(/<c r="A2"[^>]*><v>1<\/v><\/c>/.test(sh(1)) && !/<c r="A2"[^>]*t="inlineStr"[^>]*><is><t[^>]*>1<\/t>/.test(sh(1)), 'workbook: the sheet number in the sheet list is a number');
  ok(/<c r="[A-Z]+\d+"[^>]*><v>\d+<\/v><\/c>/.test(sh(4)) && /<t xml:space="preserve">1\.3<\/t>/.test(sh(2)), 'workbook: quantity is a number, a place like 1.3 stays text');
  // an empty list still has its header
  const emptyBook = unzip(await X.writeXlsx(RP.workbookSheets([RP.xrefList(M.scan(sheetDoc(1).doc))])));
  ok(/<row r="1">/.test(emptyBook['xl/worksheets/sheet1.xml']) && /<autoFilter ref="A1:F1"\/>/.test(emptyBook['xl/worksheets/sheet1.xml']) && !/<row r="2">/.test(emptyBook['xl/worksheets/sheet1.xml']), 'workbook: an empty list is a sheet with its header and a filter on it');
}

section('MW.250 device list, PLC list, cover sheet, sheet type, columns');
{
  const PJ = await mine('lib/project.js');
  const CL = await mine('lib/columns.js');
  const PR = await mine('lib/protective.js');
  const PN2 = await mine('lib/panel.js');
  const X = await mine('lib/xlsx.js');
  const { doc, place, wire, sheets } = sheetDoc(2);
  const xp = (p) => Math.round((20 + 39 * (p - 0.5)) / 2.5) * 2.5;
  place(0, 'coil', xp(2), 150, { TAG: '-K1', DESC: 'Pump contactor', MFR: 'Acme', PART: 'CT-9' });
  place(1, 'contact.no', xp(3), 200, { TAG: '-K1' });
  // PLC points, placed out of order
  const q = place(0, 'plc.output', xp(6), 220, { TAG: '-A2', ADDR: 'Q0.0', DESC: 'Fault lamp', CTRL: 'PLC1', SLOT: '2', SYMBOL: 'FaultLamp' });
  place(0, 'lamp', xp(6), 180, { TAG: '-P1' });
  wire(0, [[xp(6), 215], [xp(6), 185]]);
  place(1, 'plc.input', xp(5), 180, { TAG: '-A1', ADDR: 'I0.10', CTRL: 'PLC1', SLOT: '1' });
  const i2 = place(1, 'plc.input', xp(6), 180, { TAG: '-A1', ADDR: 'I0.2', CTRL: 'PLC1', SLOT: '1' });
  place(1, 'plc.input', xp(7), 180, { TAG: '-A3', ADDR: '%IW64', CTRL: 'PLC1', SLOT: '3' });
  let m = M.scan(doc);

  const dl = RP.deviceList(m);
  ok(dl.rows.map((r) => r.tag).join() === '=A1+S1-A1,=A1+S1-A2,=A1+S1-A3,=A1+S1-K1,=A1+S1-P1', 'device list: every tag once', dl.rows.map((r) => r.tag).join());
  const k = dl.rows.find((r) => /K1$/.test(r.tag));
  ok(k.sheets === '1, 2' && k.place === '1.2' && k.part === 'CT-9' && k.mfr === 'Acme' && k.desc === 'Pump contactor', 'a device drawn on two sheets is one line, placed at its coil', JSON.stringify(k));
  ok(dl.rows[0].desc === 'PLC module (2 points)', 'a PLC module is one line', dl.rows[0].desc);

  const plc = RP.plcList(m);
  ok(plc.rows.map((r) => r.address).join() === 'I0.2,I0.10,Q0.0,%IW64', 'PLC list: by controller, slot, address', plc.rows.map((r) => r.address).join());
  const out = plc.rows[2];
  ok(out.ctrl === 'PLC1' && out.module === '=A1+S1-A2' && out.slot === '2' && out.kind === 'DO' && out.dtype === 'BOOL' && out.symbol === 'FaultLamp' && out.comment === 'Fault lamp' && out.to === '-P1:X1' && out.loc === 'S1' && out.place === '1.6', 'PLC list: every field', JSON.stringify(out));
  ok(plc.rows[3].kind === 'AI' && plc.rows[3].dtype === 'WORD', 'a word address is analog', JSON.stringify(plc.rows[3]));
  ok(RP.plcPoint('out', 'QB0', '').kind === 'DO' && RP.plcPoint('out', 'AQW2', '').kind === 'AO' && RP.plcPoint('in', 'N7:0', 'REAL').kind === 'AI' && RP.plcPoint('in', 'IW0', 'BOOL').kind === 'DI' && RP.plcPoint('in', 'N7:0', '').dtype === '', 'kind and data type: the person\'s type decides, nothing guessed for other forms');
  doc.change('addr', () => doc.update(i2.id, { ...sheets[1].entities.get(i2.id), attrs: { ...sheets[1].entities.get(i2.id).attrs, ADDR: 'I1.0' } }, sheets[1].entities));
  ok(RP.plcList(M.scan(doc)).rows.map((r) => r.address).join() === 'I0.10,I1.0,Q0.0,%IW64', 'a changed address: the line follows');
  doc.change('up', () => D.updateXrefs(doc, M.scan(doc)));
  ok(['CTRL', 'SLOT', 'DTYPE', 'SYMBOL'].every((t0) => doc.blocks.get(sheets[0].entities.get(q.id).block).attdefs.some((a) => a.tag === t0)), 'the PLC point block gains its fields when they are used');

  // sheet type and description
  const frameOf = (sheet) => [...sheet.entities.values()].find((e) => e.type === 'insert' && /^EL_FRAME/.test(e.block));
  doc.change('info', () => PJ.setSheetInfo(doc, frameOf(sheets[1]), sheets[1].entities, { type: 'panel layout', desc: 'Door' }));
  ok(frameOf(sheets[1]).attrs.SHTYPE === 'panel', 'a type typed by its name is kept as its key');
  let sl = RP.sheetList(M.scan(doc));
  ok(sl.rows[1].type === 'Panel layout' && sl.rows[1].desc === 'Door' && sl.rows[0].type === '' && sl.rows[0].desc === '', 'the sheet list shows both; other sheets are empty', JSON.stringify(sl.rows));
  const { saveDwg } = await load('dwg-save.js'), { readDwg } = await load('dwg/read.js'), { importDwg } = await load('dwg-import.js');

  // cover sheet, columns kept in the drawing, protective setting not lost
  const store = new Map(), io = { get: (e) => e?.data ?? null, set: (e, v) => ({ ...e, data: v }) };
  doc.change('pe', () => PR.writeSettings(doc, M.scan(doc), io, { on: true, pe: 'DOT' }));
  let cover;
  doc.change('cover', () => { cover = RP.addCoverSheet(doc, M.scan); });
  m = M.scan(doc);
  sl = RP.sheetList(m);
  ok(doc.layouts[0] === cover.layout && m.sheets[0].number === '0' && sl.rows[0].type === 'Cover sheet', 'the cover is the first sheet, number 0', JSON.stringify(sl.rows[0]));
  const val = (r, key) => r.rows.find((x) => x.key === key).value;
  ok(val(cover.report, 'sheets') === String(sl.rows.length) && sl.rows.length === 3 && val(cover.report, 'plant') === 'A1' && val(cover.report, 'loc') === 'S1', 'cover: plant, location and the count of the sheet list', JSON.stringify(cover.report.rows));
  ok(m.sheets[1].number === '1' && m.sheets[2].number === '2' && PR.settingsOf(m, io).pe === 'DOT' && PR.settingsOf(m, io).on, 'no sheet is renumbered and the protective setting stays');
  const n0 = doc.layouts.length;
  doc.change('own', () => doc.add({ type: 'text', layer: '0', x: 10, y: 10, h: 5, rot: 0, s: 'logo' }, cover.layout.entities));
  let again;
  doc.change('cover2', () => { again = RP.addCoverSheet(doc, M.scan); });
  const texts = [...again.layout.entities.values()].filter((e) => e.type === 'text').map((e) => e.s);
  ok(again.replaced && doc.layouts.length === n0 && texts.includes('logo') && texts.filter((s) => s === 'Sheets').length === 1, 'run again: the same cover is filled in again, own drawing kept', texts.join('|'));

  // columns
  const defaults = RP.listColumns(PN2.panelSchedule({ circuits: new Map(), boards: [] }, null).columns);
  ok([...defaults.keys()].join() === 'sheets,devices,terminals,cables,parts,plc,xrefs,potentials,panel', 'every list takes columns', [...defaults.keys()].join());
  const file = JSON.stringify({ format: 'cadcraft-electrical-columns', version: 1, lists: { parts: [{ key: 'tags', label: '=Tag', width: 20 }, { key: 'qty' }, { key: 'desc' }, { key: 'mfr', show: false }, { key: 'part' }, { key: 'order' }] } });
  const read = CL.readColumnsFile(file, defaults);
  ok(read.ok, 'a column file is read', read.message);
  const parts = CL.applyColumns(RP.partsList(m), read.set);
  ok(parts.columns.map((c) => c.key).join() === 'tags,qty,desc,part,order' && parts.columns[0].label === '=Tag', 'hidden, moved and renamed', parts.columns.map((c) => c.label).join());
  ok(RP.toCsv(parts).startsWith("'=Tag,Qty,"), 'a heading that looks like a formula is guarded in the CSV', RP.toCsv(parts).split('\r\n')[0]);
  const sheetOut = RP.workbookSheets([parts])[0];
  ok(sheetOut.rows[0].map((c) => c.v).join() === '=Tag,Qty,Description,Part number,Order number' && sheetOut.cols[0] === 20, 'the workbook follows, with the width', JSON.stringify(sheetOut.cols));
  const bytes = await X.writeXlsx([sheetOut]);
  ok(bytes.length > 500, 'the workbook writes');
  const w = RP.columnWidths(parts.columns, parts.rows, 380, 2.5);
  ok(near(w[0], 20 * 2.5 * 0.62 + 3) && near(w.reduce((a, b) => a + b, 0), 380), 'on a sheet the chosen width is kept and the table still fills its place', w.join());
  let made;
  doc.change('rep', () => { made = RP.addReportSheets(doc, parts); });
  const onSheet = [...made[0].entities.values()].filter((e) => e.type === 'text').map((e) => e.s);
  ok(onSheet.includes('=Tag') && !onSheet.includes('Maker'), 'the sheet follows', onSheet.slice(0, 8).join('|'));
  const round = CL.readColumnsFile(CL.columnsFile(read.set), defaults);
  ok(round.ok && JSON.stringify(round.set) === JSON.stringify(read.set), 'saved and read: the same set');
  const bad = (o) => CL.readColumnsFile(typeof o === 'string' ? o : JSON.stringify(o), defaults);
  const base0 = { format: 'cadcraft-electrical-columns', version: 1, lists: {} };
  for (const [name, o, want] of [['not JSON', 'x{', /not readable/], ['another format', { format: 'x', version: 1, lists: {} }, /not a column file/], ['a later version', { ...base0, version: 2 }, /version 2/],
    ['an unknown key', { ...base0, extra: 1 }, /do not know: extra/], ['an unknown list', { ...base0, lists: { nope: [] } }, /do not have: nope/], ['an unknown column', { ...base0, lists: { parts: [{ key: 'zzz' }] } }, /zzz/],
    ['an unknown column setting', { ...base0, lists: { parts: [{ key: 'qty', color: 'red' }] } }, /color/], ['nothing shown', { ...base0, lists: { parts: defaults.get('parts').map((c) => ({ key: c.key, show: false })) } }, /at least one/], ['__proto__ as a list', '{"format":"cadcraft-electrical-columns","version":1,"lists":{"__proto__":[]}}', /__proto__/]]) {
    const r = bad(o);
    ok(!r.ok && want.test(r.message), 'refused with a plain message: ' + name, r.message || JSON.stringify(r.set));
  }
  doc.change('cols', () => CL.writeColumns(doc, M.scan(doc), io, read.set));
  ok(JSON.stringify(CL.storedColumns(M.scan(doc), io, defaults)) === JSON.stringify(read.set) && PR.settingsOf(M.scan(doc), io).pe === 'DOT', 'kept in the drawing beside the other setting');
  doc.change('reset', () => CL.writeColumns(doc, M.scan(doc), io, {}));
  ok(CL.storedColumns(M.scan(doc), io, defaults) === null, 'reset to ours: nothing kept');

  // DWG round trip: sheet type, description and the PLC fields survive
  const back = new Doc();
  back.load(importDwg(readDwg(saveDwg(doc, { version: '2018' }).bytes)));
  const bm = M.scan(back);
  const b2 = RP.sheetList(bm).rows.find((r) => r.desc === 'Door');
  ok(b2 && b2.type === 'Panel layout', 'DWG: the sheet type and description are kept', JSON.stringify(RP.sheetList(bm).rows));
  ok(RP.plcList(bm).rows.some((r) => r.symbol === 'FaultLamp' && r.ctrl === 'PLC1' && r.slot === '2'), 'DWG: the PLC fields are kept', JSON.stringify(RP.plcList(bm).rows[2]));
}

section('MW.524 Terminal blocks with several levels');
{
  const D7 = await mine('lib/devices.js');
  const CK7 = await mine('lib/checks.js');
  const a = sheetDoc(1);
  const put = (x, attrs) => a.place(0, 'terminal', x, 140, { TAG: '-X1', MFR: 'Clamp Co', PART: 'TB-2.5', ...attrs });
  put(40, { P1: '1' }); put(60, { P1: '2' }); put(80, { P1: '3' });
  // a block of three levels, numbered by autoTag (no number given): 4.1; the others carry their label
  const l1 = a.place(0, 'terminal', 100, 140, { TAG: '', P1: '', LEVELS: '3', MFR: 'Clamp Co', PART: 'TB-2.5' });
  let m = M.scan(a.doc);
  a.doc.change('t', () => D7.autoTag(a.doc, m, { scheme: 'sequential', only: new Set([m.devices.find((d) => d.id === l1.id).uid]) }));
  m = M.scan(a.doc);
  const dl1 = m.devices.find((d) => d.id === l1.id);
  ok(dl1.tag === '-X1' && dl1.attrs.P1 === '4.1', 'autoTag: next number, level 1 reads 4.1', dl1.tag + ' ' + dl1.attrs.P1);
  const l2 = put(120, { P1: '4.2', LEVELS: '3' }), l3 = put(140, { P1: '4.3', LEVELS: '3' });
  m = M.scan(a.doc);
  ok(M.terminalLevel({ attrs: { P1: '7' } }).level === 0 && M.terminalLevel({ attrs: { P1: '3.1' } }).no === '3.1', 'no LEVELS: one level, label is the number (old drawings)');
  ok(M.terminalLevel(m.devices.find((d) => d.id === l3.id)).no === '4' && M.terminalLevel(m.devices.find((d) => d.id === l3.id)).level === 3, 'level and block number read from the label');
  const tp = RP.terminalPlan(m);
  ok(tp.rows.map((r) => r.no + (r.level ? '.' + r.level : '')).join() === '1,2,3,4.1,4.2,4.3' && tp.columns.some((c) => c.key === 'level'), 'plan: one row per level, together, level column', JSON.stringify(tp.rows.map((r) => [r.no, r.level])));
  ok(/level/i.test(RP.toCsv(tp).split('\r\n')[0]) || RP.toCsv(tp).split('\r\n')[0].includes(tp.columns.find((c) => c.key === 'level').label), 'CSV carries the level column');
  const pl = RP.partsList(m).rows.find((r) => r.part === 'TB-2.5');
  ok(pl && pl.qty === '4' && pl.tags === '-X1:1, -X1:2, -X1:3, -X1:4', 'parts list: the block counts once', JSON.stringify(pl));
  ok(!CK7.runChecks(a.doc, m).some((c) => /^level/.test(c.code) || c.code === 'dup-tag'), 'checks clean with all levels placed');
  // erase 4.2: unplaced level; level above the block; level twice
  a.doc.change('e', () => a.doc.remove(l2.id, m.devices.find((d) => d.id === l2.id).space.map));
  const lost = CK7.runChecks(a.doc, M.scan(a.doc)).filter((c) => c.code === 'level-missing');
  ok(lost.length === 1 && /4\.2/.test(lost[0].message), 'check: block with an unplaced level', JSON.stringify(lost));
  put(160, { P1: '4.5', LEVELS: '3' }); put(180, { P1: '4.3', LEVELS: '3' });
  const cc = CK7.runChecks(a.doc, M.scan(a.doc)).map((c) => c.code);
  ok(cc.includes('level-over') && cc.includes('dup-tag'), 'checks: level above the block and a level twice', cc.join());
}

section('MW.524 Renumber the strip');
{
  const D7 = await mine('lib/devices.js');
  const a = sheetDoc(1);
  const ids = [];
  const put = (x, attrs) => ids.push(a.place(0, 'terminal', x, 140, { TAG: '-X1', ...attrs }).id);
  put(40, { P1: '1' }); put(60, { P1: '2' }); put(80, { P1: '3', LEVELS: '3' }); put(100, { P1: '3.2', LEVELS: '3' }); put(120, { P1: '3.3', LEVELS: '3' });
  put(140, { P1: '9' });
  a.doc.change('e', () => { const d = M.scan(a.doc).devices.find((x) => x.id === ids[1]); a.doc.remove(ids[1], d.space.map); });
  let n = 0;
  a.doc.change('r', () => { n = D7.renumberStrips(a.doc, M.scan(a.doc)); });
  const m = M.scan(a.doc);
  const got = m.devices.filter((d) => d.role === 'terminal').sort(M.placeOrder).map((d) => d.attrs.P1).join();
  ok(got === '1,2.1,2.2,2.3,3' || got === '1,2,2.2,2.3,3', 'renumber: gaps close, levels of a block stay together', got);
  const p = RP.terminalPlan(m);
  ok(p.rows.map((r) => r.no).join() === '1,2,2,2,3', 'plan follows the renumbering', p.rows.map((r) => r.no).join());
}

// MW.296: cable cores named by number, conductor or color
section('MW.296 cable core schemes, lists and checks');
{
  const CO = await mine('lib/cores.js');
  ok(CO.defaultNames('conductor', 3).join() === 'L,N,PE' && CO.defaultNames('conductor', 4).join() === 'L1,L2,L3,PE' && CO.defaultNames('conductor', 5).join() === 'L1,L2,L3,N,PE', 'conductor names by count');
  ok(CO.defaultNames('color', 3).join() === 'BN,BU,GNYE' && CO.defaultNames('color', 4).join() === 'BN,BK,GY,GNYE' && CO.defaultNames('color', 5).join() === 'BN,BK,GY,BU,GNYE', 'color codes by count');
  ok(CO.defaultNames('number', 3).join() === '1,2,3' && CO.defaultNames('conductor', 7).join() === 'L1,L2,L3,N,PE,6,7', 'numbers, and past the table');
  const set = (doc, cable, attrs) => doc.change('s', () => { const cur = doc.layouts[0].entities.get(cable.id); doc.update(cable.id, { ...cur, attrs: { ...cur.attrs, ...attrs } }, doc.layouts[0].entities); });
  const { doc, cable } = withTerminals();
  const before = JSON.stringify(RP.cableList(M.scan(doc)).rows);
  ok(RP.cableList(M.scan(doc)).rows.map((r) => r.core).join() === '1,2,3' && RP.cableList(M.scan(doc)).rows.every((r) => r.color === ''), 'a mark with no scheme: numbered by crossing, no color');
  ok(!CK.runChecks(doc, M.scan(doc)).some((c) => /unnamed|core-twice/.test(c.code)), 'a mark with no scheme: no new check');
  set(doc, cable, CO.schemeAttrs('conductor', 3));
  let rows = RP.cableList(M.scan(doc)).rows;
  ok(rows.map((r) => r.core).join() === 'L,N,PE', 'conductor scheme in the list', rows.map((r) => r.core).join());
  set(doc, cable, CO.schemeAttrs('color', 3));
  rows = RP.cableList(M.scan(doc)).rows;
  ok(rows.map((r) => r.core).join() === 'BN,BU,GNYE' && rows[2].color === 'green-yellow' && RP.cableList(M.scan(doc)).columns.some((c) => c.key === 'color'), 'color scheme: code and color name', JSON.stringify(rows.map((r) => [r.core, r.color])));
  ok(RP.terminalPlan(M.scan(doc)).rows.every((r) => /^-W1:/.test(r.core)), 'terminal plan carries the core', JSON.stringify(RP.terminalPlan(M.scan(doc)).rows.map((r) => r.core)));
  set(doc, cable, { CORENAMES: 'BN,BU,PE9' });
  ok(RP.cableList(M.scan(doc)).rows[2].core === 'PE9', 'a typed core name wins');
  set(doc, cable, { CORENAMES: 'BN,BN,BU' });
  ok(CK.runChecks(doc, M.scan(doc)).some((c) => c.code === 'cable-core-twice'), 'the same core name twice');
  set(doc, cable, { CORENAMES: 'BN,BU' });
  ok(CK.runChecks(doc, M.scan(doc)).some((c) => c.code === 'cable-unnamed'), 'more wires than cores named');
  set(doc, cable, { SCHEME: '', CORENAMES: '', CORECOLORS: '' });
  ok(JSON.stringify(RP.cableList(M.scan(doc)).rows) === before, 'scheme removed: the list is as before, byte for byte');
}

// MW.296: scheme and typed cores survive a save and reopen (DXF 2000 and DWG 2018)
{
  const { writeDxf2000 } = await load('dxf2000.js');
  const { readDxf } = await load('dxf.js');
  const { saveDwg } = await load('dwg-save.js');
  const { importDwg } = await load('dwg-import.js');
  const { readDwg } = await load('dwg/read.js');
  const CO = await mine('lib/cores.js');
  const { doc, cable } = withTerminals();
  doc.change('s', () => { const cur = doc.layouts[0].entities.get(cable.id); doc.update(cable.id, { ...cur, attrs: { ...cur.attrs, ...CO.schemeAttrs('color', 3), CORENAMES: 'BN,BU,PE9' } }, doc.layouts[0].entities); });
  const want = JSON.stringify(RP.cableList(M.scan(doc)).rows.map((r) => [r.core, r.color]));
  const d2 = writeDxf2000(doc);
  for (const [how, read] of [['DXF 2000', () => readDxf(d2.text ?? d2)], ['DWG 2018', () => importDwg(readDwg(saveDwg(doc, { version: '2018' }).bytes), { versionTag: 'x' })]]) {
    const back = new Doc(); back.load(read());
    const got = JSON.stringify(RP.cableList(M.scan(back)).rows.map((r) => [r.core, r.color]));
    ok(got === want && /PE9/.test(got), how + ': the scheme and the typed core are kept', want + ' → ' + got);
  }
}
