/* SPDX-License-Identifier: Apache-2.0 */
// Part of test.mjs: MW.59 protective conductors — PE / PEN wires get their line type at Update.
const { ok, section, mine, load, sheetDoc, Doc } = globalThis.__elTest;

const M = await mine('lib/model.js');
const W = await mine('lib/wires.js');
const S = await mine('lib/symbols.js');
const CK = await mine('lib/checks.js');
const P = await mine('lib/protective.js');
const { ObjectKinds } = await load('addons/objects.js');

const kinds = new ObjectKinds();
const io = { get: (e) => kinds.getData('electrical', e), set: (e, v) => kinds.setData('electrical', e, v) };
const G = (doc, e) => { for (const sp of M.scan(doc).spaces) { const x = sp.map.get(e.id); if (x) return x; } return undefined; };
const lt = (doc, e) => G(doc, e)?.lt;
const run = (doc) => { let r; doc.change('upd', () => { const m = M.scan(doc), nl = W.netlist(m); r = P.applyProtective(doc, m, nl, P.settingsOf(m, io), io); }); return r; };
const turnOn = (doc, patch = {}) => doc.change('on', () => { P.writeSettings(doc, M.scan(doc), io, { on: true, ...patch }); });

section('MW.59 protective conductors');
{
  // names as whole words
  ok(P.nameKind('PE') === 'PE' && P.nameKind('pe1') === 'PE' && P.nameKind('PEN') === 'PEN' && P.nameKind('X-PEN2') === 'PEN', 'PE, PE1, PEN, X-PEN2 are protective names');
  ok(P.nameKind('OPEN') === null && P.nameKind('SPEED') === null && P.nameKind('') === null && P.nameKind(undefined) === null && P.nameKind('PEAK') === null, 'OPEN, SPEED, PEAK are not');
  ok(P.layerKind('EL-WIRE-PE') === 'PE' && P.layerKind('EL-WIRE-GNYE') === 'PE' && P.layerKind('EL-WIRE-PEN') === 'PEN' && P.layerKind('EL-WIRE-BU-1.5') === null && P.layerKind('EL-WIRE-24VDC') === null, 'wire layers: PE, GNYE, PEN yes; BU-1.5 no');

  // 1. earth wire across a T junction, others unchanged
  const { doc, sheets, place, wire } = sheetDoc(1);
  place(0, 'motor.3ph', 100, 100, { TAG: '-M1' });
  place(0, 'earth', 100, 40, {});
  const pins = S.pinsOf(M.scan(doc).devices.find((d) => d.sym === 'motor.3ph').e, S.symbolBlock('motor.3ph'));
  const pe = pins[0], eb = M.scan(doc).devices.find((d) => d.role === 'earth').pins[0];
  const w1 = wire(0, [[pe.x, pe.y], [pe.x, 80]]);
  const w2 = wire(0, [[pe.x, 80], [eb.x, eb.y]]);
  const w3 = wire(0, [[pe.x, 90], [pe.x - 20, 90]]);          // a branch (T junction) on the earth net
  const o1 = wire(0, [[pins[1].x, pins[1].y], [pins[1].x, 150]]);
  const o2 = wire(0, [[pins[2].x, pins[2].y], [pins[2].x, 150]]);
  let r = run(doc);
  ok(r.changed === 0 && !lt(doc, w1), 'no setting: nothing changes (old drawing)');
  turnOn(doc);
  const set0 = P.settingsOf(M.scan(doc), io);
  ok(set0.has && set0.on && set0.pe === 'DASHDOT' && set0.pen === 'DASHED', 'settings kept on the sheet frame, starting dash-dot and dashed', JSON.stringify(set0));
  r = run(doc);
  ok(lt(doc, w1) === 'DASHDOT' && lt(doc, w2) === 'DASHDOT' && lt(doc, w3) === 'DASHDOT' && r.changed === 3, 'earth wire, all pieces across a T junction: dash-dot', JSON.stringify([lt(doc, w1), lt(doc, w2), lt(doc, w3), r]));
  ok(lt(doc, o1) === undefined && lt(doc, o2) === undefined, 'ordinary wires unchanged');
  ok(run(doc).changed === 0, 'a second Update changes nothing');

  // 4. hand-set stays
  doc.change('h', () => doc.update(w3.id, { ...G(doc, w3), lt: 'CENTER' }, sheets[0].entities));
  r = run(doc);
  ok(lt(doc, w3) === 'CENTER' && r.hand === 1 && r.changed === 0, 'a wire set by hand to another type is left and counted', JSON.stringify(r));
  ok(!io.get(G(doc, w3)), 'its mark is dropped');

  // 3. earth symbol removed → back to ByLayer (the hand-set one keeps its type)
  const earth = M.scan(doc).devices.find((d) => d.role === 'earth');
  doc.change('del', () => doc.remove(earth.id, earth.space.map));
  r = run(doc);
  ok(lt(doc, w1) === undefined && lt(doc, w2) === undefined && r.reverted === 2 && !io.get(G(doc, w1)) && lt(doc, w3) === 'CENTER', 'earth symbol gone: continuous again, marks gone, hand-set kept', JSON.stringify(r));

  // 7. undo restores every line type
  doc.change('ELU', () => {});
  const d2 = sheetDoc(1);
  d2.place(0, 'earth', 100, 40, {});
  const eb2 = M.scan(d2.doc).devices[0].pins[0];
  const a = d2.wire(0, [[eb2.x, eb2.y], [eb2.x, 80]]);
  turnOn(d2.doc);
  run(d2.doc);
  ok(lt(d2.doc, a) === 'DASHDOT', 'one earth wire dash-dot');
  d2.doc.undo();
  ok(lt(d2.doc, a) === undefined && !io.get(G(d2.doc, a)), 'undo of the Update restores the line type and the mark');
}
{
  // 2. a terminal numbered PEN: dashed; the type follows a settings change
  const { doc, place, wire } = sheetDoc(1);
  place(0, 'terminal', 100, 100, { TAG: '-X1', P1: 'PEN' });
  const t = M.scan(doc).devices[0];
  const a = wire(0, [[t.pins[0].x, t.pins[0].y], [t.pins[0].x, 140]]);
  turnOn(doc);
  run(doc);
  ok(lt(doc, a) === 'DASHED', 'terminal PEN: dashed', String(lt(doc, a)));
  turnOn(doc, { pen: 'PHANTOM' });
  const r = run(doc);
  ok(lt(doc, a) === 'PHANTOM' && r.changed === 1, 'PEN line type changed in settings: Update follows', JSON.stringify(r));
  turnOn(doc, { on: false });
  const off = { ...P.settingsOf(M.scan(doc), io) };
  ok(off.on === false && off.has, 'switched off is kept');
  run(doc);
  ok(lt(doc, a) === undefined, 'switched off: marked wires go back to ByLayer');
}
{
  // a wire named OPEN, a layer BU-1.5: not PE; PE by layer, wire number, terminal PE; both
  const { doc, place, wire } = sheetDoc(1);
  place(0, 'terminal', 100, 100, { TAG: '-X1', P1: 'OPEN' });
  const t = M.scan(doc).devices[0];
  const a = wire(0, [[t.pins[0].x, t.pins[0].y], [t.pins[0].x, 140]], 'EL-WIRE-BU-1.5');
  const b = wire(0, [[300, 100], [300, 140]], 'EL-WIRE-PE');
  const c = wire(0, [[320, 100], [320, 140]], 'EL-WIRE-GNYE');
  const d = wire(0, [[340, 100], [340, 140]], 'EL-WIRE-PEN');
  turnOn(doc);
  run(doc);
  ok(lt(doc, a) === undefined, 'terminal OPEN on layer BU-1.5: not taken for PE');
  ok(lt(doc, b) === 'DASHDOT' && lt(doc, c) === 'DASHDOT' && lt(doc, d) === 'DASHED', 'layers PE and GNYE dash-dot, PEN dashed');
  // wire number PE
  const { doc: d3, sheets: sh3, wire: w3 } = sheetDoc(1);
  const e = w3(0, [[100, 100], [100, 140]]);
  d3.change('wn', () => { S.ensureBlock(d3, S.helperBlock('wireno')); d3.add({ type: 'insert', block: 'EL_WIRENO', x: 100, y: 120, sx: 1, sy: 1, rot: 0, layer: 'EL-WIRE', attrs: { WIRENO: 'PE1', LOCK: '1' } }, sh3[0].entities); });
  turnOn(d3);
  const m3 = M.scan(d3);
  ok(m3.wirenos.length === 1, 'wire number placed');
  run(d3);
  ok(lt(d3, e) === 'DASHDOT', 'wire number PE1: dash-dot', String(lt(d3, e)));
  // both
  const { doc: d4, place: p4, wire: w4 } = sheetDoc(1);
  p4(0, 'earth', 100, 40, {});
  p4(0, 'terminal', 100, 100, { TAG: '-X1', P1: 'PEN' });
  const m4 = M.scan(d4);
  const eb = m4.devices.find((x) => x.role === 'earth').pins[0], tp = m4.devices.find((x) => x.role === 'terminal').pins[0];
  w4(0, [[eb.x, eb.y], [tp.x, tp.y]]);
  const m5 = M.scan(d4), nl5 = W.netlist(m5);
  ok([...P.protectiveNets(m5, nl5).values()].join() === 'both', 'earth symbol and a PEN terminal on one net: both');
  const f = CK.runChecks(d4, m5, { nl: nl5 }).filter((x) => x.code === 'pe-both');
  ok(f.length === 1 && f[0].level === 'warning', 'finding pe-both (warning)', JSON.stringify(f.map((x) => x.message)));
  // files keep the line type
  const { writeDxf2000 } = await load('dxf2000.js'), { readDxf } = await load('dxf.js');
  const { doc: d5, place: p5, wire: w5 } = sheetDoc(1);
  p5(0, 'earth', 100, 40, {});
  const eb5 = M.scan(d5).devices[0].pins[0];
  const x5 = w5(0, [[eb5.x, eb5.y], [eb5.x, 90]]);
  turnOn(d5); run(d5);
  const dx = writeDxf2000(d5);
  const back = new Doc(); let err = null;
  try { back.load(readDxf(dx.text ?? dx)); } catch (x) { err = x; }
  ok(!err, 'DXF 2000 opens', err?.stack);
  if (!err) {
    const mb = M.scan(back);
    ok(mb.wires.length === 1 && String(mb.wires[0].e.lt).toUpperCase() === 'DASHDOT', 'DXF round trip keeps the line type', String(mb.wires[0]?.e.lt));
    ok(P.settingsOf(mb, io).on === true && !!io.get(mb.wires[0].e)?.pm, 'DXF round trip keeps the setting and the mark', JSON.stringify(P.settingsOf(mb, io)));
    const rr = (() => { let q; back.change('u', () => { const m = M.scan(back), nl = W.netlist(m); q = P.applyProtective(back, m, nl, P.settingsOf(m, io), io); }); return q; })();
    ok(rr.changed === 0 && rr.hand === 0, 'Update after reopening changes nothing', JSON.stringify(rr));
  }
}
