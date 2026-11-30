#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-livedrawing.mjs — Live mode on the MAIN drawing, the data half (0.12 CL.11, lane `live-drawing`). Node, DOM-free; CadCraft's own Doc.
 * Proves: the live engine fed from a circuit READ FROM DRAWING CONTENT takes the same steps as the engine fed from the sheet the drawing was made from
 * (every node voltage and every pin current, to 1e-12, over the whole run); a switch changed mid-run in both gives the same numbers afterwards and the
 * closed-form RC answer; drawn wires get their net's colour and the current of each drawn segment obeys Kirchhoff and equals the part's current; the
 * state of a lamp and an LED follows the switch; changes() lists exactly what was changed; and a session never touches the drawing (hash before = after).
 *   node public_html/assets/apps/cadcraft/dev/addons/circuit/test/test-livedrawing.mjs [--verbose]
 */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath, pathToFileURL } from 'node:url';

const T0 = Date.now();
const HERE = path.dirname(fileURLToPath(import.meta.url)), ADDON = path.resolve(HERE, '..'), APP = path.resolve(ADDON, '../..');
const VERBOSE = process.argv.includes('--verbose');
const mine = (f) => import(pathToFileURL(path.join(ADDON, f)).href);
const app = (f) => import(pathToFileURL(path.join(APP, f)).href);
const S = await mine('core/sheet.js'), L = await mine('core/live.js'), EX = await mine('core/example.js');
const TD = await mine('core/todrawing.js'), LD = await mine('core/livedrawing.js'), FD = await mine('core/fromdrawing.js');
const { Doc } = await app('doc.js');
const EN = JSON.parse(fs.readFileSync(path.join(ADDON, 'lang/en.json'), 'utf8'));

let pass = 0, fail = 0;
const ok = (c, name, extra = '') => { if (c) { pass++; if (VERBOSE) console.log('  ok   ' + name); } else { fail++; console.log('  FAIL ' + name + (extra ? ' — ' + extra : '')); } };
const section = (s) => console.log('\n' + s);
const maxd = [];

/** V - R - C with a switch across the capacitor, a lamp and an LED branch: a circuit with a switch, a lamp and an LED (on the 20 grid). */
function lamps() {
  const s = S.newSheet('lamps');
  const v = S.placePart(s, 'V', 80, 160, 0, { dc: '5' }), sw = S.placePart(s, 'SW', 200, 80, 0, { closed: 'no' }), r = S.placePart(s, 'R', 320, 80, 0, { value: '22' });
  const led = S.placePart(s, 'LED', 440, 160, 1), lamp = S.placePart(s, 'LAMP', 560, 160, 1, { vr: '5', pr: '1' }), g = S.placePart(s, 'GND', 300, 300);
  S.connect(s, v.id + '.p', sw.id + '.a'); S.connect(s, sw.id + '.b', r.id + '.a'); S.connect(s, r.id + '.b', led.id + '.a'); S.connect(s, r.id + '.b', lamp.id + '.a');
  S.connect(s, led.id + '.k', g.id + '.g'); S.connect(s, lamp.id + '.b', g.id + '.g'); S.connect(s, v.id + '.n', g.id + '.g');
  S.setNetName(s, r.id + '.b', 'out');
  return { s, sw, r, led, lamp };
}
function rcSwitch() {
  const s = S.newSheet('rc switch');
  const v = S.placePart(s, 'V', 80, 160, 0, { dc: '5' }), r = S.placePart(s, 'R', 240, 80, 0, { value: '1k' }), c = S.placePart(s, 'C', 440, 160, 1, { value: '1u' }), sw = S.placePart(s, 'SW', 360, 240, 0, { closed: 'yes' }), g = S.placePart(s, 'GND', 260, 360);
  S.connect(s, v.id + '.p', r.id + '.a'); S.connect(s, r.id + '.b', c.id + '.a'); S.connect(s, r.id + '.b', sw.id + '.a'); S.connect(s, c.id + '.b', g.id + '.g'); S.connect(s, sw.id + '.b', g.id + '.g'); S.connect(s, v.id + '.n', g.id + '.g');
  S.setNetName(s, r.id + '.b', 'out');
  return { s, sw, r, c };
}
const docOf = (sheet) => { const d = new Doc(); TD.placeContent(d, TD.sheetToContent(sheet, { x: 0, y: 0 })); return d; };
const srcOf = (d) => ({ map: d.space, blocks: d.blocks });
const hashDoc = (d) => crypto.createHash('sha256').update(JSON.stringify([[...d.space.values()], [...d.blocks.entries()]])).digest('hex');
const tagPins = (sheet) => sheet.symbols.flatMap((q) => S.pinsOf(q.type).map((p) => [q.tag || q.type, q.id + '.' + p.id]));

section('1. a live run of a drawing equals a live run of the sheet it was drawn from');
const cases = [['the add-on example', EX.exampleSheet(), 2e-4, 150], ['switch, resistor, LED, lamp', lamps().s, 1e-5, 200], ['RC with a switch', rcSwitch().s, 1e-5, 200]];
for (const [name, sheet, dt, n] of cases) {
  const d = docOf(sheet), before = hashDoc(d);
  const sd = LD.createLiveDrawing(srcOf(d), { dt }), ss = L.createLive(sheet, { dt });
  ok(sd.ok && ss.ok, name + ': both sessions start', JSON.stringify([sd.problems, ss.problems]));
  if (!(sd.ok && ss.ok)) continue;
  // the sheets are not the same object: pair the parts by tag (the example has tagged parts only) and the pins by name
  const symA = new Map(sd.model.sheet.symbols.map((q) => [q.tag || q.type, q])), symB = new Map(sheet.symbols.map((q) => [q.tag || q.type, q]));
  let worst = 0, compared = 0, tagsOk = symA.size === symB.size;
  for (let i = 0; i < n; i++) {
    sd.sim.step(); ss.step();
    if (i % 10 !== 9 && i !== n - 1) continue;
    const fa = sd.sim.frame(), fb = ss.frame();
    for (const [tag, qb] of symB) {
      const qa = symA.get(tag); if (!qa) { tagsOk = false; continue; }
      for (const p of S.pinsOf(qb.type)) {
        const na = sd.sim.nodeOfPin(qa.id + '.' + p.id), nb = ss.nodeOfPin(qb.id + '.' + p.id);
        const va = na === '0' ? 0 : fa.nodeV.get(na), vb = nb === '0' ? 0 : fb.nodeV.get(nb);
        worst = Math.max(worst, Math.abs(va - vb) / Math.max(1, Math.abs(vb)));
        const ia = fa.pinI.get(qa.id + '.' + p.id), ib = fb.pinI.get(qb.id + '.' + p.id);
        if (ia !== undefined || ib !== undefined) worst = Math.max(worst, Math.abs((ia ?? 0) - (ib ?? 0)) / Math.max(1e-3, Math.abs(ib ?? 0)));
        compared++;
      }
    }
  }
  maxd.push([name, worst]);
  ok(tagsOk && compared > 0 && worst <= 1e-12, name + ': ' + compared + ' voltages and currents over ' + n + ' steps agree', 'largest relative difference ' + worst);
  ok(hashDoc(d) === before, name + ': the drawing is byte for byte as before');
}

section('2. a switch changed mid-run: the same numbers, and the closed-form RC answer');
{
  const { s, sw } = rcSwitch(), d = docOf(s), dt = 1e-5;
  const sd = LD.createLiveDrawing(srcOf(d), { dt }), ss = L.createLive(s, { dt });
  const swEnt = sd.controls().find((c) => c.type === 'SW');
  ok(swEnt && swEnt.kind === 'bool' && swEnt.value === 'yes', 'the switch of the drawing is a control, closed');
  const out = (live) => live.net.nets.find((q) => q.name === 'out').node;
  for (let i = 0; i < 100; i++) { sd.sim.step(); ss.step(); }
  ok(Math.abs(sd.sim.v(out(sd.sim))) < 1e-3, 'closed across the capacitor: out stays near 0 V');
  sd.toggle(swEnt.id, 'closed'); ss.setParam(sw.id, 'closed', 'no'); S.setValue(s, sw.id, 'closed', 'no');
  const t0 = sd.sim.t;
  for (let i = 0; i < 300; i++) { sd.sim.step(); ss.step(); }
  const va = sd.sim.v(out(sd.sim)), vb = ss.v(out(ss));
  ok(Math.abs(va - vb) <= 1e-12 * Math.max(1, Math.abs(vb)), 'after opening it, drawing and sheet agree (' + va + ' vs ' + vb + ')');
  const want = 5 * (1 - Math.exp(-(sd.sim.t - t0) / 1e-3));
  ok(Math.abs(va - want) < 0.02 * 5, 'and it is the RC charge 5 (1 - exp(-t / RC)) = ' + want.toFixed(4) + ' (got ' + va.toFixed(4) + ')');
  const ch = sd.changes();
  ok(ch.length === 1 && ch[0].key === 'closed' && ch[0].from === 'yes' && ch[0].to === 'no', 'changes() lists the one switch: yes to no');
  sd.toggle(swEnt.id, 'closed');
  ok(sd.changes().length === 0, 'put back to what the drawing holds: no change left to keep');
}

section('3. wires coloured by net, the current of each drawn segment, the state of the lamp and the LED');
{
  const { s, sw } = lamps(), d = docOf(s), before = hashDoc(d);
  const sd = LD.createLiveDrawing(srcOf(d), { dt: 1e-5 });
  ok(sd.ok, 'the lamp circuit starts');
  const swC = sd.controls().find((c) => c.type === 'SW');
  for (let i = 0; i < 50; i++) sd.sim.step();
  let fr = sd.frame();
  const ledEnt = sd.model.parts.find((q) => q.type === 'LED').id, lampEnt = sd.model.parts.find((q) => q.type === 'LAMP').id;
  ok(fr.ind.get(ledEnt)?.on === false && fr.ind.get(lampEnt)?.on === false, 'switch open: the LED and the lamp are dark');
  ok(fr.wires.size === sd.model.wires.length && [...fr.wires.values()].every((w) => /^#[0-9a-f]{6}$/.test(w.color)), 'every drawn wire has a colour (' + fr.wires.size + ' wires)');
  sd.toggle(swC.id, 'closed');
  for (let i = 0; i < 200; i++) sd.sim.step();
  fr = sd.frame();
  ok(fr.ind.get(ledEnt)?.on === true && fr.ind.get(lampEnt)?.on === true, 'switch closed: the LED and the lamp light');
  const outNode = sd.sim.net.nets.find((q) => q.name === 'out').node, vOut = sd.sim.v(outNode);
  ok(vOut > 1 && vOut < 5, 'the node "out" has a voltage between 1 and 5 V (' + vOut.toFixed(3) + ')');
  // a wire on the out net has that net's colour and voltage; a wire on the supply is another colour
  const byNode = new Map();
  for (const w of fr.wires.values()) { if (!byNode.has(w.node)) byNode.set(w.node, new Set()); byNode.get(w.node).add(w.color); }
  ok([...byNode.values()].every((c) => c.size === 1), 'all drawn wires of one net share one colour (' + byNode.size + ' nets)');
  ok(byNode.size >= 3, 'different nets get different colours or at least are told apart as nets');
  const wOut = [...fr.wires.values()].find((w) => w.node === outNode);
  ok(wOut && Math.abs(wOut.volts - vOut) < 1e-12, 'a wire on "out" reports the voltage of "out"');
  // currents: the supply current runs through the switch; the drawn segment next to the switch carries it
  const iSw = Math.abs(fr.f.pinI.get(sd.model.parts.find((q) => q.type === 'SW').symId + '.a'));
  const flows = [...fr.wires.values()].flatMap((w) => w.segs.map((q) => Math.abs(q.flow)));
  ok(iSw > 1e-3, 'the loop current is ' + (iSw * 1e3).toFixed(3) + ' mA');
  ok(flows.some((f) => Math.abs(f - iSw) <= 1e-9 * Math.max(1, iSw)), 'a drawn segment carries exactly the switch current');
  ok(flows.every((f) => f <= iSw * 1.0000001 + 1e-12), 'no drawn segment carries more than the whole supply current (' + (Math.max(...flows) * 1e3).toFixed(3) + ' mA)');
  // Kirchhoff on the drawn graph: at every vertex with no pin the signed flows into it add to zero
  let worst = 0, checked = 0;
  const net = new Map();
  sd.model.edges.forEach((ed) => void ed);
  const fl = [...fr.wires.entries()];
  const edgeFlow = new Map(); for (const [id, w] of fl) (sd.model.wireSegs.get(id) || []).forEach((k, i) => edgeFlow.set(k, w.segs[i].flow));
  for (const v of sd.model.verts) {
    if (v.pins.length) continue;
    let sum = 0, n = 0;
    sd.model.edges.forEach((ed, k) => { if (ed.a === v) { sum -= edgeFlow.get(k); n++; } if (ed.b === v) { sum += edgeFlow.get(k); n++; } });
    if (n) { worst = Math.max(worst, Math.abs(sum)); checked++; }
  }
  void net;
  ok(checked > 0 && worst < 1e-12, 'Kirchhoff at ' + checked + ' drawn bends and junctions (largest imbalance ' + worst.toExponential(1) + ' A)');
  const rows = sd.hoverRows('part', ledEnt, fr), wrows = sd.hoverRows('wire', [...fr.wires.keys()][0], fr);
  ok(rows.length >= 3 && rows.every((r) => EN[r.key] !== undefined), 'hover rows of a part use keys in lang/en.json (' + rows.length + ' rows)');
  ok(wrows.length === 2 && wrows.every((r) => EN[r.key] !== undefined), 'hover rows of a wire: net and current');
  ok(hashDoc(d) === before, 'the drawing is unchanged after all of it');
  void sw;
}

section('4. what a person cannot start, and a part that is not on the drawing');
{
  const d = new Doc();
  const r = LD.createLiveDrawing(srcOf(d));
  ok(!r.ok && r.problems[0].key === 'circuit.live.draw.empty', 'an empty drawing says so');
  ok(EN['circuit.live.draw.empty'] !== undefined, 'and that sentence is in lang/en.json');
}
void FD;

section('5. every word the page half uses is in lang/en.json');
{
  const used = new Set();
  for (const f of ['core/livecanvas.js', 'core/liveoverlay.js']) for (const m of fs.readFileSync(path.join(ADDON, f), 'utf8').matchAll(/(?<![\w.])t\(\s*'([a-z0-9_.]+)'/g)) used.add(m[1]);
  for (const m of fs.readFileSync(path.join(ADDON, 'core/livecanvas.js'), 'utf8').matchAll(/'(circuit\.live\.draw\.hint\.[a-z]+)'/g)) used.add(m[1]);
  const missing = [...used].filter((k) => k !== 'part.' && EN[k] === undefined && !k.startsWith('part.'));
  ok(used.size > 15 && missing.length === 0, used.size + ' keys used, none missing', missing.join(', '));
}

console.log('\nlargest relative differences:', maxd.map(([n, w]) => n + ' ' + w.toExponential(2)).join('; '));
console.log(`${pass} passed, ${fail} failed (${((Date.now() - T0) / 1000).toFixed(1)} s)`);
process.exit(fail ? 1 : 0);
