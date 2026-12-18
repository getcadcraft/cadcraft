/* SPDX-License-Identifier: Apache-2.0 */
/**
 * layout-tabs-ui.js: the right-click menu and the drag-to-reorder of the sheet (layout) tabs along the bottom (FX.606).
 * attachSheetTab(ctx, button, layout) is called for each layout tab by cadui-tabs3d.js renderTabs(). The work itself is
 * layout-ops.js (also behind the -LAYOUT command). Never a native dialog: rename types in the tab itself, delete is one
 * undo step and says so.
 */
import { el } from './ui-util.js';
import { t } from './i18n.js';
import { copyLayout, deleteLayout, moveLayout, renameLayout } from './layout-ops.js';
import { openLayoutWindow } from './layout-window.js';

let menu = null, dragged = null;
const closeMenu = () => { if (menu) { menu.remove(); menu = null; } };

export function attachSheetTab(ctx, b, lay) {
  const { doc, print, root } = ctx;
  const rerender = () => ctx.renderTabs?.();
  const say = (r, ok) => { if (!r.ok) print(t(r.error, { n: r.n })); else if (ok) print(ok); };
  const goTo = (l) => { doc.setSpace(l); ctx.applyCorner?.(); };

  const actions = {
    window: () => { openLayoutWindow({ doc, host: ctx.host, layout: lay, print, t }); },   // inside the menu's click: browsers block other windows
    copy: () => { const r = copyLayout(doc, lay); if (r.ok) { goTo(r.layout); print(t('layoutops.copied', { from: lay.name, name: r.layout.name })); } else say(r); rerender(); },
    rename: () => renameInline(),
    delete: () => { const r = deleteLayout(doc, lay); say(r, t('props.sheet.deleted', { name: lay.name })); ctx.applyCorner?.(); rerender(); },
    first: () => { say(moveLayout(doc, lay, 'start')); rerender(); },
    left: () => { say(moveLayout(doc, lay, 'left')); rerender(); },
    right: () => { say(moveLayout(doc, lay, 'right')); rerender(); },
    last: () => { say(moveLayout(doc, lay, 'end')); rerender(); },
    new: () => ctx.engine.run('NEWLAYOUT'),
    // as in AutoCAD: this sheet's page setup and plot (the sheet opens first)
    pagesetup: () => { if (doc.layout !== lay) goTo(lay); ctx.engine.run('PAGESETUP'); },
    plot: () => { if (doc.layout !== lay) goTo(lay); ctx.engine.run('PLOT'); },
  };

  function renameInline() {
    const input = el('input', { type: 'text', className: 'cc-input cc-tab-edit', value: lay.name, maxLength: 255, 'aria-label': t('layoutops.rename.label', { name: lay.name }) });
    let done = false;
    const finish = (commit) => {
      if (done) return;
      done = true;
      if (commit) { const r = renameLayout(doc, lay, input.value); if (!r.ok) print(t(r.error)); }
      rerender();
    };
    input.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Enter') { e.preventDefault(); finish(true); } else if (e.key === 'Escape') { e.preventDefault(); finish(false); } });
    input.addEventListener('blur', () => finish(true));
    b.replaceWith(input);
    input.focus(); input.select();
  }

  function openMenu(x, y) {
    closeMenu();
    const i = doc.layouts.indexOf(lay), n = doc.layouts.length;
    const item = (key, icon, label, disabled) => el('button', { type: 'button', role: 'menuitem', disabled: !!disabled, dataset: { tabAct: key }, onclick: () => { closeMenu(); actions[key](); } },
      el('i', { className: 'bi ' + icon, 'aria-hidden': 'true' }), ' ', label);
    menu = el('div', { className: 'cc-menu-list cc-dynvis cc-ctxmenu cc-tabmenu', role: 'menu', 'aria-label': t('layoutops.menu.title', { name: lay.name }), dataset: { ctxMenu: 'layout-tab' } },
      item('window', 'bi-window-plus', t('layoutwin.open')),
      el('hr'),
      item('copy', 'bi-files', t('layoutops.copy')), item('rename', 'bi-pencil', t('layoutops.rename')), item('delete', 'bi-trash', t('layoutops.delete')),
      el('hr'),
      item('first', 'bi-chevron-bar-left', t('layoutops.first'), i <= 0), item('left', 'bi-chevron-left', t('layoutops.left'), i <= 0),
      item('right', 'bi-chevron-right', t('layoutops.right'), i >= n - 1), item('last', 'bi-chevron-bar-right', t('layoutops.last'), i >= n - 1),
      el('hr'),
      item('pagesetup', 'bi-file-earmark-ruled', t('layoutops.pagesetup')), item('plot', 'bi-printer', t('layoutops.plot')),
      el('hr'),
      item('new', 'bi-plus-lg', t('layoutops.new')));
    menu.style.position = 'fixed';
    menu.style.visibility = 'hidden';
    root.append(menu);
    // inside the window: above the click when there is no room below (the tabs sit at the bottom), never past an edge
    const r = menu.getBoundingClientRect(), vw = document.documentElement.clientWidth, vh = document.documentElement.clientHeight, M = 8;
    menu.style.left = Math.max(M, Math.min(x, vw - r.width - M)) + 'px';
    menu.style.top = Math.max(M, Math.min(y, vh - r.height - M)) + 'px';
    menu.style.right = 'auto';
    menu.style.visibility = '';
    menu.addEventListener('keydown', (k) => {
      if (k.key === 'Escape') { k.stopPropagation(); closeMenu(); b.focus(); return; }
      if (k.key === 'ArrowDown' || k.key === 'ArrowUp') {
        const items = [...menu.querySelectorAll('button:not(:disabled)')], at = items.indexOf(document.activeElement), d = k.key === 'ArrowDown';
        k.preventDefault(); items[at < 0 ? (d ? 0 : items.length - 1) : (at + (d ? 1 : items.length - 1)) % items.length]?.focus();
      }
    });
    menu.querySelector('button:not(:disabled)')?.focus();
    setTimeout(() => document.addEventListener('pointerdown', (p) => { if (menu && !menu.contains(p.target)) closeMenu(); }, { once: true }), 0);
  }

  b.addEventListener('contextmenu', (e) => {
    e.preventDefault();
    const r = b.getBoundingClientRect();
    openMenu(e.clientX || r.left, e.clientY || r.top);   // the menu key / Shift+F10 has no pointer: at the tab
  });
  b.dataset.sheet = lay.name;

  // drag a tab to a new place (the drop mark shows which side of the other tab it will land on)
  b.draggable = true;
  b.addEventListener('dragstart', (e) => { dragged = lay; e.dataTransfer.effectAllowed = 'move'; try { e.dataTransfer.setData('text/plain', lay.name); } catch { /* some browsers refuse */ } });
  b.addEventListener('dragend', () => { dragged = null; for (const x of b.parentElement?.querySelectorAll('.is-drop-before, .is-drop-after') || []) x.classList.remove('is-drop-before', 'is-drop-after'); });
  const side = (e) => { const r = b.getBoundingClientRect(); return e.clientX < r.left + r.width / 2 ? 'before' : 'after'; };
  b.addEventListener('dragover', (e) => {
    if (!dragged || dragged === lay) return;
    e.preventDefault(); e.dataTransfer.dropEffect = 'move';
    b.classList.toggle('is-drop-before', side(e) === 'before'); b.classList.toggle('is-drop-after', side(e) === 'after');
  });
  b.addEventListener('dragleave', () => b.classList.remove('is-drop-before', 'is-drop-after'));
  b.addEventListener('drop', (e) => {
    if (!dragged || dragged === lay) return;
    e.preventDefault();
    const mover = dragged, s = side(e);
    dragged = null;
    // a position among the sheets once the mover is taken out: the target's place, +1 when dropped on its right half
    const others = doc.layouts.filter((l) => l !== mover);
    const at = others.indexOf(lay) + (s === 'after' ? 1 : 0);
    const r = moveLayout(doc, mover, at + 1);
    say(r);
    rerender();
  });
}

/** A menu with the one entry "Open in a new window" for the model (layout null) or a sheet, at (x, y), else at `anchor`. */
export function openWindowMenu(ctx, layout, anchor, x, y) {
  const { doc, print, root } = ctx;
  closeMenu();
  const item = el('button', { type: 'button', role: 'menuitem', dataset: { tabAct: 'window' }, onclick: () => { closeMenu(); openLayoutWindow({ doc, host: ctx.host, layout, print, t }); } },
    el('i', { className: 'bi bi-window-plus', 'aria-hidden': 'true' }), ' ', t('layoutwin.open'));
  menu = el('div', { className: 'cc-menu-list cc-dynvis cc-ctxmenu cc-tabmenu', role: 'menu', 'aria-label': layout ? layout.name : t('app.tab.model'), dataset: { ctxMenu: 'window-tab' } }, item);
  menu.style.position = 'fixed';
  menu.style.visibility = 'hidden';
  root.append(menu);
  const at = anchor.getBoundingClientRect(), r = menu.getBoundingClientRect(), vw = document.documentElement.clientWidth, vh = document.documentElement.clientHeight, M = 8;
  menu.style.left = Math.max(M, Math.min(x || at.left, vw - r.width - M)) + 'px';
  menu.style.top = Math.max(M, Math.min(y || at.bottom, vh - r.height - M)) + 'px';
  menu.style.right = 'auto';
  menu.style.visibility = '';
  menu.addEventListener('keydown', (k) => { if (k.key === 'Escape') { k.stopPropagation(); closeMenu(); anchor.focus(); } });
  item.focus();
  setTimeout(() => document.addEventListener('pointerdown', (p) => { if (menu && !menu.contains(p.target)) closeMenu(); }, { once: true }), 0);
}

/** The Model tab's menu under the drawing. */
export function attachModelTab(ctx, b) {
  b.addEventListener('contextmenu', (e) => { e.preventDefault(); openWindowMenu(ctx, null, b, e.clientX, e.clientY); });
}
