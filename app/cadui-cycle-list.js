/* SPDX-License-Identifier: Apache-2.0 */
/**
 * cadui-cycle-list.js — ORS3.5: the small list at the pointer that selection cycling shows when Settings › Selection cycling is
 * "List" and a click lands where several objects overlap. Tab and the arrow keys step through it, Enter picks, Esc closes.
 * The highlighted row is shown on the drawing (onHover). The choosing is done by the caller (cadui-cycle-grips.js click()).
 *
 *   showCycleList({ stage, over, view, at (world), items [{ id, label, layer }], onHover, onPick, onClose }) → { close }
 */
import { el } from './ui-util.js';
import { cycleStep } from './selectpoly.js';

export function showCycleList({ stage, over, view, at, items, label, onHover, onPick, onClose }) {
  const s = view.toScreen(at.x, at.y), cr = over.getBoundingClientRect(), sr = stage.getBoundingClientRect();
  let cur = 0;
  const rows = items.map((it, i) => {
    const b = el('button', { type: 'button', role: 'menuitem', className: 'cc-cycle-row', 'data-id': String(it.id) }, it.label + (it.layer !== '' ? ' (' + it.layer + ')' : ''));
    b.addEventListener('mouseenter', () => mark(i));
    b.addEventListener('focus', () => mark(i));
    b.addEventListener('click', (ev) => { ev.stopPropagation(); done(); onPick(it.id, i); });
    return b;
  });
  const box = el('div', { className: 'cc-menu-list cc-dynvis cc-cyclelist', role: 'menu', 'aria-label': label }, ...rows);
  function mark(i) { cur = i; rows.forEach((r, k) => r.setAttribute('aria-current', String(k === i))); onHover?.(items[i].id); }
  function done() { document.removeEventListener('pointerdown', away, true); box.remove(); }
  function close() { done(); onClose?.(); }
  function away(ev) { if (!box.contains(ev.target)) close(); }
  box.addEventListener('keydown', (ev) => {
    const k = ev.key;
    if (k === 'Escape') { ev.stopPropagation(); ev.preventDefault(); close(); return; }
    if (k === 'Enter' || k === ' ') { ev.stopPropagation(); ev.preventDefault(); rows[cur].click(); return; }
    if (k === 'Tab' || k === 'ArrowDown' || k === 'ArrowUp') {
      ev.preventDefault(); ev.stopPropagation();
      const n = cycleStep(cur, rows.length, k === 'ArrowUp' || (k === 'Tab' && ev.shiftKey));
      rows[n].focus();
    }
  });
  box.style.left = Math.round(cr.left - sr.left + view.x0 + s.x + 10) + 'px';
  box.style.top = Math.round(cr.top - sr.top + view.y0 + s.y + 10) + 'px';
  stage.append(box);
  document.addEventListener('pointerdown', away, true);
  mark(0);
  rows[0].focus();
  return { close, el: box };
}
