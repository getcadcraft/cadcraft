/* SPDX-License-Identifier: Apache-2.0 */
/**
 * makeviewport-ui.js — the right-click entry for MAKEVIEWPORT (0.12 PLAN2D.9). Page side only; the engine is makeviewport.js.
 * A right click on a rectangle in model space (or with a rectangle selected) opens a small menu: "Make viewport…" starts MAKEVIEWPORT on
 * that rectangle, "Repeat the last command" is what a right click did before. Any other right click is as it was (Enter).
 */
import { isRectangle } from './makeviewport.js';

export function installMakeViewportMenu({ ui, view, host, engine, doc, el, t, focusCommandLine }) {
  let menu = null;
  const close = () => { if (menu) { menu.remove(); menu = null; } };
  /** The rectangle the right click means: the one under the pointer, else the one selected alone. */
  function rectangleAt(world) {
    const id = host.pickAt(world);
    const e = id ? doc.get(id) : null;
    if (isRectangle(e)) return e;
    const sel = [...host.selection];
    const one = sel.length === 1 ? doc.get(sel[0]) : null;
    return isRectangle(one) ? one : null;
  }
  /** → true when the menu was opened (the caller then does nothing else). `raw` = the click in the drawing; `repeat` = what the right click did before. */
  function show(ev, raw, repeat) {
    close();
    if (engine.busy || !doc.inModel || doc.layout) return false;
    const e = rectangleAt(raw);
    if (!e) return false;
    const item = (label, icon, fn, key) => el('button', { type: 'button', role: 'menuitem', dataset: { ctx: key }, onclick: () => { close(); fn(); } }, el('i', { className: 'bi ' + icon, 'aria-hidden': 'true' }), ' ', label);
    menu = el('div', { className: 'cc-menu-list cc-dynvis cc-ctxmenu', role: 'menu', 'aria-label': t('makevp.menu.title'), dataset: { ctxMenu: 'rectangle' } },
      item(t('makevp.menu.make'), 'bi-window-plus', () => { host.setSelection(new Set([e.id])); engine.run('MAKEVIEWPORT'); }, 'makeviewport'),
      item(t('makevp.menu.repeat'), 'bi-arrow-repeat', () => repeat(), 'repeat'));
    const sr = ui.stage.getBoundingClientRect();
    menu.style.left = Math.round(ev.clientX - sr.left) + 'px';
    menu.style.top = Math.round(ev.clientY - sr.top) + 'px';
    menu.addEventListener('keydown', (k) => { if (k.key === 'Escape') { k.stopPropagation(); close(); focusCommandLine?.(); } });
    ui.stage.append(menu);
    menu.querySelector('button')?.focus();
    setTimeout(() => document.addEventListener('pointerdown', (p) => { if (menu && !menu.contains(p.target)) close(); }, { once: true }), 0);
    return true;
  }
  return { show, close };
}
