/* SPDX-License-Identifier: Apache-2.0 */
/**
 * doctabs.js — several drawings open in one window (0.4 part 2, Q.3): document tabs over the drawing, and Tile side by
 * side / stacked (each pane of panes.js then shows its own drawing).
 *
 * Every module holds the one `doc` (commands, Properties, the panels, the 3D tab), so a switch never replaces it:
 * the drawings trade places through `doc.swapContent(other)`. The open drawing lives in `doc`; every other one waits in
 * a Doc of its own (`rec.store`), which view.js can still draw in a pane. Undo, the open space, layers, the file name
 * and the save format travel with each drawing; the clipboard is shared, so copy and paste work between them.
 *
 *   const tabs = createDocTabs({ doc, view, engine, host, strip, el, t, ask, saveCopy, refresh })
 *   tabs.list → [{ id, store }]    tabs.active → id    tabs.docOf(id) → the Doc holding that drawing now
 *   tabs.pristine() → the open drawing is a new one nobody has touched (Open and New reuse it)
 *   await tabs.add({ name })       a new drawing in its own tab (and switch to it) → id
 *   await tabs.switchTo(id, { keepView })    tabs.close(id, { discard }) → bool (asks about unsaved changes unless discard)
 *   await tabs.closeAll() → { closed, kept, cancelled }  every drawing (MW.1215): one question naming the changed ones
 *   tabs.tile('v' | 'h')           panes for the open drawings (up to four), each fitted
 *   tabs.anyDirty()                tabs.render()
 *   tabs.move(id, toIndex) → bool  put a tab at a place in the strip (0.14 MW.482): only `tabs.list` changes, never `active` or a
 *                                  `rec.store`, so the open drawing and every drawing's own content stay as they are. Tile reads this order.
 * A tab is dragged along the strip with the pointer (5 px before it counts; Esc or a drop off the strip puts it back; a touch needs a
 * short hold first so the strip still scrolls) and moved a place with Ctrl+Shift+Left / Right.
 * The strip (`strip`, a role=tablist element) shows only while two or more drawings are open.
 * MW.1255: a middle click on a tab closes its drawing (as its ×); a right click (or the menu key) opens the tab's menu; Settings › CadCraft ›
 * Drawing tabs puts the strip above the ribbon (the strip element is moved before the app) or below it (in the drawing area, as it was).
 */

import { Doc } from './doc.js';
import { newDrawingUnits } from './units.js';
import { applyNewDrawingPolicy } from './new-drawing-policy.js';   // 0.10 DP.1 (bk-defaults-10): length format, precision and text height of a new drawing, when a policy is set   // 0.7 UNITS: a new drawing's $INSUNITS from the starred length unit

export function createDocTabs({ doc, view, engine, host, strip, el, t, ask, saveCopy, refresh, session = null, fileOf = null, root = null, print = () => {} }) {
  let nextId = 2;
  // MW.1255: where the strip sits. `stage` is its place below the ribbon; above = a sibling before the app (and before a layout's ribbon).
  const stage = strip.closest('[data-stage]'), app = root || stage?.closest('main'), PLACE_KEY = 'cadcraft.drawingTabs';
  const home = stage ? { parent: strip.parentElement, next: strip.nextElementSibling } : null;
  const above = () => { try { return localStorage.getItem(PLACE_KEY) === 'above'; } catch { return false; } };
  function placeStrip() {
    if (!home || !app) return;
    const up = above();
    if (up === strip.classList.contains('is-above')) return;
    strip.classList.toggle('is-above', up);
    if (up) (app.previousElementSibling?.classList.contains('ws-top') ? app.previousElementSibling : app).before(strip);
    else home.parent.insertBefore(strip, home.next);
  }
  const tabs = { list: [{ id: 1, store: null, report: null }], active: 1 };
  const rec = (id) => tabs.list.find((r) => r.id === id);
  tabs.docOf = (id) => (id == null || id === tabs.active ? doc : rec(id)?.store || doc);
  tabs.anyDirty = () => doc.dirty || tabs.list.some((r) => r.store?.dirty);
  tabs.pristine = () => !doc.dirty && doc.count() === 0 && doc.layouts.length === 0 && !doc.meta.source && doc.undoStack.length === 0;
  view.paneDoc = (p) => tabs.docOf(p.docId);

  /** A name no open drawing has: Drawing1, Drawing2 … */
  function freshName() {
    const used = new Set([doc.meta.name, ...tabs.list.map((r) => r.store?.meta.name)]);
    let n = 1;
    while (used.has('Drawing' + n)) n++;
    return 'Drawing' + n;
  }

  tabs.switchTo = async (id, { keepView = false } = {}) => {
    const to = rec(id), from = rec(tabs.active);
    if (!to || to === from) return false;
    if (engine.busy && !['NEW', 'OPEN', 'CLOSE', 'CLOSEALL'].includes(engine.running)) { engine.escape(); await engine.done; }   // NEW itself runs as a command (and CLOSE, 0.12 FX.666; CLOSEALL)
    host.cancelEdit?.();
    host.setSelection(new Set());
    if (host.ws3d?.active) host.ws3d.hide();
    from.report = host.report?.get?.() ?? from.report;
    if (view.panes) for (const p of view.panes.list) if (p.docId == null) p.docId = from.id;   // panes made before a second drawing opened
    view.beforeSwap();
    const holder = to.store;
    doc.swapContent(holder);   // emits 'load': the panels redraw; view.js keeps each drawing's own view (afterSwap)
    from.store = holder; to.store = null;
    tabs.active = id;
    if (view.panes) {
      const act = view.panes.list[view.panes.active];
      if (!keepView) act.docId = id;
    }
    view.afterSwap({ keepView });
    host.report?.set?.(to.report);
    refresh();
    tabs.render();
    return true;
  };

  /** Put the tab `id` at index `to` (0 = first); the others close up. The open drawing and every store stay as they are. */
  tabs.move = (id, to) => {
    const from = tabs.list.findIndex((r) => r.id === id);
    if (from < 0 || !Number.isFinite(to)) return false;
    const i = Math.max(0, Math.min(tabs.list.length - 1, Math.trunc(to)));
    if (i === from) return false;
    tabs.list.splice(i, 0, tabs.list.splice(from, 1)[0]);
    tabs.render();
    return true;
  };

  /** Tell a screen reader where a tab now sits ("Drawing2, tab 1 of 3"). */
  let said = null;
  const sayPlace = (id) => {
    const i = tabs.list.findIndex((r) => r.id === id);
    if (!said) said = el('span', { className: 'visually-hidden-focusable', role: 'status', 'aria-live': 'polite' });
    if (!said.isConnected) strip.append(said);
    said.textContent = t('doctabs.place', { name: tabs.docOf(id).meta.name, n: i + 1, total: tabs.list.length });
  };

  let swallowing = false;   // the click that ends a drag must not switch tabs
  const swallow = () => { swallowing = true; setTimeout(() => { swallowing = false; }, 0); };

  /** Drag a tab along the strip (pointer events). The tabs are not re-made while it moves, only shifted; the list changes on the drop. */
  function startDrag(e, r, wrap) {
    if (e.button || !e.isPrimary || e.target.closest('.cc-doctab-x')) return;
    const list = wrap.parentElement, touch = e.pointerType === 'touch';
    const wraps = [...list.children];
    const from = wraps.indexOf(wrap);
    const rects = wraps.map((w) => w.getBoundingClientRect());
    const x0 = e.clientX, y0 = e.clientY, pid = e.pointerId;
    let on = false, target = from, timer = null, held = !touch;
    const h = {};
    const noScroll = (ev) => { if (on) ev.preventDefault(); };
    const stop = () => {
      clearTimeout(timer);
      for (const k of Object.keys(h)) list.removeEventListener(k, h[k]);
      list.removeEventListener('touchmove', noScroll);
      document.removeEventListener('keydown', onKey, true);
      try { list.releasePointerCapture(pid); } catch { /* already let go */ }
    };
    const reset = () => { for (const w of wraps) { w.style.transform = ''; w.style.zIndex = ''; w.classList.remove('is-dragging'); } list.classList.remove('is-reordering'); };
    const cancel = () => { const was = on; stop(); if (was) { reset(); swallow(); } };
    const begin = () => {
      on = true;
      try { list.setPointerCapture(pid); } catch { /* the pointer is gone */ }
      list.classList.add('is-reordering'); wrap.classList.add('is-dragging'); wrap.style.zIndex = '2';
    };
    const onKey = (ev) => { if (ev.key === 'Escape') { ev.preventDefault(); ev.stopPropagation(); cancel(); } };
    const place = (dx) => {
      const w = rects[from].width, cx = rects[from].left + w / 2 + dx;
      target = rects.filter((q, i) => i !== from && q.left + q.width / 2 < cx).length;
      wrap.style.transform = `translateX(${dx}px)`;
      wraps.forEach((o, i) => {
        if (o !== wrap) o.style.transform = from < target && i > from && i <= target ? `translateX(${-w}px)` : from > target && i < from && i >= target ? `translateX(${w}px)` : '';
      });
    };
    h.pointermove = (ev) => {
      if (ev.pointerId !== pid) return;
      const dx = ev.clientX - x0;
      if (!on) {
        if (Math.hypot(dx, ev.clientY - y0) <= 5) return;
        if (!held) { stop(); return; }   // a touch that moved before the hold: the strip scrolls instead
        begin();
      }
      place(dx);
    };
    h.pointerup = (ev) => {
      if (ev.pointerId !== pid) return;
      const was = on, box = list.getBoundingClientRect();
      const out = ev.clientY < box.top - 40 || ev.clientY > box.bottom + 40;
      stop();
      if (!was) return;
      reset(); swallow();
      if (!out && target !== from) { tabs.move(r.id, target); strip.querySelector('[data-doc="' + r.id + '"]')?.focus(); sayPlace(r.id); }
    };
    h.pointercancel = (ev) => { if (ev.pointerId === pid) cancel(); };
    for (const k of Object.keys(h)) list.addEventListener(k, h[k]);
    if (touch) {
      list.addEventListener('touchmove', noScroll, { passive: false });
      timer = setTimeout(() => { held = true; begin(); }, 350);
    }
    document.addEventListener('keydown', onKey, true);
  }

  tabs.add = async ({ name } = {}) => {
    const d = new Doc();
    d.load({ meta: { name: name || freshName(), units: newDrawingUnits() } });
    applyNewDrawingPolicy(d);
    d.markSaved();
    const r = { id: nextId++, store: d, report: null };
    tabs.list.push(r);
    await tabs.switchTo(r.id);
    try { await host.onNewDrawing?.(); } catch { /* a startup file must not stop a tab from opening */ }   // acaddoc.lsp (0.7 D7.28)
    return r.id;
  };

  tabs.close = async (id, { discard = false } = {}) => {
    const r = rec(id);
    if (!r) return false;
    const d = tabs.docOf(id);
    if (d.dirty && !discard) {
      const k = await ask({
        title: t('doctabs.close.title'), text: t('doctabs.close.text', { name: d.meta.name }),
        buttons: [['cancel', t('doctabs.close.cancel'), 'btn-line'], ['discard', t('doctabs.close.discard'), 'btn-line btn-danger'], ['save', t('doctabs.close.save'), 'btn-plot']],
      });
      if (k === 'cancel' || !k) return false;
      if (k === 'save') {
        if (id !== tabs.active) await tabs.switchTo(id);
        await saveCopy();
        if (rec(id) !== r || tabs.docOf(id).dirty) return false;   // judged by its own drawing, as a save can wait and another tab come up meanwhile
      }
    }
    if (tabs.list.length === 1) {   // the last drawing: a new empty one takes its place
      doc.load({ meta: { name: 'Drawing1', units: newDrawingUnits() } });
      applyNewDrawingPolicy(doc);
      doc.markSaved();
      r.report = null; host.report?.set?.(null);
      view.restorePanes(null);
      refresh(); tabs.render();
      return true;
    }
    if (id === tabs.active) {
      const i = tabs.list.indexOf(r), next = tabs.list[i + 1] || tabs.list[i - 1];
      await tabs.switchTo(next.id);
    }
    tabs.list.splice(tabs.list.indexOf(r), 1);
    if (view.panes) for (const p of view.panes.list) if (p.docId === id) { p.docId = tabs.active; p.space = doc.space; view.fitPaneTo(p); }   // it shows the open drawing now
    view.invalidate(true);
    tabs.render();
    return true;
  };

  /** MW.1215: close every open drawing. Drawings with unsaved changes get one question (Cancel, close all without saving, ask for
   *  each). Every drawing goes through tabs.close, so its recovery copy is handled as with one close; the last one left becomes a
   *  new empty drawing. Asking for each: the drawing asked about is shown first, a Cancel stops the run, and the unchanged
   *  drawings close only when no Cancel came. */
  tabs.closeAll = async () => {
    const ids = tabs.list.map((r) => r.id), total = ids.length;
    const changed = ids.filter((id) => tabs.docOf(id).dirty);
    let closed = 0, choice = null;
    if (changed.length) {
      choice = await ask({
        title: t('doctabs.close.title'), text: t('doctabs.closeall.text', { names: changed.map((id) => tabs.docOf(id).meta.name).join(', ') }),
        buttons: [['cancel', t('doctabs.close.cancel'), 'btn-line'], ['discard', t('doctabs.closeall.discard'), 'btn-line btn-danger'], ['each', t('doctabs.closeall.each'), 'btn-plot']],
      });
      if (choice !== 'discard' && choice !== 'each') return { closed: 0, kept: total, cancelled: true };
    }
    if (choice === 'each') {
      for (const id of changed) {
        if (!rec(id)) continue;
        if (id !== tabs.active) await tabs.switchTo(id);   // the question is about a drawing on screen
        if (!(await tabs.close(id))) return { closed, kept: total - closed, cancelled: false };
        closed++;
      }
    }
    // what is left to close; the open drawing goes last, so the others close without switching to each
    const rest = ids.filter((id) => !(choice === 'each' && changed.includes(id)));
    rest.sort((a, b) => (a === tabs.active) - (b === tabs.active));
    for (const id of rest) {
      if (!(await tabs.close(id, { discard: choice === 'discard' }))) break;
      closed++;
    }
    return { closed, kept: total - closed, cancelled: false };
  };

  /** Tile the open drawings (up to four) side by side ('v') or stacked ('h'); the open one stays active. */
  tabs.tile = (dir) => {
    const ids = tabs.list.map((r) => r.id).slice(0, 4);
    if (!ids.includes(tabs.active)) ids[ids.length - 1] = tabs.active;
    if (ids.length < 2) return false;
    const layout = ids.length === 2 ? (dir === 'h' ? '2h' : '2v') : ids.length === 3 ? (dir === 'h' ? '3l' : '3r') : '4';
    view.setPanes(layout, { active: ids.indexOf(tabs.active) });
    view.panes.list.forEach((p, i) => { p.docId = ids[i]; p.space = tabs.docOf(ids[i]).space; view.fitPaneTo(p); });
    view.invalidate(true);
    refresh();
    tabs.render();
    return true;
  };

  // ---- MW.1255: the tab's menu ----
  let menu = null, away = null;
  function closeMenu() {
    if (!menu) return;
    menu.remove(); menu = null;
    document.removeEventListener('pointerdown', away, true);
  }
  const focusTab = (id) => strip.querySelector('[data-doc="' + id + '"]')?.focus();
  /** The file a drawing was opened from or saved to: its full path where the host knows one, else the file name; '' = never saved. */
  const pathOf = (d) => { const f = fileOf && fileOf(d); return f?.path || f?.name || d.meta.savedFile || d.meta.source || ''; };
  /** Close every other drawing; a Cancel at a save question stops there. */
  tabs.closeOthers = async (keep) => {
    if (!rec(keep)) return false;
    if (tabs.active !== keep) await tabs.switchTo(keep);
    for (const id of tabs.list.map((r) => r.id)) {
      if (id === keep) continue;
      if (!(await tabs.close(id))) return false;
      if (tabs.active !== keep) await tabs.switchTo(keep);   // saving a changed drawing showed it
    }
    return true;
  };
  async function act(what, id) {
    if (what === 'close') { await tabs.close(id); return; }
    if (what === 'others') { await tabs.closeOthers(id); return; }
    if (what === 'all') { engine.run('CLOSEALL'); return; }
    if (what === 'tile') { tabs.tile('v'); return; }
    if (what === 'path') {
      const path = pathOf(tabs.docOf(id));
      try { await navigator.clipboard.writeText(path); print(t('doctabs.menu.copied', { path })); } catch { print(t('doctabs.menu.copyfail', { path })); }
      return;
    }
    if (id !== tabs.active) await tabs.switchTo(id);   // Save and Save as are about the drawing on screen
    engine.run(what === 'save' ? 'SAVE' : 'SAVEAS');
  }
  function openMenu(id, x, y) {
    closeMenu();
    const d = tabs.docOf(id), path = pathOf(d);
    const item = (what, icon, label, disabled = false) => el('button', { type: 'button', role: 'menuitem', disabled, dataset: { tabAct: what }, onclick: () => { closeMenu(); act(what, id); } },
      el('span', {}, el('i', { className: 'bi ' + icon, 'aria-hidden': 'true' }), ' ', label));
    menu = el('div', { className: 'cc-menu-list cc-dynvis cc-ctxmenu cc-tabmenu', role: 'menu', 'aria-label': d.meta.name, dataset: { ctxMenu: 'doctab' } },
      item('save', 'bi-download', t('doctabs.menu.save')), item('saveas', 'bi-file-earmark-arrow-down', t('doctabs.menu.saveas')),
      el('hr'),
      item('close', 'bi-x-square', t('doctabs.menu.close')), item('others', 'bi-x-square-fill', t('doctabs.menu.others'), tabs.list.length < 2), item('all', 'bi-x-octagon', t('doctabs.menu.all')),
      el('hr'),
      item('path', 'bi-clipboard', t('doctabs.menu.path'), !path), item('tile', 'bi-layout-split', t('doctabs.tile.v'), tabs.list.length < 2));
    menu.style.position = 'fixed';
    menu.style.visibility = 'hidden';
    (app || document.body).append(menu);
    const r = menu.getBoundingClientRect(), vw = document.documentElement.clientWidth, vh = document.documentElement.clientHeight, M = 8;
    menu.style.left = Math.max(M, Math.min(x, vw - r.width - M)) + 'px';
    menu.style.top = Math.max(M, Math.min(y, vh - r.height - M)) + 'px';
    menu.style.right = 'auto';
    menu.style.visibility = '';
    menu.addEventListener('contextmenu', (e) => e.preventDefault());
    menu.addEventListener('keydown', (k) => {
      k.stopPropagation();
      if (k.key === 'Escape' || k.key === 'Tab') { k.preventDefault(); closeMenu(); focusTab(id); return; }
      if (k.key === 'ArrowDown' || k.key === 'ArrowUp') {
        const items = [...menu.querySelectorAll('button:not(:disabled)')], at = items.indexOf(document.activeElement), down = k.key === 'ArrowDown';
        k.preventDefault(); items[at < 0 ? (down ? 0 : items.length - 1) : (at + (down ? 1 : items.length - 1)) % items.length]?.focus();
      }
    });
    away = (e) => { if (menu && !menu.contains(e.target)) closeMenu(); };
    document.addEventListener('pointerdown', away, true);
    menu.querySelector('button:not(:disabled)')?.focus();
  }

  // MW.1255: Settings › CadCraft › Drawing tabs
  const settings = typeof document === 'undefined' ? null : document.querySelector('[data-app-settings]');   // Node tests have no page
  if (settings) {
    const paint = () => settings.querySelectorAll('input[name="ccDocTabs"]').forEach((i) => { i.checked = i.value === (above() ? 'above' : 'below'); });
    const set = (v) => { try { localStorage.setItem(PLACE_KEY, v); } catch { /* a private window: this visit */ } tabs.render(); };
    paint();
    settings.addEventListener('change', (e) => { if (e.target.name === 'ccDocTabs') set(e.target.value); });
    settings.addEventListener('cc-settings-reset', () => { set('below'); paint(); });
  }

  /** MW.1208: tell the shell which drawings are open (Open now / Last session on the start card). A drawing with no file is listed, not kept. */
  tabs.publish = () => {
    if (!session) return;
    try {
      const list = tabs.list.map((r) => { const d = tabs.docOf(r.id); return { id: r.id, name: d.meta.name, file: (fileOf && fileOf(d)) || null, touched: !!d.dirty }; });
      session.set(list, { active: tabs.active, go: (id) => tabs.switchTo(id) });   // the shell ignores a list that has not changed
    } catch (e) { console.warn('session:', e); }
  };
  tabs.render = () => {
    tabs.publish();
    const show = tabs.list.length > 1;
    placeStrip();
    strip.hidden = !show;
    stage?.classList.toggle('has-doctabs', show && !strip.classList.contains('is-above'));
    if (!show) { strip.replaceChildren(); return; }
    const items = tabs.list.map((r) => {
      const d = tabs.docOf(r.id), on = r.id === tabs.active;
      const b = el('button', { type: 'button', role: 'tab', className: 'cc-doctab', 'aria-selected': String(on), tabIndex: on ? 0 : -1, title: d.meta.source || d.meta.name, dataset: { doc: String(r.id) } },
        el('span', { className: 'cc-doctab-name' }, d.meta.name), d.dirty ? el('span', { className: 'cc-doctab-dirty', title: t('doctabs.unsaved') }, '●') : null);
      b.addEventListener('click', () => { if (!on && !swallowing) tabs.switchTo(r.id); });
      b.addEventListener('keydown', (e) => {
        const i = tabs.list.indexOf(r);
        if (e.ctrlKey && e.shiftKey && !e.altKey && !e.metaKey && (e.key === 'ArrowRight' || e.key === 'ArrowLeft')) {   // 0.14 MW.482: move this tab one place
          e.preventDefault(); e.stopPropagation();
          if (tabs.move(r.id, i + (e.key === 'ArrowRight' ? 1 : -1))) strip.querySelector('[data-doc="' + r.id + '"]')?.focus();
          sayPlace(r.id);
          return;
        }
        const go = e.key === 'ArrowRight' ? tabs.list[i + 1] : e.key === 'ArrowLeft' ? tabs.list[i - 1] : null;
        if (go) { e.preventDefault(); tabs.switchTo(go.id).then(() => strip.querySelector('[data-doc="' + go.id + '"]')?.focus()); }
      });
      const x = el('button', { type: 'button', className: 'cc-doctab-x', title: t('doctabs.close', { name: d.meta.name }), 'aria-label': t('doctabs.close', { name: d.meta.name }) }, el('i', { className: 'bi bi-x', 'aria-hidden': 'true' }));
      x.addEventListener('click', (e) => { e.stopPropagation(); tabs.close(r.id); });
      const wrap = el('span', { className: 'cc-doctab-wrap' + (on ? ' is-on' : '') }, b, x);
      wrap.addEventListener('pointerdown', (e) => startDrag(e, r, wrap));
      wrap.addEventListener('mousedown', (e) => { if (e.button === 1) e.preventDefault(); });   // no auto-scroll on a middle click
      wrap.addEventListener('auxclick', (e) => { if (e.button !== 1) return; e.preventDefault(); e.stopPropagation(); tabs.close(r.id); });
      wrap.addEventListener('contextmenu', (e) => {
        e.preventDefault(); e.stopPropagation();
        const box = b.getBoundingClientRect();
        openMenu(r.id, e.clientX || box.left, e.clientY || box.bottom);
      });
      return wrap;
    });
    // link the panes' views (Q.5): pressed while linked; only useful with panes
    const linkTool = () => {
      const on = !!view.linked;
      const b = el('button', { type: 'button', className: 'cc-doctab-tool', title: t('doctabs.link'), 'aria-label': t('doctabs.link'), 'aria-pressed': String(on), hidden: !view.panes }, el('i', { className: 'bi ' + (on ? 'bi-link-45deg' : 'bi-link'), 'aria-hidden': 'true' }));
      b.addEventListener('click', () => { host.linkViews?.(!view.linked); });
      return b;
    };
    const tool = (icon, label, fn) => { const b = el('button', { type: 'button', className: 'cc-doctab-tool', title: label, 'aria-label': label }, el('i', { className: 'bi ' + icon, 'aria-hidden': 'true' })); b.addEventListener('click', fn); return b; };
    strip.replaceChildren(
      el('div', { className: 'cc-doctab-list', role: 'tablist', 'aria-label': t('doctabs.label') }, ...items),
      tool('bi-plus-lg', t('doctabs.new'), async () => { await tabs.add(); await host.templateCopy?.(doc.meta.name); }),   // MW.1111: a new tab starts from the template when one is kept
      tool('bi-layout-split', t('doctabs.tile.v'), () => tabs.tile('v')),
      tool('bi-view-stacked', t('doctabs.tile.h'), () => tabs.tile('h')),
      linkTool(),
      tool('bi-house', t('doctabs.home'), () => host.showStart?.()),   // MW.1208: the start card again (Open now, Last session, Recent files); added, nothing moved
    );
  };

  // a drawing that changes, saves or is renamed shows it on its tab
  doc.on((kind) => { if (tabs.list.length > 1 && (kind === 'change' || kind === 'load')) tabs.render(); else tabs.publish(); });
  return tabs;
}
