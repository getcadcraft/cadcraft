#!/usr/bin/env node
// SPDX-License-Identifier: Apache-2.0
/** test-cadcraft-rightmenu-own.mjs: entries of your own in CadCraft's right-click menu (rightmenu-cad.js, lab build). */
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const APP = path.join(ROOT, 'public_html/assets/apps/cadcraft/dev');
const load = (f) => import(pathToFileURL(path.join(APP, f)).href);
{
  const { registerHooks } = await import('node:module');
  const imports = JSON.parse(fs.readFileSync(path.join(APP, 'manifest.json'), 'utf8')).imports || {};
  registerHooks({ resolve(spec, ctx, next) { const m = spec === 'proj4' && imports[spec]; return m ? { url: pathToFileURL(path.join(ROOT, 'public_html', m)).href, shortCircuit: true } : next(spec, ctx); } });
}
const I18n = await load('i18n.js');
I18n.init({ strings: JSON.parse(fs.readFileSync(path.join(APP, 'lang/en.json'), 'utf8')) });
const { Doc } = await load('doc.js');
const { Engine } = await load('commands.js');
const R = await load('rightmenu-cad.js');

let pass = 0, fail = 0;
const ok = (c, name, extra = '') => { if (c) pass++; else { fail++; console.log('  FAIL ' + name + (extra !== '' ? ' — ' + extra : '')); } };
const E = (name, text, o = {}) => ({ name, text, icon: '', group: '', shows: 'always', ...o });

// cleanOwnEntries
ok(R.cleanOwnEntries(null).length === 0 && R.cleanOwnEntries('x').length === 0 && R.cleanOwnEntries({ length: 3 }).length === 0, 'not a list: empty');
ok(R.cleanOwnEntries([null, 5, 'a', {}, { name: 'a' }, { name: 1, text: 'Z' }, { name: '  ', text: 'Z' }, { name: 'a', text: '' }]).length === 0, 'bad shapes dropped');
const c = R.cleanOwnEntries([{ name: 'n'.repeat(60), text: 'ZOOM ' + 'E'.repeat(300), icon: 'bi-evil"><x', group: 7, shows: 'sometimes', extra: 1 }, E('a\nb', 'ZOOM E', { icon: 'bi-star', group: 'g'.repeat(50), shows: 'none' })]);
ok(c[0].name.length === 40 && c[0].text.length === 200 && c[0].icon === '' && c[0].group === '' && c[0].shows === 'always' && Object.keys(c[0]).length === 5, 'capped; unknown icon and shows fall back');
ok(c[1].name === 'a b' && c[1].icon === 'bi-star' && c[1].group.length === 40 && c[1].shows === 'none', 'control characters out; known values kept');
ok(R.cleanOwnEntries(Array.from({ length: 55 }, (_, i) => E('e' + i, 'ZOOM E'))).length === 40, '40 entries at most');

// ownItems: groups, order, shows, unknown command
const list = [E('g1a', 'ZOOM E', { group: 'Mine' }), E('plain', 'ZOOM P'), E('g2', 'REGEN', { group: 'Other' }), E('g1b', 'UNDO', { group: 'Mine' }),
  E('sel', 'ERASE', { shows: 'selected' }), E('none', 'ZOOM E', { shows: 'none' }), E('bad', 'NOTACOMMAND 1'), E('lisp', '(command "ZOOM")', { group: 'Gone' })];
const flat = (items) => items.map((x) => (x.heading !== undefined ? '#' + x.heading : x.label)).join(' ');
ok(flat(R.ownItems(list, false)) === 'plain none #Mine g1a g1b #Other g2', 'nothing selected: ungrouped first, groups in list order', flat(R.ownItems(list, false)));
ok(flat(R.ownItems(list, true)) === 'plain sel #Mine g1a g1b #Other g2', 'with a selection', flat(R.ownItems(list, true)));
ok(R.ownItems(list, false)[0].icon === 'none' && !R.isOwnCommand('NOTACOMMAND') && R.isOwnCommand('z e'), 'no icon stays blank; aliases are commands');

// menuEntries: asking, selection, none
const doc = new Doc();
let line; doc.change('add', () => { line = doc.add({ type: 'line', layer: '0', x1: 0, y1: 0, x2: 5, y2: 0 }).id; doc.addLayer?.({ name: 'WALLS' }); });
if (!doc.layers.has('WALLS')) doc.layers.set('WALLS', { ...doc.layers.get('0'), name: 'WALLS' });
const idle = { waiting: null, busy: false, last: null, optionText: (o) => o.label };
const extra = [{ label: 'addon', command: 'ZOOM E' }];
const menu = (engine, sel) => R.menuEntries({ engine, doc, selection: new Set(sel), extra, own: list });
for (const sel of [[], [line]]) {
  const m = menu(idle, sel), labels = m.map((x) => x.label ?? x.heading ?? x), at = labels.indexOf('plain');
  ok(at > 1 && m[at - 1] === 'sep' && labels.indexOf('addon') > labels.indexOf('g2') && m[labels.indexOf('addon') - 1] === 'sep', 'own block after a separator, before the add-on block (' + sel.length + ' selected)', labels.join(' '));
}
ok(!menu({ ...idle, waiting: { kind: 'point', opts: {} } }, []).some((x) => x.own || x.heading !== undefined), 'none while a command asks');
ok(!menu({ ...idle, busy: true }, [line]).some((x) => x.own || x.heading !== undefined), 'none while a command runs');

// the line "To walls": CHPROP LA WALLS, then Enter at its list of options; one undo step
{
  const log = [];
  const host = { cursor: { x: 0, y: 0 }, selection: new Set([line]), print: (s) => log.push(s), prompt: () => {}, setSelection: (s) => { host.selection = new Set(s); }, preview: () => {} };
  const eng = new Engine(doc, host);
  const tick = () => new Promise((r) => setTimeout(r, 0));
  const before = doc.undoStack.length;
  for (const w of ['CHPROP', 'LA', 'WALLS']) { eng.text(w); await tick(); }
  ok(eng.waiting?.kind === 'keyword' && eng.waiting.opts?.none === true, 'CHPROP is left at its optional list', eng.waiting?.kind);
  eng.text(''); await tick();
  ok(!eng.busy && !eng.waiting && doc.get(line).layer === 'WALLS' && doc.undoStack.length === before + 1, 'Enter ends it: layer changed, one undo step', log.join(' | '));
}
console.log(pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
