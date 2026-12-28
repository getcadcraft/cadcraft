/* SPDX-License-Identifier: Apache-2.0 */
/**
 * layermove-ui.js: the Layers list's part of moving objects between layers (0.15 VX.2). cadui-layers.js asks for the pieces of a row;
 * layermove.js does the work. Nothing here looks for the Layers section by its place in the page: every handler is on the row it belongs
 * to, so the list works wherever a layout carries or pops it out.
 *
 *   mountLayerMove({ doc, host, view, print, el, root }) → {
 *     rowParts(layer)        → { caret, marker, move }   the three small controls a row gets
 *     objectsRow(name)       → the <li> that lists a layer's objects (when its row is open)
 *     isOpen(name) / toggle(name)
 *     markSelection(ul)      → update the markers, move buttons and counts of the rows in `ul` in place (cheap; per selection or change)
 *     dropOn(ev, name)       → true when the drag is ours and was handled; wire it to a row's dragover / drop
 *     rowMenu(ev, name)      → the right-click menu of a row
 *     chooser({ x, y, ids }) → the small "Move to layer" chooser (also the drawing's right-click entry)
 *     moveIds(ids, name, opts) }
 */
import { listOf } from './materials.js';   // MW.1670
import { mw } from './materials-words.js';
import { t } from './i18n.js';
import { duplicateLayer } from './layernames.js';
import { moveToLayer, moveSaid, layerIndex, selectionByLayer, layerLines, findLayer, layerNameProblem } from './layermove.js';

export const DRAG = 'application/x-cc-objs';   // the objects being dragged: a JSON list of ids

export function mountLayerMove({ doc, host, view, print, el, root, swatch, render }) {
  const open = new Set();   // layers whose rows are open, for this drawing session
  doc.on((kind) => { if (kind === 'load') open.clear(); });
  const say = (r, copy) => { for (const s of moveSaid(r, copy)) print(s); };
  const selIds = () => [...host.selection].filter((id) => doc.get(id));

  function moveIds(ids, name, opts = {}) {
    const r = moveToLayer(doc, ids, name, opts);
    say(r, opts.copy);
    return r;
  }
  const moveSelectionHere = (name) => {
    const ids = selIds();
    if (!ids.length) { print(t('layerrow.nosel')); return null; }
    return moveIds(ids, name);
  };
  const selectLayer = (name, add = false) => {
    const ids = (layerIndex(doc).byLayer.get(name) || []).filter((id) => doc.editable(doc.get(id)));
    if (!ids.length) { print(t('layerrow.empty')); return; }
    host.setSelection(new Set(add ? [...host.selection, ...ids] : ids));
  };

  // ---- the controls of a row ----
  function rowParts(l) {
    const name = l.name, isOpen = open.has(name);
    const caret = el('button', { type: 'button', className: 'cc-layer-caret', 'aria-expanded': String(isOpen), title: t(isOpen ? 'layerrow.close' : 'layerrow.open', { name }), 'aria-label': t(isOpen ? 'layerrow.close' : 'layerrow.open', { name }), dataset: { layerCaret: name }, onClick: () => toggle(name) },
      el('i', { className: 'bi bi-chevron-' + (isOpen ? 'down' : 'right'), 'aria-hidden': 'true' }));   // i18n-ignore: icon class
    const marker = el('span', { className: 'cc-layer-sel', draggable: 'true', hidden: true, dataset: { layerSel: name } });
    marker.addEventListener('dragstart', (ev) => {
      ev.stopPropagation();   // not the row's own drag (a layer onto a group)
      const ids = selIds();
      if (!ids.length) { ev.preventDefault(); return; }
      ev.dataTransfer.setData(DRAG, JSON.stringify(ids.slice(0, 50000)));
      ev.dataTransfer.effectAllowed = 'move';
    });
    const move = el('button', { type: 'button', className: 'cc-layer-mv', title: t('layerrow.move'), 'aria-label': t('layerrow.move.aria', { name }), dataset: { layerMove: name }, onClick: () => { moveSelectionHere(name); } },
      el('i', { className: 'bi bi-box-arrow-in-down-right', 'aria-hidden': 'true' }));   // i18n-ignore: icon class
    const count = el('span', { className: 'cc-layer-n cc-muted', dataset: { layerCount: name } });
    return { caret, marker, ov: el('span', { className: 'cc-layer-ov' }, count, move) };   // the count and the button overlay the end of the name on hover or focus: they take no room from it
  }
  function toggle(name) { if (open.has(name)) open.delete(name); else open.add(name); render?.(); }

  /** Update the markers, buttons and counts of the rows under `ul` without redrawing them. */
  const seen = { version: -1, map: null, selSig: '' };
  function markSelection(ul, force = false) {
    const ids = selIds();
    let sum = 0; for (const id of ids) sum += id;
    const sig = ids.length + ':' + sum;
    const stale = seen.version !== doc.version || seen.map !== doc.entities;
    if (!force && !stale && seen.selSig === sig && seen.ul === ul) return;
    seen.version = doc.version; seen.map = doc.entities; seen.selSig = sig; seen.ul = ul;
    const by = selectionByLayer(doc, ids), idx = layerIndex(doc).byLayer;
    for (const b of ul.querySelectorAll('.cc-layer-line')) { const ln = b.dataset.layerLine; b.setAttribute('aria-pressed', String(host.selection.has(Number(ln)))); }
    for (const li of ul.querySelectorAll('li[data-layer-row]')) {
      const name = li.dataset.layerRow, n = by.get(name) || 0;
      const m = li.querySelector('.cc-layer-sel');
      if (m) { m.hidden = !n; m.title = n ? t('layerrow.holds', { n }) : ''; m.setAttribute('aria-label', n ? t('layerrow.holds', { n }) : ''); m.dataset.n = String(n); }
      li.classList.toggle('has-sel', n > 0);
      const mv = li.querySelector('.cc-layer-mv');
      if (mv) mv.disabled = !ids.length || (n === ids.length);   // nothing to move, or all of it is here already
      const c = li.querySelector('.cc-layer-n');
      if (c) { const v = String(idx.get(name)?.length || 0); if (c.textContent !== v) c.textContent = v; }
    }
  }

  // ---- the objects of an open layer ----
  function objectsRow(name) {
    const { lines, more } = layerLines(doc, name);
    const kids = lines.map((ln) => {
      const b = el('button', { type: 'button', className: 'cc-layer-line', draggable: 'true', title: t('layerrow.dragline'), dataset: { layerLine: String(ln.id), layerLineOf: name } },
        el('span', { className: 'cc-layer-line-t' }, ln.label), ln.sub ? el('span', { className: 'cc-muted cc-layer-line-s' }, ' ' + ln.sub) : null);
      b.setAttribute('aria-pressed', String(ln.ids.every((i) => host.selection.has(i))));
      b.addEventListener('click', (ev) => {
        const ids = ln.ids.filter((i) => doc.get(i) && doc.editable(doc.get(i)));
        if (!ids.length) { print(t('layermove.locked', { n: ln.ids.length })); return; }
        if (ev.ctrlKey || ev.metaKey || ev.shiftKey) { const s = new Set(host.selection); const all = ids.every((i) => s.has(i)); for (const i of ids) { if (all) s.delete(i); else s.add(i); } host.setSelection(s); }
        else host.setSelection(new Set(ids));
        b.setAttribute('aria-pressed', String(ids.every((i) => host.selection.has(i))));
      });
      const hover = (on) => { if (!view?.state) return; view.state.hover = on ? ln.id : null; view.invalidate?.(); };   // the drawing's own hover highlight
      b.addEventListener('pointerenter', () => hover(true)); b.addEventListener('pointerleave', () => hover(false));
      b.addEventListener('focus', () => hover(true)); b.addEventListener('blur', () => hover(false));
      b.addEventListener('dragstart', (ev) => { ev.stopPropagation(); ev.dataTransfer.setData(DRAG, JSON.stringify(ln.ids)); ev.dataTransfer.effectAllowed = 'move'; });
      return b;
    });
    if (!kids.length) kids.push(el('p', { className: 'cc-note cc-layer-none' }, t('layerrow.empty')));
    if (more) kids.push(el('p', { className: 'cc-note cc-layer-more' }, t('layerrow.more', { n: more })));
    return el('li', { className: 'cc-layer-objs', dataset: { layerObjs: name } }, ...kids);
  }

  // ---- drop on a row ----
  function dropOn(ev, name) {
    const types = ev.dataTransfer?.types;
    if (!types || ![...types].includes(DRAG)) return false;
    if (ev.type === 'dragover') { ev.preventDefault(); ev.dataTransfer.dropEffect = 'move'; ev.currentTarget.classList.add('is-drop'); return true; }
    if (ev.type === 'dragleave') { ev.currentTarget.classList.remove('is-drop'); return true; }
    ev.preventDefault();
    ev.currentTarget.classList.remove('is-drop');
    let ids = [];
    try { ids = JSON.parse(ev.dataTransfer.getData(DRAG) || '[]'); } catch { /* not ours */ }
    if (Array.isArray(ids) && ids.length) moveIds(ids.filter((i) => Number.isInteger(i)), name);
    return true;
  }

  // ---- small popups: a row's menu and the layer chooser ----
  let pop = null;
  const closePop = () => { if (!pop) return; pop.remove(); pop = null; root.ownerDocument.removeEventListener('pointerdown', outside, true); };
  const outside = (e) => { if (pop && !pop.contains(e.target)) closePop(); };
  function place(menu, x, y) {
    menu.style.position = 'fixed'; menu.style.visibility = 'hidden';
    root.append(menu);
    const r = menu.getBoundingClientRect(), d = root.ownerDocument.documentElement, M = 8;
    menu.style.left = Math.max(M, Math.min(x, d.clientWidth - r.width - M)) + 'px';
    menu.style.top = Math.max(M, Math.min(y, d.clientHeight - r.height - M)) + 'px';
    menu.style.right = 'auto'; menu.style.visibility = '';
    menu.addEventListener('contextmenu', (e) => e.preventDefault());
    setTimeout(() => root.ownerDocument.addEventListener('pointerdown', outside, true), 0);
  }
  function rowMenu(ev, name) {
    ev.preventDefault();
    closePop();
    const n = selIds().length, l = doc.layers.get(name);
    const item = (icon, label, fn, disabled) => el('button', { type: 'button', role: 'menuitem', disabled: !!disabled, onclick: () => { closePop(); fn(); } }, el('i', { className: 'bi ' + icon, 'aria-hidden': 'true' }), ' ', label);
    pop = el('div', { className: 'cc-menu-list cc-dynvis cc-ctxmenu cc-layermenu', role: 'menu', 'aria-label': name, dataset: { ctxMenu: 'layer-row' } },
      item('bi-box-arrow-in-down-right', t('layerrow.move'), () => moveSelectionHere(name), !n), item('bi-cursor', t('layerrow.select'), () => selectLayer(name)),
      item('bi-layers-fill', t('layerrow.dup'), () => { const r = duplicateLayer(doc, name, { objects: true }); print(r.error || t('layer.dup.done', { name: r.name, from: name, n: r.copied })); }),   // 0.15 VX.3
      // in a narrow Layers panel the freeze and plot buttons fold in here (cadcraft.css, container query on the list)
      item('bi-snow', l?.frozen ? t('app.layer.thaw') : t('app.layer.freeze'), () => doc.setLayer(name, { frozen: !l.frozen }), name === doc.current.layer && !l?.frozen),
      item('bi-printer', l?.plot === false ? t('app.plot_layer') : t('app.do_not_plot_layer'), () => doc.setLayer(name, { plot: l?.plot === false })),
      materialPick(name, l));
    place(pop, ev.clientX, ev.clientY);
    pop.addEventListener('keydown', (k) => { if (k.key === 'Escape') { k.preventDefault(); k.stopPropagation(); closePop(); } });
    pop.querySelector('button:not(:disabled)')?.focus();
  }

  /** MW.1670: the layer's material, when the drawing has materials. */
  function materialPick(name, l) {
    const list = listOf(doc);
    if (!list.length) return '';
    const s = el('select', { className: 'cc-select', 'data-layer-material': '' }, el('option', { value: '', selected: !l?.mat }, mw('layer_none')),
      ...list.map((r) => el('option', { value: r.name, selected: r.name === l?.mat }, r.name)));
    s.addEventListener('change', () => { closePop(); doc.setLayer(name, { mat: s.value || undefined }); });
    s.addEventListener('keydown', (k) => k.stopPropagation());
    return el('label', { className: 'cc-note' }, mw('layer_field'), ' ', s);
  }

  /** The "Move to layer" chooser: a filter box, the layers, and a way to make a new one. `onDone` runs after a move. */
  function chooser({ x = 80, y = 80, ids = selIds(), onDone = null } = {}) {
    closePop();
    if (!ids.length) { print(t('layerrow.nosel')); return; }
    const filter = el('input', { type: 'search', className: 'cc-input cc-layerpick-filter', placeholder: t('layerpick.filter'), 'aria-label': t('layerpick.filter'), autocomplete: 'off' });
    const list = el('div', { className: 'cc-layerpick-list', role: 'group' });
    const choose = (name, create) => { closePop(); const r = moveIds(ids, name, { create }); onDone?.(r); };
    const paint = () => {
      const q = filter.value.trim().toLowerCase();
      const names = [...doc.layers.keys()].sort((a, b) => (a === '0' ? -1 : b === '0' ? 1 : a.localeCompare(b, undefined, { numeric: true }))).filter((n) => !q || n.toLowerCase().includes(q));
      const btns = names.slice(0, 200).map((n) => el('button', { type: 'button', role: 'menuitem', dataset: { pickLayer: n }, onclick: () => choose(n, false) },
        el('span', { className: 'cc-swatch cc-layerpick-sw', style: 'background:' + swatch(doc.layers.get(n).color) }), ' ', n));
      list.replaceChildren(...(btns.length ? btns : [el('p', { className: 'cc-note' }, t('layerpick.none'))]));
    };
    const mk = el('button', { type: 'button', role: 'menuitem', dataset: { pickNew: '' }, onclick: () => {
      const inp = el('input', { type: 'text', className: 'cc-input', placeholder: t('layerpick.newname'), 'aria-label': t('layerpick.newname'), maxLength: 255 });
      inp.addEventListener('keydown', (k) => {
        k.stopPropagation();
        if (k.key === 'Escape') { k.preventDefault(); closePop(); }
        if (k.key === 'Enter') {
          k.preventDefault();
          const n = inp.value.trim();
          if (!n) return;
          if (layerNameProblem(n)) { print(t('layermove.badname', { name: n.slice(0, 60) })); return; }
          choose(findLayer(doc, n) || n, !findLayer(doc, n));
        }
      });
      mk.replaceWith(inp); inp.focus();
    } }, el('i', { className: 'bi bi-plus-lg', 'aria-hidden': 'true' }), ' ', t('layerpick.new'));
    pop = el('div', { className: 'cc-menu-list cc-dynvis cc-ctxmenu cc-layerpick', role: 'menu', 'aria-label': t('layerpick.title'), dataset: { ctxMenu: 'layer-chooser' } }, filter, list, el('hr'), mk);
    filter.addEventListener('input', paint);
    filter.addEventListener('keydown', (k) => {
      k.stopPropagation();
      if (k.key === 'Escape') { k.preventDefault(); closePop(); }
      if (k.key === 'Enter') { k.preventDefault(); const b = list.querySelector('button'); if (b) b.click(); }
      if (k.key === 'ArrowDown') { k.preventDefault(); list.querySelector('button')?.focus(); }
    });
    list.addEventListener('keydown', (k) => {
      if (k.key === 'Escape') { k.preventDefault(); k.stopPropagation(); closePop(); return; }
      if (k.key !== 'ArrowDown' && k.key !== 'ArrowUp') return;
      const items = [...list.querySelectorAll('button')], i = items.indexOf(root.ownerDocument.activeElement);
      k.preventDefault();
      if (k.key === 'ArrowUp' && i <= 0) { filter.focus(); return; }
      items[Math.max(0, Math.min(items.length - 1, i + (k.key === 'ArrowDown' ? 1 : -1)))]?.focus();
    });
    paint();
    place(pop, x, y);
    filter.focus();
  }

  return { rowParts, objectsRow, isOpen: (n) => open.has(n), toggle, markSelection, dropOn, rowMenu, chooser, moveIds, moveSelectionHere, selectLayer, closePop };
}
