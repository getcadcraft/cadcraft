#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-cadcraft-reviewnotes-idle.mjs — the marks of the review notes (reviewnotes-ui.js) look at every frame whether something
 * changed. While nothing does, they must leave the page alone: a write to it, even of the value it has, wakes what watches the page
 * (the toolbar measures itself, the buttons read their states). In Node, on a small stand-in page.
 *
 *   node bin/test-cadcraft-reviewnotes-idle.mjs [--build dev] [--verbose]
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
const APP = path.join(ROOT, 'public_html/assets/apps/cadcraft', opt('--build', 'dev'));
const VERBOSE = args.includes('--verbose');
const load = (f) => import(pathToFileURL(path.join(APP, f)).href);

let pass = 0, fail = 0;
const ok = (c, name, extra = '') => { if (c) { pass++; if (VERBOSE) console.log('  ok  ' + name); } else { fail++; console.log('  FAIL ' + name + (extra ? ' — ' + extra : '')); } };

// the stand-in page: every write to an element is counted, as a MutationObserver would hear it
let writes = 0;
class El {
  constructor(tag, props = {}, ...kids) {
    this.tag = tag; this.kids = kids; this._hidden = false; this.props = props;
    this.style = new Proxy({}, { set: (o, k, v) => { writes++; o[k] = v; return true; } });
    const names = new Set();
    this.classList = { toggle: (n, on) => { if (names.has(n) !== !!on) { writes++; if (on) names.add(n); else names.delete(n); } } };   // like the real one: no change, no write
  }
  set hidden(v) { writes++; this._hidden = v; }
  get hidden() { return this._hidden; }
  append(...k) { this.kids.push(...k); }
  replaceChildren(...k) { writes++; this.kids = k; }
  remove() {}
  addEventListener() {}
  querySelector() { return null; }
}
const frames = [];
globalThis.requestAnimationFrame = (f) => frames.push(f);
const frame = (n = 1) => { while (n--) for (const f of frames.splice(0)) f(0); };

const I18n = await load('i18n.js');
I18n.init({ strings: JSON.parse(fs.readFileSync(path.join(APP, 'lang/en.json'), 'utf8')) });
const { Doc } = await load('doc.js');
const { addNote, removeNote, notesOf } = await load('reviewnotes.js');
const { installReviewNotes } = await load('reviewnotes-ui.js');

const made = [];
const el = (tag, props, ...kids) => { const e = new El(tag, props, ...kids); made.push(e); return e; };
const doc = new Doc();
const canvas = Object.assign(new El('canvas'), { offsetLeft: 0, offsetTop: 0, clientWidth: 800, clientHeight: 600, parentElement: new El('div') });
const view = { cx: 0, cy: 0, zoom: 1, rot: 0, w: 800, h: 600, entered: null, toScreen: (x, y) => ({ x: 400 + x, y: 300 - y }) };
const engine = { busy: false };
installReviewNotes({ el, t: I18n.t, doc, host: {}, view, canvas, stage: new El('div'), ask() {}, download() {}, settings: {}, persist() {}, engine, focusCommandLine() {} });
const layer = made[0];
const during = (n) => { const was = writes; frame(n); return writes - was; };

frame(2);
ok(layer.hidden === true, 'a drawing with no notes: the layer of the marks is hidden');
ok(during(60) === 0, 'and 60 frames at rest write nothing to the page');
let moved = 0; for (let i = 0; i < 20; i++) { view.cx += 1; view.zoom *= 1.1; moved += during(1); }
ok(moved === 0, 'a pan or a zoom with no notes writes nothing either', String(moved));
ok(during(60) === 0, 'nor do the frames after it');

const one = addNote(notesOf(doc), { at: [10, 20], text: 'Check this size' });
doc.change('REVNOTE', () => doc.setMeta({ reviewNotes: one.list })); frame(1);
ok(layer.hidden === false && layer.kids.length === 1, 'a note: its mark shows on the next frame', JSON.stringify([layer.hidden, layer.kids.length]));
ok(during(60) === 0, 'and 60 frames at rest write nothing');
view.cx = 5;
ok(during(1) > 0 && during(60) === 0, 'a pan places the mark again, once');
engine.busy = true;
ok(during(60) === 1, 'a command that starts lets clicks through, once');
engine.busy = false; frame(1);

doc.change('REVNOTE_DELETE', () => doc.setMeta({ reviewNotes: removeNote(notesOf(doc), one.note.id) })); frame(1);
ok(layer.hidden === true && during(60) === 0, 'the last note removed: hidden again, and quiet');
doc.undo(); frame(1);
ok(layer.hidden === false && layer.kids.length === 1, 'undo brings the mark back');
ok(notesOf(new Doc()).length === 0 && notesOf(new Doc()) === notesOf(null), 'no notes is one and the same empty list');

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
