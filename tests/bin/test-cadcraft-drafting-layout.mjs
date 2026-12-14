#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-cadcraft-drafting-layout.mjs — the 2D Drafting interface style (issue 59).
 *   assets/workspaces/drafting2d.ccworkspace.json   reads through the layout format, every tool is one of CadCraft's commands,
 *                                                   Home and Annotate hold the panels in the classic order, the words exist
 *   app-workspace-format.js / -tools.js             a ribbon group's nameKey, large and slots; splits kept; a tab with no groups
 *                                                   is shown as the app fills it; other layouts' groups are shaped as before
 * Usage: node bin/test-cadcraft-drafting-layout.mjs [--build dev|x.y]
 */
import path from 'node:path';
import fs from 'node:fs';
import assert from 'node:assert/strict';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const i = process.argv.indexOf('--build');
const APP = path.join(ROOT, 'public_html/assets/apps/cadcraft', i >= 0 ? process.argv[i + 1] : 'dev');
const SHARED = path.join(ROOT, 'public_html/assets');
const load = (f) => import(pathToFileURL(f).href);
const json = (f) => JSON.parse(fs.readFileSync(f, 'utf8'));

const F = await load(path.join(SHARED, 'js/app-workspace-format.js'));
const T = await load(path.join(SHARED, 'js/app-workspace-tools.js'));
const { COMMANDS, STYLES } = await load(path.join(APP, 'input-cadcraft.js'));
const words = json(path.join(APP, 'lang/en.json'));
const has = (k) => (words.strings || words)[k] !== undefined;

const text = fs.readFileSync(path.join(SHARED, 'workspaces/drafting2d.ccworkspace.json'), 'utf8');
const read = F.importLayout(text);
assert.ok(read.layout, 'the layout reads: ' + (read.error || ''));
const block = (name) => read.layout.blocks.find((b) => b.block === name);
for (const b of ['menubar', 'ribbon', 'statusbar']) assert.ok(block(b), 'has the ' + b + ' block');
assert.equal(block('ribbon').slots, true);
const tabs = block('ribbon').tools.tabs;
const tab = (id) => tabs.find((t) => t.id === id).groups;
const names = (id) => tab(id).map((g) => g.name);
assert.deepEqual(names('t0'), ['Draw', 'Modify', 'Annotation', 'Layers', 'Block', 'Properties', 'Groups', 'Utilities', 'Clipboard', 'View']);
assert.deepEqual(names('t3'), ['Text', 'Dimensions', 'Leaders', 'Tables', 'Markup', 'Annotation Scaling']);

const known = new Set(COMMANDS.map((c) => c.id));
for (const t of tabs) for (const g of t.groups) {
  for (const id of g.tools) assert.ok(known.has(id), 'a CadCraft command: ' + id);
  for (const id of g.large) assert.ok(g.tools.includes(id), 'a large tool is in its group: ' + id);
  assert.equal(new Set(g.tools).size, g.tools.length, 'no tool twice in ' + g.name);
  assert.ok(has(g.nameKey), 'words for ' + g.nameKey);
}
assert.deepEqual(tab('t0')[0].large, ['draw.line', 'draw.pline', 'draw.circle', 'draw.arc']);
assert.deepEqual(tab('t0')[3].slots, ['layers']);
assert.deepEqual(tab('t0')[5].slots, ['color', 'linetype', 'lineweight']);
// every tab of the classic ribbon is still there
assert.deepEqual(tabs.map((t) => t.id).sort(), STYLES.drafting.tabs.map((_, n) => 't' + n).sort());

// shaped against what an app fills
const data = [
  { tab: 't0', label: 'Home', groups: [{ id: 'g0-0', label: 'Draw', large: ['draw.circle'], stacks: [], splits: { 'draw.circle': ['draw.circle', 'draw.circle-ttr'] } }] },
  { tab: 't1', label: 'Insert', groups: [{ id: 'g1-0', label: 'Block', large: ['blocks.insert'], stacks: [] }] },
];
const shaped = T.shapeRibbon(data, block('ribbon').tools, (k) => (k === 'input.m.draw' ? 'Zeichnen' : ''));
const home = shaped.find((t) => t.tab === 't0').groups;
assert.equal(home[0].label, 'Zeichnen', 'nameKey is translated');
assert.equal(home[1].label, 'Modify', 'the name stands in without words');
assert.deepEqual(home[0].large, tab('t0')[0].large);
assert.deepEqual(home[0].splits, { 'draw.circle': ['draw.circle', 'draw.circle-ttr'] });
assert.deepEqual(home[3].slots, ['layers']);
assert.equal(shaped.find((t) => t.tab === 't1').groups, data[1].groups, 'a tab with no groups stays the app\'s');
// a layout without the new keys shapes as before: the app's own large tools stay large
const plain = T.shapeRibbon(data, { tabs: [{ id: 't0', groups: [{ id: 'g0-0', tools: ['draw.circle', 'draw.line'] }] }] });
assert.deepEqual(plain[0].groups[0].large, ['draw.circle']);
assert.deepEqual(plain[0].groups[0].stacks, [['draw.line']]);
// a person's rename wins over the translated name
const renamed = T.editTools(block('ribbon').tools, { group: 'draw' }, { op: 'rename', name: 'Mine' }).spec.tabs[0].groups[0];
assert.equal(renamed.name, 'Mine');
assert.equal(renamed.nameKey, undefined);

// the ribbon pictures: Polyline is drawn as vertices and segments (never a pen), and every Home and Annotate tool has a drawing
const I = fs.readFileSync(path.join(APP, 'drafting-icons.js'), 'utf8');
assert.match(I, /'draw\.pline': '<path d="M5 26/);
assert.ok(!/vector-pen/.test(I));
assert.match(fs.readFileSync(path.join(APP, 'workspace-cadcraft.js'), 'utf8'), /ws-layout-drafting2d'\) \? draftingIcon/);

// the app and the dev shell offer it
assert.ok(json(path.join(APP, 'manifest.json')).workspaces.layouts.includes('drafting2d'));
const page = path.join(ROOT, '..', 'devshell/index.html');
if (fs.existsSync(page)) {
  const cfg = JSON.parse(fs.readFileSync(page, 'utf8').match(/<script type="application\/json" id="cc-workspace">([\s\S]*?)<\/script>/)[1]);
  assert.equal(cfg.builtins.drafting2d.replace(/\r\n/g, '\n'), text.replace(/\r\n/g, '\n'), 'the dev page carries the layout file as it is');
}
console.log('2D Drafting layout: ok');
