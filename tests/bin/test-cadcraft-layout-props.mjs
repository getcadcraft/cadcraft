#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-cadcraft-layout-props.mjs — a palette of a workspace layout with no "panel" tab shows what is put in it (workspace-cadcraft.js).
 *
 *   node bin/test-cadcraft-layout-props.mjs [--build dev|x.y] [--app <app folder>]
 *
 * Runs CadCraft's real workspace adapter in Node on a small stand-in page. The stand-in does what the shell's engine does with the panel
 * the palettes go in: with no "panel" tab, that panel's own sections step aside (ws-hide) until the layout ends. Checked for the palettes
 * of the layout files Simple, Focus and Docked (Docked has the tab), and of a person's own layouts with palettes in the left panel:
 *   - Properties and Parameters, moved into the Properties palette, are not left stepped aside, and a closed Parameters stays closed;
 *   - Layers, moved to the right panel or placed as a palette of its own, is not left stepped aside either;
 *   - a section that is not moved stays stepped aside;
 *   - leaving the layout puts every section back where it was, and switching back shows the palette again.
 */
import fs from 'node:fs';
import path from 'node:path';
import { registerHooks } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
const APP = opt('--app', null) || path.join(ROOT, 'public_html/assets/apps/cadcraft', opt('--build', 'dev'));
// the layout files: assets/layouts on the website's development tree, assets/workspaces in the packed repository's shell
const LAYOUTS = ['layouts', 'workspaces'].map((d) => path.join(ROOT, 'public_html/assets', d)).find((d) => fs.existsSync(path.join(d, 'simple.ccworkspace.json'))) || path.join(ROOT, 'public_html/assets/workspaces');

let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('  FAIL ' + m); } };

// ---- a stand-in page: just the DOM the adapter asks for ----
/** One part of a selector: tag, .class, [attr] and :not([attr]). */
const fits = (n, part) => (part.match(/:not\(\[[^\]]+\]\)|\[[^\]]+\]|\.[\w-]+|^[a-z]+/g) || []).every((p) => {
  if (p[0] === ':') return !fits(n, p.slice(5, -1));
  if (p[0] === '.') return n.classList.contains(p.slice(1));
  if (p[0] === '[') return n.getAttribute(p.slice(1, -1)) !== null;
  return n.tagName === p.toUpperCase();
});
/** A selector with descendant and child (>) steps, read from the right. */
const matches = (n, sel) => {
  const steps = sel.trim().split(/\s+/);
  const up = (node, i) => {
    if (i < 0) return true;
    if (steps[i] === '>') return !!node.parentNode && fits(node.parentNode, steps[i - 1]) && up(node.parentNode, i - 2);
    for (let a = node.parentNode; a; a = a.parentNode) if (fits(a, steps[i]) && up(a, i - 1)) return true;
    return false;
  };
  return fits(n, steps[steps.length - 1]) && up(n, steps.length - 2);
};
const camel = (k) => k.slice(5).replace(/-(\w)/g, (_, c) => c.toUpperCase());
class N {
  constructor(tag, attrs = {}, ...kids) {
    Object.assign(this, { tagName: tag.toUpperCase(), attrs: {}, dataset: {}, children: [], parentNode: null, className: '', hidden: false });
    for (const [k, v] of Object.entries(attrs)) if (k === 'class') this.className = v; else this.setAttribute(k, v);
    this.append(...kids);
  }
  get classList() {
    const all = () => this.className.split(' ').filter(Boolean);
    return {
      contains: (c) => all().includes(c),
      add: (c) => { this.className = [...new Set([...all(), c])].join(' '); },
      remove: (c) => { this.className = all().filter((x) => x !== c).join(' '); },
    };
  }
  setAttribute(k, v) { if (k.startsWith('data-')) this.dataset[camel(k)] = String(v); else this.attrs[k] = String(v); }
  getAttribute(k) { return (k.startsWith('data-') ? this.dataset[camel(k)] : this.attrs[k]) ?? null; }
  addEventListener() {}
  append(...kids) { for (const k of kids) { if (k instanceof N) { k.remove(); k.parentNode = this; } this.children.push(k); } }
  remove() { if (this.parentNode) this.parentNode.children.splice(this.parentNode.children.indexOf(this), 1); this.parentNode = null; }
  before(n) { n.remove(); n.parentNode = this.parentNode; this.parentNode.children.splice(this.parentNode.children.indexOf(this), 0, n); }
  after(n) { n.remove(); n.parentNode = this.parentNode; this.parentNode.children.splice(this.parentNode.children.indexOf(this) + 1, 0, n); }
  all() { return this.children.filter((c) => c instanceof N).flatMap((c) => [c, ...c.all()]); }
  querySelectorAll(s) { return this.all().filter((n) => matches(n, s)); }
  querySelector(s) { return this.querySelectorAll(s)[0] ?? null; }
}
const body = new N('body');
globalThis.document = {
  body,
  createElement: (tag) => new N(tag),
  createComment: () => new N('#comment'),
  addEventListener() {},
  querySelector: (s) => body.querySelector(s),
  querySelectorAll: (s) => body.querySelectorAll(s),
};
globalThis.window = { ccInput: { commands: [] } };
globalThis.MutationObserver = class { observe() {} };

// the shell's part of the adapter is stood in for; CadCraft's own part is the real module
const SHELL = 'data:text/javascript,export const fromInput = async () => ({});';
registerHooks({ resolve: (spec, ctx, next) => (spec === '/assets/js/app-workspace-input.js' ? { url: SHELL, shortCircuit: true } : next(spec, ctx)) });
const { createCadcraftWorkspace } = await import(pathToFileURL(path.join(APP, 'workspace-cadcraft.js')).href);

const sec = (name, cls, ...kids) => new N('section', { class: cls, ['data-' + name]: '' }, ...kids);
const layers = sec('layers-sec', 'cc-sec'), floors = sec('floors-sec', 'cc-sec');
const blocks = sec('blocks-sec', 'cc-sec');   // a section of the left panel that the adapter does not move
const props = sec('x-props-sec', 'cc-sec', new N('div', { 'data-props': '' }));
const params = sec('params-sec', 'cc-sec cc-params');
params.hidden = true;   // closed until the drawing has parameters, as the page has it
const other = sec('x-other', 'cc-sec');   // a section of the right panel that the adapter does not move
const left = new N('aside', { class: 'cc-panel cc-left' }, layers, floors, blocks);
const right = new N('aside', { class: 'cc-panel cc-right' }, props, params, other);
const root = new N('main', { class: 'cc' }, left, new N('section', { 'data-stage': '' }), right);
body.append(root);

const doc = { layouts: [], entities: new Map(), meta: {}, on() {} };
const made = await createCadcraftWorkspace({ root, doc, view: {}, engine: {}, cad: { addCommandHook() {} }, t: (k) => k });
ok(!!made, 'the adapter is made');
const { adapter } = made;

/** Drawn as far as the layout goes: no step-aside class on the node or above it, and it is in the page. */
const shown = (n) => { for (let a = n; a; a = a.parentNode) { if (a.classList.contains('ws-hide')) return false; if (a === body) return true; } return false; };
const within = (n, box) => { for (let a = n; a; a = a.parentNode) if (a === box) return true; return false; };
const kidsOf = (n) => n.children.filter((c) => c.tagName !== '#COMMENT');
const same = (a, b) => a.length === b.length && a.every((x, i) => x === b[i]);

/** Enter a layout in the engine's order (mount the palettes, the adapter's entered, then the first refresh). */
function enter(block) {
  const panels = { 'left-panel': left, 'right-panel': right };
  const host = panels[block.place], kids = kidsOf(host);
  const lower = block.lower || [];
  const upper = new N('div', { class: 'ws-palette-scroll' }), tabbed = new N('div', { class: 'ws-palette-scroll' });
  const palettes = new N('div', { class: 'ws-palettes' }, upper, tabbed);
  const moves = [];   // the engine's own moves, each with the place to go back to
  const move = (n, into) => { if (n.parentNode === into) return; if (n.parentNode) { const home = new N('#comment'); n.before(home); moves.push([n, home]); } into.append(n); };
  if (lower.includes('panel')) { const model = new N('div', { class: 'ws-model-slot' }); palettes.append(model); for (const k of kids) move(k, model); }
  else for (const k of kids) k.classList.add('ws-hide');
  host.append(palettes);
  const fill = (name, into) => { if (name && name !== 'panel') move(adapter.palettes[name].body(), into); };
  fill(block.upper, upper);
  const ctx = { has: (b) => b === 'palettes', block: () => block };
  adapter.entered(ctx);
  for (const n of lower) fill(n, tabbed);
  fill(block.upper, upper);
  return {
    palettes,
    leave() {
      adapter.leaving(ctx);
      for (const k of kids) k.classList.remove('ws-hide');
      for (const [n, home] of moves.reverse()) { home.after(n); home.remove(); }
      palettes.remove();
    },
  };
}
const file = (name) => JSON.parse(fs.readFileSync(path.join(LAYOUTS, name + '.ccworkspace.json'), 'utf8')).blocks.find((b) => b.block === 'palettes');
const own = (upper, lower) => ({ block: 'palettes', place: 'left-panel', upper, lower });

const CASES = [
  { name: 'Simple', block: file('simple'), tab: false },
  { name: 'Focus', block: file('focus'), tab: false },
  { name: 'Docked', block: file('docked'), tab: true },
  { name: 'own layout, Properties on the left', block: own('properties', []), tab: false },
  { name: 'own layout, Layers at the top', block: own('layers', ['browser']), tab: false },
  { name: 'own layout, Layers as a tab', block: own('browser', ['layers']), tab: false },
];
for (const c of CASES) {
  const names = [c.block.upper, ...(c.block.lower || [])];
  ok(names.includes('panel') === c.tab, c.name + ': ' + (c.tab ? 'has' : 'has no') + ' "panel" tab');
  for (const time of ['first time', 'after switching back']) {
    const { palettes, leave } = enter(c.block);
    const at = c.name + ', ' + time + ': ';
    if (names.includes('properties')) {
      const box = adapter.palettes.properties.body();
      ok(within(box, palettes) && within(props, box) && within(params, box), at + 'Properties and Parameters are in the Properties palette');
      ok(shown(props.querySelector('[data-props]')), at + 'the property grid is drawn');
      ok(shown(params), at + 'Parameters is not stepped aside');
    }
    ok(params.hidden === true, at + 'a closed Parameters section stays closed');
    if (names.includes('layers')) {
      ok(within(layers, palettes) && shown(layers), at + 'Layers is drawn in its palette');
      ok(!shown(floors) && !shown(blocks), at + 'what is not moved stays stepped aside');
    } else if (c.block.place === 'left-panel' && names.includes('properties') && !c.tab) {
      ok(layers.parentNode === right && shown(layers) && shown(floors), at + 'Layers and Floors are drawn in the right panel');
      ok(!shown(blocks), at + 'what is not moved stays stepped aside');
    } else if (!c.tab) {
      ok(!shown(other), at + 'what is not moved stays stepped aside');
    }
    leave();
    ok(same(kidsOf(left), [layers, floors, blocks]) && same(kidsOf(right), [props, params, other]), at + 'leaving puts every section back');
  }
}

console.log(`\ncadcraft layout palettes: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
