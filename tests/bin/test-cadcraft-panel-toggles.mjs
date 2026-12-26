#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-cadcraft-panel-toggles.mjs — the panel icons at the right end of the Model / layout tab row (FX.858, panel-toggles.js).
 *
 *   node bin/test-cadcraft-panel-toggles.mjs [--build dev|x.y] [--app <app folder>]
 *
 * Runs the real module in Node on a small stand-in page, with a stand-in for the shell's panels (window.ccShellPanels):
 *   - one button per panel with its own icon, its name as tooltip and screen-reader words, lit while the panel is open and not behind another tab;
 *   - one click closes and opens; a panel closed or folded elsewhere is followed; Enter and Space stay with the button;
 *   - in a workspace layout the icons stand beside the layout's own view tabs, one of two palettes can be put away alone,
 *     it stays away when the layout redraws or CadCraft restarts, reveal() and the Window menu bring it back, and a panel is never
 *     left empty, also when all its "More panels" tab holds is the folded Properties strip; an icon rail keeps a palette chosen;
 *   - the commands that ask for Properties call reveal(), and the styles that hide a closed palette and share the tab row are there;
 *   - phone and a screen with no tab row: no icons, and nothing stays closed without a way back.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
const APP = opt('--app', null) || path.join(ROOT, 'public_html/assets/apps/cadcraft', opt('--build', 'dev'));
const load = (f) => import(pathToFileURL(path.join(APP, f)).href);
const read = (f) => fs.readFileSync(path.join(APP, f), 'utf8');

let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('  FAIL ' + m); } };

// ---- a stand-in page: just the DOM the module asks for ----
const page = { root: null };
const camel = (k) => k.slice(5).replace(/-(\w)/g, (_, c) => c.toUpperCase());
const matches = (n, sel) => sel.split(',').some((s) => (s.trim().match(/\.[\w-]+|\[[^\]]+\]|^[a-z]+/g) || []).every((part) => {
  if (part[0] === '.') return n.classList.contains(part.slice(1));
  if (part[0] !== '[') return n.tagName === part.toUpperCase();
  const [k, v] = part.slice(1, -1).split('=');
  return v === undefined ? n.getAttribute(k) !== null : n.getAttribute(k) === v.replaceAll('"', '');
}));
class N {
  constructor(tag, attrs = {}, ...kids) {
    Object.assign(this, { tagName: tag.toUpperCase(), attrs: {}, dataset: {}, children: [], parentNode: null, on: {}, className: '', hidden: false });
    for (const [k, v] of Object.entries(attrs)) if (k === 'class') this.className = v; else this.setAttribute(k, v);
    this.append(...kids);
  }
  get classList() {
    const all = () => this.className.split(' ').filter(Boolean);
    return { contains: (c) => all().includes(c), toggle: (c, on) => { this.className = [...all().filter((x) => x !== c), ...(on ? [c] : [])].join(' '); } };
  }
  setAttribute(k, v) { if (k.startsWith('data-')) this.dataset[camel(k)] = String(v); else this.attrs[k] = String(v); }
  getAttribute(k) { return (k.startsWith('data-') ? this.dataset[camel(k)] : this.attrs[k]) ?? null; }
  toggleAttribute(k, on) { if (on) this.setAttribute(k, ''); else if (k.startsWith('data-')) delete this.dataset[camel(k)]; else delete this.attrs[k]; }
  append(...kids) { for (const k of kids) { if (k instanceof N) { k.remove(); k.parentNode = this; } this.children.push(k); } }
  remove() { if (this.parentNode) this.parentNode.children.splice(this.parentNode.children.indexOf(this), 1); this.parentNode = null; }
  after(n) { n.remove(); n.parentNode = this.parentNode; this.parentNode.children.splice(this.parentNode.children.indexOf(this) + 1, 0, n); }
  get previousElementSibling() { return this.parentNode?.children[this.parentNode.children.indexOf(this) - 1] ?? null; }
  get isConnected() { return this === page.root || !!this.parentNode?.isConnected; }
  closest(s) { return matches(this, s) ? this : this.parentNode?.closest(s) ?? null; }
  all() { return this.children.filter((c) => c instanceof N).flatMap((c) => [c, ...c.all()]); }
  querySelectorAll(s) { return s.startsWith(':scope > ') ? this.children.filter((c) => c instanceof N && matches(c, s.slice(9))) : this.all().filter((n) => matches(n, s)); }
  querySelector(s) { return this.querySelectorAll(s)[0] ?? null; }
  getClientRects() {   // what the stylesheets would not draw
    for (let n = this; n; n = n.parentNode) {
      if (n.hidden || n.classList.contains('shell-hidden') || n.getAttribute('data-cc-closed') !== null) return [];
      if (n.classList.contains('cc-ah-panel') && !n.classList.contains('cc-ah-open')) return [];
    }
    return [1];
  }
  addEventListener(type, f) { (this.on[type] ||= []).push(f); }
  fire(type, e = {}) { for (const f of this.on[type] || []) f(e); }
  focus() { page.focused = this; }
}
const html = new N('html'), body = new N('body');
globalThis.document = { createElement: (tag) => new N(tag), documentElement: html, body };
const queue = [], observers = [];
globalThis.requestAnimationFrame = (f) => queue.push(f);
globalThis.MutationObserver = class { constructor(f) { observers.push(f); } observe() {} };
const flush = () => { observers.forEach((f) => f()); queue.splice(0).forEach((f) => f()); };

/** CadCraft's page: two panels, the drawing with its tab row. win.ccShellPanels = the stand-in for the shell's panels. */
function makePage() {
  const layers = new N('section', { 'data-layers-sec': '' }), props = new N('div', { 'data-props': '' });
  const tablist = new N('div', { class: 'cc-tablist', 'data-tabs': '' }), add = new N('button', { class: 'cc-tab-add' });
  const nav = new N('nav', { class: 'cc-tabs' }, tablist, add);
  const left = new N('aside', { class: 'cc-panel cc-left' }, layers), right = new N('aside', { class: 'cc-panel cc-right' }, props);
  const stage = new N('section', { class: 'cc-stage' }, nav);
  const root = (page.root = new N('main', { class: 'cc' }, left, stage, right));
  root.ownerDocument = document;
  const state = { left: { id: 'left', hidden: false }, right: { id: 'right', hidden: false } };
  const asides = { left, right };
  const hide = (id, on) => { state[id].hidden = on; asides[id].classList.toggle('shell-hidden', on); };
  const win = new EventTarget();
  win.ccShellPanels = {
    panels: () => [state.left, state.right].map((p) => ({ pinned: false, tabbed: false, showing: !p.hidden, inWindow: false, win: null, ...p })),
    hide: (id) => hide(id, true),
    show: (id) => hide(id, false),
    activate: (id) => { state[id].showing = true; state[id === 'left' ? 'right' : 'left'].showing = false; },
    window: () => null,
  };
  return { root, nav, stage, left, right, layers, props, win, state };
}

/** A workspace layout on that page: Properties over the Project browser in the left panel, Layers moved right, its own view tabs. */
function mountLayout(p, { empty = false } = {}) {
  p.nav.classList.toggle('ws-hide', true);
  const viewtabs = new N('div', { 'data-ws-blk': 'viewtabs' }), region = new N('div', { class: 'ws-region ws-view-top' }, viewtabs);
  p.stage.append(region);
  const tabB = new N('button', { 'data-ws-lower': 'browser', 'aria-selected': 'true' }), tabM = new N('button', { 'data-ws-lower': 'model', 'aria-selected': 'false' });
  const slotB = new N('div', { class: 'ws-palette-scroll', 'data-ws-browser-scroll': '' }, new N('div', { 'data-ws-browser': '' }));
  // the panel's own content tab: a section of the app's, or (empty) only the Properties panel's folded auto-hide strip
  const slotM = new N('div', { class: 'ws-palette-scroll ws-model-slot', 'data-ws-model-scroll': '' }, new N('div', { class: empty ? 'cc-ah-tab' : 'cc-sec' }));
  slotM.hidden = true;
  const upper = new N('section', { 'data-ws-palette': 'properties' }, new N('div', { class: 'ws-palette-scroll', 'data-ws-properties-scroll': '' }, p.props));
  const split = new N('div', { class: 'ws-hsplit' });
  const lower = new N('section', { class: 'ws-browser' }, new N('div', { class: 'ws-lower-tabs' }, tabB, tabM), slotB, slotM);
  const box = new N('div', { class: 'ws-palettes' }, upper, split, lower);
  p.left.append(box);
  p.right.append(p.layers);
  p.win.addEventListener('cc-vector-palette', (e) => {   // the layout engine picks that palette's tab; a name with no tab gets the first
    const name = e.detail === 'model' || e.detail === 'panel' ? 'model' : 'browser';
    for (const b of [tabB, tabM]) b.setAttribute('aria-selected', String(b.dataset.wsLower === name));
    slotB.hidden = name !== 'browser';
    slotM.hidden = name !== 'model';
  });
  p.win.dispatchEvent(new Event('cc-workspace-drawn'));
  flush();
  return { viewtabs, region, box, upper, split, lower, tabB, tabM, slotB };
}

/** An icon-rail layout as pro-cad3 has it: the browser on top, Properties and "Drawing" as tabs below, and a column of buttons that chooses. */
function mountRail(p, { layersInside = false } = {}) {
  p.nav.classList.toggle('ws-hide', true);
  const viewtabs = new N('div', { 'data-ws-blk': 'viewtabs' });
  p.stage.append(new N('div', { class: 'ws-region ws-view-top' }, viewtabs));
  const rail = Object.fromEntries(['browser', 'properties', 'panel'].map((n, i) => [n, new N('button', { 'data-ws-rail': n, 'aria-selected': String(i === 0) })]));
  const tabP = new N('button', { 'data-ws-lower': 'properties', 'aria-selected': 'true' }), tabM = new N('button', { 'data-ws-lower': 'model', 'aria-selected': 'false' });
  const slotP = new N('div', { class: 'ws-palette-scroll', 'data-ws-properties-scroll': '' }, p.props);
  const slotM = new N('div', { class: 'ws-palette-scroll ws-model-slot', 'data-ws-model-scroll': '' }, layersInside ? p.layers : new N('div', { class: 'cc-sec' }));
  const upper = new N('section', { 'data-ws-palette': 'browser' }, new N('div', { class: 'ws-palette-scroll', 'data-ws-browser-scroll': '' }, new N('div', { 'data-ws-browser': '' })));
  const lower = new N('section', { class: 'ws-browser' }, new N('div', { class: 'ws-lower-tabs' }, tabP, tabM), slotP, slotM);
  const box = new N('div', { class: 'ws-palettes ws-railed' }, new N('div', { class: 'ws-rail' }, ...Object.values(rail)), upper, lower);
  p.left.append(box);
  if (!layersInside) p.right.append(p.layers);
  const showLower = (name) => {
    const model = name === 'panel' || name === 'model';
    tabP.setAttribute('aria-selected', String(!model)); tabM.setAttribute('aria-selected', String(model));
    slotP.hidden = model; slotM.hidden = !model;
  };
  const showRail = (name) => {   // as the engine: a name with no button leaves none chosen; only a lower one moves the tabs
    for (const [n, x] of Object.entries(rail)) x.setAttribute('aria-selected', String(n === name));
    upper.hidden = name !== 'browser'; lower.hidden = name === 'browser';
    if (name !== 'browser') showLower(name);
  };
  showRail('browser');
  p.win.addEventListener('cc-vector-palette', (e) => showRail(e.detail));
  p.win.dispatchEvent(new Event('cc-workspace-drawn'));
  flush();
  return { rail, chosen: () => Object.keys(rail).filter((n) => rail[n].getAttribute('aria-selected') === 'true').join() };
}

const I18n = await load('i18n.js');
I18n.init({ strings: JSON.parse(read('lang/en.json')) });
const { mountPanelToggles, cleanClosed } = await load('panel-toggles.js');

const settings = { closedPanels: [] };
let saved = '';
const persist = () => { saved = JSON.stringify(settings); };
const dialog = new EventTarget();
let p = makePage();
let api = mountPanelToggles({ root: p.root, settings, persist, dialog, win: p.win });
const bar = () => p.root.querySelector('.cc-panel-toggles');
const btn = (id) => bar().querySelector('[data-panel-toggle="' + id + '"]');
const lit = () => ['browser', 'properties', 'layers'].map((id) => (btn(id).hidden ? '-' : btn(id).getAttribute('aria-pressed') === 'true' ? '1' : '0')).join('');
const click = (id) => { btn(id).fire('click'); flush(); };

// ---- CadCraft's own screen ----
ok(bar().parentNode === p.nav && bar().previousElementSibling.classList.contains('cc-tab-add') && !bar().closest('.cc-tablist'), 'at the end of the tab row, outside the scrolling tab list');
ok(bar().getAttribute('role') === 'group' && bar().getAttribute('aria-label') === I18n.t('ui.panel_toggles'), 'the group has a name for screen readers');
ok([['browser', 'ws.browser'], ['properties', 'ws.props'], ['layers', 'ui.layers']].every(([id, k]) => btn(id).getAttribute('title') === I18n.t(k) && btn(id).getAttribute('aria-label') === I18n.t(k) && btn(id).getAttribute('type') === 'button'), 'tooltip and screen-reader words are the panel names');
ok(new Set(bar().querySelectorAll('button').map((b) => b.querySelector('i').className)).size === 3, 'each its own icon');
ok(lit() === '-11', 'no project browser on this screen; the other two lit: ' + lit());
click('layers');
ok(p.left.classList.contains('shell-hidden') && lit() === '-10', 'one click closes Layers');
click('layers');
ok(!p.left.classList.contains('shell-hidden') && lit() === '-11' && page.focused === btn('layers'), 'one click opens it again, and the icon gets the focus back');
click('layers'); click('properties');
ok(lit() === '-00' && !bar().hidden, 'both closed: the icons stay');
click('layers'); click('properties');
p.win.ccShellPanels.hide('right'); flush();
ok(lit() === '-01', 'follows a panel closed by its own button');
p.win.ccShellPanels.show('right'); flush();
p.right.classList.toggle('cc-ah-panel', true); flush();
ok(lit() === '-11', 'folded to the edge by auto-hide counts as open');
click('properties'); ok(p.state.right.hidden, 'and a click closes it');
click('properties'); ok(!p.state.right.hidden && p.right.classList.contains('cc-ah-panel'), 'open again, auto-hide untouched');
p.right.classList.toggle('cc-ah-panel', false);
p.state.right.pinned = true; flush();
ok(lit() === '-11', 'pinned to the edge counts as open');
delete p.state.right.pinned;
p.state.left.tabbed = true; p.state.left.showing = false; flush();
ok(lit() === '-10', 'a panel behind another tab is not lit');
click('layers');
ok(p.state.left.showing && lit() === '-11', 'a click brings it to the front');
p.state.left.tabbed = false;
let stopped = 0;
btn('layers').fire('keydown', { key: 'Enter', stopPropagation: () => stopped++ });
btn('layers').fire('keydown', { key: ' ', stopPropagation: () => stopped++ });
btn('layers').fire('keydown', { key: 'Tab', stopPropagation: () => stopped++ });
ok(stopped === 2, 'Enter and Space are the button’s, not the command line’s; other keys pass');

// ---- a workspace layout ----
let w = mountLayout(p);
ok(bar().parentNode === w.region && bar().previousElementSibling === w.viewtabs, 'on the row of the layout’s own tabs');
ok(lit() === '111', 'all three, lit: ' + lit());
click('browser');
ok(w.tabB.getAttribute('data-cc-closed') !== null && w.upper.getAttribute('data-cc-closed') === null && !p.left.classList.contains('shell-hidden') && lit() === '011', 'closing the browser leaves Properties open');
ok(w.tabM.getAttribute('aria-selected') === 'true', 'the panel’s other tab is chosen');
ok(saved.includes('"browser"'), 'saved');
click('browser');
ok(w.tabB.getAttribute('data-cc-closed') === null && w.tabB.getAttribute('aria-selected') === 'true' && lit() === '111' && !saved.includes('"browser"'), 'one click opens the browser');
click('properties');
ok(w.upper.getAttribute('data-cc-closed') !== null && lit() === '101', 'closing Properties leaves the browser');
w.upper.hidden = false; w.box.classList.toggle('ws-one', false); flush();   // the engine redraws its palettes
ok(w.upper.getAttribute('data-cc-closed') !== null && lit() === '101', 'still closed after the layout redraws');
api.reveal('properties'); flush();
ok(w.upper.getAttribute('data-cc-closed') === null && lit() === '111', 'PROPERTIES brings it back');
p.win.dispatchEvent(new CustomEvent('cc-vector-palette', { detail: 'model' })); flush();
click('properties'); click('properties');
ok(w.tabM.getAttribute('aria-selected') === 'true', 'reopening Properties leaves the tab chosen below it');
p.win.dispatchEvent(new CustomEvent('cc-vector-palette', { detail: 'browser' })); flush();
click('browser');
p.win.dispatchEvent(new CustomEvent('cc-vector-palette', { detail: 'browser' })); flush();
ok(lit() === '111' && settings.closedPanels.length === 0, 'the Window menu brings a palette back');
click('layers');
ok(p.state.right.hidden && lit() === '110', 'Layers is the panel it moved to');
click('layers');

// ---- a restart: the same settings, a new page ----
click('properties');
p = makePage();
api = mountPanelToggles({ root: p.root, settings: { ...settings, closedPanels: cleanClosed(JSON.parse(saved).closedPanels) }, persist, dialog, win: p.win });
w = mountLayout(p);
ok(w.upper.getAttribute('data-cc-closed') !== null && lit() === '101', 'still closed after a restart');
ok(cleanClosed(['properties', 'nonsense', 'layers']).join() === 'properties,layers' && cleanClosed('browser').length === 0, 'saved names are checked');

// ---- never an empty panel ----
w.tabM.remove();
click('browser');
ok(p.state.left.hidden && lit() === '001', 'closing the last palette closes the panel');
click('browser');
ok(!p.state.left.hidden && lit() === '101', 'and it opens again');

// ---- screens without the icons ----
html.classList.toggle('cc-phone', true); flush();
ok(bar().hidden && w.upper.getAttribute('data-cc-closed') === null, 'phone: no icons, nothing stays closed');
html.classList.toggle('cc-phone', false); flush();
ok(!bar().hidden && w.upper.getAttribute('data-cc-closed') !== null, 'back on a wide screen: as saved');
w.viewtabs.remove(); p.win.dispatchEvent(new Event('cc-workspace-drawn')); flush();
ok(!p.root.querySelector('.cc-panel-toggles') && w.upper.getAttribute('data-cc-closed') === null, 'a layout with no tab row: no icons, nothing stays closed');

// ---- a "More panels" tab with nothing in it (only the folded strip) does not keep a panel open ----
const fresh = (closedPanels = [], opts) => {
  p = makePage();
  const st = { closedPanels };
  api = mountPanelToggles({ root: p.root, settings: st, persist, dialog, win: p.win });
  return { st, w: opts?.rail ? mountRail(p, opts) : mountLayout(p, opts) };
};
let f = fresh([], { empty: true });
click('browser');
ok(f.w.lower.getAttribute('data-cc-closed') !== null && lit() === '011', 'the browser gone, its half of the panel goes too');
click('properties');
ok(p.state.left.hidden && lit() === '001', 'both icons off: the panel is gone, not open and empty');
click('browser');
ok(!p.state.left.hidden && lit() === '101', 'the browser icon brings back the browser alone: ' + lit());
click('browser');
ok(p.state.left.hidden, 'and closes the panel again');
p.win.ccShellPanels.show('left'); flush();
ok(lit() === '111' && f.w.upper.getAttribute('data-cc-closed') === null, 'opened from its edge tab, the panel comes back whole');
click('browser');
ok(!p.state.left.hidden && lit() === '011', 'and one of its two can be put away again: ' + lit());

// both put away, then the panel opened from its edge tab: asking for one must not take the other away
const bothThenTab = () => { const g = fresh([], { empty: true }); click('browser'); click('properties'); p.win.ccShellPanels.show('left'); flush(); return g; };
bothThenTab();
api.reveal('properties'); flush();
ok(lit() === '111', 'PROPERTIES on a panel opened from its edge tab leaves the browser: ' + lit());
bothThenTab();
p.win.dispatchEvent(new CustomEvent('cc-vector-palette', { detail: 'browser' })); flush();
ok(lit() === '111', 'the Window menu there leaves Properties: ' + lit());

// ---- an icon rail ----
f = fresh([], { rail: true });
ok(f.w.chosen() === 'browser' && lit() === '101', 'rail: one palette at a time: ' + lit());
click('properties');
ok(f.w.chosen() === 'properties' && lit() === '011', 'rail: a click brings Properties forward');
click('properties');
ok(f.w.chosen() === 'browser' && lit() === '101', 'rail: closing it leaves a rail button chosen: ' + f.w.chosen() + ' ' + lit());
f = fresh(['properties'], { rail: true });
ok(f.w.chosen() === 'browser' && lit() === '101', 'rail: a restart with Properties closed starts on the browser: ' + f.w.chosen());
f = fresh(['browser'], { rail: true });
ok(f.w.chosen() === 'properties' && lit() === '011', 'rail: a restart with the browser closed chooses another button: ' + f.w.chosen());

// the panel's own content in a rail: the tab is named 'model', the rail button 'panel'
f = fresh([], { rail: true, layersInside: true });
click('layers');
ok(f.w.chosen() === 'panel' && lit() === '001', 'rail: a click brings "Drawing" forward: ' + f.w.chosen() + ' ' + lit());
click('layers');
ok(f.w.chosen() === 'browser' && lit() === '100', 'rail: and closing it takes its button too: ' + f.w.chosen() + ' ' + lit());

// ---- a command asks for Properties ----
p = makePage();
api = mountPanelToggles({ root: p.root, settings: { closedPanels: [] }, persist, dialog, win: p.win });
click('properties');
api.reveal('properties'); flush();
ok(!p.state.right.hidden && lit() === '-11', 'a panel that is closed opens');
p.state.right.tabbed = true; p.state.right.showing = false; flush();
api.reveal('properties'); flush();
ok(p.state.right.showing && lit() === '-11', 'a panel behind another tab comes to the front');

// ---- a put-away palette whose panel is in a panels window ----
f = fresh(['properties']);
let raised = 0;
p.win.ccShellPanels.window = () => ({ focus: () => raised++ });
p.state.left.inWindow = true; flush();
click('properties');
ok(f.st.closedPanels.length === 0 && f.w.upper.getAttribute('data-cc-closed') === null && raised === 1, 'it comes back and the window is brought forward');

// ---- Settings › Reset ----
p = makePage();
const own = { closedPanels: ['browser'] };
mountPanelToggles({ root: p.root, settings: own, persist, dialog, win: p.win });
dialog.dispatchEvent(new Event('cc-settings-reset'));
ok(own.closedPanels.length === 0, 'Reset forgets closed palettes');

// ---- wired into the app ----
const main = read('cadcraft.js'), css = read('cadcraft.css');
ok(main.includes('mountPanelToggles({ root, settings, persist') && main.includes('closedPanels: cleanClosed(saved.closedPanels)'), 'mounted by cadcraft.js, with its saved setting');
const props = read('props.js'), wsc = read('workspace-cadcraft.js');
ok(main.includes("reveal: () => host.panelToggles?.reveal('properties')"), 'the Properties panel can ask for itself');
ok(props.search(/function open\(\) \{\r?\n    o\.reveal\?\.\(\);/) >= 0, 'PROPERTIES and a double-click ask');
ok(props.includes('if (focus) o.reveal?.();'), 'so do Ctrl+1 and the folded strip when auto-hide is on');
ok(wsc.includes("cad.panelToggles?.reveal('properties')"), 'so does a workspace layout’s Properties command');
ok(css.includes('.ws-palettes [data-cc-closed] { display: none !important; }'), 'a put-away palette is not drawn');
ok(css.includes(':is(.ws-view-top, .ws-view-bottom) > .cc-panel-toggles { grid-column: 2;'), 'the icons share a layout’s tab row');
ok(css.search(/^\.cc-panel-toggles \{[^}]*margin-inline-start: auto;/m) >= 0, 'at the far end in right-to-left too');
ok(I18n.missing().length === 0, 'every string is in lang/en.json');

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
