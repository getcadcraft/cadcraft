/* SPDX-License-Identifier: Apache-2.0 */
/**
 * xref-columns.js — the columns of the Linked drawings table (MW.1440), in the window and in the side panel: a grip on each heading
 * (drag to widen or narrow, double click to fit; Alt+Left / Alt+Right with the heading focused), and a menu that says which columns
 * show. What a person chose is kept per place by the caller ({ w: { column: rem }, show: { column: bool } }).
 */
export const MIN_REM = 3, MAX_REM = 80, STEP_REM = 1;
/** Columns left out of a narrow side panel until the person ticks them. */
export const NARROW_HIDDEN = ['path', 'found', 'watch'];
export const NARROW_REM = 22;

/** The stored choice, cleaned: widths inside the limits, ticks as booleans, only known columns. */
export function cleanCols(raw, known) {
  const out = { w: {}, show: {} };
  for (const k of known) {
    const w = Number(raw?.w?.[k]);
    if (Number.isFinite(w) && w > 0) out.w[k] = Math.min(MAX_REM, Math.max(MIN_REM, w));
    if (k !== 'name' && typeof raw?.show?.[k] === 'boolean') out.show[k] = raw.show[k];
  }
  return out;
}
/** Does column k show? Name always does. */
export const shows = (state, k, narrow) => k === 'name' || (state.show[k] ?? !(narrow && NARROW_HIDDEN.includes(k)));

export function columnControls({ el, t, win, table, headRow, box, get, save, repaint, allCols, visibleCols }) {
  const rem = () => parseFloat(win.getComputedStyle(win.document.documentElement).fontSize) || 16;
  const thOf = (k) => headRow.querySelector('th[data-xref-col="' + k + '"]');
  const widthOf = (k) => (thOf(k)?.getBoundingClientRect().width || 0) / rem();
  let dragging = false, menu = null;

  /** Before the first change every column keeps the width it has now, so one can change alone. */
  function freeze() {
    const s = get(), now = visibleCols().map((k) => [k, widthOf(k)]);
    for (const [k, w] of now) if (!s.w[k] && w) s.w[k] = Math.max(MIN_REM, Math.round(w * 100) / 100);
    return s;
  }
  /** The widths on the table: fixed once anything was widened or narrowed, else the browser's own layout. */
  function apply() {
    const s = get(), cols = visibleCols(), fixed = cols.some((k) => s.w[k]);
    let sum = 0;
    for (const k of cols) {
      const th = thOf(k); if (!th) continue;
      const w = fixed ? s.w[k] || 7 : 0;
      th.style.width = fixed ? w + 'rem' : '';
      sum += w;
    }
    const end = headRow.querySelector('th[data-xref-colend]');
    table.style.tableLayout = fixed ? 'fixed' : '';
    table.style.width = fixed ? (sum + (end ? 2.25 : 0)) + 'rem' : '100%';
    if (fixed) for (const c of table.querySelectorAll('tbody td')) { c.style.overflow = 'hidden'; c.style.textOverflow = 'ellipsis'; c.style.overflowWrap = 'anywhere'; }
  }
  function setWidth(k, w) {
    const s = freeze();
    s.w[k] = Math.min(MAX_REM, Math.max(MIN_REM, Math.round(w * 100) / 100));
    apply();
  }
  /** As wide as the widest thing in the column, heading included. */
  function fit(k) {
    const i = [...headRow.cells].indexOf(thOf(k));
    if (i < 0) return;
    const cells = [thOf(k), ...[...table.tBodies[0].rows].map((r) => r.cells[i]).filter((c) => c && c.colSpan === 1)];
    let max = 0;
    for (const c of cells) {
      const was = c.style.whiteSpace, wrapped = [...c.querySelectorAll('button, span, div')].map((n) => [n, n.style.whiteSpace]);
      c.style.whiteSpace = 'nowrap'; for (const [n] of wrapped) n.style.whiteSpace = 'nowrap';
      const range = win.document.createRange(); range.selectNodeContents(c);
      const left = c.getBoundingClientRect().left;
      let right = left; for (const r of range.getClientRects()) right = Math.max(right, r.right);
      const cs = win.getComputedStyle(c);
      max = Math.max(max, right - left + parseFloat(cs.paddingRight || 0) + 4);
      c.style.whiteSpace = was; for (const [n, v] of wrapped) n.style.whiteSpace = v;
    }
    setWidth(k, max / rem());
    save();
  }
  /** The grip on a heading's right edge. */
  function grip(k, label) {
    const words = t('xref.col.grip', { col: label });
    const g = el('span', { role: 'separator', 'aria-orientation': 'vertical', 'aria-label': words, title: words, dataset: { xrefGrip: k },
      style: 'position:absolute;top:0;bottom:0;right:0;width:.5rem;cursor:col-resize;touch-action:none;border-right:2px solid var(--bs-border-color,#999);user-select:none' });
    g.addEventListener('pointerdown', (e) => {
      if (e.button !== 0) return;
      e.preventDefault(); e.stopPropagation();
      const x = e.clientX, start = widthOf(k);
      let moved = false;
      dragging = true;
      try { g.setPointerCapture(e.pointerId); } catch { /* a synthetic pointer */ }
      const move = (ev) => { if (!moved && Math.abs(ev.clientX - x) < 3) return; moved = true; setWidth(k, start + (ev.clientX - x) / rem()); };
      const up = () => { g.removeEventListener('pointermove', move); g.removeEventListener('pointerup', up); g.removeEventListener('pointercancel', up); dragging = false; if (moved) { save(); repaint(); } };
      g.addEventListener('pointermove', move); g.addEventListener('pointerup', up); g.addEventListener('pointercancel', up);
    });
    g.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); });   // never a sort
    g.addEventListener('dblclick', (e) => { e.preventDefault(); e.stopPropagation(); fit(k); });
    return g;
  }
  headRow.addEventListener('keydown', (e) => {
    const k = e.target.closest?.('th[data-xref-col]')?.dataset.xrefCol;
    if (!k || !e.altKey || (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight')) return;
    e.preventDefault(); e.stopPropagation();   // Alt+Left would leave the page
    setWidth(k, widthOf(k) + (e.key === 'ArrowLeft' ? -STEP_REM : STEP_REM));
    save();
  });

  function closeMenu(back) {
    if (!menu) return;
    const { node, from, off } = menu;
    menu = null; off(); node.remove();
    if (back) (from?.isConnected ? from : headRow.querySelector('[data-xref-colmenu]'))?.focus();
  }
  function openMenu(from) {
    closeMenu();
    const item = (attrs, label, on) => el('button', { type: 'button', className: 'btn btn-link text-start', style: 'display:block;width:100%;color:inherit;text-decoration:none;padding:.15rem .6rem;font:inherit', ...attrs },
      on === null ? '' : el('i', { className: 'bi bi-check-lg', 'aria-hidden': 'true', style: 'visibility:' + (on ? 'visible' : 'hidden') + ';margin-right:.35rem' }), label);
    const narrow = menuNarrow();
    const items = allCols().map((k) => {
      const on = shows(get(), k, narrow);
      const b = item({ role: 'menuitemcheckbox', 'aria-checked': String(on), dataset: { xrefColTick: k }, disabled: k === 'name' }, t('xref.panel.col.' + k), on);
      b.addEventListener('click', (e) => { e.stopPropagation(); get().show[k] = !shows(get(), k, narrow); save(); repaint(); openMenu(from); menu?.node.querySelector('[data-xref-col-tick="' + k + '"]')?.focus(); });
      return b;
    });
    const reset = item({ role: 'menuitem', dataset: { xrefColReset: '' } }, t('xref.col.reset'), null);
    reset.addEventListener('click', (e) => { e.stopPropagation(); const s = get(); s.w = {}; s.show = {}; save(); closeMenu(); repaint(); headRow.querySelector('[data-xref-colmenu]')?.focus(); });
    const node = el('div', { role: 'menu', 'aria-label': t('xref.col.menu'), dataset: { xrefColMenu: '' },
      style: 'position:absolute;right:0;top:' + (headRow.getBoundingClientRect().bottom - box.getBoundingClientRect().top) + 'px;z-index:40;background:var(--sheet-2,#fff);border:1px solid var(--bs-border-color,#999);border-radius:.4rem;padding:.3rem 0;min-width:11rem;box-shadow:0 .3rem .8rem rgba(0,0,0,.2)' }, items, reset);
    node.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' || e.key === 'Tab') { e.preventDefault(); e.stopPropagation(); closeMenu(true); return; }
      const list = [...node.querySelectorAll('button:not([disabled])')], at = list.indexOf(win.document.activeElement);
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); e.stopPropagation(); list[(at + (e.key === 'ArrowDown' ? 1 : -1) + list.length) % list.length]?.focus(); }
      else if (e.key === 'Enter' || e.key === ' ') e.stopPropagation();
    });
    const outside = (e) => { if (!node.contains(e.target)) closeMenu(); };
    win.document.addEventListener('pointerdown', outside, true);
    menu = { node, from, off: () => win.document.removeEventListener('pointerdown', outside, true) };
    box.append(node);
    node.querySelector('button:not([disabled])')?.focus();
  }
  let menuNarrow = () => false;
  headRow.addEventListener('contextmenu', (e) => { e.preventDefault(); e.stopPropagation(); openMenu(win.document.activeElement); });
  /** The small button at the heading row's end. */
  function endCell() {
    const b = el('button', { type: 'button', className: 'btn btn-link p-0', style: 'color:inherit', title: t('xref.col.menu'), 'aria-label': t('xref.col.menu'), 'aria-haspopup': 'menu', dataset: { xrefColmenu: '' } }, el('i', { className: 'bi bi-three-dots-vertical', 'aria-hidden': 'true' }));
    b.addEventListener('click', (e) => { e.stopPropagation(); if (menu) closeMenu(); else openMenu(b); });
    return el('th', { scope: 'col', style: 'width:2.25rem;text-align:right', dataset: { xrefColend: '' } }, b);
  }
  return { apply, grip, endCell, fit, close: closeMenu, setNarrow: (fn) => { menuNarrow = fn; }, get dragging() { return dragging; } };
}
