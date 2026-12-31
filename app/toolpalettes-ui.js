/* SPDX-License-Identifier: Apache-2.0 */
/**
 * toolpalettes-ui.js — the Tool palettes panel (0.14 MW.238), a section of the left panel like Blocks. Records, the file and
 * the pictures: toolpalettes.js; what a click runs: toolpalettes-cmd.js (a command tool runs as a My tools button does).
 *
 * Kept in this browser (localStorage "cadcraft.toolpalettes"), as My tools is.
 * Filling: drag selected blocks or hatches out of the drawing onto the panel; a right click on a block or hatch while the
 * panel is open; "Folder of drawings"; Import.
 *
 * Test hooks: [data-toolpal-sec] with [data-tp-tab="id"] [data-tp-newtab] [data-tp-tabmenu] [data-tp-size="small"]
 * [data-tp-addcmd] [data-tp-folder] [data-tp-import] [data-tp-export] [data-tp-grid] [data-tp-tool="name"] [data-tp-status];
 * menus [data-tp-menu] with [data-tp-item="rename"]; dialogs dialog.cc-ask with [data-tp-field="name"].
 */
import {
  TP_STORE, TP_EXT, TP_SIZES, cleanSet, newTab, uniqueName, moveItem, toolFromEntity, commandTool, cleanTool, blockToolFromDrawing,
  exportSet, readSet, markImported, trustBatch, batchCount, mergeTabs, toolThumb,
} from './toolpalettes.js';
import { drawingFiles, baseName, joinPath } from './blocklib.js';
import { PATTERNS, patternNames } from './hatch.js';
import { svgThumb } from './blocks-panel.js';
import { typedNumber } from './decimalcomma.js';

const SIZE = 64;
const DRAG = 'application/x-cadcraft-toolpal';
const CSS = `
.cc-tp-tabs { display: flex; align-items: stretch; gap: .25rem; border-bottom: var(--pen-1) solid var(--line); margin-bottom: .4rem; }
.cc-tp-strip { display: flex; gap: .15rem; overflow-x: auto; flex: 1 1 auto; min-width: 0; }
.cc-tp-tab, .cc-tp-ic, .cc-tp-seg button { font: inherit; font-size: .8125rem; border: var(--pen-1) solid var(--line); background: var(--sheet); color: var(--ink); cursor: pointer; }
.cc-tp-tab { flex: none; max-width: 10rem; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; padding: .2rem .55rem; border-bottom: 0; border-radius: var(--radius) var(--radius) 0 0; }
.cc-tp-tab[aria-selected="true"] { background: var(--ink); color: var(--sheet); border-color: var(--ink); font-weight: 700; }
.cc-tp-ic { flex: none; padding: .2rem .4rem; border-radius: var(--radius); margin-bottom: .15rem; }
.cc-tp-bar { display: flex; flex-wrap: wrap; align-items: center; gap: .5rem; margin-bottom: .4rem; }
.cc-tp-seg { display: inline-flex; flex: none; }
.cc-tp-seg button { padding: .2rem .4rem; margin-left: -1px; }
.cc-tp-seg button[aria-pressed="true"] { background: var(--ink); color: var(--sheet); border-color: var(--ink); }
.cc-tp-grid { list-style: none; margin: 0; padding: 0; display: grid; gap: .4rem; min-height: 3rem; }
.cc-tp-grid[data-size="small"] { grid-template-columns: repeat(auto-fill, minmax(3.25rem, 1fr)); }
.cc-tp-grid[data-size="large"] { grid-template-columns: repeat(auto-fill, minmax(5rem, 1fr)); }
.cc-tp-grid[data-size="list"] { grid-template-columns: minmax(0, 1fr); gap: .2rem; }
.cc-tp-tool { display: flex; flex-direction: column; align-items: stretch; gap: .15rem; width: 100%; min-width: 0; font: inherit; font-size: .75rem; padding: .2rem; border: var(--pen-1) solid var(--grid); border-radius: var(--radius); background: var(--sheet); color: var(--ink); cursor: pointer; text-align: center; }
.cc-tp-tool:hover, .cc-tp-tool:focus-visible { border-color: var(--action); }
.cc-tp-pic { display: block; width: 100%; aspect-ratio: 1; }
.cc-tp-pic svg { display: block; width: 100%; height: 100%; }
.cc-tp-pic i { display: flex; align-items: center; justify-content: center; height: 100%; font-size: 1.5rem; }
.cc-tp-name { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.cc-tp-grid[data-size="list"] .cc-tp-tool { flex-direction: row; align-items: center; gap: .5rem; text-align: left; font-size: .8125rem; }
.cc-tp-grid[data-size="list"] .cc-tp-pic { width: 1.75rem; flex: none; }
.cc-tp-grid[data-size="list"] .cc-tp-pic i { font-size: 1rem; }
.cc-tp-drop { outline: .15rem dashed var(--action); outline-offset: -.15rem; }
.cc-tp-menu { position: fixed; z-index: 1200; max-height: 70vh; overflow: auto; }
.cc-tp-menu button { display: flex; align-items: center; justify-content: flex-start; gap: .5rem; text-align: left; }
.cc-tp-menu p { margin: 0; padding: .2rem .6rem; font-size: .75rem; color: var(--ink-2); }
.cc-tp-form { display: grid; grid-template-columns: auto minmax(0, 1fr); gap: .4rem .6rem; align-items: center; }
.cc-tp-form label { margin: 0; }
.cc-tp-form .cc-input, .cc-tp-form .cc-select { min-width: 0; }
.cc-tp-form input[type="checkbox"] { justify-self: start; }
.cc-tp-code { font-family: var(--mono, monospace); overflow-wrap: anywhere; white-space: pre-wrap; }
`;

export function installToolPalettes({ root, doc, engine, host, view, el, t, ask, print, status, focusCommandLine, readDrawing, busy, download, cancelPointer }) {
  const sec = root.querySelector('[data-toolpal-sec]'), body = sec?.querySelector('[data-tp-body]');
  if (!sec || !body) return null;
  if (!document.querySelector('style[data-toolpal-css]')) { const st = el('style', { 'data-toolpal-css': '' }); st.textContent = CSS; document.head.append(st); }
  const stage = root.querySelector('[data-stage]'), over = root.querySelector('[data-over]');
  const bridge = () => { const b = window.cadcraftDesktop; return b && typeof b.readFile === 'function' && typeof b.listDir === 'function' && typeof b.openFolderDialog === 'function' ? b : null; };

  const load = () => { try { return cleanSet(JSON.parse(localStorage.getItem(TP_STORE) || 'null')).data; } catch { return cleanSet(null).data; } };
  let data = load();
  let full = false;
  function save() {
    try { localStorage.setItem(TP_STORE, JSON.stringify(data)); full = false; }
    catch { full = true; say(t('toolpal.err.full')); print(t('toolpal.err.full')); }
  }
  function commit() { save(); render(); }
  const tabNow = () => data.tabs.find((x) => x.id === data.active) || data.tabs[0] || null;
  function ensureTab() {
    if (!data.tabs.length) data.tabs.push(newTab(t('toolpal.tab.default')));
    if (!data.tabs.some((x) => x.id === data.active)) data.active = data.tabs[0].id;
    return tabNow();
  }
  const shown = () => !sec.hidden && sec.getClientRects().length > 0;

  // ---- the panel's own parts ----
  const strip = el('div', { className: 'cc-tp-strip', role: 'tablist', 'aria-label': t('toolpal.tabs') });
  const iconBtn = (mark, icon, label, onclick) => el('button', { type: 'button', className: 'cc-tp-ic', title: label, 'aria-label': label, [mark]: '', onclick }, el('i', { className: 'bi ' + icon, 'aria-hidden': 'true' }));
  const newBtn = iconBtn('data-tp-newtab', 'bi-plus-lg', t('toolpal.tab.new'), () => addTab());
  const moreBtn = iconBtn('data-tp-tabmenu', 'bi-three-dots', t('toolpal.tab.menu'), (e) => tabMenu(tabNow(), e.currentTarget.getBoundingClientRect()));
  const sizeIcons = { small: 'bi-grid-3x3-gap', large: 'bi-grid', list: 'bi-list-ul' };
  const seg = el('span', { className: 'cc-tp-seg', role: 'group', 'aria-label': t('toolpal.size') }, TP_SIZES.map((s) =>
    el('button', { type: 'button', title: t('toolpal.size.' + s), 'aria-label': t('toolpal.size.' + s), 'data-tp-size': s, onclick: () => { data.size = s; commit(); } }, el('i', { className: 'bi ' + sizeIcons[s], 'aria-hidden': 'true' }))));
  const link = (mark, icon, label, onclick) => el('button', { type: 'button', className: 'cc-linkbtn', [mark]: '', onclick }, el('i', { className: 'bi ' + icon, 'aria-hidden': 'true' }), ' ', label);
  const bar = el('div', { className: 'cc-tp-bar' }, seg,
    link('data-tp-addcmd', 'bi-terminal-plus', t('toolpal.addcommand'), () => addCommand()),
    link('data-tp-folder', 'bi-folder-plus', t('toolpal.folder'), () => pickFolder()));
  const grid = el('ul', { className: 'cc-tp-grid', 'data-tp-grid': '' });
  const empty = el('p', { className: 'cc-note', 'data-tp-empty': '' }, t('toolpal.empty'));
  const note = el('p', { className: 'cc-note', 'data-tp-status': '', 'aria-live': 'polite' });
  const stop = el('button', { type: 'button', className: 'cc-linkbtn', 'data-tp-stop': '', hidden: true }, t('toolpal.folder.stop'));
  body.replaceChildren(el('div', { className: 'cc-tp-tabs' }, strip, newBtn, moreBtn), bar, grid, empty, note, stop);
  const say = (text) => { note.textContent = text || ''; };
  sec.querySelector('[data-tp-import]')?.addEventListener('click', () => pickImport());
  sec.querySelector('[data-tp-export]')?.addEventListener('click', () => exportFile());
  sec.querySelector('[data-tp-close]')?.addEventListener('click', () => { data.open = false; sec.hidden = true; save(); closeMenu(); focusCommandLine(); });

  // ---- drawing the tabs and tools ----
  const pictures = new WeakMap();   // tool record → its picture (an edit makes a new record)
  function picture(tool) {
    const box = el('span', { className: 'cc-tp-pic', 'aria-hidden': 'true' });
    if (tool.kind === 'command') { box.append(el('i', { className: 'bi bi-terminal' })); return box; }
    let th = pictures.get(tool);
    if (!th) { try { th = toolThumb(tool, SIZE); } catch { th = { d: '', n: 0 }; } pictures.set(tool, th); }
    const svg = svgThumb(th, SIZE, false);
    if (th.solid) { svg.setAttribute('fill', th.solid); svg.setAttribute('fill-opacity', '.75'); }
    box.append(svg);
    return box;
  }
  const fmt = (n) => String(Number(n.toPrecision(10)));
  function tip(tool) {
    if (tool.kind === 'command') return tool.name + '\n' + t('toolpal.tip.command', { macro: tool.macro });
    if (tool.kind === 'block') return tool.name + '\n' + t('toolpal.tip.block', { block: tool.block, layer: tool.layer || t('toolpal.layer.current'), scale: fmt(tool.scale), angle: fmt(tool.rotation) }) + (tool.explode ? '\n' + t('toolpal.tip.explode') : '');
    return tool.name + '\n' + t('toolpal.tip.hatch', { pattern: tool.pattern, layer: tool.layer || t('toolpal.layer.current'), scale: fmt(tool.scale), angle: fmt(tool.angle) });
  }

  let dragged = null;   // { kind: 'tool' | 'tab', id }
  function render() {
    if (sec.hidden) return;
    const tab = ensureTab();
    strip.replaceChildren(...data.tabs.map((x) => {
      const b = el('button', { type: 'button', role: 'tab', className: 'cc-tp-tab', 'aria-selected': String(x.id === tab.id), 'data-tp-tab': x.id, draggable: 'true', title: x.name }, x.name);
      b.addEventListener('click', () => { data.active = x.id; commit(); strip.querySelector('[data-tp-tab="' + x.id + '"]')?.focus(); });
      b.addEventListener('dblclick', () => renameTab(x));
      b.addEventListener('contextmenu', (e) => { e.preventDefault(); tabMenu(x, { left: e.clientX, bottom: e.clientY }); });
      b.addEventListener('dragstart', (e) => { dragged = { kind: 'tab', id: x.id }; e.dataTransfer.setData(DRAG, x.id); e.dataTransfer.effectAllowed = 'move'; });
      b.addEventListener('dragover', (e) => { if (dragged) e.preventDefault(); });
      b.addEventListener('drop', (e) => {
        if (!dragged) return;
        e.preventDefault();
        const d = dragged; dragged = null;
        if (d.kind === 'tab') { moveItem(data.tabs, data.tabs.findIndex((y) => y.id === d.id), data.tabs.indexOf(x)); commit(); }
        else moveToTab(d.id, x);
      });
      b.addEventListener('dragend', () => { dragged = null; });
      return b;
    }));
    strip.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    for (const b of seg.children) b.setAttribute('aria-pressed', String(b.dataset.tpSize === data.size));
    grid.dataset.size = data.size;
    grid.replaceChildren(...tab.tools.map((tool) => {
      const b = el('button', { type: 'button', className: 'cc-tp-tool', draggable: 'true', title: tip(tool), 'data-tp-tool': tool.name, 'data-tp-kind': tool.kind }, picture(tool), el('span', { className: 'cc-tp-name' }, tool.name));
      b.addEventListener('click', () => use(tool));
      b.addEventListener('contextmenu', (e) => { e.preventDefault(); toolMenu(tool, { left: e.clientX, bottom: e.clientY }); });
      b.addEventListener('keydown', (e) => { if (e.key === 'ContextMenu' || (e.key === 'F10' && e.shiftKey)) { e.preventDefault(); toolMenu(tool, b.getBoundingClientRect()); } });
      b.addEventListener('dragstart', (e) => { dragged = { kind: 'tool', id: tool.id }; e.dataTransfer.setData(DRAG, tool.id); e.dataTransfer.setData('text/plain', tool.name); e.dataTransfer.effectAllowed = 'copyMove'; });
      b.addEventListener('dragover', (e) => { if (dragged?.kind === 'tool') e.preventDefault(); });
      b.addEventListener('drop', (e) => {
        if (dragged?.kind !== 'tool') return;
        e.preventDefault(); e.stopPropagation();
        const here = tabNow(), from = here.tools.findIndex((x) => x.id === dragged.id), to = here.tools.findIndex((x) => x.id === tool.id);
        dragged = null;
        if (from >= 0 && moveItem(here.tools, from, to)) commit();
      });
      b.addEventListener('dragend', () => { setTimeout(() => { dragged = null; }, 0); });
      return el('li', {}, b);
    }));
    empty.hidden = tab.tools.length > 0;
  }

  // ---- menus ----
  let menu = null, menuOff = null;
  function closeMenu(refocus = false) { if (!menu) return; menuOff?.(); menuOff = null; menu.remove(); menu = null; if (refocus) focusCommandLine(); }
  /** items: [key, label, icon, fn] | null (a rule) | string (a heading) */
  function popup(label, items, at) {
    closeMenu();
    menu = el('div', { className: 'cc-menu-list cc-ctxmenu cc-tp-menu', role: 'menu', 'aria-label': label, 'data-tp-menu': '' }, items.map((it) => {
      if (it === null) return el('hr', {});
      if (typeof it === 'string') return el('p', {}, it);
      const [key, text, icon, fn] = it;
      return el('button', { type: 'button', role: 'menuitem', 'data-tp-item': key, onclick: () => { closeMenu(); fn(); } }, el('i', { className: 'bi ' + icon, 'aria-hidden': 'true' }), ' ', text);
    }));
    root.append(menu);
    const r = menu.getBoundingClientRect();
    menu.style.left = Math.max(4, Math.min(at.left, window.innerWidth - r.width - 4)) + 'px';
    menu.style.top = Math.max(4, Math.min(at.bottom, window.innerHeight - r.height - 4)) + 'px';
    menu.style.right = 'auto'; menu.style.bottom = 'auto';
    menu.addEventListener('keydown', (e) => {
      e.stopPropagation();
      if (e.key === 'Escape') closeMenu(true);
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); const bs = [...menu.querySelectorAll('button')]; bs[(bs.indexOf(document.activeElement) + (e.key === 'ArrowDown' ? 1 : bs.length - 1)) % bs.length]?.focus(); }
    });
    menu.querySelector('button')?.focus();
    const away = (e) => { if (menu && !menu.contains(e.target)) closeMenu(); };
    setTimeout(() => { document.addEventListener('pointerdown', away, true); menuOff = () => document.removeEventListener('pointerdown', away, true); }, 0);
  }

  function tabMenu(tab, at) {
    if (!tab) return;
    const i = data.tabs.indexOf(tab);
    popup(tab.name, [
      ['rename', t('toolpal.rename'), 'bi-pencil', () => renameTab(tab)],
      i > 0 ? ['left', t('toolpal.tab.left'), 'bi-arrow-left', () => { moveItem(data.tabs, i, i - 1); commit(); }] : '',
      i < data.tabs.length - 1 ? ['right', t('toolpal.tab.right'), 'bi-arrow-right', () => { moveItem(data.tabs, i, i + 1); commit(); }] : '',
      ['export', t('toolpal.tab.export'), 'bi-download', () => exportFile(tab)],
      null,
      ['delete', t('toolpal.tab.delete'), 'bi-trash', () => deleteTab(tab)],
    ].filter((x) => x !== ''), at);
  }
  function toolMenu(tool, at) {
    const tab = tabNow(), i = tab.tools.indexOf(tool);
    popup(tool.name, [
      ['properties', t('toolpal.properties'), 'bi-sliders', () => properties(tool)],
      i > 0 ? ['earlier', t('toolpal.tool.earlier'), 'bi-arrow-up', () => { moveItem(tab.tools, i, i - 1); commit(); }] : '',
      i < tab.tools.length - 1 ? ['later', t('toolpal.tool.later'), 'bi-arrow-down', () => { moveItem(tab.tools, i, i + 1); commit(); }] : '',
      ...data.tabs.filter((x) => x !== tab).map((x) => ['to-' + x.id, t('toolpal.tool.moveto', { name: x.name }), 'bi-box-arrow-right', () => moveToTab(tool.id, x)]),
      null,
      ['delete', t('toolpal.tool.delete'), 'bi-x-lg', () => { tab.tools.splice(tab.tools.indexOf(tool), 1); commit(); }],
    ].filter((x) => x !== ''), at);
  }
  function moveToTab(id, to) {
    const from = data.tabs.find((x) => x.tools.some((y) => y.id === id));
    if (!from || from === to) return;
    const [tool] = from.tools.splice(from.tools.findIndex((y) => y.id === id), 1);
    to.tools.push({ ...tool, name: uniqueName(to.tools.map((y) => y.name), tool.name) });
    commit();
  }

  // ---- dialogs ----
  /** A form in the app's own dialog. fields: [key, label, value, kind ('text' | 'number' | 'check' | 'select'), choices] → values | null */
  async function form(title, fields, okLabel = t('toolpal.ok')) {
    const inputs = {};
    const rows = [];
    for (const [key, label, value, kind = 'text', choices = []] of fields) {
      const id = 'cc-tp-f-' + key;
      let inp;
      if (kind === 'select') { inp = el('select', { className: 'cc-select', id, 'data-tp-field': key }, choices.map(([v, text]) => el('option', { value: v }, text))); inp.value = value; }
      else if (kind === 'check') { inp = el('input', { type: 'checkbox', id, 'data-tp-field': key }); inp.checked = !!value; }
      else { inp = el('input', { type: 'text', className: 'cc-input', id, 'data-tp-field': key, autocomplete: 'off', spellcheck: false }); inp.value = value; if (kind === 'number') inp.inputMode = 'decimal'; }
      inputs[key] = { inp, kind };
      rows.push(el('label', { htmlFor: id }, label), inp);
    }
    const box = el('div', { className: 'cc-tp-form' }, rows);
    box.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Enter') { e.preventDefault(); box.closest('dialog')?.querySelector('button[data-key="ok"]')?.click(); } if (e.key === 'Escape') { e.preventDefault(); box.closest('dialog')?.close(); } });
    setTimeout(() => { const first = box.querySelector('input, select'); first?.focus(); first?.select?.(); }, 0);
    const k = await ask({ title, body: box, buttons: [['cancel', t('opt.cancel'), 'btn-line'], ['ok', okLabel, 'btn-plot']] });
    if (k !== 'ok') return null;
    return Object.fromEntries(Object.entries(inputs).map(([key, { inp, kind }]) => [key, kind === 'check' ? inp.checked : inp.value]));
  }
  const numberOf = (text, was, ok = () => true) => { const v = typedNumber(text); return String(text).trim() !== '' && Number.isFinite(v) && ok(v) ? v : was; };

  async function addTab() {
    const v = await form(t('toolpal.tab.new'), [['name', t('toolpal.name'), uniqueName(data.tabs.map((x) => x.name), t('toolpal.tab.default'))]]);
    if (!v || !v.name.trim()) return null;
    const tab = newTab(uniqueName(data.tabs.map((x) => x.name), v.name.trim()));
    data.tabs.push(tab); data.active = tab.id; commit();
    return tab;
  }
  async function renameTab(tab) {
    const v = await form(t('toolpal.rename'), [['name', t('toolpal.name'), tab.name]]);
    if (!v || !v.name.trim()) return;
    tab.name = uniqueName(data.tabs.filter((x) => x !== tab).map((x) => x.name), v.name.trim().slice(0, 80));
    commit();
  }
  async function deleteTab(tab) {
    if (tab.tools.length) {
      const k = await ask({ title: t('toolpal.tab.delete'), text: t('toolpal.tab.delete.ask', { name: tab.name, n: tab.tools.length }), buttons: [['cancel', t('opt.cancel'), 'btn-line'], ['go', t('toolpal.tab.delete'), 'btn-plot btn-danger']] });
      if (k !== 'go') return;
    }
    data.tabs.splice(data.tabs.indexOf(tab), 1);
    commit();
  }
  async function addCommand() {
    const v = await form(t('toolpal.addcommand'), [['name', t('toolpal.name'), ''], ['macro', t('toolpal.command'), '']]);
    if (!v || !v.macro.trim()) return;
    const tab = ensureTab(), tool = commandTool(v.name, v.macro);
    tool.name = uniqueName(tab.tools.map((x) => x.name), tool.name);
    tab.tools.push(tool); commit();
  }
  async function properties(tool) {
    const tab = tabNow();
    const fields = [['name', t('toolpal.name'), tool.name]];
    const layers = () => {
      const names = new Set(['', ...doc.layers.keys()]);
      if (tool.layer) names.add(tool.layer);
      return [...names].map((n) => [n, n || t('toolpal.layer.current')]);
    };
    if (tool.kind === 'command') fields.push(['macro', t('toolpal.command'), tool.macro]);
    else {
      if (tool.kind === 'hatch' && tool.pattern !== 'GRADIENT' && !tool.real) {
        const names = ['SOLID', ...patternNames()];
        if (!names.includes(tool.pattern)) names.push(tool.pattern);
        fields.push(['pattern', t('toolpal.pattern'), tool.pattern, 'select', names.map((n) => [n, n])]);
      }
      fields.push(['layer', t('toolpal.layer'), tool.layer, 'select', layers()]);
      fields.push(['scale', t('toolpal.scale'), fmt(tool.scale), 'number']);
      if (tool.kind === 'block') fields.push(['rotation', t('toolpal.rotation'), fmt(tool.rotation), 'number'], ['explode', t('toolpal.explode'), tool.explode, 'check']);
      else fields.push(['angle', t('toolpal.angle'), fmt(tool.angle), 'number'], ['color', t('toolpal.color'), tool.color === null || tool.color === undefined ? '' : String(tool.color)]);
    }
    const v = await form(t('toolpal.properties'), fields);
    if (!v) return;
    const next = { ...tool, name: v.name.trim().slice(0, 80) || tool.name };
    if (tool.kind === 'command') { if (v.macro.trim() && v.macro !== tool.macro) { next.macro = v.macro; delete next.ask; } }
    else {
      next.layer = v.layer;
      if (v.layer !== tool.layer) { const l = doc.layers.get(v.layer); if (l) next.layerDef = { name: l.name, color: l.color, plot: l.plot }; else delete next.layerDef; }
      next.scale = numberOf(v.scale, tool.scale, (n) => n > 0);
      if (tool.kind === 'block') { next.rotation = numberOf(v.rotation, tool.rotation); next.explode = v.explode; }
      else {
        next.angle = numberOf(v.angle, tool.angle);
        const c = v.color.trim();
        next.color = c === '' ? null : /^#[0-9a-f]{6}$/i.test(c) ? c : /^\d{1,3}$/.test(c) && Number(c) <= 256 ? Number(c) : tool.color;
        if (v.pattern && v.pattern !== tool.pattern) { next.pattern = v.pattern; delete next.patdef; if (next.name === tool.pattern) next.name = v.pattern; if (!PATTERNS[v.pattern] && v.pattern !== 'SOLID') next.pattern = tool.pattern; }
      }
    }
    const done = cleanTool(next, { keepAsk: true });
    if (!done) return;
    tab.tools.splice(tab.tools.indexOf(tool), 1, done); commit();
  }

  // ---- using a tool ----
  const tick = () => new Promise((r) => setTimeout(r, 0));
  async function idle() { if (engine.busy) { engine.escape(); await engine.done; } }
  async function use(tool, at = null) {
    if (tool.kind === 'command') {
      if (tool.ask) {
        const batch = tool.ask, n = batchCount(data, batch);
        const box = el('div', {}, el('p', {}, t('toolpal.trust.text', { n })), el('p', { className: 'cc-tp-code', 'data-tp-trust-macro': '' }, tool.macro));
        const k = await ask({ title: t('toolpal.trust.title'), body: box, buttons: [['cancel', t('opt.cancel'), 'btn-line'], ['go', t('toolpal.trust.run'), 'btn-plot']] });
        if (k !== 'go') return;
        trustBatch(data, batch); commit();
      }
      await idle();
      focusCommandLine();
      host.myTools?.run(tool.macro, tool.name);
      return;
    }
    await idle();
    const name = tool.kind === 'block' ? '_TPBLOCK' : '_TPHATCH';
    engine.toolPaletteUse = tool;
    print(t('toolpal.using', { name: tool.name }));
    engine.run(name);
    focusCommandLine();
    if (!at) return;
    // dropped on the drawing: the drop is the point (a block may first have a question about a name already used)
    for (let i = 0; i < 150; i++) {
      await tick();
      if (engine.running !== name) return;
      if (engine.expects === 'point') {
        engine.click(at, at);
        if (tool.kind === 'hatch') { await tick(); if (engine.running === name && engine.expects === 'point') engine.text(''); }
        return;
      }
      await new Promise((r) => setTimeout(r, 100));
    }
  }
  const worldAt = (e) => { const r = over.getBoundingClientRect(); return view.toWorld(e.clientX - r.left - (view.x0 || 0), e.clientY - r.top - (view.y0 || 0)); };
  stage?.addEventListener('dragover', (e) => { if (dragged?.kind === 'tool' && e.dataTransfer?.types?.includes(DRAG)) { e.preventDefault(); e.dataTransfer.dropEffect = 'copy'; } });
  stage?.addEventListener('drop', (e) => {
    if (dragged?.kind !== 'tool' || !e.dataTransfer?.types?.includes(DRAG)) return;
    e.preventDefault(); e.stopPropagation();
    const id = dragged.id; dragged = null;
    const tool = tabNow()?.tools.find((x) => x.id === id);
    if (tool) use(tool, worldAt(e));
  }, true);

  // ---- filling from the drawing ----
  const fillable = (id) => { const e = doc.get(id); return !!e && (e.type === 'insert' || e.type === 'hatch'); };
  /** Tools from these objects, onto a tab (one that is there already is not added twice). → how many were added */
  function addObjects(ids, tabId = data.active) {
    ensureTab();
    const tab = data.tabs.find((x) => x.id === tabId) || tabNow();
    const tools = [], bad = [];
    for (const id of ids) {
      const r = toolFromEntity(doc, doc.get(id));
      if (r.tool) tools.push(r.tool); else bad.push(t('toolpal.err.' + r.error));
    }
    // two references of the same block (or hatches of the same fill) make one tool
    const one = [];
    const seen = new Set(tab.tools.map((x) => JSON.stringify({ ...x, id: 0, name: 0, ask: undefined })));
    for (const raw of tools) {
      const tool = cleanTool(raw);
      if (!tool) { bad.push(t('toolpal.err.unsupported')); continue; }
      const key = JSON.stringify({ ...tool, id: 0, name: 0 });
      if (!seen.has(key)) { seen.add(key); one.push(tool); }
    }
    for (const tool of one) tab.tools.push({ ...tool, name: uniqueName(tab.tools.map((x) => x.name), tool.name) });
    data.active = tab.id;
    commit();
    if (!full) say(one.length ? t('toolpal.added', { n: one.length, name: tab.name }) : tools.length ? t('toolpal.added.same') : '');
    if (bad.length) { const text = [...new Set(bad)].join(' '); say(text); print(text); }
    return one.length;
  }

  // selected blocks and hatches dragged out of the drawing area onto the panel. Drags inside the drawing are the app's own.
  let grab = null;
  const panelAt = (x, y) => { if (!shown()) return null; const hit = document.elementFromPoint(x, y); return hit && sec.contains(hit) ? hit : null; };
  const lit = (on) => sec.classList.toggle('cc-tp-drop', on);
  stage?.addEventListener('pointerdown', (e) => {
    grab = null;
    if (e.target !== over || e.button !== 0 || e.pointerType === 'touch' || engine.busy || !host.selection.size || !shown()) return;
    if (!view.pickAll(worldAt(e)).some((id) => host.selection.has(id) && fillable(id))) return;
    grab = { ids: [...host.selection].filter(fillable), pointer: e.pointerId };
  }, true);
  document.addEventListener('pointermove', (e) => { if (grab && e.pointerId === grab.pointer) lit(!!panelAt(e.clientX, e.clientY)); }, true);
  document.addEventListener('pointerup', (e) => {
    if (!grab || e.pointerId !== grab.pointer) return;
    const g = grab; grab = null; lit(false);
    const hit = panelAt(e.clientX, e.clientY);
    if (!hit) return;
    e.stopPropagation();   // not a window selection, a lasso or a grip move: the drawing keeps what it had
    cancelPointer();
    addObjects(g.ids, hit.closest('[data-tp-tab]')?.dataset.tpTab || data.active);
  }, true);
  document.addEventListener('pointercancel', () => { grab = null; lit(false); }, true);

  /** A right click on a block or a hatch while the panel is open. → true when the menu was opened. */
  function rightClickMenu(ev, raw, repeat) {
    if (!shown() || engine.busy) return false;
    const picked = view.pickAll(raw);
    const top = host.pickAt(raw);
    const hit = fillable(top) ? top : picked.find((id) => host.selection.has(id) && fillable(id));
    if (hit === undefined) return false;
    const ids = host.selection.has(hit) ? [...host.selection].filter(fillable) : [hit];
    ensureTab();
    popup(t('toolpal.addto'), [
      t('toolpal.addto'),
      ...data.tabs.map((x) => ['add-' + x.id, x.name, 'bi-plus-square', () => addObjects(ids, x.id)]),
      ['add-new', t('toolpal.tab.new'), 'bi-folder-plus', async () => { const tab = await addTab(); if (tab) addObjects(ids, tab.id); }],
      null,
      ['repeat', t('toolpal.repeat'), 'bi-arrow-repeat', () => repeat()],
    ], { left: ev.clientX, bottom: ev.clientY });
    return true;
  }

  // ---- a folder of drawings ----
  let working = false, stopped = false;
  stop.addEventListener('click', () => { stopped = true; });
  async function pickFolder() {
    if (working) return;
    const b = bridge();
    if (b) {
      const dir = await b.openFolderDialog({ title: t('toolpal.folder') });
      if (!dir) return;
      const names = drawingFiles(await b.listDir(dir));
      await fromFiles(names.map((n) => ({ name: n, file: async () => new File([await b.readFile(joinPath(dir, n))], n) })), baseName(dir));
      return;
    }
    const input = el('input', { type: 'file', hidden: true, 'data-tp-folder-input': '' });
    input.webkitdirectory = true;
    input.addEventListener('change', async () => {
      const own = [...input.files].filter((f) => (f.webkitRelativePath || f.name).split('/').length <= 2);   // the folder itself, not its subfolders
      const byName = new Map(own.map((f) => [f.name, f]));
      input.remove();
      await fromFiles(drawingFiles([...byName.keys()]).map((n) => ({ name: n, file: async () => byName.get(n) })), (own[0]?.webkitRelativePath || '').split('/')[0]);
    });
    input.addEventListener('cancel', () => input.remove());
    sec.append(input);
    input.click();
  }
  /** One block tool from each drawing. files: [{ name, file() }] */
  async function fromFiles(files, folder) {
    if (!files.length) { say(t('toolpal.folder.none')); return; }
    working = true; stopped = false; stop.hidden = false;
    const tabId = ensureTab().id;
    const tools = [], failed = [];
    try {
      for (let i = 0; i < files.length && !stopped; i++) {
        const { name, file } = files[i];
        say(t('toolpal.folder.reading', { i: i + 1, n: files.length, file: name }));
        await new Promise((r) => setTimeout(r, 0));
        try {
          const ext = (name.match(/\.([a-z0-9]+)$/i)?.[1] || '').toLowerCase();
          const { drawing } = await readDrawing(await file(), ext);
          const r = blockToolFromDrawing(drawing, name);
          if (r.tool) tools.push(r.tool); else failed.push(name + ': ' + t('toolpal.err.' + r.error));
        } catch (err) { failed.push(name + ': ' + String(err?.message || err)); }
        finally { busy(null); }
      }
    } finally { working = false; stop.hidden = true; }
    const tab = data.tabs.find((x) => x.id === tabId) || ensureTab();
    const r = mergeTabs(data, [{ id: tab.id, name: tab.name, tools }]);
    data.active = tab.id;
    commit();
    const text = t('toolpal.folder.done', { n: r.added, files: files.length, folder: folder || t('toolpal.folder') }) + (r.same ? ' ' + t('toolpal.folder.same', { n: r.same }) : '') + (failed.length ? ' ' + t('toolpal.folder.failed', { n: failed.length }) : '');
    if (!full) say(text);
    print(text);
    for (const line of failed.slice(0, 20)) print(line);
  }

  // ---- the file ----
  function exportFile(tab = null) {
    const name = (tab ? tab.name : t('toolpal.title')).replace(/[<>/\\":;?*|=`]/g, '_') + TP_EXT;
    download(name, exportSet(data, tab ? [tab.id] : null), 'application/json');
    say(t('toolpal.exported', { file: name }));
  }
  async function pickImport() {
    const tf = host.trustedFolders;
    if (tf && typeof window.showOpenFilePicker === 'function' && (await tf.ready, tf.list().length)) {   // a file handle tells whether the file lies in a trusted folder
      try {
        const [h] = await window.showOpenFilePicker({ multiple: false, id: 'cadcraft-palette', types: [{ description: t('toolpal.title'), accept: { 'application/json': [TP_EXT, '.json'] } }] });
        const f = await h.getFile();
        await importText(await f.text(), f.name, { trusted: !!(await tf.trustedFile(h).catch(() => null)) });
      } catch (err) { if (err?.name !== 'AbortError') print(String(err?.message || err)); }
      return;
    }
    const input = el('input', { type: 'file', accept: TP_EXT + ',application/json', hidden: true, 'data-tp-import-input': '' });
    input.addEventListener('change', async () => { const f = input.files[0]; input.remove(); if (f) await importText(await f.text(), f.name); });
    input.addEventListener('cancel', () => input.remove());
    sec.append(input);
    input.click();
  }
  async function importText(text, fileName, { trusted = false } = {}) {
    const r = readSet(text);
    if (r.error) {
      const why = t('toolpal.import.' + r.error, { file: fileName });
      say(why); print(why);
      await ask({ title: t('toolpal.import'), text: why, buttons: [['cancel', t('toolpal.ok'), 'btn-plot']] });
      return false;
    }
    let how = 'replace';
    if (data.tabs.length > 1 || data.tabs.some((x) => x.tools.length)) {
      how = await ask({ title: t('toolpal.import'), text: t('toolpal.import.ask', { file: fileName }), buttons: [['cancel', t('opt.cancel'), 'btn-line'], ['replace', t('toolpal.import.replace'), 'btn-line'], ['merge', t('toolpal.import.merge'), 'btn-plot']] });
      if (how === 'cancel') return false;
    }
    markImported(r.tabs);
    if (trusted) { for (const tab of r.tabs) for (const tl of tab.tools) if (tl.kind === 'command') delete tl.ask; print(t('toolpal.trust.folder', { file: fileName })); }
    let added = 0;
    // then show the first tab that brought something
    if (how === 'replace') { data.tabs = r.tabs; data.active = (r.tabs.find((x) => x.tools.length) || r.tabs[0]).id; added = r.tabs.reduce((n, x) => n + x.tools.length, 0); }
    else { const m = mergeTabs(data, r.tabs); added = m.added; data.active = m.first || data.active; if (trusted) stopAsking(r.tabs); }
    commit();
    const done = t('toolpal.imported', { n: added, file: fileName }) + (r.dropped ? ' ' + t('toolpal.import.dropped', { n: r.dropped }) : '') + (r.commands ? ' ' + t('toolpal.import.commands', { n: r.commands }) : '');
    if (!full) say(done);
    print(done);
    return true;
  }

  /** MW.1185: a command that was here already and now comes from a trusted folder stops asking too (the merge keeps the old tool). */
  function stopAsking(tabs) {
    const lines = new Set(tabs.flatMap((x) => x.tools).filter((tl) => tl.kind === 'command').map((tl) => tl.macro));
    for (const tab of data.tabs) for (const tl of tab.tools) if (tl.kind === 'command' && lines.has(tl.macro)) delete tl.ask;
  }

  // another window of the app changed the palettes
  window.addEventListener('storage', (e) => { if (e.key !== TP_STORE) return; const open = data.open; data = load(); data.open = open; render(); });

  function show() {
    sec.hidden = false;
    data.open = true;
    ensureTab();
    save(); render();
    sec.querySelector('.cc-sec-head[data-af="closed"]')?.click();   // the shell's fold: a closed section opens
    sec.scrollIntoView({ block: 'nearest' });
  }
  if (data.open) { sec.hidden = false; render(); }

  /** MW.592: a palette file from a support folder, merged without a question (a tool already there is kept once) → tools added. */
  function mergeText(text, { trusted = false } = {}) {
    const r = readSet(text);
    if (r.error) return 0;
    markImported(r.tabs);
    if (trusted) for (const tab of r.tabs) for (const tl of tab.tools) if (tl.kind === 'command') delete tl.ask;   // from a trusted folder
    const m = mergeTabs(data, r.tabs);
    data.active = m.first || data.active;
    if (trusted) stopAsking(r.tabs);
    commit();
    return m.added || r.tabs.reduce((n, tab) => n + tab.tools.length, 0);   // a set already in your palettes is not "left out": its tools are there
  }

  return { show, rightClickMenu, addObjects, importText, mergeText, use, data: () => data };
}
