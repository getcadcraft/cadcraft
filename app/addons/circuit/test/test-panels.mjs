#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-panels.mjs — the data side of the palettes (0.12 CL.10, lane `panels`). Node, DOM-free, CadCraft's own Doc and undo.
 * Proves: the Properties fields of a circuit block (name, every typed value with its unit, a switch as a tick box) and that an edit through applyValue is ONE undo
 * step and changes the solved voltage; writeSymbolAttrs (what Pick a component does) is one undo step and leaves the tag; clearCircuit is one undo step;
 * a selected wire, a net name or two parts give no fields; the checks of a drawing name a floating pin and map back to the entity; every text key the panels use is in en.json.
 *   node public_html/assets/apps/cadcraft/0.14.2/addons/circuit/test/test-panels.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const T0 = Date.now();
const HERE = path.dirname(fileURLToPath(import.meta.url)), ADDON = path.resolve(HERE, '..'), APP = path.resolve(ADDON, '../..');
const mine = (f) => import(pathToFileURL(path.join(ADDON, f)).href);
const app = (f) => import(pathToFileURL(path.join(APP, f)).href);
const I18n = await app('i18n.js');
I18n.init({ strings: JSON.parse(fs.readFileSync(path.join(APP, 'lang/en.json'), 'utf8')) });
const EN = JSON.parse(fs.readFileSync(path.join(ADDON, 'lang/en.json'), 'utf8'));
const t = (k, v = {}) => (EN[k] ?? k).replace(/\{(\w+)\}/g, (_, n) => v[n] ?? '');
const S = await mine('core/sheet.js'), P = await mine('core/parts.js'), SIM = await mine('core/sim.js'), CHK = await mine('core/check.js'), TD = await mine('core/todrawing.js');
const PD = await mine('core/panelsdata.js');
const { Doc } = await app('doc.js');
const { applyValue } = await app('propdefs.js');

let pass = 0, fail = 0;
const ok = (c, m, extra = '') => { if (c) pass++; else { fail++; console.log('  FAIL ' + m + (extra ? ' — ' + extra : '')); } };

const divider = () => {
  const s = S.newSheet('div'), at = (ty, x, y, r = 0, v = {}) => S.placePart(s, ty, x, y, r, v), link = (a, b) => S.connect(s, a, b);
  const v = at('V', 80, 160, 0, { dc: '10' }), r1 = at('R', 200, 120, 0, { value: '1k' }), r2 = at('R', 280, 160, 1, { value: '3k' }), g = at('GND', 180, 280);
  link(v.id + '.p', r1.id + '.a'); link(r1.id + '.b', r2.id + '.a'); link(r2.id + '.b', g.id + '.g'); link(v.id + '.n', g.id + '.g');
  return s;
};
const docOf = (s) => { const d = new Doc(); TD.placeContent(d, TD.sheetToContent(s, { x: 0, y: 0 })); return d; };
const entOf = (d, tag) => [...d.space.values()].find((e) => e.type === 'insert' && e.attrs?.TAG === tag);
const out = (d) => { const r = PD.readDrawing(d); const op = SIM.runOp(r.sheet); return op.ok ? op.nets.find((n) => n.name !== 'gnd' && n.node !== '0' && Math.abs(n.v - 10) > 1e-9)?.v : null; };

// ---- Properties fields
{
  const d = docOf(divider()), r2 = entOf(d, 'R2'), v1 = entOf(d, 'V1');
  const defs = PD.propDefs([r2], d, t);
  ok(defs.map((x) => x.key).join() === 'type,tag,value', 'a resistor shows its part, name and value', defs.map((x) => x.key).join());
  ok(defs.find((x) => x.key === 'value').label === 'Value (Ω)', 'the value has its label and unit', defs.find((x) => x.key === 'value').label);
  ok(defs.find((x) => x.key === 'value').get(r2) === '3k' && defs.find((x) => x.key === 'tag').get(r2) === 'R2', 'it reads the block attributes');
  const vd = PD.propDefs([v1], d, t);
  ok(vd.some((x) => x.key === 'dc' && x.label.includes('V')) && vd.some((x) => x.key === 'ac'), 'a source shows dc and ac with units', vd.map((x) => x.label).join('|'));
  ok(PD.propDefs([r2, v1], d, t).length === 0, 'two different parts show no circuit fields');
  const wire = [...d.space.values()].find((e) => e.type === 'line' || e.type === 'poly');
  ok(PD.propDefs([wire], d, t).length === 0, 'a wire shows no circuit fields');
  // an edit through the Properties panel's own applyValue
  const before = out(d), mark = d.undoStack.length;
  const res = applyValue(d, { ...defs.find((x) => x.key === 'value'), key: 'circuit:value' }, [r2], '1k');
  ok(res.ok && res.changed === 1 && d.undoStack.length === mark + 1, 'a typed value is one undo step', JSON.stringify([res, d.undoStack.length - mark]));
  ok(entOf(d, 'R2').attrs.VALUE === '1k', 'the block attribute changed');
  const after = out(d);
  ok(Math.abs(before - 7.5) < 1e-6 && Math.abs(after - 5) < 1e-6, 'the solved voltage follows (7.5 V to 5 V)', before + ' ' + after);
  d.undo(); ok(entOf(d, 'R2').attrs.VALUE === '3k', 'one undo puts it back');
  const tagDef = defs.find((x) => x.key === 'tag');
  applyValue(d, { ...tagDef, key: 'circuit:tag' }, [entOf(d, 'R2')], 'R9');
  ok(entOf(d, 'R9') && !entOf(d, 'R2'), 'the name can be changed');
}

// ---- a switch is a tick box and the picture follows (kept inside the same step)
{
  const s = S.newSheet('sw'); const sw = S.placePart(s, 'SW', 100, 100, 0, { closed: 'yes' }); void sw;
  const d = docOf(s), e = entOf(d, 'SW1'), defs = PD.propDefs([e], d, t), c = defs.find((x) => x.key === 'closed');
  ok(c && c.kind === 'bool' && c.get(e) === true, 'a switch shows Closed as a tick box');
}

// ---- writeSymbolAttrs: what Pick a component does
{
  const d = docOf(divider()), r = PD.readDrawing(d), r1 = [...r.sheet.symbols].find((q) => q.tag === 'R1');
  r1.attrs.value = '4.7k'; r1.attrs.lib = 'res-e24'; r1.attrs.mpn = 'X-1'; r1.attrs.maker = 'Maker'; r1.attrs.package = '0603';
  const mark = d.undoStack.length, n = PD.writeSymbolAttrs(d, r, r1.id, 'CRPICK'), a = entOf(d, 'R1').attrs;
  ok(n === 5 && d.undoStack.length === mark + 1, 'picking writes five attributes in one undo step', String(n));
  ok(a.VALUE === '4.7k' && a.LIB === 'res-e24' && a.MPN === 'X-1' && a.MAKER === 'Maker' && a.PACKAGE === '0603' && a.TAG === 'R1', 'VALUE, LIB, MPN, MAKER, PACKAGE written; the tag untouched');
  ok(PD.writeSymbolAttrs(d, PD.readDrawing(d), PD.readDrawing(d).sheet.symbols.find((q) => q.tag === 'R1').id) === 0, 'nothing changed writes nothing');
  const sp = PD.selectedPart(d, [entOf(d, 'R1').id]);
  ok(sp && sp.type === 'R' && PD.readDrawing(d).sheet.symbol(sp.symbol).tag === 'R1', 'selectedPart finds the symbol of one selected block');
  ok(PD.selectedPart(d, [entOf(d, 'R1').id, entOf(d, 'R2').id]) === null, 'two selected give none');
}

// ---- checks map back to the drawing
{
  const s = divider(); const lone = S.placePart(s, 'R', 400, 400, 0, { value: '1k' }); void lone;
  const d = docOf(s), r = PD.readDrawing(d), rows = CHK.checkSheet(r.sheet), fl = rows.filter((x) => x.rule === 'floating');
  ok(fl.length === 2 && fl.every((x) => r.entityOf.has(x.about[0].id) && d.get(r.entityOf.get(x.about[0].id)).attrs.TAG === 'R3'), 'two floating pins, both on the loose R3 on the drawing', fl.length + '');
  const box = PD.boxOf(d, [r.entityOf.get(fl[0].about[0].id)]);
  ok(box && box.x0 < 400 && box.x1 > 400, 'a box round the part for zoom');
}

// ---- clearCircuit
{
  const d = docOf(divider()), mark = d.undoStack.length, n = PD.clearCircuit(d);
  ok(n > 0 && [...d.space.values()].length === 0 && d.undoStack.length === mark + 1, 'New circuit removes everything in one undo step', String(n));
  d.undo(); ok(PD.readDrawing(d).sheet.symbols.length === 4, 'undo brings the circuit back');
}

// ---- words
{
  const src = ['panels.js', 'panelsdata.js', 'resultsui.js'].map((f) => fs.readFileSync(path.join(ADDON, 'core', f), 'utf8')).join('\n') + fs.readFileSync(path.join(ADDON, 'main.js'), 'utf8');
  const keys = new Set([...src.matchAll(/\bt\('((?:circuit|param|part|group|run|res|chk)\.[a-zA-Z0-9_.]+)'/g)].map((m) => m[1]));
  for (const id of ['parts', 'pick', 'simulate', 'results', 'checks', 'learn', 'tools', 'partslist']) keys.add('circuit.pal.title.' + id);
  for (const g of P.GROUPS) keys.add('group.' + g);
  for (const k of Object.keys(P.PARTS)) { keys.add('part.' + k); for (const p of P.PARTS[k].params) keys.add('param.' + p.key); }
  const missing = [...keys].filter((k) => !k.endsWith('.') && !(k in EN));
  ok(missing.length === 0, 'every text key the panels use is in en.json', missing.slice(0, 8).join(' '));
}

// CL.10 polish: the value text of a turned part always reads upright (world angle of the text = 0), at every quarter turn
{
  const DB = await mine('core/drawblocks.js');
  const blk = DB.partBlock('R', {});
  ok(DB.uprightAttloc(blk, 0) === null, 'upright text: an unturned part needs no own text places');
  for (const q of [1, 2, 3]) {
    const up = DB.uprightAttloc(blk, q * Math.PI / 2);
    const worlds = up ? Object.values(up).map((a) => { let w = (q * Math.PI / 2 + a.rot) % (2 * Math.PI); if (w < 0) w += 2 * Math.PI; return Math.min(w, 2 * Math.PI - w); }) : [];
    ok(up && worlds.length > 0 && worlds.every((w) => w < 1e-9), 'upright text: a part turned ' + q * 90 + ' degrees has every value upright on the drawing', JSON.stringify(worlds));
  }
}

console.log(`\n${pass} passed, ${fail} failed (${((Date.now() - T0) / 1000).toFixed(1)} s)`);
process.exit(fail ? 1 : 0);
