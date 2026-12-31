#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-cadcraft-decimal-comma.mjs — a decimal comma typed where one number is asked is read as a decimal, never dropped and never cut off.
 * DOM-free, in Node.
 *
 *   node bin/test-cadcraft-decimal-comma.mjs [--build dev|x.y] [--verbose]
 *
 * "1,5" is 1.5: in a table cell a formula names, a tag, a lineweight, a box of a dialog, a number box (an English browser drops the comma
 * there: 15). "1,200" is 1200 where the language writes a decimal point and 1.2 where it writes a decimal comma. A table made before this
 * keeps what it shows until a text is typed in it, and its formulas come through a DWG. A point stays x,y.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const arg = (k) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : null; };
const VERBOSE = process.argv.includes('--verbose');
const APP = path.join(ROOT, 'public_html/assets/apps/cadcraft', arg('--build') || 'dev');
const load = (f) => import(pathToFileURL(path.join(APP, f)).href);
const I18N = await load('i18n.js');
const strings = JSON.parse(fs.readFileSync(path.join(APP, 'lang/en.json'), 'utf8'));
const lang = (locale) => I18N.init({ locale, strings });
lang('en');
const { Doc } = await load('doc.js');
const { Engine } = await load('commands.js'); await load('tables-cmd.js');
const DC = await load('decimalcomma.js');
const T = await load('tables.js'), C = await load('tables-cad.js');
const TAGS = await load('tags.js');
const { saveDwg } = await load('dwg-save.js'), { readDwg } = await load('dwg/read.js'), { importDwg } = await load('dwg-import.js');

let pass = 0, fail = 0;
const ok = (cond, msg, extra) => { if (cond) { pass++; if (VERBOSE) console.log('  ok  ' + msg); } else { fail++; console.log('  FAIL ' + msg + (extra !== undefined ? ' — ' + JSON.stringify(extra) : '')); } };
const head = (s) => console.log('== ' + s);

// ---- a table: one column of numbers, one of formulas ----
const NUMBERS = ['1,5', '2.25', '0,500', '1,250', '1,250.5', '1,234,567', '12.5', '-0,25', ',5', '1.234,5', '1,2,3', '5,', '45%', '1, 5'];
const table = (cells = NUMBERS) => {
  let rec = T.newTable({ rows: cells.length, cols: 2, title: false, header: false });
  cells.forEach((s, r) => { rec = T.setCell(rec, r, 0, s); });
  return rec;
};
const show = (rec, r = 0, c = 1) => T.display(rec)[r][c];
const sum = (rec, src) => show(T.setCell(rec, 0, 1, src));

head('a table cell a formula names');
const rec = table();
ok(sum(rec, '=Sum(A1:A2)') === '3.75', 'Sum of 1,5 and 2.25 is 3.75, not 2.25', sum(rec, '=Sum(A1:A2)'));
ok(sum(rec, '=A1*2') === '3', '1,5 times 2 is 3', sum(rec, '=A1*2'));
ok(sum(rec, '=A3*2') === '1', '0,500 times 2 is 1, not 1000', sum(rec, '=A3*2'));
ok(sum(rec, '=Average(A1:A2)') === '1.875' && sum(rec, '=Count(A1:A2)') === '2', 'Average and Count take it too', [sum(rec, '=Average(A1:A2)'), sum(rec, '=Count(A1:A2)')]);
ok(sum(rec, '=A8+A9') === '0.25', '-0,25 and ,5', sum(rec, '=A8+A9'));
ok(sum(rec, '=A4') === '1250' && sum(rec, '=A5') === '1250.5' && sum(rec, '=A6') === '1234567' && sum(rec, '=A7') === '12.5', 'thousands and a point as before', [4, 5, 6, 7].map((n) => sum(rec, '=A' + n)));
ok(sum(rec, '=max(1,5)') === '5' && sum(rec, '=Sum(A1,A2)') === '3.75', 'in a function the comma still separates', [sum(rec, '=max(1,5)'), sum(rec, '=Sum(A1,A2)')]);
ok(sum(rec, '=Sum(A10:A14)') === '0', '1.234,5, 1,2,3, 45% and "1, 5" are no numbers', sum(rec, '=Sum(A10:A14)'));
ok(T.display(rec)[0][0] === '1,5' && T.display(rec)[2][0] === '0,500', 'the cells keep the text that was typed');
lang('de');
ok(sum(rec, '=A4') === '1250' && sum(rec, '=Sum(A1:A2)') === '3.75', 'the same in a language that writes a decimal comma: the drawing shows one total', sum(rec, '=A4'));
lang('en');

head('a table made before this');
const old = { ...JSON.parse(JSON.stringify(T.setCell(T.setCell(rec, 0, 1, '=Sum(A1:A2)'), 1, 1, '=A3*2'))), v: 1 };
const clean = T.cleanTable(old);
const both = (r) => [show(r, 0), show(r, 1)];
ok(both(clean).join() === '2.25,1000', 'shows what it showed', both(clean));
ok(both(T.setColWidth(clean, 0, 99)).join() === '2.25,1000' && both(T.insertRows(clean, 5)).join() === '2.25,1000' && both(T.setCell(clean, 0, 0, null, { a: 'ML' })).join() === '2.25,1000' && both(T.setCell(clean, 0, 0, '1,5')).join() === '2.25,1000',
  'a width, a row, an alignment and a cell left as it was change no total', [both(T.setColWidth(clean, 0, 99)), both(T.insertRows(clean, 5)), both(T.setCell(clean, 0, 0, null, { a: 'ML' })), both(T.setCell(clean, 0, 0, '1,5'))]);
ok(both(T.setCell(clean, 6, 0, '')).join() === '2.25,1000', 'nor does a cell that is emptied', both(T.setCell(clean, 6, 0, '')));
ok(both(T.setCell(clean, 6, 0, '13')).join() === '3.75,1', 'typing in it reads its commas', both(T.setCell(clean, 6, 0, '13')));

/** A drawing with this table, saved as DWG and opened again. → its record */
const through = (record) => {
  const doc = new Doc();
  C.addTable(doc, record, { x: 0, y: 0 });
  const back = new Doc();
  back.load(importDwg(readDwg(saveDwg(doc, { version: '2018' }).bytes), { versionTag: 'x' }));
  const ent = [...back.model.values()].find((e) => C.tableOf(e, back));
  return ent && C.tableOf(ent, back);
};
for (const [name, record, want] of [['an older table', clean, '2.25,1000'], ['a new table', T.setCell(T.setCell(rec, 0, 1, '=Sum(A1:A2)'), 1, 1, '=A3*2'), '3.75,1']]) {
  let back = null, err = null;
  try { back = through(record); } catch (e) { err = String(e?.stack || e).slice(0, 300); }
  const cell = back?.cells[0][1], src = typeof cell === 'string' ? cell : cell?.s;
  ok(src === '=Sum(A1:A2)' && both(back).join() === want, name + ' comes through a DWG with its formulas and its values', err ?? [src, back && both(back)]);
}

head('a tag');
const tag = (kind, raw) => { const r = TAGS.checkValue({ name: 'W', kind, values: [], blocks: [] }, raw); return r.ok ? r.value : 'refused: ' + r.why; };
ok(tag('number', '2,5') === '2.5' && tag('number', '12.5') === '12.5', '2,5 is 2.5', tag('number', '2,5'));
ok(tag('number', '1,250') === '1250' && tag('integer', '1,250') === '1250', '1,250 is 1250, not 1.25', [tag('number', '1,250'), tag('integer', '1,250')]);
ok(tag('length', '1,234.5') === '1234.5', '1,234.5 is read', tag('length', '1,234.5'));
ok(tag('number', '1,2,3') === 'refused: number' && tag('number', '1.234,5') === 'refused: number', '1,2,3 and 1.234,5 are refused', [tag('number', '1,2,3'), tag('number', '1.234,5')]);
ok(tag('text', '1,5') === '1,5', 'a text tag keeps its text', tag('text', '1,5'));

head('the command line');
const doc = new Doc();
const said = [], host = { cursor: { x: 0, y: 0 }, selection: new Set(), print: (s) => said.push(s), prompt() {}, preview() {}, setSelection: (s) => { host.selection = new Set(s); } };
const engine = new Engine(doc, host);
const type = async (...list) => { for (const x of list) { engine.text(x); await new Promise((r) => setTimeout(r, 0)); } };
await type('LWEIGHT', '0,35');
ok(doc.current.lineweight === 0.35, 'LWEIGHT 0,35 is 0.35 mm, not 0', doc.current.lineweight);
await type('LWEIGHT', '0.5');
ok(doc.current.lineweight === 0.5, 'LWEIGHT 0.5 as before', doc.current.lineweight);
await type('LINE', '1,5', '@2,3', '');
await type('CIRCLE', '0,0', '1.2', 'CIRCLE', '9,0', '1.7', 'QSELECT', 'circle', 'radius', '>', '1,5');
ok(host.selection.size === 1 && doc.get([...host.selection][0])?.r === 1.7, 'QSELECT radius > 1,5 finds the circle of 1.7 and not the one of 1.2', [...host.selection].map((id) => doc.get(id)?.r));
const line = [...doc.model.values()].find((e) => e.type === 'line');
ok(line && [line.x1, line.y1, line.x2, line.y2].join() === '1,5,3,8', 'a point is still x,y', line && [line.x1, line.y1, line.x2, line.y2]);
// TABLEDIT on a table: type a text in a cell → what the table shows then, and whether the line about its commas came
const told = strings['tables.edit.commas'];
const tableEdit = async (record, cell, text) => {
  const ent = C.addTable(doc, record, { x: 500, y: 0 });
  host.selection = new Set([ent.id]); said.length = 0;
  await type('TABLEDIT', cell, text, '');
  const shown = both(C.tableOf(doc.get(ent.id), doc)).join();
  doc.change('ERASE', () => doc.remove(ent.id));
  return [shown, !!told && said.includes(told)];
};
let got = await tableEdit(clean, 'A7', '13');
ok(got.join() === '3.75,1,true', 'an older table that starts to count its commas says so', got);
got = await tableEdit({ ...T.setCell(T.setCell(table(['1', '2', '3']), 0, 1, '=Sum(A1:A2)'), 1, 1, '=A3*2'), v: 1 }, 'A3', '4');
ok(got.join() === '3,8,false', 'one without decimal commas says nothing', got);
got = await tableEdit(T.setCell(T.setCell(rec, 0, 1, '=Sum(A1:A2)'), 1, 1, '=A3*2'), 'A7', '13');
ok(got.join() === '3.75,1,false', 'nor does a table that counts them already', got);

head('the boxes of the dialogs');
if (!DC.typedNumber) ok(false, 'decimalcomma.js has no typedNumber: the dialogs read 1,250 as 1.25');
else {
  const is = (text, want) => ok(Object.is(DC.typedNumber(text), want), JSON.stringify(text) + ' is ' + want, DC.typedNumber(text));
  is('1,5', 1.5); is('0,25', 0.25); is(' -0,15 ', -0.15); is(',5', 0.5); is('0,500', 0.5); is('1234,567', 1234.567); is('12.5', 12.5); is('1e3', 1000);
  is('1,250', 1250); is('500,000', 500000); is('1,234.5', 1234.5); is('1,250,400.25', 1250400.25); is('5,', 5); is('5.', 5); is('', 0);
  is('1.234,5', NaN); is('1,2,3', NaN); is('1, 5', NaN); is('abc', NaN); is('1,,5', NaN); is(undefined, NaN); is(12.5, 12.5);
  const lead = (text, want) => ok(Object.is(DC.leadingNumber(text), want), JSON.stringify(text) + ' starts with ' + want, DC.leadingNumber(text));
  lead('0,35 mm', 0.35); lead('2.5pt', 2.5); lead('1,234.5', 1234.5); lead('mm', NaN); lead('1,2,3', NaN);
  lang('de');
  is('1,250', 1.25); is('1,234.5', 1234.5); is('1,5', 1.5); is('1,250,400.25', 1250400.25);
  lang('en');
  DC.setDecimalComma(true);
  is('1,250', 1.25); is('1,234.5', 1234.5);
  DC.setDecimalComma(false);
}

head('a number box (<input type="number">)');
let BOX = null;
try { BOX = await load('decimalcomma-boxes.js'); } catch { BOX = null; }
if (!BOX) ok(false, 'decimalcomma-boxes.js not found: an English browser reads 1,5 in a number box as 15');
else {
  const heard = {};
  BOX.mountNumberBoxes({ addEventListener: (type, fn) => { heard[type] = fn; } }, { browserComma: false });
  class Event_ { constructor(type) { this.type = type; } preventDefault() { this.defaultPrevented = true; } stopImmediatePropagation() { this.stopped = true; } }
  const page = { activeElement: null, defaultView: { Event: Event_, getComputedStyle: () => ({ width: '' }) }, createElement: () => new Input() };
  class Input {
    #v = ''; #told = ''; #attrs = {}; #on = []; #own = '';   // #told: what the last change (or the page's own code) left, as the browser keeps it
    tagName = 'INPUT'; type = 'number'; dataset = {}; style = { width: '' }; offsetWidth = 0; readOnly = false; ownerDocument = page; min = ''; max = ''; step = ''; required = false;
    seen = [];   // what the app's own code hears: the event and the value it finds
    get value() { return this.#v; }
    set value(v) { this.#v = this.#told = String(v); }
    get validationMessage() { return this.#own || (this.type === 'number' && this.#v !== '' && this.max !== '' && Number(this.#v) > Number(this.max) ? 'too large' : ''); }
    setCustomValidity(s) { this.#own = s; }
    stepUp() { this.#v = String(Number(this.#v) + Number(this.step || 1)); }
    stepDown() { this.#v = String(Number(this.#v) - Number(this.step || 1)); }
    getAttribute(k) { return this.#attrs[k] ?? null; }
    setAttribute(k, v) { this.#attrs[k] = String(v); }
    removeAttribute(k) { delete this.#attrs[k]; }
    addEventListener(type, fn) { this.#on.push([type, fn]); }
    removeEventListener(type, fn) { this.#on = this.#on.filter(([t, f]) => t !== type || f !== fn); }
    dispatchEvent(e) { for (const [t, fn] of [...this.#on]) if (t === e.type && !e.stopped) fn(e); if (!e.stopped && (e.type === 'input' || e.type === 'change')) this.seen.push(e.type + ' ' + this.value); return e; }
    select() {}
    setSelectionRange() {}
    focus() { page.activeElement = this; heard.focusin({ target: this }); }
    typed(text) { this.#v = text; this.dispatchEvent(new Event_('input')); }   // what a person typed: into the box as it then is
    changed() { if (this.#v !== this.#told) { this.#told = this.#v; this.dispatchEvent(new Event_('change')); } }   // the browser's own change: only when typing changed it
    key(k) { const e = new Event_('keydown'); e.key = k; this.dispatchEvent(e); if (k === 'Enter') this.changed(); return e; }
    wheel(deltaY) { const e = new Event_('wheel'); e.deltaY = deltaY; return this.dispatchEvent(e); }
    leave() { this.changed(); page.activeElement = null; this.dispatchEvent(new Event_('blur')); this.dispatchEvent(new Event_('focusout')); }
  }
  const enter = (text, was = '7', set = {}) => { const box = Object.assign(new Input(), set); box.value = was; box.focus(); box.typed(text); const during = [box.type, box.value, box.validationMessage]; box.leave(); return { box, during }; };
  let { box, during } = enter('1,5');
  ok(during[0] === 'text' && during[1] === '1.5' && during[2] === '', 'while it is typed the box reads 1,5 as 1.5', during);
  ok(box.type === 'number' && box.value === '1.5' && box.seen.join() === 'input 1.5,change 1.5', 'then it is a number box again with 1.5', [box.type, box.value, box.seen]);
  ({ box } = enter('1,200')); ok(box.value === '1200', '1,200 is 1200, as the number box reads it', box.value);
  ({ box } = enter('12.5')); ok(box.value === '12.5' && box.getAttribute('data-numpad') === null && box.getAttribute('inputmode') === null, '12.5 as before, the box left as it was found', box.value);
  ({ box, during } = enter('1,2,3'));
  ok(during[1] === '' && during[2] === strings['props.err.number'], '1,2,3 is no number, and a form with it is not sent', during);
  ok(box.value === '7' && box.seen.join() === 'input ,input 7', 'the number before it stands again and no change is reported', [box.value, box.seen]);
  ({ box } = enter('')); ok(box.value === '' && box.seen.includes('change '), 'an emptied box is empty, as before', [box.value, box.seen]);
  ({ box, during } = enter('95', '10', { max: '90' })); ok(during[2] === 'too large' && box.value === '95', 'the limits of the box still hold', during);
  const at7 = () => { const b = new Input(); b.value = '7'; b.focus(); return b; };
  box = at7(); box.key('ArrowUp'); box.key('ArrowUp'); box.key('ArrowDown'); box.leave();
  ok(box.value === '8' && box.seen.join() === 'input 8,change 8,input 9,change 9,input 8,change 8', 'the arrow keys step it, each an input and a change', [box.value, box.seen]);
  box = at7(); box.wheel(-100); box.wheel(-100); ok(box.value === '9' && box.seen.join() === 'input 8,input 9', 'the wheel steps it, with no change yet', [box.value, box.seen]);
  box.leave(); ok(box.value === '9' && box.seen.slice(2).join() === 'change 9', 'one change tells the turns when the box is left', box.seen);
  box = at7(); box.wheel(-100); box.key('Enter'); box.leave(); ok(box.seen.join() === 'input 8,change 8', 'or when Enter is pressed, once', box.seen);
  box = at7(); box.wheel(-100); box.typed('8,5'); box.key('Enter'); box.leave(); ok(box.seen.join() === 'input 8,input 8.5,change 8.5', 'a number typed after a turn is one change', box.seen);
  box = at7(); box.wheel(-100); box.typed('8,5,5'); box.leave(); ok(box.value === '8' && box.seen.join() === 'input 8,input ,input 8,change 8', 'no number typed after a turn: the turn stands', [box.value, box.seen]);
  box = new Input(); box.addEventListener('wheel', (e) => { e.preventDefault(); box.value = '0.9'; }); box.value = '1'; box.focus(); box.wheel(100);
  ok(box.value === '0.9' && !box.seen.length, 'a box with steps of its own (the hatch scale) is stepped once, by them', [box.value, box.seen]);
  box = new Input(); box.dataset.npMode = ''; box.focus(); ok(box.type === 'number', 'a box the number pad is taking stays as it is');
  box = new Input(); box.focus(); box.dataset.npMode = 'decimal'; box.value = '-'; ok(box.value === '-', 'the number pad gets a half-typed entry back', box.value);
  const quiet = {};
  BOX.mountNumberBoxes({ addEventListener: (type, fn) => { quiet[type] = fn; } }, { browserComma: true });
  ok(!Object.keys(quiet).length, 'a browser that takes the comma itself is left alone');
}

console.log(`\ntest-cadcraft-decimal-comma: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
