/* SPDX-License-Identifier: Apache-2.0 */
/**
 * panel-toggles.js: FX.858, one icon per panel at the right end of the Model / layout tab row (Project browser, Properties, Layers).
 * The icons stand outside the part of the row that scrolls, so they stay when there are many tabs and when every panel is closed.
 *
 * An icon is lit while its panel or palette is open and not behind another tab (docked, floating, or folded to the edge by auto-hide); a click closes it or brings it back.
 * Closing and showing go through the shell's own panels (window.ccShellPanels, as the panel's × button does), so dragging, docking,
 * sizes and what is remembered stay the shell's. In a workspace layout two palettes can share one panel: then only the clicked one
 * is put away (settings.closedPanels, kept with CadCraft's other settings) and the other stays.
 * Where a layout draws the view tabs itself, the icons move to that row; where there is no tab row at all, they step aside.
 */
import { el } from './ui-util.js';
import { t } from './i18n.js';

const ITEMS = [
  { id: 'browser', key: 'ws.browser', icon: 'bi-list-nested', sel: '[data-ws-browser]' },   // only workspace layouts have one
  { id: 'properties', key: 'ws.props', icon: 'bi-sliders', sel: '[data-props]' },
  { id: 'layers', key: 'ui.layers', icon: 'bi-layers', sel: '[data-layers-sec]' },
];

export const cleanClosed = (v) => ITEMS.map((i) => i.id).filter((n) => Array.isArray(v) && v.includes(n));

// ---- a workspace layout's palettes (app-workspace.js): tabs, rail buttons and upper sections, each with its palette's name ----
const unitsOf = (box) => [...box.querySelectorAll('[data-ws-lower], [data-ws-rail], [data-ws-palette]')];
// the panel's own content is the palette 'panel' (a rail button, the Window menu); its tab and slot keep the older name 'model'
const nameOf = (x) => { const n = x.dataset.wsLower || x.dataset.wsRail || x.dataset.wsPalette; return n === 'model' ? 'panel' : n; };
const domOf = (name) => (name === 'panel' ? 'model' : name);
const marked = (x) => x.getAttribute('data-cc-closed') !== null;
const mark = (x, on) => { if (marked(x) !== on) x.toggleAttribute('data-cc-closed', on); };   // write only on a change: the observer watches
const railed = (box) => box.classList.contains('ws-railed');   // an icon rail: its buttons choose the palette, the tabs are not drawn

/** Is there a palette behind this tab? The panel's own content tab ("More panels") counts only with something in it (props.js's folded strip is not). */
function there(box, x) {
  if (x.hidden) return false;
  if (nameOf(x) !== 'panel') return true;
  const slot = box.querySelector('.ws-model-slot');
  return !!slot && [...slot.children].some((c) => !c.hidden && !c.classList.contains('cc-ah-tab') && !c.classList.contains('ws-hide'));
}

/** The palette a panel's content sits in → { box, name }, or null outside a workspace layout's palettes. */
function paletteOf(n) {
  const slot = n.closest('.ws-palette-scroll'), box = slot?.closest('.ws-palettes');
  const name = box && unitsOf(box).map(nameOf).find((x) => slot.getAttribute('data-ws-' + domOf(x) + '-scroll') !== null);
  return name ? { box, name } : null;
}

export function mountPanelToggles({ root, settings, persist, dialog, win = window }) {
  const nav = root.querySelector('.cc-tabs');
  if (!nav) return null;
  const page = root.ownerDocument;
  const found = {};
  // a panel moved to another window is no longer under root: the node found before stands
  const node = (it) => (found[it.id] = root.querySelector(it.sel) || found[it.id]);
  const panelOf = (n) => (n?.isConnected && !n.closest('.ws-hide') ? n.closest('aside') : null);
  const shellPanel = (a) => win.ccShellPanels?.panels().find((p) => p.id === (a.classList.contains('cc-left') ? 'left' : 'right'));
  // choose a palette's tab (an upper section has none: asking for one would move the tabs below it)
  const select = ({ box, name }) => { if (box.querySelector(railed(box) ? '[data-ws-rail="' + name + '"]' : '[data-ws-lower="' + domOf(name) + '"]')) win.dispatchEvent(new CustomEvent('cc-vector-palette', { detail: name })); };
  const setClosed = (id, on) => {
    if (settings.closedPanels.includes(id) === on) return;
    settings.closedPanels = on ? [...settings.closedPanels, id] : settings.closedPanels.filter((x) => x !== id);
    persist();
  };

  // a panel on screen: what is drawn in it stays, whatever an older mark says (both palettes were put away, then its edge tab opened it)
  const keepDrawn = (pal, p) => {
    if (bar.hidden || !pal || !p || p.hidden) return;
    for (const x of unitsOf(pal.box)) if (!marked(x)) setClosed(nameOf(x), false);
  };

  function isOpen(n, a) {
    const p = shellPanel(a), pal = paletteOf(n);
    if (!p || p.hidden || (p.tabbed && !p.showing)) return false;
    if (pal && unitsOf(pal.box).some((x) => nameOf(x) === pal.name && marked(x))) return false;
    // nothing drawn = behind another tab; folded by the Properties panel's auto-hide still counts as open
    return n.getClientRects().length > 0 || (a.classList.contains('cc-ah-panel') && !a.classList.contains('cc-ah-open'));
  }

  const buttons = ITEMS.map((it) => {
    const b = el('button', { type: 'button', className: 'cc-panel-toggle', 'aria-pressed': 'false', 'aria-label': t(it.key), title: t(it.key), dataset: { panelToggle: it.id } },
      el('i', { className: 'bi ' + it.icon, 'aria-hidden': 'true' }));
    b.addEventListener('click', () => toggle(it, b));
    b.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') e.stopPropagation(); });   // the button's own key, not the command line's
    return b;
  });
  const bar = el('div', { className: 'cc-panel-toggles', role: 'group', 'aria-label': t('ui.panel_toggles') }, buttons);

  function toggle(it, b) {
    const n = node(it), a = panelOf(n), p = a && shellPanel(a);
    if (!p) return;
    const sp = win.ccShellPanels, pal = paletteOf(n);
    if (p.inWindow) {   // open in the panels window: bring it forward, with the palette if it was put away
      setClosed(it.id, false); sync(); if (pal) select(pal);
      sp.window(p.win)?.focus();
      return;
    }
    const open = isOpen(n, a);
    keepDrawn(pal, p);
    if (!open) {
      setClosed(it.id, false);
      if (p.hidden) sp.show(p.id);
      else if (p.tabbed && !p.showing) sp.activate(p.id);
      sync();
      if (pal) select(pal);
    } else {
      const shared = !!pal && unitsOf(pal.box).some((x) => nameOf(x) !== pal.name && !marked(x) && there(pal.box, x));
      if (pal) setClosed(it.id, true);   // also for the last one: the panel's other icon later brings back its own palette only
      if (!shared) sp.hide(p.id);   // the last one: the panel goes
    }
    b.focus({ preventScroll: true });   // the shell's show() moves the focus to its own pin button
    sync();
  }

  /** Mark the palettes the icons put away (shown = false: none, so nothing stays closed without an icon to bring it back). */
  function applyClosed(shown) {
    const boxes = new Map();
    for (const it of ITEMS) {
      const n = node(it), pal = n?.isConnected ? paletteOf(n) : null;
      if (!pal) continue;
      if (!boxes.has(pal.box)) boxes.set(pal.box, new Set());
      if (shown && settings.closedPanels.includes(it.id)) boxes.get(pal.box).add(pal.name);
    }
    for (const [box, shut] of boxes) {
      const units = unitsOf(box);
      if (units.every((x) => shut.has(nameOf(x)) || !there(box, x))) shut.clear();   // never an empty panel
      for (const x of units) mark(x, shut.has(nameOf(x)));
      for (const sec of box.querySelectorAll('.ws-browser')) {   // a section of tabs goes when all its tabs have
        const tabs = [...sec.querySelectorAll('[data-ws-lower]')];
        mark(sec, tabs.some((x) => shut.has(nameOf(x))) && tabs.every((x) => shut.has(nameOf(x)) || !there(box, x)));
      }
      for (const x of railed(box) ? units.filter((u) => u.dataset.wsRail) : units) {   // the chosen tab was put away: choose one that is still there
        if (x.getAttribute('aria-selected') !== 'true' || !marked(x)) continue;
        const next = [...x.parentNode.children].find((y) => !marked(y) && there(box, y));
        if (next) select({ box, name: nameOf(next) });
      }
    }
  }

  /** CadCraft's own tab row, or the view tabs a workspace layout draws in its place. false = no tab row on screen. */
  function place() {
    if (!nav.classList.contains('ws-hide')) { if (bar.parentNode !== nav) nav.append(bar); return true; }
    const tabs = root.querySelector('[data-ws-blk="viewtabs"]');
    if (!tabs) { bar.remove(); return false; }
    if (bar.previousElementSibling !== tabs) tabs.after(bar);
    return true;
  }

  function sync() {
    // phone and tablet sheets, the look-only frame and a layout's own window have no panels to close
    const shown = place() && !!win.ccShellPanels && !page.documentElement.classList.contains('cc-phone') && !page.documentElement.classList.contains('cc-sheets')
      && !page.body.classList.contains('embed-look') && !root.dataset.layoutwin;
    if (bar.hidden !== !shown) bar.hidden = !shown;
    applyClosed(shown);
    ITEMS.forEach((it, i) => {
      const n = node(it), a = panelOf(n), on = String(!!a && isOpen(n, a));
      if (buttons[i].hidden !== !a) buttons[i].hidden = !a;
      if (buttons[i].getAttribute('aria-pressed') !== on) buttons[i].setAttribute('aria-pressed', on);
    });
  }

  // a panel is also opened and closed by its own buttons, the edge tabs, commands, menus and a change of layout: follow them all
  let raf = 0;
  const soon = () => { raf ||= requestAnimationFrame(() => { raf = 0; sync(); }); };
  const watch = new MutationObserver(soon);
  for (const a of root.querySelectorAll(':scope > aside')) watch.observe(a, { subtree: true, childList: true, attributes: true, attributeFilter: ['class', 'hidden', 'aria-selected', 'data-ws-rail-shows'] });
  watch.observe(nav, { attributes: true, attributeFilter: ['class'] });
  watch.observe(page.documentElement, { attributes: true, attributeFilter: ['class'] });
  watch.observe(page.body, { attributes: true, attributeFilter: ['class'] });
  for (const type of ['load', 'resize', 'cc-workspace-drawn']) win.addEventListener(type, soon);
  win.addEventListener('cc-vector-palette', (e) => {   // the Window menu picks a palette: one that was put away comes back
    for (const it of ITEMS) {
      const n = found[it.id], pal = n?.isConnected ? paletteOf(n) : null;
      if (pal?.name !== e.detail) continue;
      const a = panelOf(n);
      keepDrawn(pal, a && shellPanel(a));
      setClosed(it.id, false);
    }
    soon();
  });
  dialog?.addEventListener('cc-settings-reset', () => { settings.closedPanels = []; persist(); soon(); });
  sync();

  return {
    sync,
    /** A command asks for a panel (PROPERTIES, Ctrl+1, a double-click): one that is closed, or behind another panel’s tab, or put away by its icon, comes back. */
    reveal(id) {
      const n = node(ITEMS.find((i) => i.id === id)), a = panelOf(n), p = a && shellPanel(a);
      if (bar.hidden) return;   // no icons on this screen: nothing is closed by them
      sync();
      const pal = n?.isConnected ? paletteOf(n) : null;
      const away = !!p && !p.inWindow && (p.hidden || (p.tabbed && !p.showing));
      const putAway = !!pal && unitsOf(pal.box).some((x) => nameOf(x) === pal.name && marked(x));
      if (!away && !putAway) return;
      keepDrawn(pal, p);
      setClosed(id, false);
      if (away) win.ccShellPanels[p.hidden ? 'show' : 'activate'](p.id);
      sync();
      if (pal) select(pal);
    },
  };
}
