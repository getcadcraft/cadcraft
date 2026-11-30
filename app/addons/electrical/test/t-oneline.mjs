/* SPDX-License-Identifier: Apache-2.0 */
// Part of test.mjs (0.12 EC.2): the single-line diagram from the schematic, and the electrical exchange export. Hand-drawn cases whose answer
// is known by looking at them, the public sample project, the exchange object against lane lowvolt's own validator (lib/elecx), and the two
// commands through CadCraft's loader.
const { ok, section, near, load, mine, Doc, ROOT, APP, sheetDoc } = globalThis.__elTest;
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const L = { Doc, S: await mine('lib/symbols.js'), PJ: await mine('lib/project.js'), M: await mine('lib/model.js'), W: await mine('lib/wires.js'), D: await mine('lib/devices.js'), RP: await mine('lib/reports.js'), IN: await mine('lib/install.js') };
const OL = await mine('lib/oneline.js');
const EX = await mine('lib/exchange.js');
const { buildSample } = await mine('test/sample.mjs');

section('EC.2 single-line diagram: from a schematic to devices, runs and busbars');
{
  // Three rails → -Q1 (3-pole breaker) → three wires → a T on each → -Q2 (motor breaker) → -M1, and → -Q3 (3-pole breaker) → -T1 on two of them
  const { doc, place, wire } = sheetDoc(1);
  const rails = [262.5, 255, 247.5];
  rails.forEach((y) => wire(0, [[30, y], [300, y]], 'EL-WIRE-L'));
  place(0, 'breaker.3p', 100, 220, { TAG: '-Q1', DESC: 'Main 63 A', MFR: 'Volta', PART: 'B63-3P' });
  [-5, 0, 5].forEach((dx, i) => {
    wire(0, [[100 + dx, rails[i]], [100 + dx, 225]]);
    const yb = 200 - i * 2.5;                                        // the outgoing busbar: three horizontal wires
    wire(0, [[100 + dx, 215], [100 + dx, yb]]);
    wire(0, [[100 + dx, yb], [250 + dx, yb]]);
    wire(0, [[150 + dx, yb], [150 + dx, 165]]);                       // down to -Q2 (a T on the bar)
    wire(0, [[250 + dx, yb], [250 + dx, 165]]);                       // the bar's end turns down to -Q3
    wire(0, [[150 + dx, 155], [150 + dx, 110]]);                      // -Q2 to the motor
  });
  place(0, 'breaker.motor', 150, 160, { TAG: '-Q2' });
  place(0, 'motor.3ph', 150, 100, { TAG: '-M1', DESC: 'Fan 4 kW' });
  place(0, 'breaker.3p', 250, 160, { TAG: '-Q3' });
  place(0, 'transformer', 250, 120, { TAG: '-T1' });
  wire(0, [[245, 155], [245, 140], [247.5, 140], [247.5, 130]]);
  wire(0, [[255, 155], [255, 140], [252.5, 140], [252.5, 130]]);
  place(0, 'lamp', 320, 120, { TAG: '-P9' });                        // a control device: never on the single line
  const m = L.M.scan(doc), plan = OL.onelinePlan(m);
  const node = (id) => plan.nodes.find((n) => n.tag === id);
  ok(plan.counts.devices === 5 && ['-Q1', '-Q2', '-Q3', '-M1', '-T1'].every(node) && !node('-P9'), 'five power devices; the lamp is left out', plan.nodes.map((n) => n.tag || n.id).join());
  ok(plan.buses.length === 1 && plan.buses[0].n === 3 && plan.buses[0].members.map((id) => plan.nodes.find((n) => n.id === id).tag).join() === '-Q1,-Q2,-Q3', 'three nets that each touch -Q1, -Q2 and -Q3 are one busbar of three conductors', JSON.stringify(plan.buses));
  const bus = plan.nodes.find((n) => n.kind === 'bus');
  ok(node('-Q1').level === 0 && bus.level === 1 && node('-Q2').level === 2 && node('-Q3').level === 2 && node('-M1').level === 3 && node('-T1').level === 3, 'levels: -Q1, the busbar, the two breakers, their loads', plan.nodes.map((n) => (n.tag || 'bus') + ':' + n.level).join(' '));
  const nid = (t) => (t.startsWith('#') ? t : node(t).id);
  const link = (a, b) => plan.links.find((l) => l.from === nid(a) && l.to === nid(b));
  ok(link('-Q2', '-M1')?.n === 3 && link('-Q3', '-T1')?.n === 2 && link('-Q1', bus.id)?.n === 3 && link(bus.id, '-Q2') && link(bus.id, '-Q3'), 'runs: three conductors to the motor, two to the transformer; -Q1 feeds the bar', JSON.stringify(plan.links));
  ok(node('-Q1').supply === 3 && plan.counts.supplies === 1 && plan.counts.links === 2, 'the three rails on -Q1\'s line side are its incoming supply of three');
  ok(node('-Q2').col < node('-Q3').col && near(node('-Q1').col, bus.col) && near(node('-M1').col, node('-Q2').col), 'left to right as on the sheet; each load under its breaker');
  ok(node('-Q1').kind === 'breaker' && node('-M1').kind === 'motor' && node('-T1').kind === 'transformer' && node('-Q1').desc === 'Main 63 A' && node('-Q1').part === 'Volta B63-3P', 'each device keeps its kind, description and part');
  const ents = OL.onelineEnts(plan, { x0: 30, y0: 52, w: 370, h: 217, words: { supply: 'Supply', control: 'Control' } });
  ok(ents.every((e) => e.layer === 'EL-ONELINE') && ents.every((e) => e.type !== 'insert'), 'the picture is plain geometry on EL-ONELINE, never symbols');
  const texts = ents.filter((e) => e.type === 'text').map((e) => e.s);
  ok(['-Q1', '-Q2', '-Q3', '-M1', '-T1', 'Main 63 A', 'Volta B63-3P', 'Fan 4 kW', 'Supply', 'M'].every((s) => texts.includes(s)), 'tags, descriptions, parts and the supply are written', texts.join(' | '));
  const xs = ents.flatMap((e) => (e.type === 'line' ? [e.x1, e.x2] : e.type === 'circle' ? [e.cx] : e.type === 'text' ? [e.x] : [])), ys = ents.flatMap((e) => (e.type === 'line' ? [e.y1, e.y2] : e.type === 'circle' ? [e.cy] : []));
  ok(Math.min(...xs) >= 30 && Math.max(...xs) <= 400 && Math.min(...ys) >= 52 && Math.max(...ys) <= 269, 'everything inside the sheet\'s drawing area');
  // the conductor strokes: three short oblique lines on the run into the motor
  const mAt = ents.find((e) => e.type === 'text' && e.s === 'M');
  const strokes = ents.filter((e) => e.type === 'line' && near(Math.abs(e.x2 - e.x1), 3) && near(Math.abs(e.y2 - e.y1), 2.4) && near((e.x1 + e.x2) / 2, mAt.x) && e.y1 < mAt.y + 20);
  ok(strokes.length === 3, 'three strokes across the run into the motor (three conductors)', String(strokes.length));
  // placed: one undo step, a new sheet, nothing that the lists would count
  const u = doc.undoStack.length, before = L.M.scan(doc).devices.length;
  const sheet = OL.placeOneline(doc, plan, { title: 'Single-line diagram', note: 'aid' });
  const m2 = L.M.scan(doc);
  ok(doc.undoStack.length === u + 1 && doc.layouts.length === 2 && sheet.entities.size > 40 && m2.devices.length === before && m2.sheets.filter((s) => s.frame).length === 2, 'placed on a new framed sheet in one undo step; the device count of the project does not change');
  ok(doc.layers.has('EL-ONELINE') && [...sheet.entities.values()].some((e) => e.type === 'insert' && e.attrs?.TITLE === 'Single-line diagram'), 'layer EL-ONELINE; the title block says what it is');
}
{
  // a single-phase feeder: breaker → fuse, one conductor; a contactor's main contact and its overload carry the coil's tag and the next one
  const { doc, place, wire } = sheetDoc(1);
  place(0, 'breaker', 60, 200, { TAG: '-F1' });
  place(0, 'fuse', 60, 160, { TAG: '-F2' });
  wire(0, [[60, 195], [60, 165]]);
  wire(0, [[60, 230], [60, 205]]);
  place(0, 'coil', 60, 120, { TAG: '-K5' });                         // control: the fuse feeds a coil
  wire(0, [[60, 155], [60, 125]]);
  const plan = OL.onelinePlan(L.M.scan(doc));
  const f2 = plan.nodes.find((n) => n.tag === '-F2');
  ok(plan.counts.devices === 2 && plan.links.length === 1 && plan.links[0].from.endsWith('-F1') && plan.links[0].to.endsWith('-F2') && plan.links[0].n === 1 && f2.taps === 1 && plan.nodes[0].supply === 1, 'a single-pole feeder: one conductor from breaker to fuse; the coil below the fuse is a tap to control, not a device', JSON.stringify(plan.links) + ' taps ' + f2.taps);
  ok(OL.onelinePlan(L.M.scan(new Doc())).nodes.length === 0 && OL.onelineEnts(OL.onelinePlan(L.M.scan(new Doc()))).length === 0, 'an empty drawing gives an empty plan');
}
{
  const doc = await buildSample({ ...L, reports: false });
  const plan = OL.onelinePlan(L.M.scan(doc));
  const tags = plan.nodes.map((n) => n.tag).sort().join();
  const link = (a, b) => plan.links.find((l) => l.from.endsWith(a) && l.to.endsWith(b));
  ok(tags === '-F3,-K1,-M1,-Q1' && link('-Q1', '-K1')?.n === 3 && link('-K1', '-M1')?.n === 3 && plan.nodes.find((n) => n.tag === '-Q1').supply === 3, 'the sample project: supply (3) → -Q1 → -K1 → through the terminals → -M1, three conductors each; the control fuse -F3 stands alone', tags + ' ' + JSON.stringify(plan.links));
  ok(plan.nodes.find((n) => n.tag === '-K1').kind === 'contactor' && plan.nodes.find((n) => n.tag === '-K1').devices.length === 1, 'the contactor is its main contact only: the coil and the auxiliary contacts are control');
}

section('EC.2 for EC.5: boards, circuits, cables and loads as an electrical exchange file');
{
  const X = await import(pathToFileURL(path.join(ROOT, 'lib/elecx/exchange.js')).href);
  ok(JSON.stringify(EX.parseCable('NYM-J 3x2.5')) === '{"cores":3,"sizeMm2":2.5,"size":"2.5"}' && EX.parseCable('H07RN-F 4G1,5').sizeMm2 === 1.5 && EX.parseCable('6 mm²').sizeMm2 === 6 && EX.parseCable('flex').sizeMm2 === null, 'a cable text gives cores and size when it says them (3x2.5, 4G1,5, 6 mm²), else nothing');
  const doc = await buildSample({ ...L, reports: false });
  const model = L.M.scan(doc), inst = L.IN.installation(doc, model), lengths = L.IN.cableLengths(doc, model, inst);
  const ids = new Map();
  const idOf = (item) => ids.get(item.uid) || ids.set(item.uid, 'el-' + String(ids.size + 1).padStart(4, '0')).get(item.uid);
  const r = EX.buildExchange({ doc, model, inst, lengths, idOf, at: '2026-11-24T21:00:00Z' });
  const v = X.validate(r.doc);
  ok(v.ok, 'lane lowvolt\'s validator (lib/elecx validate) accepts the file', JSON.stringify(v.errors.slice(0, 3)));
  ok(r.doc.format === X.FORMAT && r.doc.version === X.VERSION && r.doc.origin.tool === 'electrical' && r.doc.sources.length === 0, 'format name and version are the ones lib/elecx defines');
  const onBoard = [...inst.circuits.values()].filter((c) => c.board);
  ok(r.doc.panels.length === inst.boards.length && r.doc.panels[0].tag === 'DB1' && r.doc.panels[0].volts === 230 && r.doc.circuits.length === onBoard.length && r.doc.cables.length === onBoard.length && r.doc.loads.length === onBoard.reduce((s, c) => s + c.loads.length, 0), 'one panel per board, one circuit and one cable per circuit on a board, one load per device', JSON.stringify([r.doc.panels.length, r.doc.circuits.length, r.doc.loads.length]));
  const c1 = onBoard[0], x1 = r.doc.circuits.find((c) => c.number === c1.name), k1 = r.doc.cables.find((k) => k.id === x1.cable), len = lengths.get(c1.name);
  ok(x1.volts === c1.voltage && x1.device.ratingA === (c1.breaker || null) && x1.loads.length === c1.loads.length && x1.poles === 1 && x1.phase.length === 1 && near(r.doc.loads.filter((l) => x1.loads.includes(l.id)).reduce((s, l) => s + l.watts, 0), c1.watts), 'a circuit carries its voltage, breaker, phase and loads; the loads\' watts add up to the circuit\'s', JSON.stringify(x1));
  ok(len && len.routed ? near(k1.lengthM, len.metres, 1e-3) : k1.lengthM === null, 'the cable length is the routed length in metres (null when the circuit is not routed)', String(k1.lengthM));
  const three = [...inst.circuits.values()].find((c) => /3P|L1L2L3/i.test(c.phase));
  ok(!three || r.doc.circuits.find((c) => c.number === three.name).phase === 'ABC', 'a three-phase circuit is phase ABC with three poles');
  // the same drawing again gives the same ids; a renamed circuit keeps its id (matching is by id only)
  const again = EX.buildExchange({ doc, model, inst, lengths, idOf, at: '2026-11-24T21:00:00Z' });
  ok(JSON.stringify(again.doc) === JSON.stringify(r.doc) && X.diff(r.doc, again.doc).length === 0, 'building it twice gives the same file (no differences by lib/elecx diff)');
  // something comes back: a bigger breaker and cable for the first circuit
  const back = JSON.parse(JSON.stringify(r.doc));
  back.circuits.find((c) => c.id === x1.id).device.ratingA = 20;
  back.cables.find((k) => k.id === x1.cable).sizeMm2 = 4;
  back.circuits.push({ ...back.circuits[0], id: 'lv-notours' });
  let res;
  const u = doc.undoStack.length;
  doc.change('apply', () => { res = EX.applyExchange(doc, inst, back, idOf); });
  const inst2 = L.IN.installation(doc, L.M.scan(doc)), c1b = inst2.circuits.get(c1.name);
  ok(res.changed === 1 && res.unknown === 1 && c1b.breaker === 20 && doc.undoStack.length === u + 1, 'applying a returned file sets the breaker on the circuit matched by id; circuits we do not have are counted, not made', JSON.stringify(res) + ' ' + c1b.breaker + ' ' + c1b.cable);
  ok(EX.parseCable(c1b.cable).sizeMm2 === 4, 'and the cable size in the circuit\'s cable text', c1b.cable);
  // no board: nothing to exchange
  const empty = EX.buildExchange({ doc: new Doc(), model: L.M.scan(new Doc()), inst: { boards: [], circuits: new Map(), loads: [] }, idOf });
  ok(empty.doc === null, 'a drawing with no board gives null');
}

section('EC.2: ELONELINE and the exchange in CadCraft');
{
  const G = await load('geom.js'), Cmd = await load('commands.js'), CA = await load('addons/cadcraft-api.js'), A = await load('addons.js');
  const X = await import(pathToFileURL(path.join(ROOT, 'lib/elecx/exchange.js')).href);
  const doc = await buildSample({ ...L, reports: false });
  const log = [];
  const host = { cursor: { x: 0, y: 0 }, selection: new Set(), print: (s) => log.push(String(s)), prompt: () => {}, setSelection: (s) => { host.selection = new Set(s); }, preview: () => {},
    pickAt: () => null, pickWindow: () => [], zoomExtents: () => {}, zoomWindow: () => {}, props: { schedule: () => {} } };
  void G;
  const eng = new Cmd.Engine(doc, host);
  const settle = async () => { for (let i = 0; i < 10; i++) await new Promise((r) => setTimeout(r, 0)); };
  const type = async (...lines) => { for (const l of lines) { eng.text(l); await settle(); } };
  const mem = new Map();
  const started = await CA.startAddons({ doc, engine: eng, host, print: host.print, redraw: () => {}, pickFile: async () => null, download: async () => {}, openDrawing: async () => {},
    base: pathToFileURL(path.join(APP, 'addons') + '/').href, storage: { getItem: (k) => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: (k) => mem.delete(k) }, packages: A.packageStore(null), noGlobal: true,
    fetchJson: async (u) => { try { return JSON.parse(fs.readFileSync(fileURLToPath(u), 'utf8')); } catch { return null; } }, importer: (u) => import(u) });
  ok(Cmd.lookup('ELONELINE') && Cmd.lookup('ELOL')?.name === 'ELONELINE' && Cmd.commandRegistry.owner('ELONELINE') === 'electrical' && !/^cmd\./.test(Cmd.commandList().find((c) => c.name === 'ELONELINE')?.help || 'cmd.'), 'ELONELINE (ELOL) is registered with help in words');
  const sheets = doc.layouts.length, u = doc.undoStack.length;
  await type('ELONELINE');
  ok(doc.layouts.length === sheets + 1 && doc.undoStack.length === u + 1 && log.some((l) => /^Single-line diagram on sheet .+: 4 devices, 2 runs, 0 busbars, 1 incoming supplies\.$/.test(l)), 'ELONELINE draws the sample\'s single line on a new sheet, one undo step, and says what it found', log.slice(-1).join());
  const texts = [...doc.layouts[doc.layouts.length - 1].entities.values()].filter((e) => e.type === 'text').map((e) => e.s);
  ok(['-Q1', '-K1', '-M1', '-F3', 'Pump 1.5 kW', 'Supply', 'Control'].every((s) => texts.includes(s)) && texts.some((s) => /^Made from the schematic/.test(s)), 'with the devices, the pump\'s description, the supply, the control tap and the note that it is an aid');
  doc.undo();
  ok(doc.layouts.length === sheets, 'undo takes the sheet away');
  const ex = started.exporters().find((x) => x.id.endsWith('exchange'));
  const u2 = doc.undoStack.length;
  const first = JSON.parse(await ex.write(doc));
  ok(X.validate(first).ok && first.panels[0].tag === 'DB1' && first.circuits.length >= 3 && first.circuits.every((c) => /^el-[0-9a-z]{10}$/.test(c.id)) && doc.undoStack.length === u2 + 1, 'the exchange export validates; ids are made once and kept in the drawing (one undo step)', JSON.stringify(X.validate(first).errors.slice(0, 2)));
  ok(first.ext.electrical.cables.some((k) => k.tag === '-W1') && first.ext.electrical.devices.some((d) => d.tag === '-Q1' && d.kind === 'breaker'), 'the schematic\'s cables and power devices ride along under ext.electrical');
  const second = JSON.parse(await ex.write(doc));
  ok(doc.undoStack.length === u2 + 1 && X.diff(first, second, { panels: null, circuits: null, cables: null, loads: null }).length === 0 && JSON.stringify(first.circuits.map((c) => c.id)) === JSON.stringify(second.circuits.map((c) => c.id)), 'a second export changes nothing in the drawing and gives the same ids');
  // rename a circuit: same id, the name is a change
  const M2 = L.M.scan(doc), inst = L.IN.installation(doc, M2), c = [...inst.circuits.values()].find((x) => x.def);
  doc.change('rename', () => doc.update(c.def.id, { ...c.def.e, attrs: { ...c.def.e.attrs, DESC: 'Renamed' } }, c.def.space.map));
  const third = JSON.parse(await ex.write(doc));
  const d = X.diff(first, third, { circuits: ['name'] });
  ok(d.length === 1 && d[0].change === 'changed' && d[0].fields[0].to === 'Renamed', 'a circuit whose description changes is the same circuit, changed (not a new one)', JSON.stringify(d));
  await started.loader.setEnabled('electrical', false);
}
